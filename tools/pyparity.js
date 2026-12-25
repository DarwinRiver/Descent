// Plays the same seeds with a JavaScript robot and its Python twin, in
// Chromium (Playwright), and checks they play out the same, action for action:
//   node tools/pyparity.js Samples/delver.js Samples/delver.py [seed ...]
// Also reports how long Python takes to start and to decide.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');

const ROOT = path.join(__dirname, '..');
const TYPES = { '.js': 'text/javascript', '.wasm': 'application/wasm', '.zip': 'application/zip', '.json': 'application/json', '.html': 'text/html', '.css': 'text/css', '.py': 'text/plain' };

// A static server for the repository (Python robots fetch Pyodide and the library).
function serve() {
    return new Promise(resolve => {
        const server = http.createServer((req, res) => {
            const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
            if (!p.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
            fs.readFile(p, (e, d) => {
                if (e) { res.writeHead(404); res.end(); return; }
                res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' });
                res.end(d);
            });
        }).listen(0, () => resolve(server));
    });
}

// Plays one expedition in the page and returns its result and every action.
async function play(page, code, seed) {
    return page.evaluate(async ({ code, seed }) => {
        await monstersReady;
        const t0 = performance.now();
        const bot = await SandboxedBot.load(code, hashSeed(seed));
        const load = performance.now() - t0;
        const actions = [], decide = bot.decide.bind(bot);
        let ms = 0, slowest = 0, errors = [];
        bot.decide = async (d) => {
            const t = performance.now(); const r = await decide(d); const dt = performance.now() - t;
            ms += dt; slowest = Math.max(slowest, dt);
            if (r.error) errors.push(r.error);
            actions.push(r.error ? 'error' : JSON.stringify(r.action) + (r.shown ? JSON.stringify(r.shown) : ''));
            return r;
        };
        const e = new Expedition('R', seed, bot);
        await e.run();
        bot.stop();
        return { depth: e.depth, wealth: e.wealth, score: e.score, ended: e.ended.text, actions, load: Math.round(load), perTurn: ms / actions.length, slowest: Math.round(slowest), errors: errors.slice(0, 3) };
    }, { code, seed });
}

if (require.main === module) {
    (async () => {
        const [jsFile, pyFile, ...seedArgs] = process.argv.slice(2);
        const seeds = seedArgs.length ? seedArgs : ['trial-1', 'trial-2', 'trial-3'];
        const server = await serve();
        const browser = await chromium.launch();
        const page = await browser.newPage();
        page.on('pageerror', e => console.error('page error:', e.message));
        await page.goto(`http://localhost:${server.address().port}/index.html#workshop`);
        const jsCode = fs.readFileSync(jsFile, 'utf8'), pyCode = fs.readFileSync(pyFile, 'utf8');
        let same = 0;
        for (const seed of seeds) {
            const a = await play(page, jsCode, seed), b = await play(page, pyCode, seed);
            const n = a.actions.findIndex((x, i) => x !== b.actions[i]);
            const identical = n < 0 && a.actions.length === b.actions.length && a.score === b.score;
            if (identical) same++;
            console.log(`${seed.padEnd(12)} JS depth ${a.depth} score ${a.score} | Python depth ${b.depth} score ${b.score} ${identical ? 'SAME' : 'DIFFERENT'}` +
                ` | ${b.actions.length} turns, Python ${b.perTurn.toFixed(2)} ms a turn (slowest ${b.slowest} ms, start ${b.load} ms)` +
                (b.errors.length ? ` | Python errors: ${b.errors.join(' / ')}` : '') + (a.errors.length ? ` | JS errors: ${a.errors.join(' / ')}` : ''));
            if (!identical) {
                const k = n < 0 ? Math.min(a.actions.length, b.actions.length) : n;
                console.log(`  first difference at turn ${k}:\n  JS: ${a.actions[k]}\n  PY: ${b.actions[k]}`);
            }
        }
        console.log(`${same} of ${seeds.length} expeditions identical.`);
        await browser.close();
        server.close();
        process.exit(same === seeds.length ? 0 : 1);
    })();
}

module.exports = { serve, play };
