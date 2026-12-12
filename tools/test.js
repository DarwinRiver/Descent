// Headless checks of the engine: node tools/test.js
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { loadGame, runExpedition, localBot } = require('./run.js');

const ROOT = path.join(__dirname, '..');
const sample = (name) => fs.readFileSync(path.join(ROOT, 'Samples', name), 'utf8');
let passed = 0;
async function check(name, fn) {
    try { await fn(); passed++; console.log(`ok   ${name}`); }
    catch (e) { console.log(`FAIL ${name}\n     ${e.message}`); process.exitCode = 1; }
}

(async () => {
    const game = loadGame();
    const Level = game.get('Level'), hashSeed = game.get('hashSeed'), Expedition = game.get('Expedition'), R = game.get('DescentRules');

    await check('a level depends only on (seed, depth)', () => {
        const a = new Level(hashSeed('ember-falls-417'), 7).toText();
        new Level(hashSeed('other'), 3); new Level(hashSeed('ember-falls-417'), 6);
        const b = new Level(hashSeed('ember-falls-417'), 7).toText();
        assert.strictEqual(a, b);
        assert.notStrictEqual(a, new Level(hashSeed('ember-falls-418'), 7).toText());
    });

    await check('seeds ignore case and surrounding spaces', () => {
        assert.strictEqual(hashSeed('  Ember-Falls '), hashSeed('ember-falls'));
    });

    await check('every level has its Landing, Shaft and (every 5th) Station, far enough apart', () => {
        for (let d = 1; d <= 30; d++) {
            const L = new Level(hashSeed('layout'), d);
            const dist = L.distancesFrom(L.landing);
            assert.ok(dist[L.shaft.x][L.shaft.y] >= R.minShaftDistance, `depth ${d}: shaft too close`);
            assert.strictEqual(L.hasStation, d % R.stationEvery === 0);
            if (L.hasStation) assert.ok(Number.isFinite(dist[L.station.x][L.station.y]), `depth ${d}: Station unreachable`);
            const items = L.items.flat().reduce((n, list) => n + list.length, 0);
            assert.strictEqual(items, R.itemsPerLevel + Math.floor(d / 2));
        }
    });

    await check('the same code on the same seed plays out the same way', async () => {
        const code = sample('delver.js');
        const a = await runExpedition(game, code, 'replay'), b = await runExpedition(game, code, 'replay');
        assert.strictEqual(a.score, b.score);
        assert.strictEqual(a.time, b.time);
        assert.deepStrictEqual(a.log.map(l => l.text), b.log.map(l => l.text));
    });

    for (const name of ['first-steps.js', 'diver.js', 'delver.js']) {
        await check(`${name} plays without errors and gets past Depth 2`, async () => {
            const e = await runExpedition(game, sample(name), 'trial-2');
            assert.strictEqual(e.errors, 0, e.firstError);
            if (name !== 'first-steps.js') assert.ok(e.depth > 2, `only reached depth ${e.depth}`);
            assert.notStrictEqual(e.ended.reason, 'halted', e.ended.text);
        });
    }

    await check('banking only works on a Station, and counts toward the score', async () => {
        const e = new Expedition('t', 'bank', localBot(game, 'function run(d){ return new Send("Ruby"); }', 1));
        e.items.push(game.get('makeItem')('Ruby', 5));
        await e.step();
        assert.strictEqual(e.lastAction.reason, 'not on a Station');
        e.enterLevel(5);
        e.pos = e.level.station;
        await e.step();
        assert.strictEqual(e.vault.length, 1);
        assert.strictEqual(e.wealth, e.vault[0].stats.worth);
        assert.strictEqual(e.score, e.wealth + R.depthScore * 25);
    });

    await check('a Station recharges, and depth pressure drains more deeper down', async () => {
        const e = new Expedition('t', 'charge', localBot(game, 'function run(d){ return new Wait(100); }', 1));
        e.enterLevel(5); e.monsters = []; e.pos = e.level.station; e.energy = 1000;
        await e.step(); await e.step();     // a Wait's energy is settled when it ends
        assert.ok(e.energy > 1000 + 900, `energy ${e.energy}`);
        const f = new Expedition('t', 'drain', localBot(game, 'function run(d){ return new Wait(100); }', 1));
        f.enterLevel(11); f.monsters = [];
        const before = f.energy; await f.step(); await f.step();
        assert.strictEqual(before - f.energy, Math.round(10 * (1 + R.depthDrain * 10)));
    });

    await check('running flat away from a Station ends the expedition and loses what it carries', async () => {
        const e = new Expedition('t', 'flat', localBot(game, 'function run(d){ return new Scan(); }', 1));
        e.items.forEach(i => { if (i.name === 'Scanner') i.isEquipped = true; });
        e.energy = 30;
        await e.run();
        assert.strictEqual(e.ended.reason, 'stranded');
        assert.strictEqual(e.energy, 0);
    });

    await check('a program that keeps failing is stopped', async () => {
        const e = await runExpedition(game, 'function run(d){ return new Descend(); }', 'fail');
        assert.strictEqual(e.ended.reason, 'halted');
        assert.match(e.ended.text, /not on a Drop Shaft/);
    });

    await check('program errors are reported with their line', async () => {
        const e = await runExpedition(game, 'function run(d) {\n  return nope(d);\n}', 'err');
        assert.match(e.firstError, /nope is not defined/);
    });

    await check('every lesson runs without errors, and Lesson 5 beats Lessons 0 to 4 on the same seed', async () => {
        const scores = {};
        for (const file of fs.readdirSync(path.join(ROOT, 'Samples/lessons')).filter(f => f.endsWith('.js')).sort()) {
            scores[file] = 0;
            for (const seed of ['lesson-1', 'lesson-2', 'lesson-3', 'lesson-4', 'lesson-5']) {
                const e = await runExpedition(game, fs.readFileSync(path.join(ROOT, 'Samples/lessons', file), 'utf8'), seed);
                assert.strictEqual(e.firstError || '', '', `${file}: ${e.firstError}`);
                assert.notStrictEqual(e.ended.reason, 'halted', file);
                scores[file] += e.score;
            }
        }
        console.log('     ', JSON.stringify(scores));
        const best = scores['lesson5-survivor.js'];
        for (const [file, score] of Object.entries(scores)) if (file !== 'lesson5-survivor.js') assert.ok(best > score, `${file} ${score} >= Lesson 5 ${best}`);
    });

    await check('monsters depend only on the seed and depth, and keep away from the Landing', () => {
        const spawnMonsters = game.get('spawnMonsters');
        const seed = hashSeed('monsters');
        for (let d = 1; d <= 12; d++) {
            const L = new Level(seed, d);
            const a = spawnMonsters(L, seed, d).map(m => `${m.kind.name}@${m.pos.x},${m.pos.y}`).join(' ');
            const b = spawnMonsters(new Level(seed, d), seed, d).map(m => `${m.kind.name}@${m.pos.x},${m.pos.y}`).join(' ');
            assert.strictEqual(a, b);
            const dist = L.distancesFrom(L.landing);
            for (const m of spawnMonsters(L, seed, d)) {
                assert.ok(dist[m.pos.x][m.pos.y] >= R.monsterSafeDistance - 2, `depth ${d}: ${m.kind.name} too close to the Landing`);
                assert.ok(d >= m.kind.depthMin, `${m.kind.name} on depth ${d}`);
            }
        }
    });

    await check('a robot shot by a monster loses armor, learns where it was shot from, and is destroyed when armor runs out', async () => {
        const e = new Expedition('t', 'fight', localBot(game, 'function run(d){ return new Wait(10); }', 1));
        const Monster = game.get('Monster'), kinds = game.get('MONSTER_KINDS'), Vector = game.get('Vector');
        const turret = kinds.find(k => k.name === 'Sentry Turret');
        e.monsters = [new Monster(0, turret, new Vector(e.pos.x, e.pos.y), 1, 7)];
        // Put the turret next to the robot on an open tile.
        const L = e.level, near = [];
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if ((dx || dy) && L.isWalkable(e.pos.x + dx, e.pos.y + dy)) near.push(new Vector(e.pos.x + dx, e.pos.y + dy));
        e.monsters[0].pos = near[0];
        const armor = e.stats().armor;
        for (let i = 0; i < 20 && e.stats().armor === armor && !e.ended; i++) await e.step();
        assert.ok(e.stats().armor < armor, 'never hit');
        const data = e.myData();
        assert.strictEqual(data.robots[0].lastHit.kind, 'Sentry Turret');
        assert.deepStrictEqual(JSON.stringify(data.robots[0].lastHit.from), JSON.stringify({ x: near[0].x, y: near[0].y }));
        assert.strictEqual(data.monsters.length, 1);
        await e.run();
        assert.strictEqual(e.ended.reason, 'destroyed');
        assert.match(e.ended.text, /by a Sentry Turret/);
    });

    await check('a robot can destroy a monster, which drops its loot', async () => {
        const Monster = game.get('Monster'), kinds = game.get('MONSTER_KINDS'), Vector = game.get('Vector');
        const e = new Expedition('t', 'kill', localBot(game, 'function run(d){ const m = knownMonsters(d)[0]; return m ? new Attack(m.pos) : new Scan(); }', 1));
        const mite = kinds.find(k => k.name === 'Rust Mite');
        const L = e.level;
        let spot = null;
        for (let dx = -3; dx <= 3 && !spot; dx++) for (let dy = -3; dy <= 3 && !spot; dy++) {
            const x = e.pos.x + dx, y = e.pos.y + dy;
            if ((dx || dy) && Math.hypot(dx, dy) > 1.5 && L.isWalkable(x, y) && game.get('clearLine')(L.tiles, game.get('TILES'), e.pos, { x, y })) spot = new Vector(x, y);
        }
        e.monsters = [new Monster(0, mite, spot, 1, 3)];
        e.monsters[0].run = () => new (game.get('Wait'))(50);    // a mite that keeps still
        for (let i = 0; i < 10 && e.monsters[0].alive; i++) await e.step();
        assert.ok(!e.monsters[0].alive, 'the mite survived');
        assert.ok(L.items[spot.x][spot.y].some(i => i.name === 'Scrap'), 'no Scrap dropped');
        assert.strictEqual(e.kills.length, 1);
    });

    await check('every JavaScript sample and lesson has a Python twin', () => {
        for (const dir of ['Samples', 'Samples/lessons']) {
            for (const file of fs.readdirSync(path.join(ROOT, dir)).filter(f => f.endsWith('.js'))) {
                assert.ok(fs.existsSync(path.join(ROOT, dir, file.replace(/\.js$/, '.py'))), `${dir}/${file} has no .py twin`);
            }
        }
    });

    await check('trials: seeds come from the phrase, and the comparison is paired by seed', () => {
        const trialSeeds = game.get('trialSeeds'), compareTrials = game.get('compareTrials'), summarize = game.get('summarize');
        assert.strictEqual(JSON.stringify(trialSeeds(' ember ', 3)), JSON.stringify(['ember #1', 'ember #2', 'ember #3']));
        const r = (score) => ({ score, depth: 10, wealth: 0 });
        const before = [100, 200, 300, 400].map(r);
        assert.match(compareTrials(before, before).verdict, /exactly as before/);
        const better = compareTrials([110, 215, 305, 420].map(r), before);
        assert.strictEqual(better.better, 4);
        assert.strictEqual(better.verdict, 'a clear improvement');
        const mixed = compareTrials([150, 150, 350, 350].map(r), before);
        assert.match(mixed.verdict, /no clear difference/);
        assert.strictEqual(compareTrials([90, 190, 280, 390].map(r), before).verdict, 'clearly worse');
        const s = summarize(before);
        assert.strictEqual(s.mean, 250);
        assert.ok(Math.abs(s.error - Math.sqrt(16666.67 / 4)) < 0.01);
    });

    console.log(`${passed} passed`);
})();
