// @name Sentry Turret
// @depth 16+
// @bulk 9
// @armor 24
// @attack thermal 2, range 7
// @senses sight 7, hearing 5
// @weight 2
// @moves never
// @loot item
// @description Never moves. It looks, then a turn later (10 ticks) fires at
//   where it saw the robot. A robot that steps sideways in between is missed;
//   one that stands still (scanning, waiting, shooting) or walks straight
//   along its line of fire is hit. Its range is 7: a Blaster (8) outranges
//   it. Hit from out of sight, it fires back where the shot came from.
//
// Like Advolition's Sentinel. Each look and each shot takes a turn (bulk 9:
// a turn every 10 ticks), so it aims at where the robot WAS one turn ago.

let aim = null;           // where it saw the robot last turn

function run(my) {
    // Fire at where it saw the robot (it may have moved on: then it misses).
    if (aim) {
        const target = aim;
        aim = null;
        if (canShoot(my, target)) return new Attack(target);
    }

    // Look for the robot. Seeing it, take aim for the next turn.
    const robot = seenRobot(my);
    if (robot) {
        aim = robot.pos;
        return new Scan();
    }

    // Shot by something it can't see: fire back along the shot.
    if (my.lastHit && my.lastHit.time - my.time < 20 && canShoot(my, my.lastHit.from)) {
        return new Attack(my.lastHit.from);
    }
    return new Wait(5);
}
