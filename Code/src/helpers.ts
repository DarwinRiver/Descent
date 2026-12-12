/**
 * Helpers that robot programs can use. They are copied into each program's
 * sandbox (as source), so each must only use its arguments, the other
 * helpers, Vector and the action classes. They only use what the robot
 * knows (myData), and take no game time.
 *
 * The path and map helpers are Advolition's; the energy and Station helpers
 * are new in Descent.
 */

// Throws a clear error when a helper is given the wrong kind of argument.
function checkArg(ok: any, helper: string, what: string, got: any) {
    if (ok) return;
    let shown: string;
    try { shown = typeof got == 'string' ? `"${got.slice(0, 40)}"` : typeof got == 'object' && got !== null ? JSON.stringify(got).slice(0, 40) : String(got); } catch (e) { shown = typeof got; }
    throw new Error(`${helper}: expected ${what}, got ${shown}`);
}

function isPos(p: any): boolean {
    return !!p && typeof p.x == 'number' && typeof p.y == 'number';
}

// ------------------------------------------------------------- your robot

/** Your own robot's data: its pos, stats, items and so on. */
function me(myData: any) { return myData.robots[myData.myID]; }

/** The tile your robot is on. */
function here(myData: any): Vector { const p = me(myData).pos; return new Vector(p.x, p.y); }

/** True if a and b are the same tile. */
function samePlace(a: any, b: any): boolean {
    return isPos(a) && isPos(b) && Math.round(a.x) == Math.round(b.x) && Math.round(a.y) == Math.round(b.y);
}

/** The first item you carry with this name, or null. */
function itemNamed(myData: any, name: string) {
    return me(myData).items.find((item: any) => item.name == name) || null;
}

/** The items your map shows on a tile (your own tile if `pos` is left out). */
function itemsHere(myData: any, pos?: any): any[] {
    const p = pos || me(myData).pos;
    return myData.itemMap[Math.round(p.x)][Math.round(p.y)];
}

/** The items you carry but haven't equipped: your loot. */
function lootItems(myData: any): any[] { return me(myData).items.filter((item: any) => !item.isEquipped); }

/** The total worth of your loot. */
function carriedWorth(myData: any): number { return lootItems(myData).reduce((sum: number, item: any) => sum + item.stats.worth, 0); }

/** True if you're standing on this level's Station. */
function onStation(myData: any): boolean { return !!myData.station && samePlace(myData.station, me(myData).pos); }

/** This level's Drop Shaft, if you've seen it, else null. */
function wayDown(myData: any) { return myData.shaft ? new Vector(myData.shaft.x, myData.shaft.y) : null; }

// ----------------------------------------------------------- getting around

/** True if you've scanned the tile at x, y and can walk on it. */
function canWalk(myData: any, x: number, y: number): boolean {
    if (x < 0 || y < 0 || x >= myData.mapSize.x || y >= myData.mapSize.y) return false;
    const tile = myData.tileMap[x][y];
    if (tile < 0) return false;
    return me(myData).stats.permissiveTerrain.includes(myData.tiles[tile].name);
}

/**
 * Walking distances (a diagonal step counts 1.41) from `from` to every tile,
 * as distances[x][y], over tiles you know (and unscanned ones too, if
 * allowUnknown, each counting unknownCost steps). Infinity where there's no
 * known route.
 */
function distanceMap(myData: any, from: any, allowUnknown: boolean = false, unknownCost: number = 1): number[][] {
    checkArg(isPos(from), 'distanceMap', 'a position {x, y}', from);
    const width = myData.mapSize.x, height = myData.mapSize.y;
    const terrain = me(myData).stats.permissiveTerrain;
    const open = (x: number, y: number) => {
        const tile = myData.tileMap[x][y];
        if (tile < 0) return allowUnknown;
        return terrain.includes(myData.tiles[tile].name);
    };
    const dist: number[][] = [];
    for (let x = 0; x < width; x++) dist.push(new Array(height).fill(Infinity));
    const sx = Math.round(from.x), sy = Math.round(from.y);
    if (sx < 0 || sy < 0 || sx >= width || sy >= height) return dist;
    dist[sx][sy] = 0;
    // Dijkstra with a small binary heap.
    const heap: number[][] = [[0, sx, sy]];
    const push = (item: number[]) => {
        heap.push(item);
        let i = heap.length - 1;
        while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; }
    };
    const pop = () => {
        const top = heap[0], last = heap.pop()!;
        if (heap.length > 0) {
            heap[0] = last;
            let i = 0;
            for (;;) {
                const l = 2 * i + 1, r = l + 1;
                let m = i;
                if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
                if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
                if (m == i) break;
                [heap[m], heap[i]] = [heap[i], heap[m]]; i = m;
            }
        }
        return top;
    };
    while (heap.length > 0) {
        const [d, cx, cy] = pop();
        if (d > dist[cx][cy]) continue;
        for (let dx = -1; dx <= 1; dx++) {
            for (let dy = -1; dy <= 1; dy++) {
                const x = cx + dx, y = cy + dy;
                if ((dx == 0 && dy == 0) || x < 0 || y < 0 || x >= width || y >= height || !open(x, y)) continue;
                const nd = d + ((dx != 0 && dy != 0) ? 1.41 : 1) * (myData.tileMap[x][y] < 0 ? unknownCost : 1);
                if (nd < dist[x][y] - 1e-9) { dist[x][y] = nd; push([nd, x, y]); }
            }
        }
    }
    return dist;
}

/**
 * The quickest walking route from your robot to `target`, as a list of steps
 * (not including your own tile), using what you know of the map. Empty if
 * there's no known route. Unscanned tiles are avoided unless allowUnknown.
 */
function findPath(myData: any, target: any, allowUnknown: boolean = false): Vector[] {
    checkArg(isPos(target), 'findPath', 'a position {x, y} to go to', target);
    const width = myData.mapSize.x, height = myData.mapSize.y;
    const tx = Math.round(target.x), ty = Math.round(target.y);
    if (tx < 0 || ty < 0 || tx >= width || ty >= height) return [];
    const start = here(myData);
    if (start.x == tx && start.y == ty) return [];
    // Walk back from the target over distances from the robot.
    const dist = distanceMap(myData, start, allowUnknown);
    if (!Number.isFinite(dist[tx][ty])) return [];
    const path: Vector[] = [];
    let cx = tx, cy = ty;
    while (!(cx == start.x && cy == start.y)) {
        path.unshift(new Vector(cx, cy));
        let bx = cx, by = cy, best = dist[cx][cy];
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
            const x = cx + dx, y = cy + dy;
            if ((dx == 0 && dy == 0) || x < 0 || y < 0 || x >= width || y >= height) continue;
            const step = (dx != 0 && dy != 0) ? 1.41 : 1;
            if (Math.abs(dist[x][y] + step - dist[cx][cy]) < 1e-6 && dist[x][y] < best) { best = dist[x][y]; bx = x; by = y; }
        }
        if (bx == cx && by == cy) return [];
        cx = bx; cy = by;
    }
    return path;
}

/** Steps to `target` by the quickest known route (or through unseen tiles, with allowUnknown), or Infinity. */
function walkingDistance(myData: any, target: any, allowUnknown: boolean = false): number {
    checkArg(isPos(target), 'walkingDistance', 'a position {x, y}', target);
    const known = distanceMap(myData, here(myData))[Math.round(target.x)][Math.round(target.y)];
    if (Number.isFinite(known) || !allowUnknown) return known;
    return distanceMap(myData, here(myData), true)[Math.round(target.x)][Math.round(target.y)];
}

/** The closest tile, by walking distance, for which test(x, y) is true, or null. */
function nearestTile(myData: any, test: (x: number, y: number) => boolean, allowUnknown: boolean = false) {
    checkArg(typeof test == 'function', 'nearestTile', 'a function test(x, y)', test);
    const dist = distanceMap(myData, here(myData), allowUnknown);
    let best: Vector | null = null, bestDistance = Infinity;
    for (let x = 0; x < myData.mapSize.x; x++) for (let y = 0; y < myData.mapSize.y; y++) {
        if (dist[x][y] < bestDistance && test(x, y)) { bestDistance = dist[x][y]; best = new Vector(x, y); }
    }
    return best;
}

// --------------------------------------------------------------- exploring
// The survey plate shows each level's layout, but its loot is only seen by
// scanning. A tile is "unseen" until a scan (or the robot itself) has seen it.

/** True for a tile you can walk on that you've never seen (scanned). */
function isUnseen(myData: any, x: number, y: number): boolean {
    return canWalk(myData, x, y) && myData.scanTime[x][y] < 0;
}

/** True for a walkable tile next to one you know nothing about (only without the survey map), or that's unseen. */
function isFrontier(myData: any, x: number, y: number): boolean {
    if (!canWalk(myData, x, y)) return false;
    if (myData.scanTime[x][y] < 0) return true;
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        const nx = x + dx, ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < myData.mapSize.x && ny < myData.mapSize.y && myData.tileMap[nx][ny] < 0) return true;
    }
    return false;
}

/** The nearest place you haven't seen yet (not your own tile), or null once you've seen the whole level. */
function exploreTarget(myData: any) {
    const at = here(myData);
    return nearestTile(myData, (x, y) => !(x == at.x && y == at.y) && isFrontier(myData, x, y));
}

/** How many tiles within scan range of here you could walk on and have never seen. */
function unseenInRange(myData: any): number {
    const at = here(myData), range = me(myData).stats.scanRange;
    let count = 0;
    for (let x = Math.max(0, at.x - range); x <= Math.min(myData.mapSize.x - 1, at.x + range); x++) {
        for (let y = Math.max(0, at.y - range); y <= Math.min(myData.mapSize.y - 1, at.y + range); y++) {
            if ((x - at.x) * (x - at.x) + (y - at.y) * (y - at.y) > range * range) continue;
            if (myData.tileMap[x][y] < 0 || isUnseen(myData, x, y)) count++;
        }
    }
    return count;
}

// ------------------------------------------------------------------ energy

/** Depth pressure: how many times as much energy each action costs on level `depth` (this level if left out). */
function drainAt(myData: any, depth: number = myData.depth): number {
    return 1 + myData.rules.depthDrain * (depth - 1);
}

/** Energy for one straight step at your current bulk (plus extraBulk), on this level (or on `depth`). Diagonal steps take 1.41 times as much. */
function stepEnergy(myData: any, extraBulk: number = 0, depth: number = myData.depth): number {
    return (me(myData).stats.bulk + extraBulk) * drainAt(myData, depth);
}

/**
 * About how much energy walking to `target` on this level takes (from
 * `start`, or from here), by the known route. If there's none, through
 * unseen tiles, each counted as rules.unknownStepCost steps. Infinity if
 * there's no way.
 */
function energyTo(myData: any, target: any, extraBulk: number = 0, start: any = null): number {
    checkArg(isPos(target), 'energyTo', 'a position {x, y}', target);
    const from = start || here(myData);
    const tx = Math.round(target.x), ty = Math.round(target.y);
    let steps = distanceMap(myData, from)[tx][ty];
    if (!Number.isFinite(steps)) steps = distanceMap(myData, from, true, myData.rules.unknownStepCost)[tx][ty];
    return steps * stepEnergy(myData, extraBulk);
}

/**
 * About how much energy it takes to reach the next Station from here (or
 * from `start`), carrying extraBulk more than now. On a Station level, until
 * you've been to its Station, it's the walk there. Otherwise: to this level's
 * Drop Shaft, down, a typical crossing of every level in between, and half a
 * crossing on the Station level, each at its own depth's drain.
 */
function energyToStation(myData: any, extraBulk: number = 0, start: any = null): number {
    const r = myData.rules, from = start || here(myData);
    if (myData.nextStation == myData.depth) {
        return myData.station ? energyTo(myData, myData.station, extraBulk, from) : r.typicalCrossing / 2 * stepEnergy(myData, extraBulk);
    }
    const toShaft = myData.shaft ? energyTo(myData, myData.shaft, extraBulk, from) : r.typicalCrossing * stepEnergy(myData, extraBulk);
    let total = toShaft + r.descendFactor * stepEnergy(myData, extraBulk);
    for (let d = myData.depth + 1; d < myData.nextStation; d++) total += (r.typicalCrossing + r.descendFactor) * stepEnergy(myData, extraBulk, d);
    return total + r.typicalCrossing / 2 * stepEnergy(myData, extraBulk, myData.nextStation);
}

/**
 * True if there's energy to go to `target` (picking up extraBulk there) and
 * still reach the next Station, with `margin` times the estimate plus `spare`.
 */
function canAfford(myData: any, target: any, extraBulk: number = 0, margin: number = 1.3, spare: number = 200): boolean {
    checkArg(isPos(target), 'canAfford', 'a position {x, y}', target);
    if (onStation(myData) && samePlace(target, here(myData))) return true;
    const cost = energyTo(myData, target) + energyToStation(myData, extraBulk, target);
    return myData.energy - spare >= margin * cost;
}

/** True when it's time to stop exploring this level and head for the Station or the shaft. */
function shouldMoveOn(myData: any, margin: number = 1.3, spare: number = 200): boolean {
    return myData.energy - spare < margin * energyToStation(myData);
}

// ------------------------------------------------------------------- items

/**
 * Every item you know of on this level and could go and take, best first:
 * each entry has pos, item, steps and value (worth per step). Options:
 * minWorth, maxSteps, and affordable (leave out items you can't fetch and
 * still reach the next Station).
 */
function findItems(myData: any, options: any = {}) {
    const minWorth = options.minWorth ?? 1, maxSteps = options.maxSteps ?? Infinity;
    const robot = me(myData);
    if (robot.items.length >= robot.stats.maxCarry) return [];
    const dist = distanceMap(myData, here(myData));
    const found: any[] = [];
    for (let x = 0; x < myData.mapSize.x; x++) for (let y = 0; y < myData.mapSize.y; y++) {
        const steps = dist[x][y];
        if (!Number.isFinite(steps) || steps > maxSteps) continue;
        for (const item of myData.itemMap[x][y]) {
            if (item.stats.worth < minWorth) continue;
            if (options.affordable && !canAfford(myData, { x, y }, item.stats.bulk)) continue;
            found.push({ pos: new Vector(x, y), item, steps, value: item.stats.worth / (steps + 1) });
        }
    }
    return found.sort((a, b) => b.value - a.value);
}

/** The first entry of findItems (same options), or null. */
function bestItem(myData: any, options: any = {}) { return findItems(myData, options)[0] || null; }

// -------------------------------------------------------------- showing

/** Shows the robot's plan in the arena (replaced by the sandbox with the program's own). */
function show(target: any, note: string = '') { void target; void note; }

// -------------------------------------------------------- one-line steps
// Each returns an action, or null when it doesn't apply, so they chain:
//     return gearUp(myData) || bank(myData) || ... || headDown(myData);

/** One step towards `target`: by the known route, else through unseen tiles. Scans if there's no way. Always returns an action. */
function goTo(myData: any, target: any, note: string = '') {
    if (!isPos(target)) { show(null, note); return new Scan(); }
    show(target, note);
    let path = findPath(myData, target);
    if (path.length == 0) path = findPath(myData, target, true);
    if (path.length == 0) return samePlace(target, here(myData)) ? new Wait(1) : new Scan();
    return new Move(path[0]);
}

/** Equips the first of these you carry but haven't equipped. */
function gearUp(myData: any, names: string[] = ['Scanner', 'Armor', 'Blaster']) {
    for (const name of names) {
        const items = me(myData).items.filter((item: any) => item.name == name);
        if (items.length > 0 && !items.some((item: any) => item.isEquipped)) return new Equip(name);
    }
    return null;
}

/** Scans if you haven't scanned from here yet and at least minUnseen tiles in range are unseen. */
function scanWhenUseful(myData: any, minUnseen: number = 4) {
    if (me(myData).stats.scanRange <= 0) return null;
    if (myData.lastScanPos && samePlace(myData.lastScanPos, here(myData))) return null;
    return unseenInRange(myData) >= minUnseen ? new Scan() : null;
}

/** On a Station with loot: sends the most valuable piece up to the vault. */
function bank(myData: any) {
    if (!onStation(myData)) return null;
    const loot = lootItems(myData).sort((a: any, b: any) => b.stats.worth - a.stats.worth);
    return loot.length > 0 ? new Send(loot[0].name) : null;
}

/** On a Station below `upTo` energy (default: full): waits there to charge. */
function recharge(myData: any, upTo: number | null = null) {
    if (!onStation(myData)) return null;
    const goal = Math.min(upTo ?? myData.maxEnergy, myData.maxEnergy);
    if (myData.energy >= goal) return null;
    const ticks = Math.ceil((goal - myData.energy) / myData.rules.stationCharge);
    return new Wait(Math.max(1, Math.min(myData.rules.maxWait, ticks)));
}

/** Takes the most valuable item here worth at least minWorth, if there's room. */
function pickUpHere(myData: any, minWorth: number = 1) {
    const robot = me(myData);
    if (robot.items.length >= robot.stats.maxCarry) return null;
    const items = itemsHere(myData).filter((item: any) => item.stats.worth >= minWorth)
        .sort((a: any, b: any) => b.stats.worth - a.stats.worth);
    return items.length > 0 ? new Take(items[0].name) : null;
}

/**
 * Heads on: to this level's Station if it has one you haven't been to, else
 * to the Drop Shaft, and down it. Explores to find them if you haven't seen
 * them yet. Always returns an action.
 */
function headDown(myData: any) {
    if (myData.nextStation == myData.depth && myData.station) return goTo(myData, myData.station, 'Station');
    if (myData.nextStation != myData.depth && myData.shaft) {
        if (samePlace(myData.shaft, here(myData))) return new Descend();
        return goTo(myData, myData.shaft, 'down');
    }
    // (Both are on the Landing's survey plate, so this doesn't happen.)
    const edge = exploreTarget(myData);
    if (edge) return goTo(myData, edge, 'explore');
    return new Scan();
}

/** The helpers given to robot programs, in order. */
const HELPERS: Function[] = [checkArg, isPos, me, here, samePlace, itemNamed, itemsHere, lootItems, carriedWorth, onStation, wayDown,
    canWalk, distanceMap, findPath, walkingDistance, nearestTile, isUnseen, isFrontier, exploreTarget, unseenInRange,
    drainAt, stepEnergy, energyTo, energyToStation, canAfford, shouldMoveOn, findItems, bestItem, show,
    goTo, gearUp, scanWhenUseful, bank, recharge, pickUpHere, headDown];
