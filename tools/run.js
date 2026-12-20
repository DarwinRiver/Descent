// Runs expeditions headless in Node, for tests and tuning:
//   node tools/run.js Samples/delver.js [seed ...]       (default: 10 seeds)
// It loads the game's compiled scripts (Code/dist) and runs each robot in its
// own context with the same API and loader as the browser's sandbox.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const SCRIPTS = ['rng', 'generator', 'vector', 'fov', 'preciseshadowcasting', 'rules', 'scrolls', 'items', 'seed', 'level',
    'actions', 'helpers', 'sandbox', 'monsters', 'expedition'];

function loadGame() {
    const context = vm.createContext({ console, structuredClone, Math, URL, Blob: class {}, Worker: class {} });
    for (const name of SCRIPTS) {
        vm.runInContext(fs.readFileSync(path.join(ROOT, 'Code/dist', name + '.js'), 'utf8'), context, { filename: name + '.js' });
    }
    // Classes and consts aren't properties of the context: fetch them by name.
    const get = (expr) => vm.runInContext(expr, context);
    // The monster programs, as the page loads them.
    const registerMonster = get('registerMonster');
    for (const file of get('MONSTER_FILES')) registerMonster(fs.readFileSync(path.join(ROOT, 'Monsters', file + '.js'), 'utf8'), file);
    return { context, get };
}

// A trusted robot, run in its own context (as the worker would run it).
function localBot(game, code, seed) {
    const context = vm.createContext({ console: { log() {} }, performance: { now: () => 0 } });   // as in a worker; the loader freezes it
    vm.runInContext(game.get('botApiSource()') + game.get('botLoaderSource()'), context);
    context.__code = code;
    context.__seed = seed;
    const program = vm.runInContext('__loadProgram(__code, __seed)', context);
    return {
        async decide(myData) {
            try {
                context.__myData = myData;
                const action = vm.runInContext('JSON.parse(JSON.stringify(__program_run(__myData) ?? null))',
                    Object.assign(context, { __program_run: (d) => program.run(d) }));
                return { action, shown: program.shown ? JSON.parse(JSON.stringify(program.shown)) : null };
            } catch (e) {
                return { error: String(e && e.message || e) };
            }
        },
        stop() {},
    };
}

// options: { calm: true } for a calm dungeon (no monsters or traps).
async function runExpedition(game, code, seedText, name = 'robot', options = {}) {
    const Expedition = game.get('Expedition');
    const hashSeed = game.get('hashSeed');
    const bot = localBot(game, code, hashSeed(seedText));
    const e = new Expedition(name, seedText, bot, options);
    await e.run();
    return e;
}

// Several robots in one shared dungeon. options: { calm }.
async function runShared(game, codes, seedText, names = [], options = {}) {
    const Expedition = game.get('Expedition'), World = game.get('World'), hashSeed = game.get('hashSeed');
    const world = new World(seedText, options);
    const list = codes.map((code, i) => new Expedition(names[i] || `robot ${i + 1}`, seedText, localBot(game, code, hashSeed(seedText) + i), { dungeon: world }));
    await world.run();
    return list;
}

module.exports = { loadGame, localBot, runExpedition, runShared };

if (require.main === module) {
    (async () => {
        // node tools/run.js robot.js [--calm] [seed ...]
        const args = process.argv.slice(2);
        const calm = args.includes('--calm');
        const [file, ...seeds] = args.filter(a => a !== '--calm');
        const code = fs.readFileSync(file, 'utf8');
        const game = loadGame();
        const list = seeds.length ? seeds : Array.from({ length: 10 }, (_, i) => `trial-${i + 1}`);
        let total = 0, depth = 0;
        for (const seed of list) {
            const t0 = Date.now();
            const e = await runExpedition(game, code, seed, 'robot', { calm });
            total += e.score; depth += e.depth;
            console.log(`${seed.padEnd(14)} depth ${String(e.depth).padStart(2)}  wealth ${String(e.wealth).padStart(5)}  score ${String(e.score).padStart(6)}  ${e.turns} turns ${Date.now() - t0}ms  ${e.ended.text}`);
        }
        console.log(`average depth ${(depth / list.length).toFixed(1)}, average score ${Math.round(total / list.length)}`);
    })();
}
