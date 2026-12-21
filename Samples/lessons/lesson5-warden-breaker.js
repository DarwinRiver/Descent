// Lesson 5: Warden-breaker
//
// @name Lesson 5: Warden-breaker
// @description Lesson 4, with a plan for the Wardens that guard the Drop
//   Shaft from Depth 20: get ready at the Station, wear the right shield,
//   fight only a Warden it would beat, and slip past the rest.
// @designer Descent lessons
// @version 1.0
// @colour gold
//
// Every Station level from Depth 20 (20, 25, 30, ...) has a Warden by its
// Drop Shaft: The Foreman, The Teller, Crucible, The Archivist; from Depth
// 40, two of them. Read their programs in the Bestiary first.
//   myData.wardens               who guards this level (names), [] elsewhere
//   monster.warden               true for a Warden you can see
//   threat(myData, monster)      .iWin says if you'd win a straight fight
// A Warden you beat drops a Warden Core (500 on Depth 20, more deeper down)
// and a rare device. A Warden you can't beat doesn't have to be fought: the
// robot only has to reach the shaft and Descend, and a Warden's hits can't
// follow it down. Getting past a Warden adds 2,000 to the score, once the
// robot reaches the Station below it (on Depth 21 for The Foreman).
//
// Each Warden hits with one kind of attack (the Bestiary lists it), and a
// shield of that kind blocks most of it: Kinetic for The Foreman, EM for
// The Teller and The Archivist, Thermal for Crucible. A robot that finds
// another shield swaps: new Unequip('Kinetic Shield'), then
// new Equip('EM Shield').
//
// Devices: once monsters are about it also buys Repair Kits at Shops, and
// uses one (useWhenNeeded) when its Armor is low.
//
// The plan, on a level with Wardens:
//   1. Station first: bank, charge to full, repair; wear the right shield.
//   2. A Warden it would beat: fight it, for the Core (and pick the Core up:
//      the next Station banks it).
//   3. A Warden it wouldn't beat: no trading shots. Head for the shaft and
//      Descend; if the shaft isn't found yet, keep away from the Warden.
//
// TRY THIS
//   - Take the plan out (const plan = null): it then treats The Foreman like
//     any other monster. How often does The Foreman end the run now?
//   - Buy 4 Battery Cells on every Shop level instead of 2 once monsters are
//     about. Deeper, or slower and easier to catch?
//   - It sells its loot at Shops, so all it banks is a Warden Core it picks
//     up. Set BANK_BEST = 1 (as in Lesson 3) to keep its most valuable item
//     and bank it at the next Station. Try at least 3 dungeons: it often
//     banks several hundred points more, and when it's short of credits it
//     sells the kept item for a Battery Cell after all. But in some dungeons
//     the extra weight slows it, so it ends shallower or misses the Station
//     past The Foreman, and loses more than it gained. Worth it?
//   - Past The Foreman, many of its runs end with a flat battery on
//     Depth 22-27. Watch one: where does the energy go? (The results show it.)

// Kept, not sold or banked: Battery Cells, and Repair Kits once monsters are about.
function handy(myData) {
    return myData.depth >= myData.rules.monstersFrom ? ['Battery Cell', 'Repair Kit'] : ['Battery Cell'];
}
// How many of its most valuable loot items to keep from the Shop, to bank at the next Station.
const BANK_BEST = 0;
const SHIELDS = ['Kinetic Shield', 'Thermal Shield', 'EM Shield'];
const WIN_MARGIN = 1.5, READY_ARMOR = 1;
const SHIELD_FOR = {
    'The Foreman': 'Kinetic Shield',
    'The Teller': 'EM Shield',
    'Crucible': 'Thermal Shield',
    'The Archivist': 'EM Shield',
};

// The shield it wants on: the one for this level's Warden; otherwise the
// one that blocks the most of what the monsters it has seen lately hit with.
const KIND_SHIELD = ['Kinetic Shield', 'Thermal Shield', 'EM Shield'];   // attack[0], [1], [2]
function wantedShield(myData) {
    for (const name of myData.wardens) if (SHIELD_FOR[name]) return SHIELD_FOR[name];
    const total = [0, 0, 0];
    for (const m of knownMonsters(myData, 200)) {
        for (let k = 0; k < 3; k++) total[k] += m.stats.attack[k];
    }
    const k = total.indexOf(Math.max(...total));
    return total[k] > 0 ? KIND_SHIELD[k] : null;
}

// Swaps to the wanted shield, if it carries one.
function swapShield(myData) {
    const want = wantedShield(myData);
    if (!want) return null;
    const items = me(myData).items;
    if (!items.some(i => i.name == want)) return null;
    if (items.some(i => i.name == want && i.isEquipped)) return null;
    const wrong = items.find(i => i.isEquipped && SHIELDS.includes(i.name));
    if (wrong) return new Unequip(wrong.name);
    return new Equip(want);
}
// On a Station: sends its loot up to base, best first, keeping handy items.
function bankLoot(myData) {
    if (!onStation(myData)) return null;
    const loot = lootItems(myData).filter(i => !handy(myData).includes(i.name)).sort((a, b) => b.stats.worth - a.stats.worth);
    return loot.length > 0 ? new Send(loot[0].name) : null;
}
// The nearest armed monster (not a Warden) it has seen lately that it wouldn't beat.
function danger(myData) {
    for (const m of knownMonsters(myData, 40)) {
        if (m.warden) continue;
        const t = threat(myData, m);
        if (!t.iWin && !t.harmless && t.reach < 40) return m;
    }
    return null;
}
// Wardens it has seen lately on this level.
function wardensSeen(myData) {
    return knownMonsters(myData, 60).filter(m => m.warden);
}

// Would it beat this Warden, with time to spare? duel() assumes both stand
// still and trade shots; Water, EM slowing and the Foreman's Rust Mites make
// the real fight harder, so it wants a margin.
function beats(myData, warden) {
    const t = threat(myData, warden);
    return t.myTicks * WIN_MARGIN < t.theirTicks;
}

// The plan for a level with Wardens.
function wardenPlan(myData) {
    if (myData.wardens.length == 0) return null;
    const robot = me(myData);
    const stationFirst = myData.nextStation == myData.depth;

    // 1. Ready up: repair before the shaft, while there's a Repair Kit.
    if (itemNamed(myData, 'Repair Kit') && robot.stats.maxArmor > 0
        && robot.stats.armor < READY_ARMOR * robot.stats.maxArmor && onStation(myData)) return new Use('Repair Kit');

    const seen = wardensSeen(myData);
    // A Warden it beat dropped its Core: pick it up, if it's close.
    const core = findItems(myData, { maxSteps: 10 }).find(f => f.item.name == 'Warden Core');
    if (core && seen.length == 0) return samePlace(core.pos, here(myData)) ? new Take('Warden Core') : goTo(myData, core.pos, 'Warden Core');
    if (seen.length == 0) return null;          // nothing in sight: carry on
    const easy = seen.filter(w => beats(myData, w));

    // 2. One it would beat (and none it wouldn't): fight it for the Core.
    if (easy.length == seen.length && !stationFirst) {
        const w = easy[0];
        if (canHit(myData, w.pos)) return new Attack(w.pos);
        return goTo(myData, w.pos, w.name);
    }

    // 3. Not ready yet: find the Station first (a Warden in the way: shoot it).
    if (stationFirst) {
        const way = myData.station ? goTo(myData, myData.station, 'Station') : explore(myData);
        const blocker = way && way.target && seen.find(w => samePlace(w.pos, way.target));
        if (blocker && canHit(myData, blocker.pos)) return new Attack(blocker.pos);
        return way;
    }
    // Ready: dash for the shaft and Descend without stopping to shoot.
    if (myData.shaft) {
        if (samePlace(myData.shaft, here(myData))) return new Descend();
        // A Warden in the way (often on the shaft itself): shoot it.
        const step = findPath(myData, myData.shaft)[0] || myData.shaft;
        const blocker = seen.find(w => samePlace(w.pos, step));
        if (blocker && canHit(myData, blocker.pos)) return new Attack(blocker.pos);
        return goTo(myData, myData.shaft, 'slip past');
    }
    // The shaft is close to the Warden, but not found yet: scan for it from
    // here, then keep out of the Warden's reach.
    if (!myData.lastScanPos || !samePlace(myData.lastScanPos, here(myData))) return new Scan();
    return flee(myData, seen[0]) || explore(myData);
}

function run(myData) {
    // 1. Gear and shields, devices when needed, banking at Stations.
    const action = gearUp(myData) || bankLoot(myData) || fetchGear(myData) || swapShield(myData) || useWhenNeeded(myData);
    if (action) return action;
    // 2. Wardens: on their level, the Station comes first; then the plan.
    if (myData.wardens.length > 0) {
        const charge = recharge(myData);
        if (charge) return charge;
    }
    const plan = wardenPlan(myData);
    if (plan) return plan;
    // 3. Other monsters (Lesson 4).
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
    // 4. Charge, trade, down (Lessons 1-3).
    if (onStation(myData) && myData.energy < myData.maxEnergy && myData.stationCharge > 0) return new Wait(100);
    if (myData.hasShop) {
        if (myData.shop == null) return explore(myData);
        // Battery Cells (fewer once monsters are about: weight slows it),
        // then Repair Kits.
        const monsters = myData.depth >= myData.rules.monstersFrom;
        const trade = visitShop(myData, handy(myData), ['Battery Cell'], monsters ? 2 : 3, BANK_BEST)
            || (monsters ? visitShop(myData, handy(myData), ['Repair Kit'], 2, BANK_BEST) : null);
        if (trade) return trade;
        const take = pickUpHere(myData);
        if (take) return take;
        const best = bestItem(myData, { maxSteps: 15 });
        if (best) return goTo(myData, best.pos, best.item.name);
    }
    return headDown(myData);
}
