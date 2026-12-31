/**
 * One level of the dungeon, made from the expedition seed and its depth.
 */

interface TileType {
    name: string;
    key: string;
    transparent: boolean;
    stepCost: number;       // a step onto it takes this many times as long (Water: 2)
}

const TILES: TileType[] = [
    { name: 'Floor', key: '.', transparent: true, stepCost: 1 },
    { name: 'Wall', key: '#', transparent: false, stepCost: 1 },
    { name: 'Door', key: '+', transparent: false, stepCost: 1 },
    { name: 'Landing', key: '<', transparent: true, stepCost: 1 },
    { name: 'Shaft', key: '>', transparent: true, stepCost: 1 },
    { name: 'Station', key: 'S', transparent: true, stepCost: 1 },
    { name: 'Locked Door', key: '%', transparent: false, stepCost: 1 },
    { name: 'Shop', key: '$', transparent: true, stepCost: 1 },
    { name: 'Water', key: '~', transparent: true, stepCost: 2 },
    { name: 'Vent', key: '^', transparent: true, stepCost: 1 },
    { name: 'Charging Pad', key: '=', transparent: true, stepCost: 1 },
    { name: 'Twin Door', key: '&', transparent: false, stepCost: 1 },
];
const FLOOR = 0, WALL = 1, DOOR = 2, LANDING = 3, SHAFT = 4, STATION = 5, LOCKED = 6, SHOP = 7, WATER = 8, VENT = 9, PAD = 10, TWIN = 11;

/** The depth bands: 1 Upper Workings (1-5), 2 Flooded Vaults (6-10), 3 The Foundry (11-15), 4 Data Crypts (16-20), 5 The Deep (21+). */
const BANDS = ['', 'Upper Workings', 'Flooded Vaults', 'The Foundry', 'Data Crypts', 'The Deep'];
/** The band of a depth: Upper Workings 1-20, Flooded Vaults 21-25, The Foundry 26-30, Data Crypts 31-35, The Deep 36+. */
function bandOf(depth: number): number { return depth <= 20 ? 1 : Math.min(5, 1 + Math.ceil((depth - 20) / 5)); }

/** Whether a depth has a Station: every 5th level, and the extra ones (Depth 3). */
function isStationDepth(depth: number): boolean {
    return depth % DescentRules.stationEvery === 0 || DescentRules.extraStations.includes(depth);
}

/** The first Station level at or below a depth. */
function stationDepthFrom(depth: number): number {
    let d = Math.max(1, depth);
    while (!isStationDepth(d)) d++;
    return d;
}

/** The last Station level above a depth (0 if none). */
function stationDepthBefore(depth: number): number {
    let d = depth - 1;
    while (d > 0 && !isStationDepth(d)) d--;
    return d;
}

/** The Wardens guarding the Drop Shaft on a Station level: none above Depth 20, one on Depths 20-35, two (Echoes) from Depth 40. */
const WARDENS = ['The Foreman', 'The Teller', 'Crucible', 'The Archivist'];
function wardensFor(seed: number, depth: number): string[] {
    if (depth % DescentRules.stationEvery !== 0 || depth < DescentRules.firstWardenDepth) return [];
    const k = (depth - DescentRules.firstWardenDepth) / DescentRules.stationEvery + 1;
    if (k <= WARDENS.length) return [WARDENS[k - 1]];
    const random = mulberry32(levelSeed(seed, depth, 8000));
    const first = Math.floor(random() * WARDENS.length);
    const second = (first + 1 + Math.floor(random() * (WARDENS.length - 1))) % WARDENS.length;
    return [WARDENS[first], WARDENS[second]];
}

interface ShopOffer { name: string, price: number, count: number }

/** The depth of the Shop in the stretch of levels that holds `depth` (one per stretch, never on a Station level). */
function shopDepthIn(seed: number, depth: number): number {
    const r = DescentRules, every = r.shopEvery;
    const start = Math.floor((depth - 1) / every) * every;      // 0, 5, 10, ...
    // None above the Shops challenge; the first is on its depth.
    if (start + every < r.shopFrom) return -1;
    if (start < r.shopFrom) return r.shopFrom;
    const choices = every - r.shopFirst;                          // 2, 3 or 4 in a stretch of 5
    return start + r.shopFirst + (levelSeed(seed, start, 7000) % choices);
}

/** The depth of the next Shop at or below `depth`. */
function nextShopDepth(seed: number, depth: number): number {
    for (let d = depth; d < depth + 3 * DescentRules.shopEvery; d += DescentRules.shopEvery) {
        const here = shopDepthIn(seed, d);
        if (here >= depth) return here;
    }
    return -1;
}

/** What a Shop on this depth has for sale: always Repair Kits and Battery Cells, and a few kinds of gear and devices. */
function shopStock(depth: number, random: () => number): ShopOffer[] {
    const r = DescentRules;
    const price = (name: string) => Math.round(makeItem(name, depth).stats.worth * (name === 'Battery Cell' ? r.cellMarkup : r.buyMarkup));
    const stock: ShopOffer[] = [
        { name: 'Repair Kit', price: price('Repair Kit'), count: 3 },
        { name: 'Battery Cell', price: price('Battery Cell'), count: 4 },
    ];
    const kinds = [...GEAR, ...DEVICES].filter(k => (k.from || 1) <= depth + 2 && !stock.some(s => s.name === k.name) && k.name !== 'Keycard');
    for (let i = 0; i < r.shopRandomStock && kinds.length; i++) {
        const kind = kinds.splice(Math.floor(random() * kinds.length), 1)[0];
        stock.push({ name: kind.name, price: price(kind.name), count: 1 + Math.floor(random() * 2) });
    }
    return stock;
}

const TRAP_KINDS = [
    { name: 'Alarm', from: 2 },
    { name: 'Shock Plate', from: 2 },
    { name: 'Snare', from: 3 },
    { name: 'Pit', from: 4 },
];

interface Trap { x: number, y: number, kind: string, sprung: boolean }
interface SpecialRoom { kind: 'vault' | 'shrine' | 'turret' | 'nest' | 'lair' | 'twin', x1: number, y1: number, x2: number, y2: number }
const WALKABLE = ['Floor', 'Door', 'Landing', 'Shaft', 'Station', 'Shop', 'Water', 'Vent', 'Charging Pad'];

class Level {
    depth: number;
    size: number;
    tiles: number[][] = [];         // tiles[x][y]: an index into TILES
    mask: boolean[][] = [];         // see-through, for scans
    items: Item[][][] = [];         // items[x][y]
    landing = new Vector(0, 0);
    shaft = new Vector(0, 0);
    station: Vector | null = null;
    hasStation: boolean;
    traps: Trap[] = [];             // hidden until found
    mines: Vector[] = [];           // laid by the robot
    guards: Vector[] = [];          // where Sentry Turrets guard a turret room
    rooms: SpecialRoom[] = [];      // vaults, shrines and turret rooms
    seed = 0;
    hasShop: boolean;
    shop: Vector | null = null;
    stock: ShopOffer[] = [];
    band: number;
    padCharge = new Map<string, number>();   // energy left in each Charging Pad, by "x,y"
    nests: Vector[] = [];           // where a Brood Mother sits
    wardens: string[] = [];         // the Wardens guarding the Drop Shaft (Station levels)
    lair: Vector[] = [];            // the tiles around the Drop Shaft a Warden guards
    pedestals: Vector[] = [];       // where the Archivist moves between
    twinDoor: Vector | null = null; // the door two robots open together (expedition teams only)
    private dug: any[] = [];        // every room, as it was dug
    landingRoom: { left: number, right: number, top: number, bottom: number } | null = null;
    cache: { pos: Vector, item: Item }[] = [];   // the supply cache (Depth 5 and Depth 15)

    constructor(seed: number, depth: number) {
        this.depth = depth;
        this.size = DescentRules.mapSize;
        this.hasStation = isStationDepth(depth);
        this.hasShop = !this.hasStation && shopDepthIn(seed, depth) === depth;
        this.band = bandOf(depth);
        this.wardens = wardensFor(seed, depth);
        // Almost every attempt works; a level whose stairs end up too close
        // together is made again from the next attempt's seed.
        for (let attempt = 0; attempt < 50; attempt++) {
            if (this.generate(levelSeed(seed, depth, attempt))) { this.seed = levelSeed(seed, depth, attempt); return; }
        }
        throw new Error(`couldn't make level ${depth}`);
    }

    isWalkable(x: number, y: number): boolean {
        return x >= 0 && y >= 0 && x < this.size && y < this.size && WALKABLE.includes(TILES[this.tiles[x][y]].name);
    }

    /** Walking steps (diagonals 1.41) from `from` to every tile. */
    distancesFrom(from: Vector): number[][] {
        const n = this.size;
        const dist: number[][] = Array.from({ length: n }, () => new Array(n).fill(Infinity));
        dist[from.x][from.y] = 0;
        // Few enough tiles that a simple scan for the nearest open tile will do.
        const done: boolean[][] = Array.from({ length: n }, () => new Array(n).fill(false));
        for (;;) {
            let bx = -1, by = -1, best = Infinity;
            for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) {
                if (!done[x][y] && dist[x][y] < best) { best = dist[x][y]; bx = x; by = y; }
            }
            if (bx < 0) return dist;
            done[bx][by] = true;
            for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
                const x = bx + dx, y = by + dy;
                if ((dx || dy) && this.isWalkable(x, y)) {
                    const d = best + (dx && dy ? 1.41 : 1);
                    if (d < dist[x][y]) dist[x][y] = d;
                }
            }
        }
    }

    private generate(seed: number): boolean {
        rng.setSeed(seed);
        const random = () => rng.getUniform();
        const n = this.size;
        const sketch: string[][] = Array.from({ length: n }, () => new Array(n).fill('#'));
        const digger = new Digger(n, n, { dugPercentage: 0.32, roomWidth: [3, 8], roomHeight: [3, 6] });
        digger.create((x: number, y: number, wall: number) => { sketch[x][y] = wall ? '#' : '.'; });
        const rooms = digger.getRooms();
        this.dug = rooms;
        for (const room of rooms) room.getDoors((x: number, y: number) => { sketch[x][y] = '+'; });

        this.tiles = sketch.map(col => col.map(key => TILES.findIndex(t => t.key === key)));
        this.items = Array.from({ length: n }, () => Array.from({ length: n }, () => [] as Item[]));

        // The Landing is in the middle of a room.
        const room = rooms[Math.floor(random() * rooms.length)];
        this.landingRoom = { left: room.getLeft(), right: room.getRight(), top: room.getTop(), bottom: room.getBottom() };
        const [cx, cy] = room.getCenter();
        this.landing = new Vector(cx, cy);
        if (!this.isWalkable(cx, cy)) return false;
        this.tiles[cx][cy] = LANDING;

        // The Drop Shaft: on open floor, a good walk from the Landing.
        const fromLanding = this.distancesFrom(this.landing);
        const floor: Vector[] = [];
        for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) {
            if (this.tiles[x][y] === FLOOR && Number.isFinite(fromLanding[x][y])) floor.push(new Vector(x, y));
        }
        const farthest = Math.max(...floor.map(p => fromLanding[p.x][p.y]));
        const minimum = Math.max(DescentRules.minShaftDistance, 0.65 * farthest);
        const far = floor.filter(p => fromLanding[p.x][p.y] >= minimum);
        if (far.length === 0) return false;
        this.shaft = far[Math.floor(random() * far.length)];
        this.tiles[this.shaft.x][this.shaft.y] = SHAFT;

        // A Station, on every 5th level: about halfway between the two.
        if (this.hasStation) {
            const fromShaft = this.distancesFrom(this.shaft);
            const middle = floor.filter(p => !p.isEqualTo(this.shaft) && fromLanding[p.x][p.y] >= 8 && fromShaft[p.x][p.y] >= 8)
                .map(p => ({ p, off: Math.abs(fromLanding[p.x][p.y] - fromShaft[p.x][p.y]) + 3 * random() }))
                .sort((a, b) => a.off - b.off);
            if (middle.length === 0) return false;
            this.station = middle[0].p;
            this.tiles[this.station.x][this.station.y] = STATION;
        }

        // A Shop, in the middle of a room of its own, away from the Landing.
        if (this.hasShop) {
            const fromShaft = this.distancesFrom(this.shaft);
            const inside = (room: any, p: Vector) => p.x >= room.getLeft() && p.x <= room.getRight() && p.y >= room.getTop() && p.y <= room.getBottom();
            const centres = rooms.filter((room: any) => !inside(room, this.landing) && !inside(room, this.shaft) && !(this.station && inside(room, this.station)))
                .map((room: any) => { const [x, y] = room.getCenter(); return new Vector(x, y); })
                .filter((p: Vector) => this.tiles[p.x][p.y] === FLOOR && fromLanding[p.x][p.y] >= 6 && Number.isFinite(fromLanding[p.x][p.y]) && fromShaft[p.x][p.y] >= 3);
            if (centres.length === 0) return false;
            this.shop = centres[Math.floor(random() * centres.length)];
            this.tiles[this.shop.x][this.shop.y] = SHOP;
            this.stock = shopStock(this.depth, random);
        }

        this.addHazards(rooms, random, fromLanding);

        // Loot, on open floor (never on the special tiles).
        const spots = floor.filter(p => this.tiles[p.x][p.y] === FLOOR);
        const usual = Math.min(DescentRules.itemsMax, DescentRules.itemsPerLevel + Math.floor(DescentRules.itemsPerDepth * (this.depth - 1)));
        const count = this.hasStation ? Math.round(usual * DescentRules.stationLoot) : usual;
        // (All of the usual loot is drawn, so the rest of the level is the same however much of it is placed.)
        for (let i = 0; i < usual && spots.length > 0; i++) {
            const k = Math.floor(random() * spots.length);
            const spot = spots.splice(k, 1)[0];
            const item = randomItem(this.depth, random);
            if (i < count) this.items[spot.x][spot.y].push(item);
        }

        this.addRooms(rooms, random);
        this.addTraps(random);
        if (this.depth === DescentRules.cacheDepth) this.addCache(seed, DescentRules.cacheItems);
        if (this.depth === DescentRules.gearCacheDepth) this.addCache(seed, DescentRules.gearCacheItems);
        this.mask = this.tiles.map(col => col.map(t => TILES[t].transparent));
        return true;
    }

    /**
     * The band's terrain: pools of Water (Flooded Vaults), Vents and Charging
     * Pads (the Foundry), all of them in The Deep. On a Station level, the
     * Warden's lair around the Drop Shaft (flooded for the Teller).
     */
    private addHazards(rooms: any[], random: () => number, fromLanding: number[][]) {
        const r = DescentRules, band = this.band;
        const n = this.size;
        const special = (p: Vector) => [this.landing, this.shaft, this.station, this.shop].some(q => q && q.isEqualTo(p));
        const inside = (room: any, p: Vector) => p.x >= room.getLeft() && p.x <= room.getRight() && p.y >= room.getTop() && p.y <= room.getBottom();
        const open = (p: Vector) => this.tiles[p.x][p.y] === FLOOR && !special(p);
        if (this.wardens.length) {
            const fromShaft = this.distancesFrom(this.shaft);
            for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) {
                if (fromShaft[x][y] <= r.lairRadius && this.isWalkable(x, y) && !special(new Vector(x, y))) this.lair.push(new Vector(x, y));
            }
            if (this.wardens.includes('The Teller')) for (const p of this.lair) if (open(p) && random() < 0.7) this.tiles[p.x][p.y] = WATER;
            const spots = this.lair.filter(p => this.tiles[p.x][p.y] === FLOOR && p.getDistanceTo(this.shaft) >= 2);
            for (let i = 0; i < 3 && spots.length; i++) this.pedestals.push(spots.splice(Math.floor(random() * spots.length), 1)[0]);
        }
        const lairs = new Set(this.lair.map(p => `${p.x},${p.y}`));
        const free = (p: Vector) => open(p) && !lairs.has(`${p.x},${p.y}`) && fromLanding[p.x][p.y] >= 3;
        if (this.depth >= r.waterFrom) {
            // Pools: a few rooms, mostly flooded (most in the Flooded Vaults and The Deep).
            const pools = rooms.filter(room => ![this.landing, this.shaft, this.station, this.shop].some(q => q && inside(room, q)));
            const count = band === 2 || band === 5 ? r.poolsPerLevel : 1;
            for (let i = 0; i < count && pools.length; i++) {
                const room = pools.splice(Math.floor(random() * pools.length), 1)[0];
                for (let x = room.getLeft(); x <= room.getRight(); x++) for (let y = room.getTop(); y <= room.getBottom(); y++) {
                    const p = new Vector(x, y);
                    if (free(p) && random() < 0.75) this.tiles[x][y] = WATER;
                }
            }
        }
        if (this.depth >= r.ventsFrom) {
            const spots: Vector[] = [];
            for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) if (free(new Vector(x, y)) && fromLanding[x][y] >= 5) spots.push(new Vector(x, y));
            const vents = band === 3 || band === 5 ? r.ventsPerLevel + Math.floor(this.depth / 4) : 2;
            for (let i = 0; i < vents && spots.length; i++) { const p = spots.splice(Math.floor(random() * spots.length), 1)[0]; this.tiles[p.x][p.y] = VENT; }
            for (let i = 0; i < r.padsPerLevel && spots.length; i++) {
                const p = spots.splice(Math.floor(random() * spots.length), 1)[0];
                this.tiles[p.x][p.y] = PAD;
                this.padCharge.set(`${p.x},${p.y}`, r.padCapacity);
            }
        }
    }

    trapAt(x: number, y: number): Trap | null {
        return this.traps.find(t => t.x === x && t.y === y && !t.sprung) || null;
    }

    /** Special rooms: a vault behind a Locked Door (its Keycard is elsewhere on the level), a shrine, a turret room. */
    private addRooms(rooms: any[], random: () => number) {
        const r = DescentRules;
        const inside = (room: any, p: Vector) => p.x >= room.getLeft() && p.x <= room.getRight() && p.y >= room.getTop() && p.y <= room.getBottom();
        const special = [this.landing, this.shaft, ...(this.station ? [this.station] : []), ...(this.shop ? [this.shop] : []), ...this.lair];
        const free = rooms.filter(room => !special.some(p => inside(room, p)));
        const pick = () => free.length ? free.splice(Math.floor(random() * free.length), 1)[0] : null;
        const tilesOf = (room: any) => {
            const out: Vector[] = [];
            for (let x = room.getLeft(); x <= room.getRight(); x++) for (let y = room.getTop(); y <= room.getBottom(); y++) if (this.tiles[x][y] === FLOOR) out.push(new Vector(x, y));
            return out;
        };
        const record = (kind: SpecialRoom['kind'], room: any) => this.rooms.push({ kind, x1: room.getLeft(), y1: room.getTop(), x2: room.getRight(), y2: room.getBottom() });

        if (this.depth >= r.vaultFrom && random() < (this.band >= 4 ? r.cryptVaultChance : r.vaultChance)) {
            // A room with a single door, which is locked.
            const candidates = free.filter(room => { let n = 0; room.getDoors(() => n++); return n === 1 && tilesOf(room).length >= 6; });
            if (candidates.length) {
                const room = candidates[Math.floor(random() * candidates.length)];
                let door: Vector | null = null;
                room.getDoors((x: number, y: number) => { door = new Vector(x, y); });
                const d = door as Vector | null;
                if (d && this.tiles[d.x][d.y] === DOOR) {
                    this.tiles[d.x][d.y] = LOCKED;
                    const reach = this.distancesFrom(this.landing);
                    const sealed = tilesOf(room).every(p => !Number.isFinite(reach[p.x][p.y]))
                        && Number.isFinite(reach[this.shaft.x][this.shaft.y]) && (!this.station || Number.isFinite(reach[this.station.x][this.station.y]));
                    // Its Keycard: somewhere the robot can reach, away from the Landing.
                    const spots: Vector[] = [];
                    for (let x = 0; x < this.size; x++) for (let y = 0; y < this.size; y++) {
                        if (this.tiles[x][y] === FLOOR && Number.isFinite(reach[x][y]) && reach[x][y] >= 5 && this.items[x][y].length === 0) spots.push(new Vector(x, y));
                    }
                    if (!sealed || spots.length === 0) this.tiles[d.x][d.y] = DOOR;
                    else {
                        free.splice(free.indexOf(room), 1);
                        record('vault', room);
                        const inRoom = tilesOf(room);
                        const count = 2 + Math.floor(this.depth / 5);
                        for (let i = 0; i < count && inRoom.length; i++) {
                            const spot = inRoom.splice(Math.floor(random() * inRoom.length), 1)[0];
                            const a = randomItem(this.depth, random), b = randomItem(this.depth, random);
                            this.items[spot.x][spot.y].push(a.stats.worth >= b.stats.worth ? a : b);
                        }
                        const k = spots[Math.floor(random() * spots.length)];
                        this.items[k.x][k.y].push(makeItem('Keycard', this.depth));
                    }
                }
            }
        }
        if (this.depth >= r.shrineFrom && random() < r.shrineChance) {
            const room = pick();
            if (room) {
                const [cx, cy] = room.getCenter();
                if (this.tiles[cx][cy] === FLOOR) {
                    record('shrine', room);
                    this.items[cx][cy] = [randomDevice(this.depth, random)];
                    // Often trapped: traps beside the pedestal.
                    const around = tilesOf(room).filter(p => !(p.x === cx && p.y === cy) && Math.abs(p.x - cx) <= 1 && Math.abs(p.y - cy) <= 1);
                    for (let i = 0; i < 2 && around.length; i++) {
                        const p = around.splice(Math.floor(random() * around.length), 1)[0];
                        this.traps.push({ x: p.x, y: p.y, kind: this.trapKind(random), sprung: false });
                    }
                }
            }
        }
        this.addNest(free, random, tilesOf, record);
        if (this.depth >= r.turretRoomFrom && random() < r.turretRoomChance) {
            const room = pick();
            const fromLanding = this.distancesFrom(this.landing);
            const spots = room ? tilesOf(room).filter(p => this.items[p.x][p.y].length === 0 && fromLanding[p.x][p.y] >= r.monsterSafeDistance) : [];
            if (room && spots.length >= 3) {
                record('turret', room);
                const guard = spots.splice(Math.floor(random() * spots.length), 1)[0];
                this.guards.push(guard);
                for (let i = 0; i < 2; i++) {
                    const p = spots.splice(Math.floor(random() * spots.length), 1)[0];
                    this.items[p.x][p.y].push(randomTreasure(this.depth, random));
                }
            }
        }
    }

    /** A nest: a Brood Mother's room (from rules.nestFrom). */
    private addNest(free: any[], random: () => number, tilesOf: (room: any) => Vector[], record: (kind: SpecialRoom['kind'], room: any) => void) {
        const r = DescentRules;
        if (this.depth < r.nestFrom || random() >= r.nestChance || free.length === 0) return;
        const fromLanding = this.distancesFrom(this.landing);
        const rooms = free.filter(room => tilesOf(room).length >= 6);
        if (!rooms.length) return;
        const room = rooms[Math.floor(random() * rooms.length)];
        const [cx, cy] = room.getCenter();
        if (this.tiles[cx][cy] !== FLOOR || this.items[cx][cy].length || fromLanding[cx][cy] < r.monsterSafeDistance) return;
        free.splice(free.indexOf(room), 1);
        record('nest', room);
        this.nests.push(new Vector(cx, cy));
    }

    private trapKind(random: () => number): string {
        const kinds = TRAP_KINDS.filter(k => k.from <= this.depth);
        return kinds[Math.floor(random() * kinds.length)].name;
    }

    /** Hidden traps on open floor, away from the Landing, never on loot or special tiles. */
    private addTraps(random: () => number) {
        const r = DescentRules;
        if (this.depth < r.trapsFrom) return;
        const count = Math.min(r.trapsMax, r.trapsPerLevel + Math.floor(this.depth / r.trapEvery)) + (this.band >= 4 ? r.cryptExtraTraps : 0);
        const fromLanding = this.distancesFrom(this.landing);
        const spots: Vector[] = [];
        for (let x = 0; x < this.size; x++) for (let y = 0; y < this.size; y++) {
            if (this.tiles[x][y] === FLOOR && fromLanding[x][y] >= 4 && Number.isFinite(fromLanding[x][y]) && this.items[x][y].length === 0
                && !this.traps.some(t => t.x === x && t.y === y) && !this.guards.some(g => g.x === x && g.y === y)
                && !this.nests.some(g => g.x === x && g.y === y) && !this.pedestals.some(g => g.x === x && g.y === y)) spots.push(new Vector(x, y));
        }
        for (let i = 0; i < count && spots.length; i++) {
            const p = spots.splice(Math.floor(random() * spots.length), 1)[0];
            this.traps.push({ x: p.x, y: p.y, kind: this.trapKind(random), sprung: false });
        }
    }

    /**
     * The supply cache: the robot's Blaster, Armor and shield, each on its own
     * tile in the Landing's room, so a scan from the Landing shows them. It
     * has its own random numbers, so the rest of the level is as it was.
     */
    private addCache(seed: number, names: string[]) {
        const random = mulberry32(levelSeed(seed, this.depth, 9000));
        const r = this.landingRoom!;
        const spots: Vector[] = [];
        for (let x = r.left; x <= r.right; x++) for (let y = r.top; y <= r.bottom; y++) {
            if (this.tiles[x][y] === FLOOR && !this.trapAt(x, y)) spots.push(new Vector(x, y));
        }
        // Away from the Landing where the room allows: a few steps to walk.
        spots.sort((a, b) => b.getDistanceTo(this.landing) - a.getDistanceTo(this.landing));
        const far = spots.slice(0, Math.max(names.length, Math.ceil(spots.length / 2)));
        for (const name of names) {
            if (far.length === 0) break;
            const p = far.splice(Math.floor(random() * far.length), 1)[0];
            const item = makeItem(name, 0);
            this.items[p.x][p.y].unshift(item);
            this.cache.push({ pos: p, item });
        }
    }

    /**
     * For an expedition team: a treasure room behind a Twin Door, which opens
     * when two robots stand next to it. Added to the finished level with its own
     * random numbers, so the level is otherwise as it is for everyone else, and
     * only to a room nothing else depends on: the way down never needs it.
     */
    addTwinVault() {
        const r = DescentRules;
        const random = mulberry32((this.seed ^ 0x2f6e2b1) >>> 0);
        if (this.depth < r.twinFrom || random() >= r.twinChance) return;
        const n = this.size;
        const inside = (room: any, p: { x: number, y: number }) => p.x >= room.getLeft() && p.x <= room.getRight() && p.y >= room.getTop() && p.y <= room.getBottom();
        const keep = [this.landing, this.shaft, this.station, this.shop, ...this.lair, ...this.guards, ...this.nests, ...this.pedestals, ...this.traps].filter(p => p) as { x: number, y: number }[];
        const before = this.distancesFrom(this.landing);
        const rooms = this.dug.filter(room => !keep.some(p => inside(room, p)));
        while (rooms.length) {
            const room = rooms.splice(Math.floor(random() * rooms.length), 1)[0];
            const doors: Vector[] = [];
            room.getDoors((x: number, y: number) => { doors.push(new Vector(x, y)); });
            if (doors.length !== 1 || this.tiles[doors[0].x][doors[0].y] !== DOOR || !Number.isFinite(before[doors[0].x][doors[0].y])) continue;
            const spots: Vector[] = [];
            let keycard = false;
            for (let x = room.getLeft(); x <= room.getRight(); x++) for (let y = room.getTop(); y <= room.getBottom(); y++) {
                if (this.tiles[x][y] === FLOOR && !this.items[x][y].length) spots.push(new Vector(x, y));
                if (this.items[x][y].some(i => i.name === 'Keycard')) keycard = true;
            }
            if (keycard || spots.length < 6) continue;
            const door = doors[0];
            this.tiles[door.x][door.y] = TWIN;
            // It must close off that room, and nothing but that room.
            const after = this.distancesFrom(this.landing);
            let only = true;
            for (let x = 0; x < n && only; x++) for (let y = 0; y < n && only; y++) {
                if (!Number.isFinite(before[x][y]) || (x === door.x && y === door.y)) continue;
                only = Number.isFinite(after[x][y]) !== inside(room, { x, y });
            }
            if (!only) { this.tiles[door.x][door.y] = DOOR; continue; }
            this.twinDoor = door;
            this.rooms.push({ kind: 'twin', x1: room.getLeft(), y1: room.getTop(), x2: room.getRight(), y2: room.getBottom() });
            const count = r.twinItems + Math.floor(this.depth / r.twinItemsEvery);
            for (let i = 0; i < count && spots.length; i++) {
                const spot = spots.splice(Math.floor(random() * spots.length), 1)[0];
                const a = randomTreasure(this.depth, random), b = randomTreasure(this.depth, random);
                this.items[spot.x][spot.y].push(a.stats.worth >= b.stats.worth ? a : b);
            }
            return;
        }
    }

    /** True for an item of the supply cache (or a copy of one). */
    isCacheItem(item: Item): boolean { return this.cache.some(c => c.item === item); }

    /** In a shared dungeon: a copy of the supply cache for each robot after the first, on the same tiles. */
    copyCache(copies: number) {
        for (const c of [...this.cache]) {
            for (let k = 0; k < copies; k++) {
                const item = makeItem(c.item.name, 0);
                this.items[c.pos.x][c.pos.y].push(item);
                this.cache.push({ pos: c.pos, item });
            }
        }
    }

    /** Where a robot that falls down a Pit from the level above lands: open floor the Landing can reach. */
    pitLanding(): Vector {
        const random = mulberry32(this.seed ^ 0x5bd1e995);
        const reach = this.distancesFrom(this.landing);
        const spots: Vector[] = [];
        for (let x = 0; x < this.size; x++) for (let y = 0; y < this.size; y++) {
            if (this.tiles[x][y] === FLOOR && Number.isFinite(reach[x][y]) && !this.trapAt(x, y)) spots.push(new Vector(x, y));
        }
        return spots.length ? spots[Math.floor(random() * spots.length)] : new Vector(this.landing.x, this.landing.y);
    }

    /** The level as text, one row per line (for tests and logs). */
    toText(): string {
        const rows: string[] = [];
        for (let y = 0; y < this.size; y++) {
            let row = '';
            for (let x = 0; x < this.size; x++) row += this.trapAt(x, y) ? '!' : this.items[x][y].length && this.tiles[x][y] === FLOOR ? '*' : TILES[this.tiles[x][y]].key;
            rows.push(row);
        }
        return rows.join('\n');
    }
}
