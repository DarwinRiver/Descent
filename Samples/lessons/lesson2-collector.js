// Lesson 2: Collector
//
// @name Lesson 2: Collector
// @description Scans each level as it lands and picks up loot near its way
//   down, then charges at Stations as before.
// @designer Descent lessons
// @version 1.0
// @colour gold
// @dungeon calm
//
// It plays in a calm dungeon (no monsters or traps), like Lessons 0-4.
//
// Exploring charts each level's layout and shows its loot: the robot scans
// with its Scanner (new Scan(), 5 extra energy) to see what's in range.
// What it has seen is in myData.itemMap[x][y].
//
// Gear. The robot starts with only a Scanner. On Depth 2 a supply cache
// (Blaster, Armor, Kinetic Shield) lies in the Landing room. Getting gear
// takes three steps: find it (Scan), take it (new Take(name) on its tile)
// and equip it (new Equip(name)). Carried gear does nothing until it's
// equipped. Monsters arrive on Depth 3 in a normal dungeon, so a robot that
// skips the cache meets them unarmed.
//
// New helpers:
//   fetchGear(myData)       walks to the cache items it has seen and takes
//                           them (a turn each)
//   gearUp(myData)          equips the gear it carries: Armor, Blaster,
//                           Railgun, Kinetic Shield (a turn each)
//   scanWhenUseful(myData)  scans if there's new ground in range
//   pickUpHere(myData)      takes the best item on this tile
//   bestItem(myData, { maxSteps: 12 })  the best loot within 12 steps:
//                           { pos, item, steps, value }, or null
//   goTo(myData, pos, note) one step towards pos (and shows the plan)
//   headDown(myData)        to the Station (if this level has one to
//                           visit) or the shaft, and down it
//
// But watch the "Carrying" number: loot only counts when it's banked at a
// Station (lesson 3), and every item makes each step slower and costlier.
//
// TRY THIS
//   - Switch the Dungeon to Normal (monsters arrive on Depth 3) and race it.
//     Then delete gearUp(myData) so it carries its gear without equipping
//     it: what ends every run now, and where? Put it back, and add
//     defend(myData) || in front of it (Lesson 5) so it shoots back: how
//     deep now? (It also picks up the cache as loot, so deleting only
//     fetchGear changes little here: robots that don't collect need it.)
//   - Change maxSteps. With 0 it only takes what it finds underfoot: does it
//     get deeper? (It only knows the loot it has scanned, so 30 changes
//     nothing: nothing it knows is more than about 12 steps away.)
//   - Compare its depth with Lesson 1's on the same seed (add both robots).

function run(myData) {
    const action = gearUp(myData) || fetchGear(myData);
    if (action) return action;

    if (onStation(myData) && myData.energy < myData.maxEnergy) return new Wait(100);

    const take = pickUpHere(myData);
    if (take) return take;

    const scan = scanWhenUseful(myData);
    if (scan) return scan;

    const best = bestItem(myData, { maxSteps: 12 });
    if (best) return goTo(myData, best.pos, best.item.name);

    return headDown(myData);
}
