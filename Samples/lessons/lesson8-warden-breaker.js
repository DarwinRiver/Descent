// Lesson 8: Warden-breaker
//
// @name Lesson 8: Warden-breaker
// @description Lesson 7, with a plan for the Wardens that guard the Drop
//   Shaft on Station levels: get ready at the Station, then fight only a
//   Warden it would beat, and slip past the rest.
// @designer Descent lessons
// @version 1.0
// @colour gold
//
// Every Station level from Depth 10 (10, 15, 20, ...) has a Warden by its Drop Shaft:
// The Foreman, The Teller, Crucible, The Archivist; from Depth 30, two of
// them. Read their programs in the Bestiary first.
//   myData.wardens               who guards this level (names), [] elsewhere
//   monster.warden               true for a Warden you can see
//   threat(myData, monster)      .iWin says if you'd win a straight fight
// A Warden you beat drops a Warden Core (worth a lot) and a rare device. A
// Warden you can't beat doesn't have to be fought: the robot only has to
// reach the shaft and Descend, and a Warden's hits can't follow it down.
//
// Each Warden hits with one kind of attack (the Bestiary lists it), and a
// shield of that kind blocks most of it:
//   The Foreman    kinetic 2 (next to it)    a Kinetic Shield blocks 4
//   The Teller     EM 2, x2 in Water         an EM Shield blocks 3
//                  (in volleys of 3, then a pause: see the Bestiary)
//   Crucible       thermal 5 (next to it)    a Thermal Shield blocks 4
//   The Archivist  EM 3                      an EM Shield blocks 3
// EM hits also slow a robot down, unless it wears an EM Shield.
// A robot can equip 4 items, so when it has found another shield it swaps:
//   new Unequip('Kinetic Shield'), then new Equip('EM Shield')
//
// The plan, on a level with Wardens:
//   1. Before the shaft: Station first (bank, charge to full, repair), and
//      wear the shield for this level's Warden.
//   2. A Warden it would beat: fight it, for the Core.
//   3. A Warden it wouldn't beat: no trading shots. Head for the shaft and
//      Descend; if the shaft isn't found yet, keep away from the Warden.
//
// TRY THIS
//   - Add the shields to HANDY (...SHIELDS) so it fetches and keeps a spare of
//     each. More Wardens beaten, or more runs stranded?
//   - Never swap shields (empty SHIELD_FOR): which Warden ends the runs now?
//   - WIN_MARGIN = 1 trusts duel() exactly: does it win more Warden Cores,
//     or lose more robots? Which Wardens does it beat?
//   - Skip the Station on Warden levels: how often does it still get past?
//   - Never fight a Warden (take out step 2 in wardenPlan): does slipping past
//     work as well? How many Warden Cores does it give up?

const MARGIN = 1.3;
const SPARE = 300;
const WIN_MARGIN = 1.5;  // fights a Warden only if it would win in 2/3 of the time
const READY_ARMOR = 1;   // repairs to full before facing a Warden
const SHIELDS = ['Kinetic Shield', 'Thermal Shield', 'EM Shield'];
// Kept, not banked. Shields aren't on it: a spare of each one is heavy, and
// carrying them all ran the battery flat between Stations.
const HANDY = ['Repair Kit', 'Battery Cell', 'Keycard', 'EMP Charge'];
const GEAR = ['Scanner', 'Armor', 'Blaster', 'Railgun'];

// The shield to wear against each Warden (from the Bestiary).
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

// The nearest armed monster it has seen lately that it wouldn't beat.
function danger(myData) {
    for (const m of knownMonsters(myData, 40)) {
        if (m.warden) continue;             // wardenPlan deals with Wardens
        const t = threat(myData, m);
        if (!t.iWin && !t.harmless && t.reach < 40) return m;
    }
    return null;
}

// Shields it already carries (one of each kind is enough).
function hasShield(myData, name) {
    return me(myData).items.some(i => i.name == name);
}

// On a Station: banks its loot, but keeps the handy devices.
function bankLoot(myData) {
    if (!onStation(myData)) return null;
    const kept = [], loot = [];
    for (const item of lootItems(myData)) {
        const spareShield = SHIELDS.includes(item.name) && kept.includes(item.name);
        if (HANDY.includes(item.name) && !spareShield) kept.push(item.name);
        else loot.push(item);
    }
    loot.sort((a, b) => b.stats.worth - a.stats.worth);
    return loot.length > 0 ? new Send(loot[0].name) : null;
}

// Handy devices close by (on any level): it takes them.
function fetchHandy(myData) {
    const robot = me(myData);
    if (robot.items.length >= robot.stats.maxCarry) return null;
    const wanted = name => HANDY.includes(name) && !(SHIELDS.includes(name) && hasShield(myData, name));
    const here = itemsHere(myData).find(i => wanted(i.name));
    if (here) return new Take(here.name);
    const near = findItems(myData, { maxSteps: 10, affordable: true }).find(f => wanted(f.item.name));
    return near ? goTo(myData, near.pos, near.item.name) : null;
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
    if (seen.length == 0) return null;          // nothing in sight: carry on
    const easy = seen.filter(w => beats(myData, w));

    // 2. One it would beat (and none it wouldn't): fight it for the Core.
    if (easy.length == seen.length && !stationFirst) {
        const w = easy[0];
        if (canHit(myData, w.pos)) return new Attack(w.pos);
        return goTo(myData, w.pos, w.name);
    }

    // 3. Not ready yet: keep away from it and find the Station.
    if (stationFirst) {
        if (myData.station) return goTo(myData, myData.station, 'Station');
        const away = flee(myData, seen[0]);
        return away || explore(myData);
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
    const action = gearUp(myData, GEAR) || fetchGear(myData) || swapShield(myData) || bankLoot(myData) || useWhenNeeded(myData);
    if (action) return action;

    // Wardens first: on their level, charging at the Station comes first.
    if (myData.wardens.length > 0) {
        const charge = recharge(myData);
        if (charge) return charge;
    }
    const plan = wardenPlan(myData);
    if (plan) return plan;

    const fight = defend(myData);
    if (fight) return fight;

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
