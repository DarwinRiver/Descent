// Lesson 4: Survivor
//
// @name Lesson 4: Survivor
// @description Lesson 3, and it deals with monsters: it takes the combat
//   cache on Depth 15, fights what it can beat, gets away from what it
//   can't, and listens for trouble.
// @designer Descent lessons
// @version 1.0
// @colour teal
//
// Monsters arrive on Depth 16. On Depth 15 a second supply cache lies in the
// Landing room: a Blaster, Armor and a Kinetic Shield. fetchGear and gearUp
// (Lesson 2) already take and equip them.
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
//   - Take defend(myData) out of step 1, so it only shoots at monsters too fast
//     to outrun. How much sooner does it stop, and what ends the runs now?
//   - Is running away worth it? Delete step 2 (fleeing) and race the two
//     versions on a few seeds. Which monsters end the runs in each?
//   - The Foreman guards the shaft on Depth 20. Read it in the Bestiary:
//     why does this robot so often stop there? Lesson 5 has a plan for it.

const HANDY = ['Battery Cell'];      // kept, not sold or banked

// On a Station: sends its loot up to base, best first, keeping HANDY items.
function bankLoot(myData) {
    if (!onStation(myData)) return null;
    const loot = lootItems(myData).filter(i => !HANDY.includes(i.name))
        .sort((a, b) => b.stats.worth - a.stats.worth);
    return loot.length > 0 ? new Send(loot[0].name) : null;
}

// The nearest armed monster it has seen lately that it wouldn't beat.
function danger(myData) {
    for (const m of knownMonsters(myData, 40)) {
        const t = threat(myData, m);
        if (!t.iWin && !t.harmless && t.reach < 40) return m;
    }
    return null;
}

function run(myData) {
    // 1. Gear, Battery Cells, banking (Lessons 2-3); shoot what it would beat.
    const action = gearUp(myData) || fetchGear(myData) || useWhenNeeded(myData)
        || bankLoot(myData) || defend(myData);
    if (action) return action;

    // 2. Something it can't beat: get away from it, unless it's too fast to
    //    outrun (then fight anyway: running only means being hit from behind).
    const bad = danger(myData);
    if (bad && !bad.stationary) {
        const faster = bad.stats.bulk < me(myData).stats.bulk;
        if (faster && canHit(myData, bad.pos)) return new Attack(bad.pos);
        const away = flee(myData, bad);
        if (away && !faster) return away;
    }

    // 3. Heard something, or just hit: look around (once).
    const hit = me(myData).lastHit;
    const justHit = hit && hit.time - myData.gameTime < 30;
    if ((heard(myData, 40).length > 0 || justHit) && myData.lastScanTime !== myData.gameTime) {
        const look = lookAround(myData, 20);
        if (look) return look;
    }

    // 4. Charge at Stations, trade at Shops (Lessons 1 and 3), then down.
    if (onStation(myData) && myData.energy < myData.maxEnergy && myData.stationCharge > 0) return new Wait(100);
    if (myData.hasShop) {
        if (myData.shop == null) return explore(myData);
        const trade = visitShop(myData, HANDY, ['Battery Cell'], 3);
        if (trade) return trade;
        const take = pickUpHere(myData);
        if (take) return take;
        const best = bestItem(myData, { maxSteps: 15 });
        if (best) return goTo(myData, best.pos, best.item.name);
    }
    return headDown(myData);
}
