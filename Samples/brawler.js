// Brawler: a sample robot that hunts monsters.
//
// @name Brawler
// @description Picks up the heaviest weapon and armor it finds and fights
//   every monster it would beat, Wardens included, for their loot and Warden
//   Cores. It repairs often and banks on Station levels.
// @designer Descent samples
// @version 1.0
// @colour red
//
// What it does, in order:
//   1. Equips its best weapon, its heaviest armor, a shield and its Scanner.
//   2. On a Station: banks its loot, then charges up to full.
//   3. Repairs when its armor is below two thirds.
//   4. Fights any monster it would beat; hunts one it has seen lately (up to
//      12 steps away), and picks up what it drops.
//   5. Runs from a monster it wouldn't beat, unless it's cornered.
//   6. Otherwise heads for the Station or the shaft, picking up weapons and
//      armor on the way.
//
// TRY THIS
//   - Count the Warden Cores it banks over 10 seeds (the recap lists the
//     Wardens it beat). Is hunting Wardens worth the risk?
//   - Make it hunt only on Station levels, where it can bank what it wins.
//   - Hunting is loud. Give it a Muffler: does it meet fewer monsters?

// Best first.
const WEAPONS = ['Plasma Lance', 'Pulse Cannon', 'Railgun', 'Arc Welder', 'Blaster', 'Ion Gun'];
const ARMOR = ['Heavy Plating', 'Reactive Armor', 'Armor'];
const SHIELDS = ['Kinetic Shield', 'Thermal Shield', 'EM Shield'];
const WANTED = [...WEAPONS, ...ARMOR, 'Repair Kit', 'Battery Cell', 'Warden Core'];

// The best of these it carries (or null).
function bestOf(myData, names) {
    for (const name of names) if (itemNamed(myData, name)) return name;
    return null;
}

// Equips the best weapon and armor it carries, a shield and its Scanner.
function arm(myData) {
    const items = me(myData).items;
    const best = [bestOf(myData, WEAPONS), bestOf(myData, ARMOR)].filter(n => n);
    for (const name of best) {
        if (items.some(i => i.name == name && i.isEquipped)) continue;
        // Take off the weaker one of the same sort first.
        const sort = WEAPONS.includes(name) ? WEAPONS : ARMOR;
        const weaker = items.find(i => i.isEquipped && sort.includes(i.name));
        if (weaker) return new Unequip(weaker.name);
        return new Equip(name);
    }
    return gearUp(myData, ['Scanner', 'Capacitor', ...SHIELDS]);
}

function run(myData) {
    const action = arm(myData) || fetchGear(myData) || bank(myData) || useWhenNeeded(myData, { repairAt: 0.66 });
    if (action) return action;

    // Fight what it would beat: shoot if it can, otherwise go after it.
    for (const m of knownMonsters(myData, 40)) {
        const t = threat(myData, m);
        if (t.harmless || !t.iWin) continue;
        if (canHit(myData, m.pos)) return new Attack(m.pos);
        if (walkingDistance(myData, m.pos) <= 12) return goTo(myData, m.pos, `hunting ${m.name}`);
    }
    // Run from what it wouldn't beat, unless cornered.
    for (const m of knownMonsters(myData, 30)) {
        const t = threat(myData, m);
        if (t.harmless || t.iWin || t.reach > 30) continue;
        const away = m.stationary ? null : flee(myData, m);
        if (away) return away;
        if (canHit(myData, m.pos) && t.reach == 0) return new Attack(m.pos);
    }

    const charge = recharge(myData);
    if (charge) return charge;

    // Spoils of battle, weapons and armor close by.
    const robot = me(myData);
    if (robot.items.length < robot.stats.maxCarry) {
        const take = itemsHere(myData).find(i => WANTED.includes(i.name)) || (myData.nextStation == myData.depth ? itemsHere(myData)[0] : null);
        if (take) return new Take(take.name);
        const near = findItems(myData, { maxSteps: 10, affordable: true }).find(f => WANTED.includes(f.item.name));
        if (near) return goTo(myData, near.pos, near.item.name);
    }
    if (myData.nextStation == myData.depth) {
        const scan = scanWhenUseful(myData);
        if (scan) return scan;
        const best = bestItem(myData, { affordable: true, maxSteps: 12 });
        if (best) return goTo(myData, best.pos, best.item.name);
    }
    return headDown(myData);
}
