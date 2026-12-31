// Fighter: follows the Scout, and fights the Wardens with it.
//
// @name Fighter
// @description Lets the Scout find the way, collects loot on Station
//   levels, and attacks each Warden together with the Scout. Tells the
//   Hauler when the Warden is gone.
// @designer Descent samples
// @version 1.0
// @colour red
// @traits Teamwork, Radio
//
// The team (tick Expedition team, and load all three):
//   Scout     goes first and finds the way; the others wait for it.
//   Fighter   follows, collects loot, and fights the Wardens with the Scout.
//   Hauler    carries loot to the Stations, and keeps away from Wardens.
//
// What they say by radio, one word at a time:
//   scouting  the Scout is at work here: wait, its map will show the way
//   ready     charged and repaired on a guarded level: let's attack
//   clear     the Warden is destroyed: the Hauler can come
//
// It is Lesson 5, plus the radio and a job: collecting. On its own it finds
// its own way and fights only the Wardens it would beat alone.
//
// TRY THIS
//   - WIN_MARGIN: with two robots shooting, can the team take bigger risks?
//   - Add a word of your own: the Fighter Says 'energy' when it runs low, and
//     the Hauler Drops a Battery Cell for it at the next Station.

const FOLLOW_TO = 19;       // the deepest level where it lets the Scout find the way
const QUIET = 1500;         // not heard from the Scout for this long: go on without it
const PATIENCE = 1500;      // how long to wait for the Scout at a Station
const MARGIN = 0.8;         // energy to keep: under 1, as the Scout's map saves so much walking
const SPARE = 300;          // and keep this much on top
const MIN_WORTH = 10;       // skip loot worth less than this (times the depth's drain)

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

// Would it beat this Warden, with time to spare? Every teammate that said
// 'ready' here is shooting it too, so the Warden falls that much sooner.
function beats(myData, warden) {
    const t = threat(myData, warden);
    const shooters = 1 + whoSaid(myData, 'ready').length;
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

// ---------------------------------------------------------------- the radio

// Says a word to the team, once on each level. Null if it has said it here.
const said = {};
function sayOnce(myData, word) {
    if (!myData.team || said[word] == myData.depth) return null;
    said[word] = myData.depth;
    return new Say(word);
}

// The messages from teammates that said this word on this level.
function whoSaid(myData, word) {
    return radio(myData).filter(m => m.text == word && m.depth == myData.depth);
}

// Wait at the Landing while the Scout finds the way: once it has, the way is
// on this robot's map too. If the Scout goes quiet, or is on a deeper level
// already, don't wait.
function follow(myData) {
    if (!myData.team || myData.depth > FOLLOW_TO) return null;
    const way = myData.nextStation == myData.depth ? myData.station : myData.shaft;
    if (way) return null;
    const last = radio(myData, QUIET).find(m => m.text == 'scouting');
    // Not heard from: only wait at the very start, for its first call.
    if (!last) return myData.rules.duration - myData.gameTime <= 50 ? new Wait(20) : null;
    return last.depth <= myData.depth ? new Wait(20) : null;
}

// On a guarded level's Station: say 'ready', and wait for the other fighting
// robot to say it too, so both reach the Warden together.
let readySince = 0;
function muster(myData) {
    if (!myData.team || myData.wardens.length == 0 || !onStation(myData)) return null;
    const call = sayOnce(myData, 'ready');
    if (call) { readySince = myData.gameTime; return call; }
    if (whoSaid(myData, 'ready').length > 0 || readySince - myData.gameTime > PATIENCE) return null;
    return new Wait(20);
}

// The Wardens here are destroyed: tell the Hauler, who is waiting for it.
function allClear(myData) {
    if (myData.wardens.length == 0) return null;
    const beaten = myData.monsters.filter(m => m.warden && !m.isAlive);
    return beaten.length >= myData.wardens.length ? sayOnce(myData, 'clear') : null;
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
    const loot = lootItems(myData).some(i => !handy(myData).includes(i.name));
    if (loot && myData.station && !onStation(myData) && canAfford(myData, myData.station, 0, MARGIN, 0)) return goTo(myData, myData.station, 'bank');
    return null;
}

// Everything Lesson 5 does to stay alive and charged, with the two radio calls
// for a Warden's level. Null when there's nothing to do but the robot's own job.
function survive(myData) {
    // 1. Gear and shields, devices when needed, banking at Stations.
    const action = gearUp(myData) || bankLoot(myData) || fetchGear(myData) || swapShield(myData) || useWhenNeeded(myData);
    if (action) return action;
    // 2. Wardens: charge at the Station, get ready together, then the plan.
    if (myData.wardens.length > 0) {
        const together = recharge(myData) || muster(myData) || allClear(myData);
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

function run(myData) {
    return survive(myData) || follow(myData)
        || (myData.hasStation ? collect(myData) : null) || headDown(myData);
}
