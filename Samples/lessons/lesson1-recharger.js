// Lesson 1: Recharger
//
// @name Lesson 1: Recharger
// @description Visits the Station on Depth 3 and every 5th level, and
//   charges up there, so it can keep going down much further.
// @designer Descent lessons
// @version 1.0
// @colour teal
//
// Depth 3 and every 5th level (5, 10, 15...) have a Station ◆. Standing on it, the robot
// charges its battery. myData.station is where it is, once it has found
// it (null until then, and on other levels), and myData.nextStation is
// the depth of the next Station the robot hasn't visited yet: when it
// equals myData.depth, this level's Station is still to visit.
//
// A Station holds one full battery for your robot on each level
// (myData.stationCharge): one full charge, not coming back again and again.
//
// TRY THIS
//   - Delete step 1 (the Wait) so it never charges. Where does it run flat now?
//     Compare with Lesson 0.
//   - Charge only to half: myData.energy < myData.maxEnergy / 2. On which
//     seeds does that cost it a level, and why only on some?
//   - Its battery holds 4500, and the Stations on Depth 5 and 10 are five
//     levels apart: where does it run flat? (myData.maxEnergy)
//   - It walks past the Capacitor lying on Depth 5. Lesson 2 takes it.

function run(myData) {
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
