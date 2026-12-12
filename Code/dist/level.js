"use strict";
/**
 * One level of the dungeon, made from the expedition seed and its depth.
 */
const TILES = [
    { name: 'Floor', key: '.', transparent: true },
    { name: 'Wall', key: '#', transparent: false },
    { name: 'Door', key: '+', transparent: false },
    { name: 'Landing', key: '<', transparent: true },
    { name: 'Shaft', key: '>', transparent: true },
    { name: 'Station', key: 'S', transparent: true },
];
const FLOOR = 0, WALL = 1, DOOR = 2, LANDING = 3, SHAFT = 4, STATION = 5;
const WALKABLE = ['Floor', 'Door', 'Landing', 'Shaft', 'Station'];
class Level {
    depth;
    size;
    tiles = []; // tiles[x][y]: an index into TILES
    mask = []; // see-through, for scans
    items = []; // items[x][y]
    landing = new Vector(0, 0);
    shaft = new Vector(0, 0);
    station = null;
    hasStation;
    constructor(seed, depth) {
        this.depth = depth;
        this.size = DescentRules.mapSize;
        this.hasStation = depth % DescentRules.stationEvery === 0;
        // Almost every attempt works; a level whose stairs end up too close
        // together is made again from the next attempt's seed.
        for (let attempt = 0; attempt < 50; attempt++) {
            if (this.generate(levelSeed(seed, depth, attempt)))
                return;
        }
        throw new Error(`couldn't make level ${depth}`);
    }
    isWalkable(x, y) {
        return x >= 0 && y >= 0 && x < this.size && y < this.size && WALKABLE.includes(TILES[this.tiles[x][y]].name);
    }
    /** Walking steps (diagonals 1.41) from `from` to every tile. */
    distancesFrom(from) {
        const n = this.size;
        const dist = Array.from({ length: n }, () => new Array(n).fill(Infinity));
        dist[from.x][from.y] = 0;
        // Few enough tiles that a simple scan for the nearest open tile will do.
        const done = Array.from({ length: n }, () => new Array(n).fill(false));
        for (;;) {
            let bx = -1, by = -1, best = Infinity;
            for (let x = 0; x < n; x++)
                for (let y = 0; y < n; y++) {
                    if (!done[x][y] && dist[x][y] < best) {
                        best = dist[x][y];
                        bx = x;
                        by = y;
                    }
                }
            if (bx < 0)
                return dist;
            done[bx][by] = true;
            for (let dx = -1; dx <= 1; dx++)
                for (let dy = -1; dy <= 1; dy++) {
                    const x = bx + dx, y = by + dy;
                    if ((dx || dy) && this.isWalkable(x, y)) {
                        const d = best + (dx && dy ? 1.41 : 1);
                        if (d < dist[x][y])
                            dist[x][y] = d;
                    }
                }
        }
    }
    generate(seed) {
        rng.setSeed(seed);
        const random = () => rng.getUniform();
        const n = this.size;
        const sketch = Array.from({ length: n }, () => new Array(n).fill('#'));
        const digger = new Digger(n, n, { dugPercentage: 0.32, roomWidth: [3, 8], roomHeight: [3, 6] });
        digger.create((x, y, wall) => { sketch[x][y] = wall ? '#' : '.'; });
        const rooms = digger.getRooms();
        for (const room of rooms)
            room.getDoors((x, y) => { sketch[x][y] = '+'; });
        this.tiles = sketch.map(col => col.map(key => TILES.findIndex(t => t.key === key)));
        this.items = Array.from({ length: n }, () => Array.from({ length: n }, () => []));
        // The Landing is in the middle of a room.
        const room = rooms[Math.floor(random() * rooms.length)];
        const [cx, cy] = room.getCenter();
        this.landing = new Vector(cx, cy);
        if (!this.isWalkable(cx, cy))
            return false;
        this.tiles[cx][cy] = LANDING;
        // The Drop Shaft: on open floor, a good walk from the Landing.
        const fromLanding = this.distancesFrom(this.landing);
        const floor = [];
        for (let x = 0; x < n; x++)
            for (let y = 0; y < n; y++) {
                if (this.tiles[x][y] === FLOOR && Number.isFinite(fromLanding[x][y]))
                    floor.push(new Vector(x, y));
            }
        const farthest = Math.max(...floor.map(p => fromLanding[p.x][p.y]));
        const minimum = Math.max(DescentRules.minShaftDistance, 0.65 * farthest);
        const far = floor.filter(p => fromLanding[p.x][p.y] >= minimum);
        if (far.length === 0)
            return false;
        this.shaft = far[Math.floor(random() * far.length)];
        this.tiles[this.shaft.x][this.shaft.y] = SHAFT;
        // A Station, on every 5th level: about halfway between the two.
        if (this.hasStation) {
            const fromShaft = this.distancesFrom(this.shaft);
            const middle = floor.filter(p => !p.isEqualTo(this.shaft) && fromLanding[p.x][p.y] >= 8 && fromShaft[p.x][p.y] >= 8)
                .map(p => ({ p, off: Math.abs(fromLanding[p.x][p.y] - fromShaft[p.x][p.y]) + 3 * random() }))
                .sort((a, b) => a.off - b.off);
            if (middle.length === 0)
                return false;
            this.station = middle[0].p;
            this.tiles[this.station.x][this.station.y] = STATION;
        }
        // Loot, on open floor (never on the special tiles).
        const spots = floor.filter(p => this.tiles[p.x][p.y] === FLOOR);
        const count = DescentRules.itemsPerLevel + Math.floor(this.depth / 2);
        for (let i = 0; i < count && spots.length > 0; i++) {
            const k = Math.floor(random() * spots.length);
            const spot = spots.splice(k, 1)[0];
            this.items[spot.x][spot.y].push(randomItem(this.depth, random));
        }
        this.mask = this.tiles.map(col => col.map(t => TILES[t].transparent));
        return true;
    }
    /** The level as text, one row per line (for tests and logs). */
    toText() {
        const rows = [];
        for (let y = 0; y < this.size; y++) {
            let row = '';
            for (let x = 0; x < this.size; x++)
                row += this.items[x][y].length && this.tiles[x][y] === FLOOR ? '*' : TILES[this.tiles[x][y]].key;
            rows.push(row);
        }
        return rows.join('\n');
    }
}
