// @name The Teller
// @depth 15+
// @warden
// @where lair
// @bulk 7
// @armor 50
// @attack em 2, range 4
// @drain 200
// @senses sight 6, hearing 8
// @loot Warden Core, device
// @description The Warden of Depth 10, in a flooded vault around the Drop
//   Shaft. Its EM bolts drain 200 energy a hit, and do double damage to a
//   robot standing in Water (unless it has an Insulated Hull). It fires in
//   volleys of 3, then stops to count what it took: read its code to time a
//   dash. It never leaves its vault.
//
// It shoots from where it is; it only moves to keep the robot in range.
// After every 3 bolts it counts for COUNT turns (bulk 7: a turn every 8
// ticks), and doesn't shoot.

const VOLLEY = 3;
const COUNT = 4;

function run(my) {
    const m = my.memory;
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
    if (distance(here(my), my.shaft) > 1.5) return goTo(my, my.shaft);
    return new Wait(5);
}
