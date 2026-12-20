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
    maxArmor = 0;       // armor when fully repaired
    speed = 0;          // change to the action time (a Servo Pack: -2)
    quiet = 0;          // a Muffler: 1 halves the noise of moves and attacks
    trapSense = 0;      // a Sensor: scans find hidden traps
    analyze = 0;        // an Analyzer: scans identify Unknown Devices
    insulated = 0;      // an Insulated Hull: no extra EM damage in Water, and Shock Plates do nothing
    permissiveTerrain: string[] = [];
}

/** What an Unknown Device really is (kept off the robot's copy of the item). */
interface HiddenDevice { name: string, stats: Stats, use: string, faulty: boolean }

class Item {
    name: string;
    stats: Stats;
    isEquipped = false;
    isTreasure = false;
    isDevice = false;
    use = '';           // '' (equip it), 'consumable' (Use it, once) or 'active' (Use it, again and again)
    depth = 0;          // where it was found (0 for the starting kit)
    faulty = false;     // shown once a faulty device is identified
    declare hidden?: HiddenDevice;   // an Unknown Device's secret: not enumerable, so robots never get it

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
    from?: number;      // the first depth it's found at
    weight?: number;    // how often it's found (default 1)
    band?: number;      // treasure found only in this band (and in The Deep)
    use?: string;       // devices: '', 'consumable' or 'active'
    device?: boolean;
}

const GEAR: ItemKind[] = [
    { name: 'Scanner', worth: 10, bulk: 3, set: s => s.scanRange = Math.max(s.scanRange, 6) },
    { name: 'Blaster', worth: 20, bulk: 2, set: s => { s.attack[1] = 4; s.range = 8; s.shotEnergy = 2; } },
    { name: 'Railgun', worth: 25, bulk: 4, set: s => { s.attack[0] = 6; s.range = 12; s.shotEnergy = 4; } },
    { name: 'Ion Gun', worth: 15, bulk: 1, set: s => { s.attack[2] = 3; s.range = 6; s.shotEnergy = 1; } },
    { name: 'Arc Welder', worth: 30, bulk: 2, from: 21, set: s => { s.attack[1] = 7; s.range = 2; s.shotEnergy = 3; } },
    { name: 'Pulse Cannon', worth: 45, bulk: 5, from: 26, set: s => { s.attack[0] = 6; s.attack[2] = 4; s.range = 8; s.shotEnergy = 6; } },
    { name: 'Plasma Lance', worth: 60, bulk: 3, from: 31, set: s => { s.attack[1] = 10; s.range = 10; s.shotEnergy = 5; } },
    { name: 'Thermal Shield', worth: 8, bulk: 1, set: s => s.shield[1] = 4 },
    { name: 'Kinetic Shield', worth: 8, bulk: 1, set: s => s.shield[0] = 4 },
    { name: 'EM Shield', worth: 8, bulk: 1, set: s => s.shield[2] = 3 },
    { name: 'Armor', worth: 6, bulk: 2, set: s => { s.armor = 60; s.maxArmor = 60; } },
    { name: 'Heavy Plating', worth: 15, bulk: 4, from: 21, set: s => { s.armor = 140; s.maxArmor = 140; } },
    { name: 'Reactive Armor', worth: 30, bulk: 2, from: 26, set: s => { s.armor = 80; s.maxArmor = 80; } },
    { name: 'Insulated Hull', worth: 20, bulk: 1, from: 21, set: s => s.insulated = 1 },
    // Better Scanners: they see further (equip one Scanner: a second does nothing more).
    { name: 'Long-range Scanner', worth: 40, bulk: 3, from: 11, weight: 0.6, set: s => s.scanRange = Math.max(s.scanRange, 9) },
    { name: 'Deep Scanner', worth: 90, bulk: 3, from: 27, weight: 0.4, set: s => s.scanRange = Math.max(s.scanRange, 12) },
];

// Devices (Milestone 4). Passive ones work while equipped; consumable and
// active ones are used with Use(name, target). Effects are in expedition.ts.
const DEVICE_LIST: ItemKind[] = [
    { name: 'Sensor', worth: 18, bulk: 1, from: 25, set: s => s.trapSense = 1 },
    { name: 'Capacitor', worth: 25, bulk: 2, from: 5, set: s => s.maxEnergy = 4000 },
    { name: 'Cargo Rack', worth: 15, bulk: 2, from: 2, set: s => s.maxCarry = 4 },
    { name: 'Servo Pack', worth: 35, bulk: 1, from: 23, weight: 0.6, set: s => s.speed = -2 },
    { name: 'Muffler', worth: 20, bulk: 1, from: 23, set: s => s.quiet = 1 },
    { name: 'Analyzer', worth: 25, bulk: 1, from: 29, set: s => s.analyze = 1 },
    { name: 'Battery Cell', worth: 10, bulk: 1, from: 1, weight: 1.5, use: 'consumable' },
    { name: 'Repair Kit', worth: 12, bulk: 1, from: 1, weight: 1.5, use: 'consumable' },
    { name: 'Keycard', worth: 5, bulk: 0, from: 29, weight: 0.5, use: 'consumable' },
    { name: 'Mine', worth: 8, bulk: 1, from: 23, use: 'consumable' },
    { name: 'Decoy', worth: 10, bulk: 1, from: 23, use: 'consumable' },
    { name: 'Sonar', worth: 15, bulk: 1, from: 23, use: 'consumable' },
    { name: 'EMP Charge', worth: 20, bulk: 1, from: 21, use: 'consumable' },
    { name: 'Cargo Beacon', worth: 60, bulk: 1, from: 16, weight: 0.25, use: 'consumable' },
    { name: 'Grapple', worth: 25, bulk: 2, from: 25, weight: 0.6, use: 'active' },
];
const DEVICES: ItemKind[] = DEVICE_LIST.map(d => ({ ...d, device: true, use: d.use || "" }));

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
    // Each band's own (and all of them in The Deep).
    { name: 'Drowned Ledger', worth: 50, bulk: 1, band: 2 },
    { name: 'Sunken Bullion', worth: 80, bulk: 4, band: 2 },
    { name: 'Forge Seal', worth: 75, bulk: 1, band: 3 },
    { name: 'Molten Heart', worth: 110, bulk: 5, band: 3 },
    { name: 'Memory Crystal', worth: 120, bulk: 1, band: 4 },
    { name: 'Sealed Archive', worth: 160, bulk: 6, band: 4 },
].map(t => ({ ...t, treasure: true }));

/** The treasures found at a depth, least to most valuable: the common ones and the band's own. */
function treasuresAt(depth: number): ItemKind[] {
    const band = bandOf(depth);
    return TREASURE.filter(t => !t.band || t.band === band || band === 5).sort((a, b) => a.worth - b.worth);
}

// Dropped by monsters, never found lying around.
const SALVAGE: ItemKind[] = [
    { name: 'Scrap', worth: 8, bulk: 1, treasure: true },
    { name: 'Warden Core', worth: 150, bulk: 3, treasure: true },   // worth rules.wardenCoreWorth × the band (see makeItem)
];

const ALL_KINDS: ItemKind[] = [...GEAR, ...DEVICES, ...TREASURE, ...SALVAGE];
const ITEM_NAMES = ALL_KINDS.map(k => k.name);
const UNKNOWN_DEVICE = 'Unknown Device';

/** A new item of the named kind, worth more the deeper it's found. */
function makeItem(name: string, depth: number = 0): Item {
    const kind = ALL_KINDS.find(k => k.name === name);
    if (!kind) throw new Error(`no item called ${name}`);
    const stats = new Stats();
    stats.worth = kind.name === 'Warden Core' ? DescentRules.wardenCoreWorth * bandOf(depth)
        : Math.round(kind.worth * (1 + DescentRules.depthWorthBonus * depth));
    stats.bulk = kind.bulk;
    if (kind.set) kind.set(stats);
    const item = new Item(kind.name, stats);
    item.isTreasure = !!kind.treasure;
    item.isDevice = !!kind.device;
    item.use = kind.use || '';
    item.depth = depth;
    return item;
}

/**
 * Makes a device unidentified: it shows as an Unknown Device, with only its
 * worth and bulk. A faulty one works in reverse once equipped.
 */
function disguise(item: Item, faulty: boolean): Item {
    const stats = new Stats();
    stats.worth = item.stats.worth;
    stats.bulk = item.stats.bulk;
    Object.defineProperty(item, 'hidden', { value: { name: item.name, stats: item.stats, use: item.use, faulty }, enumerable: false, writable: true, configurable: true });
    item.name = UNKNOWN_DEVICE;
    item.stats = stats;
    item.use = '';
    return item;
}

/** Reveals what an Unknown Device is. A faulty passive device's effect is reversed. Returns true if it was unknown. */
function identify(item: Item): boolean {
    const h = item.hidden;
    if (!h) return false;
    item.name = h.name;
    item.stats = h.stats;
    item.use = h.use;
    item.faulty = h.faulty;
    if (h.faulty) {
        const s = item.stats;
        s.maxEnergy = -s.maxEnergy; s.maxCarry = -s.maxCarry; s.speed = -s.speed; s.quiet = -s.quiet;
        s.trapSense = 0; s.analyze = 0;
    }
    Object.defineProperty(item, 'hidden', { value: undefined, enumerable: false, writable: true, configurable: true });
    return true;
}

/** A device or piece of gear for this depth (weighted), drawn with `random`. */
function randomGear(depth: number, random: () => number): Item {
    // Weapons, shields and Armor only from rules.gearFrom (the monsters' depth); Scanners and devices from their own depth.
    const firstDepth = (k: ItemKind) => k.from || (GEAR.includes(k) && !k.name.includes('Scanner') ? DescentRules.gearFrom : 1);
    const kinds = [...GEAR, ...DEVICES].filter(k => firstDepth(k) <= depth);
    const total = kinds.reduce((s, k) => s + (k.weight ?? 1), 0);
    let r = random() * total, kind = kinds[0];
    for (const k of kinds) { r -= k.weight ?? 1; if (r < 0) { kind = k; break; } }
    const item = makeItem(kind.name, depth);
    if (kind.device && depth >= DescentRules.unknownFrom && random() < DescentRules.unknownChance) disguise(item, random() < DescentRules.faultyChance);
    return item;
}

/** A random item for a level at this depth, drawn with `random` (0 to 1). */
function randomItem(depth: number, random: () => number): Item {
    const r = DescentRules;
    const treasureChance = Math.min(r.treasureChanceMax, r.treasureChanceStart + r.treasureChancePerLevel * (depth - 1));
    if (random() < treasureChance) {
        return randomTreasure(depth, random);
    }
    return randomGear(depth, random);
}

/** A treasure for this depth, skewed toward the valuable kinds as `randomItem` is. */
function randomTreasure(depth: number, random: () => number): Item {
    // Deeper down, the valuable kinds are more likely.
    const kinds = treasuresAt(depth);
    const skew = 1 + depth / 6;
    const k = Math.min(kinds.length - 1, Math.floor(kinds.length * Math.pow(random(), 1 / skew)));
    return makeItem(kinds[k].name, depth);
}

/** A device for a shrine's pedestal: never a Keycard. */
function randomDevice(depth: number, random: () => number): Item {
    const kinds = DEVICES.filter(k => (k.from || 1) <= depth + 2 && k.name !== 'Keycard');
    const item = makeItem(kinds[Math.floor(random() * kinds.length)].name, depth);
    if (depth >= DescentRules.unknownFrom && random() < DescentRules.unknownChance) disguise(item, random() < DescentRules.faultyChance);
    return item;
}
