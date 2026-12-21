// Tutorials: the dungeon teaches as it goes.
//
// Each challenge arrives on its own depth (the ladder below) and stays in the
// dungeon from then on. The first ones match the lessons: each lesson gets a
// robot past one more of them. A robot arriving on a challenge's depth unlocks its tutorial, which explains
// what is new and the coding techniques that handle it, in JavaScript and
// Python. Station levels with a new Warden have a briefing tutorial too.
// (In the code they are still called scrolls.)
//
// The ladder is also what gates the dungeon: rules.ts, the monster headers
// and items.ts use these depths. Change one and change the other.

interface ScrollTechnique {
    name: string;           // a helper, action or field
    text: string;           // what it does and when to use it
    js: string;             // a few lines of JavaScript
    py: string;             // the same in Python
}

interface Scroll {
    id: string;
    depth: number;          // found on arrival here
    title: string;
    kind: 'challenge' | 'warden' | 'supplies';
    calm: boolean;          // found in calm dungeons too (no monsters or traps there)
    arrives: string[];      // what is new in the dungeon from this depth
    intro: string;          // a short paragraph for the player
    techniques: ScrollTechnique[];
    tryThis: string;        // one thing to change in the robot and watch
    lesson?: string;        // the sample lesson that shows it in full
}

const SCROLLS: Scroll[] = [
    {
        id: 'exploring', depth: 1, title: 'Exploring', kind: 'challenge', calm: true,
        arrives: ['Unknown levels', 'Stairs down (the Shaft)'],
        intro: 'Your robot knows nothing about a level when it arrives. Each turn the game calls run(myData) with what the robot knows so far, and the robot answers with one action. Scanning charts what it can see; walking to the edge of the map shows more. Find the Shaft and Descend.',
        techniques: [
            {
                name: 'run(myData) and actions', text: 'Return exactly one action every turn: Scan(), Move(pos), Take(item), Descend(), Wait(ticks)...',
                js: 'function run(myData) {\n    return new Scan();\n}',
                py: 'def run(my):\n    return Scan()',
            },
            {
                name: 'explore and headDown', text: 'explore() scans when it is worth it and walks to the nearest unseen edge. headDown() goes to the Shaft once it is known and descends.',
                js: 'if (myData.shaft) return headDown(myData);\nreturn explore(myData);',
                py: 'if my.shaft:\n    return head_down(my)\nreturn explore(my)',
            },
            {
                name: 'goTo', text: 'Walks one step along the shortest known path to a position. The note shows on the map.',
                js: 'return goTo(myData, myData.shaft, \'down\');',
                py: 'return go_to(my, my.shaft, \'down\')',
            },
        ],
        tryThis: 'Print myData.depth and myData.energy with console.log (print in Python) and watch the energy fall faster on deeper levels.',
        lesson: 'Lesson 0: First steps',
    },
    {
        id: 'gear', depth: 5, title: 'Gear', kind: 'supplies', calm: true,
        arrives: ['A supply cache: a Capacitor'],
        intro: 'The Stations from here are five levels apart, too far for the battery your robot set out with. A Capacitor lies in this level\'s Landing room: it adds 4000 to the battery. Find it (a Scan shows it), walk to it, Take it, then Equip it: carried gear does nothing until it is equipped, and a robot can equip 5 items. Then charge the bigger battery at this level\'s Station.',
        techniques: [
            {
                name: 'Find, take, equip', text: 'fetchGear() walks to the cache items it has seen and takes them; gearUp() equips what you carry. Put them first, so the robot equips itself before anything else.',
                js: 'return gearUp(myData) || fetchGear(myData) || headDown(myData);',
                py: 'return gear_up(my) or fetch_gear(my) or head_down(my)',
            },
            {
                name: 'By hand', text: 'The same, step by step: findItems lists what you know of; Take picks up what is on your tile; Equip puts it on.',
                js: 'const cap = findItems(myData).find(f => f.item.name == \'Capacitor\');\nif (cap && samePlace(cap.pos, here(myData))) return new Take(\'Capacitor\');\nif (cap) return goTo(myData, cap.pos, \'Capacitor\');\nconst mine = itemNamed(myData, \'Capacitor\');\nif (mine && !mine.isEquipped) return new Equip(\'Capacitor\');',
                py: 'cap = next((f for f in find_items(my) if f.item.name == \'Capacitor\'), None)\nif cap and same_place(cap.pos, here(my)):\n    return Take(\'Capacitor\')\nif cap:\n    return go_to(my, cap.pos, \'Capacitor\')\nmine = item_named(my, \'Capacitor\')\nif mine and not mine.isEquipped:\n    return Equip(\'Capacitor\')',
            },
        ],
        tryThis: 'Take gearUp out: the robot carries the Capacitor but never equips it. Where does it run flat now?',
        lesson: 'Lesson 2: Outfitter',
    },
    {
        id: 'monsters', depth: 15, title: 'Monsters', kind: 'challenge', calm: false,
        arrives: ['A supply cache: Blaster, Armor, Kinetic Shield', 'Monsters from Depth 16: Rust Mites, Sentry Turrets, then Scavengers that steal loot'],
        intro: 'A Blaster, Armor and a Kinetic Shield wait in this level\'s Landing room: fetchGear() and gearUp() take and equip them. From the next level on, monsters live in the dungeon. Each runs its own program, just like your robot. Rust Mites chase and bite; Sentry Turrets never move but shoot whatever they see. A robot that ignores them is destroyed. Decide for each monster: fight, run, or go around.',
        techniques: [
            {
                name: 'knownMonsters', text: 'The monsters your robot has seen, nearest first. maxAge drops old sightings.',
                js: 'for (const m of knownMonsters(myData, 40)) {\n    console.log(m.name, m.pos, m.distance);\n}',
                py: 'for m in known_monsters(my, 40):\n    print(m.name, m.pos, m.distance)',
            },
            {
                name: 'threat', text: 'Simulates a fight: iWin says who would win, harmless means it cannot hurt you, reach is how many ticks until it can.',
                js: 'const t = threat(myData, m);\nif (!t.iWin && !t.harmless) return flee(myData, m);',
                py: 't = threat(my, m)\nif not t.iWin and not t.harmless:\n    return flee(my, m)',
            },
            {
                name: 'defend and Attack', text: 'defend() attacks a monster in range that you would beat. Attack(pos) fires your weapons yourself.',
                js: 'const fight = defend(myData);\nif (fight) return fight;',
                py: 'fight = defend(my)\nif fight:\n    return fight',
            },
            {
                name: 'gearUp', text: 'Equips the weapons and armor you pick up. An unequipped Blaster does nothing.',
                js: 'const action = gearUp(myData) || defend(myData);\nif (action) return action;',
                py: 'action = gear_up(my) or defend(my)\nif action:\n    return action',
            },
        ],
        tryThis: 'Take defend() out, so the robot never shoots back. How much sooner does it stop?',
        lesson: 'Lesson 4: Survivor',
    },
    {
        id: 'stations', depth: 3, title: 'Stations', kind: 'challenge', calm: true,
        arrives: ['A Station on Depth 3, then on every 5th level'],
        intro: 'Each level drains more energy than the one above it, and a robot that runs flat is stranded. This level has a Station, and so does every fifth level after it (5, 10, 15...), and Depth 21. Like the Shaft, the robot has to find it. Stand on it to recharge: it holds one full battery for your robot on this level (myData.stationCharge), and repairs draw on it too. Loot sent up to base from a Station is banked: it counts in your score, as does depth (10 × depth²) and every Warden you get past (2,000 each, from Depth 20, once you reach a Station below it).',
        techniques: [
            {
                name: 'myData.nextStation and myData.station', text: 'nextStation is the depth of the next Station you have not visited: when it equals myData.depth, this level\'s Station is still to visit. station is where it is, once seen.',
                js: 'if (myData.nextStation == myData.depth) {\n    if (myData.station == null) return explore(myData);\n    return goTo(myData, myData.station, \'Station\');\n}',
                py: 'if my.nextStation == my.depth:\n    if my.station is None:\n        return explore(my)\n    return go_to(my, my.station, \'Station\')',
            },
            {
                name: 'Wait to charge', text: 'On the Station, Wait(ticks) charges the battery. headDown() visits this level\'s Station for you on the way to the Shaft.',
                js: 'if (onStation(myData) && myData.energy < myData.maxEnergy && myData.stationCharge > 0) return new Wait(100);\nreturn headDown(myData);',
                py: 'if on_station(my) and my.energy < my.maxEnergy and my.stationCharge > 0:\n    return Wait(100)\nreturn head_down(my)',
            },
        ],
        tryThis: 'Watch myData.energy on the Station levels. Where does the robot run flat, and how far is that from the next Station?',
        lesson: 'Lesson 1: Recharger',
    },
    {
        id: 'warden-foreman', depth: 20, title: 'Warden: The Foreman', kind: 'warden', calm: false,
        arrives: ['The Foreman guards the Shaft'],
        intro: 'From here, Station levels are guarded. The Foreman stands by the Shaft and calls Rust Mites to help when it sees you. You do not have to beat a Warden: you can slip past it and Descend. Reach the Station on Depth 21, just below it, and you are past: that adds 2,000 to your score (each later Warden counts once you reach a Station below it). Shooting it from afar does not work: shoot it and it hunts you down. Beating one drops a Warden Core (worth 500 here) and a rare device.',
        techniques: [
            {
                name: 'myData.wardens and m.warden', text: 'The names of the Wardens on this level. Monsters that are Wardens have warden set.',
                js: 'const boss = knownMonsters(myData).find(m => m.warden);',
                py: 'boss = next((m for m in known_monsters(my) if m.warden), None)',
            },
            {
                name: 'Charge first, then decide', text: 'Recharge and repair on the Station before going near the Shaft, then fight only if threat() says you win.',
                js: 'if (boss && !threat(myData, boss).iWin) return headDown(myData);',
                py: 'if boss and not threat(my, boss).iWin:\n    return head_down(my)',
            },
        ],
        tryThis: 'Look The Foreman up in the Bestiary and read its program. When does it call for help?',
        lesson: 'Lesson 5: Warden-breaker',
    },
    {
        id: 'shops', depth: 9, title: 'Shops', kind: 'challenge', calm: true,
        arrives: ['Shops (one in every five levels from here)', 'Battery Cells'],
        intro: 'There is a Shop on this level, and past Depth 10 the Stations are too far apart for one battery. Find the Shop (myData.hasShop says this level has one), collect loot, sell it, and buy Battery Cells: Use one later to top up the battery between Stations. Shops pay half an item\'s worth and charge more than it is worth, and credits do not count in the score.',
        techniques: [
            {
                name: 'visitShop', text: 'Goes to the Shop if it is worth it, sells loot (except what you name in keep, and your keepBest most valuable items), then buys from your wish list.',
                js: 'const trade = visitShop(myData, [\'Battery Cell\'], [\'Battery Cell\'], 3);\nif (trade) return trade;',
                py: 'trade = visit_shop(my, [\'Battery Cell\'], [\'Battery Cell\'], 3)\nif trade:\n    return trade',
            },
            {
                name: 'Sell and Buy', text: 'On the Shop, Sell(name) earns credits and Buy(name) spends them. myData.stock is the price list, myData.credits your money.',
                js: 'if (onShop(myData) && myData.credits >= 20) return new Buy(\'Battery Cell\');',
                py: 'if on_shop(my) and my.credits >= 20:\n    return Buy(\'Battery Cell\')',
            },
            {
                name: 'bestItem and pickUpHere', text: 'bestItem() finds the most valuable item within a few steps; pickUpHere() takes the best item on your tile.',
                js: 'const take = pickUpHere(myData);\nif (take) return take;\nconst best = bestItem(myData, { maxSteps: 15 });\nif (best) return goTo(myData, best.pos, best.item.name);',
                py: 'take = pick_up_here(my)\nif take:\n    return take\nbest = best_item(my, max_steps=15)\nif best:\n    return go_to(my, best.pos, best.item.name)',
            },
            {
                name: 'useWhenNeeded', text: 'Uses a Battery Cell when the battery is low (and a Repair Kit when armor is).',
                js: 'const use = useWhenNeeded(myData);\nif (use) return use;',
                py: 'use = use_when_needed(my)\nif use:\n    return use',
            },
        ],
        tryThis: 'In Lesson 3, set BANK_BEST = 1: it keeps its most valuable piece of loot instead of selling it, and sends it up from the next Station. Does the score go up?',
        lesson: 'Lesson 3: Trader',
    },
    {
        id: 'water', depth: 21, title: 'Water', kind: 'challenge', calm: true,
        arrives: ['Pools of Water', 'Leech Drones', 'Insulated Hull', 'EMP Charges'],
        intro: 'The Flooded Vaults begin here, underwater in places. Wading takes twice as long, and electricity (EM) hurts twice as much in Water. Leech Drones shoot EM and drain energy with every hit. Pathfinding already counts the slower steps: each tile in myData.tiles has a stepCost.',
        techniques: [
            {
                name: 'stepCost', text: 'How many steps crossing a tile costs. walkingDistance and goTo already use it.',
                js: 'const tile = myData.tiles[myData.tileMap[x][y]];\nif (tile.stepCost > 1) console.log(\'wet\');',
                py: 'tile = my.tiles[my.tileMap[x][y]]\nif tile.stepCost > 1:\n    print(\'wet\')',
            },
            {
                name: 'monster.drain', text: 'Energy each of its hits takes. Fight drainers early or keep away: the battery matters more than armor.',
                js: 'const leech = knownMonsters(myData, 30).find(m => m.drain > 0);',
                py: 'leech = next((m for m in known_monsters(my, 30) if m.drain > 0), None)',
            },
            {
                name: 'Insulated Hull and EMP Charge', text: 'Equip the Hull and Water no longer doubles EM. useWhenNeeded() sets off an EMP when two armed monsters are close.',
                js: 'gearUp(myData, [\'Insulated Hull\', \'Blaster\', \'Armor\'])',
                py: 'gear_up(my, [\'Insulated Hull\', \'Blaster\', \'Armor\'])',
            },
        ],
        tryThis: 'Watch a run on a Flooded level at a slow speed: where does the robot choose to wade?',
    },
    {
        id: 'warden-teller', depth: 25, title: 'Warden: The Teller', kind: 'warden', calm: false,
        arrives: ['The Teller guards the Shaft, in a flooded room'],
        intro: 'The Teller fights from the water, where its EM shots hit twice as hard, and every hit drains your battery. But it fires in volleys of three, then stops to count what it took for about 32 ticks. Arrive charged, read its program in the Bestiary, and time your dash past it along the driest path. Sniping it from out of its range does not work: it ducks out of sight and stays hidden, and if you hit it again, or it has no cover, it comes after you.',
        techniques: [
            {
                name: 'Dash, don\'t trade', text: 'While it counts it doesn\'t shoot. A robot that keeps moving towards the shaft, instead of stopping to shoot back, crosses its room in a volley or two.',
                js: 'const teller = knownMonsters(myData, 10).find(m => m.warden);\nif (teller && myData.shaft) return goTo(myData, myData.shaft, \'dash\');',
                py: 'teller = next((m for m in known_monsters(my, 10) if m.warden), None)\nif teller and my.shaft is not None:\n    return go_to(my, my.shaft, \'dash\')',
            },
            {
                name: 'Count the cost', text: 'Before stepping into its room, check that the energy left covers the fight and the next Station.',
                js: 'if (myData.energy < 1.5 * energyToStation(myData)) return recharge(myData);',
                py: 'if my.energy < 1.5 * energy_to_station(my):\n    return recharge(my)',
            },
        ],
        tryThis: 'Equip an Insulated Hull before Depth 25 and compare a few runs.',
    },
    {
        id: 'sound', depth: 19, title: 'Sound', kind: 'challenge', calm: false,
        arrives: ['Rust Hounds', 'Mufflers, Decoys, Mines and Sonar (from Depth 23)'],
        intro: 'Rust Hounds hunt by sound, and they hunt in packs. Every move, shot and scan makes noise; Waiting is silent. Your robot hears too: myData.noises lists what it heard and roughly where. A Muffler halves your noise; a Decoy draws hunters away.',
        techniques: [
            {
                name: 'heard', text: 'Noises from the last few ticks, nearest first: each has pos, time and loudness.',
                js: 'const near = heard(myData, 40);\nif (near.length) return lookAround(myData, 20);',
                py: 'near = heard(my, 40)\nif near:\n    return look_around(my, 20)',
            },
            {
                name: 'Wait quietly', text: 'Waiting makes no noise. Letting a pack pass can be better than fighting it.',
                js: 'if (heard(myData, 20).length > 2) return new Wait(20);',
                py: 'if len(heard(my, 20)) > 2:\n    return Wait(20)',
            },
            {
                name: 'Use a device', text: 'Use(\'Decoy\') makes a loud noise where you stand; walk away. Use(\'Mine\') leaves a trap for followers.',
                js: 'if (itemNamed(myData, \'Decoy\')) return new Use(\'Decoy\');',
                py: 'if item_named(my, \'Decoy\'):\n    return Use(\'Decoy\')',
            },
        ],
        tryThis: 'Change how often lookAround scans (20 in the lessons): try 80. Do Hounds find the robot more or less often?',
    },
    {
        id: 'traps', depth: 25, title: 'Traps', kind: 'challenge', calm: false,
        arrives: ['Hidden traps', 'Shrines', 'Sensors'],
        intro: 'Traps hide in the floor from here on: Shock Plates, Snares, Alarms that call monsters from far away, Pits that drop you a level. They stay hidden until a Sensor finds them in a scan or the robot steps on one. Shrines hold a device on a pedestal, with traps around it. Pathfinding avoids the traps you know of.',
        techniques: [
            {
                name: 'trapMap and isTrap', text: 'Where the known traps are. Use them when you plan your own moves.',
                js: 'if (isTrap(myData, next.x, next.y)) return new Wait(1);',
                py: 'if is_trap(my, nxt.x, nxt.y):\n    return Wait(1)',
            },
            {
                name: 'The Sensor', text: 'Equip a Sensor and every scan reveals traps in range. It costs an equipment slot: is it worth it?',
                js: 'gearUp(myData, [\'Sensor\', \'Scanner\', \'Armor\', \'Blaster\'])',
                py: 'gear_up(my, [\'Sensor\', \'Scanner\', \'Armor\', \'Blaster\'])',
            },
        ],
        tryThis: 'Count myData.traps on each level with and without a Sensor equipped.',
    },
    {
        id: 'heat', depth: 27, title: 'Heat', kind: 'challenge', calm: true,
        arrives: ['Vents', 'Charging Pads', 'Slag Golems'],
        intro: 'The Foundry runs hot, and from here on it gets hotter. Vents flare every so often and burn whatever stands on them; Charging Pads give a little energy while you stand on them, until they run dry. Slag Golems are immune to heat: a Blaster does nothing to them. Read a monster\'s immune list before you fight it.',
        techniques: [
            {
                name: 'myData.pads', text: 'Charging Pads you know of, with how much charge each has left. A free top-up between Stations.',
                js: 'const pad = (myData.pads || []).find(p => p.charge > 200);\nif (pad) return goTo(myData, pad.pos, \'pad\');',
                py: 'pad = next((p for p in (my.pads or []) if p.charge > 200), None)\nif pad:\n    return go_to(my, pad.pos, \'pad\')',
            },
            {
                name: 'monster.immune', text: 'The elements a monster ignores (0 Kinetic, 1 Thermal, 2 EM). hitDamage() and threat() already count them.',
                js: 'const THERMAL = 1;\nif (m.immune.includes(THERMAL)) return flee(myData, m);',
                py: 'THERMAL = 1\nif THERMAL in m.immune:\n    return flee(my, m)',
            },
        ],
        tryThis: 'Carry a kinetic weapon as well as a Blaster. Does the robot beat Slag Golems now?',
    },
    {
        id: 'warden-crucible', depth: 30, title: 'Warden: Crucible', kind: 'warden', calm: false,
        arrives: ['Crucible guards the Shaft'],
        intro: 'Crucible burns the floor around the Shaft in a fixed pattern, and heat cannot hurt it. Watch where the flares land: the pattern repeats. Shooting it from out of its reach does not work: it leaves the Shaft and comes after you. Its program is in the Bestiary.',
        techniques: [
            {
                name: 'Learn the pattern', text: 'Note where flares (shots) land and when; step in after one has passed.',
                js: 'console.log(myData.gameTime, knownMonsters(myData).filter(m => m.warden));',
                py: 'print(my.gameTime, [m for m in known_monsters(my) if m.warden])',
            },
        ],
        tryThis: 'Read Crucible\'s PATTERN in the Bestiary and time a dash to the Shaft.',
    },
    {
        id: 'secrets', depth: 29, title: 'Secrets', kind: 'challenge', calm: true,
        arrives: ['Vaults behind Locked Doors', 'Keycards', 'Unknown Devices', 'Analyzers', 'Mimics'],
        intro: 'Deeper levels hide their treasure. Vaults sit behind Locked Doors, and a Keycard somewhere on the level opens one. Some devices are found Unknown: they might be anything until used or analyzed. And some treasure is not treasure at all: Mimics wait to be picked up.',
        techniques: [
            {
                name: 'openVault', text: 'With a Keycard, walks to the nearest Locked Door you can afford and opens it.',
                js: 'const vault = openVault(myData);\nif (vault) return vault;',
                py: 'vault = open_vault(my)\nif vault:\n    return vault',
            },
            {
                name: 'Unknown Devices', text: 'An item named \'Unknown Device\' shows its worth but not what it does. Use it to find out, or equip an Analyzer.',
                js: 'if (itemNamed(myData, \'Unknown Device\')) return new Use(\'Unknown Device\');',
                py: 'if item_named(my, \'Unknown Device\'):\n    return Use(\'Unknown Device\')',
            },
            {
                name: 'Too good to be true', text: 'A treasure lying alone in a dead end may be a Mimic. An Analyzer shows it for what it is.',
                js: 'const m = knownMonsters(myData).find(m => m.name === \'Mimic\');',
                py: 'm = next((m for m in known_monsters(my) if m.name == \'Mimic\'), None)',
            },
        ],
        tryThis: 'Keep a Keycard until Depth 29 instead of selling it. How much does the first vault hold?',
    },
    {
        id: 'shadows', depth: 31, title: 'Shadows', kind: 'challenge', calm: false,
        arrives: ['Wisps (cloaked)', 'Archive Spiders'],
        intro: 'Wisps are cloaked: a scan only shows them when they are very close, unless you carry a Sensor. Archive Spiders lay new traps as they patrol, so a path that was safe may not stay safe. When you are hit by something you cannot see, me(myData).lastHit says where it came from.',
        techniques: [
            {
                name: 'lastHit', text: 'The last hit your robot took: its time, damage, kind (the attacker) and from (where it was).',
                js: 'const hit = me(myData).lastHit;\nif (hit && hit.time - myData.gameTime < 20) return flee(myData, hit.from);',
                py: 'hit = me(my).lastHit\nif hit and hit.time - my.gameTime < 20:\n    return flee(my, hit[\'from\'])',
            },
            {
                name: 'm.cloaked', text: 'Monsters that hide from scans. The Bestiary marks them.',
                js: 'const ghosts = knownMonsters(myData).filter(m => m.cloaked);',
                py: 'ghosts = [m for m in known_monsters(my) if m.cloaked]',
            },
        ],
        tryThis: 'Rescan right after taking a hit. Does the robot spot the Wisp?',
    },
    {
        id: 'warden-archivist', depth: 35, title: 'Warden: The Archivist', kind: 'warden', calm: false,
        arrives: ['The Archivist guards the Shaft'],
        intro: 'The Archivist is cloaked and teleports between three pedestals near the Shaft. Chasing it wastes energy. Wait for it to come to you, or slip past while it is on the far pedestal.',
        techniques: [
            {
                name: 'Patience', text: 'Wait(ticks) is silent and cheap. Waiting for a better moment is a strategy.',
                js: 'if (boss && boss.distance > 4) return headDown(myData);\nreturn new Wait(10);',
                py: 'if boss and boss.distance > 4:\n    return head_down(my)\nreturn Wait(10)',
            },
        ],
        tryThis: 'Count how many ticks the robot spends on Depth 35 with and without waiting.',
    },
    {
        id: 'swarms', depth: 33, title: 'Swarms', kind: 'challenge', calm: false,
        arrives: ['Brood Mothers and their nests', 'Turret rooms', 'The Deep: everything at once'],
        intro: 'The Deep is close. Soon every challenge above is here at once, and stronger. Brood Mothers sit in nests and keep making Rust Mites: kill the mother, or leave before the swarm grows. Turret rooms guard their treasure with a Sentry Turret.',
        techniques: [
            {
                name: 'Priorities', text: 'With many monsters around, attack the one that matters most, not the nearest.',
                js: 'const mother = knownMonsters(myData).find(m => m.name === \'Brood Mother\');\nif (mother && canHit(myData, mother.pos)) return new Attack(mother.pos);',
                py: 'mother = next((m for m in known_monsters(my) if m.name == \'Brood Mother\'), None)\nif mother and can_hit(my, mother.pos):\n    return Attack(mother.pos)',
            },
            {
                name: 'shouldMoveOn', text: 'True when staying longer would risk the energy needed to reach the next Station. In The Deep, leave early.',
                js: 'if (shouldMoveOn(myData)) return headDown(myData);',
                py: 'if should_move_on(my):\n    return head_down(my)',
            },
        ],
        tryThis: 'Skip all loot below Depth 33 and just dive. Does the score go up or down?',
    },
    {
        id: 'echoes', depth: 40, title: 'Echoes', kind: 'warden', calm: false,
        arrives: ['Two Wardens on every Station level'],
        intro: 'From here, two Wardens guard each Station level, and they are stronger than the originals. You have met them all before: everything you learned about them still holds, but not all at once. Slipping past is usually wiser than fighting.',
        techniques: [
            {
                name: 'myData.wardens', text: 'Which two Wardens guard this level. Plan for the pair.',
                js: 'console.log(\'Guarded by\', myData.wardens.join(\' and \'));',
                py: 'print(\'Guarded by\', \' and \'.join(my.wardens))',
            },
        ],
        tryThis: 'How deep can your robot go? Share your card with its best run.',
    },
];

/** The tutorials unlocked on arrival at this depth (none in calm dungeons for monster and trap challenges). */
function scrollsAt(depth: number, calm: boolean): Scroll[] {
    return SCROLLS.filter(s => s.depth === depth && (s.calm || !calm));
}

/** The challenge ladder: the depth where each new idea first appears. */
function challengeAt(depth: number): Scroll | undefined {
    return SCROLLS.find(s => s.kind === 'challenge' && s.depth === depth);
}

/**
 * Prose that names JavaScript helpers and fields, rewritten for a Python
 * player: myData → my, new Scan() → Scan(), fetchGear(…) → fetch_gear(…),
 * { maxSteps: 12 } → max_steps=12, || → or, null → None. Fields keep their
 * names (my.lastHit), as in Python robots.
 */
function pythonize(text: string): string {
    const snake = (name: string) => name.replace(/[A-Z]/g, c => '_' + c.toLowerCase());
    return text
        .replace(/console\.log\(/g, 'print(')
        .replace(/\bmyData\b/g, 'my')
        .replace(/\bnew ([A-Z]\w*)\(/g, '$1(')
        .replace(/\b([a-z]+[A-Z]\w*)\(/g, (_m, name) => snake(name) + '(')
        .replace(/\b([a-z]+[A-Z]\w*)\b/g, (word, name, at, all) => all[at - 1] !== '.' && helperNames().has(name) ? snake(name) : word)
        .replace(/\{ (\w+): ([^{}]+?) \}/g, (_m, key, value) => `${snake(key)}=${value}`)
        // Option names in a signature, { minWorth, maxSteps } → min_worth=…, max_steps=…
        .replace(/\{ (\w+(?:, \w+)*) \}/g, (_m, keys) => keys.split(', ').map((k: string) => `${snake(k)}=…`).join(', '))
        // camelCase arguments inside a helper's parentheses: upTo → up_to (fields after a dot keep their names).
        .replace(/\b([a-z][a-z_]*)\(([^()]*)\)/g, (m, name, args) => !helperNames().has(name.replace(/_([a-z])/g, (_u: string, c: string) => c.toUpperCase())) ? m : `${name}(${args.replace(/(^|[^.\w])([a-z]+[A-Z]\w*)/g, (_w: string, pre: string, word: string) => pre + snake(word))})`)
        .replace(/ \|\| /g, ' or ')
        .replace(/ && /g, ' and ')
        .replace(/\bnull\b/g, 'None');
}

/** The names of the robot helpers (helpers.ts), once it has loaded. */
function helperNames(): Set<string> {
    const list = typeof HELPERS === 'undefined' ? [] : HELPERS;
    return new Set(Array.isArray(list) ? list.map((f: Function) => f.name) : []);
}
