// Scout: goes first and finds the way for its team.
//
// @name Scout
// @description Goes ahead of its team and finds each Station and
//   shaft, so the others can walk straight there. On a Warden's level it
//   waits for the Fighter, and they attack together.
// @designer Descent samples
// @version 1.0
// @colour sky
// @traits Teamwork
//
// The team (tick Expedition team, and load all four):
//   Scout     goes first and finds the way; the others wait for it.
//   Fighter   follows, collects loot, and fights the Wardens with the Scout.
//   Hauler    carries loot to the Stations, and keeps away from Wardens.
//   Supplier  keeps the others charged, and hauls loot when they're fine.
//
// They work together through the calls every robot understands, so any other
// robot that uses askForHelp and helpTeam can join them:
//   scout(pos)             I'm finding the way here: wait for my map
//   attack(pos, priority)  come and attack with me
//   heal(pos, priority), charge(pos, priority)  I need repairs, or energy
//   unlock(pos)            come to the Twin Door with me: it takes two
//
// It is Lesson 5, plus the calls. On its own it plays as Lesson 5 does.
//
// TRY THIS
//   - Take out the call to attackTogether (in survive), so it attacks each Warden
//     alone. How far does the team get now?
//   - Swap the Fighter for a robot a friend wrote. Does it still work? Which
//     calls does the friend's robot answer?

// Kept, not sold or banked: Battery Cells, and Repair Kits once monsters are about.
function handy(myData) {
    return myData.depth >= myData.rules.monstersFrom ? ['Battery Cell', 'Repair Kit'] : ['Battery Cell'];
}
const SHIELDS = ['Kinetic Shield', 'Thermal Shield', 'EM Shield'];   // against attack[0], [1], [2]
const WIN_MARGIN = 1.5, READY_ARMOR = 1;
const SHIELD_FOR = {
    'The Foreman': 'Kinetic Shield',
    'The Teller': 'EM Shield',
    'Crucible': 'Thermal Shield',
    'The Archivist': 'EM Shield',
};

// The shield it wants on: the one for this level's Warden; otherwise the
// one that blocks the most of what the monsters it has seen lately hit with.
function wantedShield(myData) {
    for (const name of myData.wardens) if (SHIELD_FOR[name]) return SHIELD_FOR[name];
    const total = [0, 0, 0];
    for (const m of knownMonsters(myData, 200)) {
        for (let k = 0; k < 3; k++) total[k] += m.stats.attack[k];
    }
    const k = total.indexOf(Math.max(...total));
    return total[k] > 0 ? SHIELDS[k] : null;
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

// Would it beat this Warden, with time to spare? Every teammate that has
// called attack here is shooting it too, so the Warden falls that much sooner.
function beats(myData, warden) {
    const t = threat(myData, warden);
    const shooters = 1 + triage(myData, 'attack').length;
    return t.myTicks / shooters * WIN_MARGIN < t.theirTicks;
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
        const call = attack(w.pos, 3);          // every teammate with a weapon can join in
        if (call) return call;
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

// Everything Lesson 5 does to stay alive and charged, and attacking a
// Warden together. Null when there's nothing to do but the robot's own job.
function survive(myData) {
    // 1. Gear and shields, devices when needed, banking at Stations.
    const action = gearUp(myData) || bankLoot(myData) || fetchGear(myData) || swapShield(myData) || useWhenNeeded(myData);
    if (action) return action;
    // 2. Wardens: charge at the Station, gather for the attack, then the plan.
    if (myData.wardens.length > 0) {
        const together = recharge(myData) || attackTogether(myData);
        if (together) return together;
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
        const trade = visitShop(myData, handy(myData), ['Battery Cell'], monsters ? 2 : 3)
            || (monsters ? visitShop(myData, handy(myData), ['Repair Kit'], 2) : null);
        if (trade) return trade;
        const take = pickUpHere(myData);
        if (take) return take;
        const best = bestItem(myData, { maxSteps: 15 });
        if (best) return goTo(myData, best.pos, best.item.name);
    }
    return null;
}

// At the shaft, short of energy: there's no way back up, so it gets some first.
// It goes back to the Station if that has charge left, or waits for a teammate
// that has a Battery Cell. Null when neither can help: then deeper is better.
const LOW = 1.5;            // short: less than this times what it takes to reach the next Station
const PATIENCE = 1500;      // how long to wait for a cell
let short = { depth: 0, since: 0 };     // the level where it found itself short at the shaft
function getEnergyFirst(myData) {
    const atShaft = samePlace(myData.shaft, here(myData));
    const room = myData.maxEnergy - myData.energy >= myData.rules.batteryCharge / 2;
    if (!myData.team || !room || itemNamed(myData, 'Battery Cell') || myData.energy >= LOW * energyToStation(myData)) return null;
    if (atShaft && short.depth != myData.depth) short = { depth: myData.depth, since: myData.gameTime };
    if (short.depth != myData.depth) return null;               // not at the shaft yet
    if (myData.station && !onStation(myData) && myData.stationCharge >= 2000
        && energyTo(myData, myData.station) * 1.2 < Math.min(myData.energy, myData.stationCharge / 2)) return goTo(myData, myData.station, 'top up');
    const helper = teammates(myData).some(m => m.depth <= myData.depth && m.items.some(i => i.name == 'Battery Cell'));
    if (!helper || !atShaft || short.since - myData.gameTime >= PATIENCE) return null;
    return charge(here(myData), 3) || new Wait(20);
}

function run(myData) {
    return scout(here(myData)) || survive(myData) || askForHelp(myData) || helpTeam(myData) || getEnergyFirst(myData) || headDown(myData);
}
