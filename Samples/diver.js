// Diver: a sample robot that goes for depth.
//
// @name Diver
// @description Heads straight for each shaft. On Station levels it scans
//   once where it lands and grabs any loot it can afford on the way to the
//   Station, where it banks it.
// @designer Descent samples
// @version 2.0
// @colour vermilion
//
// What it does, in order:
//   1. Equips its Scanner, Armor and Blaster.
//   2. On a Station: banks its loot, then charges up to full.
//   3. Fires at monsters it would beat; runs from slower ones it wouldn't.
//   4. On a Station level, before banking: scans once where it lands, picks
//      up anything here, and fetches loot it can afford.
//   5. Otherwise heads for the Station or the shaft.
//
// TRY THIS
//   - Make it grab loot on every level. Does it bank more, or run flat
//     sooner?
//   - It never scans on ordinary levels, so it only learns of a monster when
//     it's hit. Would lookAround(myData, 100) keep it alive longer?

function run(myData) {
    const action = gearUp(myData) || fetchGear(myData) || bank(myData) || defend(myData);
    if (action) return action;
    for (const m of knownMonsters(myData, 30)) {
        const t = threat(myData, m);
        const slower = m.stationary || m.stats.bulk >= me(myData).stats.bulk;
        if (!t.iWin && !t.harmless && slower && t.reach < 30) {
            const away = flee(myData, m);
            if (away) return away;
        }
    }
    const charge = recharge(myData);
    if (charge) return charge;

    if (myData.nextStation == myData.depth) {
        const take = pickUpHere(myData);
        if (take) return take;
        if (samePlace(here(myData), myData.landing)) {
            const scan = scanWhenUseful(myData);
            if (scan) return scan;
        }
        const best = bestItem(myData, { affordable: true });
        if (best) return goTo(myData, best.pos, best.item.name);
    }
    return headDown(myData);
}
