// @name Sentry Turret
// @depth 3+
// @bulk 6
// @armor 24
// @attack thermal 2, range 7
// @senses sight 7, hearing 5
// @weight 2
// @moves never
// @loot item
// @description Never moves. It looks, then fires at where it saw the robot,
//   so a robot that keeps moving is hard to hit. Hit from out of sight, it
//   fires back where the shot came from.
//
// Like Advolition's Sentinel. Each look and each shot takes a turn (bulk 6:
// a turn every 7 ticks), so it aims at where the robot WAS one turn ago.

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
