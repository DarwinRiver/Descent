// @name Leech Drone
// @depth 6-14
// @bulk 6
// @armor 12
// @attack em 1, range 5
// @drain 150
// @senses sight 6, hearing 6
// @pack 1
// @weight 1.5
// @loot item
// @description Hovers at range and fires EM bolts: each hit drains 150
//   energy from the robot's battery (and EM slows it). It backs off from a
//   robot that comes within 3 tiles, so chasing one costs more than it pays.
//
// EM damage is doubled for a robot standing in Water (unless it has an
// Insulated Hull), and the Flooded Vaults are full of Water.

let lastSeen = null;
let lastSeenTime = 0;

function run(my) {
    const robot = seenRobot(my);
    if (robot) { lastSeen = robot.pos; lastSeenTime = my.time; }
    if (robot) {
        // Too close: back off. In range: fire. Else close in.
        if (distance(here(my), robot.pos) < 3) return fleeFrom(my, robot.pos);
        if (canShoot(my, robot.pos)) return new Attack(robot.pos);
        return goTo(my, robot.pos);
    }
    // Follow where it last saw the robot for a while, then drift.
    if (lastSeen && lastSeenTime - my.time < 100 && !samePlace(here(my), lastSeen)) return goTo(my, lastSeen);
    lastSeen = null;
    return wander(my, 5);
}
