// Lesson 4: Budgeter
//
// @name Lesson 4: Budgeter
// @description Explores Station levels for loot, but only as far as its
//   battery allows: it always keeps enough to reach the next Station.
// @designer Descent lessons
// @version 1.0
// @colour vermilion
// @dungeon calm
//
// It plays in a calm dungeon (no monsters or traps), like Lessons 0-4.
//
// The robot can estimate its energy before it spends it:
//   energyToStation(myData)  about how much it takes to reach the next
//                            Station from here (through every level on the way)
//   canAfford(myData, pos, extraBulk, margin, spare)
//                            true if it can go to pos (picking up extraBulk
//                            there) and still reach the next Station, with
//                            margin times the estimate plus spare to be safe
//   shouldMoveOn(myData, margin, spare)
//                            true when it's time to stop exploring
//   bestItem(myData, { affordable: true })  only loot it can afford to fetch
//
// Loot gathered on a Station level is banked a few steps later, so it costs
// almost nothing to carry. That's where this robot collects; on other levels
// it heads straight down.
//
// TRY THIS
//   - MARGIN = 1.5 or 2.5: braver, or more careful? Run trials for each and
//     compare.
//   - COLLECT_BEFORE = 1 also collects on the level above each Station.
//   - Switch the Dungeon to Normal and race it again: monsters end most
//     of its expeditions within a few levels. Add fetchGear(myData) after
//     gearUp(myData) (Lesson 2) so it arms itself on Depth 2, and
//     defend(myData) || in front so it shoots back: how much deeper now?
//     (Armed but never shooting, it walks into the first monster in its
//     way until its program is stopped.) Lesson 5 deals with monsters
//     properly. (In a calm
//     dungeon the gear is just weight, so this lesson leaves it.)

const MARGIN = 2.0;         // plan for this many times the energy it expects to need
const SPARE = 300;          // and keep this much on top
const COLLECT_BEFORE = 0;   // also collect this many levels above a Station

function run(myData) {
    const action = gearUp(myData) || bank(myData) || recharge(myData);
    if (action) return action;

    const collecting = myData.nextStation - myData.depth <= COLLECT_BEFORE;
    if (collecting && !shouldMoveOn(myData, MARGIN, SPARE)) {
        const minWorth = 10 * myData.drain;
        const work = pickUpHere(myData, minWorth) || scanWhenUseful(myData);
        if (work) return work;

        const best = bestItem(myData, { minWorth, affordable: true });
        if (best) return goTo(myData, best.pos, best.item.name);

        const edge = exploreTarget(myData);
        if (edge && canAfford(myData, edge, 0, MARGIN, SPARE)) return goTo(myData, edge, 'explore');
    }
    return headDown(myData);
}
