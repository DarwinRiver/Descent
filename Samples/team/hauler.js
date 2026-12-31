// Hauler: carries loot to the Stations while its team clears the way.
//
// @name Hauler
// @description Carries no weapon, so it has room for more loot. Waits
//   for the Scout to find the way, collects what it can afford on every
//   level, banks it at the Stations, and stays by the Station on a Warden's
//   level until it hears that the Warden is gone.
// @designer Descent samples
// @version 1.0
// @colour gold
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
// TRY THIS
//   - Take out waitForClear. What does The Foreman do to a robot with a full
//     bag and no weapon?
//   - Give it the Blaster and Armor from Depth 15 (the usual fetchGear and
//     gearUp). It lives longer, but how much less can it carry?

const FOLLOW_TO = 19;       // the deepest level where it lets the Scout find the way
const QUIET = 1500;         // not heard from the Scout for this long: go on without it
const PATIENCE = 1500;      // how long to wait at a Station for the Warden to be beaten
const MARGIN = 0.8;         // energy to keep: under 1, as the Scout's map saves so much walking
const SPARE = 300;          // and keep this much on top
const MIN_WORTH = 10;       // skip loot worth less than this (times the depth's drain)
const KEEP = ['Capacitor', 'Battery Cell', 'Keycard'];   // kept, not banked

// On a Station: sends its loot up to base, best first.
function bankLoot(myData) {
    if (!onStation(myData)) return null;
    const loot = lootItems(myData).filter(i => !KEEP.includes(i.name)).sort((a, b) => b.stats.worth - a.stats.worth);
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

// ---------------------------------------------------------------- the radio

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

// On a Warden's level: stay on the Station until the team says 'clear'.
let waiting = { depth: 0, since: 0 };
function waitForClear(myData) {
    if (!myData.team || myData.wardens.length == 0 || !onStation(myData)) return null;
    if (whoSaid(myData, 'clear').length > 0) return null;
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
    const loot = lootItems(myData).some(i => !KEEP.includes(i.name));
    if (loot && myData.station && !onStation(myData) && canAfford(myData, myData.station, 0, MARGIN, 0)) return goTo(myData, myData.station, 'bank');
    return null;
}

// On a Station level: looks for loot nobody has seen yet.
function search(myData) {
    if (!myData.hasStation || shouldMoveOn(myData, MARGIN, SPARE)) return null;
    const edge = exploreTarget(myData);
    return edge && canAfford(myData, edge, 0, MARGIN, SPARE) ? goTo(myData, edge, 'explore') : null;
}

function run(myData) {
    return gearUp(myData) || fetchGear(myData, ['Capacitor']) || bankLoot(myData) || useWhenNeeded(myData)
        || stayAlive(myData) || recharge(myData)
        || waitForClear(myData) || follow(myData)
        || collect(myData) || (myData.hasStation ? scanWhenUseful(myData) : null) || openVault(myData) || search(myData)
        || headDown(myData);
}
