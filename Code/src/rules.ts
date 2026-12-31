/**
 * Descent's settings, in one place, so the game can be tuned here.
 * Robot programs get a copy as myData.rules.
 */
const DescentRules = {
    mapSize: 30,
    surveyShowsMap: false,      // true: each Landing shows the level's layout (not its loot); false: robots explore and scan to find out
    duration: 200000,           // the expedition clock, in ticks
    maxEnergy: 4500,            // a full battery at the start (the Capacitor in the supply cache on Depth 5 adds 4000)
    scanEnergy: 5,              // extra energy for each Scan
    waitTicksPerEnergy: 10,     // Wait costs 1 energy per this many ticks
    maxWait: 500,               // the longest Wait
    stationEvery: 5,            // a Station on every 5th level
    extraStations: [3, 21],     // ... and on these depths too (the first Station; a Station just past The Foreman)
    stationCharge: 25,          // energy per tick while on a Station
    stationFills: 1,            // a Station holds this many full batteries for each robot on each level (repairs draw on it too)
    stationRepairCost: 20,      // reserve used per armor point repaired
    stationRepairInterval: 5,   // ticks per armor point repaired on a Station, per Armor
    descendFactor: 3,           // Descend takes this × the robot's action time
    depthDrain: 0.03,           // depth pressure: on Depth d, actions cost 1 + depthDrain × (d - 1) times as much energy
    failedActionEnergy: 1,      // a failed action or program error costs 1 tick and this much energy
    failLimit: 100,             // this many failed turns in a row ends the expedition
    baseBulk: 4,
    maxCarry: 8,
    maxEquip: 5,
    itemsPerLevel: 1,           // loot on Depth 1 ...
    itemsPerDepth: 0.7,         // ... plus this many more for each level deeper
    itemsMax: 12,
    stationLoot: 0.5,           // a Station level has this share of the usual loot (it already gives a full charge)
    startingKit: ['Scanner'],   // equipped at the start
    cacheDepth: 5,              // a supply cache in the Landing's room on this depth (the second Station level)
    cacheItems: ['Capacitor'],  // ... holding a bigger battery
    gearCacheDepth: 15,         // a second cache, on the last Station level before the monsters
    gearCacheItems: ['Blaster', 'Armor', 'Kinetic Shield'],   // ... with gear for them
    gearFrom: 16,               // weapons, shields and Armor aren't found as loot above this depth
    depthWorthBonus: 0.5,       // item worth × (1 + this × depth)
    treasureChanceStart: 0.2,   // at Depth 1
    treasureChancePerLevel: 0.03,
    treasureChanceMax: 0.8,
    depthScore: 10,             // score = wealth + depthScore × depth² + wardenBonus × Wardens passed
    wardenBonus: 2000,          // score for each Warden level a robot gets below
    minShaftDistance: 20,       // walking steps from Landing to Drop Shaft, at least
    typicalCrossing: 38,        // steps from Landing to Drop Shaft on a typical level, if you knew the way
    typicalSearch: 140,         // steps (counting scans) to find the Drop Shaft on a level you haven't seen (measured by tools/measure.js)
    unknownStepCost: 5,

    // Monsters and fighting (Milestone 3)
    monsterGroups: 1,           // groups of monsters on the first monster level (a pack counts as one group)
    monsterGroupEvery: 3,       // one more group every this many levels
    monsterGroupsMax: 8,
    monsterSafeDistance: 8,     // no monster starts closer than this many steps to the Landing
    monsterScalePerLevel: 0.05, // below its first depth, a monster's armor and attack grow 5% a level
    maxShieldBlock: 0.5,        // a shield blocks at most half of each element's attack (as in Advolition)
    emSlowPerDamage: 2,         // each point of EM damage delays the target's next turn by this many ticks (once per action)
    noiseMove: 2,               // a step's noise reaches 2 + bulk / 4 tiles
    noiseScan: 4,
    noiseAttack: 8,
    noiseDescend: 6,
    callMemory: 1500,           // ... and its calls for help (heal, charge, attack, scout) stand for this many ticks, unless answered before
    radioMemory: 50,            // an expedition team: each robot keeps this many messages from its teammates
    noiseMemory: 500,           // noises are remembered for this many ticks
    wakeNoiseDistance: 4,       // a noise this close wakes a waiting robot
    feelDistance: 1.5,
    dangerStepCost: 8,          // findPath counts a step where a monster you can't beat could hit you as this many steps
    // Devices, traps and rooms (Milestone 4)
    unknownFrom: 29,            // from this depth (Secrets), some devices are found unidentified
    unknownChance: 0.4,         // ... this share of them
    faultyChance: 0.17,         // ... and about 1 in 6 of those is faulty
    faultyDrainTicks: 10,       // a faulty device drains 1 energy per this many ticks while equipped
    batteryCharge: 6000,
    repairKitArmor: 60,
    mineDamage: 20,
    decoyRange: 8, decoyNoise: 15,
    empRange: 3, empDamage: 12, empStun: 30,
    beaconTicks: 60,
    grappleRange: 5, grappleEnergy: 30,
    reactiveEvery: 100,         // Reactive Armor halves the first hit every this many ticks
    trapsFrom: 25,              // traps from this depth (the Traps challenge)
    trapsPerLevel: 1, trapEvery: 3, trapsMax: 6,
    shockDamage: 10, alarmNoise: 20, pitDamage: 10, snareTicks: 100,
    trapStepCost: 30,           // findPath counts a step onto a known trap as this many steps
    vaultFrom: 29, vaultChance: 0.5,
    twinFrom: 6, twinChance: 0.5, twinItems: 3, twinItemsEvery: 10,   // expedition teams: treasure behind a Twin Door
    shrineFrom: 25, shrineChance: 0.35,
    turretRoomFrom: 33, turretRoomChance: 0.3,
    // Shops
    shopEvery: 5,               // one Shop in each stretch of this many levels, on a level without a Station
    shopFirst: 2,               // ... no shallower than this in its stretch (Depth 12, 13 or 14; then 17-19, ...)
    shopFrom: 9,                // the first Shop is on this depth (the Shops challenge)
    cellMarkup: 1.4,            // Battery Cells cost this many times their worth
    sellRate: 0.5,              // a Shop pays this share of an item's worth, in credits
    buyMarkup: 1.6,             // and charges this many times an item's worth
    shopRandomStock: 4,         // kinds of item on sale besides Repair Kits and Battery Cells
    dangerMemory: 300,          // ... for monsters seen within this many ticks
    // Bands and Wardens (Milestone 5)
    monstersFrom: 16,            // no monsters above this depth (the Monsters challenge)
    waterFrom: 21,               // pools of Water from this depth (the Water challenge)
    poolsPerLevel: 3,           // Flooded Vaults and The Deep: rooms with pools of Water (1 on other levels)
    waterEMFactor: 2,           // a robot standing in Water takes this many times the EM damage (not with an Insulated Hull)
    ventsFrom: 27,              // Vents and Charging Pads from this depth (the Heat challenge)
    ventsPerLevel: 3,           // the Foundry and The Deep: Vents (plus one every 4 levels of depth); 2 on other levels
    ventEvery: 50,              // a Vent fires every this many ticks
    ventDamage: 6,              // ... thermal damage to whatever stands on it
    ventStepCost: 6,            // findPath counts a step onto a Vent as this many extra steps
    padsPerLevel: 2,            // Charging Pads on a Foundry level
    padRate: 2,                 // energy per tick while standing on a Charging Pad
    padCapacity: 1500,          // ... until it's drained
    cryptVaultChance: 0.9,      // Data Crypts: a vault on most levels
    cryptExtraTraps: 2,         // ... and more traps
    nestFrom: 33, nestChance: 0.3,
    broodEvery: 300, broodMax: 6,
    lairRadius: 4,              // a Warden guards the tiles within this many steps of the Drop Shaft
    firstWardenDepth: 20,       // the first Warden guards this Station level (none on the Stations above it)
    wardenCoreWorth: 500,       // a Warden Core is worth this × the band
    callMax: 4,                 // the Foreman calls Rust Mites, up to this many at once
    flareDamage: 20,            // Crucible's heat, thermal, per flare
};

type Rules = typeof DescentRules;
