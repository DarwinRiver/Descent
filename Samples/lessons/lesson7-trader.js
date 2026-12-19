// Lesson 7: Trader
//
// @name Lesson 7: Trader
// @description Lesson 6, and it trades at Shops: on a Shop level it collects
//   loot like on a Station level, sells it at the Shop, and buys Repair Kits
//   and Battery Cells to keep going deeper.
// @designer Descent lessons
// @version 1.0
// @colour teal
//
// The first Shop is on Depth 9; after that, one level in each stretch of five
// (Depth 12-14, 17-19, ...) has a Shop.
// Like the Station, the robot has to find it. Once it has seen it:
//   myData.shop                  where it is (null until then, and on other levels)
//   myData.stock                 its price list: [{ name, price, count }]
//   myData.credits               what it has to spend
// On the Shop:
//   new Sell('Ruby')             sells a carried item for half its worth
//   new Buy('Repair Kit')        buys from the price list
// Shops pay half of what an item is worth and charge more than it's worth,
// and credits don't count in the score. A Shop is for loot that would never
// reach a Station: turn it into what keeps the robot going.
// Helpers:
//   visitShop(myData, keep, wants)   goes to the Shop if it's worth it, sells
//                                    loot (except keep), buys from wants
//   sellLoot(myData, keep), shopPick(myData, wants), offer(myData, name),
//   sellPrice(myData, item), onShop(myData)
//
// TRY THIS
//   - Buy a Railgun when the Shop has one and there's credit to spare: does
//     it get past the Sentry Turrets more often?
//   - Collect on the levels just before a Shop too, and sell it all there.
//   - Should it keep its credits for a later Shop, where kits cost more but
//     it needs them more?

const MARGIN = 1.3;
const SPARE = 300;
const HANDY = ['Repair Kit', 'Battery Cell', 'Keycard', 'EMP Charge'];   // kept, not banked

// The nearest armed monster it has seen lately that it wouldn't beat.
function danger(myData) {
    for (const m of knownMonsters(myData, 40)) {
        const t = threat(myData, m);
        if (!t.iWin && !t.harmless && t.reach < 40) return m;
    }
    return null;
}

// On a Station: banks its loot, but keeps the handy devices.
function bankLoot(myData) {
    if (!onStation(myData)) return null;
    const loot = lootItems(myData).filter(i => !HANDY.includes(i.name)).sort((a, b) => b.stats.worth - a.stats.worth);
    return loot.length > 0 ? new Send(loot[0].name) : null;
}

// Handy devices close by (on any level): it takes them.
function fetchHandy(myData) {
    const robot = me(myData);
    if (robot.items.length >= robot.stats.maxCarry) return null;
    const here = itemsHere(myData).find(i => HANDY.includes(i.name));
    if (here) return new Take(here.name);
    const near = findItems(myData, { maxSteps: 10, affordable: true }).find(f => HANDY.includes(f.item.name));
    return near ? goTo(myData, near.pos, near.item.name) : null;
}

function run(myData) {
    const action = gearUp(myData) || fetchGear(myData) || bankLoot(myData) || useWhenNeeded(myData) || defend(myData);
    if (action) return action;

    // Something it can't beat: get away from it, unless it's too fast to
    // outrun (then fight anyway: running only means being hit from behind).
    // A Sentry Turret never moves: fleeing it only walks back into its range
    // later. Keep moving instead (goTo keeps out of its reach where it can).
    const bad = danger(myData);
    if (bad && !bad.stationary) {
        const faster = !bad.stationary && bad.stats.bulk < me(myData).stats.bulk;
        if (faster && canHit(myData, bad.pos)) return new Attack(bad.pos);
        const away = flee(myData, bad);
        if (away && !faster) return away;
    }

    // Heard something, or just hit: look around (once).
    const hit = me(myData).lastHit;
    const justHit = hit && hit.time - myData.gameTime < 30;
    if ((heard(myData, 40).length > 0 || justHit) && myData.lastScanTime !== myData.gameTime) {
        const look = lookAround(myData, 20);
        if (look) return look;
    }

    const charge = recharge(myData);
    if (charge) return charge;


    // Handy devices close by, on any level, while it can afford them.
    if (!shouldMoveOn(myData, MARGIN, SPARE)) {
        const handy = fetchHandy(myData);
        if (handy) return handy;
    }

    // Trade at the Shop: sell loot, buy Repair Kits and Battery Cells.
    const trade = visitShop(myData, HANDY, ['Repair Kit', 'Battery Cell'], 2);
    if (trade) return trade;

    // Collect on Station and Shop levels while it can afford to (Lesson 4):
    // loot found here is banked or sold a few steps later.
    const tradeLevel = myData.nextStation == myData.depth || myData.shop;
    if (tradeLevel && !shouldMoveOn(myData, MARGIN, SPARE)) {
        const minWorth = 10 * myData.drain;
        const work = pickUpHere(myData, minWorth) || scanWhenUseful(myData) || openVault(myData);
        if (work) return work;
        const best = bestItem(myData, { minWorth, affordable: true });
        if (best) return goTo(myData, best.pos, best.item.name);
        const edge = exploreTarget(myData);
        if (edge && canAfford(myData, edge, 0, MARGIN, SPARE)) return goTo(myData, edge, 'explore');
    }
    return headDown(myData);
}
