// @name The Teller
// @depth 25+
// @warden
// @where lair
// @bulk 7
// @armor 50
// @attack em 2, range 4
// @drain 200
// @senses sight 6, hearing 8
// @loot Warden Core, device
// @description The Warden of Depth 25, in a flooded vault around the Drop
//   Shaft. Its EM bolts drain 200 energy a hit, and do double damage to a
//   robot standing in Water (unless it has an Insulated Hull). It fires in
//   volleys of 3, then stops to count what it took: read its code to time a
//   dash. It keeps to its vault; shot from beyond its own range, it ducks out
//   of the shooter's line of fire and stays out of it for a while. Shot from
//   out of range again, or with no cover to duck behind, it comes after the
//   shooter until it can shoot back.
//
// It shoots from where it is; it only moves to keep the robot in range.
// After every 3 bolts it counts for COUNT turns (bulk 7: a turn every 8
// ticks), and doesn't shoot.

const VOLLEY = 3;
const COUNT = 4;

function run(my) {
    const m = my.memory;
    // Remember a shooter that hit it from out of its reach.
    const hit = my.lastHit;
    if (hit && hit.time !== m.snipeTime && !canShoot(my, hit.from)) {
        m.snipeTime = hit.time; m.snipeAt = hit.from;
        m.snipeHits = (m.snipeHits || 0) + 1;
    }
    const sniped = m.snipeAt && m.snipeTime - my.time < 150;
    // Shot from beyond its reach twice: leave the vault and go after the shooter.
    if (sniped && m.snipeHits >= 2 && !canShoot(my, m.snipeAt)) return goTo(my, m.snipeAt);
    // Shot from out of its reach: step out of the line of fire if it can.
    if (hit && hit.time - my.time < 30 && !canShoot(my, hit.from)) {
        const h = here(my);
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
            const p = new Vector(h.x + dx, h.y + dy);
            if ((dx || dy) && canWalk(my, p.x, p.y) && distance(p, my.shaft) <= 4 && !inSight(my, p, my.lastHit.from)) return new Move(p);
        }
        // No cover: leave the vault and go after the shooter until it's in range.
        return goTo(my, my.lastHit.from);
    }
    if (m.counting > 0) { m.counting--; return new Wait(8); }
    const robot = seenRobot(my);
    if (robot && canShoot(my, robot.pos)) {
        m.shots = (m.shots || 0) + 1;
        if (m.shots >= VOLLEY) { m.shots = 0; m.counting = COUNT; }
        return new Attack(robot.pos);
    }
    if (robot && distance(my.shaft, robot.pos) <= 6) {
        // Move closer, but stay in its vault.
        const step = findPath(my, robot.pos)[0];
        if (step && distance(step, my.shaft) <= 4) return new Move(step);
        return new Wait(3);
    }
    if (distance(here(my), my.shaft) > 1.5) {
        // Recently sniped: don't walk back into the shooter's sight.
        const step = findPath(my, my.shaft)[0];
        if (sniped && step && inSight(my, step, m.snipeAt)) return new Wait(5);
        return goTo(my, my.shaft);
    }
    return new Wait(5);
}
