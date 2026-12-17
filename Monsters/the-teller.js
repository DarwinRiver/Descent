// @name The Teller
// @depth 10+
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
//   robot standing in Water (unless it has an Insulated Hull). It never
//   leaves its vault.
//
// It shoots from where it is; it only moves to keep the robot in range.

function run(my) {
    const robot = seenRobot(my);
    if (robot && canShoot(my, robot.pos)) return new Attack(robot.pos);
    if (robot && distance(my.shaft, robot.pos) <= 6) {
        // Move closer, but stay in its vault.
        const step = findPath(my, robot.pos)[0];
        if (step && distance(step, my.shaft) <= 4) return new Move(step);
        return new Wait(3);
    }
    if (distance(here(my), my.shaft) > 1.5) return goTo(my, my.shaft);
    return new Wait(5);
}
