// @name Rust Mite
// @depth 1-6
// @bulk 5
// @armor 3
// @attack kinetic 1, range 1
// @senses sight 4, hearing 5
// @pack 2-4
// @weight 3
// @loot Scrap
// @description Small, slow and weak alone, but they come in packs. They chase
//   a robot they can see close by, and run when the rest of the pack is gone.
//
// Each Rust Mite runs its own copy of this program, with its own variables.
// `my` is what this mite knows: its pos, stats and home, the robot if it
// can see it right now (my.robot), noises it heard, and the mites it can
// see (friends(my)).

let lastSeen = null;      // where it last saw the robot
let lastSeenTime = 0;
let hadFriends = false;   // it was part of a pack

function run(my) {
    if (friends(my).length > 0) hadFriends = true;
    const robot = seenRobot(my);
    if (robot) { lastSeen = robot.pos; lastSeenTime = my.time; }

    // The last of its pack runs from a robot it can see.
    if (robot && hadFriends && friends(my).length === 0) return fleeFrom(my, robot.pos);

    // Close enough to bite: bite.
    if (robot && distance(here(my), robot.pos) < 1.5) return new Attack(robot.pos);

    // Chase what it saw, for a little while after it loses sight of it.
    if (lastSeen && lastSeenTime - my.time < 60 && !samePlace(here(my), lastSeen)) return goTo(my, lastSeen);
    lastSeen = null;
    return wander(my, 4);
}
