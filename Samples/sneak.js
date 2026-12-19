// Sneak: a sample robot that avoids fights.
//
// @name Sneak
// @description Never starts a fight. It keeps quiet near monsters, throws
//   Decoys to draw them off, and slips down each shaft. It banks on Station
//   levels and charges up, like the others.
// @designer Descent samples
// @version 1.0
// @colour indigo
//
// What it does, in order:
//   1. Equips its Scanner, Armor, a Muffler (moves make half the noise) and
//      the best shield it has.
//   2. On a Station: banks its loot, then charges up to full.
//   3. A monster close by that could hurt it: throws a Decoy past it if it
//      has one, otherwise backs off. It only shoots a monster too fast to
//      outrun that it would beat, or when it's cornered, or when a monster
//      blocks its way (a Warden on the shaft, a turret in a corridor).
//   4. It scans only when it has heard nothing lately: a scan is loud.
//   5. Otherwise heads for the Station or the shaft, picking up Decoys,
//      Mufflers, Repair Kits and shields on the way.
//
// TRY THIS
//   - Race it against Delver on the same seed: which one goes deeper, and
//     which banks more?
//   - Let it fight monsters it would beat (defend(myData)): does it get
//     deeper, or does the noise bring more monsters?
//   - Throw Decoys behind itself instead of past the monster.

const WANTED = ['Decoy', 'Muffler', 'Repair Kit', 'Battery Cell', 'Kinetic Shield', 'Thermal Shield', 'EM Shield'];

// The armed monster closest to it that it has seen lately.
function closest(myData) {
    for (const m of knownMonsters(myData, 30)) {
        if (!threat(myData, m).harmless && m.distance <= 7) return m;
    }
    return null;
}

// A spot to throw a Decoy to: within reach, on the far side of the monster.
function decoySpot(myData, m) {
    const at = here(myData), range = myData.rules.decoyRange;
    const dx = m.pos.x - at.x, dy = m.pos.y - at.y;
    const length = Math.max(1, Math.hypot(dx, dy));
    for (let r = range; r >= 3; r--) {
        const x = Math.round(at.x + dx / length * r), y = Math.round(at.y + dy / length * r);
        if (canWalk(myData, x, y)) return { x, y };
    }
    return null;
}

// A move into a monster's tile can't happen: the way is blocked, so it
// shoots its way through.
function clearTheWay(myData, action) {
    if (!action || action.command != 'move') return action;
    const blocker = knownMonsters(myData, 3).find(m => samePlace(m.pos, action.target));
    if (blocker && canHit(myData, blocker.pos)) return new Attack(blocker.pos);
    return action;
}

function run(myData) {
    return clearTheWay(myData, plan(myData));
}

function plan(myData) {
    const shields = ['Kinetic Shield', 'Thermal Shield', 'EM Shield'];
    const action = gearUp(myData, ['Scanner', 'Capacitor', 'Armor', 'Blaster', 'Muffler', ...shields]) || fetchGear(myData) || bank(myData) || useWhenNeeded(myData);
    if (action) return action;

    const m = closest(myData);
    if (m) {
        // Faster than it and weak: running is no use, so it shoots.
        const t = threat(myData, m);
        const faster = !m.stationary && m.stats.bulk < me(myData).stats.bulk;
        if (faster && t.iWin && canHit(myData, m.pos)) return new Attack(m.pos);
        if (itemNamed(myData, 'Decoy') && m.distance >= 3 && !m.stationary) {
            const spot = decoySpot(myData, m);
            if (spot) return new Use('Decoy', spot);
        }
        const away = flee(myData, m);
        // Cornered: shoot.
        if (!away && canHit(myData, m.pos)) return new Attack(m.pos);
        if (away && !m.stationary) return away;
    }

    const charge = recharge(myData);
    if (charge) return charge;

    // Useful things lying close by.
    const robot = me(myData);
    if (robot.items.length < robot.stats.maxCarry) {
        const here = itemsHere(myData).find(i => WANTED.includes(i.name));
        if (here) return new Take(here.name);
        const near = findItems(myData, { maxSteps: 8, affordable: true }).find(f => WANTED.includes(f.item.name));
        if (near) return goTo(myData, near.pos, near.item.name);
    }

    // On a Station level, bank what it finds on the way.
    if (myData.nextStation == myData.depth) {
        const take = pickUpHere(myData);
        if (take) return take;
        const best = bestItem(myData, { affordable: true, maxSteps: 12 });
        if (best) return goTo(myData, best.pos, best.item.name);
    }

    // Quiet: no scanning while it can hear monsters.
    // (headDown would scan to look for the way.)
    const goal = myData.nextStation == myData.depth ? myData.station : myData.shaft;
    if (!goal && heard(myData, 60).length > 0) {
        const edge = exploreTarget(myData);
        if (edge) return goTo(myData, edge, 'quietly');
    }
    return headDown(myData);
}
