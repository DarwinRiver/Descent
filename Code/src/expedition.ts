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
interface FeedEntry { time: number, text: string, kind: 'depth' | 'bank' | 'find' | 'station' | 'end' }

interface LevelRecord {
    depth: number;
    arrived: number;          // tick
    left: number;             // tick, or -1 while still there
    explored: number;         // share of the level's open tiles the robot has seen (0 to 1)
    taken: number;            // worth picked up here
    leftBehind: number;       // worth still lying on the level when it left
    seenLeftBehind: number;   // ... of which the robot had seen
    energyIn: number;         // energy on arrival
}

class Expedition {
    name: string;
    seedText: string;
    seed: number;
    bot: Bot;
    rules: Rules = DescentRules;

    level!: Level;
    depth = 0;
    time = 0;                 // ticks since the start; the robot's turn is now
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
    energyUse = { move: 0, scan: 0, descend: 0, wait: 0, items: 0, failed: 0 };
    levels: LevelRecord[] = [];

    constructor(name: string, seedText: string, bot: Bot) {
        this.name = name;
        this.seedText = seedText;
        this.seed = hashSeed(seedText);
        this.bot = bot;
        this.energy = this.rules.maxEnergy;
        this.items = ['Blaster', 'Scanner', 'Armor'].map(n => makeItem(n, 0));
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
        }
        return s;
    }

    actionTime(): number { return this.stats().bulk; }

    // --------------------------------------------------------------- levels

    enterLevel(depth: number) {
        if (this.level) this.leaveLevel();
        this.depth = depth;
        this.level = new Level(this.seed, depth);
        this.stationVisited = false;
        const n = this.level.size;
        this.tileMap = Array.from({ length: n }, () => new Array(n).fill(-1));
        this.itemMap = Array.from({ length: n }, () => Array.from({ length: n }, () => [] as Item[]));
        this.scanTime = Array.from({ length: n }, () => new Array(n).fill(-1));
        this.lastScanPos = null;
        // The survey plate: the layout is known, but nothing is seen (scanTime
        // stays -1) until it's scanned.
        if (this.rules.surveyShowsMap) this.tileMap = this.level.tiles.map(col => col.slice());
        this.pos = new Vector(this.level.landing.x, this.level.landing.y);
        this.seeOwnTile();
        this.levels.push({ depth, arrived: this.time, left: -1, explored: 0, taken: 0, leftBehind: 0, seenLeftBehind: 0, energyIn: this.energy });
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
            lastHit: null,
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
            landing: { x: this.level.landing.x, y: this.level.landing.y },
            // The Landing's survey plate shows where the shaft and Station are
            // (but not the way there).
            shaft: { x: this.level.shaft.x, y: this.level.shaft.y },
            station: this.level.station ? { x: this.level.station.x, y: this.level.station.y } : null,
            hasStation: this.level.hasStation,
            nextStation: this.nextStation,
            vault: this.vault,
            vaultWorth: this.wealth,
            rules: this.rules,
        });
    }

    // ---------------------------------------------------------------- turns

    /** Asks the program for an action and carries it out. */
    async step() {
        if (this.ended) return;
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
            case 'attack': return this.fail('attack', 'nothing there to attack');
            default: return this.fail(String(action.command), `unknown command "${action.command}"`);
        }
    }

    whyInvalid(raw: any): string {
        if (raw === null || raw === undefined) return 'run returned nothing (return an action, such as new Scan())';
        if (typeof raw !== 'object' || typeof raw.command !== 'string') return 'run must return an action, such as new Scan()';
        const needsTarget = raw.command === 'move';
        if (needsTarget && !(raw.target && Number.isFinite(raw.target.x) && Number.isFinite(raw.target.y))) return 'Move takes one position {x, y}';
        if (['take', 'drop', 'equip', 'unequip', 'send'].includes(raw.command) && typeof raw.item !== 'string') return `${raw.command} takes an item name`;
        return '';
    }

    /**
     * Spends the time and energy of an action that happened. On a Station the
     * battery charges and armor repairs over the same time.
     */
    spend(command: string, duration: number, energy: number, kind: keyof Expedition['energyUse']) {
        const charging = this.onStation;
        energy = Math.round(energy * this.drain);
        if (!charging && energy >= this.energy) {
            this.energyUse[kind] += this.energy;
            this.energy = 0;
            this.time += duration + 1;
            this.end('stranded');
            return false;
        }
        this.energyUse[kind] += energy;
        this.energy -= energy;
        if (charging) {
            const ticks = duration + 1;
            this.energy = Math.min(this.stats().maxEnergy, this.energy + this.rules.stationCharge * ticks);
            for (const item of this.items) {
                if (item.isEquipped && item.name === 'Armor') item.stats.armor = Math.min(60, item.stats.armor + Math.floor(ticks / this.rules.stationRepairInterval));
            }
        }
        this.time += duration + 1;
        this.failStreak = 0;
        this.lastAction = { command, status: 'done', reason: '', time: this.gameTime };
        if (this.time >= this.rules.duration) this.end('time');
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
        this.time += 1;
        if (this.energy <= 0) this.end('stranded');
        else if (this.failStreak >= this.rules.failLimit) this.end('halted');
        else if (this.time >= this.rules.duration) this.end('time');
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
        const diagonal = next.x !== this.pos.x && next.y !== this.pos.y;
        const duration = diagonal ? Math.round(this.actionTime() * 1.41) : this.actionTime();
        if (!this.spend('move', duration, duration, 'move')) return;
        this.pos = next;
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
        this.addLog('Scans the area');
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
        this.addLog(`Descends to Depth ${this.depth + 1}`);
        this.enterLevel(this.depth + 1);
    }

    doWait(action: Action) {
        const ticks = Math.round(Number(action.ticks));
        if (!(ticks >= 1 && ticks <= this.rules.maxWait)) return this.fail('wait', `Wait takes a number of ticks from 1 to ${this.rules.maxWait}`);
        const energy = Math.ceil(ticks / this.rules.waitTicksPerEnergy);
        const before = this.energy;
        if (!this.spend('wait', ticks - 1, energy, 'wait')) return;
        if (this.energy > before) this.addLog(`Charges for ${ticks} ticks (${this.energy})`);
        else this.addLog(`Waits for ${ticks} ticks`);
    }

    doSay(action: Action) {
        const text = typeof action.message === 'string' ? action.message.slice(0, 200) : '';
        if (!text) return this.fail('say', 'nothing to say');
        this.lastAction = { command: 'say', status: 'done', reason: '', time: this.gameTime };
        this.failStreak = 0;
        this.addLog(`Says: ${text}`);
        this.time += 1;
        if (this.time >= this.rules.duration) this.end('time');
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
            text = `Destroyed on Depth ${this.depth}${carrying}.`;
        }
        this.ended = { reason, text, time: this.time };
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
        const total = e.move + e.scan + e.descend + e.wait + e.items + e.failed || 1;
        const pct = (n: number) => `${Math.round(100 * n / total)}%`;
        lines.push(`Energy went on: walking ${pct(e.move)}, scanning ${pct(e.scan)}, descending ${pct(e.descend)}, items ${pct(e.items)}, waiting ${pct(e.wait)}${e.failed ? `, failed actions ${pct(e.failed)}` : ''}.`);
        const avg = this.levels.reduce((s, l) => s + l.explored, 0) / (this.levels.length || 1);
        const collected = this.levels.filter(l => l.taken > 0).map(l => `D${l.depth} (${l.taken})`);
        lines.push(`It saw ${Math.round(100 * avg)}% of each level on average, and collected loot on ${collected.length ? collected.join(', ') : 'no level'}.`);
        const leftSeen = this.levels.reduce((s, l) => s + l.seenLeftBehind, 0);
        if (leftSeen > 0) lines.push(`Loot it saw and left behind: ${leftSeen} worth.`);
        if (this.errors) lines.push(`Program errors: ${this.errors} (first: ${this.firstError}).`);

        let tip = '';
        const stretch = this.levels.filter(l => l.depth > this.depth - (this.depth % this.rules.stationEvery || this.rules.stationEvery));
        const thorough = stretch.length > 0 && stretch.reduce((s, l) => s + l.explored, 0) / stretch.length > 0.6;
        const carriedBulk = this.items.filter(i => !i.isEquipped).reduce((s, i) => s + i.stats.bulk, 0);
        if (this.ended?.reason === 'halted') tip = `Its program kept failing: "${this.lastFailure}". Check lastAction (me(myData).lastAction.reason) and the log.`;
        else if (this.errors > this.turns / 10) tip = `Many turns ended in a program error (first: ${this.firstError}). Each one wastes a tick and energy.`;
        else if (this.ended?.reason === 'stranded' && carriedBulk >= 6 && this.carriedWorth > 0) tip = `It ran flat carrying ${this.carriedWorth} worth (bulk ${carriedBulk}). Every item it carries makes each step cost more energy, until it's banked: is the loot worth carrying that far?`;
        else if (this.ended?.reason === 'stranded' && thorough) tip = 'It ran flat after exploring the last levels thoroughly. Exploring costs energy: shouldMoveOn(myData) says when to stop and head on.';
        else if (this.wealth === 0 && this.depth > this.rules.stationEvery) tip = 'It passed a Station but banked nothing. Loot only counts once it\'s banked: bank(myData) sends it up while on a Station.';
        else if (this.ended?.reason === 'stranded') tip = `Depth pressure ends every expedition: on Depth ${this.depth}, each action costs ${this.drain.toFixed(1)}× as much energy as on Depth 1. To get deeper, carry less bulk and reach each Station with energy to spare.`;
        else tip = 'Try another seed, or race this robot against an earlier version of itself.';
        return { lines, tip };
    }
}
