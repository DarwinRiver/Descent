// Lesson 5: Survivor
//
// @name Lesson 5: Survivor
// @description Budgets its energy like Lesson 4, and now deals with
//   monsters: it fights what it can beat, gets away from what it can't, and
//   listens for trouble.
// @designer Descent lessons
// @version 1.0
// @colour teal
//
// From this lesson on, robots play in a normal dungeon, with monsters and
// traps (loading it switches the Dungeon setting back to Normal).
//
// Monsters are programs too: read them in the Bestiary. Your robot only
// knows about a monster once it has seen it (by scanning, by being hit, or
// by bumping into it):
//   knownMonsters(myData, maxAge)  monsters seen in the last maxAge ticks,
//                                  nearest first: kind, pos, stats, age...
//   threat(myData, monster)        would you win a stand-up fight (iWin)?
//                                  harmless: it has no weapon
//   defend(myData)                 fires at a monster you'd beat, if any
//   flee(myData, monster)          a step away from it
//   heard(myData, ticks)           noises it heard: something is moving
//   lookAround(myData, every)      scans if it hasn't for a while
// goTo walks around monsters it has seen, and keeps out of reach of the
// ones it couldn't beat when it can.
//
// Armor only repairs on a Station (while charging), so every fight costs
// something until the next one.
//
// TRY THIS
//   - Sentry Turrets never move (monster.stationary): out of range, they
//     can't touch you. Watch one: why does the robot keep walking back into
//     its range?
//   - Scans are loud, and Rust Hounds (from Depth 13) hunt by sound. What
//     if it scanned less often?
//   - It only picks up loot on Station levels, so it rarely has a Railgun.
//     Make it fetch any Railgun it has seen (findItems, then goTo and Take):
//     gearUp equips it, and it hits much harder.

const MARGIN = 1.3;
const SPARE = 300;

// The nearest armed monster it has seen lately that it wouldn't beat.
function danger(myData) {
    for (const m of knownMonsters(myData, 40)) {
        const t = threat(myData, m);
        if (!t.iWin && !t.harmless && t.reach < 40) return m;
    }
    return null;
}

function run(myData) {
    const action = gearUp(myData) || fetchGear(myData) || bank(myData) || defend(myData);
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

    // Collect on Station levels while it can afford to (Lesson 4).
    if (myData.nextStation == myData.depth && !shouldMoveOn(myData, MARGIN, SPARE)) {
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
