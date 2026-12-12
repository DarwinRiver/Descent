// Delver: a sample robot that dives, and searches each Station level.
//
// @name Delver
// @description Dives through ordinary levels. On each Station level it
//   scans, collects the best loot it can afford, banks it at the Station,
//   recharges, and dives on.
// @designer Descent samples
// @version 1.1
// @colour teal
//
// Why only on Station levels? Every item it carries makes each step cost
// more energy, on every level until it's banked, and deeper levels drain
// more (depth pressure). Loot picked up on a Station level is banked a few
// steps later, so it costs almost nothing to carry.
//
// What it does, in order:
//   1. Equips its Scanner, Armor and Blaster.
//   2. On a Station: banks its loot, then charges up to full.
//   3. On a Station level it hasn't banked on yet, while it can afford to:
//      picks up loot here, scans new ground, fetches the best loot it knows
//      of, and explores.
//   4. Otherwise heads on: to the Station, or down the shaft.
//
// TRY THIS
//   - COLLECT_BEFORE = 1 also collects on the level above each Station.
//     Does the extra loot pay for carrying it one level further?
//   - MARGIN and SPARE decide how careful it is with energy.
//   - MIN_WORTH skips cheap loot (it's multiplied by the depth's drain, so
//     it rises as loot gets more valuable deeper down).
//   - There are no monsters yet, but it carries its Blaster and Armor
//     everywhere (bulk 4 on every step). What if it dropped them?

const COLLECT_BEFORE = 0;   // collect on levels this many above a Station, and on the Station level
const MARGIN = 1.3;         // plan for this many times the energy it expects to need
const SPARE = 300;          // and keep this much on top
const MIN_WORTH = 10;

function run(myData) {
    const action = gearUp(myData) || bank(myData) || recharge(myData);
    if (action) return action;

    const collecting = myData.nextStation - myData.depth <= COLLECT_BEFORE;
    if (collecting) {
        const minWorth = MIN_WORTH * myData.drain;
        const take = pickUpHere(myData, minWorth);
        if (take) return take;
        if (!shouldMoveOn(myData, MARGIN, SPARE)) {
            const scan = scanWhenUseful(myData);
            if (scan) return scan;
            const best = bestItem(myData, { minWorth, affordable: true });
            if (best) return goTo(myData, best.pos, best.item.name);
            const edge = exploreTarget(myData);
            if (edge && canAfford(myData, edge, 0, MARGIN, SPARE)) return goTo(myData, edge, 'explore');
        }
    }
    return headDown(myData);
}
