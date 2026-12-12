// Delver: a sample robot that dives, survives, and searches each Station level.
//
// @name Delver
// @description Dives through ordinary levels. On each Station level it
//   scans, collects the best loot it can afford, banks it at the Station,
//   recharges and repairs, and dives on. It fights the monsters it can beat
//   and keeps away from the rest.
// @designer Descent samples
// @version 2.0
// @colour teal
//
// Why collect only on Station levels? Every item it carries makes each step
// cost more energy, and makes it slower in a fight, on every level until
// it's banked. Loot picked up on a Station level is banked a few steps later.
//
// What it does, in order:
//   1. Equips what it has (a Railgun, if it finds one).
//   2. On a Station: banks its loot.
//   3. Fires at any monster it has seen lately that it would beat.
//   4. Gets away from monsters it wouldn't beat (but fights back against
//      ones too fast to outrun).
//   5. Scans when it hears something, or has just been hit.
//   6. On a Station: charges up to full (that repairs its armor too).
//   7. On a Station level, while it can afford to: collects loot.
//   8. Otherwise heads on: to the Station, or down the shaft.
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

function danger(myData) {
    for (const m of knownMonsters(myData, 40)) {
        const t = threat(myData, m);
        if (!t.iWin && !t.harmless && t.reach < 40) return m;
    }
    return null;
}

function run(myData) {
    const action = gearUp(myData) || bank(myData) || defend(myData);
    if (action) return action;

    const bad = danger(myData);
    if (bad) {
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

    if (myData.nextStation == myData.depth && !shouldMoveOn(myData, MARGIN, SPARE)) {
        const minWorth = MIN_WORTH * myData.drain;
        const work = pickUpHere(myData, minWorth) || scanWhenUseful(myData);
        if (work) return work;
        const best = bestItem(myData, { minWorth, affordable: true });
        if (best) return goTo(myData, best.pos, best.item.name);
        const edge = exploreTarget(myData);
        if (edge && canAfford(myData, edge, 0, MARGIN, SPARE)) return goTo(myData, edge, 'explore');
    }
    return headDown(myData);
}
