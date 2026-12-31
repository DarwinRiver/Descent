/**
 * One robot's expedition: the robot, the level it's on, what it knows, its
 * vault, and how the expedition ended. Robot programs are asked for an
 * action at each turn; the action's effect happens at once and the robot's
 * next turn comes when the action's time is up.
 *
 * A Race runs several expeditions on the same seed, side by side: each robot
 * has its own copy of the dungeon (its own World), so they never meet. In a
 * shared dungeon, several expeditions share one World: the same levels,
 * loot, monsters and clock, and they can see and hear each other (but
 * never shoot each other).
 */

interface BotDecision {
    action?: any;
    error?: string;
    shown?: any;
    printed?: string[];
}

interface Bot {
    decide(myData: any): Promise<BotDecision>;
    stop(): void;
}

type EndReason = 'stranded' | 'destroyed' | 'halted' | 'stuck' | 'time';

/** "a Rust Mite", "an EMP Drone", "The Foreman" (a name that starts with The has no article). */
function aName(kind: string): string { return /^The /.test(kind) ? kind : `${/^[AEIOU]/.test(kind) ? 'an' : 'a'} ${kind}`; }

interface LogEntry { time: number, text: string }
interface FeedEntry { time: number, text: string, kind: 'depth' | 'bank' | 'find' | 'station' | 'end' | 'fight' | 'trap' | 'device' | 'shop' | 'call' | 'scroll' }
interface Noise { x: number, y: number, time: number, loudness: number, source: number }   // source: a monster's id, or -1 - i for robot i
interface Shot { from: Vector, to: Vector, time: number, hit: boolean, byRobot: boolean, robot?: number }   // robot: which robot fired it

/** One depth of a dungeon: its level, the monsters on it, and what's going on there. */
interface Floor {
    depth: number;
    level: Level;
    monsters: Monster[];
    noises: Noise[];
    shots: Shot[];
    chart: Chart | null;      // an expedition team's map of the level, which every robot on the team reads and adds to
}

/** What is known of a level: its tiles, the items on them, when each tile was last seen, and the traps and monsters found. */
interface Chart { tileMap: number[][], itemMap: Item[][][], scanTime: number[][], traps: Set<string>, monsters: Map<number, any> }

/**
 * A robot's call to its team (heal, charge, attack or scout in helpers.ts), as
 * the game keeps it. Programs see it as a flag on the robot that called (see
 * Expedition.flags). It stands until it's answered (see World.openCalls).
 */
interface TeamCall {
    kind: string;                      // one of CALL_KINDS
    pos: { x: number, y: number }; depth: number;
    priority: number;                  // 1 when you can, 2 soon, 3 now
    robotID: number; name: string;     // the robot that called
    time: number;                      // gameTime when it called
    monsterID: number;                 // attack: the monster it's about, or -1 (then it's a place to gather)
}

/** A radio message, as the robots that receive it see it in myData.messages. */
interface RadioMessage {
    robotID: number; name: string;     // the robot that sent it
    depth: number; pos: { x: number, y: number };   // where it was
    time: number;                      // gameTime when it was sent
    text: string;
}

/**
 * The dungeon one or more robots play in. A solo expedition (or a robot in a
 * Race) has a dungeon of its own; a shared dungeon has several robots, one
 * clock, and runs every monster turn itself (step()). The robots compete, or,
 * with the option `team`, they are an expedition team: they share one map of
 * each level, hear what each other Says, and have one score.
 */
class World {
    seed: number;
    calm: boolean;
    team: boolean;
    floors = new Map<number, Floor>();
    robots: Expedition[] = [];

    constructor(seedText: string, options: { calm?: boolean, team?: boolean } = {}) {
        this.seed = hashSeed(seedText);
        this.calm = !!options.calm;
        this.team = !!options.team;
    }

    get shared() { return this.robots.length > 1; }

    /** The floor at this depth, made the first time a robot arrives. */
    floor(depth: number): Floor {
        let f = this.floors.get(depth);
        if (!f) {
            const level = new Level(this.seed, depth);
            if (this.calm) { level.traps = []; level.guards = []; }
            if (this.team && this.robots.length > 1) level.addTwinVault();
            if (this.robots.length > 1) level.copyCache(this.robots.length - 1);
            f = { depth, level, monsters: this.calm ? [] : spawnMonsters(level, this.seed, depth), noises: [], shots: [], chart: null };
            this.floors.set(depth, f);
        }
        return f;
    }

    // The team's score: all the loot its robots banked, the deepest robot's depth (once),
    // and each Warden level a robot got past (once, however many robots did).
    get teamWealth(): number { return this.robots.reduce((sum, r) => sum + r.wealth, 0); }
    get teamDepth(): number { return Math.max(0, ...this.robots.map(r => r.deepest)); }
    get teamWardensPassed(): number { return Math.max(0, ...this.robots.map(r => r.wardensPassed)); }
    get teamScore(): number {
        const r = DescentRules;
        return this.teamWealth + r.depthScore * this.teamDepth * this.teamDepth + r.wardenBonus * this.teamWardensPassed;
    }

    calls: TeamCall[] = [];

    /** Puts up a robot's call, in place of its last one of the same kind. */
    call(sender: Expedition, kind: string, pos: { x: number, y: number }, priority: number) {
        // An attack is about the monster nearest to pos, if the team knows of one there
        // (at the robot's own tile it's always a place to gather).
        let monsterID = -1, nearest = 3.5;
        if (kind === 'attack' && !sender.pos.isEqualTo(new Vector(pos.x, pos.y))) for (const m of sender.knownMonsters.values()) {
            const d = m.isAlive && m.pos ? Math.hypot(m.pos.x - pos.x, m.pos.y - pos.y) : Infinity;
            if (d < nearest) { nearest = d; monsterID = m.id; }
        }
        this.calls = this.calls.filter(c => c.robotID !== sender.index || c.kind !== kind);
        this.calls.push({ kind, pos, depth: sender.depth, priority, robotID: sender.index, name: sender.name, time: sender.gameTime, monsterID });
    }

    /**
     * The calls still standing. A call ends when it's answered (armor full,
     * battery at 80%, the monster destroyed), when its robot leaves the level or
     * is lost, or after rules.callMemory ticks. A call to unlock a Twin Door
     * stands until the door opens, so a robot asks once and doesn't wait there again.
     */
    openCalls(): TeamCall[] {
        this.calls = this.calls.filter(c => {
            const r = this.robots[c.robotID];
            if (r.ended || r.depth !== c.depth) return false;
            if (c.kind === 'unlock') return this.floors.get(c.depth)!.level.tiles[c.pos.x][c.pos.y] === TWIN;   // until the door is open
            if (c.time - (r.rules.duration - this.now) > r.rules.callMemory) return false;
            const stats = r.stats();
            if (c.kind === 'heal') return stats.armor < stats.maxArmor;
            if (c.kind === 'charge') return r.energy < 0.8 * stats.maxEnergy;
            if (c.kind === 'attack' && c.monsterID >= 0) {
                const known = this.floors.get(c.depth)!.chart?.monsters.get(c.monsterID);
                if (known && !known.isAlive) return false;
                if (known && known.pos) c.pos = { x: known.pos.x, y: known.pos.y };   // it moves: go where it was last seen
            }
            return true;
        });
        return this.calls;
    }

    /** Delivers a robot's message to its teammates, on any level. */
    radio(sender: Expedition, text: string) {
        for (const r of this.robots) {
            if (r === sender || r.ended) continue;
            r.messages.push({ robotID: sender.index, name: sender.name, depth: sender.depth, pos: { x: sender.pos.x, y: sender.pos.y }, time: sender.gameTime, text });
            if (r.messages.length > r.rules.radioMemory) r.messages.shift();
        }
    }

    /** The robots still playing on this depth. */
    robotsOn(depth: number): Expedition[] { return this.robots.filter(r => !r.ended && r.depth === depth); }

    /** The tick of the next robot turn (a shared dungeon's clock). */
    get time(): number {
        const alive = this.robots.filter(r => !r.ended);
        return alive.length ? Math.min(...alive.map(r => r.robotReady)) : Math.max(0, ...this.robots.map(r => r.time));
    }

    get ended(): boolean { return this.robots.every(r => !!r.ended); }

    /** The tick of the last turn played (robot or monster): turns never happen before it. */
    now = 0;

    /**
     * A shared dungeon's turn: every monster turn (on floors with robots on
     * them) that comes before the next robot turn, then that robot's turn.
     */
    async step() {
        const alive = this.robots.filter(r => !r.ended);
        if (!alive.length) return;
        const pick = () => {
            let first: Expedition | null = null;
            for (const r of this.robots) if (!r.ended && (!first || r.robotReady < first.robotReady)) first = r;
            return first;
        };
        let next = pick()!;
        for (;;) {
            // A monster's hit can delay a robot (EM slows it): pick again, so no robot's turn falls behind the clock.
            const first = pick();
            if (!first) return;
            next = first;
            let m: Monster | null = null, host: Expedition | null = null;
            for (const f of this.floors.values()) {
                const here = this.robotsOn(f.depth);
                if (!here.length) continue;
                for (const o of f.monsters) if (o.alive && o.ready < next.robotReady && (!m || o.ready < m.ready)) { m = o; host = here[0]; }
            }
            if (!m || !host) break;
            // Monsters on a floor nobody was on have stood still: they act now, not in the past.
            const t = Math.max(m.ready, this.now);
            this.now = t;
            for (const r of this.robots) if (!r.ended) r.time = t;
            host.monsterTurn(m);
        }
        this.now = Math.max(this.now, next.robotReady);
        for (const r of this.robots) if (!r.ended && r !== next) r.time = this.now;
        await next.step();
        this.openTwinDoor(next);
    }

    /** A Twin Door opens for good once two robots of the team stand next to it, and the team sees what's inside. */
    openTwinDoor(robot: Expedition) {
        const level = robot.level, door = level.twinDoor;
        if (!this.team || robot.ended || !door || level.tiles[door.x][door.y] !== TWIN) return;
        const there = this.robotsOn(robot.depth).filter(r => r.pos.getDistanceTo(door) <= 1.5);
        if (there.length < 2) return;
        level.tiles[door.x][door.y] = DOOR;
        level.mask[door.x][door.y] = true;
        const room = level.rooms.find(r => r.kind === 'twin')!;
        for (let x = room.x1 - 1; x <= room.x2 + 1; x++) for (let y = room.y1 - 1; y <= room.y2 + 1; y++) {
            robot.tileMap[x][y] = level.tiles[x][y];
            robot.itemMap[x][y] = robot.lookAt(x, y);
            robot.scanTime[x][y] = robot.gameTime;
        }
        const names = there.map(r => r.name);
        for (const r of there) {
            r.twinDoors++;
            r.addLog(`The Twin Door at (${door.x}, ${door.y}) opens for ${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);
        }
        robot.addFeed(`${names.slice(0, -1).join(', ')} and ${names[names.length - 1]} opened a Twin Door on Depth ${robot.depth}`, 'device');
    }

    /** Runs a shared dungeon until every robot's expedition has ended, or until `untilTick`. */
    async run(untilTick: number = Infinity) {
        while (!this.ended && this.time < untilTick) await this.step();
    }
}

interface LevelRecord {
    depth: number;
    arrived: number;          // tick
    left: number;             // tick, or -1 while still there
    explored: number;         // share of the level's open tiles the robot has seen (0 to 1)
    taken: number;            // worth picked up here
    leftBehind: number;       // worth still lying on the level when it left
    seenLeftBehind: number;   // ... of which the robot had seen
    energyIn: number;         // energy on arrival
    monsters: number;         // monsters on the level
    kills: number;
}

class Expedition {
    name: string;
    seedText: string;
    seed: number;
    bot: Bot;
    rules: Rules = DescentRules;

    dungeon: World;
    index = 0;                // its number in the dungeon (myData.myID)
    colour = '';              // how the arena draws it (set by the arena)
    depth = 0;
    time = 0;                 // ticks since the start: the time of the turn being played (the robot's or a monster's)
    robotReady = 0;           // the tick of the robot's next turn
    waiting: { start: number, ticks: number, wokenBy: string } | null = null;
    pos = new Vector(0, 0);
    items: Item[] = [];
    energy: number;
    vault: Item[] = [];
    stationVisited = false;   // stood on this level's Station yet
    deepestStation = 0;       // the deepest Station it has stood on
    stationUsed = 0;          // charge this robot has drawn from this level's Station, repairs included
    cacheTaken = new Map<string, Item>();   // in a shared dungeon: the copy of each supply-cache item this robot took (depth:name)
    credits = 0;              // from selling at Shops, to spend at Shops (not part of the score)
    trade = { sold: 0, earned: 0, bought: 0, spent: 0 };

    // What the robot knows about the current level.
    tileMap: number[][] = [];
    itemMap: Item[][][] = [];
    scanTime: number[][] = [];
    lastScanPos: Vector | null = null;
    lastScanTime: number | null = null;
    lastError = '';                     // the last turn's program error, so a repeat isn't logged again   // game time of the last scan on this level

    // What the robot knows of the monsters (and other robots) on the current level.
    knownMonsters = new Map<number, any>();
    knownRobots = new Map<number, any>();
    messages: RadioMessage[] = [];       // from its teammates, oldest first (an expedition team)
    lastHit: any = null;
    slowedThisAction = false;
    killer = '';
    killerA = '';             // "a Rust Hound", "The Foreman", "a Pit"
    kills: { kind: string, depth: number }[] = [];
    metKinds = new Set<string>();
    itemsSeen = new Set<string>();       // kinds of item it has seen, held or bought (for the Treasury)
    lastWait = { start: -1, end: -1 };   // the robot's last Wait, as it turned out (for the arena's fast-forward)
    knownTraps = new Set<string>();      // "x,y" of traps the robot has found (by Sensor, or by setting one off)
    lastReactive = -Infinity;            // when Reactive Armor last halved a hit
    hazardTime = 0;                      // the tick terrain (Vents) was last checked up to
    wardensBeaten: string[] = [];        // Wardens destroyed
    used: { [name: string]: number } = {};   // devices used, by name
    recentMoves: { from: Vector, to: Vector, start: number, end: number }[] = [];   // the last few steps, for drawing the robot between tiles

    lastAction: { command: string, status: string, reason: string, time: number } | null = null;
    shown: { target: { x: number, y: number } | null, note: string } | null = null;
    log: LogEntry[] = [];
    feed: FeedEntry[] = [];
    scrolls: string[] = [];          // ids of the scrolls found, in order (scrolls.ts)
    failStreak = 0;
    lastFailure = '';
    bumps: { [monster: string]: number } = {};   // moves blocked by a monster, by kind
    twinDoors = 0;                   // Twin Doors it helped to open
    bumpStreak = 0;                  // moves in a row blocked by a monster
    repairTicks = 0;                 // Station time not yet turned into armor
    everEquipped = new Set<string>();
    errors = 0;
    firstError = '';
    turns = 0;
    ended: { reason: EndReason, text: string, time: number } | null = null;
    energyUse = { move: 0, scan: 0, descend: 0, wait: 0, items: 0, fight: 0, failed: 0 };
    levels: LevelRecord[] = [];

    calm: boolean;            // a calm dungeon: no monsters and no traps (the layout and loot are the same)

    /** Whether the feed notes each tutorial unlocked (off when only watching sample robots, which unlock nothing). */
    tutorialsInFeed = true;

    constructor(name: string, seedText: string, bot: Bot, options: { calm?: boolean, dungeon?: World } = {}) {
        this.name = name;
        this.dungeon = options.dungeon || new World(seedText, { calm: options.calm });
        this.calm = this.dungeon.calm;
        this.index = this.dungeon.robots.length;
        this.dungeon.robots.push(this);
        this.seedText = seedText;
        this.seed = this.dungeon.seed;
        this.bot = bot;
        this.energy = this.rules.maxEnergy;
        // The starting kit, equipped: just a Scanner. A Capacitor waits in the supply cache on
        // Depth 5 (rules.cacheDepth), and a Blaster, Armor and shield in the combat cache on
        // Depth 15 (rules.gearCacheDepth; monsters arrive on Depth 16).
        this.items = this.rules.startingKit.map(n => { const item = makeItem(n, 0); item.isEquipped = true; return item; });
        for (const item of this.items) this.everEquipped.add(item.name);
        this.enterLevel(1);
    }

    // The current floor: its level, monsters, noises and shots (shared with other robots in a shared dungeon).
    get floor(): Floor { return this.dungeon.floor(this.depth); }
    get level(): Level { return this.floor.level; }
    get monsters(): Monster[] { return this.floor.monsters; }
    set monsters(list: Monster[]) { this.floor.monsters = list; }
    get noises(): Noise[] { return this.floor.noises; }
    get shots(): Shot[] { return this.floor.shots; }
    /** Its noises are marked with this source. */
    get noiseSource() { return -1 - this.index; }
    /** The other robots still playing on this level (none outside a shared dungeon). */
    others(): Expedition[] { return this.dungeon.robotsOn(this.depth).filter(r => r !== this); }
    /** Every robot still playing on this level, this one included (unless it has ended). */
    floorRobots(): Expedition[] { return this.dungeon.robotsOn(this.depth); }

    get gameTime() { return this.rules.duration - this.time; }
    get deepest() { return this.depth; }
    get wealth() { return this.vault.reduce((sum, item) => sum + item.stats.worth, 0); }
    /** Warden levels (Depths 20, 25, 30 ...) above the deepest Station this robot has stood on. */
    get wardensPassed() {
        const r = this.rules, d = this.deepestStation;
        return d <= r.firstWardenDepth ? 0 : Math.floor((d - 1 - r.firstWardenDepth) / r.stationEvery) + 1;
    }
    /** Warden levels it got below without standing on a Station below them, so without their bonus. */
    get wardensUnpaid() {
        const r = this.rules, d = this.depth;
        const below = d <= r.firstWardenDepth ? 0 : Math.floor((d - 1 - r.firstWardenDepth) / r.stationEvery) + 1;
        return Math.max(0, below - this.wardensPassed);
    }
    /** For the results: the last Warden it got past without its bonus, and the Station that would have paid it. */
    get unpaidWarden(): { names: string, depth: number, station: number } | null {
        if (!this.wardensUnpaid) return null;
        const r = this.rules;
        const depth = r.firstWardenDepth + r.stationEvery * Math.floor((this.depth - 1 - r.firstWardenDepth) / r.stationEvery);
        return { names: wardensFor(this.seed, depth).join(' and '), depth, station: stationDepthFrom(depth + 1) };
    }
    /** What a Battery Cell costs at a Shop on this depth. */
    cellPrice(depth: number) { return Math.round(makeItem('Battery Cell', depth).stats.worth * this.rules.cellMarkup); }
    get score() { return this.wealth + this.rules.depthScore * this.deepest * this.deepest + this.rules.wardenBonus * this.wardensPassed; }
    get carriedWorth() { return this.items.filter(i => !i.isEquipped).reduce((sum, i) => sum + i.stats.worth, 0); }
    get nextStation() {
        if (this.level.hasStation && !this.stationVisited) return this.depth;
        return stationDepthFrom(this.depth + 1);
    }
    /** Depth pressure: how many times as much energy each action costs on this level. */
    get drain() { return 1 + this.rules.depthDrain * (this.depth - 1); }
    get onShop() { return this.level.shop !== null && this.pos.isEqualTo(this.level.shop); }
    shopsFound: number[] = [];   // depths where it has found a Shop
    /** What a Shop pays for an item. */
    sellPrice(item: Item) { return Math.round(item.stats.worth * this.rules.sellRate); }
    get onStation() { return this.level.station !== null && this.pos.isEqualTo(this.level.station); }

    // ---------------------------------------------------------------- stats

    stats(): Stats {
        const s = new Stats();
        s.bulk = this.rules.baseBulk;
        s.maxCarry = this.rules.maxCarry;
        s.maxEquip = this.rules.maxEquip;
        s.maxEnergy = this.rules.maxEnergy;
        s.permissiveTerrain = WALKABLE.slice();
        for (const item of this.items) {
            s.worth += item.stats.worth;
            s.bulk += item.stats.bulk;
            if (!item.isEquipped) continue;
            for (let e = 0; e < 3; e++) { s.attack[e] += item.stats.attack[e]; s.shield[e] += item.stats.shield[e]; }
            s.armor += item.stats.armor;
            s.scanRange += item.stats.scanRange;
            s.maxCarry += item.stats.maxCarry;
            s.maxEquip += item.stats.maxEquip;
            s.maxEnergy += item.stats.maxEnergy;
            s.range = Math.max(s.range, item.stats.range || 0);
            s.maxArmor += item.stats.maxArmor || 0;
            s.speed += item.stats.speed || 0;
            s.quiet += item.stats.quiet || 0;
            s.trapSense += item.stats.trapSense || 0;
            s.analyze += item.stats.analyze || 0;
            s.insulated += item.stats.insulated || 0;
        }
        // A Servo Pack shortens the action time, down to 3; a faulty one lengthens it.
        if (s.speed !== 0) s.bulk = s.speed < 0 ? Math.max(3, s.bulk + s.speed) : s.bulk + s.speed;
        return s;
    }

    actionTime(): number { return this.stats().bulk; }

    /** A Muffler halves the noise of moves and attacks (a faulty one doubles it). */
    noiseFactor(): number {
        const q = this.stats().quiet;
        return q > 0 ? 0.5 : q < 0 ? 2 : 1;
    }

    // --------------------------------------------------------------- levels

    enterLevel(depth: number, fell: boolean = false) {
        this.recentMoves = [];
        if (this.depth > 0) this.leaveLevel();
        const fresh = !this.dungeon.floors.has(depth);
        const empty = this.dungeon.robotsOn(depth).length === 0;
        this.depth = depth;
        this.stationVisited = false;
        this.stationUsed = 0;
        const n = this.level.size;
        this.tileMap = Array.from({ length: n }, () => new Array(n).fill(-1));
        this.itemMap = Array.from({ length: n }, () => Array.from({ length: n }, () => [] as Item[]));
        this.scanTime = Array.from({ length: n }, () => new Array(n).fill(-1));
        this.lastScanPos = null;
        this.lastScanTime = null;
        // With surveyShowsMap (off), the layout would be known on arrival;
        // otherwise the robot explores and scans to chart it.
        if (this.rules.surveyShowsMap) this.tileMap = this.level.tiles.map(col => col.slice());
        this.pos = fell ? this.level.pitLanding() : new Vector(this.level.landing.x, this.level.landing.y);
        this.knownTraps = new Set();
        this.knownMonsters = new Map();
        // An expedition team has one map of each level: what one robot sees, they all know,
        // even robots that get here after it has left.
        if (this.dungeon.team) {
            const chart = this.floor.chart ??= { tileMap: this.tileMap, itemMap: this.itemMap, scanTime: this.scanTime, traps: this.knownTraps, monsters: this.knownMonsters };
            this.tileMap = chart.tileMap; this.itemMap = chart.itemMap; this.scanTime = chart.scanTime; this.knownTraps = chart.traps; this.knownMonsters = chart.monsters;
        }
        // Monsters wake when the first robot arrives (in a shared dungeon,
        // a level nobody is on stands still until someone comes).
        if (fresh) for (const m of this.monsters) m.ready = this.robotReady + 1 + Math.floor(m.random() * (m.stats.bulk + 1));
        else if (empty) for (const m of this.monsters) if (m.alive) m.ready = Math.max(m.ready, this.robotReady + 1 + Math.floor(m.random() * (m.stats.bulk + 1)));
        this.knownRobots = new Map();
        this.seeOwnTile();
        this.levels.push({ depth, arrived: this.time, left: -1, explored: 0, taken: 0, leftBehind: 0, seenLeftBehind: 0, energyIn: this.energy, monsters: this.monsters.length, kills: 0 });
        if (depth > 1) this.addFeed(`Reached Depth ${depth}${this.level.hasStation ? ` (Station level${this.level.wardens.length ? `, guarded by ${this.level.wardens.join(' and ')}` : ''})` : ''}`, 'depth');
        if (depth > 1 && bandOf(depth) !== bandOf(depth - 1)) this.addFeed(`Entered ${BANDS[bandOf(depth)]}`, 'depth');
        // A new challenge starts here: the robot finds its scroll.
        for (const scroll of scrollsAt(depth, this.calm)) {
            if (this.scrolls.includes(scroll.id)) continue;
            this.scrolls.push(scroll.id);
            if (this.tutorialsInFeed) this.addFeed(`Unlocked a tutorial: ${scroll.title}`, 'scroll');
        }
    }

    leaveLevel() {
        const record = this.levels[this.levels.length - 1];
        if (!record || record.left >= 0) return;
        record.left = this.time;
        record.explored = this.exploredShare();
        let all = 0, seen = 0;
        for (let x = 0; x < this.level.size; x++) for (let y = 0; y < this.level.size; y++) {
            const worth = this.level.items[x][y].reduce((s, i) => s + i.stats.worth, 0);
            all += worth;
            if (this.itemMap[x][y].length > 0) seen += worth;
        }
        record.leftBehind = all;
        record.seenLeftBehind = seen;
    }

    exploredShare(): number {
        let open = 0, seen = 0;
        for (let x = 0; x < this.level.size; x++) for (let y = 0; y < this.level.size; y++) {
            if (!this.level.isWalkable(x, y)) continue;
            open++;
            if (this.scanTime[x][y] >= 0) seen++;
        }
        return open ? seen / open : 0;
    }

    seeOwnTile() {
        const { x, y } = this.pos;
        // With a Scanner equipped it also senses the tiles around it (what they
        // are, not what's on them). Without one, it only learns a tile by
        // bumping into it.
        if (this.stats().scanRange > 0) for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && ny >= 0 && nx < this.level.size && ny < this.level.size && this.tileMap[nx][ny] < 0) this.tileMap[nx][ny] = this.level.tiles[nx][ny];
        }
        this.tileMap[x][y] = this.level.tiles[x][y];
        this.itemMap[x][y] = this.lookAt(x, y);
        this.scanTime[x][y] = this.gameTime;
        this.noticeFinds();
        if (this.level.station && this.pos.isEqualTo(this.level.station)) {
            this.stationVisited = true;
            this.deepestStation = Math.max(this.deepestStation, this.depth);
            // A Station identifies every Unknown Device the robot carries.
            for (const item of this.items) if (item.hidden) { identify(item); this.addLog(`The Station identifies an Unknown Device: ${this.describe(item)}`); }
        }
    }

    /** Notes a Shop the first time the robot sees it. */
    noticeFinds() {
        if (this.known(this.level.shop) && !this.shopsFound.includes(this.depth)) {
            this.shopsFound.push(this.depth);
            this.addFeed(`Found a Shop on Depth ${this.depth}`, 'shop');
        }
    }

    /** What the robot notes on its map for a tile's items. A team's map holds them all; knownItems leaves out what isn't for this robot. */
    lookAt(x: number, y: number): Item[] {
        return this.seeItems(this.dungeon.team ? this.level.items[x][y] : this.groundItems(x, y));
    }

    /** The items this robot knows of, by tile: its itemMap, without its teammates' copies of a supply-cache item it has taken. */
    knownItems(): Item[][][] {
        if (!this.dungeon.team || !this.level.cache.some(c => this.cacheRefused(c.item))) return this.itemMap;
        const map = this.itemMap.map(col => col.slice());
        for (const item of new Set(this.level.cache.filter(c => this.cacheRefused(c.item)).map(c => c.item))) {
            const { pos } = this.level.cache.find(c => c.item === item)!;
            if (!this.level.items[pos.x][pos.y].includes(item)) continue;
            const k = map[pos.x][pos.y].findIndex(i => i.name === item.name);
            if (k >= 0) map[pos.x][pos.y] = map[pos.x][pos.y].filter((_, i) => i !== k);
        }
        return map;
    }

    /** The robot's copy of the items on a tile, noting their kinds for the Treasury. */
    seeItems(items: Item[]): Item[] {
        for (const it of items) this.itemsSeen.add(it.name);
        return structuredClone(items);
    }

    describe(item: Item): string { return `${item.faulty ? 'a faulty ' : ''}${item.name}`; }

    trapKey(x: number, y: number) { return `${x},${y}`; }

    known(p: Vector | null): { x: number, y: number } | null {
        return p && this.tileMap[p.x][p.y] >= 0 ? { x: p.x, y: p.y } : null;
    }

    // ------------------------------------------------------- what it knows

    /** The robot's requests to its team still standing, by kind: { pos, priority, time, monsterID } or null. */
    flags(): any {
        const mine = this.dungeon.team ? this.dungeon.openCalls().filter(c => c.robotID === this.index) : [];
        return Object.fromEntries(CALL_KINDS.map(kind => {
            const c = mine.find(m => m.kind === kind);
            return [kind, c ? { pos: { ...c.pos }, priority: c.priority, time: c.time, monsterID: c.monsterID } : null];
        }));
    }

    /** What a robot knows of itself (robots[myID] in its myData). */
    selfInfo() {
        const base = new Stats();
        base.bulk = this.rules.baseBulk; base.maxCarry = this.rules.maxCarry; base.maxEquip = this.rules.maxEquip;
        base.maxEnergy = this.rules.maxEnergy; base.permissiveTerrain = WALKABLE.slice();
        return {
            robotID: this.index,
            name: this.name,
            isAlive: !this.ended,
            pos: { x: this.pos.x, y: this.pos.y },
            nest: { x: this.level.landing.x, y: this.level.landing.y },
            stats: this.stats(), baseStats: base,
            items: this.items,
            energy: this.energy,
            lastScan: this.gameTime,
            lastAction: this.lastAction,
            lastHit: this.lastHit,
            flags: this.flags(),        // what it's asking its team for
            deathTime: -1,
        };
    }

    /** What its teammates know of a robot: all it knows of itself, and where it is. */
    teamInfo() {
        const self = this.selfInfo();
        return {
            ...self,
            depth: this.depth,
            maxEnergy: self.stats.maxEnergy,
            onStation: this.onStation,
            stationCharge: this.level.hasStation ? Math.round(this.stationLeft) : 0,
            nextStation: this.nextStation,
            credits: this.credits,
            vaultWorth: this.wealth,
            loot: this.items.filter(i => !i.isEquipped).length,
            lastSeen: this.gameTime,
        };
    }

    /** Everything the robot's program is told, as plain data. */
    myData(): any {
        // A team knows all about its robots, on any level.
        const mates = this.dungeon.team ? this.dungeon.robots.filter(r => r !== this).map(r => r.teamInfo()) : [];
        if (this.dungeon.team) {
            this.knownRobots.clear();
            for (const m of mates) if (m.depth === this.depth) this.knownRobots.set(m.robotID, m);
        }
        const stats = this.stats(), me = this.selfInfo();
        return structuredClone({
            gameTime: this.gameTime,
            depth: this.depth,
            deepest: this.deepest,
            calm: this.calm,
            energy: this.energy,
            maxEnergy: stats.maxEnergy,
            drain: this.drain,
            mapSize: { x: this.level.size, y: this.level.size },
            myID: this.index,
            robotCount: this.dungeon.robots.length,
            // Robot i is robots[i]: yourself, the other robots on this level you've seen, or null.
            robots: this.dungeon.robots.map((r, i) => i === this.index ? me : this.knownRobots.get(i) || null),
            shared: this.dungeon.shared,
            team: this.dungeon.team,                // the robots share one map, radio and score
            teammates: mates,                       // the rest of the team, on any level: stats, items, energy, depth, pos...
            messages: this.messages,                // what teammates have said, oldest first
            tiles: TILES,
            tileMap: this.tileMap,
            itemMap: this.knownItems(),
            scanTime: this.scanTime,
            lastScanPos: this.lastScanPos ? { x: this.lastScanPos.x, y: this.lastScanPos.y } : null,
            lastScanTime: this.lastScanTime,
            landing: { x: this.level.landing.x, y: this.level.landing.y },
            // Where the shaft, Station and Shop are: null until the robot has
            // seen them (by scanning, or standing on them).
            shaft: this.known(this.level.shaft),
            station: this.known(this.level.station),
            hasStation: this.level.hasStation,      // Depth 3 and every 5th level: that's the rule, not a secret
            stationCharge: this.level.hasStation ? Math.round(this.stationLeft) : 0,   // what this level's Station still holds for this robot
            hasShop: this.level.hasShop,            // this level has a Shop (a sign at the Landing says so)
            band: this.level.band,                  // 1 Upper Workings, 2 Flooded Vaults, 3 The Foundry, 4 Data Crypts, 5 The Deep
            bandName: BANDS[this.level.band],
            wardens: this.level.wardens.slice(),    // who guards the Drop Shaft here (Station levels)
            scrolls: this.scrolls.slice(),
            challenge: challengeAt(this.depth) ? challengeAt(this.depth)!.title : null,
            pads: [...this.level.padCharge.entries()].filter(([k]) => { const [x, y] = k.split(',').map(Number); return this.tileMap[x][y] >= 0; })
                .map(([k, charge]) => { const [x, y] = k.split(',').map(Number); return { pos: { x, y }, charge }; }),
            nextStation: this.nextStation,
            shop: this.known(this.level.shop),
            stock: this.known(this.level.shop) ? this.level.stock.filter(o => o.count > 0) : [],
            credits: this.credits,
            vault: this.vault,
            vaultWorth: this.wealth,
            monsters: [...this.knownMonsters.values()],
            monsterMap: this.monsterMap(),
            noises: this.heardNoises(),
            traps: this.level.traps.filter(t => this.knownTraps.has(this.trapKey(t.x, t.y))).map(t => ({ pos: { x: t.x, y: t.y }, kind: t.kind, sprung: t.sprung })),
            mines: this.level.mines.map(m => ({ x: m.x, y: m.y })),
            rules: this.rules,
        });
    }

    // ---------------------------------------------------------------- turns

    /** Asks the program for an action and carries it out. */
    async step() {
        if (this.ended) return;
        // Monster turns that come before the robot's next one (a shared dungeon runs them itself).
        if (!this.dungeon.shared) this.runMonsters();
        if (this.ended) return;
        this.time = this.robotReady;
        this.terrain();
        if (this.ended) return;
        if (this.waiting) this.settleWait();
        if (this.ended) return;
        if (this.time >= this.rules.duration) { this.end('time'); return; }
        this.slowedThisAction = false;
        this.feelNearby();
        let decision: BotDecision;
        try { decision = await this.bot.decide(this.myData()); }
        catch (e) { decision = { error: String(e) }; }
        if (this.ended) return;
        this.turns++;
        if (decision.printed) for (const line of decision.printed.slice(0, 3)) this.addLog(`Prints: ${line}`);
        if (decision.shown !== undefined) this.shown = decision.shown;
        if (decision.error !== undefined) {
            this.errors++;
            if (!this.firstError) this.firstError = decision.error;
            // The same error turn after turn is logged once.
            if (decision.error !== this.lastError) this.addLog(`Program error: ${decision.error}`);
            this.lastError = decision.error;
            this.fail('error', decision.error, false);
            return;
        }
        this.lastError = '';
        // Shooting: the plan shown on the map is the fight, not where it last meant to walk.
        const act = decision.action;
        if (act && act.command === 'attack' && act.target) this.shown = { target: { x: act.target.x, y: act.target.y }, note: 'fight' };
        this.carryOut(decision.action);
    }

    /** A Vent fires every so often, burning whatever stands on it (not in a calm dungeon). */
    terrain() {
        const from = this.hazardTime, to = this.time;
        this.hazardTime = to;
        if (this.calm || this.level.tiles[this.pos.x][this.pos.y] !== VENT) return;
        const pulses = Math.floor(to / this.rules.ventEvery) - Math.floor(from / this.rules.ventEvery);
        for (let i = 0; i < pulses && !this.ended; i++) {
            this.addLog('A Vent fires under it');
            this.damageRobot([0, this.rules.ventDamage, 0], 'a Vent');
        }
    }

    /** Runs until the expedition ends, or until `untilTick`. */
    async run(untilTick: number = Infinity) {
        while (!this.ended && this.time < untilTick) await this.step();
    }

    carryOut(raw: any) {
        const why = this.whyInvalid(raw);
        if (why) { this.fail(raw && typeof raw.command === 'string' ? raw.command : 'invalid', `not a valid action: ${why}`); return; }
        const action = raw as Action;
        switch (action.command) {
            case 'move': return this.doMove(action);
            case 'scan': return this.doScan();
            case 'take': return this.doTake(action);
            case 'drop': return this.doDrop(action);
            case 'equip': return this.doEquip(action);
            case 'unequip': return this.doUnequip(action);
            case 'send': return this.doSend(action);
            case 'descend': return this.doDescend();
            case 'wait': return this.doWait(action);
            case 'say': return this.doSay(action);
            case 'call': return this.doCall(action);
            case 'attack': return this.doAttack(action);
            case 'use': return this.doUse(action);
            case 'sell': return this.doSell(action);
            case 'buy': return this.doBuy(action);
            default: return this.fail(String(action.command), `unknown command "${action.command}"`);
        }
    }

    whyInvalid(raw: any): string {
        if (raw === null || raw === undefined) return 'run returned nothing (return an action, such as new Scan())';
        if (typeof raw !== 'object' || typeof raw.command !== 'string') return 'run must return an action, such as new Scan()';
        const needsTarget = raw.command === 'move' || raw.command === 'attack';
        const badTarget = needsTarget && !(raw.target && Number.isFinite(raw.target.x) && Number.isFinite(raw.target.y));
        if (badTarget && typeof raw.message === 'string' && raw.message) return raw.message.slice(0, 300);   // a helper's own explanation (goTo)
        if (badTarget) return `${raw.command === 'move' ? 'Move' : 'Attack'} takes one position {x, y}`;
        if (['take', 'drop', 'equip', 'unequip', 'send', 'use', 'sell', 'buy'].includes(raw.command) && typeof raw.item !== 'string') return `${raw.command} takes an item name`;
        if (raw.command === 'use' && raw.target && !(Number.isFinite(raw.target.x) && Number.isFinite(raw.target.y))) return 'Use takes an item name and, for some devices, a position {x, y}';
        return '';
    }

    /**
     * Spends the time and energy of an action that happened. On a Station the
     * battery charges and armor repairs over the same time.
     */
    spend(command: string, duration: number, energy: number, kind: keyof Expedition['energyUse']) {
        this.robotReady = this.time + duration + 1;
        if (!this.account(energy, duration + 1, kind)) return false;
        this.failStreak = 0;
        this.bumpStreak = 0;
        this.lastAction = { command, status: 'done', reason: '', time: this.gameTime };
        return true;
    }

    /** Takes the energy for `ticks` of activity (times the depth's drain), or charges and repairs on a Station. */
    account(energy: number, ticks: number, kind: keyof Expedition['energyUse']): boolean {
        const charging = this.onStation;
        const faulty = this.items.filter(i => i.isEquipped && i.faulty).length;
        if (faulty) energy += Math.ceil(faulty * ticks / this.rules.faultyDrainTicks);
        energy = Math.round(energy * this.drain);
        if (!charging && energy >= this.energy) {
            this.energyUse[kind] += this.energy;
            this.energy = 0;
            this.end('stranded');
            return false;
        }
        this.energyUse[kind] += energy;
        this.energy -= energy;
        const maxEnergy = this.stats().maxEnergy;
        const padKey = `${this.pos.x},${this.pos.y}`, pad = this.level.padCharge.get(padKey);
        if (!charging && pad) {
            const gain = Math.min(pad, this.rules.padRate * ticks, Math.max(0, maxEnergy - this.energy));
            this.energy += gain;
            this.level.padCharge.set(padKey, pad - gain);
            if (pad - gain <= 0) this.addLog('The Charging Pad is drained');
        }
        if (charging && this.stationLeft > 0) {
            // A Station holds stationFills full batteries for each robot on each level: one
            // charge and repair, not a level's worth of round trips.
            const gain = Math.max(0, Math.min(this.rules.stationCharge * ticks, maxEnergy - this.energy, this.stationLeft));
            this.energy += gain;
            this.stationUsed += gain;
            // Repair builds up over short actions too: leftover ticks carry over.
            this.repairTicks += ticks;
            const points = Math.floor(this.repairTicks / this.rules.stationRepairInterval);
            this.repairTicks -= points * this.rules.stationRepairInterval;
            for (const item of this.items) {
                if (!item.isEquipped || item.stats.maxArmor <= 0) continue;
                const fix = Math.min(points, item.stats.maxArmor - item.stats.armor, Math.floor(this.stationLeft / this.rules.stationRepairCost));
                if (fix <= 0) continue;
                item.stats.armor += fix;
                this.stationUsed += fix * this.rules.stationRepairCost;
            }
            if (this.stationLeft <= 0) { this.addLog('The Station has no charge left for this robot on this level'); }
        }
        if (this.energy > maxEnergy) this.energy = Math.max(0, maxEnergy);
        return true;
    }

    fail(command: string, reason: string, log: boolean = true) {
        this.lastAction = { command, status: 'failed', reason, time: this.gameTime };
        if (log) this.addLog(`${command} failed: ${reason}`);
        this.failStreak++;
        this.lastFailure = reason;
        if (!this.onStation) {
            this.energy = Math.max(0, this.energy - this.rules.failedActionEnergy);
            this.energyUse.failed += this.rules.failedActionEnergy;
        }
        this.robotReady = this.time + 1;
        if (this.energy <= 0) this.end('stranded');
        else if (this.failStreak >= this.rules.failLimit) this.end('halted');
    }

    // --------------------------------------------------------------- actions

    doMove(action: Action) {
        const target = new Vector(Math.round(action.target!.x), Math.round(action.target!.y));
        if (target.isEqualTo(this.pos)) return this.fail('move', 'already there');
        const next = this.pos.getPathTo(target)[0];
        if (!this.level.isWalkable(next.x, next.y)) {
            const inside = next.x >= 0 && next.y >= 0 && next.x < this.level.size && next.y < this.level.size;
            // Bumping into a tile shows the robot what it is.
            if (inside && this.tileMap[next.x][next.y] < 0) {
                this.tileMap[next.x][next.y] = this.level.tiles[next.x][next.y];
                this.scanTime[next.x][next.y] = this.gameTime;
            }
            return this.fail('move', `blocked by ${inside ? TILES[this.level.tiles[next.x][next.y]].name : 'the edge of the map'}`);
        }
        const blocker = this.monsterAt(next.x, next.y);
        if (blocker) {
            this.see(blocker);
            // Not a program error, so it doesn't count toward stopping the program.
            const streak = this.failStreak;
            this.fail('move', `blocked by ${blocker.aName}`);
            this.failStreak = streak;
            this.bumps[blocker.kind.name] = (this.bumps[blocker.kind.name] || 0) + 1;
            this.bumpStreak++;
            // Walking into a monster turn after turn is a program stuck in a loop.
            if (this.bumpStreak >= this.rules.failLimit && !this.ended) this.end('stuck');
            return;
        }
        const diagonal = next.x !== this.pos.x && next.y !== this.pos.y;
        const wade = TILES[this.level.tiles[next.x][next.y]].stepCost;   // Water: twice as long
        const duration = Math.round((diagonal ? this.actionTime() * 1.41 : this.actionTime()) * wade);
        const from = this.pos, start = this.time;
        if (!this.spend('move', duration, duration, 'move')) return;
        this.pos = next;
        this.recentMoves.push({ from, to: next, start, end: this.robotReady });
        if (this.recentMoves.length > 4) this.recentMoves.shift();
        this.makeNoise(this.pos, (this.rules.noiseMove + this.actionTime() / 4) * this.noiseFactor(), this.noiseSource);
        this.seeOwnTile();
        this.addLog(`Moves to (${next.x}, ${next.y})`);
        this.stepOnto();
    }

    /** What happens on the tile the robot just reached: a trap goes off. */
    stepOnto() {
        const trap = this.level.trapAt(this.pos.x, this.pos.y);
        if (!trap) return;
        trap.sprung = true;
        this.knownTraps.add(this.trapKey(trap.x, trap.y));
        const r = this.rules;
        this.addFeed(`Set off a ${trap.kind} on Depth ${this.depth}`, 'trap');
        if (trap.kind === 'Alarm') {
            this.addLog(`Steps on an Alarm: it wails (heard ${r.alarmNoise} tiles away)`);
            this.makeNoise(this.pos, r.alarmNoise, this.noiseSource);
        } else if (trap.kind === 'Snare') {
            this.addLog(`Caught in a Snare for ${r.snareTicks} ticks`);
            this.robotReady += r.snareTicks;
        } else if (trap.kind === 'Shock Plate') {
            this.addLog(this.stats().insulated > 0 ? 'Steps on a Shock Plate: the Insulated Hull takes it' : 'Steps on a Shock Plate');
            if (this.stats().insulated <= 0) this.damageRobot([0, 0, r.shockDamage], 'a Shock Plate');
        } else if (trap.kind === 'Pit') {
            this.addLog('Steps onto a Pit and falls');
            this.damageRobot([r.pitDamage, 0, 0], 'a Pit');
            if (this.ended) return;
            this.addLog(`Lands on Depth ${this.depth + 1}, away from the Landing`);
            this.enterLevel(this.depth + 1, true);
            this.addFeed(`Fell through a Pit to Depth ${this.depth}`, 'trap');
        }
    }

    doScan() {
        const range = this.stats().scanRange;
        if (range <= 0) return this.fail('scan', 'no Scanner equipped');
        const duration = this.actionTime();
        if (!this.spend('scan', duration, duration + this.rules.scanEnergy, 'scan')) return;
        const visible = new PreciseShadowcasting().compute(this.pos.x, this.pos.y, range, this.level.mask);
        for (let x = 0; x < this.level.size; x++) for (let y = 0; y < this.level.size; y++) {
            if (visible[x][y] > 0) {
                this.tileMap[x][y] = this.level.tiles[x][y];
                this.itemMap[x][y] = this.lookAt(x, y);
                this.scanTime[x][y] = this.gameTime;
            }
        }
        this.lastScanPos = new Vector(this.pos.x, this.pos.y);
        this.lastScanTime = this.gameTime;
        this.noticeFinds();
        const stats = this.stats();
        if (stats.trapSense > 0) {
            let found = 0;
            for (const t of this.level.traps) {
                const k = this.trapKey(t.x, t.y);
                if (visible[t.x][t.y] > 0 && !this.knownTraps.has(k)) { this.knownTraps.add(k); found++; }
            }
            if (found) this.addLog(`The Sensor finds ${found} trap${found > 1 ? 's' : ''}`);
        }
        if (stats.analyze > 0) {
            for (const item of this.items) if (item.hidden) { identify(item); this.addLog(`The Analyzer identifies an Unknown Device it carries: ${this.describe(item)}`); }
            for (let x = 0; x < this.level.size; x++) for (let y = 0; y < this.level.size; y++) {
                if (visible[x][y] <= 0) continue;
                let changed = false;
                for (const item of this.level.items[x][y]) if (identify(item)) changed = true;
                if (changed) this.itemMap[x][y] = this.lookAt(x, y);
            }
        }
        for (const m of this.monsters) {
            if (!m.alive || visible[m.pos.x][m.pos.y] <= 0) continue;
            // A cloaked monster shows only close up, or to a Sensor.
            if (m.kind.cloaked && stats.trapSense <= 0 && this.pos.getDistanceTo(m.pos) > 2.5) continue;
            // A Mimic looks like treasure, unless an Analyzer sees through it.
            if (m.disguised && stats.analyze <= 0) { this.itemMap[m.pos.x][m.pos.y] = [structuredClone(m.fake!)]; continue; }
            this.see(m);
        }
        // Monsters it knew of in the scanned area that weren't there any more.
        for (const [id, info] of this.knownMonsters) {
            if (info.isAlive && visible[info.pos.x][info.pos.y] > 0 && !this.monsters[id].pos.isEqualTo(new Vector(info.pos.x, info.pos.y))) info.pos = null;
        }
        for (const [id, info] of this.knownMonsters) if (!info.pos) this.knownMonsters.delete(id);
        for (const r of this.others()) if (visible[r.pos.x][r.pos.y] > 0) this.seeRobot(r);
        for (const [i, info] of this.knownRobots) if (visible[info.pos.x][info.pos.y] > 0 && !this.others().some(r => r.index === i && r.pos.x === info.pos.x && r.pos.y === info.pos.y)) this.knownRobots.delete(i);
        this.makeNoise(this.pos, this.rules.noiseScan, this.noiseSource);
        const seen = this.monsters.filter(m => m.alive && visible[m.pos.x][m.pos.y] > 0 && this.knownMonsters.has(m.id) && this.knownMonsters.get(m.id).lastSeen === this.gameTime).length;
        this.addLog(seen ? `Scans the area: ${seen} monster${seen > 1 ? 's' : ''} in sight` : 'Scans the area');
    }

    /** Picks the robot's copy of an item: by index, or the preferred kind of copy. */
    findCarried(name: string, index: number, prefer: 'equipped' | 'unequipped'): number {
        if (index >= 0) return this.items[index] && this.items[index].name === name ? index : -1;
        const matches = this.items.map((item, i) => ({ item, i })).filter(m => m.item.name === name);
        if (matches.length === 0) return -1;
        const preferred = matches.find(m => m.item.isEquipped === (prefer === 'equipped'));
        return (preferred || matches[0]).i;
    }

    missing(action: Action) {
        return action.index >= 0 ? `has no ${action.item} at index ${action.index}` : `has no ${action.item}`;
    }

    doTake(action: Action) {
        const ground = this.level.items[this.pos.x][this.pos.y];
        const here = this.groundItems(this.pos.x, this.pos.y);   // as the robot sees them
        let k = -1;
        if (action.index >= 0) k = here[action.index] && here[action.index].name === action.item ? action.index : -1;
        else here.forEach((item, i) => { if (item.name === action.item && (k < 0 || item.stats.worth > here[k].stats.worth)) k = i; });
        if (k < 0) {
            this.seeOwnTile();
            if (ground.some(item => item.name === action.item && this.cacheRefused(item))) return this.fail('take', `the supply cache holds one ${action.item} for each robot, and this robot has taken its own`);
            return this.fail('take', action.index >= 0 ? `no ${action.item} at index ${action.index}` : `no ${action.item} here`);
        }
        if (this.items.length >= this.stats().maxCarry) return this.fail('take', 'inventory full');
        if (!this.spend('take', this.actionTime(), this.actionTime(), 'items')) return;
        const item = here[k];
        ground.splice(ground.indexOf(item), 1);
        item.isEquipped = false;
        this.items.push(item);
        if (this.dungeon.shared && this.level.isCacheItem(item)) this.cacheTaken.set(`${this.depth}:${item.name}`, item);
        this.seeOwnTile();
        this.levels[this.levels.length - 1].taken += item.stats.worth;
        this.addLog(`Takes ${item.name} (${item.stats.worth})`);
        if (item.stats.worth >= 100) this.addFeed(`Found ${item.name} (${item.stats.worth}) on Depth ${this.depth}`, 'find');
        else if (this.level.isCacheItem(item)) this.addFeed(`Took the ${item.name} from the supply cache`, 'find');
    }

    /** Charge this level's Station still holds for this robot: stationFills full batteries, less what it has drawn. */
    get stationLeft(): number { return Math.max(0, this.rules.stationFills * this.stats().maxEnergy - this.stationUsed); }

    /** The items on a tile as this robot finds them: in a shared dungeon, without the other robots' copies of a cache item it has taken. */
    groundItems(x: number, y: number): Item[] { return this.level.items[x][y].filter(item => !this.cacheRefused(item)); }

    /** In a shared dungeon, a robot takes one copy of each supply-cache item: the others are for the other robots. */
    cacheRefused(item: Item): boolean {
        if (!this.dungeon.shared || !this.level.isCacheItem(item)) return false;
        const mine = this.cacheTaken.get(`${this.depth}:${item.name}`);
        return mine !== undefined && mine !== item;
    }

    doDrop(action: Action) {
        const i = this.findCarried(action.item, action.index, 'unequipped');
        if (i < 0) return this.fail('drop', this.missing(action));
        if (!this.spend('drop', this.actionTime(), this.actionTime(), 'items')) return;
        const [item] = this.items.splice(i, 1);
        item.isEquipped = false;
        this.level.items[this.pos.x][this.pos.y].push(item);
        this.seeOwnTile();
        this.addLog(`Drops ${item.name}`);
    }

    doEquip(action: Action) {
        const i = this.findCarried(action.item, action.index, 'unequipped');
        if (i < 0) return this.fail('equip', this.missing(action));
        if (this.items[i].isEquipped) return this.fail('equip', `${action.item} is already equipped`);
        if (!this.spend('equip', this.actionTime(), this.actionTime(), 'items')) return;
        const [item] = this.items.splice(i, 1);
        item.isEquipped = true;
        if (identify(item)) this.addLog(`The Unknown Device is ${this.describe(item)}`);
        // Over the limit, the item equipped longest ago comes off (equipped items
        // are at the front, newest first).
        const equipped = this.items.filter(it => it.isEquipped);
        if (equipped.length >= this.stats().maxEquip) {
            const removable = equipped;
            const oldest = removable[removable.length - 1];
            if (oldest) {
                oldest.isEquipped = false;
                this.items.splice(this.items.indexOf(oldest), 1);
                this.items.push(oldest);
                this.addLog(`Unequips ${oldest.name} to make room`);
            }
        }
        this.items.unshift(item);
        this.addLog(`Equips ${item.name}`);
        if (!this.everEquipped.has(item.name)) {
            this.everEquipped.add(item.name);
            this.addFeed(`Equipped ${item.name}`, 'find');
        }
    }

    doUnequip(action: Action) {
        const i = this.findCarried(action.item, action.index, 'equipped');
        if (i < 0) return this.fail('unequip', this.missing(action));
        if (!this.items[i].isEquipped) return this.fail('unequip', `${action.item} isn't equipped`);
        if (!this.spend('unequip', this.actionTime(), this.actionTime(), 'items')) return;
        const [item] = this.items.splice(i, 1);
        item.isEquipped = false;
        this.items.push(item);
        this.addLog(`Unequips ${item.name}`);
    }

    doSend(action: Action) {
        if (!this.onStation) return this.fail('send', 'not on a Station');
        const i = this.findCarried(action.item, action.index, 'unequipped');
        if (i < 0) return this.fail('send', this.missing(action));
        if (!this.spend('send', this.actionTime(), this.actionTime(), 'items')) return;
        const [item] = this.items.splice(i, 1);
        item.isEquipped = false;
        this.vault.push(item);
        this.addLog(`Sends ${item.name} up to the vault (+${item.stats.worth})`);
        this.addFeed(`Banked ${item.name} (+${item.stats.worth})`, 'bank');
    }

    /** Sells a carried item (unequipped ones first) to the Shop it stands on, for credits. */
    doSell(action: Action) {
        if (!this.onShop) return this.fail('sell', 'not on a Shop');
        const i = this.findCarried(action.item, action.index, 'unequipped');
        if (i < 0) return this.fail('sell', this.missing(action));
        if (!this.spend('sell', this.actionTime(), this.actionTime(), 'items')) return;
        const [item] = this.items.splice(i, 1);
        const price = this.sellPrice(item);
        this.credits += price;
        this.trade.sold++; this.trade.earned += price;
        this.addLog(`Sells ${item.name} for ${price} credits (${this.credits})`);
        this.addFeed(`Sold ${item.name} for ${price}`, 'shop');
    }

    /** Buys an item from the Shop it stands on, with credits. */
    doBuy(action: Action) {
        if (!this.onShop) return this.fail('buy', 'not on a Shop');
        const offer = this.level.stock.find(o => o.name === action.item);
        if (!offer) return this.fail('buy', `this Shop doesn't sell ${action.item}`);
        if (offer.count <= 0) return this.fail('buy', `sold out of ${action.item}`);
        if (offer.price > this.credits) return this.fail('buy', `${action.item} costs ${offer.price} and it has ${this.credits} credits`);
        if (this.items.length >= this.stats().maxCarry) return this.fail('buy', 'inventory full');
        if (!this.spend('buy', this.actionTime(), this.actionTime(), 'items')) return;
        offer.count--;
        this.credits -= offer.price;
        this.trade.bought++; this.trade.spent += offer.price;
        const item = makeItem(offer.name, this.depth);
        this.items.push(item);
        this.itemsSeen.add(item.name);
        this.addLog(`Buys ${item.name} for ${offer.price} credits (${this.credits} left)`);
        this.addFeed(`Bought ${item.name} for ${offer.price}`, 'shop');
    }

    doDescend() {
        if (!this.pos.isEqualTo(this.level.shaft)) return this.fail('descend', 'not on a Drop Shaft');
        const duration = this.rules.descendFactor * this.actionTime();
        if (!this.spend('descend', duration, duration, 'descend')) return;
        this.makeNoise(this.pos, this.rules.noiseDescend, this.noiseSource);
        this.addLog(`Descends to Depth ${this.depth + 1}`);
        this.enterLevel(this.depth + 1);
    }

    doWait(action: Action) {
        const ticks = Math.round(Number(action.ticks));
        if (!(ticks >= 1 && ticks <= this.rules.maxWait)) return this.fail('wait', `Wait takes a number of ticks from 1 to ${this.rules.maxWait}`);
        // (A team's robots may wait here for each other.)
        if (!this.dungeon.team && this.onStation && this.stationLeft <= 0 && this.energy < this.stats().maxEnergy)
            return this.fail('wait', 'this Station has no charge left for this robot on this level (myData.stationCharge is 0): move on');
        // The energy is settled when it wakes: at the end, or early if it's
        // hit or hears a noise close by.
        this.waiting = { start: this.time, ticks, wokenBy: '' };
        this.robotReady = this.time + ticks;
        this.failStreak = 0;
        this.lastAction = { command: 'wait', status: 'done', reason: '', time: this.gameTime };
    }

    settleWait() {
        const w = this.waiting!;
        this.waiting = null;
        const ticks = Math.max(1, this.time - w.start);
        this.lastWait = { start: w.start, end: this.time };
        const before = this.energy;
        if (!this.account(Math.ceil(ticks / this.rules.waitTicksPerEnergy), ticks, 'wait')) return;
        const woken = w.wokenBy ? ` (woken by ${w.wokenBy})` : '';
        if (this.energy > before) this.addLog(`Charges for ${ticks} ticks (${this.energy})${woken}`);
        else this.addLog(`Waits for ${ticks} ticks${woken}`);
        if (w.wokenBy) this.lastAction = { command: 'wait', status: 'interrupted', reason: w.wokenBy, time: this.gameTime };
    }

    doSay(action: Action) {
        const text = typeof action.message === 'string' ? action.message.slice(0, 200) : '';
        if (!text) return this.fail('say', 'nothing to say');
        this.lastAction = { command: 'say', status: 'done', reason: '', time: this.gameTime };
        this.failStreak = 0;
        this.addLog(`Says: ${text}`);
        if (this.dungeon.team) this.dungeon.radio(this, text);   // teammates hear it, wherever they are
        this.robotReady = this.time + 1;
    }

    /** A call to the team. Like Say, it takes a tick and no energy. */
    doCall(action: Action) {
        const { kind, priority } = action as Call, to = action.target;
        if (!CALL_KINDS.includes(kind)) return this.fail('call', `there is no "${kind}" call`);
        if (!to || !Number.isFinite(to.x) || !Number.isFinite(to.y)) return this.fail('call', `${kind} takes a position {x, y}`);
        if (!this.dungeon.team) return this.fail('call', 'it has no team to call');
        const pos = { x: Math.round(to.x), y: Math.round(to.y) };
        if (pos.x < 0 || pos.y < 0 || pos.x >= this.level.size || pos.y >= this.level.size) return this.fail('call', `(${pos.x}, ${pos.y}) is off the map`);
        const p = Math.max(1, Math.min(3, Math.round(Number(priority)) || 2));
        this.dungeon.call(this, kind, pos, p);
        this.lastAction = { command: 'call', status: 'done', reason: '', time: this.gameTime };
        this.failStreak = 0;
        const text = `Calls the team: ${kind} at (${pos.x}, ${pos.y}), priority ${p}`;
        this.addLog(text);
        if (kind !== 'scout') this.addFeed(text, 'call');
        this.robotReady = this.time + 1;
    }

    /** The teammate a Repair Kit or Battery Cell used on this tile is for: of several there, the one worst off. */
    teammateAt(target: Vector | null, kind: string): Expedition | null {
        if (!this.dungeon.team || !target) return null;
        const left = (r: Expedition) => {
            const stats = r.stats();
            return kind === 'charge' ? r.energy / stats.maxEnergy : stats.maxArmor > 0 ? stats.armor / stats.maxArmor : 1;
        };
        const there = this.others().filter(r => !r.ended && r.pos.isEqualTo(target));
        return there.sort((a, b) => left(a) - left(b))[0] || null;
    }

    // -------------------------------------------------------------- devices

    /**
     * Uses a device. Consumables are used up; the Grapple can be used again.
     * Using an Unknown Device identifies it first: a passive device is then
     * only identified (equip it to use it), and a faulty consumable fizzles.
     */
    doUse(action: Action) {
        const i = this.findCarried(action.item, action.index, 'unequipped');
        if (i < 0) return this.fail('use', this.missing(action));
        const item = this.items[i];
        const r = this.rules;
        const target = action.target ? new Vector(Math.round(action.target.x), Math.round(action.target.y)) : null;
        const inside = (p: Vector) => p.x >= 0 && p.y >= 0 && p.x < this.level.size && p.y < this.level.size;
        const duration = this.actionTime();
        if (item.hidden) {
            if (!this.spend('use', duration, duration, 'items')) return;
            identify(item);
            this.addLog(`Tries the Unknown Device: it's ${this.describe(item)}`);
            if (item.use === '') return;   // passive: identified, and that's all
            if (item.faulty) { this.consume(item); this.addLog(`The ${item.name} fizzles: it was faulty`); return; }
            return this.useEffect(item, target, true);
        }
        if (item.use === '') return this.fail('use', `${item.name} isn't used: equip it`);
        // Checks that can fail before any time is spent.
        switch (item.name) {
            case 'Battery Cell': case 'Repair Kit': {
                const cell = item.name === 'Battery Cell', mate = this.teammateAt(target, cell ? 'charge' : 'heal');
                if (this.dungeon.team && target && !mate && !target.isEqualTo(this.pos)) return this.fail('use', 'no teammate there');
                if (mate && this.pos.getDistanceTo(mate.pos) > 1.5) return this.fail('use', 'stand next to the teammate');
                if (mate && cell && mate.energy >= mate.stats().maxEnergy) return this.fail('use', `${mate.name}'s battery is full`);
                if (!cell && !(mate || this).items.some(it => it.isEquipped && it.stats.maxArmor > it.stats.armor)) return this.fail('use', 'no equipped armor needs repair');
                break;
            }
            case 'Keycard': {
                const door = target || this.adjacentLockedDoor();
                if (!door || !inside(door) || this.level.tiles[door.x][door.y] !== LOCKED) return this.fail('use', 'no Locked Door there');
                if (this.pos.getDistanceTo(door) > 1.5) return this.fail('use', 'stand next to the Locked Door');
                break;
            }
            case 'Decoy':
                if (!target || !inside(target)) return this.fail('use', 'Decoy takes a position to throw it to');
                if (this.pos.getDistanceTo(target) > r.decoyRange + 0.5) return this.fail('use', `a Decoy reaches ${r.decoyRange} tiles`);
                break;
            case 'Mine':
                if (this.level.mines.some(m => m.isEqualTo(this.pos))) return this.fail('use', 'there is a Mine here already');
                break;
            case 'Grapple':
                if (!target || !inside(target)) return this.fail('use', 'Grapple takes a position to jump to');
                if (this.pos.getDistanceTo(target) > r.grappleRange + 0.5) return this.fail('use', `the Grapple reaches ${r.grappleRange} tiles`);
                if (target.isEqualTo(this.pos)) return this.fail('use', 'already there');
                if (!this.level.isWalkable(target.x, target.y) || this.monsterAt(target.x, target.y)) return this.fail('use', "can't land there");
                if (!clearLine(this.level.tiles, TILES, this.pos, target)) return this.fail('use', 'no clear line to jump along');
                break;
        }
        const time = item.name === 'Cargo Beacon' ? r.beaconTicks : duration;
        const energy = duration + (item.name === 'Grapple' ? r.grappleEnergy : 0);
        if (!this.spend('use', time, energy, 'items')) return;
        this.useEffect(item, target, false);
    }

    adjacentLockedDoor(): Vector | null {
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
            const x = this.pos.x + dx, y = this.pos.y + dy;
            if (x >= 0 && y >= 0 && x < this.level.size && y < this.level.size && this.level.tiles[x][y] === LOCKED) return new Vector(x, y);
        }
        return null;
    }

    /** Notes help given to a teammate: that call is answered. */
    helped(mate: Expedition, what: string) {
        const kind = what.startsWith('charged') ? 'charge' : 'heal';
        this.dungeon.calls = this.dungeon.calls.filter(c => c.robotID !== mate.index || c.kind !== kind);
        this.addFeed(`${what[0].toUpperCase() + what.slice(1)} on Depth ${this.depth}`, 'call');
        mate.addLog(`${this.name} ${what.replace(mate.name, 'it')}`);
    }

    consume(item: Item) {
        const k = this.items.indexOf(item);
        if (k >= 0) this.items.splice(k, 1);
        this.used[item.name] = (this.used[item.name] || 0) + 1;
    }

    /** A device's effect (its time and energy are already spent). `tried`: it was an Unknown Device, so its target may not suit it. */
    useEffect(item: Item, target: Vector | null, tried: boolean) {
        const r = this.rules;
        const fizzle = (why: string) => { this.consume(item); this.addLog(`The ${item.name} is wasted: ${why}`); };
        switch (item.name) {
            case 'Battery Cell': {
                const mate = this.teammateAt(target, 'charge'), who = mate && this.pos.getDistanceTo(mate.pos) <= 1.5 ? mate : this;
                const before = who.energy;
                who.energy = Math.min(who.stats().maxEnergy, who.energy + r.batteryCharge);
                this.consume(item);
                this.addLog(`Uses a Battery Cell${who === this ? '' : ` on ${who.name}`}: energy ${before} → ${who.energy}`);
                if (who !== this) this.helped(who, `charged ${who.name}`);
                return;
            }
            case 'Repair Kit': {
                const mate = this.teammateAt(target, 'heal'), who = mate && this.pos.getDistanceTo(mate.pos) <= 1.5 ? mate : this;
                const worn = who.items.filter(it => it.isEquipped && it.stats.maxArmor > it.stats.armor)
                    .sort((a, b) => (b.stats.maxArmor - b.stats.armor) - (a.stats.maxArmor - a.stats.armor))[0];
                if (!worn) return fizzle('nothing needed repair');
                worn.stats.armor = Math.min(worn.stats.maxArmor, worn.stats.armor + r.repairKitArmor);
                this.consume(item);
                this.addLog(`Uses a Repair Kit on ${who === this ? 'its' : `${who.name}'s`} ${worn.name} (armor ${who.stats().armor})`);
                if (who !== this) this.helped(who, `repaired ${who.name}`);
                return;
            }
            case 'Keycard': {
                const door = (target && this.level.tiles[target.x]?.[target.y] === LOCKED && this.pos.getDistanceTo(target) <= 1.5) ? target : this.adjacentLockedDoor();
                if (!door) return fizzle('no Locked Door next to it');
                this.level.tiles[door.x][door.y] = DOOR;
                this.level.mask[door.x][door.y] = true;
                this.tileMap[door.x][door.y] = DOOR;
                this.scanTime[door.x][door.y] = this.gameTime;
                this.consume(item);
                this.addLog(`Opens the Locked Door at (${door.x}, ${door.y}) with a Keycard`);
                this.addFeed(`Opened a vault on Depth ${this.depth}`, 'device');
                return;
            }
            case 'Mine':
                if (this.level.mines.some(m => m.isEqualTo(this.pos))) return fizzle('there was a Mine here already');
                this.level.mines.push(new Vector(this.pos.x, this.pos.y));
                this.consume(item);
                this.addLog(`Lays a Mine at (${this.pos.x}, ${this.pos.y})`);
                return;
            case 'Decoy': {
                const at = target && this.pos.getDistanceTo(target) <= r.decoyRange + 0.5 ? target : this.pos;
                this.consume(item);
                this.makeNoise(at, r.decoyNoise, this.noiseSource);
                this.addLog(`Throws a Decoy to (${at.x}, ${at.y}): it makes a racket`);
                return;
            }
            case 'Sonar': {
                const alive = this.monsters.filter(m => m.alive);
                for (const m of alive) this.see(m);
                this.consume(item);
                this.addLog(`Pings Sonar: ${alive.length} monster${alive.length === 1 ? '' : 's'} on this level`);
                return;
            }
            case 'EMP Charge': {
                const hit = this.monsters.filter(m => m.alive && this.pos.getDistanceTo(m.pos) <= r.empRange + 0.5);
                this.consume(item);
                this.makeNoise(this.pos, r.noiseAttack, this.noiseSource);
                this.shots.push({ from: new Vector(this.pos.x, this.pos.y), to: new Vector(this.pos.x, this.pos.y), time: this.time, hit: hit.length > 0, byRobot: true, robot: this.index });
                this.addLog(`Sets off an EMP Charge: ${hit.length} monster${hit.length === 1 ? '' : 's'} caught`);
                for (const m of hit) {
                    this.see(m);
                    this.hitMonster(m, [0, 0, r.empDamage], this.pos, 'The EMP hits');
                    if (m.alive) m.ready = Math.max(m.ready, this.time + r.empStun);
                }
                return;
            }
            case 'Cargo Beacon': {
                const loot = this.items.filter(it => !it.isEquipped && it !== item);
                this.consume(item);
                let worth = 0;
                for (const it of loot) { this.items.splice(this.items.indexOf(it), 1); this.vault.push(it); worth += it.stats.worth; }
                this.addLog(`The Cargo Beacon sends ${loot.length} item${loot.length === 1 ? '' : 's'} up to the vault (+${worth})`);
                if (loot.length) this.addFeed(`Beaconed ${loot.length} item${loot.length === 1 ? '' : 's'} to the vault (+${worth})`, 'bank');
                return;
            }
            case 'Grapple': {
                if (!target || tried && (this.pos.getDistanceTo(target) > r.grappleRange + 0.5 || !this.level.isWalkable(target.x, target.y) || this.monsterAt(target.x, target.y) || !clearLine(this.level.tiles, TILES, this.pos, target))) {
                    this.addLog('The Grapple finds nothing to hold on to');
                    return;
                }
                const from = this.pos;
                this.pos = target;
                this.recentMoves.push({ from, to: target, start: this.time, end: this.robotReady });
                if (this.recentMoves.length > 4) this.recentMoves.shift();
                this.used[item.name] = (this.used[item.name] || 0) + 1;
                this.makeNoise(this.pos, this.rules.noiseMove * this.noiseFactor(), this.noiseSource);
                this.seeOwnTile();
                this.addLog(`Grapples to (${target.x}, ${target.y})`);
                this.stepOnto();
                return;
            }
        }
        this.addLog(`Uses the ${item.name}: nothing happens`);
    }

    // ------------------------------------------------------------- fighting

    /**
     * Fires every equipped weapon that reaches the target. The shot hits the
     * first monster on its line (a Railgun goes on through it to a second).
     */
    doAttack(action: Action) {
        const target = new Vector(Math.round(action.target!.x), Math.round(action.target!.y));
        if (target.isEqualTo(this.pos)) return this.fail('attack', "can't attack your own tile");
        const weapons = this.items.filter(i => i.isEquipped && i.stats.attack.some(a => a > 0));
        if (weapons.length === 0) return this.fail('attack', 'no weapon equipped');
        const distance = this.pos.getDistanceTo(target);
        const firing = weapons.filter(w => w.stats.range + 0.5 >= distance);
        if (firing.length === 0) return this.fail('attack', `out of range (${weapons.map(w => `${w.name} reaches ${w.stats.range}`).join(', ')})`);
        const duration = this.actionTime();
        if (!this.spend('attack', duration, duration + firing.reduce((s, w) => s + w.stats.shotEnergy, 0), 'fight')) return;
        this.makeNoise(this.pos, this.rules.noiseAttack * this.noiseFactor(), this.noiseSource);
        const attack = [0, 0, 0];
        for (const w of firing) for (let e = 0; e < 3; e++) attack[e] += w.stats.attack[e];
        const pierce = firing.find(w => w.name === 'Railgun');
        const shot = this.traceShot(this.pos, target, this.noiseSource, pierce ? 2 : 1);
        this.shots.push({ from: new Vector(this.pos.x, this.pos.y), to: shot.end, time: this.time, hit: shot.hits.length > 0, byRobot: true, robot: this.index });
        if (shot.hits.length === 0) {
            this.lastAction = { command: 'attack', status: 'missed', reason: shot.blockedBy ? `blocked by ${shot.blockedBy}` : 'missed', time: this.gameTime };
            this.addLog(`Fires at (${target.x}, ${target.y}) and misses${shot.blockedBy ? ` (blocked by ${shot.blockedBy})` : ''}`);
            return;
        }
        shot.hits.forEach((m, k) => {
            const hitWith = k === 0 ? attack : pierce!.stats.attack;
            this.see(m);
            this.hitMonster(m, hitWith);
        });
    }

    /**
     * Follows a shot from `from` to `to` until it has hit `count` creatures, or a wall.
     * `shooter` is a monster's id, or a robot's noise source (-1 - i). Monsters'
     * shots hit robots; robots' shots pass over other robots.
     */
    traceShot(from: Vector, to: Vector, shooter: number, count: number): { hits: Monster[], robotHit: Expedition | null, end: Vector, blockedBy: string } {
        const robots = shooter >= 0 ? this.floorRobots() : [];
        const trace = (line: Vector[]) => {
            const hits: Monster[] = [];
            let robotHit: Expedition | null = null, end = from, blockedBy = '';
            for (const p of line) {
                if (p.x < 0 || p.y < 0 || p.x >= this.level.size || p.y >= this.level.size) break;
                end = p;
                const m = this.monsterAt(p.x, p.y);
                const robot = robots.find(r => p.isEqualTo(r.pos));
                if (m && m.id !== shooter) { hits.push(m); if (hits.length >= count) break; }
                else if (robot && hits.length === 0) { robotHit = robot; break; }
                if (!TILES[this.level.tiles[p.x][p.y]].transparent) { blockedBy = TILES[this.level.tiles[p.x][p.y]].name; break; }
            }
            return { hits, robotHit, end, blockedBy };
        };
        let shot = trace(from.getPathTo(to));
        if (shot.blockedBy) {
            const back = trace([...to.getPathTo(from).reverse().slice(1), to]);
            if (!back.blockedBy) shot = back;
        }
        return shot;
    }

    /** The damage an attack does after the defender's shields (Advolition's rule). */
    damageAfterShields(attack: number[], shield: number[]): number[] {
        return attack.map((a, e) => Math.max(0, a - Math.min(shield[e], Math.ceil(a * this.rules.maxShieldBlock))));
    }

    hitMonster(m: Monster, attack: number[], from: Vector = this.pos, what: string = '') {
        const damage = this.damageAfterShields(attack, m.stats.shield).map((d, e) => m.kind.immune.includes(e) ? 0 : d);
        const total = damage.reduce((s, d) => s + d, 0);
        m.lastHit = { time: this.gameTime, from: { x: from.x, y: from.y }, damage: total };
        if (damage[2] > 0 && !m.slowed && m.stats.shield[2] === 0) { m.ready += damage[2] * this.rules.emSlowPerDamage; m.slowed = true; }
        const absorbed = Math.min(total, m.stats.armor);
        m.stats.armor -= absorbed;
        if (total > absorbed) {
            this.killMonster(m);
            return;
        }
        const info = this.knownMonsters.get(m.id);
        if (info) info.stats.armor = m.stats.armor;
        this.addLog(`${what || 'Hits'} ${m.called} for ${total}${m.kind.immune.length && attack.some((a, e) => a > 0 && m.kind.immune.includes(e)) ? ` (immune to ${m.kind.immune.map(e => ELEMENTS[e]).join(' and ')})` : ''} (its armor ${m.stats.armor} left)`);
    }

    killMonster(m: Monster) {
        m.alive = false;
        const drops = m.items.splice(0);
        for (const loot of m.kind.loot) {
            if (loot === 'item') drops.push(randomItem(this.depth, m.random));
            else if (loot === 'device') drops.push(randomDevice(this.depth + 3, m.random));
            else if (ITEM_NAMES.includes(loot)) drops.push(makeItem(loot, this.depth));
        }
        this.level.items[m.pos.x][m.pos.y].push(...drops);
        const info = this.knownMonsters.get(m.id);
        if (info) { info.isAlive = false; info.stats.armor = 0; }
        this.kills.push({ kind: m.kind.name, depth: this.depth });
        this.levels[this.levels.length - 1].kills++;
        const dropped = drops.length ? `: it drops ${drops.map(d => d.name).join(', ')}` : '';
        this.addLog(`Destroys ${m.called}${dropped}`);
        if (m.kind.warden) this.wardensBeaten.push(m.kind.name);
        this.addFeed(`Destroyed ${m.aName} on Depth ${this.depth}`, 'fight');
    }

    /** A monster's attack on the robot. Armor absorbs damage; damage that gets through destroys the robot. */
    hitRobot(m: Monster) {
        const stats = this.stats();
        const damage = this.damageAfterShields(m.stats.attack, stats.shield);
        const total = damage.reduce((s, d) => s + d, 0);
        // A shot gives its shooter away: the robot learns what hit it, and from where.
        this.see(m);
        this.lastHit = {
            time: this.gameTime, attackerID: m.id, kind: m.kind.name,
            from: { x: m.pos.x, y: m.pos.y },
            direction: compassDirection(this.pos, m.pos), damage: total,
        };
        if (this.waiting && !this.waiting.wokenBy) { this.waiting.wokenBy = `a hit from ${m.aName}`; this.robotReady = Math.min(this.robotReady, this.time + 1); }
        this.absorb(damage, m.aName, m.kind.name);
        if (m.kind.drain > 0 && !this.ended && !this.onStation) {
            const drained = Math.min(this.energy, m.kind.drain);
            this.energy -= drained;
            this.energyUse.fight += drained;
            this.addLog(`${m.called[0].toUpperCase() + m.called.slice(1)} drains ${drained} energy`);
            if (this.energy <= 0) this.end('stranded');
        }
    }

    /** The robot learns where another robot is now. */
    seeRobot(r: Expedition) {
        const stats = r.stats();
        this.knownRobots.set(r.index, {
            robotID: r.index, name: r.name, isAlive: !r.ended,
            pos: { x: r.pos.x, y: r.pos.y },
            stats: { bulk: stats.bulk, armor: stats.armor, maxArmor: stats.maxArmor, attack: stats.attack.slice(), shield: stats.shield.slice(), range: stats.range, scanRange: stats.scanRange },
            loot: r.items.filter(i => !i.isEquipped).length,
            lastSeen: this.gameTime,
        });
    }

    /** Damage from a trap: shields count, as for a hit. */
    damageRobot(attack: number[], what: string) {
        this.absorb(this.damageAfterShields(attack, this.stats().shield), what, what.replace(/^an? /, ''));
    }

    /** Armor absorbs damage; damage that gets through destroys the robot. EM slows it. Reactive Armor halves the first hit every so often. */
    absorb(damage: number[], what: string, killer: string) {
        const stats = this.stats();
        // Standing in Water, EM damage is doubled (not with an Insulated Hull).
        if (damage[2] > 0 && this.level.tiles[this.pos.x][this.pos.y] === WATER && stats.insulated <= 0) damage = [damage[0], damage[1], damage[2] * this.rules.waterEMFactor];
        if (damage[2] > 0 && !this.slowedThisAction && stats.shield[2] === 0) { this.robotReady += damage[2] * this.rules.emSlowPerDamage; this.slowedThisAction = true; }
        let total = damage.reduce((s, d) => s + d, 0);
        if (total > 1 && this.items.some(i => i.isEquipped && i.name === 'Reactive Armor') && this.time - this.lastReactive >= this.rules.reactiveEvery) {
            total = Math.ceil(total / 2);
            this.lastReactive = this.time;
        }
        let remaining = total;
        for (const item of this.items) {
            if (!item.isEquipped || remaining <= 0) continue;
            const absorbed = Math.min(remaining, item.stats.armor);
            item.stats.armor -= absorbed;
            remaining -= absorbed;
        }
        if (total > 0) this.addLog(`Hit by ${what} for ${total} (its own armor ${this.stats().armor} left)`);
        if (remaining > 0) { this.killer = killer; this.killerA = what; this.end('destroyed'); }
    }

    // ------------------------------------------------------------- monsters

    /** A robot still playing on this tile of this level, if any. */
    robotAt(p: Vector): Expedition | null { return this.floorRobots().find(r => r.pos.isEqualTo(p)) || null; }

    monsterAt(x: number, y: number): Monster | null {
        for (const m of this.monsters) if (m.alive && m.pos.x === x && m.pos.y === y) return m;
        return null;
    }

    /** The robot learns where a monster is now, and what it is. */
    see(m: Monster) {
        if (m.disguised) {
            m.disguised = false;
            this.itemMap[m.pos.x][m.pos.y] = this.lookAt(m.pos.x, m.pos.y);
            this.addLog(`The ${m.fake ? m.fake.name : 'treasure'} at (${m.pos.x}, ${m.pos.y}) is a ${m.kind.name}!`);
            this.addFeed(`Found out a ${m.kind.name} on Depth ${this.depth}`, 'fight');
        }
        this.metKinds.add(m.kind.name);
        this.knownMonsters.set(m.id, {
            id: m.id, kind: m.kind.name, name: m.kind.name, isAlive: m.alive, stationary: m.kind.stationary, warden: m.kind.warden,
            immune: m.kind.immune.slice(), drain: m.kind.drain, cloaked: m.kind.cloaked,
            pos: { x: m.pos.x, y: m.pos.y },
            stats: { bulk: m.stats.bulk, armor: m.stats.armor, maxArmor: m.maxArmor, attack: m.stats.attack.slice(), shield: m.stats.shield.slice(), range: m.stats.range, scanRange: m.stats.scanRange },
            lastSeen: this.gameTime,
        });
    }

    /** Monsters right next to the robot are noticed without a scan. */
    feelNearby() {
        for (const m of this.monsters) if (m.alive && this.pos.getDistanceTo(m.pos) <= this.rules.feelDistance) this.see(m);
        for (const r of this.others()) if (this.pos.getDistanceTo(r.pos) <= this.rules.feelDistance) this.seeRobot(r);
    }

    monsterMap(): number[][] {
        const map = Array.from({ length: this.level.size }, () => new Array(this.level.size).fill(-1));
        for (const info of this.knownMonsters.values()) if (info.isAlive && info.pos) map[info.pos.x][info.pos.y] = info.id;
        return map;
    }

    makeNoise(at: Vector, loudness: number, source: number) {
        this.noises.push({ x: at.x, y: at.y, time: this.time, loudness, source });
        if (this.noises.length > 400) this.noises.splice(0, 100);
        for (const r of this.floorRobots()) {
            if (source >= 0 && r.waiting && !r.waiting.wokenBy && r.pos.getDistanceTo(at) <= Math.min(loudness, r.rules.wakeNoiseDistance)) {
                r.waiting.wokenBy = 'a noise close by';
                r.robotReady = Math.min(r.robotReady, Math.max(r.time, this.time) + 1);   // not before the noise: r.time can lag behind it
            }
        }
    }

    /** A noise as a listener hears it: where, to the nearest 3 × 3 block. */
    noiseReport(n: Noise) {
        const block = (v: number) => Math.min(this.level.size - 1, Math.floor(v / 3) * 3 + 1);
        return { pos: { x: block(n.x), y: block(n.y) }, time: this.rules.duration - n.time, loudness: Math.round(n.loudness * 10) / 10 };
    }

    /** Monster noises the robot heard recently, newest first. */
    heardNoises() {
        const out = [];
        for (let i = this.noises.length - 1; i >= 0; i--) {
            const n = this.noises[i];
            if (this.time - n.time > this.rules.noiseMemory) break;
            if (n.source >= 0 && this.pos.getDistanceTo(new Vector(n.x, n.y)) <= n.loudness) out.push(this.noiseReport(n));
        }
        return out;
    }

    /** Runs every monster turn that comes before the robot's next turn. */
    runMonsters() {
        for (;;) {
            let next: Monster | null = null;
            for (const m of this.monsters) if (m.alive && m.ready < this.robotReady && (!next || m.ready < next.ready)) next = m;
            if (!next || this.ended) return;
            this.time = next.ready;
            this.monsterTurn(next);
        }
    }

    /** What a monster knows: its own senses only. */
    monsterView(m: Monster) {
        const sees = (p: Vector) => m.pos.getDistanceTo(p) <= m.stats.scanRange + 0.5 && clearLine(this.level.tiles, TILES, m.pos, p);
        // The robots it can see, nearest first; `robot` is the nearest.
        const seenRobots = this.floorRobots().filter(r => sees(r.pos)).sort((a, b) => m.pos.getDistanceTo(a.pos) - m.pos.getDistanceTo(b.pos));
        const describe = (r: Expedition) => {
            const st = r.stats();
            return {
                id: r.index, pos: { x: r.pos.x, y: r.pos.y },
                stats: { bulk: st.bulk, armor: st.armor, attack: st.attack, shield: st.shield, range: st.range },
                loot: r.items.filter(i => !i.isEquipped).length,
            };
        };
        const noises = [];
        for (let i = this.noises.length - 1; i >= 0; i--) {
            const n = this.noises[i];
            if (this.time - n.time > this.rules.noiseMemory) break;
            if (n.source < 0 && m.pos.getDistanceTo(new Vector(n.x, n.y)) <= n.loudness * m.hearing / 5) noises.push(this.noiseReport(n));
        }
        const itemsInSight = [];
        const r = m.stats.scanRange;
        for (let x = Math.max(0, m.pos.x - r); x <= Math.min(this.level.size - 1, m.pos.x + r); x++) {
            for (let y = Math.max(0, m.pos.y - r); y <= Math.min(this.level.size - 1, m.pos.y + r); y++) {
                const here = this.level.items[x][y];
                if (here.length && sees(new Vector(x, y))) for (const item of here) itemsInSight.push({ pos: { x, y }, name: item.name, worth: item.stats.worth, bulk: item.stats.bulk });
            }
        }
        return {
            time: this.gameTime, depth: this.depth, id: m.id, kind: m.kind.name,
            pos: { x: m.pos.x, y: m.pos.y }, home: { x: m.home.x, y: m.home.y },
            stats: { bulk: m.stats.bulk, armor: m.stats.armor, maxArmor: m.maxArmor, attack: m.stats.attack.slice(), shield: m.stats.shield.slice(), range: m.stats.range, sight: m.stats.scanRange, hearing: m.hearing },
            items: m.items.map(i => ({ name: i.name, worth: i.stats.worth })),
            robot: seenRobots.length ? describe(seenRobots[0]) : null,
            robots: seenRobots.map(describe),
            lastHit: m.lastHit,
            noises,
            friends: this.monsters.filter(o => o.alive && o !== m && o.kind === m.kind && sees(o.pos)).map(o => ({ id: o.id, pos: { x: o.pos.x, y: o.pos.y } })),
            others: this.monsters.filter(o => o.alive && o !== m).map(o => ({ x: o.pos.x, y: o.pos.y })).concat(seenRobots.map(r => ({ x: r.pos.x, y: r.pos.y }))),
            itemsInSight,
            tileMap: this.level.tiles, tiles: TILES, mapSize: { x: this.level.size, y: this.level.size },
            memory: m.memory,
            random: m.random,
            // A Warden's post: the Drop Shaft, the tiles it guards and (the Archivist) its pedestals.
            shaft: { x: this.level.shaft.x, y: this.level.shaft.y },
            lair: m.kind.warden ? this.level.lair.map(p => ({ x: p.x, y: p.y })) : [],
            pedestals: m.kind.warden ? this.level.pedestals.map(p => ({ x: p.x, y: p.y })) : [],
            disguised: m.disguised,
        };
    }

    monsterTurn(m: Monster) {
        // A Vent under it fires (unless it's immune to heat).
        if (!this.calm && this.level.tiles[m.pos.x][m.pos.y] === VENT) {
            const pulses = Math.floor(this.time / this.rules.ventEvery) - Math.floor(m.lastTurn / this.rules.ventEvery);
            for (let i = 0; i < pulses && m.alive; i++) this.hitMonster(m, [0, this.rules.ventDamage, 0], m.pos, 'A Vent burns');
            if (!m.alive) return;
        }
        m.lastTurn = this.time;
        let action: any = null;
        try { action = m.run ? m.run(this.monsterView(m)) : null; }
        catch (e) { console.warn(`${m.kind.name}: ${(e as Error).message}`); action = null; }
        m.slowed = false;
        const done = (duration: number) => { m.ready = this.time + duration + 1; };
        const failed = () => { m.ready = this.time + 1 + m.stats.bulk; };
        if (!action || typeof action.command !== 'string') return failed();
        const bulk = m.stats.bulk;
        switch (action.command) {
            case 'move': {
                const t = action.target;
                if (!t) return failed();
                const next = m.pos.getPathTo(new Vector(Math.round(t.x), Math.round(t.y)))[0];
                if (!next || next.isEqualTo(m.pos) || !this.level.isWalkable(next.x, next.y) || this.monsterAt(next.x, next.y) || this.robotAt(next)) return failed();
                const diagonal = next.x !== m.pos.x && next.y !== m.pos.y;
                m.pos = next;
                this.makeNoise(m.pos, this.rules.noiseMove + bulk / 4, m.id);
                done(diagonal ? Math.round(bulk * 1.41) : bulk);
                const mine = this.level.mines.findIndex(p => p.isEqualTo(next));
                if (mine >= 0) {
                    this.level.mines.splice(mine, 1);
                    this.makeNoise(next, this.rules.noiseAttack, m.id);
                    this.shots.push({ from: next, to: next, time: this.time, hit: true, byRobot: true, robot: this.index });
                    this.hitMonster(m, [this.rules.mineDamage, 0, 0], next, 'A Mine hits');
                }
                return;
            }
            case 'attack': {
                const t = action.target;
                if (!t || m.stats.range <= 0) return failed();
                const target = new Vector(Math.round(t.x), Math.round(t.y));
                if (m.pos.getDistanceTo(target) > m.stats.range + 0.5) return failed();
                this.makeNoise(m.pos, this.rules.noiseAttack, m.id);
                const shot = this.traceShot(m.pos, target, m.id, 1);
                this.shots.push({ from: new Vector(m.pos.x, m.pos.y), to: shot.end, time: this.time, hit: !!shot.robotHit || shot.hits.length > 0, byRobot: false });
                if (shot.robotHit) shot.robotHit.hitRobot(m);
                return done(bulk);
            }
            case 'take': {
                const here = this.level.items[m.pos.x][m.pos.y];
                const k = here.findIndex(i => i.name === action.item && i.name !== 'Warden Core');   // too heavy to carry off
                if (k < 0) return failed();
                m.items.push(...here.splice(k, 1));
                return done(bulk);
            }
            case 'drop': {
                const k = m.items.findIndex(i => i.name === action.item);
                if (k < 0) return failed();
                this.level.items[m.pos.x][m.pos.y].push(...m.items.splice(k, 1));
                return done(bulk);
            }
            case 'ability': return this.monsterAbility(m, String(action.message), action.target) ? done(bulk) : failed();
            case 'scan': return done(bulk);
            case 'wait': return done(Math.max(0, Math.min(this.rules.maxWait, Math.round(Number(action.ticks) || 1)) - 1));
            default: return failed();
        }
    }

    /** A new monster of the named kind next to `near` (for Brood Mothers and the Foreman). */
    addMonster(kindName: string, near: Vector, parent: Monster): Monster | null {
        const kind = MONSTER_KINDS.find(k => k.name === kindName && k.factory);
        if (!kind) return null;
        const spots: Vector[] = [];
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
            const x = near.x + dx, y = near.y + dy;
            if ((dx || dy) && this.level.isWalkable(x, y) && !this.monsterAt(x, y) && !this.robotAt(new Vector(x, y))) spots.push(new Vector(x, y));
        }
        if (!spots.length) return null;
        const p = spots[Math.floor(parent.random() * spots.length)];
        const m = new Monster(this.monsters.length, kind, p, this.depth, levelSeed(this.seed, this.depth, 5000 + this.monsters.length));
        m.parent = parent.id;
        m.ready = this.time + kind.bulk + 1;
        m.lastTurn = this.time;
        this.monsters.push(m);
        for (const r of this.floorRobots()) r.levels[r.levels.length - 1].monsters++;
        return m;
    }

    /**
     * Special moves:
     * 'snatch' (Scavenger): from right next to the robot, take one of its unequipped items.
     * 'spawn' (Brood Mother): a Rust Mite next to it, up to broodMax alive.
     * 'call' (the Foreman): two Rust Mites from the walls, up to callMax alive.
     * 'flare' (Crucible): heat on the 3 × 3 tiles around `target`, within its lair.
     * 'teleport' (the Archivist): to one of its pedestals.
     * 'trap' (Archive Spider): a hidden trap on its own tile.
     */
    monsterAbility(m: Monster, name: string, target: any): boolean {
        const r = this.rules;
        const children = () => this.monsters.filter(o => o.alive && o.parent === m.id).length;
        if (name === 'spawn' || name === 'call') {
            const max = name === 'spawn' ? r.broodMax : r.callMax;
            let made = 0;
            for (let i = 0; i < (name === 'call' ? 2 : 1) && children() < max; i++) if (this.addMonster('Rust Mite', m.pos, m)) made++;
            for (const r of this.floorRobots()) if (made && r.pos.getDistanceTo(m.pos) <= 10) r.addLog(`${m.called[0].toUpperCase() + m.called.slice(1)} ${name === 'call' ? 'calls' : 'spawns'} ${made} Rust Mite${made > 1 ? 's' : ''}`);
            this.makeNoise(m.pos, 6, m.id);
            return made > 0;
        }
        if (name === 'flare') {
            if (!target || !Number.isFinite(target.x) || !Number.isFinite(target.y)) return false;
            const c = new Vector(Math.round(target.x), Math.round(target.y));
            if (c.getDistanceTo(m.pos) > 6) return false;
            const lair = this.level.lair.some(p => p.isEqualTo(c)) || c.isEqualTo(this.level.shaft);
            if (!lair) return false;
            this.shots.push({ from: c, to: c, time: this.time, hit: true, byRobot: false, flare: true } as any);
            this.makeNoise(c, 6, m.id);
            for (const robot of this.floorRobots()) {
                if (Math.abs(robot.pos.x - c.x) > 1 || Math.abs(robot.pos.y - c.y) > 1) continue;
                robot.addLog(`${m.called}'s heat flares around it`);
                robot.see(m);
                robot.damageRobot([0, r.flareDamage, 0], m.called);
            }
            return true;
        }
        if (name === 'teleport') {
            if (!target) return false;
            const p = this.level.pedestals.find(q => q.x === Math.round(target.x) && q.y === Math.round(target.y));
            if (!p || this.monsterAt(p.x, p.y) || this.robotAt(p)) return false;
            m.pos = new Vector(p.x, p.y);
            for (const robot of this.floorRobots()) robot.knownMonsters.delete(m.id);
            return true;
        }
        if (name === 'trap') {
            if (this.level.tiles[m.pos.x][m.pos.y] !== FLOOR || this.level.trapAt(m.pos.x, m.pos.y) || m.memory.trapsLaid >= 4) return false;
            m.memory.trapsLaid = (m.memory.trapsLaid || 0) + 1;
            this.level.traps.push({ x: m.pos.x, y: m.pos.y, kind: m.random() < 0.5 ? 'Snare' : 'Shock Plate', sprung: false });
            return true;
        }
        if (name === 'snatch') {
            // Anything unequipped, but not a Warden Core: that's too heavy to run off with.
            const snatchable = (i: Item) => !i.isEquipped && i.name !== 'Warden Core';
            const victim = this.floorRobots().find(robot => m.pos.getDistanceTo(robot.pos) <= 1.5 && robot.items.some(snatchable));
            if (!victim) return false;
            const loot = victim.items.filter(snatchable);
            const item = loot[Math.floor(m.random() * loot.length)];
            victim.items.splice(victim.items.indexOf(item), 1);
            m.items.push(item);
            victim.see(m);
            victim.addLog(`A ${m.kind.name} snatches its ${item.name} (${item.stats.worth})`);
            victim.addFeed(`A ${m.kind.name} snatched ${item.name} (${item.stats.worth})`, 'fight');
            return true;
        }
        return false;
    }

    // ------------------------------------------------------------ the end

    end(reason: EndReason) {
        if (this.ended) return;
        this.leaveLevel();
        const carried = this.carriedWorth;
        const carrying = carried > 0 ? `, carrying ${carried} worth` : '';
        let text = '';
        if (reason === 'stranded') {
            const short = this.nextStation - this.depth;
            const where = short > 0 ? `${short} level${short > 1 ? 's' : ''} above the next Station` : 'before reaching the Station';
            text = `Stranded on Depth ${this.depth}: the battery ran flat ${where}${carrying}.`;
        } else if (reason === 'stuck') {
            const kind = Object.entries(this.bumps).sort((a, b) => b[1] - a[1])[0]?.[0] || 'a monster';
            text = `Stuck on Depth ${this.depth}: ${aName(kind)} blocked its way for ${this.rules.failLimit} turns in a row${carrying}.`;
        } else if (reason === 'halted') {
            text = `Stopped on Depth ${this.depth}: its program failed ${this.rules.failLimit} turns in a row (${this.lastFailure})${carrying}.`;
        } else if (reason === 'time') {
            text = `The expedition clock ran out on Depth ${this.depth}${carrying}.`;
        } else {
            text = `Destroyed on Depth ${this.depth}${this.killer ? ` by ${this.killerA}` : ''}${carrying}.`;
        }
        this.ended = { reason, text, time: Math.max(this.time, this.robotReady) };
        // In a shared dungeon, what it carried stays where it stopped, for anyone to take.
        if (this.dungeon.shared && (reason === 'destroyed' || reason === 'stranded')) {
            const loot = this.items.filter(i => !i.isEquipped);
            if (loot.length) {
                this.level.items[this.pos.x][this.pos.y].push(...loot);
                this.items = this.items.filter(i => i.isEquipped);
            }
        }
        // The log already shows the error that stopped it, just above.
        const repeated = reason === 'halted' && this.lastFailure === this.lastError;
        const brief = `Stopped on Depth ${this.depth}: the same program error, ${this.rules.failLimit} turns in a row`;
        this.addLog(repeated ? brief : text);
        this.addFeed(repeated ? brief : text, 'end');
        this.bot.stop();
    }

    addLog(text: string) {
        const last = this.log[this.log.length - 1];
        this.log.push({ time: this.time, text });
        if (this.log.length > 5000) this.log.splice(0, 1000);
        void last;
    }

    addFeed(text: string, kind: FeedEntry['kind']) {
        this.feed.push({ time: this.time, text, kind });
    }

    // ------------------------------------------------------------ the recap

    /** What went right and wrong, and what to work on. */
    recap(): { lines: string[], tip: string } {
        const lines: string[] = [];
        const e = this.energyUse;
        const total = e.move + e.scan + e.descend + e.wait + e.items + e.fight + e.failed || 1;
        const pct = (n: number) => `${Math.round(100 * n / total)}%`;
        lines.push(`Energy went on: walking ${pct(e.move)}, scanning ${pct(e.scan)}, descending ${pct(e.descend)}, items ${pct(e.items)}, waiting ${pct(e.wait)}${e.fight ? `, fighting ${pct(e.fight)}` : ''}${e.failed ? `, failed actions ${pct(e.failed)}` : ''}.`);
        const avg = this.levels.reduce((s, l) => s + l.explored, 0) / (this.levels.length || 1);
        const collected = this.levels.filter(l => l.taken > 0).map(l => `D${l.depth} (${l.taken})`);
        lines.push(`${this.dungeon.team ? 'Its team had charted' : 'It saw'} ${Math.round(100 * avg)}% of each level on average${this.dungeon.team ? ' when it left' : ''}, and ${this.dungeon.team ? 'it ' : ''}collected loot on ${collected.length ? collected.join(', ') : 'no level'}.`);
        const leftSeen = this.levels.reduce((s, l) => s + l.seenLeftBehind, 0);
        if (leftSeen > 0) lines.push(`Loot it saw and left behind: ${leftSeen} worth.`);
        if (this.kills.length) {
            const counts = new Map<string, number>();
            for (const k of this.kills) if (!this.wardensBeaten.includes(k.kind)) counts.set(k.kind, (counts.get(k.kind) || 0) + 1);
            if (counts.size) lines.push(`It destroyed ${[...counts].map(([kind, n]) => `${n} ${kind}${n > 1 ? 's' : ''}`).join(', ')}.`);
            if (this.wardensBeaten.length) lines.push(`Wardens it beat: ${this.wardensBeaten.join(', ')}.`);
        }
        const r = this.rules, slipped: string[] = [];
        for (let d = r.firstWardenDepth; d < this.depth; d += r.stationEvery)
            for (const w of wardensFor(this.seed, d)) if (!this.wardensBeaten.includes(w)) slipped.push(`${w} (Depth ${d})`);
        if (slipped.length) lines.push(`Wardens it got past without beating: ${slipped.join(', ')}.`);
        const used = Object.entries(this.used);
        if (used.length) lines.push(`Devices used: ${used.map(([name, n]) => `${n} ${name}${n > 1 ? 's' : ''}`).join(', ')}.`);
        const sprung = this.feed.filter(f => f.kind === 'trap' && f.text.startsWith('Set off')).length;
        if (sprung) lines.push(`Traps it set off: ${sprung}.`);
        if (this.trade.sold || this.trade.bought) lines.push(`At Shops it sold ${this.trade.sold} item${this.trade.sold === 1 ? '' : 's'} for ${this.trade.earned} credits and bought ${this.trade.bought} for ${this.trade.spent}${this.credits ? ` (${this.credits} unspent)` : ''}.`);
        const sameError = this.ended?.reason === 'halted' && this.lastFailure === this.firstError;   // already shown in how it ended
        if (this.errors) lines.push(`Program errors: ${this.errors}${sameError ? '' : ` (first: ${this.firstError})`}.`);

        let tip = '';
        const stretch = this.levels.filter(l => l.depth > stationDepthBefore(this.depth));
        const thorough = stretch.length > 0 && stretch.reduce((s, l) => s + l.explored, 0) / stretch.length > 0.6;
        const carriedBulk = this.items.filter(i => !i.isEquipped).reduce((s, i) => s + i.stats.bulk, 0);
        const scansHere = this.energyUse.scan;
        const trapKill = ['Pit', 'Shock Plate'].includes(this.killer);
        if (this.ended?.reason === 'destroyed' && this.level.wardens.includes(this.killer)) tip = `${this.killer} guards the Drop Shaft on Depth ${this.depth}. Read its program in the Bestiary: what does it do, and when? Arrive with full armor (this level's Station is away from the shaft), then decide: fight it (threat(myData, monster) says if you'd win), or slip past it to the shaft and Descend.`;
        else if (this.ended?.reason === 'destroyed' && this.killer === 'Slag Golem') tip = 'A Slag Golem is immune to Thermal: a Blaster does nothing to it (threat() knows). It is slow, so walk away, or carry a Railgun or Ion Gun into the Foundry.';
        else if (this.ended?.reason === 'destroyed' && !this.stats().attack.some(a => a > 0)) tip = `${this.killerA[0].toUpperCase() + this.killerA.slice(1)} destroyed it, and it had no weapon equipped. ${this.items.length >= this.stats().maxCarry ? `It carried ${this.items.length} items, as many as it can, so it had no room to take the Blaster, Armor and Kinetic Shield from the supply cache on Depth ${this.rules.gearCacheDepth}: carry less (fewer Battery Cells?) until it has them.` : `Its Blaster, Armor and Kinetic Shield wait in the supply cache on Depth ${this.rules.gearCacheDepth}, in the Landing's room: put gearUp(myData) || fetchGear(myData) first in run, so it takes and equips them before monsters arrive on Depth ${this.rules.monstersFrom}.`}`;
        else if (this.ended?.reason === 'destroyed' && trapKill) tip = `${this.killerA[0].toUpperCase() + this.killerA.slice(1)} finished it off. Traps are hidden until found: a Sensor's scans find them (myData.traps), and goTo walks around the ones you know. Repair Kits keep armor up between Stations: useWhenNeeded(myData) uses one at half armor.`;
        else if (this.ended?.reason === 'destroyed' && scansHere === 0) tip = `${this.killerA[0].toUpperCase() + this.killerA.slice(1)} destroyed it, and it never scanned, so it never saw it coming. Scan now and then: myData.monsters then lists the monsters it has seen, and threat(myData, monster) says whether it would win a fight.`;
        else if (this.ended?.reason === 'destroyed' && !this.items.some(i => i.isEquipped && i.name === 'Armor')) tip = `${this.killerA[0].toUpperCase() + this.killerA.slice(1)} destroyed it with no Armor equipped: without armor, the first hit that gets through is the last. ${this.items.some(i => i.name === 'Armor') ? 'It carried Armor: gearUp(myData) equips it.' : `It never took the Armor from the supply cache on Depth ${this.rules.gearCacheDepth}: fetchGear(myData) fetches it, if the robot has room to carry it${this.items.length >= this.stats().maxCarry ? ' (its bag was full)' : ''}.`}`;
        else if (this.ended?.reason === 'destroyed' && !this.used['Repair Kit'] && this.items.some(i => i.name === 'Repair Kit')) tip = `${this.killerA[0].toUpperCase() + this.killerA.slice(1)} destroyed it while it carried a Repair Kit it never used. Keep them rather than banking them, and use one when armor runs low: useWhenNeeded(myData) does it at half armor. Read the ${this.killer}'s program in the Bestiary too: how does it hunt?`;
        else if (this.ended?.reason === 'destroyed') tip = `${this.killerA[0].toUpperCase() + this.killerA.slice(1)} destroyed it. Read its program in the Bestiary: how does it hunt? Then fight only what threat(myData, monster) says you can beat, and keep away from the rest: flee(myData, monster) steps away, and goTo walks around monsters it has seen.`;
        else if ((this.ended?.reason === 'stranded' || this.ended?.reason === 'stuck') && this.bumpStreak >= 50) {
            const [kind, n] = Object.entries(this.bumps).sort((a, b) => b[1] - a[1])[0];
            tip = `It spent its last ${this.bumpStreak} turns walking into ${aName(kind)} that blocked its way (${n} bumps in all)${this.ended?.reason === 'stuck' ? ', so the expedition ended there' : ', until the battery ran flat'}. A monster in the way doesn't move aside, and goTo only ever takes one step: ${this.energyUse.fight > 0 ? `It does shoot, but not this one: defend only shoots a monster it would beat, and a harmless one only while it carries loot. Shoot what blocks it (new Attack(pos)), wait for it to move, or go another way.` : 'check me(myData).lastAction.reason, then shoot it (defend(myData) does that: Lesson 4 teaches it), wait for it to move, or go another way.'}`;
        }
        else if (this.ended?.reason === 'stranded' && this.energyUse.move === 0) tip = `It never moved: every turn it ${this.energyUse.scan > 0 ? 'scanned' : 'acted'} where it stood until the battery ran flat. Does run return a Move (or a helper like headDown(myData)) when there's nothing else to do? Check that every path through run ends in a return.`;
        else if (this.ended?.reason === 'halted') tip = sameError ? 'Its program raised the same error every turn. Fix it at the line the error names, then Launch again.' : `Its program kept failing: "${this.lastFailure}". Check lastAction (me(myData).lastAction.reason) and the log.`;
        else if (this.errors > this.turns / 10) tip = `Many turns ended in a program error (first: ${this.firstError}). Each one wastes a tick and energy.`;
        else if (this.ended?.reason === 'stranded' && this.shopsFound.length && this.trade.bought === 0 && this.credits < this.cellPrice(Math.max(...this.shopsFound))) {
            const d = Math.max(...this.shopsFound);
            tip = `It ran flat with ${this.credits} credits, short of the ${this.cellPrice(d)} a Battery Cell costs at the Shop on Depth ${d}${this.carriedWorth > 0 ? `, while carrying ${this.carriedWorth} worth of loot it didn't sell` : ''}. Sell more at the Shop (or keep less: BANK_BEST), and pick up loot on the way to it.`;
        }
        else if (this.ended?.reason === 'stranded' && carriedBulk >= 6 && this.carriedWorth > 0) tip = `It ran flat carrying ${this.carriedWorth} worth (bulk ${carriedBulk}). Every item it carries makes each step cost more energy, until it's banked: is the loot worth carrying that far?`;
        else if (this.ended?.reason === 'stranded' && thorough) tip = 'It ran flat after exploring the last levels thoroughly. Exploring costs energy: once it knows where the Drop Shaft is, does it need to see the rest of the level?';
        else if (this.wealth === 0 && this.depth > stationDepthFrom(1)) tip = 'It passed a Station but banked nothing, so its score is depth alone. Loot only counts once it\'s banked: on a Station, new Send(name) sends a carried item up to base (in Lesson 3 and 5, set BANK_BEST).';
        else if (this.ended?.reason === 'stranded') tip = `Depth pressure ends every expedition: on Depth ${this.depth}, each action costs ${this.drain.toFixed(1)}× as much energy as on Depth 1. To get deeper, carry less bulk and reach each Station with energy to spare.`;
        else tip = 'Try another dungeon, or race this robot against an earlier version of itself.';
        return { lines, tip };
    }
}
