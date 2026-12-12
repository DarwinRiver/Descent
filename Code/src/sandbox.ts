/**
 * Robot programs run in a sandbox: each one gets its own Web Worker, cut off
 * from the page, the network and other robots. A program only sees the data
 * it's sent each turn, the action classes and the helpers. (The same design
 * as Advolition's sandbox.ts, for JavaScript robots.)
 */

const API_CLASSES: Function[] = [Vector, Action, Move, Scan, Take, Drop, Equip, Unequip, Attack, Say, Descend, Send, Wait, Program];

/** The source of everything a program can use: classes, helpers and constants. */
function botApiSource(): string {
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
function botLoaderSource(): string {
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
function lockdownSource(): string {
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

function workerSource(): string {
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

class SandboxedBot implements Bot {
    static timeLimitMs = 1000;
    worker: Worker;
    stopped = false;
    stopReason = '';
    nextID = 0;
    pending = new Map<number, (d: BotDecision) => void>();

    private constructor(worker: Worker) {
        this.worker = worker;
        this.worker.onmessage = (event) => {
            const m = event.data;
            if (!m || m.type !== 'decision') return;
            const reply = this.pending.get(m.id);
            if (!reply) return;
            this.pending.delete(m.id);
            reply(m.error !== undefined ? { error: m.error, printed: m.printed } : { action: m.action, shown: m.shown, printed: m.printed });
        };
        this.worker.onerror = (event) => event.preventDefault();
    }

    /** The first syntax error in the code (with its line), or null. Parses without running anything. */
    static async findSyntaxError(code: string): Promise<{ message: string, line: number } | null> {
        try { new Function(code); return null; }
        catch (e) { if (!(e instanceof SyntaxError)) return null; }
        // The parser's exception has no line number, but a worker started from
        // the code reports one when it fails to start (it never runs).
        return new Promise(resolve => {
            const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
            const worker = new Worker(url);
            const done = (r: { message: string, line: number }) => { clearTimeout(timer); worker.terminate(); URL.revokeObjectURL(url); resolve(r); };
            const timer = setTimeout(() => done({ message: 'SyntaxError', line: 0 }), 2000);
            worker.onerror = (event) => { event.preventDefault(); done({ message: String(event.message).replace(/^Uncaught /, ''), line: event.lineno }); };
        });
    }

    /** Loads a program into a new sandbox. Rejects with a readable message if it can't run. */
    static async load(code: string, seed: number): Promise<SandboxedBot> {
        const syntax = await SandboxedBot.findSyntaxError(code);
        if (syntax) throw new Error(`its program has an error on line ${syntax.line}: ${syntax.message}`);
        const url = URL.createObjectURL(new Blob([workerSource()], { type: 'text/javascript' }));
        const worker = new Worker(url);
        URL.revokeObjectURL(url);
        return new Promise((resolve, reject) => {
            const fail = (reason: string) => { clearTimeout(timer); worker.terminate(); reject(new Error(reason)); };
            const timer = setTimeout(() => fail(`it took longer than ${SandboxedBot.timeLimitMs / 1000} second to load.`), SandboxedBot.timeLimitMs);
            worker.onmessage = (event) => {
                if (!event.data || event.data.type !== 'loaded') return;
                if (event.data.error) fail(event.data.error);
                else { clearTimeout(timer); resolve(new SandboxedBot(worker)); }
            };
            worker.onerror = (event) => { event.preventDefault(); fail(`its program has an error: ${event.message}`); };
            worker.postMessage({ type: 'load', code, seed });
        });
    }

    decide(myData: any): Promise<BotDecision> {
        if (this.stopped) return Promise.resolve({ error: this.stopReason || 'the program was stopped' });
        const id = this.nextID++;
        return new Promise(resolve => {
            const timer = setTimeout(() => {
                if (!this.pending.has(id)) return;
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
        if (this.stopped) return;
        this.stopped = true;
        this.worker.terminate();
        this.pending.forEach(reply => reply({ error: this.stopReason || 'the program was stopped' }));
        this.pending.clear();
    }
}

/** Reads `@name` (and the other card fields) from a program's comment block. */
function programField(code: string, field: string): string {
    const m = code.match(new RegExp(`^\\s*(?://|#)\\s*@${field}\\s+(.+)$`, 'm'));
    return m ? m[1].trim() : '';
}
