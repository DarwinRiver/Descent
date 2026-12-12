/**
 * Descent's settings, in one place, so the game can be tuned here.
 * Robot programs get a copy as myData.rules.
 */
const DescentRules = {
    mapSize: 30,
    surveyShowsMap: true,       // each Landing's survey plate shows the level's layout (not its loot); false: only where the shaft and Station are                // each level is mapSize × mapSize tiles
    duration: 200000,           // the expedition clock, in ticks
    maxEnergy: 8000,            // a full battery
    scanEnergy: 5,              // extra energy for each Scan
    waitTicksPerEnergy: 10,     // Wait costs 1 energy per this many ticks
    maxWait: 500,               // the longest Wait
    stationEvery: 5,            // a Station on every 5th level
    stationCharge: 10,          // energy per tick while on a Station
    stationRepairInterval: 5,   // ticks per armor point repaired on a Station, per Armor
    descendFactor: 3,           // Descend takes this × the robot's action time
    depthDrain: 0.1,            // depth pressure: on Depth d, actions cost 1 + depthDrain × (d - 1) times as much energy
    failedActionEnergy: 1,      // a failed action or program error costs 1 tick and this much energy
    failLimit: 100,             // this many failed turns in a row ends the expedition
    baseBulk: 4,
    maxCarry: 8,
    maxEquip: 4,
    itemsPerLevel: 6,           // plus one for every two levels of depth
    depthWorthBonus: 0.3,       // item worth × (1 + this × depth)
    treasureChanceStart: 0.2,   // at Depth 1
    treasureChancePerLevel: 0.03,
    treasureChanceMax: 0.8,
    depthScore: 10,             // score = wealth + depthScore × depth²
    minShaftDistance: 20,       // walking steps from Landing to Drop Shaft, at least
    typicalCrossing: 38,        // steps from Landing to Drop Shaft on a typical level (measured by tools/measure.js)
    unknownStepCost: 5,         // without the survey map: a step through unseen ground costs about this many known steps (detours and scans)
};

type Rules = typeof DescentRules;
