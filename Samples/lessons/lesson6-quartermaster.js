// Lesson 6: Quartermaster
//
// @name Lesson 6: Quartermaster
// @description Survives like Lesson 5, and now uses devices: it repairs and
//   recharges on the way with Repair Kits and Battery Cells, keeps them
//   instead of banking them, and opens vaults with Keycards on Station levels.
// @designer Descent lessons
// @version 1.0
// @colour gold
//
// Devices are items too. Passive ones (Sensor, Capacitor, Cargo Rack, Servo
// Pack, Muffler, Analyzer) work while equipped. The rest are used:
//   new Use('Repair Kit')            60 armor back, anywhere
//   new Use('Battery Cell')          2,500 energy, anywhere
//   new Use('Keycard', door)         opens a Locked Door: a vault is behind it
//   new Use('Decoy', pos)            a loud noise over there (monsters go to look)
//   new Use('Mine'), new Use('Sonar'), new Use('EMP Charge'), new Use('Grapple', pos)
// Helpers:
//   useWhenNeeded(myData)            Repair Kit, Battery Cell or EMP Charge,
//                                    when clearly worth it (or null)
//   openVault(myData)                with a Keycard: to the Locked Door, and open it
//   myData.traps, isTrap(myData, x, y)   traps you've found (with a Sensor's
//                                    scans, or the hard way); paths avoid them
//
// From Depth 19, some devices are Unknown Devices. Equipping or using one
// says what it is (about 1 in 6 is faulty and works in reverse); so does an
// Analyzer's scan, or standing on a Station.
//
// TRY THIS
//   - Sentry Turrets hit with heat. Wear a Thermal Shield before the
//     Kinetic Shield (put it first in gearUp's list): what kills it now?
//   - Heavy Plating has 140 armor: is it worth its bulk (4)?
//   - Repair Kits are worth 12 each banked. When is one worth more used?
//   - Deeper down (from Depth 13) there are Decoys and Sensors: when would
//     it be worth using one? Use('Decoy', pos) makes a noise far away.

const MARGIN = 1.3;
const SPARE = 300;
const HANDY = ['Repair Kit', 'Battery Cell', 'Keycard', 'EMP Charge'];   // kept, not banked

// The nearest armed monster it has seen lately that it wouldn't beat.
function danger(myData) {
    for (const m of knownMonsters(myData, 40)) {
        const t = threat(myData, m);
        if (!t.iWin && !t.harmless && t.reach < 40) return m;
    }
    return null;
}

// On a Station: banks its loot, but keeps the handy devices.
function bankLoot(myData) {
    if (!onStation(myData)) return null;
    const loot = lootItems(myData).filter(i => !HANDY.includes(i.name)).sort((a, b) => b.stats.worth - a.stats.worth);
    return loot.length > 0 ? new Send(loot[0].name) : null;
}

// Handy devices close by (on any level): it takes them.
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

    // Collect on Station levels while it can afford to (Lesson 4).
    if (myData.nextStation == myData.depth && !shouldMoveOn(myData, MARGIN, SPARE)) {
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
