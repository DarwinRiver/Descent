// Lesson 2: Outfitter
//
// @name Lesson 2: Outfitter
// @description Lesson 1, and it finds, takes and equips the gear it needs:
//   the Capacitor on Depth 5 nearly doubles its battery.
// @designer Descent lessons
// @version 1.0
// @colour gold
//
// The robot starts with a Scanner and a small battery (4500). On Depth 5 a
// supply cache lies in the Landing room: a Capacitor, which adds 4000 to
// the battery once it's equipped. Getting gear takes three steps:
//   find it     scan (new Scan()) to see what's in range: myData.itemMap
//   take it     stand on its tile, then new Take('Capacitor')
//   equip it    new Equip('Capacitor'): carried gear does nothing until
//               it's equipped (a robot can equip 5 items)
// A bigger battery doesn't fill itself: charge it at the Station on Depth 5.
//
// New helpers:
//   fetchGear(myData)   walks to the cache items it has seen and takes them
//   gearUp(myData)      equips the gear it carries (a turn each)
//   headDown(myData)    to the Station (if this level has one to visit), or
//                       the shaft, and down it: Lesson 1's steps in one helper
//
// TRY THIS
//   - Delete gearUp(myData) so it carries the Capacitor without equipping it:
//     where does it run flat now?
//   - Watch myData.maxEnergy on the Station on Depth 5, before and after.
//   - Pick up loot on the way down too (pickUpHere, bestItem): every item
//     makes each step cost more. How deep does it get now? Lesson 3 turns
//     loot into energy instead.

function run(myData) {
    // 1. Gear: equip what it carries, take what it has seen in the cache.
    const action = gearUp(myData) || fetchGear(myData);
    if (action) return action;

    // 2. On a Station with the battery not full: charge (Lesson 1).
    if (onStation(myData) && myData.energy < myData.maxEnergy && myData.stationCharge > 0) return new Wait(100);

    // 3. To the Station (if this level has one), then down.
    return headDown(myData);
}
