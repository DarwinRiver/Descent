// Lesson 3: Trader
//
// @name Lesson 3: Trader
// @description Lesson 2, and it trades: on a Shop level it collects loot,
//   sells it, and buys Battery Cells to get past the long gaps between
//   Stations.
// @designer Descent lessons
// @version 1.0
// @colour teal
//
// Past Depth 10 the Stations are too far apart for one battery. The first
// Shop is on Depth 9; after that, one level in each stretch of five
// (Depth 12-14, 17-19, ...) has one. Like the Station, the robot has to find it:
//   myData.hasShop               this level has a Shop
//   myData.shop                  where it is, once seen (null until then)
//   myData.stock                 its price list: [{ name, price, count }]
//   myData.credits               what it has to spend
// On the Shop:
//   new Sell('Ruby')             sells a carried item for half its worth
//   new Buy('Battery Cell')      buys from the price list
//   new Use('Battery Cell')      later: adds energy, even beyond a Station
// Loot it still carries at a Station can be sent up to base: new Send(name).
// Banked loot is the score's wealth; credits don't count.
//
// Most of its runs end stuck behind a monster from Depth 16 on: it can't
// fight yet. That's what Lesson 4 teaches.
//
// New helpers:
//   pickUpHere(myData)                the best item on this tile
//   bestItem(myData, { maxSteps })    the best loot it knows, close by
//   visitShop(myData, keep, wants, upTo, keepBest)  sells loot (except
//                                     keep, and its keepBest most valuable
//                                     items), buys up to upTo of each of wants
//   useWhenNeeded(myData)             uses a Battery Cell when it's low
//   lootItems(myData)                 carried items that aren't equipped
//
// TRY THIS
//   - Buy no Battery Cells (change the 3 to 0): how much shallower does it
//     end? Then try 6. (Race them in dungeons class14, class83 and class99:
//     buying none shows in all three, buying 6 only in class83 and class99.
//     In some other dungeons it makes no difference.)
//   - Collect on every level, not only Shop levels. Deeper, or flat sooner?
//   - It sells all its loot, so it banks nothing: its score is depth alone.
//     Set BANK_BEST = 1: it keeps its most valuable item instead of selling
//     it, and banks it at the next Station. Does the score go up, or does the
//     weight cost depth? (Adding a name to HANDY won't do it: HANDY items are
//     never sold, but never banked either.)

const HANDY = ['Battery Cell'];      // kept for the robot's own use: never sold or banked
const BANK_BEST = 0;                 // how many of its most valuable loot items to keep from the Shop, to bank at the next Station

// On a Station: sends its loot up to base, best first, keeping HANDY items.
function bankLoot(myData) {
    if (!onStation(myData)) return null;
    const loot = lootItems(myData).filter(i => !HANDY.includes(i.name))
        .sort((a, b) => b.stats.worth - a.stats.worth);
    return loot.length > 0 ? new Send(loot[0].name) : null;
}

function run(myData) {
    // 1. Gear (Lesson 2), Battery Cells when low, banking at Stations.
    const action = gearUp(myData) || bankLoot(myData) || fetchGear(myData) || useWhenNeeded(myData);
    if (action) return action;

    // 2. Charge at Stations (Lesson 1).
    if (onStation(myData) && myData.energy < myData.maxEnergy && myData.stationCharge > 0) return new Wait(100);

    // 3. A Shop level: find the Shop, trade, and collect loot to sell.
    if (myData.hasShop) {
        if (myData.shop == null) return explore(myData);
        const trade = visitShop(myData, HANDY, ['Battery Cell'], 3, BANK_BEST);
        if (trade) return trade;
        const take = pickUpHere(myData);
        if (take) return take;
        const best = bestItem(myData, { maxSteps: 15 });
        if (best) return goTo(myData, best.pos, best.item.name);
    }

    // 4. Down.
    return headDown(myData);
}
