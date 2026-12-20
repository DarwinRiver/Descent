// @name Scavenger
// @depth 17+
// @bulk 3
// @armor 15
// @senses sight 6, hearing 5
// @weight 1.5
// @loot Scrap
// @description Collects loot and hoards it at its den. It has no weapon, but
//   it sneaks up on a robot carrying loot and snatches an item, then runs.
//   Any unequipped item will do: loot, Battery Cells, Repair Kits, a spare
//   Capacitor. Not a Warden Core: that's too heavy to run off with.
//   Destroy it to get back everything it took.
//
// Like Advolition's Pirate. It's fast (bulk 3: a step every 4 ticks), so a
// robot can't outrun it; it can shoot it, or bank its loot before it comes.

let fleeing = 0;          // run until this time (game time counts down)

function run(my) {
    const robot = seenRobot(my);

    // After a snatch, or when shot at: run from the robot for a while.
    if (my.lastHit && my.lastHit.time - my.time < 40) fleeing = my.time - 80;
    if (robot && fleeing && my.time > fleeing) return fleeFrom(my, robot.pos);

    if (robot && robot.loot > 0) {
        // Right next to it: snatch something.
        if (distance(here(my), robot.pos) < 1.5) {
            fleeing = my.time - 120;
            return new Ability('snatch', robot.pos);
        }
        // Close by: sneak up on it.
        if (distance(here(my), robot.pos) <= 5) return goTo(my, robot.pos);
    }
    if (robot && distance(here(my), robot.pos) < 3) return fleeFrom(my, robot.pos);

    // Carrying something: take it home to the den and leave it there.
    if (my.items.length > 0) {
        if (samePlace(here(my), my.home)) return new Drop(my.items[0].name);
        return goTo(my, my.home);
    }

    // Loot in sight (not at its den): go and get it.
    const loot = my.itemsInSight.filter(i => !samePlace(i.pos, my.home));
    if (loot.length > 0) {
        const nearest = loot.sort((a, b) => distance(here(my), a.pos) - distance(here(my), b.pos))[0];
        if (samePlace(here(my), nearest.pos)) return new Take(nearest.name);
        return goTo(my, nearest.pos);
    }
    return wander(my, 8);
}
