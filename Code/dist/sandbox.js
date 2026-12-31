"use strict";
/**
 * Robot programs run in a sandbox: each one gets its own Web Worker, cut off
 * from the page, the network and other robots. A program only sees the data
 * it's sent each turn, the action classes and the helpers. (The same design
 * as Advolition's sandbox.ts, for JavaScript robots.)
 */
const API_CLASSES = [Vector, Action, Move, Scan, Take, Drop, Equip, Unequip, Attack, Say, Call, Descend, Send, Wait, Use, Sell, Buy, Program];
/** The source of everything a program can use: classes, helpers and constants. */
function botApiSource() {
    return [
        ...API_CLASSES.map(c => c.toString()),
        ...HELPERS.map(h => h.toString()),
        'const INFINITY = Infinity;',
    ].join('\n\n');
}
/**
 * The loader, shared by the worker and the headless runner (tools/): turns a
 * program's source into a function that takes myData and returns
 * { action, shown }. A program is either a plain function run(myData), or a
 * class that extends Program, created on the file's last line.
 */
function botLoaderSource() {
    return `
function __loadProgram(code, seed) {
    // A seeded Math.random (mulberry32), so a run replays exactly.
    let state = seed >>> 0;
    Math.random = function () {
        state = (state + 0x6D2B79F5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    // A frozen clock: Date and performance.now always give the same time, so a
    // robot that reads the clock still replays exactly.
    if (!Date.__frozen) {
        const RealDate = Date, FIXED = RealDate.UTC(2026, 0, 1);
        const Frozen = function (...args) {
            if (!new.target) return new RealDate(FIXED).toString();
            return args.length ? new RealDate(...args) : new RealDate(FIXED);
        };
        Frozen.prototype = RealDate.prototype;
        Frozen.now = () => FIXED;
        Frozen.UTC = RealDate.UTC; Frozen.parse = RealDate.parse;
        Frozen.__frozen = true;
        globalThis.Date = Frozen;
        if (globalThis.performance) try { Object.defineProperty(globalThis.performance, 'now', { value: () => 0, configurable: true }); } catch (e) {}
    }
    let program = (0, eval)(code);
    if (!(program instanceof Program)) {
        if (typeof globalThis.run !== 'function') throw new Error('it has no run(myData) function (it must be called run, all in small letters), so the game has nothing to call each turn.');
        const plain = new Program();
        const runIt = globalThis.run;
        plain.run = (myData) => runIt(myData);
        program = plain;
    } else if (program.run === Program.prototype.run) {
        throw new Error('its program has no run(myData) method (it must be called run, all in small letters).');
    }
    globalThis.show = (target, note) => program.show(target, note);
    // The turn being played, for the calls to the team (callTeam).
    const play = program.run;
    program.run = (myData) => { globalThis.__turn = myData; return play.call(program, myData); };
    return program;
}

function __describeError(e) {
    let text;
    try { text = String(e && e.message !== undefined ? e.message : e); } catch (e2) { text = 'an error that could not be shown as text'; }
    try {
        const at = e && typeof e.stack === 'string' && e.stack.match(/<anonymous>:(\\d+):(\\d+)\\)/);
        if (at) text += ' (line ' + at[1] + ')';
    } catch (e3) {}
    return text;
}
`;
}
// Cuts a worker off from everything but its messages with the game.
function lockdownSource() {
    return `for (const name of ['BroadcastChannel', 'indexedDB', 'caches', 'Worker', 'SharedWorker',
        'fetch', 'XMLHttpRequest', 'WebSocket', 'WebTransport', 'EventSource', 'importScripts']) {
    for (let o = self; o; o = Object.getPrototypeOf(o)) {
        try { delete o[name]; } catch (e) {}
    }
    try { Object.defineProperty(self, name, { value: undefined, writable: false, configurable: false }); } catch (e) {}
}
for (let o = self.navigator; o; o = Object.getPrototypeOf(o)) {
    try { delete o.locks; } catch (e) {}
    try { delete o.storage; } catch (e) {}
}`;
}
function workerSource() {
    return `${botApiSource()}
${botLoaderSource()}
${lockdownSource()}

let program = null;
let __printed = [];
const __print = (...args) => {
    if (__printed.length >= 3) return;
    try { __printed.push(args.map(a => typeof a === 'string' ? a : JSON.stringify(a)).join(' ').slice(0, 300)); } catch (e) { __printed.push(String(args[0])); }
};
self.console = { log: __print, info: __print, warn: __print, error: __print, debug: __print };

self.onmessage = (event) => {
    const message = event.data;
    if (message.type === 'load') {
        let error = null;
        try { program = __loadProgram(message.code, message.seed); }
        catch (e) { error = __describeError(e); }
        self.postMessage({ type: 'loaded', error });
    } else if (message.type === 'run') {
        __printed = [];
        try {
            const action = program.run(message.myData);
            let shown = null;
            try { shown = program.shown ? JSON.parse(JSON.stringify(program.shown)) : null; } catch (e) {}
            self.postMessage({ type: 'decision', id: message.id, action: JSON.parse(JSON.stringify(action === undefined ? null : action)), shown, printed: __printed });
        } catch (e) {
            self.postMessage({ type: 'decision', id: message.id, error: __describeError(e), printed: __printed });
        }
    }
};
`;
}
class SandboxedBot {
    static timeLimitMs = 1000;
    worker;
    stopped = false;
    stopReason = '';
    nextID = 0;
    pending = new Map();
    isPython = false;
    constructor(worker) {
        this.worker = worker;
        this.worker.onmessage = (event) => {
            const m = event.data;
            if (!m || m.type !== 'decision')
                return;
            const reply = this.pending.get(m.id);
            if (!reply)
                return;
            this.pending.delete(m.id);
            reply(m.error !== undefined ? { error: m.error, printed: m.printed } : { action: m.action, shown: m.shown, printed: m.printed });
        };
        this.worker.onerror = (event) => event.preventDefault();
    }
    /** The first syntax error in the code (with its line), or null. Parses without running anything. */
    static async findSyntaxError(code) {
        try {
            new Function(code);
            return null;
        }
        catch (e) {
            if (!(e instanceof SyntaxError))
                return null;
        }
        // The parser's exception has no line number, but a worker started from
        // the code reports one when it fails to start (it never runs).
        return new Promise(resolve => {
            const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
            const worker = new Worker(url);
            const done = (r) => { clearTimeout(timer); worker.terminate(); URL.revokeObjectURL(url); resolve(r); };
            const timer = setTimeout(() => done({ message: 'SyntaxError', line: 0 }), 2000);
            worker.onerror = (event) => { event.preventDefault(); done({ message: String(event.message).replace(/^Uncaught /, ''), line: event.lineno }); };
        });
    }
    /** Loads a program into a new sandbox. Rejects with a readable message if it can't run. */
    static async load(code, seed) {
        if (isPython(code))
            return SandboxedBot.loadPython(code, seed);
        const syntax = await SandboxedBot.findSyntaxError(code);
        if (syntax)
            throw new Error(`its program has an error on line ${syntax.line}: ${syntax.message}`);
        const url = URL.createObjectURL(new Blob([workerSource()], { type: 'text/javascript' }));
        const worker = new Worker(url);
        URL.revokeObjectURL(url);
        return new Promise((resolve, reject) => {
            const fail = (reason) => { clearTimeout(timer); worker.terminate(); reject(new Error(reason)); };
            const timer = setTimeout(() => fail(`it took longer than ${SandboxedBot.timeLimitMs / 1000} second to load.`), SandboxedBot.timeLimitMs);
            worker.onmessage = (event) => {
                if (!event.data || event.data.type !== 'loaded')
                    return;
                if (event.data.error)
                    fail(event.data.error);
                else {
                    clearTimeout(timer);
                    resolve(new SandboxedBot(worker));
                }
            };
            worker.onerror = (event) => { event.preventDefault(); fail(`its program has an error: ${event.message}`); };
            worker.postMessage({ type: 'load', code, seed });
        });
    }
    // ---------------------------------------------------------------- Python
    // Python robots run with Pyodide (Code/vendor/pyodide) and the descent
    // library (Python/descent.py), which calls the same JavaScript helpers.
    // Starting Python takes a second or two (longer the first time, while
    // the browser downloads it), so a Python program gets longer to load.
    static pythonLoadLimitMs = 60000;
    static pythonLibrary = null;
    static loadPythonLibrary() {
        if (!SandboxedBot.pythonLibrary) {
            SandboxedBot.pythonLibrary = fetch('Python/descent.py').then(r => {
                if (!r.ok)
                    throw new Error(r.statusText);
                return r.text();
            }).catch(() => {
                SandboxedBot.pythonLibrary = null;
                throw new Error("the Python library couldn't be loaded (Python robots need the game's own site, not a page opened from a file).");
            });
        }
        return SandboxedBot.pythonLibrary;
    }
    static async loadPython(code, seed) {
        const lib = await SandboxedBot.loadPythonLibrary();
        const pyodide = new URL('Code/vendor/pyodide/', document.baseURI).href;
        const url = URL.createObjectURL(new Blob([pythonWorkerSource(pyodide)], { type: 'text/javascript' }));
        const worker = new Worker(url);
        URL.revokeObjectURL(url);
        return new Promise((resolve, reject) => {
            const fail = (reason) => { clearTimeout(timer); worker.terminate(); reject(new Error(reason)); };
            const timer = setTimeout(() => fail(`Python took longer than ${SandboxedBot.pythonLoadLimitMs / 1000} seconds to start.`), SandboxedBot.pythonLoadLimitMs);
            worker.onmessage = (event) => {
                if (!event.data || event.data.type !== 'loaded')
                    return;
                if (event.data.error)
                    fail(event.data.error);
                else {
                    clearTimeout(timer);
                    const bot = new SandboxedBot(worker);
                    bot.isPython = true;
                    resolve(bot);
                }
            };
            worker.onerror = (event) => { event.preventDefault(); fail(`Python couldn't start: ${event.message}`); };
            worker.postMessage({ type: 'load', code, seed, lib });
        });
    }
    /**
     * The same program again, ready for a new expedition (for Trials): a
     * Python worker keeps Pyodide and reloads the program, which is much
     * quicker than starting Python again. Others start a new sandbox.
     */
    static async again(bot, code, seed) {
        if (!bot || !bot.isPython || bot.stopped) {
            bot?.stop();
            return SandboxedBot.load(code, seed);
        }
        const lib = await SandboxedBot.loadPythonLibrary();
        const worker = bot.worker;
        return new Promise((resolve, reject) => {
            const timer = setTimeout(() => { worker.terminate(); reject(new Error('Python took too long to reload.')); }, SandboxedBot.pythonLoadLimitMs);
            worker.onmessage = (event) => {
                if (!event.data || event.data.type !== 'loaded')
                    return;
                clearTimeout(timer);
                if (event.data.error) {
                    worker.terminate();
                    reject(new Error(event.data.error));
                }
                else {
                    const fresh = new SandboxedBot(worker);
                    fresh.isPython = true;
                    resolve(fresh);
                }
            };
            worker.postMessage({ type: 'load', code, seed, lib });
        });
    }
    decide(myData) {
        if (this.stopped)
            return Promise.resolve({ error: this.stopReason || 'the program was stopped' });
        const id = this.nextID++;
        return new Promise(resolve => {
            const timer = setTimeout(() => {
                if (!this.pending.has(id))
                    return;
                this.pending.delete(id);
                this.stopReason = `the program was stopped: it took longer than ${SandboxedBot.timeLimitMs / 1000} second to choose an action`;
                this.stop();
                resolve({ error: this.stopReason });
            }, SandboxedBot.timeLimitMs);
            this.pending.set(id, d => { clearTimeout(timer); resolve(d); });
            this.worker.postMessage({ type: 'run', id, myData });
        });
    }
    stop() {
        if (this.stopped)
            return;
        this.stopped = true;
        this.worker.terminate();
        this.pending.forEach(reply => reply({ error: this.stopReason || 'the program was stopped' }));
        this.pending.clear();
    }
}
/** True for a Python program: one that defines a function with def (as no JavaScript can), or imports the library. */
function isPython(code) {
    return /^[ \t]*def[ \t]+\w+[ \t]*\([^)]*\)[ \t]*:/m.test(code) || /^[ \t]*(?:from|import)[ \t]+descent\b/m.test(code);
}
// Python's random module, seeded like a JavaScript robot's Math.random
// (mulberry32), so a Python robot replays exactly too, and
// int(random.random() * n) picks what Math.floor(Math.random() * n) does.
// (From Advolition.)
const PYTHON_SEEDED_RANDOM = `
import random, zlib, time as _time
# A frozen clock, as for JavaScript robots: time doesn't change, so a run replays exactly.
_time.time = lambda: 1767225600.0
_time.time_ns = lambda: 1767225600 * 10**9
_time.monotonic = _time.perf_counter = _time.process_time = lambda: 0.0
_time.monotonic_ns = _time.perf_counter_ns = _time.process_time_ns = lambda: 0
_game_random = None
if not hasattr(random, '_PlainRandom'):
    random._PlainRandom = random.Random
class _SeededRandom(random._PlainRandom):
    def seed(self, a=None, version=2):
        if a is None:
            a = _game_random.getrandbits(32) if _game_random is not None else 0
        if isinstance(a, int):
            state = a
        elif isinstance(a, (str, bytes, bytearray)):
            state = zlib.crc32(a.encode() if isinstance(a, str) else bytes(a))
        else:
            state = zlib.crc32(repr(a).encode())
        self._state = state & 0xFFFFFFFF
        super().seed(self._state)
    def _word(self):
        mask = 0xFFFFFFFF
        self._state = (self._state + 0x6D2B79F5) & mask
        t = self._state
        t = ((t ^ (t >> 15)) * (t | 1)) & mask
        t = t ^ ((t + (((t ^ (t >> 7)) * (t | 61)) & mask)) & mask)
        return (t ^ (t >> 14)) & mask
    def random(self):
        return self._word() / 4294967296
    def getrandbits(self, k):
        if k < 0:
            raise ValueError('number of bits must be non-negative')
        value, bits = 0, 0
        while bits < k:
            value |= self._word() << bits
            bits += 32
        return value & ((1 << k) - 1)
    def getstate(self):
        return (self._state, super().getstate())
    def setstate(self, state):
        self._state, rest = state
        super().setstate(rest)
def _seed_random(seed):
    global _game_random
    _game_random = None
    inst = _SeededRandom(seed)
    _game_random = inst
    random._inst = inst
    random.Random = _SeededRandom
    for name in dir(inst):
        if not name.startswith('_') and callable(getattr(inst, name)) and hasattr(random, name) and name != 'Random':
            setattr(random, name, getattr(inst, name))
_seed_random`;
// Runs one turn of a Python program: catches its errors and describes them
// briefly (type, message, the line in the program), and captures what it prints.
const PYTHON_TURN = `
import sys, js, io
from pyodide.ffi import JsProxy, to_js
sys.modules.pop('descent', None)
import descent
def _printed(out):
    text = out.getvalue()
    if not text:
        return None
    lines = text.rstrip('\\n').split('\\n')
    if len(lines) > 3:
        lines = lines[:3] + [f'(and {len(lines) - 3} more lines)']
    return to_js(lines)
_load_out = None
def _start_load():
    global _load_out
    _load_out = io.StringIO()
    sys.stdout = _load_out
def _end_load():
    sys.stdout = sys.__stdout__
def _turn(run, data):
    global _load_out
    out = io.StringIO()
    if _load_out is not None:
        out.write(_load_out.getvalue())
        _load_out = None
    sys.stdout = sys.stderr = out
    try:
        action = run(descent._wrap(data))
        if isinstance(action, descent._Obj):
            action = action._js
        if action is not None and not isinstance(action, JsProxy):
            raise TypeError(f"run returned {action!r}, which isn't an action: return Scan(), Move(step), Descend() and so on")
    except Exception as e:
        line, tb = 0, e.__traceback__
        while tb is not None:
            if tb.tb_frame.f_code.co_filename == 'robot.py':
                line = tb.tb_lineno
            tb = tb.tb_next
        text = f'{type(e).__name__}: {e}'
        if isinstance(e, NameError) and getattr(e, 'name', None):
            import difflib, builtins
            close = difflib.get_close_matches(e.name, list(run.__globals__) + dir(builtins), 1)
            if close:
                text += f'. Did you mean {close[0]}?'
        return to_js([None, text + (f' (line {line})' if line else ''), _printed(out)])
    finally:
        sys.stdout, sys.stderr = sys.__stdout__, sys.__stderr__
    return to_js([action, None, _printed(out)])
_turn`;
/**
 * The worker for a Python program: the same classes and helpers as a
 * JavaScript program gets (the library calls them), and Pyodide. Pyodide is
 * loaded first, since it needs fetch and importScripts; then the worker is
 * locked down as usual before the program runs.
 */
function pythonWorkerSource(pyodide) {
    return `${botApiSource()}
Object.assign(self, { ${API_CLASSES.map(c => c.name).join(', ')} });
importScripts(${JSON.stringify(pyodide + 'pyodide.js')});

const __program = new Program();
self.show = (target, note) => __program.show(target, note);
let py = null, turn = null, run = null;

// A Python error as { message, line }: its last line and the program line it happened on.
function describePython(e) {
    let text;
    try { text = String(e && e.message !== undefined ? e.message : e); } catch (e2) { text = 'an error that could not be shown as text'; }
    const frames = [...text.matchAll(/File "robot\\.py", line (\\d+)/g)];
    const lines = text.trim().split('\\n');
    return { message: lines[lines.length - 1], line: frames.length ? Number(frames[frames.length - 1][1]) : 0 };
}

self.onmessage = async (event) => {
    const message = event.data;
    if (message.type === 'load') {
        let error = null;
        try {
            if (!py) {
                py = await loadPyodide({ indexURL: ${JSON.stringify(pyodide)}, env: { PYTHONHASHSEED: '0' } });
                ${lockdownSource()}
            }
            __program.shown = null;
            py.FS.writeFile('/home/pyodide/descent.py', message.lib);
            py.runPython(${JSON.stringify(PYTHON_SEEDED_RANDOM)})(message.seed >>> 0);
            turn = py.runPython(${JSON.stringify(PYTHON_TURN)});
            // The program runs as a module of its own, registered like an
            // imported one (dataclasses and pickle look it up there).
            const ns = py.runPython("import sys, types\\n_m = types.ModuleType('__robot__')\\nsys.modules['__robot__'] = _m\\n_m.__dict__");
            py.globals.get('_start_load')();
            try {
                py.runPython(message.code, { globals: ns, filename: 'robot.py' });
            } catch (e) {
                const d = describePython(e);
                throw new Error((d.line ? 'its program has an error on line ' + d.line + ': ' : 'its program has an error: ') + d.message + pythonLoadHint(d.message));
            } finally {
                py.globals.get('_end_load')();
            }
            run = ns.get('run');
            if (!run || !py.runPython('callable(run)', { globals: ns }))
                error = 'its program has no run(my) function (it must be called run, all in small letters), so the game has nothing to call each turn.';
        } catch (e) {
            error = e && e.message ? e.message : String(e);
        }
        self.postMessage({ type: 'loaded', error });
    } else if (message.type === 'run') {
        try {
            self.__turn = message.myData;
            const [action, failure, printed] = turn(run, message.myData);
            let shown = null;
            try { shown = __program.shown ? JSON.parse(JSON.stringify(__program.shown)) : null; } catch (e) {}
            if (failure) self.postMessage({ type: 'decision', id: message.id, error: failure, printed: printed || [] });
            else self.postMessage({ type: 'decision', id: message.id, action: JSON.parse(JSON.stringify(action == null ? null : action)), shown, printed: printed || [] });
        } catch (e) {
            const d = describePython(e);
            self.postMessage({ type: 'decision', id: message.id, error: d.line ? d.message + ' (line ' + d.line + ')' : d.message });
        }
    }
};
${pythonLoadHint.toString()}
`;
}
/** A plain-words hint for a Python error found when the program loads (indenting and colons), or ''. */
function pythonLoadHint(error) {
    if (/TabError/.test(error))
        return ' (this line mixes tabs and spaces in its indent: delete the indent and type it again with spaces only)';
    if (/expected an indented block/.test(error))
        return ' (after a line that ends with a colon, such as if, for, def or else, the next line must be indented further)';
    if (/unexpected indent/.test(error))
        return ' (this line is indented more than it should be: line it up with the lines of its block)';
    if (/unindent does not match/.test(error))
        return " (this line's indent doesn't line up with any line above it)";
    if (/expected ':'/.test(error))
        return ' (a line that starts with if, elif, else, for, while or def must end with a colon)';
    return '';
}
/** Reads `@name` (and the other card fields) from a program's comment block. */
function programField(code, field) {
    const m = code.match(new RegExp(`^\\s*(?://|#)\\s*@${field}\\s+(.+)$`, 'm'));
    return m ? m[1].trim() : '';
}
