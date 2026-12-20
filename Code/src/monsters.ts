/**
 * Monsters. Every monster type is a program in Monsters/<file>.js with a
 * header of fields (@name, @depth, @bulk, @armor, @attack, @senses, ...)
 * and a run(my) function, like a robot. Monster programs are part of the
 * game (trusted), so they run in the page, not in a sandbox: each monster
 * gets its own copy of its program, with its own variables and its own
 * seeded random numbers.
 *
 * A monster's `my` is built from its own senses: it always knows the
 * level's layout (it lives there), sees the robot only when it's in sight
 * (in range, with nothing in the way), and hears the robot's noises.
 */

interface MonsterKind {
    name: string;
    file: string;
    depthMin: number;
    depthMax: number;          // the last depth of its band (Milestone 5: until then it keeps appearing deeper, stronger)
    bulk: number;
    armor: number;
    attack: number[];          // [kinetic, thermal, EM]
    shield: number[];
    range: number;
    sight: number;
    hearing: number;
    loot: string[];            // 'item' is a random item for the depth; other words are item names
    pack: [number, number];    // how many appear together
    weight: number;            // how often it's picked for a level
    stationary: boolean;       // @moves never
    drain: number;             // @drain: energy each of its hits drains from the robot
    immune: number[];          // @immune: elements that do it no harm
    cloaked: boolean;          // @cloaked: scans only see it within 2 tiles, unless the robot has a Sensor
    disguise: string;          // @disguise treasure: shows on the robot's map as treasure until found out
    where: string;             // @where nest / lair: only placed there (a nest's Brood Mother, a Warden), never at random
    warden: boolean;           // @warden: a Warden (a unique boss, called by its name)
    description: string;
    source: string;
    factory: Function | null;
}

const MONSTER_FILES = ['rust-mite', 'sentry-turret', 'scavenger', 'rust-hound',
    'leech-drone', 'mimic', 'brood-mother', 'slag-golem', 'wisp', 'archive-spider',
    'the-foreman', 'the-teller', 'crucible', 'the-archivist'];
const MONSTER_KINDS: MonsterKind[] = [];
const ELEMENTS = ['kinetic', 'thermal', 'em'];

/** Reads a monster program's header. */
/** A header field that may go on over indented comment lines (`//   more`). */
function longField(source: string, name: string): string {
    const lines = source.split('\n');
    const start = lines.findIndex(l => new RegExp(`^\\s*//\\s*@${name}\\s`).test(l));
    if (start < 0) return '';
    const parts = [lines[start].replace(new RegExp(`^\\s*//\\s*@${name}\\s+`), '').trim()];
    for (let i = start + 1; i < lines.length && /^\s*\/\/\s{2,}\S/.test(lines[i]); i++) parts.push(lines[i].replace(/^\s*\/\//, '').trim());
    return parts.join(' ');
}

function parseMonster(source: string, file: string): MonsterKind {
    const field = (name: string) => {
        const m = source.match(new RegExp(`^\\s*//\\s*@${name}\\s+(.+)$`, 'm'));
        return m ? m[1].trim() : '';
    };
    const numbers = (text: string) => (text.match(/\d+/g) || []).map(Number);
    const kind: MonsterKind = {
        name: field('name') || file,
        file,
        depthMin: 1, depthMax: Infinity,
        bulk: Number(field('bulk')) || 4,
        armor: Number(field('armor')) || 10,
        attack: [0, 0, 0], shield: [0, 0, 0], range: 0,
        sight: 4, hearing: 5,
        loot: field('loot') ? field('loot').split(',').map(s => s.trim()).filter(s => s && s !== 'nothing') : [],
        pack: [1, 1],
        weight: Number(field('weight')) || 1,
        stationary: /never/i.test(field('moves')),
        drain: Number(field('drain')) || 0,
        immune: [0, 1, 2].filter(e => new RegExp(`\\b${ELEMENTS[e]}\\b`, 'i').test(field('immune'))),
        cloaked: /^\s*\/\/\s*@cloaked\b/m.test(source),
        disguise: field('disguise').toLowerCase(),
        where: field('where').toLowerCase(),
        warden: /^\s*\/\/\s*@warden\b/m.test(source),
        description: longField(source, 'description'),
        source,
        factory: null,
    };
    const depth = field('depth');
    if (depth) {
        const [a, b] = numbers(depth);
        kind.depthMin = a || 1;
        kind.depthMax = /\+/.test(depth) || b === undefined ? Infinity : b;
    }
    const elements = (text: string, into: number[]) => {
        for (const part of text.split(',')) {
            const m = part.trim().toLowerCase().match(/^(kinetic|thermal|em)\s+(\d+)/);
            if (m) into[ELEMENTS.indexOf(m[1])] = Number(m[2]);
        }
    };
    const attack = field('attack');
    elements(attack, kind.attack);
    const range = attack.match(/range\s+(\d+)/);
    kind.range = range ? Number(range[1]) : (kind.attack.some(a => a > 0) ? 1 : 0);
    elements(field('shield'), kind.shield);
    const senses = field('senses');
    const sight = senses.match(/sight\s+(\d+)/), hearing = senses.match(/hearing\s+(\d+)/);
    if (sight) kind.sight = Number(sight[1]);
    if (hearing) kind.hearing = Number(hearing[1]);
    const pack = numbers(field('pack'));
    if (pack.length) kind.pack = [pack[0], pack[1] ?? pack[0]];
    return kind;
}

/** Adds (or replaces) a monster type from its program's source. */
function registerMonster(source: string, file: string): MonsterKind {
    const kind = parseMonster(source, file);
    kind.factory = new Function('Math', ...MONSTER_API_NAMES, `${source}\n;return typeof run === 'function' ? run : null;`);
    const i = MONSTER_KINDS.findIndex(k => k.file === file);
    if (i >= 0) MONSTER_KINDS[i] = kind; else MONSTER_KINDS.push(kind);
    return kind;
}

/** Loads every monster program (in the browser). */
async function loadMonsters(): Promise<void> {
    await Promise.all(MONSTER_FILES.map(async file => {
        const response = await fetch(`Monsters/${file}.js`);
        if (!response.ok) throw new Error(`couldn't load Monsters/${file}.js`);
        registerMonster(await response.text(), file);
    }));
    MONSTER_KINDS.sort((a, b) => MONSTER_FILES.indexOf(a.file) - MONSTER_FILES.indexOf(b.file));
}

function mulberry32(seed: number): () => number {
    let state = seed >>> 0;
    return () => {
        state = (state + 0x6D2B79F5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// ------------------------------------------------------------------ monsters

class Monster {
    id: number;
    kind: MonsterKind;
    pos: Vector;
    home: Vector;
    stats: Stats;
    hearing: number;
    maxArmor: number;
    items: Item[] = [];
    ready = 0;                 // the tick of its next turn
    alive = true;
    run: ((my: any) => any) | null;
    memory: any = {};
    random: () => number;
    lastHit: { time: number, from: { x: number, y: number }, damage: number } | null = null;
    slowed = false;            // slowed by EM since its last action
    disguised = false;         // a Mimic not yet found out
    fake: Item | null = null;  // ... and the treasure it looks like
    parent = -1;               // the monster that called or spawned it, if any
    lastTurn = 0;              // the tick of its last turn (for Vents)

    constructor(id: number, kind: MonsterKind, pos: Vector, depth: number, seed: number) {
        this.id = id;
        this.kind = kind;
        this.pos = pos;
        this.home = new Vector(pos.x, pos.y);
        // Deeper than its first depth, a monster is 10% tougher and stronger per level.
        const scale = 1 + DescentRules.monsterScalePerLevel * Math.max(0, depth - kind.depthMin);
        this.stats = new Stats();
        this.stats.bulk = kind.bulk;
        this.stats.armor = Math.round(kind.armor * scale);
        this.stats.attack = kind.attack.map(a => Math.round(a * scale));
        this.stats.shield = kind.shield.slice();
        this.stats.range = kind.range;
        this.stats.scanRange = kind.sight;
        this.hearing = kind.hearing;
        this.maxArmor = this.stats.armor;
        this.random = mulberry32(seed);
        const math = Object.create(Math);
        math.random = this.random;
        this.run = kind.factory ? kind.factory(math, ...MONSTER_API_VALUES()) : null;
        if (kind.disguise) { this.disguised = true; this.fake = randomTreasure(depth, this.random); }
    }

    /** How the log names it: "the Rust Hound", or a Warden by its name. */
    get called(): string { return this.kind.warden ? this.kind.name : `the ${this.kind.name}`; }
    get aName(): string { return this.kind.warden ? this.kind.name : `${/^[AEIOU]/.test(this.kind.name) ? 'an' : 'a'} ${this.kind.name}`; }
}

/**
 * The monsters of one level, made from the seed and depth alone (like the
 * level), so the same seed always has the same monsters in the same places.
 */
function spawnMonsters(level: Level, seed: number, depth: number): Monster[] {
    // A kind appears from the first depth of its range to the last (in The Deep, every kind).
    const deep = bandOf(depth) === 5;
    const kinds = MONSTER_KINDS.filter(k => k.depthMin <= depth && (deep || depth <= k.depthMax) && k.factory && !k.where);
    if (kinds.length === 0 && !level.wardens.length) return [];
    const random = mulberry32(levelSeed(seed, depth, 1000));
    const fromLanding = level.distancesFrom(level.landing);
    const taken = new Set<string>();
    const key = (x: number, y: number) => `${x},${y}`;
    const free = (x: number, y: number) => (level.tiles[x]?.[y] === FLOOR || level.tiles[x]?.[y] === WATER) && !taken.has(key(x, y)) && !level.items[x][y].length
        && !level.traps.some(t => t.x === x && t.y === y);
    const spots: Vector[] = [];
    for (let x = 0; x < level.size; x++) for (let y = 0; y < level.size; y++) {
        if (level.tiles[x][y] === FLOOR && fromLanding[x][y] >= DescentRules.monsterSafeDistance && Number.isFinite(fromLanding[x][y]) && !level.lair.some(p => p.x === x && p.y === y)) spots.push(new Vector(x, y));
    }
    const monsters: Monster[] = [];
    // Wardens: next to the Drop Shaft.
    for (const name of level.wardens) {
        const kind = MONSTER_KINDS.find(k => k.name === name && k.factory);
        const post = level.lair.filter(p => free(p.x, p.y) && !level.pedestals.some(q => q.isEqualTo(p)))
            .sort((a, b) => a.getDistanceTo(level.shaft) - b.getDistanceTo(level.shaft))[0];
        if (!kind || !post) continue;
        taken.add(key(post.x, post.y));
        const m = new Monster(monsters.length, kind, new Vector(post.x, post.y), depth, levelSeed(seed, depth, 2000 + monsters.length));
        m.home = new Vector(level.shaft.x, level.shaft.y);
        monsters.push(m);
    }
    // Nests: a Brood Mother in each.
    const mother = MONSTER_KINDS.find(k => k.where === 'nest' && k.factory);
    if (mother) for (const p of level.nests) {
        if (!free(p.x, p.y)) continue;
        taken.add(key(p.x, p.y));
        monsters.push(new Monster(monsters.length, mother, new Vector(p.x, p.y), depth, levelSeed(seed, depth, 2000 + monsters.length)));
    }
    if (kinds.length === 0) return monsters;
    // Turret rooms: a Sentry Turret guards the treasure.
    const turret = MONSTER_KINDS.find(k => k.name === 'Sentry Turret' && k.factory);
    if (turret) for (const g of level.guards) {
        taken.add(key(g.x, g.y));
        monsters.push(new Monster(monsters.length, turret, new Vector(g.x, g.y), depth, levelSeed(seed, depth, 2000 + monsters.length)));
    }
    const groups = Math.min(DescentRules.monsterGroupsMax, DescentRules.monsterGroups + Math.floor((depth - DescentRules.monstersFrom) / DescentRules.monsterGroupEvery));
    const totalWeight = kinds.reduce((s, k) => s + k.weight, 0);
    for (let g = 0; g < groups && spots.length > 0; g++) {
        let r = random() * totalWeight, kind = kinds[0];
        for (const k of kinds) { r -= k.weight; if (r < 0) { kind = k; break; } }
        const count = kind.pack[0] + Math.floor(random() * (kind.pack[1] - kind.pack[0] + 1));
        const start = spots[Math.floor(random() * spots.length)];
        if (!free(start.x, start.y)) continue;
        const place = (p: Vector) => {
            taken.add(key(p.x, p.y));
            monsters.push(new Monster(monsters.length, kind, p, depth, levelSeed(seed, depth, 2000 + monsters.length)));
        };
        place(start);
        // The rest of a pack, close by.
        for (let n = 1; n < count; n++) {
            const near: Vector[] = [];
            for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) {
                const x = start.x + dx, y = start.y + dy;
                if (free(x, y) && fromLanding[x][y] >= DescentRules.monsterSafeDistance - 2) near.push(new Vector(x, y));
            }
            if (near.length === 0) break;
            place(near[Math.floor(random() * near.length)]);
        }
    }
    return monsters;
}

// ------------------------------------------------------- the monster library
// What monster programs can use, besides their `my`. Each is a plain
// function of its arguments.

/** The tile the monster is on. */
function mHere(my: any): Vector { return new Vector(my.pos.x, my.pos.y); }

function mSamePlace(a: any, b: any): boolean {
    return !!a && !!b && Math.round(a.x) === Math.round(b.x) && Math.round(a.y) === Math.round(b.y);
}

/** Straight-line distance in tiles. */
function mDistance(a: any, b: any): number { return Math.hypot(a.x - b.x, a.y - b.y); }

/** The robot, if the monster can see it now (else null): its pos, stats and how much loot it carries. */
function mSeenRobot(my: any) { return my.robot; }

/** The loudest robot noise heard in the last `withinTicks` ticks (the newest of equals), or null. */
function mLoudestNoise(my: any, withinTicks: number = 50) {
    let best: any = null;
    for (const n of my.noises) {
        if (n.time - my.time > withinTicks) continue;
        if (!best || n.loudness > best.loudness) best = n;
    }
    return best;
}

/** True if the monster could stand on x, y (the layout only). */
function mCanWalk(my: any, x: number, y: number): boolean {
    if (x < 0 || y < 0 || x >= my.mapSize.x || y >= my.mapSize.y) return false;
    return WALKABLE.includes(my.tiles[my.tileMap[x][y]].name);
}

/** Steps from the monster to target, around other monsters where it can (empty if there's no way). */
function mFindPath(my: any, target: any): Vector[] {
    const tx = Math.round(target.x), ty = Math.round(target.y);
    const n = my.mapSize.x;
    const blocked = new Set<number>(my.others.map((o: any) => o.x * n + o.y));
    const prev = new Int32Array(n * n).fill(-1);
    const start = my.pos.x * n + my.pos.y, goal = tx * n + ty;
    if (start === goal || !mCanWalk(my, tx, ty)) return [];
    prev[start] = start;
    const queue = [start];
    for (let q = 0; q < queue.length; q++) {
        const c = queue[q], cx = Math.floor(c / n), cy = c % n;
        if (c === goal) break;
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
            if (!dx && !dy) continue;
            const x = cx + dx, y = cy + dy, k = x * n + y;
            if (!mCanWalk(my, x, y) || prev[k] >= 0 || (blocked.has(k) && k !== goal)) continue;
            prev[k] = c;
            queue.push(k);
        }
    }
    if (prev[goal] < 0) return [];
    const path: Vector[] = [];
    for (let c = goal; c !== start; c = prev[c]) path.push(new Vector(Math.floor(c / n), c % n));
    return path.reverse();
}

/** One step towards target, or a short wait if there's no way. */
function mGoTo(my: any, target: any) {
    const path = mFindPath(my, target);
    return path.length ? new Move(path[0]) : new Wait(5);
}

/** Roams near its home: walks to a random spot within `radius` tiles, pausing now and then. */
function mWander(my: any, radius: number = 6) {
    const m = my.memory;
    if (!m.wander || mSamePlace(m.wander, my.pos) || my.random() < 0.02) {
        if (my.random() < 0.3) { m.wander = null; return new Wait(10 + Math.floor(my.random() * 20)); }
        for (let tries = 0; tries < 20; tries++) {
            const x = my.home.x + Math.round((my.random() * 2 - 1) * radius), y = my.home.y + Math.round((my.random() * 2 - 1) * radius);
            if (mCanWalk(my, x, y)) { m.wander = { x, y }; break; }
        }
        if (!m.wander) return new Wait(10);
    }
    const path = mFindPath(my, m.wander);
    if (!path.length) { m.wander = null; return new Wait(5); }
    return new Move(path[0]);
}

/** A step away from `pos` (the free neighbouring tile farthest from it), or a short wait if cornered. */
function mFleeFrom(my: any, pos: any) {
    let best: Vector | null = null, bestDistance = mDistance(my.pos, pos);
    const n = my.mapSize.x;
    const blocked = new Set<number>(my.others.map((o: any) => o.x * n + o.y));
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        const x = my.pos.x + dx, y = my.pos.y + dy;
        if ((!dx && !dy) || !mCanWalk(my, x, y) || blocked.has(x * n + y)) continue;
        const d = mDistance({ x, y }, pos);
        if (d > bestDistance) { best = new Vector(x, y); bestDistance = d; }
    }
    return best ? new Move(best) : new Wait(3);
}

/** True if target is in the monster's weapon range with nothing in the way. */
function mCanShoot(my: any, target: any): boolean {
    return my.stats.range > 0 && mDistance(my.pos, target) <= my.stats.range + 0.5 && clearLine(my.tileMap, my.tiles, my.pos, target);
}

/** True if nothing blocks the straight line between a and b (whatever the range). */
function mInSight(my: any, a: any, b: any): boolean { return clearLine(my.tileMap, my.tiles, a, b); }

/** Monsters of its own kind that it can see. */
function mFriends(my: any) { return my.friends; }

/** True if nothing blocks the straight line between a and b (either way round, as shots do). */
function clearLine(tileMap: number[][], tiles: TileType[], a: any, b: any): boolean {
    const from = new Vector(Math.round(a.x), Math.round(a.y)), to = new Vector(Math.round(b.x), Math.round(b.y));
    const clear = (line: Vector[]) => {
        for (const p of line) {
            if (p.x === to.x && p.y === to.y) return true;
            if (p.x === from.x && p.y === from.y) continue;
            const t = tileMap[p.x]?.[p.y];
            if (t === undefined || !tiles[t].transparent) return false;
        }
        return true;
    };
    return clear(from.getPathTo(to)) || clear(to.getPathTo(from).reverse());
}

/** Which way `to` lies from `from`: 'N', 'NE', ... (y grows southwards). */
function compassDirection(from: any, to: any): string {
    const dx = to.x - from.x, dy = to.y - from.y;
    if (dx === 0 && dy === 0) return '';
    const names = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
    return names[(Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8];
}

// The names monster programs use (Move, Attack, here, goTo, ...), and their values.
const MONSTER_API_NAMES = ['Vector', 'Move', 'Attack', 'Wait', 'Take', 'Drop', 'Say', 'Ability', 'Scan',
    'here', 'samePlace', 'distance', 'seenRobot', 'loudestNoise', 'canWalk', 'findPath', 'goTo', 'wander', 'fleeFrom', 'canShoot', 'inSight', 'friends'];
function MONSTER_API_VALUES(): any[] {
    return [Vector, Move, Attack, Wait, Take, Drop, Say, Ability, Scan,
        mHere, mSamePlace, mDistance, mSeenRobot, mLoudestNoise, mCanWalk, mFindPath, mGoTo, mWander, mFleeFrom, mCanShoot, mInSight, mFriends];
}
