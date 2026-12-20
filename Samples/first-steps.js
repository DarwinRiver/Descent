// First Steps: the simplest robot that gets anywhere.
//
// @name First Steps
// @description Walks to each Station and charges up,
//   and goes down every shaft. It never picks anything up.
// @designer Descent samples
// @version 1.0
// @colour gold
//
// The game calls run(myData) every turn. myData is everything the robot
// knows; run returns one action. It explores each level until it has seen
// the shaft (myData.shaft) and, on every 5th level, the Station
// (myData.station).
//
// TRY THIS
//   - Make it pick up anything it walks over: return new Take(name) when
//     itemsHere(myData) isn't empty. Does carrying loot slow it down?
//   - Bank what it carries at each Station: new Send(name) while on one.

function run(myData) {
    // 0. Pick up and equip the supply cache on Depth 6 (Blaster, Armor, Kinetic Shield),
    //    and shoot back at monsters it would beat (they don't step aside).
    const gear = gearUp(myData) || fetchGear(myData) || defend(myData);
    if (gear) return gear;

    // 1. On a Station with the battery not full, and charge left in the Station: wait there to charge.
    if (onStation(myData) && myData.energy < myData.maxEnergy && myData.stationCharge > 0) return new Wait(100);

    // 2. This level has a Station we haven't visited: find it and go there.
    if (myData.nextStation == myData.depth) {
        if (myData.station == null) return explore(myData);
        return goTo(myData, myData.station, 'Station');
    }

    // 3. Otherwise: find the shaft, go there, and down.
    if (myData.shaft == null) return explore(myData);
    if (samePlace(here(myData), myData.shaft)) return new Descend();
    return goTo(myData, myData.shaft, 'down');
}
