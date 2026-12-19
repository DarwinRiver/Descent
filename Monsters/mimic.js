// @name Mimic
// @depth 29+
// @bulk 5
// @armor 30
// @attack kinetic 4, range 1
// @senses sight 3, hearing 3
// @weight 1
// @disguise treasure
// @moves never
// @loot item, item
// @description Sits still and shows on the robot's map as a treasure. It's
//   found out when the robot comes right next to it (or bumps into it), or
//   scans it with an Analyzer equipped. Then it bites. It never moves, so a
//   robot that steps back is safe.
//
// A treasure lying alone in the middle of a room may not be a treasure.

function run(my) {
    const robot = seenRobot(my);
    // Bite whatever comes next to it.
    if (robot && distance(here(my), robot.pos) < 1.5) return new Attack(robot.pos);
    return new Wait(5);
}
