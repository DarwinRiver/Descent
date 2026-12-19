// @name The Foreman
// @depth 10+
// @warden
// @where lair
// @bulk 7
// @armor 30
// @attack kinetic 2, range 1
// @senses sight 6, hearing 8
// @loot Warden Core, device
// @description The Warden of Depth 10: it guards the Drop Shaft. Hit it and
//   it calls two Rust Mites from the walls (at most once every 80 ticks, up
//   to 4 alive). Kill the Foreman, or the swarm? Or slip past it and down.
//
// A Warden stays near the shaft: it fights a robot it sees within 5 steps
// of the shaft, and goes back to its post otherwise.

let lastCall = null;

function run(my) {
    // Hit: call for help.
    if (my.lastHit && my.lastHit.time - my.time < 10 && (lastCall === null || lastCall - my.time >= 80)) {
        lastCall = my.time;
        return new Ability('call');
    }
    const robot = seenRobot(my);
    if (robot && distance(here(my), robot.pos) < 1.5) return new Attack(robot.pos);
    if (robot && distance(my.shaft, robot.pos) <= 5) return goTo(my, robot.pos);
    if (distance(here(my), my.shaft) > 1.5) return goTo(my, my.shaft);
    return new Wait(5);
}
