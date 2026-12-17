// @name Archive Spider
// @depth 19+
// @bulk 4
// @armor 25
// @attack kinetic 3, em 3, range 1
// @senses sight 5, hearing 8
// @weight 1.5
// @loot item
// @description Patrols the Crypts and lays hidden traps (Snares and Shock
//   Plates, up to 4) where it walks. It bites a robot that comes close and
//   chases one it can see.
//
// A Sensor finds its traps like any others.

function run(my) {
    const robot = seenRobot(my);
    if (robot && distance(here(my), robot.pos) < 1.5) return new Attack(robot.pos);
    if (robot) return goTo(my, robot.pos);
    // Now and then, lay a trap where it stands.
    if (my.random() < 0.08) return new Ability('trap');
    return wander(my, 8);
}
