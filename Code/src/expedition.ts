/**
 * One robot's expedition: the robot, the level it's on, what it knows, its
 * vault, and how the expedition ended. Robot programs are asked for an
 * action at each turn; the action's effect happens at once and the robot's
 * next turn comes when the action's time is up.
 *
 * A Race runs several expeditions on the same seed, side by side: each robot
 * has its own copy of the dungeon, so they never meet.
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

type EndReason = 'stranded' | 'destroyed' | 'halted' | 'time';

interface LogEntry { time: number, text: string }
interface FeedEntry { time: number, text: string, kind: 'depth' | 'bank' | 'find' | 'station' | 'end' | 'fight' }
interface Noise { x: number, y: number, time: number, loudness: number, source: number }   // source: -1 for the robot, else a monster's id
interface Shot { from: Vector, to: Vector, time: number, hit: boolean, byRobot: boolean }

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

    level!: Level;
    depth = 0;
    time = 0;                 // ticks since the start: the time of the turn being played (the robot's or a monster's)
    robotReady = 0;           // the tick of the robot's next turn
    waiting: { start: number, ticks: number, wokenBy: string } | null = null;
    pos = new Vector(0, 0);
    items: Item[] = [];
    energy: number;
    vault: Item[] = [];
    stationVisited = false;   // stood on this level's Station yet

    // What the robot knows about the current level.
    tileMap: number[][] = [];
    itemMap: Item[][][] = [];
    scanTime: number[][] = [];
    lastScanPos: Vector | null = null;
    lastScanTime: number | null = null;   // game time of the last scan on this level

    // Monsters on the current level, and what the robot knows of them.
    monsters: Monster[] = [];
    knownMonsters = new Map<number, any>();
    noises: Noise[] = [];
    shots: Shot[] = [];
    lastHit: any = null;
    slowedThisAction = false;
    killer = '';
    kills: { kind: string, depth: number }[] = [];
    metKinds = new Set<string>();
    lastWait = { start: -1, end: -1 };   // the robot's last Wait, as it turned out (for the arena's fast-forward)
    recentMoves: { from: Vector, to: Vector, start: number, end: number }[] = [];   // the last few steps, for drawing the robot between tiles

    lastAction: { command: string, status: string, reason: string, time: number } | null = null;
    shown: { target: { x: number, y: number } | null, note: string } | null = null;
    log: LogEntry[] = [];
    feed: FeedEntry[] = [];
    failStreak = 0;
    lastFailure = '';
    errors = 0;
    firstError = '';
    turns = 0;
    ended: { reason: EndReason, text: string, time: number } | null = null;
    energyUse = { move: 0, scan: 0, descend: 0, wait: 0, items: 0, fight: 0, failed: 0 };
    levels: LevelRecord[] = [];

    constructor(name: string, seedText: string, bot: Bot) {
        this.name = name;
        this.seedText = seedText;
        this.seed = hashSeed(seedText);
        this.bot = bot;
        this.energy = this.rules.maxEnergy;
        // The starting kit, equipped (monsters bite from Depth 1).
        this.items = ['Blaster', 'Scanner', 'Armor'].map(n => { const item = makeItem(n, 0); item.isEquipped = true; return item; });
        this.enterLevel(1);
    }

    get gameTime() { return this.rules.duration - this.time; }
    get deepest() { return this.depth; }
    get wealth() { return this.vault.reduce((sum, item) => sum + item.stats.worth, 0); }
    get score() { return this.wealth + this.rules.depthScore * this.deepest * this.deepest; }
    get carriedWorth() { return this.items.filter(i => !i.isEquipped).reduce((sum, i) => sum + i.stats.worth, 0); }
    get nextStation() {
        const every = this.rules.stationEvery;
        if (this.level.hasStation && !this.stationVisited) return this.depth;
        return (Math.floor(this.depth / every) + 1) * every;
    }
    /** Depth pressure: how many times as much energy each action costs on this level. */
    get drain() { return 1 + this.rules.depthDrain * (this.depth - 1); }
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
        }
        return s;
    }

    actionTime(): number { return this.stats().bulk; }

    // --------------------------------------------------------------- levels

    enterLevel(depth: number) {
        this.recentMoves = [];
        if (this.level) this.leaveLevel();
        this.depth = depth;
        this.level = new Level(this.seed, depth);
        this.stationVisited = false;
        const n = this.level.size;
        this.tileMap = Array.from({ length: n }, () => new Array(n).fill(-1));
        this.itemMap = Array.from({ length: n }, () => Array.from({ length: n }, () => [] as Item[]));
        this.scanTime = Array.from({ length: n }, () => new Array(n).fill(-1));
        this.lastScanPos = null;
        this.lastScanTime = null;
        // The survey plate: the layout is known, but nothing is seen (scanTime
        // stays -1) until it's scanned.
        if (this.rules.surveyShowsMap) this.tileMap = this.level.tiles.map(col => col.slice());
        this.pos = new Vector(this.level.landing.x, this.level.landing.y);
        this.monsters = spawnMonsters(this.level, this.seed, depth);
        for (const m of this.monsters) m.ready = this.robotReady + 1 + Math.floor(m.random() * (m.stats.bulk + 1));
        this.knownMonsters = new Map();
        this.noises = [];
        this.shots = [];
        this.seeOwnTile();
        this.levels.push({ depth, arrived: this.time, left: -1, explored: 0, taken: 0, leftBehind: 0, seenLeftBehind: 0, energyIn: this.energy, monsters: this.monsters.length, kills: 0 });
        if (depth > 1) this.addFeed(`Reached Depth ${depth}${this.level.hasStation ? ' (Station level)' : ''}`, 'depth');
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
        this.tileMap[x][y] = this.level.tiles[x][y];
        this.itemMap[x][y] = structuredClone(this.level.items[x][y]);
        this.scanTime[x][y] = this.gameTime;
        if (this.level.station && this.pos.isEqualTo(this.level.station)) this.stationVisited = true;
    }

    known(p: Vector | null): { x: number, y: number } | null {
        return p && this.tileMap[p.x][p.y] >= 0 ? { x: p.x, y: p.y } : null;
    }

    // ------------------------------------------------------- what it knows

    /** Everything the robot's program is told, as plain data. */
    myData(): any {
        const stats = this.stats();
        const base = new Stats();
        base.bulk = this.rules.baseBulk; base.maxCarry = this.rules.maxCarry; base.maxEquip = this.rules.maxEquip;
        base.maxEnergy = this.rules.maxEnergy; base.permissiveTerrain = WALKABLE.slice();
        const me = {
            robotID: 0,
            name: this.name,
            isAlive: !this.ended,
            pos: { x: this.pos.x, y: this.pos.y },
            nest: { x: this.level.landing.x, y: this.level.landing.y },
            stats, baseStats: base,
            items: this.items,
            energy: this.energy,
            lastScan: this.gameTime,
            lastAction: this.lastAction,
            lastHit: this.lastHit,
            deathTime: -1,
        };
        return structuredClone({
            gameTime: this.gameTime,
            depth: this.depth,
            deepest: this.deepest,
            energy: this.energy,
            maxEnergy: stats.maxEnergy,
            drain: this.drain,
            mapSize: { x: this.level.size, y: this.level.size },
            myID: 0,
            robotCount: 1,
            robots: [me],
            tiles: TILES,
            tileMap: this.tileMap,
            itemMap: this.itemMap,
            scanTime: this.scanTime,
            lastScanPos: this.lastScanPos ? { x: this.lastScanPos.x, y: this.lastScanPos.y } : null,
            lastScanTime: this.lastScanTime,
            landing: { x: this.level.landing.x, y: this.level.landing.y },
            // The Landing's survey plate shows where the shaft and Station are
            // (but not the way there).
            shaft: { x: this.level.shaft.x, y: this.level.shaft.y },
            station: this.level.station ? { x: this.level.station.x, y: this.level.station.y } : null,
            hasStation: this.level.hasStation,
            nextStation: this.nextStation,
            vault: this.vault,
            vaultWorth: this.wealth,
            monsters: [...this.knownMonsters.values()],
            monsterMap: this.monsterMap(),
            noises: this.heardNoises(),
            rules: this.rules,
        });
    }

    // ---------------------------------------------------------------- turns

    /** Asks the program for an action and carries it out. */
    async step() {
        if (this.ended) return;
        // Monster turns that come before the robot's next one.
        this.runMonsters();
        if (this.ended) return;
        this.time = this.robotReady;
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
            this.addLog(`Program error: ${decision.error}`);
            this.fail('error', decision.error, false);
            return;
        }
        this.carryOut(decision.action);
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
            case 'attack': return this.doAttack(action);
            default: return this.fail(String(action.command), `unknown command "${action.command}"`);
        }
    }

    whyInvalid(raw: any): string {
        if (raw === null || raw === undefined) return 'run returned nothing (return an action, such as new Scan())';
        if (typeof raw !== 'object' || typeof raw.command !== 'string') return 'run must return an action, such as new Scan()';
        const needsTarget = raw.command === 'move' || raw.command === 'attack';
        if (needsTarget && !(raw.target && Number.isFinite(raw.target.x) && Number.isFinite(raw.target.y))) return `${raw.command === 'move' ? 'Move' : 'Attack'} takes one position {x, y}`;
        if (['take', 'drop', 'equip', 'unequip', 'send'].includes(raw.command) && typeof raw.item !== 'string') return `${raw.command} takes an item name`;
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
        this.lastAction = { command, status: 'done', reason: '', time: this.gameTime };
        return true;
    }

    /** Takes the energy for `ticks` of activity (times the depth's drain), or charges and repairs on a Station. */
    account(energy: number, ticks: number, kind: keyof Expedition['energyUse']): boolean {
        const charging = this.onStation;
        energy = Math.round(energy * this.drain);
        if (!charging && energy >= this.energy) {
            this.energyUse[kind] += this.energy;
            this.energy = 0;
            this.end('stranded');
            return false;
        }
        this.energyUse[kind] += energy;
        this.energy -= energy;
        if (charging) {
            this.energy = Math.min(this.stats().maxEnergy, this.energy + this.rules.stationCharge * ticks);
            for (const item of this.items) {
                if (item.isEquipped && item.name === 'Armor') item.stats.armor = Math.min(60, item.stats.armor + Math.floor(ticks / this.rules.stationRepairInterval));
            }
        }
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
            this.fail('move', `blocked by a ${blocker.kind.name}`);
            this.failStreak = streak;
            return;
        }
        const diagonal = next.x !== this.pos.x && next.y !== this.pos.y;
        const duration = diagonal ? Math.round(this.actionTime() * 1.41) : this.actionTime();
        const from = this.pos, start = this.time;
        if (!this.spend('move', duration, duration, 'move')) return;
        this.pos = next;
        this.recentMoves.push({ from, to: next, start, end: this.robotReady });
        if (this.recentMoves.length > 4) this.recentMoves.shift();
        this.makeNoise(this.pos, this.rules.noiseMove + this.actionTime() / 4, -1);
        this.seeOwnTile();
        this.addLog(`Moves to (${next.x}, ${next.y})`);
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
                this.itemMap[x][y] = structuredClone(this.level.items[x][y]);
                this.scanTime[x][y] = this.gameTime;
            }
        }
        this.lastScanPos = new Vector(this.pos.x, this.pos.y);
        this.lastScanTime = this.gameTime;
        for (const m of this.monsters) if (m.alive && visible[m.pos.x][m.pos.y] > 0) this.see(m);
        // Monsters it knew of in the scanned area that weren't there any more.
        for (const [id, info] of this.knownMonsters) {
            if (info.isAlive && visible[info.pos.x][info.pos.y] > 0 && !this.monsters[id].pos.isEqualTo(new Vector(info.pos.x, info.pos.y))) info.pos = null;
        }
        for (const [id, info] of this.knownMonsters) if (!info.pos) this.knownMonsters.delete(id);
        this.makeNoise(this.pos, this.rules.noiseScan, -1);
        const seen = this.monsters.filter(m => m.alive && visible[m.pos.x][m.pos.y] > 0).length;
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
        const here = this.level.items[this.pos.x][this.pos.y];
        let k = -1;
        if (action.index >= 0) k = here[action.index] && here[action.index].name === action.item ? action.index : -1;
        else here.forEach((item, i) => { if (item.name === action.item && (k < 0 || item.stats.worth > here[k].stats.worth)) k = i; });
        if (k < 0) { this.seeOwnTile(); return this.fail('take', action.index >= 0 ? `no ${action.item} at index ${action.index}` : `no ${action.item} here`); }
        if (this.items.length >= this.stats().maxCarry) return this.fail('take', 'inventory full');
        if (!this.spend('take', this.actionTime(), this.actionTime(), 'items')) return;
        const [item] = here.splice(k, 1);
        item.isEquipped = false;
        this.items.push(item);
        this.seeOwnTile();
        this.levels[this.levels.length - 1].taken += item.stats.worth;
        this.addLog(`Takes ${item.name} (${item.stats.worth})`);
        if (item.stats.worth >= 100) this.addFeed(`Found ${item.name} (${item.stats.worth}) on Depth ${this.depth}`, 'find');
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
        // Over the limit, the item equipped longest ago comes off (equipped items
        // are at the front, newest first).
        const equipped = this.items.filter(it => it.isEquipped);
        if (equipped.length >= this.stats().maxEquip) {
            const oldest = equipped[equipped.length - 1];
            oldest.isEquipped = false;
            this.items.splice(this.items.indexOf(oldest), 1);
            this.items.push(oldest);
            this.addLog(`Unequips ${oldest.name} to make room`);
        }
        this.items.unshift(item);
        this.addLog(`Equips ${item.name}`);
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

    doDescend() {
        if (!this.pos.isEqualTo(this.level.shaft)) return this.fail('descend', 'not on a Drop Shaft');
        const duration = this.rules.descendFactor * this.actionTime();
        if (!this.spend('descend', duration, duration, 'descend')) return;
        this.makeNoise(this.pos, this.rules.noiseDescend, -1);
        this.addLog(`Descends to Depth ${this.depth + 1}`);
        this.enterLevel(this.depth + 1);
    }

    doWait(action: Action) {
        const ticks = Math.round(Number(action.ticks));
        if (!(ticks >= 1 && ticks <= this.rules.maxWait)) return this.fail('wait', `Wait takes a number of ticks from 1 to ${this.rules.maxWait}`);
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
        this.robotReady = this.time + 1;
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
        this.makeNoise(this.pos, this.rules.noiseAttack, -1);
        const attack = [0, 0, 0];
        for (const w of firing) for (let e = 0; e < 3; e++) attack[e] += w.stats.attack[e];
        const pierce = firing.find(w => w.name === 'Railgun');
        const shot = this.traceShot(this.pos, target, -1, pierce ? 2 : 1);
        this.shots.push({ from: new Vector(this.pos.x, this.pos.y), to: shot.end, time: this.time, hit: shot.hits.length > 0, byRobot: true });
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

    /** Follows a shot from `from` to `to` until it has hit `count` creatures, or a wall. */
    traceShot(from: Vector, to: Vector, shooter: number, count: number): { hits: Monster[], robotHit: boolean, end: Vector, blockedBy: string } {
        const trace = (line: Vector[]) => {
            const hits: Monster[] = [];
            let robotHit = false, end = from, blockedBy = '';
            for (const p of line) {
                if (p.x < 0 || p.y < 0 || p.x >= this.level.size || p.y >= this.level.size) break;
                end = p;
                const m = this.monsterAt(p.x, p.y);
                if (m && m.id !== shooter) { hits.push(m); if (hits.length >= count) break; }
                else if (shooter >= 0 && p.isEqualTo(this.pos)) { robotHit = true; break; }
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

    hitMonster(m: Monster, attack: number[]) {
        const damage = this.damageAfterShields(attack, m.stats.shield);
        const total = damage.reduce((s, d) => s + d, 0);
        m.lastHit = { time: this.gameTime, from: { x: this.pos.x, y: this.pos.y }, damage: total };
        if (damage[2] > 0 && !m.slowed && m.stats.shield[2] === 0) { m.ready += damage[2] * this.rules.emSlowPerDamage; m.slowed = true; }
        const absorbed = Math.min(total, m.stats.armor);
        m.stats.armor -= absorbed;
        if (total > absorbed) {
            this.killMonster(m);
            return;
        }
        const info = this.knownMonsters.get(m.id);
        if (info) info.stats.armor = m.stats.armor;
        this.addLog(`Hits the ${m.kind.name} for ${total} (armor ${m.stats.armor} left)`);
    }

    killMonster(m: Monster) {
        m.alive = false;
        const drops = m.items.splice(0);
        for (const loot of m.kind.loot) {
            if (loot === 'item') drops.push(randomItem(this.depth, m.random));
            else if (ITEM_NAMES.includes(loot)) drops.push(makeItem(loot, this.depth));
        }
        this.level.items[m.pos.x][m.pos.y].push(...drops);
        const info = this.knownMonsters.get(m.id);
        if (info) { info.isAlive = false; info.stats.armor = 0; }
        this.kills.push({ kind: m.kind.name, depth: this.depth });
        this.levels[this.levels.length - 1].kills++;
        const dropped = drops.length ? `: it drops ${drops.map(d => d.name).join(', ')}` : '';
        this.addLog(`Destroys the ${m.kind.name}${dropped}`);
        this.addFeed(`Destroyed a ${m.kind.name} on Depth ${this.depth}`, 'fight');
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
        if (this.waiting && !this.waiting.wokenBy) { this.waiting.wokenBy = `a hit from a ${m.kind.name}`; this.robotReady = Math.min(this.robotReady, this.time + 1); }
        if (damage[2] > 0 && !this.slowedThisAction && stats.shield[2] === 0) { this.robotReady += damage[2] * this.rules.emSlowPerDamage; this.slowedThisAction = true; }
        let remaining = total;
        for (const item of this.items) {
            if (!item.isEquipped || remaining <= 0) continue;
            const absorbed = Math.min(remaining, item.stats.armor);
            item.stats.armor -= absorbed;
            remaining -= absorbed;
        }
        if (total > 0) this.addLog(`Hit by a ${m.kind.name} for ${total} (armor ${this.stats().armor} left)`);
        if (remaining > 0) { this.killer = m.kind.name; this.end('destroyed'); }
    }

    // ------------------------------------------------------------- monsters

    monsterAt(x: number, y: number): Monster | null {
        for (const m of this.monsters) if (m.alive && m.pos.x === x && m.pos.y === y) return m;
        return null;
    }

    /** The robot learns where a monster is now, and what it is. */
    see(m: Monster) {
        this.metKinds.add(m.kind.name);
        this.knownMonsters.set(m.id, {
            id: m.id, kind: m.kind.name, name: m.kind.name, isAlive: m.alive, stationary: m.kind.stationary,
            pos: { x: m.pos.x, y: m.pos.y },
            stats: { bulk: m.stats.bulk, armor: m.stats.armor, maxArmor: m.maxArmor, attack: m.stats.attack.slice(), shield: m.stats.shield.slice(), range: m.stats.range, scanRange: m.stats.scanRange },
            lastSeen: this.gameTime,
        });
    }

    /** Monsters right next to the robot are noticed without a scan. */
    feelNearby() {
        for (const m of this.monsters) if (m.alive && this.pos.getDistanceTo(m.pos) <= this.rules.feelDistance) this.see(m);
    }

    monsterMap(): number[][] {
        const map = Array.from({ length: this.level.size }, () => new Array(this.level.size).fill(-1));
        for (const info of this.knownMonsters.values()) if (info.isAlive && info.pos) map[info.pos.x][info.pos.y] = info.id;
        return map;
    }

    makeNoise(at: Vector, loudness: number, source: number) {
        this.noises.push({ x: at.x, y: at.y, time: this.time, loudness, source });
        if (this.noises.length > 400) this.noises.splice(0, 100);
        if (source >= 0 && this.waiting && !this.waiting.wokenBy && this.pos.getDistanceTo(at) <= Math.min(loudness, this.rules.wakeNoiseDistance)) {
            this.waiting.wokenBy = 'a noise close by';
            this.robotReady = Math.min(this.robotReady, this.time + 1);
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
        const robotSeen = sees(this.pos);
        const noises = [];
        for (let i = this.noises.length - 1; i >= 0; i--) {
            const n = this.noises[i];
            if (this.time - n.time > this.rules.noiseMemory) break;
            if (n.source === -1 && m.pos.getDistanceTo(new Vector(n.x, n.y)) <= n.loudness * m.hearing / 5) noises.push(this.noiseReport(n));
        }
        const itemsInSight = [];
        const r = m.stats.scanRange;
        for (let x = Math.max(0, m.pos.x - r); x <= Math.min(this.level.size - 1, m.pos.x + r); x++) {
            for (let y = Math.max(0, m.pos.y - r); y <= Math.min(this.level.size - 1, m.pos.y + r); y++) {
                const here = this.level.items[x][y];
                if (here.length && sees(new Vector(x, y))) for (const item of here) itemsInSight.push({ pos: { x, y }, name: item.name, worth: item.stats.worth, bulk: item.stats.bulk });
            }
        }
        const robotStats = robotSeen ? this.stats() : null;
        return {
            time: this.gameTime, depth: this.depth, id: m.id, kind: m.kind.name,
            pos: { x: m.pos.x, y: m.pos.y }, home: { x: m.home.x, y: m.home.y },
            stats: { bulk: m.stats.bulk, armor: m.stats.armor, maxArmor: m.maxArmor, attack: m.stats.attack.slice(), shield: m.stats.shield.slice(), range: m.stats.range, sight: m.stats.scanRange, hearing: m.hearing },
            items: m.items.map(i => ({ name: i.name, worth: i.stats.worth })),
            robot: robotSeen ? {
                pos: { x: this.pos.x, y: this.pos.y },
                stats: { bulk: robotStats!.bulk, armor: robotStats!.armor, attack: robotStats!.attack, shield: robotStats!.shield, range: robotStats!.range },
                loot: this.items.filter(i => !i.isEquipped).length,
            } : null,
            lastHit: m.lastHit,
            noises,
            friends: this.monsters.filter(o => o.alive && o !== m && o.kind === m.kind && sees(o.pos)).map(o => ({ id: o.id, pos: { x: o.pos.x, y: o.pos.y } })),
            others: this.monsters.filter(o => o.alive && o !== m).map(o => ({ x: o.pos.x, y: o.pos.y })).concat(robotSeen ? [{ x: this.pos.x, y: this.pos.y }] : []),
            itemsInSight,
            tileMap: this.level.tiles, tiles: TILES, mapSize: { x: this.level.size, y: this.level.size },
            memory: m.memory,
            random: m.random,
        };
    }

    monsterTurn(m: Monster) {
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
                if (!next || next.isEqualTo(m.pos) || !this.level.isWalkable(next.x, next.y) || this.monsterAt(next.x, next.y) || next.isEqualTo(this.pos)) return failed();
                const diagonal = next.x !== m.pos.x && next.y !== m.pos.y;
                m.pos = next;
                this.makeNoise(m.pos, this.rules.noiseMove + bulk / 4, m.id);
                return done(diagonal ? Math.round(bulk * 1.41) : bulk);
            }
            case 'attack': {
                const t = action.target;
                if (!t || m.stats.range <= 0) return failed();
                const target = new Vector(Math.round(t.x), Math.round(t.y));
                if (m.pos.getDistanceTo(target) > m.stats.range + 0.5) return failed();
                this.makeNoise(m.pos, this.rules.noiseAttack, m.id);
                const shot = this.traceShot(m.pos, target, m.id, 1);
                this.shots.push({ from: new Vector(m.pos.x, m.pos.y), to: shot.end, time: this.time, hit: shot.robotHit || shot.hits.length > 0, byRobot: false });
                if (shot.robotHit) this.hitRobot(m);
                return done(bulk);
            }
            case 'take': {
                const here = this.level.items[m.pos.x][m.pos.y];
                const k = here.findIndex(i => i.name === action.item);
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

    /** Special moves. 'snatch': from right next to the robot, take one of its unequipped items. */
    monsterAbility(m: Monster, name: string, target: any): boolean {
        void target;
        if (name === 'snatch') {
            if (m.pos.getDistanceTo(this.pos) > 1.5) return false;
            const loot = this.items.filter(i => !i.isEquipped);
            if (loot.length === 0) return false;
            const item = loot[Math.floor(m.random() * loot.length)];
            this.items.splice(this.items.indexOf(item), 1);
            m.items.push(item);
            this.see(m);
            this.addLog(`A ${m.kind.name} snatches its ${item.name} (${item.stats.worth})`);
            this.addFeed(`A ${m.kind.name} snatched ${item.name} (${item.stats.worth})`, 'fight');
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
        } else if (reason === 'halted') {
            text = `Stopped on Depth ${this.depth}: its program failed ${this.rules.failLimit} turns in a row (${this.lastFailure})${carrying}.`;
        } else if (reason === 'time') {
            text = `The expedition clock ran out on Depth ${this.depth}${carrying}.`;
        } else {
            text = `Destroyed on Depth ${this.depth}${this.killer ? ` by a ${this.killer}` : ''}${carrying}.`;
        }
        this.ended = { reason, text, time: Math.max(this.time, this.robotReady) };
        this.addLog(text);
        this.addFeed(text, 'end');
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
        lines.push(`It saw ${Math.round(100 * avg)}% of each level on average, and collected loot on ${collected.length ? collected.join(', ') : 'no level'}.`);
        const leftSeen = this.levels.reduce((s, l) => s + l.seenLeftBehind, 0);
        if (leftSeen > 0) lines.push(`Loot it saw and left behind: ${leftSeen} worth.`);
        if (this.kills.length) {
            const counts = new Map<string, number>();
            for (const k of this.kills) counts.set(k.kind, (counts.get(k.kind) || 0) + 1);
            lines.push(`It destroyed ${[...counts].map(([kind, n]) => `${n} ${kind}${n > 1 ? 's' : ''}`).join(', ')}.`);
        }
        if (this.errors) lines.push(`Program errors: ${this.errors} (first: ${this.firstError}).`);

        let tip = '';
        const stretch = this.levels.filter(l => l.depth > this.depth - (this.depth % this.rules.stationEvery || this.rules.stationEvery));
        const thorough = stretch.length > 0 && stretch.reduce((s, l) => s + l.explored, 0) / stretch.length > 0.6;
        const carriedBulk = this.items.filter(i => !i.isEquipped).reduce((s, i) => s + i.stats.bulk, 0);
        const scansHere = this.energyUse.scan;
        if (this.ended?.reason === 'destroyed' && scansHere === 0) tip = `A ${this.killer} destroyed it, and it never scanned, so it never saw it coming. Scan now and then: myData.monsters then lists the monsters it has seen, and threat(myData, monster) says whether it would win a fight.`;
        else if (this.ended?.reason === 'destroyed' && !this.items.some(i => i.isEquipped && i.name === 'Armor')) tip = `A ${this.killer} destroyed it with no Armor equipped: without armor, the first hit that gets through is the last. gearUp(myData) equips it.`;
        else if (this.ended?.reason === 'destroyed') tip = `A ${this.killer} destroyed it. Read its program in the Bestiary: how does it hunt? Then fight only what threat(myData, monster) says you can beat, and keep away from the rest: flee(myData, monster) steps away, and goTo walks around monsters it has seen.`;
        else if (this.ended?.reason === 'halted') tip = `Its program kept failing: "${this.lastFailure}". Check lastAction (me(myData).lastAction.reason) and the log.`;
        else if (this.errors > this.turns / 10) tip = `Many turns ended in a program error (first: ${this.firstError}). Each one wastes a tick and energy.`;
        else if (this.ended?.reason === 'stranded' && carriedBulk >= 6 && this.carriedWorth > 0) tip = `It ran flat carrying ${this.carriedWorth} worth (bulk ${carriedBulk}). Every item it carries makes each step cost more energy, until it's banked: is the loot worth carrying that far?`;
        else if (this.ended?.reason === 'stranded' && thorough) tip = 'It ran flat after exploring the last levels thoroughly. Exploring costs energy: shouldMoveOn(myData) says when to stop and head on.';
        else if (this.wealth === 0 && this.depth > this.rules.stationEvery) tip = 'It passed a Station but banked nothing. Loot only counts once it\'s banked: bank(myData) sends it up while on a Station.';
        else if (this.ended?.reason === 'stranded') tip = `Depth pressure ends every expedition: on Depth ${this.depth}, each action costs ${this.drain.toFixed(1)}× as much energy as on Depth 1. To get deeper, carry less bulk and reach each Station with energy to spare.`;
        else tip = 'Try another seed, or race this robot against an earlier version of itself.';
        return { lines, tip };
    }
}
