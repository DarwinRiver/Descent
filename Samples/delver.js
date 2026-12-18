// Delver: a sample robot that dives, survives, and searches each Station level.
//
// @name Delver
// @description Dives through ordinary levels. On each Station level it
//   scans, collects the best loot it can afford, banks it at the Station,
//   recharges and repairs, and dives on. It fights the monsters it can beat
//   and keeps away from the rest. It keeps Repair Kits and Battery Cells
//   for the way down, and opens vaults on Station levels.
// @designer Descent samples
// @version 3.0
// @colour teal
//
// Why collect only on Station levels? Every item it carries makes each step
// cost more energy, and makes it slower in a fight, on every level until
// it's banked. Loot picked up on a Station level is banked a few steps later.
//
// What it does, in order:
//   1. Equips what it has (a Railgun, if it finds one).
//   2. On a Station: banks its loot (but keeps its Repair Kits and such).
//   3. Uses a Repair Kit at half armor, a Battery Cell when it's short of
//      energy for the next Station, an EMP Charge when monsters crowd it.
//   4. Fires at any monster it has seen lately that it would beat.
//   5. Gets away from monsters it wouldn't beat (but fights back against
//      ones too fast to outrun).
//   6. Scans when it hears something, or has just been hit.
//   7. On a Station: charges up to full (that repairs its armor too).
//   8. Picks up handy devices close by, on any level.
//   9. On a Station level, while it can afford to: collects loot, and
//      opens the vault if it has a Keycard.
//  10. Otherwise heads on: to the Station, or down the shaft.
//
// TRY THIS
//   - MARGIN and SPARE decide how careful it is with energy.
//   - LISTEN: how recent a noise must be to make it scan. Scans make noise
//     too, and Rust Hounds hunt by sound.
//   - Equip a Thermal Shield against Sentry Turrets: which item would you
//     give up for it? (4 can be equipped.)

const MARGIN = 1.3;         // plan for this many times the energy it expects to need
const SPARE = 300;          // and keep this much on top
const MIN_WORTH = 10;       // skip loot worth less than this (times the depth's drain)
const LISTEN = 40;          // scan when it has heard a noise in the last this many ticks
const HANDY = ['Repair Kit', 'Battery Cell', 'Keycard', 'EMP Charge'];   // kept, not banked

function danger(myData) {
    for (const m of knownMonsters(myData, 40)) {
        const t = threat(myData, m);
        if (!t.iWin && !t.harmless && t.reach < 40) return m;
    }
    return null;
}

function bankLoot(myData) {
    if (!onStation(myData)) return null;
    const loot = lootItems(myData).filter(i => !HANDY.includes(i.name)).sort((a, b) => b.stats.worth - a.stats.worth);
    return loot.length > 0 ? new Send(loot[0].name) : null;
}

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

    // A Sentry Turret never moves: fleeing it only walks back into its range
    // later. Keep moving instead (goTo keeps out of its reach where it can).
    const bad = danger(myData);
    if (bad && !bad.stationary) {
        const faster = !bad.stationary && bad.stats.bulk < me(myData).stats.bulk;
        if (faster && canHit(myData, bad.pos)) return new Attack(bad.pos);
        const away = flee(myData, bad);
        if (away && !faster) return away;
    }

    const hit = me(myData).lastHit;
    const justHit = hit && hit.time - myData.gameTime < 30;
    if ((heard(myData, LISTEN).length > 0 || justHit) && myData.lastScanTime !== myData.gameTime) {
        const look = lookAround(myData, 20);
        if (look) return look;
    }

    const charge = recharge(myData);
    if (charge) return charge;

    if (!shouldMoveOn(myData, MARGIN, SPARE)) {
        const handy = fetchHandy(myData);
        if (handy) return handy;
    }

    if (myData.nextStation == myData.depth && !shouldMoveOn(myData, MARGIN, SPARE)) {
        const minWorth = MIN_WORTH * myData.drain;
        const work = pickUpHere(myData, minWorth) || scanWhenUseful(myData) || openVault(myData);
        if (work) return work;
        const best = bestItem(myData, { minWorth, affordable: true });
        if (best) return goTo(myData, best.pos, best.item.name);
        const edge = exploreTarget(myData);
        if (edge && canAfford(myData, edge, 0, MARGIN, SPARE)) return goTo(myData, edge, 'explore');
    }
    return headDown(myData);
}
