// @name The Archivist
// @depth 35+
// @warden
// @where lair
// @bulk 6
// @armor 60
// @attack em 5, range 6
// @cloaked
// @senses sight 7, hearing 10
// @loot Warden Core, device
// @description The Warden of Depth 35. Cloaked (a scan shows it only within
//   2 tiles, unless the robot has a Sensor), it teleports between three
//   pedestals near the Drop Shaft: every 4 turns, and whenever it's hit.
//   Remember where it was; my.lastHit says where shots came from.
//
// It shoots at a robot it can see from its pedestal; it never walks.

let turns = 0;
let at = 0;

function run(my) {
    turns++;
    const hit = my.lastHit && my.lastHit.time - my.time < 8;
    if (my.pedestals.length > 1 && (hit || turns % 4 === 0)) {
        at = (at + 1) % my.pedestals.length;
        return new Ability('teleport', my.pedestals[at]);
    }
    const robot = seenRobot(my);
    if (robot && canShoot(my, robot.pos)) return new Attack(robot.pos);
    return new Wait(4);
}
