// Supplier: carries spare Battery Cells for the rest of its team.
//
// @name Supplier
// @description Picks up and buys Battery Cells, watches every teammate's
//   energy, and brings a cell to whoever would run flat first. Pays for them
//   with its cheapest loot, and banks the rest.
// @designer Descent samples
// @version 1.0
// @colour green
// @traits Teamwork
//
// The team (tick Expedition team, and load all four):
//   Scout     goes first and finds the way; the others wait for it.
//   Fighter   follows, collects loot, and fights the Wardens with the Scout.
//   Hauler    carries loot to the Stations, and keeps away from Wardens.
//   Supplier  keeps the others charged, and hauls loot when they're fine.
//
// It doesn't wait to be called: teammates(myData) shows it every robot's energy,
// and asTeammate(myData, mate) how much that robot needs to reach the next Station.
//
// TRY THIS
//   - LOW is how short of energy a teammate must be to get a cell. Try 0.6 (only
//     when it's urgent) and 1.4 (early). Who runs flat then?
//   - Change CELLS to 5. Its bag has 8 places, or 12 with a Cargo Rack: what
//     does the team lose when they're full of cells?
//   - Let it carry Repair Kits too: buy them in trade, and see who needs one
//     with triage(myData, 'heal').

const CELLS = 3;            // Battery Cells to carry
const LOW = 1;              // bring a cell to a teammate with less than this times the energy it needs
const PATIENCE = 1500;      // how long to wait at a Station for the Warden to be beaten
const MARGIN = 0.8;         // energy to keep: under 1, as the Scout's map saves so much walking
const SPARE = 300;          // and keep this much on top
const MIN_WORTH = 10;       // skip loot worth less than this (times the depth's drain)
const GEAR = ['Capacitor', 'Cargo Rack'];                         // fetched and equipped
const KEEP = [...GEAR, 'Battery Cell', 'Repair Kit', 'Keycard'];  // kept, not banked or sold

function cells(myData) {
    return me(myData).items.filter(i => i.name == 'Battery Cell').length;
}

// The share of the energy it needs to reach the next Station that this
// teammate has: under 1, it would run flat on the way.
function energyShare(myData, mate) {
    return mate.energy / energyToStation(asTeammate(myData, mate));
}

// Brings a cell to the teammate that would run flat first, or a Repair Kit it
// found to one that needs it.
function deliver(myData) {
    const jobs = [];
    for (const mate of teammates(myData)) {
        if (mate.distance == Infinity) break;       // the rest are on other levels
        const share = energyShare(myData, mate);
        const charging = mate.onStation && mate.stationCharge > 0;
        const hasCell = mate.items.some(i => i.name == 'Battery Cell');
        const fits = mate.maxEnergy - mate.energy >= 0.8 * Math.min(myData.rules.batteryCharge, mate.maxEnergy);
        if (cells(myData) > 0 && share < LOW && fits && !charging && !hasCell) jobs.push({ mate, item: 'Battery Cell', share });
        if (itemNamed(myData, 'Repair Kit') && mate.needs.heal > 0) jobs.push({ mate, item: 'Repair Kit', share: mate.stats.armor / mate.stats.maxArmor });
    }
    jobs.sort((a, b) => a.share - b.share);
    for (const { mate, item } of jobs) {
        if (mate.distance <= 1.5) return new Use(item, mate.pos);
        if (danger(myData)) continue;               // unarmed: it doesn't walk into a fight
        if (energyTo(myData, mate.pos) < 0.6 * myData.energy) return goTo(myData, mate.pos, `${item} for ${mate.name}`);
    }
    return null;
}

// The loot it can bank, best first: all but the cheapest pieces that would
// pay for a cell (a Shop pays half of what loot is worth).
function spareLoot(myData) {
    const cellPrice = 14 + 7 * myData.depth;        // about
    let budget = 2 * (cellPrice - myData.credits);
    const loot = forSale(myData, KEEP);
    while (loot.length > 0 && budget > 0) budget -= loot.pop().stats.worth;
    return loot;
}

// On a Station: sends that loot up to base, best first.
function bankLoot(myData) {
    const loot = onStation(myData) ? spareLoot(myData) : [];
    return loot.length > 0 ? new Send(loot[0].name) : null;
}

// At a Shop: buys cells, selling its cheapest loot to pay for them.
function trade(myData) {
    const cell = offer(myData, 'Battery Cell');
    if (!myData.shop || !cell || cells(myData) >= CELLS) return null;
    const loot = forSale(myData, KEEP), robot = me(myData);
    const funds = myData.credits + loot.reduce((sum, i) => sum + sellPrice(myData, i), 0);
    if (funds < cell.price) return null;
    if (!onShop(myData)) return energyTo(myData, myData.shop) * 1.3 < myData.energy ? goTo(myData, myData.shop, 'Shop') : null;
    if (myData.credits >= cell.price && robot.items.length < robot.stats.maxCarry) return new Buy('Battery Cell');
    return loot.length > 0 ? new Sell(loot[loot.length - 1].name) : null;
}

// Fills up on cells: from this level's Shop, or lying about.
function stockUp(myData) {
    if (cells(myData) >= CELLS) return null;
    if (myData.hasShop && !myData.shop && !shouldMoveOn(myData, MARGIN, SPARE)) {
        const look = explore(myData);
        if (look) return look;
    }
    const deal = trade(myData);
    if (deal) return deal;
    const found = findItems(myData, { minWorth: 0 })
        .find(f => f.item.name == 'Battery Cell' && canAfford(myData, f.pos, f.item.stats.bulk, MARGIN, SPARE));
    if (!found) return null;
    return samePlace(found.pos, here(myData)) ? new Take('Battery Cell') : goTo(myData, found.pos, 'Battery Cell');
}

// The nearest armed monster it has seen lately that it wouldn't beat.
function danger(myData) {
    for (const m of knownMonsters(myData, 40)) {
        const t = threat(myData, m);
        if (!t.iWin && !t.harmless && t.reach < 40) return m;
    }
    return null;
}

// Keeps away from what would beat it, and looks around when it hears something.
function stayAlive(myData) {
    const fight = defend(myData);
    if (fight) return fight;
    const bad = danger(myData);
    if (bad && !bad.stationary) {
        const faster = bad.stats.bulk < me(myData).stats.bulk;
        if (faster && canHit(myData, bad.pos)) return new Attack(bad.pos);
        const away = flee(myData, bad);
        if (away && !faster) return away;
    }
    const hit = me(myData).lastHit;
    const justHit = hit && hit.time - myData.gameTime < 30;
    if ((heard(myData, 40).length > 0 || justHit) && myData.lastScanTime !== myData.gameTime) {
        const look = lookAround(myData, 20);
        if (look) return look;
    }
    return null;
}

// On a Warden's level: stay on the Station until the team's map shows
// every Warden here destroyed.
let waiting = { depth: 0, since: 0 };
function waitForClear(myData) {
    if (!myData.team || myData.wardens.length == 0 || !onStation(myData)) return null;
    const beaten = myData.monsters.filter(m => m.warden && !m.isAlive);
    if (beaten.length >= myData.wardens.length) return null;
    if (waiting.depth != myData.depth) waiting = { depth: myData.depth, since: myData.gameTime };
    return waiting.since - myData.gameTime < PATIENCE ? new Wait(20) : null;
}

// Fetches the loot it can afford to, and banks it. Null when it's time to move on.
function collect(myData) {
    if (shouldMoveOn(myData, MARGIN, SPARE)) return null;
    const minWorth = MIN_WORTH * myData.drain;
    const take = pickUpHere(myData, minWorth);
    if (take) return take;
    const best = findItems(myData, { minWorth }).find(f => canAfford(myData, f.pos, f.item.stats.bulk, MARGIN, SPARE));
    if (best) return goTo(myData, best.pos, best.item.name);
    // Nothing more to fetch, or the bag is full: back to this level's Station with it.
    if (spareLoot(myData).length > 0 && myData.station && !onStation(myData) && canAfford(myData, myData.station, 0, MARGIN, 0)) return goTo(myData, myData.station, 'bank');
    return null;
}

// On a Station level: looks for loot nobody has seen yet.
function search(myData) {
    if (!myData.hasStation || shouldMoveOn(myData, MARGIN, SPARE)) return null;
    const edge = exploreTarget(myData);
    return edge && canAfford(myData, edge, 0, MARGIN, SPARE) ? goTo(myData, edge, 'explore') : null;
}

function run(myData) {
    return gearUp(myData, ['Scanner', ...GEAR]) || fetchGear(myData, GEAR) || deliver(myData) || bankLoot(myData)
        || useWhenNeeded(myData, { margin: 1 })     // its own cells: only when it must
        || stayAlive(myData) || recharge(myData)
        || waitForClear(myData) || askForHelp(myData) || helpTeam(myData)
        || stockUp(myData) || collect(myData) || (myData.hasStation ? scanWhenUseful(myData) : null) || openVault(myData) || openTwinDoor(myData) || search(myData)
        || headDown(myData);
}
