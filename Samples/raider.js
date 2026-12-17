// Raider
//
// @name Raider
// @description Lesson 7's trader, for shared dungeons: it watches for the other
//   robots, and with rivals on it shoots one carrying loot when it would win
//   the fight. What a destroyed robot carried stays where it fell, for the
//   taking.
// @designer Descent samples
// @version 1.0
// @colour red
//
// In a shared dungeon (myData.shared), every robot plays the same levels at
// once. otherRobots(...) lists the ones you've seen on this level, nearest
// first, with their stats and how much loot they carry. With rivals on
// (myData.rivals), Attack hits robots as it hits monsters.
//
// TRY THIS: race it against Lesson 7 in a shared dungeon with rivals on, then
// with rivals off. Which does better, and why?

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

function raid(myData) {
    if (!myData.rivals) return null;
    for (const r of otherRobots(myData, 20)) {
        if (r.loot === 0) continue;
        if (duel(myData, r).iWin && canHit(myData, r.pos)) return new Attack(r.pos);
    }
    return null;
}

function run(myData) {
    const action = gearUp(myData) || bankLoot(myData) || useWhenNeeded(myData) || defend(myData) || raid(myData);
    if (action) return action;

    // Something it can't beat: get away from it, unless it's too fast to
    // outrun (then fight anyway: running only means being hit from behind).
    const bad = danger(myData);
    if (bad) {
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
