// @name Slag Golem
// @depth 11-18
// @bulk 9
// @armor 60
// @attack thermal 4, range 1
// @immune thermal
// @senses sight 5, hearing 6
// @weight 1.5
// @loot item, item
// @description Slow and very tough, and immune to Thermal damage: a Blaster
//   or Arc Welder does nothing to it. It guards the room it stands in,
//   chasing a robot it sees within 6 tiles of its home, and walks over
//   Vents unharmed.
//
// It's the slowest thing in the dungeon (bulk 9): a robot can walk away.

function run(my) {
    const robot = seenRobot(my);
    if (robot && distance(here(my), robot.pos) < 1.5) return new Attack(robot.pos);
    // Chase only near its home; otherwise go back to guarding.
    if (robot && distance(my.home, robot.pos) <= 6) return goTo(my, robot.pos);
    if (distance(here(my), my.home) > 2) return goTo(my, my.home);
    return wander(my, 2);
}
