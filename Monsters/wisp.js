// @name Wisp
// @depth 31+
// @bulk 5
// @armor 8
// @attack em 2, range 6
// @cloaked
// @senses sight 7, hearing 8
// @pack 1-2
// @weight 2
// @loot item
// @description Cloaked: a scan shows it only within 2 tiles, unless the
//   robot has a Sensor equipped (its shots give it away too). It hits and
//   runs: after each shot it slips away for a few turns, then comes back.
//
// my.lastHit tells a robot where the shot came from, even when it can't see
// the Wisp.

let away = 0;             // turns left running away

function run(my) {
    const robot = seenRobot(my);
    if (robot && away > 0) { away--; return fleeFrom(my, robot.pos); }
    if (robot && canShoot(my, robot.pos)) { away = 3; return new Attack(robot.pos); }
    if (robot) return goTo(my, robot.pos);
    const noise = loudestNoise(my, 40);
    if (noise) return goTo(my, noise.pos);
    return wander(my, 6);
}
