// @name Crucible
// @depth 30+
// @warden
// @where lair
// @bulk 6
// @armor 90
// @attack thermal 15, range 1
// @immune thermal
// @senses sight 6, hearing 8
// @loot Warden Core, device
// @description The Warden of Depth 30, immune to Thermal. Each turn it
//   flares heat over a 3 × 3 patch two tiles from the Drop Shaft, in turn
//   north, east, south and west of it, and burns what stands there. Read the
//   pattern and time your moves; and it bites what comes next to it.
//   Shot by a robot it can't reach, it leaves the shaft and goes after the
//   shooter, for 60 ticks after the last hit, then goes back to the shaft.
//
// The pattern never changes, so a robot can count its turns (bulk 6: a turn
// every 7 ticks).

const PATTERN = [[0, -2], [2, 0], [0, 2], [-2, 0]];
let turn = 0;

const ANGRY = 60;   // ticks it hunts a shooter after the last hit

function run(my) {
    const robot = seenRobot(my);
    if (robot && distance(here(my), robot.pos) < 1.5) return new Attack(robot.pos);
    // Shot from further off: go after the shooter (its flares only reach its lair).
    const hit = my.lastHit;
    if (hit && hit.time - my.time < ANGRY && distance(here(my), hit.from) >= 1.5) {
        const target = robot && distance(robot.pos, hit.from) < 3 ? robot.pos : hit.from;
        return goTo(my, target);
    }
    // The hunt over, back to the shaft before flaring again.
    if (distance(here(my), my.shaft) > 1.5) return goTo(my, my.shaft);
    const [dx, dy] = PATTERN[turn % PATTERN.length];
    turn++;
    return new Ability('flare', new Vector(my.shaft.x + dx, my.shaft.y + dy));
}
