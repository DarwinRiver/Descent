// @name The Foreman
// @depth 20+
// @warden
// @where lair
// @bulk 7
// @armor 60
// @attack kinetic 4, range 1
// @senses sight 6, hearing 8
// @loot Warden Core, device
// @description The Warden of Depth 20: it guards the Drop Shaft. Hit it and
//   it calls two Rust Mites from the walls (at most once every 80 ticks, up
//   to 4 alive). Kill the Foreman, or the swarm? Or slip past it and down.
//   It stays within 5 steps of the shaft, unless something shoots it: then
//   it hunts the shooter for a while, wherever it is.
//
// A Warden stays near the shaft: it fights a robot it sees within 5 steps
// of the shaft, and goes back to its post otherwise. Shot from further off,
// it goes after the shooter for ANGRY ticks after the last hit.

const ANGRY = 60;
let lastCall = null;

function run(my) {
    // Hit: call for help.
    if (my.lastHit && my.lastHit.time - my.time < 10 && (lastCall === null || lastCall - my.time >= 80)) {
        lastCall = my.time;
        return new Ability('call');
    }
    const angry = my.lastHit && my.lastHit.time - my.time < ANGRY;
    const robot = seenRobot(my);
    if (robot && distance(here(my), robot.pos) < 1.5) return new Attack(robot.pos);
    if (robot && (angry || distance(my.shaft, robot.pos) <= 5)) return goTo(my, robot.pos);
    if (angry && !samePlace(here(my), my.lastHit.from)) return goTo(my, my.lastHit.from);
    if (distance(here(my), my.shaft) > 1.5) return goTo(my, my.shaft);
    return new Wait(5);
}
