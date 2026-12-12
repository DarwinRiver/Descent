/**
 * Items, with the same stats as in Advolition. Their worth grows with the
 * depth they're found at (see makeItem).
 */

// Elements: 0 = Kinetic, 1 = Thermal, 2 = ElectroMagnetic (as in Advolition).
class Stats {
    worth = 0;
    bulk = 0;
    attack = [0, 0, 0];
    shield = [0, 0, 0];
    armor = 0;
    scanRange = 0;
    maxCarry = 0;
    maxEquip = 0;
    maxEnergy = 0;
    range = 0;          // a weapon's range in tiles (for a robot: its longest-range equipped weapon)
    shotEnergy = 0;     // a weapon's energy per shot
    permissiveTerrain: string[] = [];
}

class Item {
    name: string;
    stats: Stats;
    isEquipped = false;
    isTreasure = false;
    depth = 0;          // where it was found (0 for the starting kit)

    constructor(name: string, stats: Stats) {
        this.name = name;
        this.stats = stats;
    }
}

interface ItemKind {
    name: string;
    worth: number;
    bulk: number;
    treasure?: boolean;
    set?: (s: Stats) => void;
}

const GEAR: ItemKind[] = [
    { name: 'Scanner', worth: 10, bulk: 3, set: s => s.scanRange = 4 },
    { name: 'Blaster', worth: 20, bulk: 2, set: s => { s.attack[1] = 4; s.range = 8; s.shotEnergy = 2; } },
    { name: 'Railgun', worth: 25, bulk: 4, set: s => { s.attack[0] = 6; s.range = 12; s.shotEnergy = 4; } },
    { name: 'Ion Gun', worth: 15, bulk: 1, set: s => { s.attack[2] = 3; s.range = 6; s.shotEnergy = 1; } },
    { name: 'Thermal Shield', worth: 8, bulk: 1, set: s => s.shield[1] = 4 },
    { name: 'Kinetic Shield', worth: 8, bulk: 1, set: s => s.shield[0] = 4 },
    { name: 'EM Shield', worth: 8, bulk: 1, set: s => s.shield[2] = 3 },
    { name: 'Armor', worth: 6, bulk: 2, set: s => s.armor = 60 },
];

// Least to most valuable.
const TREASURE: ItemKind[] = [
    { name: 'Ancient Coin', worth: 12, bulk: 0 },
    { name: 'Pearl Necklace', worth: 18, bulk: 1 },
    { name: 'Ruby', worth: 25, bulk: 1 },
    { name: 'Meteorite Shard', worth: 35, bulk: 3 },
    { name: 'Crystal Skull', worth: 45, bulk: 2 },
    { name: 'Jeweled Crown', worth: 55, bulk: 2 },
    { name: 'Golden Statue', worth: 60, bulk: 5 },
    { name: 'Ancient AI Core', worth: 70, bulk: 1 },
    { name: 'Dragon Egg', worth: 90, bulk: 6 },
].map(t => ({ ...t, treasure: true }));

// Dropped by monsters, never found lying around.
const SALVAGE: ItemKind[] = [
    { name: 'Scrap', worth: 8, bulk: 1, treasure: true },
];

const ITEM_NAMES = [...GEAR, ...TREASURE, ...SALVAGE].map(k => k.name);

/** A new item of the named kind, worth more the deeper it's found. */
function makeItem(name: string, depth: number = 0): Item {
    const kind = [...GEAR, ...TREASURE, ...SALVAGE].find(k => k.name === name);
    if (!kind) throw new Error(`no item called ${name}`);
    const stats = new Stats();
    stats.worth = Math.round(kind.worth * (1 + DescentRules.depthWorthBonus * depth));
    stats.bulk = kind.bulk;
    if (kind.set) kind.set(stats);
    const item = new Item(kind.name, stats);
    item.isTreasure = !!kind.treasure;
    item.depth = depth;
    return item;
}

/** A random item for a level at this depth, drawn with `random` (0 to 1). */
function randomItem(depth: number, random: () => number): Item {
    const r = DescentRules;
    const treasureChance = Math.min(r.treasureChanceMax, r.treasureChanceStart + r.treasureChancePerLevel * (depth - 1));
    if (random() < treasureChance) {
        // Deeper down, the valuable kinds are more likely.
        const skew = 1 + depth / 6;
        const k = Math.min(TREASURE.length - 1, Math.floor(TREASURE.length * Math.pow(random(), 1 / skew)));
        return makeItem(TREASURE[k].name, depth);
    }
    return makeItem(GEAR[Math.floor(random() * GEAR.length)].name, depth);
}
