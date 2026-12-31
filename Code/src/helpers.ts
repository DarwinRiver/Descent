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
 * known route. With avoidMonsters, tiles where you last saw a monster are
 * left out, and steps where a monster you can't beat could hit you (see
 * dangerMap) count rules.dangerStepCost steps each.
 */
function distanceMap(myData: any, from: any, allowUnknown: boolean = false, unknownCost: number = 1, avoidMonsters: boolean = false): number[][] {
    checkArg(isPos(from), 'distanceMap', 'a position {x, y}', from);
    const width = myData.mapSize.x, height = myData.mapSize.y;
    const terrain = me(myData).stats.permissiveTerrain;
    const open = (x: number, y: number) => {
        if (avoidMonsters && myData.monsterMap && myData.monsterMap[x][y] >= 0) return false;
        const tile = myData.tileMap[x][y];
        if (tile < 0) return allowUnknown;
        return terrain.includes(myData.tiles[tile].name);
    };
    const danger = avoidMonsters ? dangerMap(myData) : null;
    const dangerCost = myData.rules ? myData.rules.dangerStepCost : 8;
    // Known traps: a step onto one counts as many steps, so routes go around them when they can.
    const traps = myData.traps && myData.traps.length ? trapMap(myData) : null;
    const trapCost = myData.rules ? myData.rules.trapStepCost : 30;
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
                // Water takes twice as long to cross; a Vent burns now and then, so routes go around it when they can.
                const known = myData.tileMap[x][y] >= 0 ? myData.tiles[myData.tileMap[x][y]] : null;
                const terrainCost = known ? (known.stepCost || 1) : unknownCost;
                const ventCost = known && known.name == 'Vent' ? (myData.rules ? myData.rules.ventStepCost : 6) : 0;
                const nd = d + ((dx != 0 && dy != 0) ? 1.41 : 1) * terrainCost * (danger && danger[x][y] ? dangerCost : 1) + (traps && traps[x][y] ? trapCost : 0) + ventCost;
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
 * It goes around monsters you've seen, unless there's no other way.
 */
function findPath(myData: any, target: any, allowUnknown: boolean = false): Vector[] {
    checkArg(isPos(target), 'findPath', 'a position {x, y} to go to', target);
    const width = myData.mapSize.x, height = myData.mapSize.y;
    const tx = Math.round(target.x), ty = Math.round(target.y);
    if (tx < 0 || ty < 0 || tx >= width || ty >= height) return [];
    const start = here(myData);
    if (start.x == tx && start.y == ty) return [];
    // Walk back from the target over distances from the robot.
    let dist = distanceMap(myData, start, allowUnknown, 1, true);
    if (!Number.isFinite(dist[tx][ty])) dist = distanceMap(myData, start, allowUnknown);
    if (!Number.isFinite(dist[tx][ty])) return [];
    const path: Vector[] = [];
    let cx = tx, cy = ty;
    while (!(cx == start.x && cy == start.y)) {
        path.unshift(new Vector(cx, cy));
        let bx = cx, by = cy, best = dist[cx][cy];
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
            const x = cx + dx, y = cy + dy;
            if ((dx == 0 && dy == 0) || x < 0 || y < 0 || x >= width || y >= height) continue;
            if (dist[x][y] < best - 1e-9) { best = dist[x][y]; bx = x; by = y; }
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
// A robot arrives on each level knowing nothing about it. A Scan charts what
// it can see within range (tiles and loot); it also feels the 8 tiles around
// it (what they are, not what's on them). tileMap[x][y] is -1 where it
// knows nothing; a tile is "unseen" until a scan (or the robot itself) has
// seen what's on it. myData.shaft, station and shop are null until seen.

/** True for a tile you can walk on that you've never seen (scanned). */
function isUnseen(myData: any, x: number, y: number): boolean {
    return canWalk(myData, x, y) && myData.scanTime[x][y] < 0;
}

/**
 * True for a tile you can walk on next to one you know nothing about yet:
 * the edge of your map. Standing on it, the robot feels what's next to it.
 */
function isFrontier(myData: any, x: number, y: number): boolean {
    if (!canWalk(myData, x, y)) return false;
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        const nx = x + dx, ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < myData.mapSize.x && ny < myData.mapSize.y && myData.tileMap[nx][ny] < 0) return true;
    }
    return false;
}

/**
 * The nearest edge of your map (see isFrontier; not your own tile), or null
 * once you know all of the level you can reach. Edges where a monster you
 * can't beat could hit you (see dangerMap) come last.
 */
function exploreTarget(myData: any) {
    const at = here(myData);
    const edge = (x: number, y: number) => !(x == at.x && y == at.y) && isFrontier(myData, x, y);
    const danger = myData.monsters && myData.monsters.length ? dangerMap(myData) : null;
    if (danger) {
        const safe = nearestTile(myData, (x, y) => !danger[x][y] && edge(x, y));
        if (safe) return safe;
    }
    return nearestTile(myData, edge);
}

/** How many tiles within scan range of here are still unknown and next to the edge of your map: what a scan here would chart. */
function unknownInRange(myData: any): number {
    const at = here(myData), range = me(myData).stats.scanRange;
    let count = 0;
    for (let x = Math.max(0, at.x - range); x <= Math.min(myData.mapSize.x - 1, at.x + range); x++) {
        for (let y = Math.max(0, at.y - range); y <= Math.min(myData.mapSize.y - 1, at.y + range); y++) {
            if ((x - at.x) * (x - at.x) + (y - at.y) * (y - at.y) > range * range || myData.tileMap[x][y] >= 0) continue;
            let edge = false;
            for (let dx = -1; dx <= 1 && !edge; dx++) for (let dy = -1; dy <= 1; dy++) if (canWalk(myData, x + dx, y + dy)) { edge = true; break; }
            if (edge) count++;
        }
    }
    return count;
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
        return myData.station ? energyTo(myData, myData.station, extraBulk, from) : r.typicalSearch / 2 * stepEnergy(myData, extraBulk);
    }
    const toShaft = myData.shaft ? energyTo(myData, myData.shaft, extraBulk, from) : r.typicalSearch / 2 * stepEnergy(myData, extraBulk);
    let total = toShaft + r.descendFactor * stepEnergy(myData, extraBulk);
    for (let d = myData.depth + 1; d < myData.nextStation; d++) total += (r.typicalSearch + r.descendFactor) * stepEnergy(myData, extraBulk, d);
    return total + r.typicalSearch / 2 * stepEnergy(myData, extraBulk, myData.nextStation);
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

// ---------------------------------------------------------------- monsters
// The robot knows of a monster once it has seen it: by scanning, by being
// hit by it from within scan range, or by bumping into it. myData.monsters
// lists them as last seen (pos, stats, lastSeen); monsterMap[x][y] is the
// id of the monster last seen on a tile, or -1. Monsters move: the older
// lastSeen is, the less you can trust pos.

/** Monsters you know are on this level (alive), seen within maxAge ticks, nearest first. Each has age: ticks since you saw it. */
function knownMonsters(myData: any, maxAge: number = Infinity): any[] {
    const at = here(myData);
    return (myData.monsters || [])
        .filter((m: any) => m.isAlive && m.pos && m.lastSeen - myData.gameTime <= maxAge)
        .map((m: any) => ({ ...m, age: m.lastSeen - myData.gameTime, distance: Math.hypot(m.pos.x - at.x, m.pos.y - at.y) }))
        .sort((a: any, b: any) => a.distance - b.distance);
}

/**
 * In a shared dungeon: the other robots on this level you've seen, seen
 * within maxAge ticks, nearest first. Each has name, pos, stats, loot (how
 * many unequipped items it carries), age and distance. Empty when you're alone.
 */
function otherRobots(myData: any, maxAge: number = Infinity): any[] {
    const at = here(myData);
    return (myData.robots || [])
        .filter((r: any, i: number) => r && i !== myData.myID && r.isAlive && r.pos && r.lastSeen - myData.gameTime <= maxAge)
        .map((r: any) => ({ ...r, age: r.lastSeen - myData.gameTime, distance: Math.hypot(r.pos.x - at.x, r.pos.y - at.y) }))
        .sort((a: any, b: any) => a.distance - b.distance);
}

/** The longest range of your equipped weapons (0 with none). */
function weaponRange(myData: any): number { return me(myData).stats.range || 0; }

/** True if a shot at target would reach it (an equipped weapon's range, nothing in the way as far as you know). */
function canHit(myData: any, target: any): boolean {
    checkArg(isPos(target), 'canHit', 'a position {x, y}', target);
    const from = here(myData), to = new Vector(Math.round(target.x), Math.round(target.y));
    if (from.isEqualTo(to) || Math.hypot(to.x - from.x, to.y - from.y) > weaponRange(myData) + 0.5) return false;
    const clear = (line: Vector[]) => {
        for (const p of line) {
            if (p.x == to.x && p.y == to.y) return true;
            if (p.x == from.x && p.y == from.y) continue;
            if (myData.monsterMap && myData.monsterMap[p.x][p.y] >= 0) return false;
            // A tile you haven't seen might be a wall: don't waste shots on it.
            const tile = myData.tileMap[p.x][p.y];
            if (tile < 0 || !myData.tiles[tile].transparent) return false;
        }
        return true;
    };
    return clear(from.getPathTo(to)) || clear(to.getPathTo(from).reverse());
}

/** The damage one hit from attacker does to defender (each with stats: yours is me(myData)), after shields. */
function hitDamage(myData: any, attacker: any, defender: any): number {
    checkArg(attacker && attacker.stats, 'hitDamage', 'a robot or monster as the attacker', attacker);
    checkArg(defender && defender.stats, 'hitDamage', 'a robot or monster as the defender', defender);
    const maxBlock = myData.rules ? myData.rules.maxShieldBlock : 0.5;
    let total = 0;
    for (let e = 0; e < 3; e++) {
        // Some monsters are immune to an element (a Slag Golem to Thermal): defender.immune lists them.
        if (defender.immune && defender.immune.includes(e)) continue;
        const attack = attacker.stats.attack[e];
        total += Math.max(0, attack - Math.min(defender.stats.shield[e], Math.ceil(attack * maxBlock)));
    }
    return total;
}

/**
 * How a stand-up fight with `other` (a monster) would go if both fired as
 * fast as they could: myHits and theirHits (hits each needs), myTicks and
 * theirTicks (how long that takes), and iWin (you'd finish first).
 */
function duel(myData: any, other: any) {
    checkArg(other && other.stats, 'duel', 'a monster (from knownMonsters or myData.monsters)', other);
    const self = me(myData);
    const hitsNeeded = (damage: number, armor: number) => damage <= 0 ? Infinity : Math.floor(armor / damage) + 1;
    const myHits = hitsNeeded(hitDamage(myData, self, other), other.stats.armor);
    const theirHits = hitsNeeded(hitDamage(myData, other, self), self.stats.armor);
    const myTicks = myHits * (self.stats.bulk + 1), theirTicks = theirHits * (other.stats.bulk + 1);
    return { myHits, theirHits, myTicks, theirTicks, iWin: myTicks < theirTicks };
}

/**
 * How dangerous `monster` is: duel's result, plus reach (about how many
 * ticks until it could hit you, 0 if it can now) and harmless (it has no
 * weapon).
 */
function threat(myData: any, monster: any) {
    const d = duel(myData, monster);
    const at = here(myData);
    const gap = Math.max(0, Math.hypot(monster.pos.x - at.x, monster.pos.y - at.y) - (monster.stats.range || 0) - 0.5);
    const harmless = !monster.stats.attack.some((a: number) => a > 0);
    return { ...d, reach: harmless ? Infinity : Math.ceil(gap) * (monster.stats.bulk + 1), harmless };
}

/** Noises you heard (monsters moving, fighting...) in the last withinTicks ticks, nearest first: each has pos (to within a tile or so), time and loudness. */
function heard(myData: any, withinTicks: number = 200): any[] {
    const at = here(myData);
    return (myData.noises || []).filter((n: any) => n.time - myData.gameTime <= withinTicks)
        .sort((a: any, b: any) => Math.hypot(a.pos.x - at.x, a.pos.y - at.y) - Math.hypot(b.pos.x - at.x, b.pos.y - at.y));
}

/**
 * In an expedition team: what your teammates have said (new Say(text)) in the
 * last withinTicks ticks, newest first. Each has name and robotID (who said it),
 * depth and pos (where it was), time, text and age. Empty when you have no team.
 */
function radio(myData: any, withinTicks: number = Infinity): any[] {
    return (myData.messages || []).map((m: any) => ({ ...m, age: m.time - myData.gameTime }))
        .filter((m: any) => m.age <= withinTicks).reverse();
}

// ---------------------------------------------------------------- teammates

/**
 * In an expedition team: your teammates still going, on any level, those on
 * yours first, nearest first. You see all of each one that it sees of itself:
 * name, robotID, depth, pos, stats, items, energy, maxEnergy, credits,
 * onStation, stationCharge, lastHit, flags (what it asked for)... and also distance (Infinity on another
 * level) and needs (see needsOf).
 */
function teammates(myData: any): any[] {
    const at = here(myData);
    return (myData.teammates || []).filter((m: any) => m.isAlive)
        .map((m: any) => ({ ...m, distance: m.depth == myData.depth ? Math.hypot(m.pos.x - at.x, m.pos.y - at.y) : Infinity, needs: needsOf(myData, m) }))
        .sort((a: any, b: any) => (a.distance == b.distance ? a.robotID - b.robotID : a.distance - b.distance));
}

/**
 * Your data as this teammate would see it: its robot, energy and position with
 * the team's map. Any helper works on it, such as
 * energyToStation(asTeammate(myData, mate)). On another level the map isn't
 * included, so distances there are typical ones.
 */
function asTeammate(myData: any, mate: any): any {
    checkArg(mate && mate.stats && mate.items, 'asTeammate', 'a teammate (from teammates)', mate);
    const robots = myData.robots.slice();
    robots[mate.robotID] = mate;
    const view = {
        ...myData, robots, myID: mate.robotID, depth: mate.depth, energy: mate.energy, maxEnergy: mate.maxEnergy, credits: mate.credits,
        nextStation: mate.nextStation, stationCharge: mate.stationCharge, vaultWorth: mate.vaultWorth,
    };
    if (mate.depth == myData.depth) return view;
    return { ...view, shaft: null, station: null, shop: null, monsters: [], tileMap: myData.tileMap.map((col: number[]) => col.map(() => -1)) };
}

/**
 * What a robot needs: { heal, charge, attack, scout, unlock }, each 0 (nothing), 1 (when
 * you can), 2 (soon) or 3 (now). It's the priority of the flag the robot raised,
 * or for heal and charge what its armor and energy show, if that's more:
 *   heal     armor at half or less, and no Repair Kit;
 *   charge   energy well short of the next Station (60% of what it takes), no
 *            Battery Cell, and not on a Station that can charge it.
 * Yours if you leave out mate. flagged = false leaves out the flags.
 */
function needsOf(myData: any, mate: any = null, flagged: boolean = true): any {
    const view = mate ? asTeammate(myData, mate) : myData;
    const { stats, items, flags } = me(view), has = (name: string) => items.some((i: any) => i.name == name);
    const charging = (mate ? mate.onStation : onStation(myData)) && view.stationCharge > 0;
    const raised = (kind: string) => (flagged && flags && flags[kind] ? flags[kind].priority : 0);
    let heal = 0, charge = 0;
    if (stats.maxArmor > 0 && stats.armor <= stats.maxArmor / 2 && !has('Repair Kit') && !charging) heal = stats.armor <= stats.maxArmor / 4 ? 3 : 2;
    if (!has('Battery Cell') && !charging) {
        const need = energyToStation(view);
        if (view.energy < 0.6 * need && view.energy < 0.8 * view.maxEnergy) charge = view.energy < 0.3 * need ? 3 : 2;
    }
    return { heal: Math.max(heal, raised('heal')), charge: Math.max(charge, raised('charge')), attack: raised('attack'), scout: raised('scout'), unlock: raised('unlock') };
}

/**
 * Everything your teammates on this level need (only this kind, if you give
 * one), the most urgent first, then the nearest: flags they raised and needs
 * you can see for yourself, in one list. Each has kind, priority, pos, mate,
 * name, robotID, distance, flagged (true if they asked), age (ticks since they
 * did) and monsterID (attack).
 */
function triage(myData: any, kind: string = '', minPriority: number = 1): any[] {
    const at = here(myData), list: any[] = [];
    for (const mate of teammates(myData)) {
        if (mate.distance == Infinity) continue;
        for (const k of Object.keys(mate.needs)) {
            const priority = mate.needs[k], flag = mate.flags[k];
            if (priority < Math.max(1, minPriority) || (kind && k != kind)) continue;
            // Repairs and energy go to where the robot is now; the others are about a place.
            const pos = flag && k != 'heal' && k != 'charge' ? flag.pos : mate.pos;
            list.push({ kind: k, priority, pos, mate, name: mate.name, robotID: mate.robotID, distance: Math.hypot(pos.x - at.x, pos.y - at.y),
                flagged: !!flag, age: flag ? flag.time - myData.gameTime : 0, monsterID: flag ? flag.monsterID : -1 });
        }
    }
    return list.sort((a, b) => b.priority - a.priority || a.distance - b.distance);
}

// ------------------------------------------------------- calls to the team
// In an expedition team, a robot asks for help with one of these calls, and
// every robot understands them, whoever wrote it. A call raises a flag on your
// robot, which your teammates see (triage, or mate.flags). Each call returns an
// action to take now, or null if there's no team to call, nothing to ask for,
// or the same flag is up already, so they chain like the other steps:
//     return askForHelp(myData) || helpTeam(myData) || ... || headDown(myData);
// priority: 1 when you can, 2 soon, 3 now. A flag comes down by itself once
// it's answered, or the robot leaves the level.

/** Calls the team for repairs to your armor at pos. */
function heal(pos: any, priority: number = 2) { return callTeam('heal', pos, priority); }

/** Calls the team for energy at pos. */
function charge(pos: any, priority: number = 2) { return callTeam('charge', pos, priority); }

/** Calls the team to attack the monster at pos with you; if there's none, to gather at pos for an attack. */
function attack(pos: any, priority: number = 2) { return callTeam('attack', pos, priority); }

/** Tells the team you're finding the way on this level, so the others can wait for your map. */
function scout(pos: any, priority: number = 2) { return callTeam('scout', pos, priority); }

/** Calls a teammate to the Twin Door at pos: it opens once two robots stand next to it. */
function unlock(pos: any, priority: number = 1) { return callTeam('unlock', pos, priority); }

/** Makes one of the calls above: null with no team, nothing to ask for, or when your own call for the same thing stands already. */
function callTeam(kind: string, pos: any, priority: number = 2) {
    checkArg(isPos(pos), kind, 'a position {x, y}', pos);
    const now = (globalThis as any).__turn;
    if (!now || !now.team) return null;
    // Nothing to ask for: armor whole, or the battery at 80% or more (the call would end at once).
    const { armor, maxArmor } = me(now).stats;
    if (kind == 'heal' && armor >= maxArmor || kind == 'charge' && now.energy >= 0.8 * now.maxEnergy) return null;
    if (kind == 'unlock' && !twinDoors(now).some(d => samePlace(d, pos))) return null;
    const mine = me(now).flags[kind];
    const same = mine && mine.priority >= priority && (kind == 'scout' || Math.hypot(mine.pos.x - pos.x, mine.pos.y - pos.y) <= 3);
    return same ? null : new Call(kind, pos, priority);
}

/**
 * Calls for what you need: heal at half armor or less with no Repair Kit,
 * charge when the energy left is well short of the next Station (60% of what
 * it takes) and you have no Battery Cell. While an urgent call for a charge stands and a teammate on
 * this level has one, waits for it (up to patience ticks). Else null.
 */
function askForHelp(myData: any, patience: number = 400) {
    if (!myData.team || onStation(myData)) return null;
    const at = here(myData), needs = needsOf(myData, null, false);
    const standing = (kind: string) => me(myData).flags[kind];
    // Calls once, and again only if it gets more urgent: helpers come to where you are now.
    const ask = (kind: string, priority: number) => (standing(kind)?.priority ?? 0) < priority ? callTeam(kind, at, priority) : null;
    if (needs.heal) {
        const call = ask('heal', needs.heal);
        if (call) return call;
    }
    if (needs.charge) {
        const call = ask('charge', needs.charge);
        if (call) return call;
        const mine = standing('charge');
        if (mine && mine.priority == 3 && mine.time - myData.gameTime < patience
            && teammates(myData).some((m: any) => m.distance < Infinity && m.items.some((i: any) => i.name == 'Battery Cell'))) return new Wait(20);
    }
    return null;
}

/**
 * Helps your teammates on this level with what triage lists, the most urgent
 * first, if it can. That's what they called for, and the repairs and energy it
 * sees they need, so a robot that never calls gets help too:
 *   heal, charge   brings a Repair Kit or Battery Cell it can spare, and uses it on them;
 *   attack         comes and shoots, with a weapon and a fight the team would win
 *                  (with priority 3, any fight); at a place to gather, calls attack too: "I'm in";
 *   unlock         comes to the Twin Door, if it can afford to (openTwinDoor);
 *   scout          waits while the Scout finds the way on.
 * Null when there's nothing it can do. minPriority: 2 or 3 leaves out what's less urgent.
 */
function helpTeam(myData: any, minPriority: number = 1) {
    const robot = me(myData), at = here(myData);
    // Waiting for a Scout comes last: it may be the one that needs help.
    const later = (c: any) => (c.kind == 'scout' ? 1 : 0);
    const wanted = triage(myData, '', minPriority).sort((a: any, b: any) => later(a) - later(b));
    for (const c of wanted) {
        if (c.kind == 'heal' || c.kind == 'charge') {
            const item = c.kind == 'heal' ? 'Repair Kit' : 'Battery Cell', pos = c.pos;
            if (!itemNamed(myData, item)) continue;
            // The Battery Cells it keeps count as energy: one it gives away doesn't.
            const cells = robot.items.filter((i: any) => i.name == 'Battery Cell').length - (c.kind == 'charge' ? 1 : 0);
            const mine = { ...myData, energy: myData.energy + cells * myData.rules.batteryCharge };
            if (c.kind == 'charge' && mine.energy < energyToStation(myData)) continue;
            if (at.getDistanceTo(new Vector(pos.x, pos.y)) <= 1.5) return new Use(item, pos);
            if (canAfford(mine, pos, 0, 1, 0) && energyTo(myData, pos) < myData.energy) return goTo(myData, pos, `to ${c.name}`);
        }
        if (c.kind == 'attack' && robot.stats.attack.some((a: number) => a > 0)) {
            const monster = c.monsterID >= 0 ? (myData.monsters || []).find((m: any) => m.id == c.monsterID && m.isAlive && m.pos) : null;
            if (!monster) {
                // A place to gather: go there, and say you're in.
                if (c.distance > 1.5) { if (canAfford(myData, c.pos, 0, 1, 0)) return goTo(myData, c.pos, `to ${c.name}`); }
                else { const join = attack(c.pos, c.priority); if (join) return join; }
                continue;
            }
            const t = duel(myData, monster), shooters = 1 + triage(myData, 'attack').length;
            if (c.priority < 3 && t.myTicks / shooters >= t.theirTicks) continue;
            if (canHit(myData, monster.pos)) return new Attack(new Vector(monster.pos.x, monster.pos.y));
            if (canAfford(myData, monster.pos, 0, 1, 0)) return goTo(myData, monster.pos, `to ${c.name}`);
        }
        if (c.kind == 'unlock') {
            const step = openTwinDoor(myData);
            if (step) return step;
        }
        if (c.kind == 'scout') {
            const way = myData.nextStation == myData.depth ? myData.station : myData.shaft;
            if (!way && !robot.flags.scout) return new Wait(20);
        }
    }
    return null;
}

/**
 * On the Station of a level guarded by a Warden, charged up: calls attack there,
 * and waits up to patience ticks until a teammate has called it too, so you go
 * to the Warden together. Null otherwise, and once somebody is in.
 */
function attackTogether(myData: any, patience: number = 1200) {
    if (!myData.team || myData.wardens.length == 0 || !onStation(myData)) return null;
    if (myData.wardens.every((name: string) => myData.monsters.some((m: any) => m.name == name && !m.isAlive))) return null;
    const mine = me(myData).flags.attack;
    if (!mine) return attack(here(myData), 3);
    return triage(myData, 'attack').length > 0 || mine.time - myData.gameTime >= patience ? null : new Wait(20);
}

/**
 * Where monsters you can't beat could hit you: danger[x][y] is true within
 * an armed monster's range (+1 for a monster that walks) and in its line of
 * sight, for monsters seen in the last rules.dangerMemory ticks that
 * threat() says would win a duel.
 */
function dangerMap(myData: any): boolean[][] {
    const width = myData.mapSize.x, height = myData.mapSize.y;
    const danger: boolean[][] = [];
    for (let x = 0; x < width; x++) danger.push(new Array(height).fill(false));
    const memory = myData.rules ? myData.rules.dangerMemory : 300;
    for (const m of knownMonsters(myData, memory)) {
        const t = threat(myData, m);
        if (t.iWin || t.harmless) continue;
        const reach = (m.stats.range || 1) + 1;
        const r = Math.ceil(reach);
        for (let x = Math.max(0, m.pos.x - r); x <= Math.min(width - 1, m.pos.x + r); x++) {
            for (let y = Math.max(0, m.pos.y - r); y <= Math.min(height - 1, m.pos.y + r); y++) {
                if (danger[x][y] || Math.hypot(x - m.pos.x, y - m.pos.y) > reach + 0.5) continue;
                const to = new Vector(x, y), from = new Vector(m.pos.x, m.pos.y);
                const clear = (line: Vector[]) => {
                    for (const p of line) {
                        if (p.x == to.x && p.y == to.y) return true;
                        if (p.x == from.x && p.y == from.y) continue;
                        const tile = myData.tileMap[p.x][p.y];
                        if (tile >= 0 && !myData.tiles[tile].transparent) return false;
                    }
                    return true;
                };
                if (clear(from.getPathTo(to)) || clear(to.getPathTo(from).reverse())) danger[x][y] = true;
            }
        }
    }
    return danger;
}

// -------------------------------------------------------------- showing

/** Shows the robot's plan in the arena (replaced by the sandbox with the program's own). */
function show(target: any, note: string = '') { void target; void note; }

// -------------------------------------------------------- one-line steps
// Each returns an action, or null when it doesn't apply, so they chain:
//     return gearUp(myData) || bank(myData) || ... || headDown(myData);

/**
 * One step towards `target`: by the known route, else through unseen tiles. Scans if there's no way. Always returns an action.
 * Without a position (say myData.shaft before the robot has seen it), the move fails and says why.
 */
function goTo(myData: any, target: any, note: string = '') {
    if (!isPos(target)) {
        show(null, note);
        const nowhere: any = new Move(null as any);
        nowhere.message = 'goTo was given no position. myData.shaft, station and shop are null until the robot has seen them; and is return missing in front of a helper on an earlier line?';
        return nowhere;
    }
    show(target, note);
    let path = findPath(myData, target);
    if (path.length == 0) path = findPath(myData, target, true);
    if (path.length == 0) return samePlace(target, here(myData)) ? new Wait(1) : new Scan();
    // One step only: the program decides again next turn. (findPath goes around
    // monsters it has seen; when one blocks the only way, the move fails and
    // lastAction says what blocked it.)
    return new Move(path[0]);
}

/** Scans if you haven't scanned on this level for `every` ticks (to see what's moving around). */
function lookAround(myData: any, every: number = 80) {
    const stats = me(myData).stats;
    if (stats.scanRange <= 0) return null;
    // At most one action in three is a scan, however heavy (slow) the robot is.
    return myData.lastScanTime === null || myData.lastScanTime - myData.gameTime >= Math.max(every, 3 * stats.bulk) ? new Scan() : null;
}

/**
 * Fights back: fires at the nearest monster seen in the last maxAge ticks
 * that you can hit and would beat in a duel (and that's armed: harmless
 * ones are left alone unless you're carrying loot). Else null.
 */
function defend(myData: any, maxAge: number = 30) {
    const carrying = lootItems(myData).length > 0;
    for (const m of knownMonsters(myData, maxAge)) {
        const t = threat(myData, m);
        if ((t.iWin || t.harmless) && (!t.harmless || carrying) && canHit(myData, m.pos)) return new Attack(new Vector(m.pos.x, m.pos.y));
    }
    return null;
}

/** A step away from `from` (a monster or a position): to the walkable neighbouring tile farthest from it. Null if none is farther. */
function flee(myData: any, from: any) {
    const p = from && from.pos ? from.pos : from;
    checkArg(isPos(p), 'flee', 'a monster or a position {x, y}', from);
    const at = here(myData);
    let best: Vector | null = null, bestDistance = Math.hypot(at.x - p.x, at.y - p.y);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        const x = at.x + dx, y = at.y + dy;
        if ((!dx && !dy) || !canWalk(myData, x, y) || (myData.monsterMap && myData.monsterMap[x][y] >= 0)) continue;
        const d = Math.hypot(x - p.x, y - p.y);
        if (d > bestDistance + 1e-9) { best = new Vector(x, y); bestDistance = d; }
    }
    return best ? new Move(best) : null;
}

/**
 * Goes and gets gear you don't carry yet: Take if one of `names` is on your
 * tile, else a step towards the nearest one you know of (within maxSteps).
 * Null when there's nothing to fetch, or no room to carry it. The default
 * names are the supply caches on Depth 5 and Depth 15. gearUp then equips what it fetched.
 */
function fetchGear(myData: any, names: string[] = ['Capacitor', 'Blaster', 'Armor', 'Kinetic Shield'], maxSteps: number = 20) {
    const robot = me(myData);
    const missing = names.filter(n => !robot.items.some((i: any) => i.name == n));
    if (missing.length == 0 || robot.items.length >= robot.stats.maxCarry) return null;
    const onTile = itemsHere(myData).find((i: any) => missing.includes(i.name));
    if (onTile) return new Take(onTile.name);
    const near = findItems(myData, { maxSteps }).filter((f: any) => missing.includes(f.item.name))
        .sort((a: any, b: any) => a.steps - b.steps)[0];
    return near ? goTo(myData, near.pos, near.item.name) : null;
}

/** Equips the first of these you carry but haven't equipped (a robot can equip 5 items). 'Scanner' stands for the best Scanner you carry (it swaps a worse one out). When all 5 slots are full and one of these waits unequipped, it unequips something later in the list to make room. */
function gearUp(myData: any, names: string[] = ['Scanner', 'Capacitor', 'Armor', 'Blaster', 'Railgun', 'Kinetic Shield']) {
    const mine = me(myData);
    // 'Scanner' means the best Scanner you carry: swap a worse one out first.
    const SCANNERS = ['Deep Scanner', 'Long-range Scanner', 'Scanner'];
    const scanners = mine.items.filter((i: any) => SCANNERS.includes(i.name)).sort((a: any, b: any) => SCANNERS.indexOf(a.name) - SCANNERS.indexOf(b.name));
    if (names.includes('Scanner') && scanners.length) {
        const worn = scanners.find((i: any) => i.isEquipped);
        if (worn && worn.name != scanners[0].name) return new Unequip(worn.name);
        names = names.map(n => n == 'Scanner' ? scanners[0].name : n);
    }
    if (mine.items.filter((item: any) => item.isEquipped).length >= mine.stats.maxEquip) {
        // Full: if something earlier in the list waits unequipped, take off something later in it.
        const rank = (n: string) => names.indexOf(n);
        const wanted = names.find(n => mine.items.some((i: any) => i.name == n) && !mine.items.some((i: any) => i.name == n && i.isEquipped));
        if (!wanted) return null;
        const worst = mine.items.filter((i: any) => i.isEquipped && rank(i.name) > rank(wanted)).sort((a: any, b: any) => rank(b.name) - rank(a.name))[0];
        return worst ? new Unequip(worst.name) : null;
    }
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
    if (!onStation(myData) || myData.stationCharge <= 0) return null;
    const goal = Math.min(upTo ?? myData.maxEnergy, myData.maxEnergy, myData.energy + myData.stationCharge);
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
    // Not found yet: explore.
    return explore(myData);
}

/**
 * Explores: scans when there's ground in range it hasn't seen, else walks
 * to the nearest edge of what it knows. Always returns an action.
 */
function explore(myData: any) {
    const at = here(myData);
    const scannedHere = myData.lastScanPos && samePlace(myData.lastScanPos, at);
    const moved = !myData.lastScanPos || walkingDistance(myData, myData.lastScanPos) >= 3;
    if (!scannedHere && moved && me(myData).stats.scanRange > 0 && unknownInRange(myData) >= 3) return new Scan();
    const edge = exploreTarget(myData);
    if (edge) return goTo(myData, edge, 'explore');
    return new Scan();
}

// ------------------------------------------------------- devices and traps
// myData.traps lists the traps you've found (with a Sensor's scans, or by
// setting one off): pos, kind and sprung. A Keycard opens a Locked Door
// you've found, and there's a vault behind it.

/** trapMap[x][y]: true where you know of a trap that hasn't gone off. */
function trapMap(myData: any): boolean[][] {
    const map: boolean[][] = [];
    for (let x = 0; x < myData.mapSize.x; x++) map.push(new Array(myData.mapSize.y).fill(false));
    for (const t of myData.traps || []) if (!t.sprung) map[t.pos.x][t.pos.y] = true;
    return map;
}

/** True if you know of a trap at x, y that hasn't gone off. */
function isTrap(myData: any, x: number, y: number): boolean {
    return (myData.traps || []).some((t: any) => !t.sprung && t.pos.x == Math.round(x) && t.pos.y == Math.round(y));
}

/** The Locked Doors on your map. */
function lockedDoors(myData: any): Vector[] {
    const out: Vector[] = [];
    const locked = myData.tiles.findIndex((t: any) => t.name == 'Locked Door');
    for (let x = 0; x < myData.mapSize.x; x++) for (let y = 0; y < myData.mapSize.y; y++) if (myData.tileMap[x][y] == locked) out.push(new Vector(x, y));
    return out;
}

/**
 * Uses a device when it's clearly worth it, or returns null:
 * a Repair Kit when your armor is down to `repairAt` of full or less
 * (default 0.5: half); a Battery Cell when the energy left
 * won't reach the next Station with `margin` to spare; an EMP Charge when
 * two or more armed monsters are within its reach.
 */
function useWhenNeeded(myData: any, options: any = {}) {
    const robot = me(myData), r = myData.rules;
    const has = (name: string) => robot.items.some((i: any) => i.name == name);
    const repairAt = options.repairAt ?? 0.5;
    const margin = options.margin ?? 1.3;
    if (has('Repair Kit') && robot.stats.maxArmor > 0 && robot.stats.armor <= repairAt * robot.stats.maxArmor) return new Use('Repair Kit');
    // Most of the cell must fit: at least 80% of its charge (or of the whole battery, if that's smaller).
    if (has('Battery Cell') && !onStation(myData) && myData.maxEnergy - myData.energy >= 0.8 * Math.min(r.batteryCharge, myData.maxEnergy)
        && myData.energy < margin * energyToStation(myData)) return new Use('Battery Cell');
    if (has('EMP Charge')) {
        const close = knownMonsters(myData, 10).filter((m: any) => m.distance <= r.empRange && !threat(myData, m).harmless);
        if (close.length >= 2) return new Use('EMP Charge');
    }
    return null;
}

/**
 * With a Keycard: goes to the nearest Locked Door you can afford to reach
 * and opens it. Returns null without a Keycard or a door to open.
 */
function openVault(myData: any) {
    if (!itemNamed(myData, 'Keycard')) return null;
    for (const door of lockedDoors(myData)) {
        if (here(myData).getDistanceTo(door) <= 1.5) return new Use('Keycard', door);
        const beside = nearestTile(myData, (x, y) => Math.max(Math.abs(x - door.x), Math.abs(y - door.y)) == 1 && canWalk(myData, x, y));
        if (beside && canAfford(myData, beside)) return goTo(myData, beside, 'vault');
    }
    return null;
}

/** The Twin Doors on your map that are still shut. */
function twinDoors(myData: any): Vector[] {
    const out: Vector[] = [];
    const twin = myData.tiles.findIndex((t: any) => t.name == 'Twin Door');
    for (let x = 0; x < myData.mapSize.x; x++) for (let y = 0; y < myData.mapSize.y; y++) if (myData.tileMap[x][y] == twin) out.push(new Vector(x, y));
    return out;
}

/**
 * In an expedition team: opens a Twin Door on your map, which takes two robots
 * standing next to it. Calls unlock ("I'm in"), goes there and waits for a
 * teammate. Null when there's no such door, no teammate on this level, or it
 * can't afford the walk (margin as in canAfford); when nobody has answered 200 ticks after the call; and
 * after patience ticks in any case.
 */
function openTwinDoor(myData: any, margin: number = 1.3, patience: number = 800) {
    if (!myData.team) return null;
    const mates = teammates(myData).filter((m: any) => m.distance < Infinity);
    if (!mates.length) return null;
    for (const door of twinDoors(myData)) {
        const flagOf = (r: any) => (r.flags.unlock && samePlace(r.flags.unlock.pos, door) ? r.flags.unlock : null);
        const mine = flagOf(me(myData)), others = mates.map(flagOf).filter((f: any) => f);
        const age = Math.max(0, ...[mine, ...others].filter(f => f).map(f => f.time - myData.gameTime));
        if (age >= patience || (mine && !others.length && age >= 200)) continue;
        const there = here(myData).getDistanceTo(door) <= 1.5;
        const beside = there ? here(myData) : nearestTile(myData, (x, y) => Math.max(Math.abs(x - door.x), Math.abs(y - door.y)) == 1 && canWalk(myData, x, y));
        if (!beside || (!there && !canAfford(myData, beside, 0, margin))) continue;
        const call = mine ? null : unlock(door);
        if (call) return call;
        return there ? new Wait(20) : goTo(myData, beside, 'Twin Door');
    }
    return null;
}

// ------------------------------------------------------------------- shops
// The first Shop is on Depth 9; then one level in each stretch of five has one. Once
// you've seen it, myData.shop is where it is and myData.stock its price
// list. On the Shop, Sell an item
// for credits (myData.credits) and Buy what it sells. Shops pay half of an
// item's worth and charge more than it's worth, and credits don't count in
// the score: trade loot that would never reach a Station for what keeps the
// robot going.

/** True if you're standing on this level's Shop. */
function onShop(myData: any): boolean { return !!myData.shop && samePlace(myData.shop, me(myData).pos); }

/** What this level's Shop would pay for a carried item. */
function sellPrice(myData: any, item: any): number { return Math.round(item.stats.worth * myData.rules.sellRate); }

/** This level's price list entry for `name`, if the Shop has one left. */
function offer(myData: any, name: string) { return (myData.stock || []).find((o: any) => o.name == name && o.count > 0) || null; }

/**
 * The loot it would sell: unequipped items whose names aren't in `keep`,
 * most valuable first, leaving out the `keepBest` most valuable of them.
 */
function forSale(myData: any, keep: string[] = [], keepBest: number = 0) {
    return lootItems(myData).filter((i: any) => !keep.includes(i.name))
        .sort((a: any, b: any) => b.stats.worth - a.stats.worth).slice(Math.max(0, keepBest));
}

/**
 * On a Shop: sells the most valuable unequipped item whose name isn't in
 * `keep`, keeping its `keepBest` most valuable loot items unsold. Returns
 * null off a Shop, or with nothing to sell.
 */
function sellLoot(myData: any, keep: string[] = [], keepBest: number = 0) {
    if (!onShop(myData)) return null;
    const loot = forSale(myData, keep, keepBest);
    return loot.length > 0 ? new Sell(loot[0].name) : null;
}

/**
 * The first of `wants` the Shop sells that you can pay for and carry, and
 * that you hold fewer than `upTo` of; null if none.
 */
function shopPick(myData: any, wants: string[], upTo: number = 2, credits: number = myData.credits): string | null {
    const robot = me(myData);
    if (robot.items.length >= robot.stats.maxCarry) return null;
    for (const name of wants) {
        const o = offer(myData, name);
        const held = robot.items.filter((i: any) => i.name == name).length;
        if (o && o.price <= credits && held < upTo) return name;
    }
    return null;
}

/**
 * Trades at this level's Shop: looks for it (myData.hasShop) if there's
 * loot to sell, goes there if it has the energy for the walk and
 * there's loot to sell or something in `wants` it could buy; on the Shop,
 * sells loot (except names in `keep`), then buys from `wants` (up to `upTo`
 * of each). Returns null when there's nothing worth doing here.
 */
function visitShop(myData: any, keep: string[] = [], wants: string[] = ['Repair Kit', 'Battery Cell'], upTo: number = 2, keepBest: number = 0) {
    if (!myData.shop) {
        // This level has a Shop it hasn't found yet: look for it if there's loot to sell.
        const selling = myData.hasShop && forSale(myData, keep, keepBest).length > 0;
        return selling && !shouldMoveOn(myData) ? explore(myData) : null;
    }
    if (onShop(myData)) {
        const sell = sellLoot(myData, keep, keepBest);
        if (sell) return sell;
        const pick = shopPick(myData, wants, upTo);
        if (pick) return new Buy(pick);
        // Short of credits for anything it wants: sell the loot it meant to keep, if that pays for it.
        const kept = forSale(myData, keep, 0);
        const all = myData.credits + kept.reduce((s: number, i: any) => s + sellPrice(myData, i), 0);
        const affordable = wants.some((name: string) => { const o = offer(myData, name); return o && o.price <= all && me(myData).items.filter((i: any) => i.name == name).length < upTo; });
        return keepBest > 0 && kept.length && affordable ? sellLoot(myData, keep, 0) : null;
    }
    const selling = forSale(myData, keep, keepBest);
    const credits = myData.credits + selling.reduce((s: number, i: any) => s + sellPrice(myData, i), 0);
    const robot = me(myData);
    const room = robot.items.length - selling.length < robot.stats.maxCarry;
    const worthIt = selling.length > 0 || (room && shopPick(myData, wants, upTo, credits) !== null);
    // Selling makes the robot lighter, so it goes whenever it can reach the Shop at all.
    if (!worthIt || energyTo(myData, myData.shop) * 1.3 > myData.energy) return null;
    return goTo(myData, myData.shop, 'Shop');
}

/** The helpers given to robot programs, in order. */
const HELPERS: Function[] = [checkArg, isPos, me, here, samePlace, itemNamed, itemsHere, lootItems, carriedWorth, onStation, wayDown,
    canWalk, distanceMap, findPath, walkingDistance, nearestTile, isUnseen, isFrontier, exploreTarget, unseenInRange, unknownInRange,
    drainAt, stepEnergy, energyTo, energyToStation, canAfford, shouldMoveOn, findItems, bestItem,
    knownMonsters, otherRobots, weaponRange, canHit, hitDamage, duel, threat, dangerMap, heard, radio, teammates, asTeammate, needsOf, triage, heal, charge, attack, scout, unlock, callTeam, askForHelp, helpTeam, attackTogether, show,
    goTo, lookAround, defend, flee, fetchGear, gearUp, scanWhenUseful, bank, recharge, pickUpHere, headDown, explore,
    trapMap, isTrap, lockedDoors, useWhenNeeded, openVault, twinDoors, openTwinDoor, onShop, sellPrice, offer, forSale, sellLoot, shopPick, visitShop];
