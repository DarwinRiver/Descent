// First Steps: the simplest robot that gets anywhere.
//
// @name First Steps
// @description Equips its Scanner, walks to each Station and charges up,
//   and goes down every shaft. It never picks anything up.
// @designer Descent samples
// @version 1.0
// @colour gold
//
// The game calls run(myData) every turn. myData is everything the robot
// knows; run returns one action. The Landing's survey plate tells it where
// the shaft (myData.shaft) and the Station (myData.station) are.
//
// TRY THIS
//   - Make it pick up anything it walks over: return new Take(name) when
//     itemsHere(myData) isn't empty. Does carrying loot slow it down?
//   - Bank what it carries at each Station: new Send(name) while on one.

function run(myData) {
    // 1. Equip the Scanner (the starting kit isn't equipped).
    const scanner = itemNamed(myData, 'Scanner');
    if (!scanner.isEquipped) return new Equip('Scanner');

    // 2. On a Station: wait there until the battery is full.
    if (onStation(myData) && myData.energy < myData.maxEnergy) return new Wait(100);

    // 3. Where to: this level's Station, if it has one we haven't been to,
    //    else the shaft.
    let target = myData.shaft;
    if (myData.nextStation == myData.depth) target = myData.station;

    // 4. On the shaft: go down. Otherwise take the next step there.
    if (samePlace(here(myData), myData.shaft) && target == myData.shaft) return new Descend();
    const route = findPath(myData, target);
    return new Move(route[0]);
}
