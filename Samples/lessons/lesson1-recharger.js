// Lesson 1: Recharger
//
// @name Lesson 1: Recharger
// @description Visits the Station on every 5th level and charges up there,
//   so it can keep going down much further.
// @designer Descent lessons
// @version 1.0
// @colour teal
// @dungeon calm
//
// It plays in a calm dungeon (no monsters or traps), like Lessons 0-4.
//
// Every 5th level (5, 10, 15...) has a Station ◆. Standing on it, the robot
// charges its battery. myData.station is where it is (null on other
// levels), and myData.nextStation is the depth of the next Station the
// robot hasn't visited yet: when it equals myData.depth, this level's
// Station is still to visit.
//
// TRY THIS
//   - Wait(100) waits 100 ticks. What happens with Wait(10), or Wait(500)?
//   - The deeper it goes, the faster its battery drains (depth pressure:
//     myData.drain). Watch the Station levels: how much does it need to
//     charge each time?
//   - It doesn't pick anything up yet. Lesson 2 does.

function run(myData) {
    // 1. On a Station with the battery not full: wait there to charge.
    if (onStation(myData) && myData.energy < myData.maxEnergy) return new Wait(100);

    // 2. Where to go: this level's Station if we still have to visit it,
    //    else the shaft.
    let target = myData.shaft;
    if (myData.nextStation == myData.depth) target = myData.station;

    // 3. On the shaft (and done with the Station): down we go.
    if (samePlace(here(myData), myData.shaft) && target == myData.shaft) return new Descend();

    // 4. One step towards the target.
    show(target, target == myData.shaft ? 'down' : 'Station');
    return new Move(findPath(myData, target)[0]);
}
