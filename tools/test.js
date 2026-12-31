// Headless checks of the engine: node tools/test.js
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { loadGame, runExpedition, runShared, localBot } = require('./run.js');

const ROOT = path.join(__dirname, '..');
const sample = (name) => fs.readFileSync(path.join(ROOT, 'Samples', name), 'utf8');
let passed = 0;
async function check(name, fn) {
    try { await fn(); passed++; console.log(`ok   ${name}`); }
    catch (e) { console.log(`FAIL ${name}\n     ${e.message}`); process.exitCode = 1; }
}

(async () => {
    const game = loadGame();
    const Level = game.get('Level'), LOCKED = game.get('LOCKED'), hashSeed = game.get('hashSeed'), Expedition = game.get('Expedition'), R = game.get('DescentRules');

    // The old starting kit (the Blaster and Armor are now in the Depth 2 supply cache), for tests of fighting.
    const kit = (e) => { for (const n of ['Armor', 'Blaster']) { const it = game.get('makeItem')(n, 0); it.isEquipped = true; e.items.unshift(it); } return e; };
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
            assert.strictEqual(L.hasStation, d % R.stationEvery === 0 || R.extraStations.includes(d));
            if (L.hasStation) assert.ok(Number.isFinite(dist[L.station.x][L.station.y]), `depth ${d}: Station unreachable`);
            const items = L.items.flat().reduce((n, list) => n + list.length, 0);
            const usual = Math.min(R.itemsMax, R.itemsPerLevel + Math.floor(R.itemsPerDepth * (d - 1)));
            assert.ok(items >= (L.hasStation ? Math.round(usual * R.stationLoot) : usual), `depth ${d}: too few items`);
        }
    });

    await check('vaults are sealed by a Locked Door, with a Keycard the robot can reach; traps keep away from the Landing', () => {
        let vaults = 0, traps = 0, shrines = 0, turrets = 0;
        for (const seedText of ['rooms-1', 'rooms-2', 'rooms-3']) for (let d = 1; d <= 40; d++) {
            const L = new Level(hashSeed(seedText), d);
            const dist = L.distancesFrom(L.landing);
            for (const room of L.rooms) {
                if (room.kind === 'shrine') shrines++;
                if (room.kind === 'turret') { turrets++; assert.strictEqual(L.guards.length, 1); }
                if (room.kind !== 'vault') continue;
                vaults++;
                for (let x = room.x1; x <= room.x2; x++) for (let y = room.y1; y <= room.y2; y++) assert.ok(!Number.isFinite(dist[x][y]), `depth ${d}: the vault is open`);
                const keycards = [];
                for (let x = 0; x < L.size; x++) for (let y = 0; y < L.size; y++) if (L.items[x][y].some(i => i.name === 'Keycard')) keycards.push(dist[x][y]);
                assert.ok(keycards.some(Number.isFinite), `depth ${d}: no reachable Keycard`);
                assert.ok(L.tiles.flat().includes(LOCKED));
            }
            for (const t of L.traps) { traps++; assert.ok(dist[t.x][t.y] >= 4 || L.rooms.some(r => r.kind === 'shrine'), `depth ${d}: trap next to the Landing`); }
            assert.ok(Number.isFinite(dist[L.shaft.x][L.shaft.y]));
            if (d < R.trapsFrom) assert.strictEqual(L.traps.length, 0);
        }
        assert.ok(vaults > 3 && traps > 20 && shrines > 3 && turrets > 3, `vaults ${vaults}, traps ${traps}, shrines ${shrines}, turret rooms ${turrets}`);
    });

    await check('one Shop in each stretch of five levels, never on a Station level, reachable and away from the Landing', () => {
        const shopDepthIn = game.get('shopDepthIn'), SHOP = game.get('SHOP');
        for (const seedText of ['shops-1', 'shops-2', 'shops-3']) {
            const seed = hashSeed(seedText);
            const depths = [];
            for (let d = 1; d <= 25; d++) {
                const L = new Level(seed, d);
                assert.strictEqual(L.hasShop, shopDepthIn(seed, d) === d);
                if (!L.hasShop) { assert.strictEqual(L.shop, null); continue; }
                depths.push(d);
                assert.ok(!L.hasStation, `depth ${d}: Shop on a Station level`);
                const dist = L.distancesFrom(L.landing);
                assert.ok(dist[L.shop.x][L.shop.y] >= 6 && Number.isFinite(dist[L.shop.x][L.shop.y]), `depth ${d}: Shop too close or unreachable`);
                assert.strictEqual(L.tiles[L.shop.x][L.shop.y], SHOP);
                assert.strictEqual(L.items[L.shop.x][L.shop.y].length, 0);
                assert.ok(L.stock.some(o => o.name === 'Repair Kit') && L.stock.length >= 4);
                for (const o of L.stock) assert.ok(o.price > game.get('makeItem')(o.name, d).stats.worth * R.sellRate, `${o.name} is cheaper to buy than to sell`);
            }
            // None above the Shops challenge (Depth 9); then one in each stretch of five.
            assert.strictEqual(depths.length, 4, `${seedText}: Shops on ${depths}`);
            assert.strictEqual(depths[0], R.shopFrom);
            depths.slice(1).forEach((d, i) => assert.ok(d > 5 * (i + 2) && d < 5 * (i + 3), `${seedText}: Shop on ${d}`));
        }
    });

    await check('a robot arrives knowing nothing of a level: it finds the shaft by scanning, and feels the tiles around it', () => {
        const e = new Expedition('t', 'fog', localBot(game, 'function run(d){ return new Wait(1); }', 1), { calm: true });
        let my = e.myData();
        assert.strictEqual(my.shaft, null);
        const known = my.tileMap.flat().filter(t => t >= 0).length;
        assert.ok(known <= 9, `knows ${known} tiles on arrival`);
        // Stand next to the shaft: it feels it.
        const s = e.level.shaft, Vector = game.get('Vector');
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
            if ((dx || dy) && e.level.isWalkable(s.x + dx, s.y + dy)) { e.pos = new Vector(s.x + dx, s.y + dy); dx = dy = 2; }
        }
        e.seeOwnTile();
        assert.deepStrictEqual(e.myData().shaft, { x: s.x, y: s.y });
        // A scan charts what's in sight.
        const f = new Expedition('t', 'fog', localBot(game, 'function run(d){ return new Wait(1); }', 1), { calm: true });
        f.carryOut(new (game.get('Scan'))());
        assert.ok(f.myData().tileMap.flat().filter(t => t >= 0).length > 20);
    });

    await check('robots start with only a Scanner; Depth 5 and Depth 15 have supply caches near the Landing', async () => {
        const e = new Expedition('g', 'gear-1', localBot(game, 'function run(d){ return new Wait(1); }', 1));
        assert.strictEqual(e.items.map(i => i.name + (i.isEquipped ? '*' : '')).join(','), 'Scanner*');
        // Without a Scanner equipped, the robot doesn't sense the tiles around it.
        const blind = new Expedition('b', 'gear-1', localBot(game, 'function run(d){ return new Wait(1); }', 1));
        blind.items[0].isEquipped = false;
        blind.tileMap.forEach(col => col.fill(-1));
        blind.seeOwnTile();
        assert.strictEqual(blind.tileMap.flat().filter(t => t >= 0).length, 1, 'only its own tile');
        // gearUp swaps the Scanner for a better one.
        const up = new Expedition('u', 'gear-1', localBot(game, 'function run(d){ return new Wait(1); }', 1));
        up.items.push(game.get('makeItem')('Long-range Scanner', 7));
        const gearUp = game.get('gearUp');
        for (let k = 0; k < 3; k++) { const a = gearUp(up.myData()); if (a) up.carryOut(a); }
        assert.ok(up.items.some(i => i.name === 'Long-range Scanner' && i.isEquipped) && !up.items.some(i => i.name === 'Scanner' && i.isEquipped));
        assert.strictEqual(up.stats().scanRange, 9);
        for (const seed of ['gear-1', 'gear-2', 'gear-3', 'gear-4', 'gear-5']) {
            for (const [depth, names] of [[R.cacheDepth, R.cacheItems], [R.gearCacheDepth, R.gearCacheItems]]) {
                const lv = new Level(hashSeed(seed), depth);
                for (const n of names) {
                    const it = lv.cache.find(c => c.item.name === n);
                    assert.ok(it, seed + ': no ' + n);
                    const d = Math.max(Math.abs(it.pos.x - lv.landing.x), Math.abs(it.pos.y - lv.landing.y));
                    assert.ok(d <= 8, seed + ': ' + n + ' is ' + d + ' from the Landing');
                }
            }
        }
        // A robot that fetches and equips the cache carries a bigger battery below Depth 5.
        const r = await runExpedition(game, 'function run(d){ return gearUp(d) || fetchGear(d) || (onStation(d) && d.energy < d.maxEnergy ? new Wait(100) : headDown(d)); }', 'gear-1', 'g', { calm: true });
        assert.ok(r.depth > R.cacheDepth, `depth ${r.depth}`);
        assert.ok(r.items.some(i => i.name === 'Capacitor' && i.isEquipped), JSON.stringify(r.items.map(i => i.name)));
        assert.strictEqual(r.stats().maxEnergy, R.maxEnergy + 4000);
    });

    await check('a shared dungeon has a supply cache for every robot; Station repair adds up over short actions', async () => {
        const World = game.get('World'), Vector = game.get('Vector');
        const w = new World('cache-share');
        for (const n of ['A', 'B', 'C']) new Expedition(n, 'cache-share', localBot(game, 'function run(d){ return new Wait(1); }', 1), { dungeon: w });
        const lv = w.floor(R.cacheDepth).level;
        assert.strictEqual(lv.cache.length, 3 * R.cacheItems.length);
        // ... and each robot takes one copy of each item: the others are left for the other robots.
        const a = w.robots[0], name = R.cacheItems[0];
        a.enterLevel(R.cacheDepth);
        a.pos = lv.cache[0].pos;
        a.seeOwnTile();
        const copies = () => lv.items[a.pos.x][a.pos.y].filter(i => i.name === name).length;
        assert.strictEqual(copies(), 3);
        a.time = a.robotReady; a.carryOut(new (game.get('Take'))(name));
        assert.strictEqual(a.lastAction.status, 'done', a.lastAction.reason);
        assert.strictEqual(copies(), 2);
        assert.ok(!a.itemMap[a.pos.x][a.pos.y].some(i => i.name === name), 'it no longer sees the other copies');
        a.time = a.robotReady; a.carryOut(new (game.get('Take'))(name));
        assert.strictEqual(a.lastAction.status, 'failed');
        assert.match(a.lastAction.reason, /one Capacitor for each robot/);
        assert.strictEqual(copies(), 2);
        // Repair: 50 one-tick waits on a Station repair as much as one 50-tick wait would.
        const e = kit(new Expedition('r', 'repair-1', localBot(game, 'function run(d){ return new Wait(1); }', 1)));
        e.level.station = new Vector(e.pos.x, e.pos.y);
        const armor = e.items.find(i => i.name === 'Armor');
        armor.stats.armor = 10;
        for (let k = 0; k < 50; k++) e.account(1, 1, 'wait');
        assert.ok(armor.stats.armor >= 10 + Math.floor(50 / R.stationRepairInterval) - 1, `armor ${armor.stats.armor}`);
    });

    await check('a calm dungeon has the same levels, with no monsters and no traps', async () => {
        const code = 'function run(d){ return headDown(d); }';
        const calm = await runExpedition(game, code, 'calm-1', 'c', { calm: true });
        const normal = await runExpedition(game, code, 'calm-1', 'n');
        assert.ok(calm.calm && !normal.calm);
        assert.strictEqual(calm.monsters.length, 0);
        assert.strictEqual(calm.level.traps.length, 0);
        assert.strictEqual(calm.kills.length + calm.feed.filter(f => f.kind === 'trap').length, 0);
        const e = new Expedition('t', 'calm-2', localBot(game, 'function run(d){ return new Wait(1); }', 1), { calm: true });
        assert.strictEqual(e.myData().calm, true);
        const World = game.get('World');
        assert.ok(new World('calm-1').floor(R.monstersFrom + 2).monsters.length > 0, 'monsters in a normal dungeon');
        assert.strictEqual(new World('calm-1', { calm: true }).floor(R.monstersFrom + 2).monsters.length, 0);
    });

    await check('goTo without a position fails and says why (a missing return, or a shaft not seen yet)', async () => {
        const e = new Expedition('t', 'nowhere', localBot(game, 'function run(d){ return goTo(d, null); }', 1));
        await e.step();
        assert.strictEqual(e.lastAction.status, 'failed');
        assert.match(e.lastAction.reason, /goTo was given no position/);
        assert.match(game.get('pythonize')(e.lastAction.reason), /go_to was given no position.*None/);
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

    await check('each Warden with a Station below it that the robot reached adds the Warden bonus', async () => {
        const e = new Expedition('t', 'wardens', localBot(game, 'function run(d){ return new Wait(1); }', 1));
        // A Warden counts once the robot has stood on a Station below it.
        const at = (d, s) => { e.depth = d; e.deepestStation = s; return [e.wardensPassed, e.score - e.wealth - R.depthScore * d * d]; };
        assert.deepStrictEqual(at(20, 20), [0, 0]);
        assert.deepStrictEqual(at(21, 20), [0, 0], 'arriving on 21 is not enough');
        assert.deepStrictEqual(at(21, 21), [1, R.wardenBonus]);
        assert.deepStrictEqual(at(26, 25), [1, R.wardenBonus]);
        assert.deepStrictEqual(at(30, 30), [2, 2 * R.wardenBonus]);
        assert.ok(game.get('isStationDepth')(21), 'a Station just past The Foreman');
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

    await check('a Station holds stationFills batteries for each robot on each level, repairs included; then Wait there fails', async () => {
        const e = kit(new Expedition('s', 'reserve-1', localBot(game, 'function run(d){ return new Wait(1); }', 1)));
        const Vector = game.get('Vector');
        e.level.station = new Vector(e.pos.x, e.pos.y);
        e.energy = 0.5 * e.stats().maxEnergy;
        assert.strictEqual(e.myData().stationCharge, R.stationFills * e.stats().maxEnergy * (e.level.hasStation ? 1 : 0));
        const before = e.energy;
        e.account(0, 100, 'wait');
        assert.strictEqual(e.energy, Math.min(e.stats().maxEnergy, before + 100 * R.stationCharge));
        assert.strictEqual(e.stationLeft, R.stationFills * e.stats().maxEnergy - (e.energy - before));
        e.stationUsed = R.stationFills * e.stats().maxEnergy - 30; e.energy = 100;
        e.account(0, 100, 'wait');
        assert.strictEqual(e.energy, 130, 'only what was left');
        assert.strictEqual(e.stationLeft, 0);
        e.time = e.robotReady; e.carryOut(new (game.get('Wait'))(10));
        assert.strictEqual(e.lastAction.status, 'failed');
        assert.match(e.lastAction.reason, /no charge left/);
        const useWhenNeeded = game.get('useWhenNeeded');
        const f = new Expedition('c', 'cell-1', localBot(game, 'function run(d){ return new Wait(1); }', 1));
        f.items.push(game.get('makeItem')('Battery Cell', 9)); f.energy = 300;
        const act = useWhenNeeded(f.myData());
        assert.ok(act && act.command === 'use', 'a Battery Cell is used with a 4500 battery: ' + JSON.stringify(act));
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

    await check('the lesson ladder: every lesson runs without errors and goes deeper than the one before', async () => {
        const files = fs.readdirSync(path.join(ROOT, 'Samples/lessons')).filter(f => f.endsWith('.js')).sort();
        assert.strictEqual(files.length, 6);
        const depth = {};
        for (const file of files) {
            const code = fs.readFileSync(path.join(ROOT, 'Samples/lessons', file), 'utf8');
            const depths = [];
            for (let k = 1; k <= 6; k++) {
                const e = await runExpedition(game, code, `lesson-${k}`, file);
                assert.strictEqual(e.firstError || '', '', `${file}: ${e.firstError}`);
                depths.push(e.depth);
            }
            depths.sort((a, b) => a - b);
            depth[file] = (depths[2] + depths[3]) / 2;     // the median
        }
        console.log('     ', JSON.stringify(depth));
        for (let i = 1; i < files.length; i++) assert.ok(depth[files[i]] > depth[files[i - 1]], `${files[i]} ${depth[files[i]]} <= ${files[i - 1]} ${depth[files[i - 1]]}`);
    });

    await check('monsters depend only on the seed and depth, and keep away from the Landing', () => {
        const spawnMonsters = game.get('spawnMonsters');
        const seed = hashSeed('monsters');
        for (let d = 14; d <= 26; d++) {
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
        const e = kit(new Expedition('t', 'fight', localBot(game, 'function run(d){ return new Wait(10); }', 1)));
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
        const e = kit(new Expedition('t', 'kill', localBot(game, 'function run(d){ const m = knownMonsters(d)[0]; return m ? new Attack(m.pos) : new Scan(); }', 1)));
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

    // A robot on Depth 1 with no monsters about, whose turns the test plays by hand.
    const bench = () => {
        const e = kit(new Expedition('t', 'devices', localBot(game, 'function run(d){ return new Wait(1); }', 1)));
        e.monsters = [];
        return e;
    };
    const make = (name) => game.get('makeItem')(name, 1);
    const Use = game.get('Use'), Vector = game.get('Vector'), Move = game.get('Move'), Equip = game.get('Equip'), Scan = game.get('Scan');
    const openNeighbour = (e) => {
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
            const x = e.pos.x + dx, y = e.pos.y + dy;
            if ((dx || dy) && e.level.tiles[x][y] === 0) return new Vector(x, y);
        }
        throw new Error('no open floor next to the Landing');
    };

    await check('Repair Kits, Battery Cells and the Cargo Beacon do what they say, and are used up', () => {
        const e = bench();
        const armor = e.items.find(i => i.name === 'Armor');
        e.items.push(make('Repair Kit'));
        e.carryOut(new Use('Repair Kit'));
        assert.strictEqual(e.lastAction.status, 'failed', 'a Repair Kit with nothing to repair');
        assert.ok(e.items.some(i => i.name === 'Repair Kit'), 'kept when it failed');
        armor.stats.armor = 10;
        e.carryOut(new Use('Repair Kit'));
        assert.strictEqual(armor.stats.armor, 60);
        assert.ok(!e.items.some(i => i.name === 'Repair Kit'), 'used up');
        e.energy = 1000;
        e.items.push(make('Battery Cell'));
        e.carryOut(new Use('Battery Cell'));
        const full = Math.min(e.stats().maxEnergy, 1000 + R.batteryCharge);
        assert.ok(e.energy > full - 500 && e.energy <= full, `energy ${e.energy}`);
        e.items.push(make('Ruby'), make('Cargo Beacon'));
        e.time = e.robotReady;
        e.carryOut(new Use('Cargo Beacon'));
        assert.ok(e.vault.some(i => i.name === 'Ruby') && !e.items.some(i => !i.isEquipped), 'beaconed to the vault');
        assert.ok(e.robotReady - e.time > R.beaconTicks, 'the Beacon takes its time');
    });

    await check('an Unknown Device keeps its secret from the robot until it is identified; a faulty one works in reverse', () => {
        const disguise = game.get('disguise');
        const e = bench();
        e.items.push(disguise(make('Capacitor'), false));
        const seen = JSON.stringify({ ...e.myData(), rules: null });
        assert.ok(seen.includes('Unknown Device') && !seen.includes('Capacitor'), 'the robot can see what it is');
        e.carryOut(new Equip('Unknown Device'));
        assert.strictEqual(e.stats().maxEnergy, R.maxEnergy + 4000);
        assert.ok(e.items.some(i => i.name === 'Capacitor' && i.isEquipped));

        const f = bench();
        f.items.push(disguise(make('Capacitor'), true));
        f.carryOut(new Equip('Unknown Device'));
        assert.strictEqual(f.stats().maxEnergy, R.maxEnergy - 4000);
        assert.ok(f.items.some(i => i.faulty));
        const before = f.energy;
        f.time = f.robotReady;
        f.carryOut(new Move(openNeighbour(f)));
        assert.ok(before - f.energy > f.actionTime(), 'a faulty device drains energy');
    });

    await check('traps: a Sensor finds them; Snares hold, Shock Plates hurt, Pits drop the robot a level', () => {
        const e = bench();
        const spot = openNeighbour(e);
        e.level.traps = [{ x: spot.x, y: spot.y, kind: 'Snare', sprung: false }];
        assert.strictEqual(e.myData().traps.length, 0, 'a hidden trap');
        const sensor = make('Sensor'); e.items.push(sensor);
        e.carryOut(new Equip('Sensor'));
        e.time = e.robotReady; e.carryOut(new Scan());
        assert.strictEqual(e.myData().traps.length, 1, 'the Sensor found it');
        e.time = e.robotReady; e.carryOut(new Move(spot));
        assert.ok(e.robotReady - e.time >= R.snareTicks, 'held by the Snare');
        assert.ok(e.myData().traps[0].sprung);

        const s = bench();
        const p = openNeighbour(s);
        s.level.traps = [{ x: p.x, y: p.y, kind: 'Shock Plate', sprung: false }];
        s.carryOut(new Move(p));
        assert.strictEqual(s.stats().armor, 60 - R.shockDamage);

        const d = bench();
        const q = openNeighbour(d);
        d.level.traps = [{ x: q.x, y: q.y, kind: 'Pit', sprung: false }];
        d.carryOut(new Move(q));
        assert.strictEqual(d.depth, 2);
        assert.ok(!d.pos.isEqualTo(d.level.landing), 'lands away from the Landing');
        assert.strictEqual(d.stats().armor, 60 - R.pitDamage);
    });

    await check('on a Shop, a robot sells for credits and buys what it can pay for, while stock lasts', () => {
        const Sell = game.get('Sell'), Buy = game.get('Buy');
        const e = bench();
        e.items.push(make('Ruby'));
        e.carryOut(new Sell('Ruby'));
        assert.match(e.lastAction.reason, /not on a Shop/);
        e.level.shop = e.pos;
        e.level.stock = [{ name: 'Repair Kit', price: 20, count: 1 }, { name: 'Railgun', price: 999, count: 1 }];
        const worth = e.items.find(i => i.name === 'Ruby').stats.worth;
        e.time = e.robotReady; e.carryOut(new Sell('Ruby'));
        assert.strictEqual(e.credits, Math.round(worth * R.sellRate));
        assert.ok(!e.items.some(i => i.name === 'Ruby'));
        // Equipped gear can be sold too (like Send): it comes off first.
        e.time = e.robotReady; e.carryOut(new Sell('Scanner'));
        assert.ok(!e.items.some(i => i.name === 'Scanner'));
        e.credits = 0;
        e.credits = 30;
        e.time = e.robotReady; e.carryOut(new Buy('Railgun'));
        assert.match(e.lastAction.reason, /costs 999/);
        e.time = e.robotReady; e.carryOut(new Buy('Repair Kit'));
        assert.strictEqual(e.credits, 10);
        assert.ok(e.items.some(i => i.name === 'Repair Kit' && !i.hidden));
        e.time = e.robotReady; e.carryOut(new Buy('Repair Kit'));
        assert.match(e.lastAction.reason, /sold out/);
        e.time = e.robotReady; e.carryOut(new Buy('Grapple'));
        assert.match(e.lastAction.reason, /doesn't sell/);
        const my = e.myData();
        assert.strictEqual(my.credits, 10);
        assert.deepStrictEqual(my.stock.map(o => o.name), ['Railgun']);
        assert.strictEqual(e.score, e.wealth + R.depthScore, 'credits counted in the score');
    });

    await check('a Keycard opens a Locked Door next to the robot; a Mine hurts the monster that steps on it', () => {
        const e = bench();
        const door = openNeighbour(e);
        e.level.tiles[door.x][door.y] = LOCKED;
        e.items.push(make('Keycard'));
        e.carryOut(new Use('Keycard'));
        assert.strictEqual(e.level.tiles[door.x][door.y], game.get('DOOR'));
        assert.ok(!e.items.some(i => i.name === 'Keycard'));

        const m = bench();
        m.items.push(make('Mine'));
        m.carryOut(new Use('Mine'));
        assert.strictEqual(m.level.mines.length, 1);
        const mine = m.level.mines[0];
        const step = openNeighbour(m);
        m.time = m.robotReady; m.carryOut(new Move(step));
        // A Sentry Turret (24 armor), made to walk onto the Mine.
        const Monster = game.get('Monster'), turret = game.get('MONSTER_KINDS').find(k => k.name === 'Sentry Turret');
        let start = null;
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
            const x = mine.x + dx, y = mine.y + dy;
            if ((dx || dy) && m.level.isWalkable(x, y) && !(x === m.pos.x && y === m.pos.y)) start = new Vector(x, y);
        }
        assert.ok(start, 'room for the monster');
        const monster = new Monster(0, turret, start, 1, 7);
        m.monsters = [monster];
        monster.run = () => new Move(mine);
        monster.ready = m.time;
        const before = monster.stats.armor;
        m.robotReady = m.time + 50;
        m.runMonsters();
        assert.strictEqual(m.level.mines.length, 0, 'the Mine went off');
        assert.strictEqual(before - monster.stats.armor, R.mineDamage);
    });

    await check('the Grapple jumps; Sonar finds every monster; an EMP Charge hits those close by; a Decoy makes a noise over there', () => {
        const e = bench();
        const clearLine = game.get('clearLine'), TILES = game.get('TILES');
        let target = null;
        for (let dx = -5; dx <= 5; dx++) for (let dy = -5; dy <= 5; dy++) {
            const x = e.pos.x + dx, y = e.pos.y + dy;
            if (Math.hypot(dx, dy) >= 3 && Math.hypot(dx, dy) <= 5 && e.level.isWalkable(x, y) && clearLine(e.level.tiles, TILES, e.pos, { x, y })) target = new Vector(x, y);
        }
        assert.ok(target, 'somewhere to jump to');
        e.items.push(make('Grapple'));
        e.carryOut(new Use('Grapple', target));
        assert.ok(e.pos.isEqualTo(target), 'it jumped');
        assert.ok(e.items.some(i => i.name === 'Grapple'), 'the Grapple is kept');

        const Monster = game.get('Monster'), mite = game.get('MONSTER_KINDS').find(k => k.name === 'Rust Mite');
        const near = openNeighbour(e);
        e.monsters = [new Monster(0, mite, near, 1, 1), new Monster(1, mite, new Vector(e.level.shaft.x, e.level.shaft.y), 1, 2)];
        e.items.push(make('Sonar'), make('EMP Charge'), make('Decoy'));
        e.time = e.robotReady; e.carryOut(new Use('Sonar'));
        assert.strictEqual(e.myData().monsters.length, 2, 'Sonar saw both');
        e.time = e.robotReady; e.carryOut(new Use('EMP Charge'));
        assert.ok(!e.monsters[0].alive, 'the EMP destroyed the mite next to it');
        assert.ok(e.monsters[1].alive, 'the far one was out of reach');
        e.time = e.robotReady; e.carryOut(new Use('Decoy', target));
        const last = e.noises[e.noises.length - 1];
        assert.ok(last.x === target.x && last.y === target.y && last.loudness === R.decoyNoise && last.source === -1, 'a Decoy noise, as if the robot made it');
    });

    // ----------------------------------------------------------- Milestone 5
    await check('each band has its own terrain, and Station levels have their Wardens', () => {
        const count = (text, ch) => text.split('').filter(c => c === ch).length;
        let sums = {};
        for (const depth of [3, 19, 21, 24, 29, 37]) {
            sums[depth] = { water: 0, vent: 0, pad: 0 };
            for (const seed of ['a', 'b', 'c']) {
                const t = new Level(hashSeed(seed), depth).toText();
                sums[depth].water += count(t, '~'); sums[depth].vent += count(t, '^'); sums[depth].pad += count(t, '=');
            }
        }
        // Each terrain arrives with its challenge (Water at 21, Heat at 27), then stays.
        assert.deepStrictEqual(sums[3], { water: 0, vent: 0, pad: 0 }, 'Upper Workings: plain');
        assert.deepStrictEqual(sums[19], { water: 0, vent: 0, pad: 0 }, 'Upper Workings: plain');
        assert.ok(sums[21].water > 10 && sums[21].vent === 0, `Flooded Vaults: ${JSON.stringify(sums[21])}`);
        assert.ok(sums[24].water > 0 && sums[24].vent === 0, `Flooded Vaults before the Heat challenge: ${JSON.stringify(sums[24])}`);
        assert.ok(sums[29].water > 0 && sums[29].vent > 0 && sums[29].pad > 0, `The Foundry: ${JSON.stringify(sums[29])}`);
        assert.ok(sums[37].water > 0 && sums[37].vent > 0 && sums[37].pad > 0, `The Deep: ${JSON.stringify(sums[37])}`);
        for (const d of [3, 5, 10, 15]) assert.strictEqual(new Level(hashSeed('w'), d).wardens.length, 0, `the Station on Depth ${d} is unguarded`);
        assert.deepStrictEqual([20, 25, 30, 35].map(d => new Level(hashSeed('w'), d).wardens[0]), ['The Foreman', 'The Teller', 'Crucible', 'The Archivist']);
        const echoes = new Level(hashSeed('w'), 40);
        assert.strictEqual(echoes.wardens.length, 2);
        assert.notStrictEqual(echoes.wardens[0], echoes.wardens[1]);
        assert.strictEqual(new Level(hashSeed('w'), 6).wardens.length, 0);
        const L = new Level(hashSeed('w'), 20);
        assert.ok(L.lair.length > 3 && !L.lair.some(p => L.station && p.isEqualTo(L.station)), 'a lair, without the Station');
        const ms = game.get('spawnMonsters')(L, hashSeed('w'), 20);
        const foreman = ms.find(m => m.kind.name === 'The Foreman');
        assert.ok(foreman && foreman.pos.getDistanceTo(L.shaft) < 2.5, 'the Foreman stands by the shaft');
    });

    await check('Water takes twice as long to cross and doubles EM damage, unless the robot has an Insulated Hull', () => {
        const e = bench();
        const step = openNeighbour(e);
        const WATER = game.get('WATER');
        e.level.tiles[step.x][step.y] = WATER;
        e.time = e.robotReady; const t0 = e.time;
        e.carryOut(new Move(step));
        const diagonal = step.x !== e.level.landing.x && step.y !== e.level.landing.y;
        assert.strictEqual(e.robotReady - t0 - 1, Math.round(e.actionTime() * (diagonal ? 1.41 : 1) * 2));
        const armor = () => e.stats().armor;
        let a = armor();
        e.damageRobot([0, 0, 3], 'a test');
        assert.strictEqual(a - armor(), 6, 'doubled in Water');
        e.items.push(make('Insulated Hull'));
        e.items[e.items.length - 1].isEquipped = true;
        a = armor();
        e.damageRobot([0, 0, 3], 'a test');
        assert.strictEqual(a - armor(), 3, 'not with an Insulated Hull');
    });

    await check('a Vent burns the robot standing on it; a Charging Pad charges it until it is drained', () => {
        const e = bench();
        const step = openNeighbour(e);
        e.level.tiles[step.x][step.y] = game.get('VENT');
        e.time = e.robotReady; e.carryOut(new Move(step));
        const a = e.stats().armor;
        e.carryOut(new (game.get('Wait'))(120)); e.time = e.robotReady; e.terrain();
        assert.ok(a - e.stats().armor >= 2 * R.ventDamage, `burned ${a - e.stats().armor}`);

        const p = bench();
        const pad = openNeighbour(p);
        p.level.tiles[pad.x][pad.y] = game.get('PAD');
        p.level.padCharge.set(`${pad.x},${pad.y}`, R.padCapacity);
        p.time = p.robotReady; p.carryOut(new Move(pad));
        p.energy = 1000;
        const wait = (ticks) => { p.time = p.robotReady; p.carryOut(new (game.get('Wait'))(ticks)); p.time = p.robotReady; p.settleWait(); };
        wait(100);
        assert.ok(p.energy > 1000 + 100 * R.padRate - 50, `energy ${p.energy}`);
        for (let i = 0; i < 20; i++) wait(100);
        assert.strictEqual(p.level.padCharge.get(`${pad.x},${pad.y}`), 0, 'drained');
    });

    await check('band monsters: the Slag Golem shrugs off heat, the Leech Drone drains, the Wisp hides, the Mimic poses as treasure', () => {
        const Monster = game.get('Monster'), kinds = game.get('MONSTER_KINDS');
        const kind = (n) => kinds.find(k => k.name === n);
        const e = bench();
        const spot = openNeighbour(e);
        const golem = new Monster(0, kind('Slag Golem'), spot, 11, 5);
        e.monsters = [golem];
        const armor = golem.stats.armor;
        e.hitMonster(golem, [0, 20, 0]);
        assert.strictEqual(golem.stats.armor, armor, 'immune to Thermal');
        e.hitMonster(golem, [5, 0, 0]);
        assert.ok(golem.stats.armor < armor, 'not to Kinetic');
        e.see(golem);
        const d = e.myData();
        assert.strictEqual(game.get('hitDamage')(d, d.robots[0], d.monsters[0]), 0, 'hitDamage knows (a Blaster only)');

        const l = bench();
        const leech = new Monster(0, kind('Leech Drone'), openNeighbour(l), 6, 5);
        l.monsters = [leech];
        const energy = l.energy;
        l.hitRobot(leech);
        assert.ok(energy - l.energy >= 150, 'drained');

        const w = bench();
        let far = null;
        for (let dx = -6; dx <= 6 && !far; dx++) for (let dy = -6; dy <= 6 && !far; dy++) {
            const x = w.pos.x + dx, y = w.pos.y + dy;
            if (Math.hypot(dx, dy) > 3 && w.level.isWalkable(x, y) && game.get('clearLine')(w.level.tiles, game.get('TILES'), w.pos, { x, y })) far = new Vector(x, y);
        }
        assert.ok(far, 'a spot in sight');
        w.monsters = [new Monster(0, kind('Wisp'), far, 16, 5)];
        w.time = w.robotReady; w.carryOut(new Scan());
        assert.strictEqual(w.myData().monsters.length, 0, 'cloaked');
        w.items.push(make('Sensor')); w.items[w.items.length - 1].isEquipped = true;
        w.time = w.robotReady; w.carryOut(new Scan());
        assert.strictEqual(w.myData().monsters.length, 1, 'a Sensor sees it');

        const m = bench();
        m.monsters = [new Monster(0, kind('Mimic'), far, 7, 5)];
        m.time = m.robotReady; m.carryOut(new Scan());
        const shown = m.myData().itemMap[far.x][far.y];
        assert.ok(shown.length === 1 && shown[0].isTreasure, 'shows as treasure');
        assert.strictEqual(m.myData().monsters.length, 0);
        m.see(m.monsters[0]);
        assert.strictEqual(m.myData().itemMap[far.x][far.y].length, 0, 'found out');
        assert.strictEqual(m.myData().monsters[0].kind, 'Mimic');
    });

    await check('a Brood Mother spawns Rust Mites; a Warden drops a Warden Core worth 150 a band', () => {
        const Monster = game.get('Monster'), kinds = game.get('MONSTER_KINDS');
        const e = bench();
        const mother = new Monster(0, kinds.find(k => k.name === 'Brood Mother'), openNeighbour(e), 8, 5);
        e.monsters = [mother];
        mother.ready = e.time;
        e.robotReady = e.time + 400;
        e.runMonsters();
        const mites = e.monsters.filter(m => m.kind.name === 'Rust Mite');
        assert.ok(mites.length >= 1 && mites.length <= R.broodMax, `${mites.length} mites`);

        const w = kit(new Expedition('t', 'warden', localBot(game, 'function run(d){ return new Wait(1); }', 1)));
        w.enterLevel(25);
        const teller = w.monsters.find(m => m.kind.name === 'The Teller');
        assert.ok(teller, 'the Teller guards Depth 25');
        w.hitMonster(teller, [999, 0, 0]);
        const core = w.level.items[teller.pos.x][teller.pos.y].find(i => i.name === 'Warden Core');
        assert.ok(core && core.stats.worth === 2 * R.wardenCoreWorth, 'a Warden Core');
        assert.strictEqual(JSON.stringify(w.wardensBeaten), '["The Teller"]');
    });

    await check('every JavaScript sample and lesson has a Python twin', () => {
        for (const dir of ['Samples', 'Samples/lessons', 'Samples/team']) {
            for (const file of fs.readdirSync(path.join(ROOT, dir)).filter(f => f.endsWith('.js'))) {
                assert.ok(fs.existsSync(path.join(ROOT, dir, file.replace(/\.js$/, '.py'))), `${dir}/${file} has no .py twin`);
            }
        }
    });

    await check('the challenge ladder: each idea arrives on its depth, with its scroll', () => {
        const SCROLLS = game.get('SCROLLS'), spawnMonsters = game.get('spawnMonsters');
        // Nothing hostile above the Monsters challenge; no traps above Traps; no Shop above Shops.
        for (const seed of ['ladder-1', 'ladder-2', 'ladder-3']) {
            for (let d = 1; d < R.monstersFrom; d++) assert.strictEqual(spawnMonsters(new Level(hashSeed(seed), d), hashSeed(seed), d).length, 0, `monsters on Depth ${d}`);
            for (let d = 1; d < R.trapsFrom; d++) assert.strictEqual(new Level(hashSeed(seed), d).traps.length, 0, `traps on Depth ${d}`);
            for (let d = 1; d < R.shopFrom; d++) assert.ok(!new Level(hashSeed(seed), d).hasShop, `a Shop on Depth ${d}`);
        }
        // Every monster arrives on a challenge depth (or a Warden's Station level), and every challenge is an odd depth.
        const challenges = SCROLLS.filter(s => s.kind === 'challenge').map(s => s.depth);
        for (const d of challenges) assert.strictEqual(d % 2, 1, `challenge on even depth ${d}`);
        // Every monster arrives no shallower than the Monsters challenge, introduced by a tutorial found on or above its depth.
        for (const k of game.get('MONSTER_KINDS')) {
            assert.ok(k.depthMin >= R.monstersFrom, `${k.name} arrives on Depth ${k.depthMin}`);
            assert.ok(k.warden || SCROLLS.some(s => s.depth <= k.depthMin && s.arrives.some(a => a.includes(k.name))), `${k.name} (Depth ${k.depthMin}) has no tutorial`);
        }
        // Arriving on a depth finds its scrolls, once; calm dungeons skip monster and trap scrolls.
        const e = new Expedition('t', 'scrolls', localBot(game, 'function run(d){ return new Wait(1); }', 1));
        assert.deepStrictEqual([...e.scrolls], ['exploring']);
        e.enterLevel(3); e.enterLevel(5); e.enterLevel(9); e.enterLevel(15); e.enterLevel(20);
        assert.strictEqual(JSON.stringify(e.scrolls), JSON.stringify(['exploring', 'stations', 'gear', 'shops', 'monsters', 'warden-foreman']));
        assert.ok(e.feed.some(f => f.kind === 'scroll' && /Monsters/.test(f.text)));
        assert.strictEqual(JSON.stringify(e.myData().scrolls), JSON.stringify(e.scrolls));
        e.enterLevel(21);
        assert.strictEqual(e.myData().challenge, 'Water');
        const c = new Expedition('t', 'scrolls', localBot(game, 'function run(d){ return new Wait(1); }', 1), { calm: true });
        c.enterLevel(3); c.enterLevel(5); c.enterLevel(9); c.enterLevel(15); c.enterLevel(19);
        assert.strictEqual(JSON.stringify(c.scrolls), JSON.stringify(['exploring', 'stations', 'gear', 'shops']));
    });

    await check('scroll code: every JavaScript snippet parses, and every Python snippet compiles', () => {
        const SCROLLS = game.get('SCROLLS');
        const py = [];
        for (const s of SCROLLS) for (const t of s.techniques) {
            try { new Function('myData', 'item', 'm', 'boss', 'next', 'x', 'y', '{\n' + t.js + '\n}'); } catch (err) { assert.fail(`${s.id} / ${t.name} (JavaScript): ${err.message}`); }
            py.push({ id: `${s.id} / ${t.name}`, code: t.py });
        }
        const script = 'import json, sys\nbad = []\nfor s in json.load(sys.stdin):\n    body = "\\n".join("    " + line for line in s["code"].split("\\n"))\n    try:\n        compile("def f(my, item, m, boss, nxt, x, y):\\n" + body, s["id"], "exec")\n    except SyntaxError as e:\n        bad.append(s["id"] + ": " + str(e))\nprint(json.dumps(bad))';
        const out = require('child_process').execFileSync('python3', ['-c', script], { input: JSON.stringify(py) }).toString();
        assert.deepStrictEqual(JSON.parse(out), []);
    });

    await check('a dungeon name ignores case, spaces and punctuation, and replays exactly', async () => {
        const seedKey = game.get('seedKey'), hashSeed = game.get('hashSeed'), randomSeedText = game.get('randomSeedText');
        assert.strictEqual(seedKey('Sunken Copper-Crypt!'), 'sunkencoppercrypt');
        assert.strictEqual(hashSeed('Sunken Copper Crypt'), hashSeed('sunken_copper.crypt'));
        assert.notStrictEqual(hashSeed('Sunken Copper Crypt'), hashSeed('Sunken Copper Forge'));
        assert.ok(/^[A-Z][a-z]+ [A-Z][a-z]+ [A-Z][a-z]+$/.test(randomSeedText()));
        // The same robot (one that uses Math.random) in the same dungeon does exactly the same.
        const code = 'function run(d) { if (Math.random() < 0.3) return new Wait(1 + Math.floor(Math.random() * 5)); return d.shaft ? headDown(d) : explore(d); }';
        const runs = [];
        for (const name of ['Sunken Copper Crypt', 'sunken  copper crypt!', 'Sunken Copper Crypt'])
            runs.push(await runExpedition(game, code, name, 'r'));
        for (const e of runs.slice(1)) {
            assert.deepStrictEqual([e.depth, e.time, e.energy, e.score], [runs[0].depth, runs[0].time, runs[0].energy, runs[0].score]);
            assert.deepStrictEqual(e.log.map(l => l.text), runs[0].log.map(l => l.text));
        }
        // A robot that reads the clock replays exactly too: Date and performance.now are frozen.
        const clock = 'function run(d) { if ((Date.now() + new Date().getTime() + Math.round(performance.now())) % 3 == 0) return new Wait(2); return d.shaft ? headDown(d) : explore(d); }';
        const a = await runExpedition(game, clock, 'Sunken Copper Crypt', 'r');
        await new Promise(r => setTimeout(r, 25));
        const b = await runExpedition(game, clock, 'Sunken Copper Crypt', 'r');
        assert.deepStrictEqual([a.depth, a.time, a.energy], [b.depth, b.time, b.energy]);
    });

    await check('a solo expedition plays exactly as before: its own World, one robot', async () => {
        const e = kit(new Expedition('t', 'solo', localBot(game, 'function run(d){ return new Wait(1); }', 1)));
        assert.ok(!e.dungeon.shared);
        assert.strictEqual(e.dungeon.robots.length, 1);
        const d = e.myData();
        assert.strictEqual(d.myID, 0); assert.strictEqual(d.robotCount, 1); assert.strictEqual(d.shared, false);
        assert.strictEqual(d.robots.length, 1);
    });

    await check('shared dungeon: one World, the same floors and monsters, one clock', async () => {
        const World = game.get('World'), Vector = game.get('Vector');
        const w = new World('shared-1', {});
        const code = fs.readFileSync(path.join(ROOT, 'Samples/lessons/lesson3-trader.js'), 'utf8');
        const a = kit(new Expedition('A', 'shared-1', localBot(game, code, 1), { dungeon: w }));
        const b = kit(new Expedition('B', 'shared-1', localBot(game, code, 2), { dungeon: w }));
        assert.ok(w.shared);
        assert.strictEqual(a.level, b.level, 'the same level object');
        assert.strictEqual(a.monsters, b.monsters, 'the same monsters');
        assert.deepStrictEqual([a.myData().myID, b.myData().myID], [0, 1]);
        assert.strictEqual(a.myData().robots.length, 2);
        // Both start on the Landing, so each feels the other at once.
        a.feelNearby();
        assert.strictEqual(a.myData().robots[1].name, 'B');
        assert.strictEqual(game.get('otherRobots')(a.myData())[0].name, 'B');
        // Robots don't hear each other (they see each other instead): another robot's scan
        // neither shows up in myData.noises nor wakes a waiting robot.
        a.waiting = { ticks: 100 }; const readyBefore = a.robotReady = a.time + 100;
        b.makeNoise(b.pos, 50, b.noiseSource);
        assert.strictEqual(a.heardNoises().length, 0, 'heard the other robot');
        assert.ok(!a.waiting.wokenBy && a.robotReady === readyBefore, 'woken by the other robot');
        a.waiting = null; a.robotReady = a.time;
        // One clock: turns are played in order, and none is scheduled before the last one played.
        let last = 0;
        for (let i = 0; i < 4000 && !w.ended; i++) {
            await w.step();
            assert.ok(w.now >= last, `clock went back from ${last} to ${w.now}`);
            assert.ok(w.robots.every(r => r.ended || r.robotReady >= w.now), 'a robot turn scheduled in the past');
            last = w.now;
        }
        assert.ok(a.depth >= 3 || a.ended, `A reached Depth ${a.depth}`);
        for (const [depth, floor] of w.floors) assert.strictEqual(floor.level.depth, depth);
    });

    await check("shared dungeon: robots can't shoot each other", async () => {
        const World = game.get('World'), Vector = game.get('Vector');
        const shooter = 'function run(d){ const o = otherRobots(d)[0]; return o ? new Attack(o.pos) : new Wait(1); }';
        const sit = 'function run(d){ return new Wait(5); }';
        {
            const w = new World('no-rivals', { calm: true });
            const a = kit(new Expedition('A', 'no-rivals', localBot(game, shooter, 1), { dungeon: w }));
            const b = kit(new Expedition('B', 'no-rivals', localBot(game, sit, 2), { dungeon: w }));
            for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
                if (b.level.isWalkable(a.pos.x + dx, a.pos.y + dy)) { b.pos = new Vector(a.pos.x + dx, a.pos.y + dy); break; }
            }
            b.items.push(game.get('makeItem')('Ruby', 1));
            const armor = () => b.stats().armor;
            const before = armor();
            for (let i = 0; i < 300 && !b.ended; i++) await w.step();
            assert.strictEqual(armor(), before, 'hit by another robot');
            assert.ok(!b.ended);
            assert.ok(a.lastAction && a.lastAction.command === 'attack', 'A did fire');
        }
    });

    await check('expedition team: one map, which robots that arrive later get too', async () => {
        const World = game.get('World');
        const idle = 'function run(d){ return new Wait(5); }';
        const pair = (team) => {
            const w = new World('team-1', { calm: true, team });
            return ['A', 'B'].map((n, i) => new Expedition(n, 'team-1', localBot(game, idle, i), { dungeon: w }));
        };
        const known = (e) => e.myData().tileMap.flat().filter(t => t >= 0).length;
        {
            const [a, b] = pair(false), before = known(b);
            a.doScan();
            assert.ok(known(a) > before && known(b) === before, 'rivals share a map');
            assert.strictEqual(b.myData().team, false);
        }
        const [a, b] = pair(true);
        a.doScan();
        assert.strictEqual(b.myData().team, true);
        assert.deepStrictEqual(b.myData().tileMap, a.myData().tileMap);
        a.enterLevel(2); a.doScan();
        assert.notDeepStrictEqual(b.myData().tileMap, a.myData().tileMap, 'different levels, different maps');
        a.enterLevel(3);
        b.enterLevel(2);
        assert.ok(known(b) > 20, 'B knows what A scanned on Depth 2');
    });

    await check("expedition team: taking a supply-cache item doesn't hide the teammates' copies", async () => {
        const World = game.get('World'), Vector = game.get('Vector'), Take = game.get('Take');
        const w = new World('team-cache', { calm: true, team: true });
        const [a, b] = ['A', 'B'].map((n, i) => new Expedition(n, 'team-cache', localBot(game, 'function run(d){ return new Wait(5); }', i), { dungeon: w }));
        a.enterLevel(R.cacheDepth); b.enterLevel(R.cacheDepth);
        const { x, y } = a.level.cache[0].pos;
        const seen = (e) => e.myData().itemMap[x][y].filter(i => i.name === 'Capacitor').length;
        a.pos = new Vector(x, y); a.seeOwnTile();
        assert.deepStrictEqual([seen(a), seen(b)], [2, 2]);
        a.doTake(new Take('Capacitor'));
        assert.ok(a.items.some(i => i.name === 'Capacitor'));
        assert.deepStrictEqual([seen(a), seen(b)], [0, 1], 'A has had its own; B still sees one');
        b.pos = new Vector(x, y);
        b.doTake(new Take('Capacitor'));
        assert.ok(b.items.some(i => i.name === 'Capacitor'));
        assert.deepStrictEqual([seen(a), seen(b)], [0, 0]);
    });

    await check('expedition team: Say reaches every teammate on any level, and only a team', async () => {
        const World = game.get('World'), Say = game.get('Say'), radio = game.get('radio');
        for (const team of [true, false]) {
            const w = new World('team-radio', { calm: true, team });
            const [a, b, c] = ['A', 'B', 'C'].map((n, i) => new Expedition(n, 'team-radio', localBot(game, 'function run(d){ return new Wait(5); }', i), { dungeon: w }));
            c.enterLevel(2);
            const energy = a.energy;
            a.doSay(new Say('shaft found')); a.doSay(new Say('going down'));
            assert.strictEqual(a.energy, energy);
            assert.strictEqual(a.myData().messages.length, 0, 'a robot hears itself');
            for (const r of [b, c]) {
                assert.deepStrictEqual(Array.from(radio(r.myData()), m => m.text), team ? ['going down', 'shaft found'] : []);
                if (team) { const m = radio(r.myData())[0]; assert.deepStrictEqual([m.name, m.robotID, m.depth, m.age], ['A', 0, 1, 0]); }
            }
            for (let i = 0; i < 80; i++) a.doSay(new Say('again'));
            assert.strictEqual(b.myData().messages.length, team ? R.radioMemory : 0);
        }
    });

    await check('expedition team: loot adds up; depth and Wardens count once', async () => {
        const World = game.get('World');
        const w = new World('team-score', { calm: true, team: true });
        const [a, b] = ['A', 'B'].map((n, i) => new Expedition(n, 'team-score', localBot(game, 'function run(d){ return new Wait(5); }', i), { dungeon: w }));
        for (const r of [a, b]) r.vault.push(game.get('makeItem')('Ruby', 1));
        a.depth = 22; a.deepestStation = 21; b.depth = 21; b.deepestStation = 21;
        assert.ok(a.wealth > 0);
        assert.strictEqual(w.teamScore, a.wealth + b.wealth + R.depthScore * 22 * 22 + R.wardenBonus);
    });

    await check('expedition team: the same team in the same dungeon plays the same', async () => {
        const codes = [sample('lessons/lesson1-recharger.js'), sample('first-steps.js')];
        const play = async () => { const list = await runShared(game, codes, 'team-replay', [], { team: true }); return [list[0].dungeon.teamScore, ...list.map(e => `${e.time} ${e.ended.text}`)]; };
        assert.deepStrictEqual(await play(), await play());
    });

    // Robots of one team on a level (A, B, C...), idle: the tests make their moves.
    const teamOn = (seed, depth, n = 2, team = true) => {
        const w = new (game.get('World'))(seed, { team });
        const robots = ['A', 'B', 'C'].slice(0, n).map((name, i) => new Expedition(name, seed, localBot(game, 'function run(d){ return new Wait(5); }', i), { dungeon: w }));
        for (const r of robots) if (depth > 1) r.enterLevel(depth);
        return { w, robots };
    };
    // One helper's answer on a robot's turn, as its program would get it.
    const ask = (e, code) => localBot(game, `function run(myData) { return ${code}; }`, 1).decide(e.myData()).then(d => { if (d.error) throw new Error(d.error); return d.action; });

    await check('expedition team: monsters are on the shared map, and none carry over from the level above', async () => {
        const { robots: [a, b] } = teamOn('team-monsters', 16);
        assert.strictEqual(b.myData().monsters.length, a.myData().monsters.length);
        const m = a.monsters.find(x => x.alive && !b.knownMonsters.has(x.id));
        a.see(m);
        assert.ok(b.myData().monsters.some(x => x.id === m.id && x.isAlive));
        a.enterLevel(17);
        assert.ok(a.knownMonsters !== b.knownMonsters);
        const rivals = teamOn('team-monsters', 16, 2, false).robots;
        rivals[0].see(rivals[0].monsters.find(x => x.id === m.id));
        assert.ok(!rivals[1].knownMonsters.has(m.id), 'rivals share monsters');
    });

    await check('team calls: made once, listed for the others, and ended when met or the robot leaves', async () => {
        const { robots: [a, b] } = teamOn('team-calls', 3);
        a.energy = 1000;
        const call = await ask(a, 'charge(here(myData), 3)');
        assert.deepStrictEqual([call.command, call.kind, call.priority], ['call', 'charge', 3]);
        const energy = a.energy;
        a.doCall(call);
        assert.strictEqual(a.energy, energy);
        const heard = await ask(b, "triage(myData).filter(c => c.flagged).map(c => [c.kind, c.name, c.priority, c.robotID])");
        assert.deepStrictEqual(JSON.parse(JSON.stringify(heard)), [['charge', 'A', 3, 0]]);
        assert.strictEqual(await ask(a, 'charge(here(myData), 3)'), null, 'the same call twice');
        assert.strictEqual(await ask(a, 'heal(here(myData))'), null, 'nothing to repair');
        a.energy = a.stats().maxEnergy;
        assert.strictEqual(b.myData().teammates[0].flags.charge, null, 'answered');
        a.energy = 1000; a.doCall(call); a.enterLevel(4);
        assert.strictEqual(b.myData().teammates[0].flags.charge, null, 'it left the level');
        // Nobody to call outside a team.
        const { robots: [lone] } = teamOn('team-calls', 3, 2, false);
        lone.energy = 1000;
        assert.strictEqual(await ask(lone, 'charge(here(myData), 3) || scout(here(myData)) || askForHelp(myData) || helpTeam(myData)'), null);
        lone.doCall(call);
        assert.strictEqual(lone.lastAction.status, 'failed');
    });

    await check('team calls: helpTeam brings a Battery Cell or Repair Kit to the robot that called', async () => {
        const { robots: [a, b] } = teamOn('team-rescue', 18);
        const makeItem = game.get('makeItem');
        a.energy = 500;
        a.doCall(await ask(a, 'askForHelp(myData)'));
        assert.strictEqual(await ask(b, 'helpTeam(myData)'), null, 'nothing to give');
        b.energy = b.stats().maxEnergy;
        b.items.push(makeItem('Battery Cell', 3));
        const use = await ask(b, 'helpTeam(myData)');
        assert.strictEqual(use.command, 'use');
        const mine = b.energy;
        b.doUse(use);
        assert.ok(a.energy === a.stats().maxEnergy && b.energy < mine, `A has ${a.energy}`);
        assert.ok(!b.items.some(i => i.name === 'Battery Cell') && a.flags().charge === null);
        const plate = makeItem('Armor', 15); plate.isEquipped = true; plate.stats.armor = 1; a.items.push(plate);
        a.doCall(await ask(a, 'askForHelp(myData)'));
        b.items.push(makeItem('Repair Kit', 3));
        b.doUse(await ask(b, 'helpTeam(myData)'));
        assert.ok(a.stats().armor > 1 && b.used['Repair Kit'] === 1);
    });

    await check("teammates: a robot sees its team's stats, items and energy on any level, and rivals' only as before", async () => {
        const makeItem = game.get('makeItem');
        const { robots: [a, b, c] } = teamOn('team-see', 18, 3);
        c.enterLevel(19);
        a.items.push(makeItem('Repair Kit', 3)); a.energy = 1234;
        const list = JSON.parse(JSON.stringify(await ask(b, 'teammates(myData).map(m => [m.name, m.depth, m.energy, m.items.map(i => i.name), m.distance < Infinity])')));
        assert.deepStrictEqual(list, JSON.parse(JSON.stringify([['A', 18, 1234, a.items.map(i => i.name), true], ['C', 19, c.energy, c.items.map(i => i.name), false]])));
        // Its data seen as A is what A sees.
        const own = await ask(a, '({ e: energyToStation(myData), c: carriedWorth(myData), n: needsOf(myData) })');
        const seen = await ask(b, '(v => ({ e: energyToStation(v), c: carriedWorth(v), n: needsOf(v) }))(asTeammate(myData, teammates(myData)[0]))');
        assert.deepStrictEqual(JSON.parse(JSON.stringify(seen)), JSON.parse(JSON.stringify(own)));
        const far = await ask(b, 'energyToStation(asTeammate(myData, teammates(myData)[1]))');
        assert.ok(Number.isFinite(far) && far > 0);
        assert.strictEqual(b.myData().robots[2], null, 'a robot on another level is not on this map');
        // Changing the data doesn't change the teammate.
        b.myData().teammates[0].items.length = 0;
        assert.ok(a.items.length > 0);
        const { robots: [r, q] } = teamOn('team-see', 18, 2, false);
        r.seeRobot(q);
        assert.ok(r.myData().robots[1].items === undefined && r.myData().teammates.length === 0);
    });

    await check('teammates: helpTeam brings energy to a robot that never called', async () => {
        const { robots: [a, b] } = teamOn('team-quiet', 18);
        a.energy = 300; b.energy = b.stats().maxEnergy;
        b.items.push(game.get('makeItem')('Battery Cell', 3));
        assert.ok(Object.values(b.myData().teammates[0].flags).every(f => f === null));
        assert.strictEqual((await ask(b, 'teammates(myData)[0].needs.charge')), 3);
        b.doUse(await ask(b, 'helpTeam(myData)'));
        assert.ok(a.energy === a.stats().maxEnergy && !b.items.some(i => i.name === 'Battery Cell'));
        assert.strictEqual(await ask(b, 'helpTeam(myData)'), null, 'A is fine now');
        // A robot with a cell of its own is left to use it.
        a.energy = 300; a.items.push(game.get('makeItem')('Battery Cell', 3)); b.items.push(game.get('makeItem')('Battery Cell', 3));
        assert.strictEqual(await ask(b, 'helpTeam(myData)'), null);
    });

    await check('triage: flags and needs seen, in one list, the most urgent first, then the nearest', async () => {
        const Vector = game.get('Vector');
        const { robots: [a, b, c] } = teamOn('team-triage', 18, 3);
        const line = async () => JSON.parse(JSON.stringify(await ask(c, 'triage(myData).map(t => [t.kind, t.name, t.priority, t.flagged])')));
        for (const r of [a, b, c]) r.energy = r.stats().maxEnergy;
        a.doCall(await ask(a, 'scout(here(myData), 1)'));
        a.doCall(await ask(a, 'attack(here(myData), 2)'));
        b.energy = 300;                                             // short of energy, and says nothing
        assert.deepStrictEqual(await line(), [['charge', 'B', 3, false], ['attack', 'A', 2, true], ['scout', 'A', 1, true]]);
        a.energy = 300;                                             // as urgent, but farther away
        a.pos = new Vector(a.level.shaft.x, a.level.shaft.y);
        assert.deepStrictEqual((await line()).slice(0, 2).map(t => t[1]), ['B', 'A']);
        assert.deepStrictEqual(Array.from(await ask(c, "triage(myData, 'attack').map(t => t.name)")), ['A']);
        assert.strictEqual(await ask(c, 'triage(myData, "", 3).length'), 2);
    });

    await check('team calls: a Scout short of energy gets it from the robots waiting for its map', async () => {
        const { robots: [a, b] } = teamOn('team-waiting', 18);
        a.energy = 1200; b.energy = b.stats().maxEnergy;
        b.items.push(game.get('makeItem')('Battery Cell', 3));
        a.doCall(await ask(a, 'scout(here(myData))'));
        assert.strictEqual((await ask(b, 'helpTeam(myData)')).command, 'use');
    });

    await check('team calls: attack is about the monster there, and ends when it is destroyed', async () => {
        const { robots: [a, b] } = teamOn('team-attack', 16);
        const m = a.monsters.find(x => x.alive && !x.disguised && a.pos.getDistanceTo(x.pos) > 2);
        a.see(m);
        a.doCall(await ask(a, `attack({ x: ${m.pos.x}, y: ${m.pos.y} }, 3)`));
        assert.strictEqual(b.myData().teammates[0].flags.attack.monsterID, m.id);
        b.knownMonsters.get(m.id).isAlive = false;
        assert.strictEqual(a.myData().robots[0].flags.attack, null);
    });

    await check('the sample team works through the calls: the Scout scouts, two attack together, the Hauler waits', async () => {
        const list = await runShared(game, ['scout', 'fighter', 'hauler'].map(n => sample(`team/${n}.js`)), 'fresh-5', ['Scout', 'Fighter', 'Hauler'], { team: true });
        const [scout, fighter, hauler] = list;
        for (const e of list) assert.strictEqual(e.errors, 0, `${e.name}: ${e.firstError}`);
        assert.ok(scout.log.some(l => /^Calls the team: scout/.test(l.text)));
        for (const e of [scout, fighter]) assert.ok(e.log.some(l => /^Calls the team: attack/.test(l.text)), `${e.name} never called attack`);
        assert.ok(!list.some(e => e.log.some(l => /^Says/.test(l.text))), 'no private words');
        assert.ok(list.some(e => e.log.some(l => /^Uses a (Battery Cell|Repair Kit) on (Scout|Fighter|Hauler)/.test(l.text))), 'nobody helped a teammate');
        assert.ok(hauler.deepest > 20, 'the team got past the first Warden');
    });

    // Two robots at the Landing of a level with a Twin Door, which the team's map shows.
    const twinTeam = (codeA, codeB) => {
        for (let depth = 6; ; depth++) {
            const w = new (game.get('World'))('twin-team', { team: true });
            const robots = [codeA, codeB].map((code, i) => new Expedition('AB'[i], 'twin-team', localBot(game, `function run(myData) { ${code} }`, i), { dungeon: w }));
            if (!w.floor(depth).level.twinDoor) continue;
            const L = w.floor(depth).level;
            w.floor(depth).monsters.length = 0; L.traps = [];
            for (const r of robots) {
                const cell = game.get('makeItem')('Capacitor', 5);
                cell.isEquipped = true;
                r.items.push(cell);
                r.enterLevel(depth);
                r.energy = r.stats().maxEnergy;
            }
            for (let x = 0; x < L.size; x++) for (let y = 0; y < L.size; y++) robots[0].tileMap[x][y] = L.tiles[x][y];
            return { w, robots };
        }
    };

    await check('Twin Doors: only in team dungeons, closing off one treasure room and nothing else', () => {
        const Level = game.get('Level'), hashSeed = game.get('hashSeed'), R = game.get('DescentRules'), World = game.get('World');
        const TWIN = game.get('TWIN');
        let doors = 0, levels = 0;
        for (const seedText of ['twin-a', 'twin-b', 'twin-c']) for (let d = 1; d <= 34; d++) {
            const plain = new Level(hashSeed(seedText), d), L = new Level(hashSeed(seedText), d);
            assert.ok(!plain.twinDoor && !plain.tiles.flat().includes(TWIN), 'none without a team');
            L.addTwinVault();
            if (d >= R.twinFrom) levels++;
            if (!L.twinDoor) { assert.strictEqual(L.toText(), plain.toText()); continue; }
            doors++;
            assert.ok(d >= R.twinFrom);
            const room = L.rooms.find(r => r.kind === 'twin'), was = plain.distancesFrom(plain.landing), now = L.distancesFrom(L.landing);
            let worth = 0;
            for (let x = 0; x < L.size; x++) for (let y = 0; y < L.size; y++) {
                const inRoom = x >= room.x1 && x <= room.x2 && y >= room.y1 && y <= room.y2, isDoor = x === L.twinDoor.x && y === L.twinDoor.y;
                if (inRoom) worth += L.items[x][y].reduce((sum, i) => sum + i.stats.worth, 0);
                if (inRoom || isDoor) assert.ok(!Number.isFinite(now[x][y]), `${seedText} ${d}: not closed off`);
                else {
                    assert.strictEqual(Number.isFinite(now[x][y]), Number.isFinite(was[x][y]), `${seedText} ${d}: (${x}, ${y}) cut off`);
                    assert.strictEqual(L.items[x][y].length, plain.items[x][y].length);
                }
            }
            assert.ok(worth > 0);
        }
        assert.ok(doors > levels * 0.25 && doors < levels * 0.6, `${doors} doors on ${levels} levels`);
        const w = new World('twin-a', { team: true });
        new Expedition('Alone', 'twin-a', localBot(game, 'function run(){ return new Wait(5); }', 0), { dungeon: w });
        for (let d = 6; d < 20; d++) assert.ok(!w.floor(d).level.twinDoor, 'a team of one has none');
    });

    await check('a Twin Door opens for two robots: one calls unlock, helpTeam answers, and the team sees the treasure', async () => {
        const { w, robots: [a, b] } = twinTeam('return openTwinDoor(myData) || new Wait(5);', 'return helpTeam(myData) || new Wait(5);');
        const L = a.level, door = L.twinDoor, TWIN = game.get('TWIN'), DOOR = game.get('DOOR'), room = L.rooms.find(r => r.kind === 'twin');
        let called = false;
        for (let i = 0; i < 400 && L.tiles[door.x][door.y] === TWIN; i++) {
            await w.step();
            called = called || !!a.flags().unlock;
            if (L.tiles[door.x][door.y] === TWIN) assert.ok([a, b].filter(r => r.pos.getDistanceTo(door) <= 1.5).length < 2);
        }
        assert.ok(called && L.tiles[door.x][door.y] === DOOR, 'open');
        assert.deepStrictEqual([a.twinDoors, b.twinDoors], [1, 1]);
        assert.ok(!a.flags().unlock && !b.flags().unlock, 'the calls are answered');
        const seen = [];
        for (let x = room.x1; x <= room.x2; x++) for (let y = room.y1; y <= room.y2; y++) seen.push(...(b.itemMap[x][y] || []));
        assert.ok(seen.length >= 3, 'both see what is inside');
    });

    await check('a Twin Door stays shut for one robot, which gives up when nobody answers, and does not ask again', async () => {
        const { w, robots: [a, b] } = twinTeam("return openTwinDoor(myData) || new Say('gave up');", 'return new Wait(5);');
        for (let i = 0; i < 900 && !b.messages.length; i++) await w.step();
        assert.ok(b.messages.some(m => m.text === 'gave up'));
        assert.strictEqual(a.level.tiles[a.level.twinDoor.x][a.level.twinDoor.y], game.get('TWIN'));
        w.now += 3000; for (const r of w.robots) { r.robotReady += 3000; r.time = w.now; }      // long after a usual call would have ended
        assert.ok(a.flags().unlock, 'the call stands');
        const n = b.messages.length;
        for (let i = 0; i < 6; i++) await w.step();
        assert.ok(b.messages.length > n, 'and it carries on without waiting');
        // With no teammate on the level, it doesn't stop at all.
        b.enterLevel(b.depth + 1);
        assert.strictEqual(await ask(a, 'openTwinDoor(myData)'), null);
    });

    await check('the Scout waits at the shaft for a cell when it is short, and only if a teammate has one', async () => {
        const seed = 'team-shaft', w = new (game.get('World'))(seed, { team: true });
        const [s, b] = [sample('team/scout.js'), 'function run(d){ return helpTeam(d) || new Wait(5); }'].map((code, i) => new Expedition('SB'[i], seed, localBot(game, code, i), { dungeon: w }));
        for (const r of [s, b]) { r.enterLevel(12); r.energy = r.stats().maxEnergy; r.pos = new (game.get('Vector'))(r.level.shaft.x, r.level.shaft.y); r.doScan(); }
        const act = async e => { const d = await e.bot.decide(e.myData()); if (d.error) throw new Error(d.error); return d.action; };
        s.energy = 1000;
        s.doCall(await act(s));                                     // "I'm scouting here"
        assert.strictEqual((await act(s)).command, 'call', 'the usual request, for energy');
        s.doCall(await act(s));
        assert.strictEqual((await act(s)).command, 'descend', 'nobody has a cell: down it goes');
        b.items.push(game.get('makeItem')('Battery Cell', 12));
        assert.ok(['wait', 'call'].includes((await act(s)).command), 'B has one: it waits');
        b.doUse(await act(b));
        assert.strictEqual(s.energy, s.stats().maxEnergy);
        assert.strictEqual((await act(s)).command, 'descend');
    });

    await check('the Supplier brings a Battery Cell to whoever would run flat first, unasked', async () => {
        const seed = 'team-supplier', w = new (game.get('World'))(seed, { team: true });
        const idle = 'function run(d){ return new Wait(5); }';
        const [a, b, s] = [idle, idle, sample('team/supplier.js')].map((code, i) => new Expedition(['A', 'B', 'S'][i], seed, localBot(game, code, i), { dungeon: w }));
        for (const r of [a, b, s]) { r.enterLevel(18); r.energy = r.stats().maxEnergy; }
        for (let i = 0; i < 2; i++) s.items.push(game.get('makeItem')('Battery Cell', 18));
        a.energy = 1500; b.energy = 900;
        const act = async () => { const d = await s.bot.decide(s.myData()); if (d.error) throw new Error(d.error); return d.action; };
        s.doUse(await act());
        assert.deepStrictEqual([a.energy, b.energy], [1500, b.stats().maxEnergy], 'B was worse off');
        s.doUse(await act());
        assert.strictEqual(a.energy, a.stats().maxEnergy);
    });

    await check('pages made from Markdown are up to date (node tools/pages.js)', () => {
        require('child_process').execFileSync(process.execPath, [require('path').join(__dirname, 'pages.js'), '--check']);
    });

    await check('every item has a sprite (python3 tools/sprites.py)', () => {
        const fs = require('fs'), path = require('path');
        const src = fs.readFileSync(path.join(__dirname, '../Code/src/sprite_index.ts'), 'utf8');
        const names = new Set([...src.matchAll(/"([^"]+)": \[/g)].map(m => m[1]));
        const missing = [...game.get('ITEM_NAMES'), game.get('UNKNOWN_DEVICE')].filter(n => !names.has('item-' + n));
        assert(missing.length === 0, 'no sprite for ' + missing.join(', '));
        assert(fs.existsSync(path.join(__dirname, '../Graphics/sprites.png')), 'no Graphics/sprites.png');
    });

    await check('every item has a Treasury description (Code/src/treasury.ts)', () => {
        const src = fs.readFileSync(path.join(ROOT, 'Code/src/treasury.ts'), 'utf8');
        const missing = [...game.get('ITEM_NAMES'), game.get('UNKNOWN_DEVICE')].filter(n => !src.includes(`'${n}':`));
        assert(missing.length === 0, 'no description for ' + missing.join(', '));
    });

    await check('an expedition notes the kinds of item it sees, for the Treasury', async () => {
        const e = await runExpedition(game, sample('lessons/lesson2-outfitter.js'), 'treasury test');
        assert(e.itemsSeen.has('Capacitor'), 'saw the Capacitor in the Depth 5 cache: ' + [...e.itemsSeen].join(', '));
    });

    console.log(`${passed} passed`);
})();
