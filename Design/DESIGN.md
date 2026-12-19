# Descent: game design

*Design document, draft 7 (updated with what Milestones 1–4, Shops, calm dungeons and exploring measured, and with the simpler workshop that replaced trials, the class tournament and calm dungeons). Builds on the rules, engine and tools of [Advolition](https://github.com/ludocia/advolition).*

## 1. The pitch

In Advolition, four coded robots race each other around one small dungeon for 10,000 ticks. **Descent** turns that inside out: a robot, its program, and a dungeon that goes **down without end**.

You write a program for a robot and press **Launch**. Your robot drops down a shaft into a dungeon it has never seen, explores, fights the monsters it meets, picks up loot, weapons, armor and devices, and finds the shaft to the next level down. The shafts only go **down**. Every level is deeper, richer and more dangerous than the last. Every fifth level has a **Station** where the robot can recharge, repair, and send its loot up to its **vault** at Base, where it's safe for good.

**Death stops the game.** When the robot is destroyed, or its battery runs flat between Stations, the expedition is over: whatever it was carrying is lost, and the vault and the depth it reached are its result.

The monsters are coded too. Every monster runs a program written with the same `run(my)` interface your robot uses, sees only what its own senses tell it, and can be read in the **Bestiary**. Learning how a Rust Hound hunts is how you write a robot that survives one.

Two numbers measure an expedition, and both go on the robot's card:
- **Depth:** the deepest level the robot reached.
- **Wealth:** the total worth it banked in its vault.

Both come from going deeper. Loot is worth more the deeper it's found, and there's no going back for what was left behind. The challenge is to **improve your robot's code** until it goes deeper than it did before: exploring enough to find what it needs, but not so much that the battery dies before the next Station; fighting what it can beat, and slipping past what it can't.

Two to four robots can go down **side by side**, each in its own copy of the same dungeon, on the same clock, ranked by score at the end. With **Share one dungeon** ticked, they go down one dungeon together instead.

## 2. Design goals

1. **Same robot, new world.** Anyone who has written an Advolition robot can write a Descent robot on day one. `run(my)`, `Move`, `Scan`, `Take`, `Drop`, `Equip`, `Attack`, `find_path`, `go_to`, `best_item`, `Memory`, bulk, the three elements, shields and armor all carry over unchanged. Descent adds to the API; it doesn't rename anything.
2. **Deeper is the goal, and the reward.** Depth is the score, and wealth comes from depth. Nothing pays the robot to stay where it is or to go back: explored levels are never restocked, and the shafts only go down.
3. **Every level is a budget.** The robot has one battery charge to get from one Station to the next. How much of each level to explore, which loot is worth its weight, and when to head for the shaft are the decisions that separate good code from great code.
4. **Monsters are programs, not dice.** Monster behaviour is deterministic code you can read. Monsters obey the same information rules as robots: they only know what they've sensed.
5. **Seeds you can share.** Every dungeon comes from a seed: random, or typed in by the player. The same code on the same seed always plays out the same way, so a player can replay a run, share a tough seed with a friend, or launch a friend's robot beside their own on it.
6. **Watchable.** A run should be fun to watch at 1× and quick to skip at Max. The depth gauge and the energy bar tell a spectator at a glance how much trouble the robot is in.
7. **Teachable.** Lessons build one idea at a time, as Advolition's do, and the same Python/JavaScript parity and cards apply.

## 3. The expedition

### 3.1 Structure of a run

A run is called an **expedition**.

```
          BASE  ── the vault (where banked loot is kept)
            │  Drop Shaft (down only)
            ▼
        Depth 1 ─▶ … ─▶ 5 ◆ ─▶ … ─▶ 10 ◆   Upper Workings      ◆ Station (+ Warden from 10)
        Depth 11 ─▶ … ─▶ 15 ◆               Flooded Vaults
        Depth 16 ─▶ … ─▶ 20 ◆               The Foundry
        Depth 21 ─▶ … ─▶ 25 ◆               Data Crypts
        Depth 26 ─▶ …  (every 5th ◆)        The Deep (endless)
```

- The robot starts on the **Landing** of Depth 1, with only a Scanner (the rest of its gear waits in the Depth 6 supply cache) and a full battery (20,000 energy).
- Each level has one **Drop Shaft** (`>`). Standing on it, `Descend()` takes the robot to the Landing (`<`) of the next level down. **There is no way back up**: the level above is sealed.
- Every 5th level (5, 10, 15, …) has a **Station** (`◆`).
- The expedition ends when:
  - the robot is **destroyed** (death stops the game),
  - the robot is **stranded**: its battery hits 0 (same outcome),
  - its program stops working for good (it fails 100 turns in a row), or
  - the **expedition clock** runs out (200,000 ticks). The clock exists so that every launch finishes; a robot that keeps going deeper never comes near it.
- When it ends, items in the vault are kept, and anything the robot was carrying is lost.

### 3.2 Stations

A Station is the only safe place in the dungeon. Standing on it:
- the battery **recharges** 10 energy per tick, whatever the robot is doing (`Wait` is the usual way to charge up);
- every equipped Armor **repairs** 1 point per 5 ticks;
- `Send(item)` puts an item in the **cargo lift**: it goes up to the vault and is **banked** for good.

Stations are what make depth possible. The battery holds enough for one stretch of five levels if the robot is careful, and not if it explores everything. A robot that reaches a Station with loot banks it, charges up, and sets off on the next stretch.

### 3.3 Shops

From Depth 9, one level in each stretch of five has a **Shop** `$`: Depth 9, then 12, 13 or 14, then 17, 18 or 19, and so on, picked by the seed and never on a Station level. It stands in the middle of a room of its own, at least 6 steps from the Landing, and, like the Station, the robot has to find it; once seen, its price list is in `my.stock`. Standing on it:
- `Sell(item)` turns a carried item into **credits**, at half its worth;
- `Buy(item)` buys from its price list with credits. A Shop always stocks 3 Repair Kits and 2 Battery Cells, and 4 other kinds of gear and devices (one or two of each, up to two depths deeper than it is). It charges 1.6 times an item's worth at that depth, and what it sells is never faulty or unknown.

Credits **don't count in the score**: only the vault does. So a Shop is not a way to bank; it's a way to turn loot that would never reach a Station (loot from the levels between Stations, spare gear, unknown devices) into what gets the robot deeper. Buying costs twice what selling pays, so there's no profit in trading for its own sake, and stock runs out. Credits carry over to the next Shop.

*As built:* shops came between Milestones 4 and 5. Lesson 7 (Trader) collects on Shop levels as it does on Station levels, sells what it won't keep, and buys Repair Kits and Battery Cells. Over 50 seeds it gets 0.6 of a level deeper than Lesson 6 (8.4 against 7.8) and scores a little more, though it banks less: it sells some loot it would otherwise have carried to a Station.

### 3.4 Energy

The battery is Descent's clock: it's what a robot must watch.

- The starting robot has **20,000 energy** (`maxEnergy`). *(8,000 until robots had to explore, which costs about 3.5 times as much per level as walking a known route.)*
- Every action uses energy equal to the ticks it takes (the robot's action time, which is its bulk, as in Advolition). So **heavy robots drain faster as well as moving slower**: a Golden Statue (bulk 5) costs energy on every step to the next Station.
- `Scan` costs an extra 5. `Attack` costs an extra amount per equipped weapon (its `energy` stat).
- `Wait(ticks)` costs 1 energy per 10 ticks (standby), and gains 25 per tick on a Station.
- At 0 energy, the robot is **stranded** and the expedition ends.

- **Depth pressure.** On Depth *d*, every action costs **1 + 0.05 × (d − 1)** times as much energy: twice as much on Depth 21, three times on Depth 41. (Until the balance pass it was 0.1: robots that must explore and fight ran flat around Depth 12–19 and never saw Depth 20.) Stations stay every 5 levels and the battery stays the same size, so every robot has a depth it can't get past, and better code pushes that depth further down. Without it, a robot that does nothing but walk to each shaft would go down forever (Milestone 1 measured one reaching Depth 354 before the clock ran out).

For scale (measured in Milestone 1), with the starting kit (bulk 11) a step costs 11 energy on Depth 1, so a full battery is about 700 steps. Crossing a level from Landing to Drop Shaft takes about 40 steps (10% of levels take 26 or fewer, 10% take 60 or more). Exploring a whole level costs several times that, mostly in scans. With depth pressure, a robot that never picks anything up runs flat around Depth 30; one that drops its useless-for-now Blaster and Armor reaches about 49.

### 3.5 Levels are never restocked

A level holds the items it was generated with, plus whatever its monsters carry. Nothing new appears, and there's no way back to a level once the robot has left it. Wealth comes from going deeper (§4.5).

## 4. The dungeon

### 4.1 Levels

Each level is **30×30** tiles, generated from the expedition seed and the depth with the Advolition generator (`generator.ts`, its rooms-and-corridors dungeon), extended with the tiles below.

**Exploring.** A robot arrives on each level **knowing nothing about it**. A `Scan` charts everything it can see within its Scanner's range (6 tiles): tiles, loot and monsters. With a Scanner equipped it also senses the 8 tiles around it after every step (what they are, not what's on them), so walking to the edge of its map always teaches it something; without one, it learns a tile only by bumping into it. `my.shaft`, `my.station` and `my.shop` are `None` until it has seen them. And **the player sees only what the robot knows**: the arena draws the tiles it has charted, the loot and monsters it has seen (monsters where it last saw them), the traps it has found and the noises it heard.

*History:* Milestones 1–5 gave each Landing a survey plate with the level's layout, because finding the shaft without one cost as much as exploring the whole level and varied up to 5× between levels, which made energy hard to budget. After the first playtest the survey plate went: exploring is the heart of a dungeon crawl, and the player should know only what the robot knows. To make up for it, the battery grew from 8,000 to 20,000 (Stations charge 25 a tick, Battery Cells hold 6,000, a Capacitor adds 7,500), the Scanner's range grew from 4 to 6, and `explore(my)` explores efficiently: it scans when there's unknown ground in range at least 3 steps from its last scan, else it walks to the nearest edge of its map. Measured with `tools/measure.js`, finding the shaft costs about 140 steps a level (scans included; 10% of levels take under 70, 10% over 215), which sets `rules.typicalSearch` for the energy estimates. (`rules.surveyShowsMap` brings the survey plate back.)

Rules that matter to code:
- The Landing and the Drop Shaft are at least 20 walking steps apart.
- On a Station level, the Station is about halfway between them, so banking means crossing half the level first.
- Room types (from Milestone 4): plain rooms, **vaults** (behind a Locked Door, more and better loot), **turret rooms** (treasure guarded by Sentry Turrets), **nests** (a Brood spawner and its swarm), **shrines** (one device on a pedestal, often trapped).

  *As built (Milestone 4):* vaults from Depth 3 (on half the levels): a room with a single door, which is locked, holding 2 + depth ÷ 5 items (each the better of two draws), with its Keycard lying somewhere the robot can reach. Shrines from Depth 2 (35% of levels): a device on the room's centre tile, with two traps beside it. Turret rooms from Depth 8 (30% of levels): two treasures and a Sentry Turret. They came in at Depth 3 at first, and the extra turrets cost the samples more than a level on average. Nests wait for the Brood Mother (Milestone 5). The survey plate shows Locked Doors, but not what a room is for.

### 4.2 Tiles

Advolition's tiles all stay: Floor `.`, Wall `#`, Door `+` (walk through, can't see or shoot through). New ones:

| Tile | Key | Enter? | See/shoot through? | Notes |
|---|---|---|---|---|
| Landing | `<` | Yes | Yes | Where the robot arrives. Sealed: no way up |
| Drop Shaft | `>` | Yes | Yes | `Descend()` here |
| Station | `◆` | Yes | Yes | Every 5th level: recharge, repair, `Send` (§3.2) |
| Shop | `$` | Yes | Yes | One level in each stretch of five: `Sell`, `Buy` (§3.3) |
| Locked Door | `%` | With a Keycard | No | `Use('Keycard', door)` from an adjacent tile opens it for good |
| Rubble | `:` | No | No | Cleared by a Drill (`Attack` it: 3 hits), opens shortcuts |
| Water | `~` | Yes | Yes | Moves through water take 2× time. A robot standing in water takes 2× EM damage |
| Vent | `^` | Yes | Yes | Every 50 ticks, deals 6 thermal damage to whatever stands on it |
| Charging Pad | `=` | Yes | Yes | Recharges 2 energy per tick; holds 1,500 before it's drained |
| Trap (hidden) | (shows as Floor) | Yes | Yes | See §5.4. Shows as `!` once detected |

*As built (Milestone 5):* Water `~`, Vent `^` and Charging Pad `=` are built; the Locked Door's key is `%`. Each tile in `myData.tiles` has a `stepCost` (Water: 2), and `findPath` counts it, plus `rules.ventStepCost` (6) extra for a step onto a Vent, so routes go around Vents and through Water only when it saves time. A Vent fires every 50 ticks for 6 thermal on whatever stands on it (monsters too: a Slag Golem shrugs it off). A Charging Pad gives 2 energy a tick to a robot on it, like a small Station, until its 1,500 is used up; `myData.pads` lists the ones the robot has seen and their charge. Rubble and the Drill are not built yet.

### 4.3 Depth bands

| Band | Depths | Theme | Hazards | Monster element | What to bring |
|---|---|---|---|---|---|
| Upper Workings | 1–5 | Old mine | Rubble | Kinetic | Anything; learn to fight |
| Flooded Vaults | 6–10 | Drowned bank | Water | EM | EM Shield; avoid fighting in water |
| The Foundry | 11–15 | Live machinery | Vents, Pads | Thermal | Thermal Shield, energy |
| Data Crypts | 16–20 | Server tombs | Locked Doors, traps | Mixed, cloaked | Sensor, Keycards |
| The Deep | 21+ | Endless | All | All, scaling | Everything |

*As built (Milestone 5):* `myData.band` (1–5) and `myData.bandName` say which band a level is in. Flooded Vaults: three rooms a level are mostly Water (pools). The Foundry: 3 Vents plus one per 4 levels of depth, and 2 Charging Pads. Data Crypts: a vault on 90% of levels (50% above), and 2 more traps. The Deep: pools, Vents and Pads together, and every monster kind, whatever its `@depth` range says. A monster's `@depth` range now ends where it says (Rust Mites stop at Depth 6, Rust Hounds at 12, Leech Drones at 14, Slag Golems at 18), except in The Deep.

*As built (challenge ladder):* the bands still set each level's treasure and how much terrain it has, but every hazard and monster now arrives with its challenge (§4.4) and stays from then on: no monster `@depth` range has an end any more. When monsters moved down to Depth 7, the bands moved with them: the **Upper Workings** are Depth 1–10, the **Flooded Vaults** 11–15, **The Foundry** 16–20, the **Data Crypts** 21–25 and **The Deep** 26+ (`bandOf` in `level.ts`). Water starts at Depth 11, Vents and Pads at 17 (two Vents a level outside the Foundry and The Deep).

### 4.4 The challenge ladder and tutorials

Every other level brings one new complexity and the coding idea that handles it; the level after it is a chance to practise. Each challenge stays in the dungeon from then on. Reaching a challenge's depth unlocks a **tutorial** (called a scroll in earlier drafts): a short, player-readable page on what is new and the techniques that master it, with code in the robot's own language. Tutorials replace a manual read all at once.

| Depth | Challenge | What arrives | Techniques in the tutorial |
|---|---|---|---|
| 1 | Exploring | Unknown levels, the Shaft | `run(myData)` and actions, `explore`, `headDown`, `goTo` |
| 3 | Loot | Items worth scanning for and taking | `scanWhenUseful`, `bestItem`, `pickUpHere` |
| 5 | Stations | The first Station (unguarded), Battery Cells, Repair Kits | `bank`, `recharge`, `energyToStation`/`canAfford`, `useWhenNeeded` |
| 6 | Supplies (not a challenge) | The gear cache in the Landing room: Blaster, Armor, Kinetic Shield | `Take`, `Equip`, `fetchGear`, `gearUp` |
| 7 | Monsters | Rust Mites, Sentry Turrets | `knownMonsters`, `threat`, `defend`/`Attack` |
| 9 | Shops and Scavengers | The first Shop, Scavengers, the Long-range Scanner | `visitShop`, `Sell`/`Buy`, credits |
| 10 | *Briefing:* The Foreman | The first Warden | `myData.wardens`, `m.warden`, slipping past |
| 11 | Water | Pools, Leech Drones, Insulated Hull, EMP | `stepCost`, `m.drain`, the Hull and EMP |
| 13 | Sound | Rust Hounds, Muffler, Decoy, Mine, Sonar | `heard`, silent `Wait`, `Use` |
| 15 | Traps | Hidden traps, shrines, Sensor | `trapMap`/`isTrap`, the Sensor |
| 15 | *Briefing:* The Teller | | counting the cost of a fight; timing a dash |
| 17 | Heat | Vents, Charging Pads, Slag Golems, the Deep Scanner | `myData.pads`, `m.immune` |
| 19 | Secrets | Vaults and Keycards, Unknown Devices, Analyzer, Mimics | `openVault`, Unknown Devices |
| 20 | *Briefing:* Crucible | | reading a pattern |
| 21 | Shadows | Wisps, Archive Spiders | `lastHit`, `m.cloaked` |
| 23 | Swarms | Brood Mothers and nests, turret rooms | priorities, `shouldMoveOn` |
| 25 | *Briefing:* The Archivist | | patience: `Wait` |
| 30 | *Briefing:* Echoes | Two Wardens on every Station level | `myData.wardens` |

*As built:* `Code/src/scrolls.ts` holds the tutorials; the gates live in `rules.ts` (`monstersFrom`, `cacheDepth`, `shopFrom`, `firstWardenDepth`, `waterFrom`, `trapsFrom`, `shrineFrom`, `ventsFrom`, `vaultFrom`, `unknownFrom`, `turretRoomFrom`, `nestFrom`), the monsters' `@depth` lines and the items' `from` depths, and a test checks that every monster arrives on a challenge depth. `myData.scrolls` lists the ids of the tutorials unlocked so far and `myData.challenge` names the challenge that starts on this depth. A tutorial unlocks when one of the player's robots reaches its depth: the arena's feed notes it ("Unlocked a tutorial: …") and the arena carries on. The **Tutorials** page keeps every tutorial unlocked so far (in the browser), with the rest locked, in Python or JavaScript. (Scrolls used to pop up and pause the race the first time; tutorials don't.)

*History:* the first ladder put the gear cache on Depth 2, monsters on Depth 3, Stations and the Foreman on Depth 5, Shops on 7 and Water on 9, so the lessons without monsters had to play in calm dungeons (§11). Moving monsters to Depth 7, after a Loot challenge, the first Station (now unguarded) and the gear cache, gave the early lessons a quiet stretch of their own in the normal dungeon, and calm dungeons were removed.

### 4.5 Loot by depth

- Each level starts with **6 + depth/2** items (rounded down), plus what monsters carry.
- Item worth scales with depth: **worth × (1 + 0.5 × depth)**. A Ruby (25) is worth 38 on Depth 1, 150 on Depth 10, 275 on Depth 20. (0.3 until the balance pass.)
- Deeper levels are more often treasure (20% at Depth 1, rising 3% a level to 80%) and more often the valuable kinds.
- Each band adds new items to the pool (§6), so the best gear is only found deep.

So a robot that reaches Depth 15 finds far more than one that scours Depths 1–5. Wealth follows depth.

## 5. Monsters

### 5.1 Monsters are programs

Every monster type is a program with a `run(my)` function, exactly like a robot. It lives in `Monsters/` as a `.js` file (fast, no Python start-up) with a header of fields:

```javascript
// @name Rust Hound
// @depth 4-12
// @bulk 5
// @armor 16
// @attack kinetic 2, range 1
// @senses sight 6, hearing 10
// @weight 2
// @loot item
// @description Hunts by sound: it hears twice as far as other monsters, and
//   walks to the last noise it heard. Gives up the chase after 200 ticks
//   without a new noise or a sight of the robot.
```

The engine runs monster programs for every monster on the robot's current level (levels above are sealed, and levels below don't exist yet). Monster programs:
- get a `my` built from **their own senses**: their scanned map, the robot if they've seen it, and noises they've heard (§5.3). They are never told where the robot is unless they sensed it;
- return the same actions as robots (`Move`, `Attack`, `Take`, `Drop`, `Scan`, `Say`), plus `Ability(name, target)` for the monster's special move, and `Wait(ticks)`;
- use the same action-time rules: a monster's bulk is its action time, so a monster with bulk 3 gets a turn every 4 ticks;
- are deterministic: their `random` is seeded from the expedition, like a robot's.

*As built (Milestone 3):* monster programs are trusted code from this repository, so they run in the page rather than in a worker: each monster gets its own copy of its program (its own variables) and its own seeded `Math.random`. Monsters and the robot share one clock: before each robot turn, every monster whose turn comes first plays. A library of monster helpers (`goTo`, `wander`, `fleeFrom`, `canShoot`, `friends`, `loudestNoise`, …) keeps the programs short enough to read in the Bestiary. Header fields also include `@pack` (how many appear together), `@weight` (how often the kind is picked) and `@moves never` (shown to robots as `stationary`). Each level has 1 + depth ÷ 3 groups of monsters (at most 8), none within 8 steps of the Landing.

The **Bestiary** (a page of its own, in the header menu) lists every monster the robot has met on any of your expeditions, with its stats, the depths it appears at, and **its full source code**. Reading the Rust Hound's code and noticing that it gives up after losing the trail for 200 ticks is exactly the kind of insight Descent rewards.

### 5.2 The roster

Monster behaviours deliberately echo the Advolition samples, so players recognise the patterns they've already fought.

| Monster | Depths | Bulk | Armor | Attack | Behaviour (its program) | Echoes |
|---|---|---|---|---|---|---|
| **Rust Mite** | 1–6 | 4 | 8 | Kinetic 2, range 1 | Wanders in packs of 3–5. Chases the robot when it sees it within 4 tiles; flees when it's the last one left | — |
| **Sentry Turret** | 1+ | 6 | 40 | Thermal 4, range 8 | Never moves. Scans every turn, shoots what it sees; after a miss, scans again; when hit from out of sight, fires back along the shot's direction | Sentinel |
| **Scavenger** | 2+ | 3 | 15 | none | Picks up items, carries them to its den, and runs from the robot. If it reaches a robot from behind it **snatches** a random unequipped item (`Ability('snatch')`). Killing it drops everything it holds | Pirate |
| **Rust Hound** | 4–12 | 3 | 30 | Kinetic 5, range 1 | Hunts by sound: walks to the last noise it heard. Gives up after 200 ticks without a new noise | Bounty Hunter |
| **Leech Drone** | 6–14 | 3 | 20 | EM 3, range 5 | Hovers at range. Each hit **drains 50 energy** from the robot. Retreats over water | Ion Gun |
| **Mimic** | 7+ | 5 | 50 | Kinetic 8, range 1 | Sits still and appears in `itemMap` as a treasure. Only reveals itself when the robot steps next to it, or scans it with an Analyzer equipped | — |
| **Brood Mother** | 8+ | 8 | 80 | none | Stays in its nest room and spawns a Rust Mite every 300 ticks while the robot is on the level (max 6 alive) | — |
| **Slag Golem** | 11–18 | 9 | 120 | Thermal 9, range 1 | Slow, very tough, immune to Thermal. Guards rooms. Walks over Vents unharmed | Bulwark |
| **Wisp** | 16+ | 2 | 10 | EM 4, range 6 | Cloaked: invisible to scans beyond 2 tiles unless the robot has a Sensor. Hit and run | Sprinter |
| **Archive Spider** | 16+ | 4 | 40 | Kinetic 4 + EM 4 | Lays traps (`Ability('trap')`) on corridors it patrols | — |

Monster stats scale with depth beyond their first band: **+5% armor and attack per level below their lowest depth**, so a Rust Hound on Depth 12 is noticeably worse than one on Depth 4.

*As built (Milestone 3)*, the first four monsters had to be weaker than the table above, or no robot got past Depth 4 (the starting kit is Armor 30 and a Blaster doing Thermal 4 every 11 ticks, and Armor only repairs at Stations):

| Monster | Depths | Bulk | Armor | Attack | Senses | Notes |
|---|---|---|---|---|---|---|
| Rust Mite | 1+ | 5 | 3 | Kinetic 1, range 1 | sight 4, hearing 5 | Packs of 2–4; chases for 60 ticks what it saw; the last of a pack flees. Drops Scrap (worth 8) |
| Sentry Turret | 1+ | 6 | 24 | Thermal 2, range 7 | sight 7 | Never moves. Aims for one turn, then fires where it saw the robot, so a robot that keeps moving is hard to hit. Fires back where a shot came from |
| Scavenger | 2+ | 3 | 15 | none | sight 6 | Snatches an item from a robot carrying loot, runs, and hoards at its den |
| Rust Hound | 4+ | 5 | 16 | Kinetic 2, range 1 | sight 6, hearing 10 | Follows noises and sightings for 200 ticks. Faster than any robot, so it can't simply be outrun |

*As built (Milestone 5)*, the band monsters, again weaker than the table above and slower firing, so no single kind ends most runs (EM hits slow the robot, so an EM monster that fires faster than every 6 ticks could hold a robot in place):

| Monster | Depths | Bulk | Armor | Attack | Notes |
|---|---|---|---|---|---|
| Leech Drone | 6–14 | 6 | 12 | EM 1, range 5 | `@drain 150`: each hit drains 150 energy. Keeps 3–5 tiles away |
| Mimic | 7+ | 5 | 30 | Kinetic 4, range 1 | `@disguise treasure`: on the robot's map it's a treasure, until the robot comes next to it, bumps into it, or scans it with an Analyzer. Never moves |
| Brood Mother | 8+ | 8 | 40 | none | `@where nest`: only in nests (30% of levels from Depth 8). Spawns a Rust Mite every 300 ticks, up to 6 alive |
| Slag Golem | 11–18 | 9 | 60 | Thermal 4, range 1 | `@immune thermal`: Blasters and Arc Welders do nothing. Guards its home; chases within 6 tiles of it |
| Wisp | 16+ | 5 | 8 | EM 2, range 6 | `@cloaked`: a scan shows it only within 2 tiles, unless the robot has a Sensor. Fires, then runs for 3 turns |
| Archive Spider | 16+ | 4 | 25 | Kinetic 3 + EM 3, range 1 | Lays up to 4 hidden traps (Snares, Shock Plates) as it patrols: `Ability('trap')` |

Monster header fields added: `@drain`, `@immune`, `@cloaked`, `@disguise`, `@where` (nest or lair: never placed at random) and `@warden`. A robot's `myData.monsters` entries carry `immune`, `drain`, `cloaked` and `warden`, and `hitDamage`, `duel` and `threat` count immunity.

### 5.3 Senses and noise

Monsters and robots perceive each other in two ways:
- **Sight**, as in Advolition: a scan (or a monster's own scan) sees everything in range and in line of sight.
- **Noise** (new). Every action makes noise, heard through walls by anything within the noise's radius:

| Action | Noise radius |
|---|---|
| Move | 2 + bulk ÷ 4 (a heavy robot is loud) |
| Scan | 4 (an active ping) |
| Attack | 8 |
| Dig (Drill on Rubble) | 10 |
| Descend | 6 |
| Wait | 0 |

A noise is reported as `{'pos', 'time', 'loudness'}`, with `pos` rounded to a 3×3 block, so a listener knows roughly, not exactly, where it came from. Robots hear monsters' noises too (`my['noises']`), which lets careful code avoid fights it can't win. Monsters that hunt by sound (Rust Hound) make **stealth** a real strategy: a light robot that doesn't fire or scan more than it must can slip past.

### 5.4 Traps

Hidden traps look like Floor on the robot's map until detected. A robot with a **Sensor** equipped detects traps within its scan range on every scan; otherwise a trap shows only once it has gone off.

| Trap | Effect |
|---|---|
| Shock Plate | 10 EM damage (20 in water) |
| Alarm | Makes a noise of radius 20 |
| Pit | The robot falls to the level below, takes 10 kinetic damage, and lands at a random floor tile there. A shortcut down, never up |
| Snare | The robot can't move for 100 ticks |

### 5.5 Wardens

Every Station level (every 5th) has a **Warden** guarding its Drop Shaft: a unique boss with its own program, armour two to three times a band monster's, and a behaviour that tests one skill. The Station itself is outside the Warden's lair, so a robot can always bank and recharge first; to go deeper it must destroy the Warden or slip past it.

| Depth | Warden | The test |
|---|---|---|
| 5 | **The Foreman** | Calls Rust Mites from the walls when hit. Tests target choice: kill the Foreman or the swarm? |
| 10 | **The Teller** | Fights in a flooded vault, drains energy. Tests energy management and fighting off water tiles |
| 15 | **Crucible** | Floods the room with Vent heat in a pattern. Tests reading a pattern and timing moves |
| 20 | **The Archivist** | Cloaked, teleports between three pedestals. Tests memory and the Sensor |
| 25, 30, … | **Echoes** | Stronger copies of earlier Wardens, two at a time |

A Warden always drops a **Warden Core** (treasure, worth 150 × the depth band) and one rare device.

*As built (Milestone 5):* each Warden is a monster program (`Monsters/the-foreman.js`, …) with `@warden` and `@where lair`. Its lair is every tile within 4 steps of the Drop Shaft; the Station is always outside it. Monster programs get `my.shaft`, `my.lair` and `my.pedestals`, and new abilities: `call` and `spawn` (Rust Mites), `flare` (heat on a 3 × 3 patch of the lair), `teleport` (to a pedestal) and `trap`.

| Warden | Depth | Bulk | Armor | Attack | What it does |
|---|---|---|---|---|---|
| The Foreman | 10 | 7 | 30 | Kinetic 2 | Hit, it calls two Rust Mites (every 80 ticks at most, 4 alive). Fights within 5 steps of the shaft |
| The Teller | 15 | 7 | 50 | EM 2, range 4, drains 200 | Its lair is flooded (70% Water), so its hits do double unless the robot has an Insulated Hull. Fires in volleys of 3, then counts for 4 turns (about 32 ticks) without shooting. Never leaves its vault |
| Crucible | 20 | 6 | 90 | Thermal 5 | Immune to Thermal. Flares heat (5 thermal) over a 3 × 3 patch two tiles north, east, south and west of the shaft, in that order, one a turn |
| The Archivist | 25 | 6 | 60 | EM 3, range 6 | Cloaked. Teleports between three pedestals every 4 turns, and when hit |
| Echoes | 30, 35, … | | | | Two of the four, picked by the seed, 5% stronger per level below their first depth |

Since the challenge ladder moved monsters to Depth 7, the first Station (Depth 5) is unguarded and each Warden guards the Station level after the one it was first built for: the Foreman Depth 10, the Teller 15, Crucible 20, the Archivist 25, and two Echoes on every Station level from 30 (`firstWardenDepth`). The first version of the Foreman (bulk 6, armor 45, Kinetic 3, calls every 60 ticks) ended a third of the lesson robots' runs on Depth 5, so it was made slower and weaker. Robots learn who guards a level from `myData.wardens`, and each Warden's `myData.monsters` entry has `warden: true`. Beaten Wardens are listed in the recap.

### 5.6 Dungeon Master mode (later)

Because monsters are just programs with a header, players can write their own and save them as **monster cards**, using the same card format as robot cards. A teacher (or a student) can build a **custom dungeon**: a seed plus a list of monster cards per band. Classes can then run "robot coders vs. monster coders" tournaments.

## 6. Items

All of Advolition's items keep their stats and behaviour. Descent adds **range** to weapons (monsters and robots fight at close quarters underground), an **energy** cost per shot, and a new category, **devices**.

### 6.1 Weapons

| Item | Worth | Bulk | Attack | Range | Energy/shot | First found | Notes |
|---|---|---|---|---|---|---|---|
| Blaster | 20 | 2 | Thermal 4 | 8 | 2 | Start | |
| Railgun | 25 | 4 | Kinetic 6 | 12 | 4 | 1 | Passes through the first monster it hits (hits two in a line) |
| Ion Gun | 15 | 1 | EM 3 | 6 | 1 | 1 | Slows, as in Advolition |
| Drill | 12 | 3 | Kinetic 5 | 1 | 1 | 1 | Clears Rubble; ×2 damage vs. Turrets and Golems |
| Arc Welder | 30 | 2 | Thermal 7 | 2 | 3 | 6 | |
| Pulse Cannon | 45 | 5 | Kinetic 6 + EM 4 | 8 | 6 | 11 | |
| Plasma Lance | 60 | 3 | Thermal 10 | 10 | 5 | 16 | |

### 6.2 Defence

| Item | Worth | Bulk | Effect | First found |
|---|---|---|---|---|
| Armor | 6 | 2 | 60 armor | Start |
| Thermal / Kinetic / EM Shield | 8 | 1 | As in Advolition | 1 |
| Heavy Plating | 15 | 4 | 140 armor | 6 |
| Reactive Armor | 30 | 2 | 80 armor; the first hit each 100 ticks is halved | 11 |
| Insulated Hull | 20 | 1 | Immune to Water's EM penalty and to Shock Plates | 6 |

### 6.3 Devices

Devices are the new category. **Passive** devices work while equipped (they take an equip slot, like any item). **Active** devices are used with the new action `Use(item, target=None)`, which takes the robot's action time; consumables are used up.

| Device | Kind | Worth | Bulk | Effect | First found |
|---|---|---|---|---|---|
| Scanner | Passive | 10 | 3 | Scan range 6; senses the 8 tiles around the robot | Start |
| Long-range Scanner | Passive | 40 | 3 | Scan range 9 | 7 |
| Deep Scanner | Passive | 90 | 3 | Scan range 12 | 13 |
| Sensor | Passive | 18 | 1 | Scans also detect traps and cloaked monsters | 3 |
| Capacitor | Passive | 25 | 2 | Max energy +3,000 | 2 |
| Cargo Rack | Passive | 15 | 2 | Max items carried +4 | 2 |
| Servo Pack | Passive | 35 | 1 | Action time −2 (minimum 3) | 8 |
| Muffler | Passive | 20 | 1 | Halves the noise of moves and attacks | 6 |
| Analyzer | Passive | 25 | 1 | Scans reveal Mimics, and identify Unknown Devices in range (§6.4) | 7 |
| Battery Cell | Consumable | 10 | 1 | Restores 2,500 energy | 1 |
| Repair Kit | Consumable | 12 | 1 | Restores 60 armor to the most worn Armor | 1 |
| Keycard | Consumable | 5 | 0 | Opens one Locked Door | 3 |
| Mine | Consumable | 8 | 1 | `Use('Mine')` drops it here; the next monster to step on it takes 20 kinetic damage | 4 |
| Decoy | Consumable | 10 | 1 | `Use('Decoy', pos)`: makes a noise of radius 15 at `pos` (within 8 tiles) | 5 |
| Sonar | Consumable | 15 | 1 | Shows every monster on the level, where it is now (*as built*: Sonar finds monsters, not the layout) | 4 |
| EMP Charge | Consumable | 20 | 1 | 12 EM damage to every monster within 3 tiles, and stops each one's current action | 9 |
| Cargo Beacon | Consumable | 60 | 1 | Sends every unequipped item to the vault from anywhere, after 60 ticks of charging during which the robot can't act. Banking without a Station | 3 (rare) |
| Grapple | Active | 25 | 2 | `Use('Grapple', pos)`: jumps to a tile up to 5 away in line of sight, over Water and traps. 30 energy | 10 |

### 6.4 Unknown devices

From Depth 4 down, some devices are found **unidentified**: their name is `Unknown Device`, and their `stats` are hidden (all zeros). A robot learns what one is by:
- equipping or using it (risky: see below), or
- scanning it with an **Analyzer** equipped, or
- standing on a Station, which identifies everything the robot carries.

*As built (Milestone 4):* an Unknown Device shows its worth and bulk (what the cargo lift would credit, and what it weighs), but nothing else. 40% of the devices found from Depth 4 are unknown. A faulty consumable fizzles when used. Heavy Plating (from Depth 6) and Reactive Armor (from Depth 11) are built; the Insulated Hull waits for Water (Milestone 5).

Most unknown devices are ordinary devices from the table above. About 1 in 6 is **faulty**: it drains 1 energy per 10 ticks while equipped, and its effect is reversed (a faulty Capacitor *lowers* max energy). Faulty devices can always be unequipped and are still worth their worth when banked. This gives code a classic roguelike decision (try it now, or carry it home?) without making a single bad roll end a run.

### 6.5 Treasure

Advolition's nine treasures carry over, scaled by depth (§4.5). Each band adds two:

| Treasure | Worth | Bulk | Band |
|---|---|---|---|
| Ancient Coin … Dragon Egg | As Advolition | As Advolition | All |
| Scrap | 3 | 0 | All (dropped by mechanical monsters) |
| Sunken Bullion | 80 | 4 | Flooded Vaults |
| Drowned Ledger | 50 | 1 | Flooded Vaults |
| Molten Heart | 110 | 5 | Foundry |
| Forge Seal | 75 | 1 | Foundry |
| Memory Crystal | 120 | 1 | Data Crypts |
| Sealed Archive | 160 | 6 | Data Crypts |
| Warden Core | 150 × band | 3 | Wardens only |

*As built (Milestone 5):* the Arc Welder (from Depth 6), Pulse Cannon (11) and Plasma Lance (16) are built as in §6.1; so is the Insulated Hull (from Depth 6: no extra EM damage in Water, and Shock Plates do nothing). Each band's two treasures are found only in that band (and in The Deep). The Warden Core is worth exactly 150 × the band, not scaled by depth. The Drill is not built yet.

Heavy, valuable treasure bites twice in Descent: it slows the robot (as in Advolition) *and* drains the battery faster on every step to the next Station. `time_for_trip`'s `extra_bulk` idea carries straight over to energy (`can_afford`, §8.4).

## 7. Fighting

Combat uses Advolition's rules unchanged (§ "Fighting" in its README): per-element attack and shield, shields block at most half of each element, armor absorbs damage of every element, EM slows. Changes:

- **Range and energy.** Each weapon has a range (Blaster 8, Railgun 12, Ion Gun 6; distances are straight-line) and an energy cost per shot (2, 4, 1). `Attack(target)` fires every equipped weapon that reaches the target, and only those cost energy; beyond every weapon's range it fails with `out of range`. A shot needs a clear line. A Railgun shot goes on through its target to the next monster in line.
- **Being shot reveals the shooter.** A robot always learns where a shot came from (`my.lastHit`), and the shooter appears in `my.monsters`. Monsters learn the same.
- **Robots start with only a Scanner** (equipped). *As built (gear):* the Blaster, Armor and Kinetic Shield lie in a supply cache in the Landing room of Depth 6, a level before monsters arrive (it was on Depth 2 until the ladder moved). A robot must find (Scan), take and equip them (`fetch_gear`, `gear_up`); one that skips the cache meets monsters unarmed, and its end-of-run tip says so. The Depth 6 Supplies tutorial teaches this, and so does Lesson 2; Lessons 3 and 4 fetch the gear too.
- *As built (playtest fixes, after the gear change):* robots that dropped their Scanner went 0.5–1.4 levels deeper, because a robot without one still felt the 8 tiles around it after every step, and the helpers path through unknown tiles: it groped its way down without paying for scans or the Scanner's 3 bulk. Sensing the tiles around the robot is now the Scanner's job: without one equipped, the robot learns a tile only by bumping into it. The Scanner can still be unequipped, dropped or sold, and two better ones (Long-range Scanner, range 9, from Depth 9; Deep Scanner, range 12, from Depth 17) are found as loot and in Shops; `gear_up` equips the best one carried. `goTo` only ever returns one `Move` (one step; the program decides again every turn). Robots used to walk into a Rust Mite thousands of times until the battery ran flat: now 100 bumps into monsters in a row stop the program, like 100 failed actions, and the tip names the monster and suggests `defend` or `Attack`. `canHit` counts unseen tiles as possible walls. Station repair carries leftover ticks over, so short actions repair too. A shared dungeon has a supply cache for every robot. `gear_up` unequips a lower-priority item to make room. Python players see Python names in tutorials and end-of-run tips.
- **Destroyed means destroyed.** When the robot's armor runs out and damage gets through, the expedition ends. There is no respawn.
- **Monster drops.** A destroyed monster drops what it carried plus its `@loot`.
- **Repair** happens on Stations and with Repair Kits, and nowhere else.

The existing `duel` helper works against monsters as it does against robots (a monster's data has the same `stats` fields), which gives a robot a ready "can I win this?" check.

## 8. Programming your robot

### 8.1 What stays the same

A Descent robot is a Python (or JavaScript) file with a `run(my)` function that returns an action, like an Advolition robot: `from descent import *` instead of `from advolition import *`. Advolition's helpers work on the robot's current level: `find_path`, `go_to`, `best_item`, `find_items`, `nearest_tile`, `is_frontier`, `explore_target`, `can_hit`, `hit_damage`, `duel`, `Memory`, `show`, `item_named`, `loot_items`, `carried_worth`, `gear_up`, `pick_up_here`. Helpers about nests, raids and locks (`home`, `bank`, `relock`, `expiring_items`, …) are gone; Stations replace nests.

### 8.2 New actions

| Action | What it does |
|---|---|
| `Descend()` | On a Drop Shaft: go to the Landing of the next level down. Takes 3 × the robot's action time |
| `Send(item, index=None)` | On a Station: sends the item up the cargo lift to the vault, where it's banked |
| `Use(item, target=None)` | Use an active device (§6.3) |
| `Sell(item, index=None)` | On a Shop: sell a carried item for credits, half its worth (§3.3) |
| `Buy(item)` | On a Shop: buy an item from its price list with credits |
| `Wait(ticks)` | Do nothing for 1–500 ticks, quietly, at 1 energy per 10 ticks (on a Station, it recharges instead). Woken early if hit or if it hears a noise within 4 tiles |

`Move`, `Scan`, `Take`, `Drop`, `Equip`, `Unequip`, `Attack` and `Say` are unchanged, except that `Attack` on Rubble with a Drill digs it.

### 8.3 What's new in `my`

| Field | Type | Description |
|---|---|---|
| `depth` | number | The current level |
| `deepest` | number | The deepest level reached (the same as `depth`, since there's no way up) |
| `energy`, `maxEnergy` | number | Battery level and capacity |
| `drain` | number | Depth pressure on this level: how many times as much energy each action costs |
| `gameTime` | number | Ticks left on the expedition clock (counts down, as in Advolition) |
| `tileMap`, `itemMap`, `scanTime` | as Advolition | For the current level. `tileMap` is -1 where the robot knows nothing; `itemMap` is empty and `scanTime` is -1 until a tile is scanned |
| `landing`, `shaft`, `station`, `shop` | Vector or None | On the current level: `None` until the robot has seen it (and on levels without one) |
| `lastScanPos` | Vector or None | Where the robot last scanned on this level |
| `nextStation` | number | The depth of the next Station at or below this level |
| `vault` | Item[] | Items banked so far |
| `monsterMap[x][y]` | number | ID of the monster last seen at x, y, or -1 |
| `monsters[n]` | MonsterData | The monsters the robot has seen on this level: `id`, `name`, `pos`, `stats`, `isAlive`, `stationary`, `lastSeen` (where and when it last saw them) |
| `noises` | Noise[] | Noises heard in the last 500 ticks, newest first: `pos` (rounded), `time`, `loudness` |
| `lastHit` | object or None | The last time the robot was hit: `time`, `attackerID`, `kind`, `from`, `direction`, `damage` |
| `lastScanTime` | number | When the robot last scanned on this level (game time), or -1 |
| `rules` | object | The game's settings: `maxEnergy`, `scanEnergy`, `stationEvery`, `stationCharge`, `waitEnergy`, `typicalCrossing`, `depthWorthBonus`, … |

`robots` holds only the robot itself, so `me(my)` reads the same as in Advolition.

### 8.4 New helpers

| Helper | Returns |
|---|---|
| `drain_at(my, depth)` | Depth pressure on that level |
| `step_energy(my, extra_bulk=0)` | Energy for one step here, at the current bulk plus `extra_bulk` |
| `energy_to(my, target, extra_bulk=0)` | About how much energy walking to `target` takes, by the known route, at the current bulk plus `extra_bulk` |
| `energy_to_station(my, extra_bulk=0, start=None)` | About how much energy it takes to reach the next Station from here (or from `start`): to this level's shaft, down, a typical crossing of each level in between, and half a crossing on the Station level, each at its own depth's drain. On a Station level, until the robot has been to its Station, it's the walk there |
| `can_afford(my, target, extra_bulk=0, margin=1.3, spare=200)` | `True` if there's energy to go to `target` (picking up `extra_bulk` there) and still reach the next Station. The Descent counterpart of `has_time` |
| `should_move_on(my, margin=1.3, spare=200)` | `True` when it's time to stop exploring this level and head down (or to the Station) |
| `way_down(my)` | This level's Drop Shaft if known, else `None` |
| `known_monsters(my, max_age=INFINITY)` | Monsters on this level seen within `max_age` ticks, nearest first, with `age` and `distance` |
| `threat(my, monster)` | The `duel` result plus `reach` (ticks until it could hit us) and `harmless` |
| `defend(my, max_age=30)` | Shoots the nearest monster it can hit, or `None` |
| `flee(my, monster)` | A step away from the monster, or `None` |
| `look_around(my, every=80)` | Scans if it hasn't for `every` ticks, or was just hit |
| `danger_map(my)` | The tiles known monsters can hit. `find_path` and `go_to` walk around them (each such step counts as 8) and around monsters |
| `heard(my, within_ticks=200)` | Recent noises, nearest first |
| `bestiary(name)` | A monster type's header fields (not built yet: `my.monsters` gives each monster's stats) |
| `is_trap(my, x, y)` | `True` for a detected trap (Milestone 4) |

`find_items` and `best_item` gain `affordable=True`, which leaves out items the robot can't fetch and still reach the next Station.

### 8.5 One-line steps

| Step | What it does |
|---|---|
| `gear_up(my)` | Equips the Scanner, Armor, Blaster, Railgun and Kinetic Shield, if carried and not equipped |
| `fetch_gear(my)` | Goes to and takes the Depth 6 cache gear it has seen and doesn't carry yet |
| `scan_when_useful(my, min_unseen=4)` | Scans if the robot hasn't scanned from here and enough unseen ground is in range |
| `bank(my)` | On a Station with loot: `Send`s it, one item a turn |
| `recharge(my, up_to=None)` | On a Station below `up_to` energy (default: full): `Wait`s to charge |
| `pick_up_here(my, min_worth=1)` | Takes the most valuable item here worth at least `min_worth`, if there's room |
| `head_down(my)` | Goes to the Station if this level has one and there's loot to bank or charging to do, else to the shaft and `Descend()`s; explores to find them if they aren't known yet. Always returns an action |
| `use_when_needed(my)` | Uses a Repair Kit when armor is low and a Battery Cell when energy is short (Milestone 4) |

### 8.6 Example: a first robot

```python
# @name Delver
# @description Explores each level while it can afford to, takes the best
#   loot it can carry to the next Station, and banks it there.
# @designer Descent samples
# @version 0.1
#
from descent import *

def run(my):
    action = (gear_up(my) or bank(my) or recharge(my)
              or pick_up_here(my, min_worth=5))
    if action:
        return action

    if not should_move_on(my):
        # The best thing to fetch that still leaves enough to reach the Station.
        best = best_item(my, min_worth=5, affordable=True)
        if best is not None:
            return go_to(my, best['pos'], best['item']['name'])
        edge = explore_target(my)
        if edge is not None and can_afford(my, edge):
            return go_to(my, edge, 'explore')
    return head_down(my)
```

### 8.7 Example: a monster

Monsters are written against a small `monster` library with the same shape. This is the whole Rust Hound:

```javascript
// @name Rust Hound
// @depth 4-12
// @bulk 3
// @armor 30
// @attack kinetic 5, range 1
// @senses scan 6, hearing 10
// @loot 1 item, Scrap
// @description Hunts by sound. Fast, but gives up the chase after 200 ticks without a new noise.

let trail = null;        // where it last heard or saw the robot
let trailTime = 0;

function run(my) {
    const prey = seenRobot(my);                 // the robot, if in sight now
    if (prey) {
        trail = prey.pos; trailTime = my.time;
        if (distance(here(my), prey.pos) <= 1.5) return new Attack(prey.pos);
        return goTo(my, prey.pos);
    }
    const noise = loudestNoise(my, 50);         // heard in the last 50 ticks
    if (noise) { trail = noise.pos; trailTime = my.time; }

    if (trail && trailTime - my.time < 200 && !samePlace(here(my), trail))
        return goTo(my, trail);                 // follow the trail
    trail = null;
    return wander(my);                          // lost it: roam its home rooms
}
```

A player who reads this sees three ways to beat a Hound: stay out of its sight, stop making noise for 200 ticks, or use a Decoy to send it to the wrong `trail`.

## 9. Scoring

When an expedition ends:

- **Depth** = the deepest level reached.
- **Wealth** = the total worth of the items in the vault.
- **Descent score** = Wealth + 10 × Depth². The square makes each level worth more than the last: Depth 10 is worth 1,000, Depth 30 is worth 9,000. Since loot is worth more deeper down too, a robot can't lead by being careful in the shallows. (Draft 2 had 25 × Depth²; Milestone 1 showed that this made banking almost worthless next to depth, so a robot that never picked anything up won.)

| Expedition | Wealth | Depth | Score |
|---|---|---|---|
| First Steps sample: walks to every shaft, picks up nothing (Milestone 1 average) | 0 | 30 | 9,191 |
| Diver sample: grabs loot on Station levels only | 2,355 | 29 | 10,724 |
| Delver sample: searches each Station level while it can afford to | 3,861 | 29 | 12,221 |
| Collects on every level, carrying loot through several levels before banking | ~1,500 | 18 | ~4,900 |

The **expedition recap** after every run tells the story, in the spirit of Advolition's Test against report: how it ended ("Stranded on Depth 4, 3 levels short of a Station, carrying 240 worth"), how much energy went on walking, scanning, waiting and fighting, the loot it saw and left behind, and a tip that points at the biggest problem and the lesson that fixes it ("Ran flat between Stations: use `should_move_on` to stop exploring sooner").

## 10. Seeds

Every expedition is generated from a **seed**.
- **Random** is the default: every launch is a new dungeon.
- **Typed in**: any word, phrase or number, such as `ember-falls` or `42`. The same seed always makes the same dungeon, on any computer.
- The arena and the recap always show the seed, with a **Copy link** button (the page address with `?seed=ember-falls`), so a player can share a dungeon, replay a run, or go down it with a friend's robot.

Each level is generated from the seed and its depth alone, so it doesn't change when the robot's code does. That's what makes comparing two versions of a robot on the same seed fair.

## 11. Modes

| Mode | Robots | Dungeon | Use |
|---|---|---|---|
| **Expedition** | 1 | One seed | The main game |
| **Side by side** | 2–4 | Each robot in its own copy of the seed's dungeon, on the same clock display; the results rank them by score | Comparing two versions of your own robot, a class competition |
| **Share one dungeon** | 2–4 | All robots in **one** dungeon at once, on one clock: they compete for the same loot, Shops and shafts, and the results rank them by score | Playing with friends, a fun round |

One checkbox next to Launch, **Share one dungeon**, chooses between them. It is off by default, remembered in the browser, and carried in the link as `&together=1`, so **Copy link** shares it. Every dungeon has its monsters and traps at their depths.

There are no upgrades bought between expeditions. **Robots go deeper by getting better code**, so every result says something about the program.

*As built (Milestone 6):* a `World` holds a dungeon's floors (each depth's level, monsters, noises and shots) and its robots. In a World with several robots, the robots and every monster on an occupied floor take turns on one clock (`World.step()`); a floor nobody is on stands still until a robot arrives. Robots can share a tile (so a Station or Shop never jams); monsters see, chase, shoot and rob whichever robot they see (`my.robots` for monsters, `my.robot` the nearest). Robots see each other by scanning or next to each other (`myData.robots[i]`, `otherRobots`, `myData.shared`), and hear each other's noises. Robots can't shoot each other: their shots pass over other robots. A destroyed or stranded robot's carried loot stays on its tile, for anyone to take.

*History:* until the workshop was simplified, there were more modes. **Race** gave each robot its own copy of the seed's dungeon, side by side, and **Play: Race or Shared** chose between that and a shared dungeon. **Trials** (Advolition's Test against) ran a robot on 10 or 50 seeds made from a trial phrase and compared it seed by seed with its previous version ("a clear improvement", "clearly worse", "no clear difference yet"), with **Watch** to replay a seed. The **Class tournament** ran every robot loaded from files or cards on 10, 25 or 50 seeds and ranked them by average score ± its uncertainty, with CSV downloads. And any of these could be played in a **calm dungeon**, with no monsters or traps, for Lessons 0–4. All of them were removed to keep the workshop small: the challenge ladder (§4.4) gives the early lessons a quiet stretch in the normal dungeon, and a robot is compared with its old version, or with classmates' robots, by launching them side by side on the same seed (§11.2). For a while after that, two or more robots always shared one dungeon; separate copies came back as the default after a playtest (§11.2).

### 11.1 The arena

The arena shows the dungeon as the robots know it, with a depth gauge and energy bar for each, and a leaderboard above (depth, wealth, score, status). Robots that are destroyed or stranded stay on the leaderboard with how they ended. The launch finishes when the last robot's expedition ends, or the clock runs out, and the results rank the robots by score, with a recap and a tip for each.

### 11.2 Comparing versions, and class competitions

To test a change, a player presses **Save card** before changing the robot, loads that card into a second slot (**Load card**), and launches both on the same seed: the old and new versions go down identical copies of the dungeon side by side, so a difference in score comes from the code alone. A seed is any word, and the same seed always makes the same dungeon. One seed is still one dungeon, so trying a few seeds is the way to tell a real improvement from a change that only helps on that seed. The results say "Each robot had its own copy of the dungeon, so this compares the programs alone."

For a class competition, a teacher puts up to four students' robots in the workshop (**Load card**) and launches them side by side on a seed the students haven't seen, then runs several seeds and adds up the scores. **Share one dungeon** makes a fun extra round; its results say "They shared one dungeon: who went where first counts too."

*As built (separate dungeons, after the playtest):* while two or more robots always shared one dungeon, comparing two versions was mostly luck. In a playtest, two identical copies of Lesson 5 did not tie: slot 1 "won" 13 of 20 seeds. A change that did nothing "won" 15–5, reversing the slot order changed a class heat's winner, and robots gained from others drawing fire and dropping loot. Telling two versions apart took about 30 seeds. Now each robot gets its own copy of the dungeon by default: the copies are identical whatever the slot, so two copies of the same robot score exactly the same, and a few seeds are enough to check a difference.

## 12. Watching an expedition

- **The level map**, as it really is, with the robot, every monster (in a colour per type), items (treasure with the gold diamond), noises as fading rings, and shots. Tiles the robot hasn't scanned are dimmed, so a spectator sees what the robot knows. **Show plans** draws the robot's route and note, and each monster's plan too.
- **The depth gauge**, down the side: every level reached, with Stations marked, and the robot's position.
- **The robot panel**: energy bar with a marker for `energy_to_station` (when the bar's end gets close to the marker, the robot is cutting it fine), armor, load and speed, carried worth, vault, equipment, and its log.
- **The feed**: new depths, banks, finds over 100 worth, kills, near misses ("Reached the Station with 140 energy to spare"), and how it ended.
- **Pause**, **Speed** (0.05× to 200×, and Max) and **Skip to next level**.

## 13. Cards

Robot cards work as in Advolition (same format, so the same encoder and decoder): the back carries the complete code. Descent cards add a **record line** on the front: the robot's best result and the seed it was on, such as `Depth 14 · 3,120 banked · seed ember-falls`. Because the seed and the code are both on the card, anyone can load it and replay the exact run, or launch their own robot beside it.

*As built (Cards):* `cards.ts` is Advolition's, with Descent's own header in the strip (`DSC` instead of `ADV`), so each game recognises the other's cards: an Advolition card loaded in Descent is refused with a message saying where it plays. Each slot in the workshop has **Save card**, which downloads the card as a PNG, and **Load card**, which reads card images (PNG or JPEG, resized, or the back alone). Cards are how students hand in work (the **Save file** and **Load file** buttons for `.py` and `.js` files were removed with the workshop's other extras). The front shows the robot's `@name`, its portrait, traits (its `@traits`, or guessed from the helpers it uses: Trader, Vault Breaker, Quartermaster, Fighter, Banker, Collector, Recharger, Explorer, Delver), its `@description`, `@designer` and `@version`, and the record line: the best expedition, by score, this exact code has played in the arena in this browser (editing the code starts a new record). Cards saved when calm dungeons existed may say *(calm)* on the record line. Sample cards for the lessons and sample robots are in `Samples/cards`; they have no record line, since they haven't played yet. `node tools/cards-test.js` checks every sample round trip (PNG, JPEG, half size, back only) and Save card / Load card in the workshop.

## 14. Lessons

As Advolition's, each lesson is a complete robot that adds one idea.

| Lesson | The idea | Key helpers |
|---|---|---|
| 0. First steps | Plain code: explore until you've seen the shaft, then go there and down | `explore`, `go_to`, `Descend` |
| 1. Recharger | Stations: charge up on every 5th level | `on_station`, `Wait`, `my.nextStation` |
| 2. Collector | Loot: scan and take the best items on the way, and see what carrying costs | `gear_up`, `scan_when_useful`, `best_item`, `pick_up_here`, `go_to`, `head_down` |
| 3. Banker | Banking: collect on Station levels and send it up | `bank`, `recharge` |
| 4. Budgeter | Energy: only start what you can finish | `energy_to_station`, `can_afford`, `should_move_on` |
| 5. Survivor | Monsters: when to fight, when to sneak, and what they can hear | `duel`, `threat`, `heard`, `Memory` |
| 6. Quartermaster | Devices: shields for the band, Batteries, Repair Kits, unknown devices | `Use`, `use_when_needed` |
| 7. Trader | Shops: sell what won't reach a Station, buy what keeps you going | `visit_shop`, `sell_loot`, `shop_pick`, `my.stock`, `my.credits` |
| 8. Warden-breaker | Bosses: a plan for each Station level, and the right shield for each Warden | `my.wardens`, `monster.warden`, `Equip`/`Unequip`, `threat` with a margin |

Each lesson ends with a TRY THIS list, and the teacher pack follows Advolition's `Teachers/` layout.

*As built (Milestone 2):* lessons 0–4 are in `Samples/lessons/`, in Python and JavaScript. Because the survey plate shows the shaft, Lesson 1 became the Recharger (Stations) instead of exploring for the shaft. Lessons 2 and 3 are meant to fall short, and say so: the Collector shows that loot carried from level to level costs depth, and the Banker runs flat when it collects on a Station level it reached with little energy, which is what Lesson 4 fixes. On 20 seeds, without monsters:

| Lesson | Average depth | Average banked | Average score |
|---|---|---|---|
| 0. First steps | 12.3 (11–14) | 0 | 1,518 |
| 1. Recharger | 30.1 (24–35) | 0 | 9,191 |
| 2. Collector | 7.3 (4–10) | 0 | 582 |
| 3. Banker | 21.0 (15–25) | 1,633 | 6,158 |
| 4. Budgeter | 30.1 (24–35) | 3,611 | 12,801 |

*As built (calm dungeons, after the first playtest):* with monsters, Lessons 0–4 were all destroyed within a few levels, so none of their ideas showed in the results (Lesson 1 matched Lesson 0 seed for seed, and Lesson 4 almost never banked anything). They now play in a calm dungeon (§11), which brings back the progression of the table above. On the same 20 seeds, calm: Lesson 0 Depth 12.3 (score 1,518), Lesson 1 30.1 (9,191), Lesson 2 8.0 (679), Lesson 3 20.1 with 1,538 banked (5,756), Lesson 4 27.9 with 3,168 banked (11,160). Lesson 4's TRY THIS ended by switching to a normal dungeon, which led into Lesson 5. (Calm dungeons were removed later, when monsters moved to Depth 7: see *As built (the quiet stretch)* below.)

*As built (exploring):* with no survey plate, Lessons 0 and 1 explore (`explore(my)`) until they've seen the shaft or the Station, and every other lesson does through `head_down`. On 20 seeds, Lessons 0–4 in a calm dungeon: Lesson 0 Depth 9.9 (999), Lesson 1 19.9 (4,036), Lesson 2 6.3 (437), Lesson 3 16.4 with 1,079 banked (3,861), Lesson 4 18.6 with 1,837 banked (5,407). In a normal dungeon: Lesson 5 6.3 (550), Lesson 6 7.1 (626), Lesson 7 8.2 (844).

*As built (Milestone 3):* Lesson 5 (Survivor) came early, with the monsters, because every earlier lesson is now destroyed within the first few levels. It fights what `threat` says it can beat, flees from the rest unless they're faster, scans when it hears something or is hit, and otherwise plays as Lesson 4. With monsters, on 20 seeds:

| Lesson | Average depth | Average banked | Average score |
|---|---|---|---|
| 0. First steps | 3.6 (1–7) | 0 | 170 |
| 1. Recharger | 3.8 (1–8) | 0 | 190 |
| 2. Collector | 2.9 (1–6) | 0 | 98 |
| 3. Banker | 3.6 (1–8) | 15 | 186 |
| 4. Budgeter | 3.4 (1–6) | 0 | 134 |
| 5. Survivor | 8.6 (5–14) | 187 | 985 |

*As built (Milestone 4):* Lesson 6 (Quartermaster) came early too, with the devices. It plays as Lesson 5, uses `useWhenNeeded` (a Repair Kit at half armor, a Battery Cell when short of energy for the next Station, an EMP Charge when monsters crowd it), keeps those devices instead of banking them, picks them up when they're close on any level, and opens vaults on Station levels. Two things we tried made it worse, and its TRY THIS says so: a scan on arriving at every level (the noise draws Rust Hounds), and carrying big loot from levels without a Station (slower in fights). With traps and guarded rooms, on 20 seeds (the levels changed, so these aren't comparable with the table above):

| Lesson | Average depth | Average banked | Average score |
|---|---|---|---|
| 0. First steps | 4.0 (1–6) | 0 | 190 |
| 1. Recharger | 4.0 (1–7) | 0 | 192 |
| 2. Collector | 3.4 (1–7) | 0 | 136 |
| 3. Banker | 3.8 (1–6) | 10 | 179 |
| 4. Budgeter | 3.7 (1–6) | 12 | 175 |
| 5. Survivor | 7.3 (5–10) | 137 | 691 |
| 6. Quartermaster | 7.8 (5–15) | 213 | 887 |

*As built (Shops):* Lesson 7 (Trader) plays as Lesson 6, and on a Shop level it collects as on a Station level, sells everything but its Repair Kits, Battery Cells, Keycards and EMP Charges, and buys Repair Kits and Battery Cells (up to 2 of each). Placing Shops changed the levels again. On 20 seeds:

| Lesson | Average depth | Average banked | Average score |
|---|---|---|---|
| 5. Survivor | 7.3 | 139 | 700 |
| 6. Quartermaster | 7.5 (5–10) | 165 | 759 |
| 7. Trader | 8.3 (4–14) | 156 | 885 |

*As built (Milestone 5):* the bands, their monsters and the Wardens make the dungeon harder below Depth 5. On 20 seeds (`trial-1` to `trial-20`), normal dungeons:

| Robot | Average depth | Average banked | Average score | Before Milestone 5 |
|---|---|---|---|---|
| 5. Survivor | 5.7 (4–9) | 151 | 493 | 6.3, 550 |
| 6. Quartermaster (= Delver) | 6.5 (5–9) | 125 | 566 | 7.1, 626 |
| 7. Trader | 7.2 (5–10) | 115 | 660 | 8.2, 844 |
| Diver | 5.8 (4–8) | 58 | 399 | 6.7 |

The Foreman now ends 1 to 4 of these 20 runs (out of the robots that reach it), Sentry Turrets and Rust Hounds most of the rest. None of the lessons yet does anything about a Warden on purpose: that's Lesson 8. Calm dungeons (Lessons 0–4) have Water and Pads but no monsters, Wardens or firing Vents: Lesson 0 9.9, Lesson 1 19.8, Lesson 2 6.3, Lesson 3 15.1 (1,099 banked), Lesson 4 16.4 (1,605 banked, score 4,462), so the lessons still build in order; Water makes the deeper ones a little shallower than before (Lesson 4 was 18.6).

*As built (Lesson 8):* the Warden-breaker plays as Lesson 7, with a plan for Warden levels: Station first (charge to full, repair with a Repair Kit), wear the shield for this level's Warden (Kinetic for the Foreman, EM for the Teller and the Archivist, Thermal for Crucible; elsewhere the shield that blocks most of what the monsters it has seen hit with), fight a Warden only if `threat` says it would win in two thirds of the time, and otherwise make for the shaft, shooting a Warden only when it stands in the way. It keeps one shield of each kind it finds. Building it showed that `exploreTarget` led robots back and forth through a Sentry Turret's line of fire, so it now picks map edges away from monsters a robot can't beat when it can; that helped every lesson that meets monsters. On 20 seeds (normal dungeons):

| Robot | Average depth | Average banked | Average score | Killed by Wardens |
|---|---|---|---|---|
| 5. Survivor | 7.5 | 142 | 731 | 5 |
| 6. Quartermaster | 9.8 | 376 | 1,382 | 6 |
| 7. Trader | 9.7 | 247 | 1,225 | 5 |
| 8. Warden-breaker | 10.2 | 145 | 1,235 | 4 |
| Sneak (sample) | 9.8 | 256 | 1,256 | 3 |
| Brawler (sample) | 8.8 | 217 | 1,044 | 2 |

The Teller was the hardest wall: without an EM Shield its bolts in Water slow a robot down as they hit, so slipping past took armor a robot rarely has at Depth 10. Lesson 8 passed it in 9 of the 15 runs that reached it.

*As built (an easier Teller):* the Teller now fires in volleys of 3 bolts, then counts what it took for 4 turns (about 32 ticks) without shooting: a weakness a student can read in its program and time a dash by, like Crucible's pattern. Its armor, damage and drain are unchanged, so the right shield still matters. Of the runs by seven robots (Lessons 5–8, Sneak, Brawler, Diver; 20 seeds each) that reached it, 47 of 71 now get past it (32 before), and it ends 7 runs instead of 20. Firing more slowly (bulk 10) or with less armor (30) gave about the same pass rate, less Water in its vault and a smaller drain hardly helped. With it:

| Robot | Average depth | Average score | Past the Teller | Killed by the Teller |
|---|---|---|---|---|
| 6. Quartermaster | 10.3 | 1,503 | 10 of 14 | 2 |
| 7. Trader | 10.1 | 1,334 | 9 of 13 | 2 |
| 8. Warden-breaker | 10.7 | 1,351 | 12 of 15 | 0 |
| Sneak | 10.1 | 1,318 | 8 of 14 | 3 |
| Brawler | 9.0 | 1,102 | 6 of 9 | 0 |

*As built (the quiet stretch):* when the challenge ladder moved monsters to Depth 7 (§4.4) and calm dungeons were removed, Lessons 0–4 began playing the normal dungeon, which is quiet until Depth 7, and Lessons 3 and 4 began fetching the gear cache (`fetchGear`). On 20 seeds (`trial-1` to `trial-20`), score = banked + 4 × depth²:

| Lesson | Average depth | Average banked | Average score | How runs end |
|---|---|---|---|---|
| 0. First steps | 7.1 | 0 | 202 | All on Depth 7–8, destroyed by Sentry Turrets or Rust Mites |
| 1. Recharger | 7.1 | 0 | 202 | The same as Lesson 0: monsters end it before energy matters (it charges at the Depth 5 Station) |
| 2. Collector | 6.2 | 0 | 162 | Half stranded on Depth 3–5, carrying too much and scanning every step; the rest at the first monsters |
| 3. Banker | 7.3 | 284 | 496 | All 20 "program stopped": it carries gear but never shoots, so it bumps into the first monster 100 times |
| 4. Budgeter | 7.3 | 313 | 525 | The same as Lesson 3; its TRY THIS adds `defend(my) or` in front of `gear_up` |
| 5. Survivor | 12.6 | 687 | 1,340 | |
| 6. Quartermaster | 12.5 | 286 | 951 | |
| 7. Trader | 12.1 | 289 | 910 | |
| 8. Warden-breaker | 12.8 | 445 | 1,122 | |

Lessons 0–4 no longer show depth pressure on their own (they all meet the monsters on Depth 7 before the battery matters), but each shows its idea on the way down: Lesson 1 charges at the Depth 5 Station, Lesson 2 strands from carrying, Lessons 3 and 4 bank. With `defend(my) or` added, Lesson 4 reaches Depth 12.9 and scores 1,478, which leads into Lesson 5.

## 15. Building it from Advolition

| Advolition | In Descent |
|---|---|
| `rng.ts`, `generator.ts`, `fov.ts`, `preciseshadowcasting.ts`, `vector.ts` | Copied unchanged (the generator's time limit is raised so levels never depend on the computer's speed) |
| `game.ts` | Replaced by a smaller `expedition.ts`: one robot, one level at a time, energy, Stations, the end conditions. Monsters join its turn queue in Milestone 3; Shared dungeon mode puts several robots in one queue, as Advolition does |
| `arena.ts` level setup | `level.ts`: generation from (seed, depth), Landing, Shaft and Station placement, loot by depth |
| `items.ts`, `hardware.ts` | Same items and stats; worth scaled by depth; new items and devices from Milestone 4 |
| `helpers.ts`, `Python/advolition.py` | Become the `descent` helpers: the path and map helpers carry over, plus §8.4 and §8.5. `Python/descent.py` keeps Advolition's data wrappers and `Pos`, and calls the JavaScript helpers for everything else, so a Python robot plays exactly as its JavaScript twin (`node tools/pyparity.js` checks that, turn by turn) |
| `sandbox.ts` | The same worker sandbox (locked down, seeded `Math.random`, time limit) for robots. Monsters run in one trusted worker |
| `cards.ts` | Carried over, with Descent's strip header, fields, traits and the record line |
| `tournament.ts`, `workshop.ts` | The workshop was carried over in later milestones; the tournament was too, then removed (§11) |

### 15.1 Milestones

1. **The descent.** *(Done.)* Levels from (seed, depth) with Landing, Shaft and Stations; the survey plate; energy and depth pressure; `Descend`, `Send`, `Wait`; vault and score; death stops the game; seeds (random or typed, shareable link); JavaScript robots in the sandbox; Expedition and Race (2–4 robots side by side) views; depth gauge; recap with tips; three sample robots; a headless runner, tests and a measuring tool.
2. **Python and Trials.** *(Done.)* Python robots (`from descent import *`) with Pyodide, every helper in snake_case, parity checked turn by turn; Python twins of the samples; Trials with seed-by-seed comparison and Watch; lessons 0–4 in both languages.
3. **Monsters.** *(Done.)* Monster programs with their own seeded randomness, on one clock with the robot; Rust Mite, Sentry Turret, Scavenger, Rust Hound; noise, hearing and waking; weapon range, shot energy and piercing; the robot learns who shot it; fight helpers and danger-aware paths; monsters, shots and noises in the arena; the Bestiary with each monster's code; Lesson 5.
4. **Devices.** *(Done.)* `Use`; every device in §6.3 but the Insulated Hull; Heavy Plating and Reactive Armor; traps (Alarm, Shock Plate, Snare, Pit) and the Sensor; Unknown Devices, faulty ones, the Analyzer and Station identification; vaults with Keycards, shrines and turret rooms; helpers (`useWhenNeeded`, `openVault`, `isTrap`, `trapMap`, `lockedDoors`; paths avoid known traps); traps, doors, devices and rooms in the arena; Lesson 6.
   **Shops.** *(Done, between 4 and 5.)* A Shop on one level in each stretch of five; `Sell`, `Buy` and credits; `myData.shop`, `stock`, `nextShop`, `credits`; helpers (`visitShop`, `sellLoot`, `shopPick`, `offer`, `sellPrice`, `onShop`); Shops in the arena and the depth gauge; Lesson 7 (Trader).
5. **Bands and Wardens.** *(Done.)* Bands 2–4 and The Deep: Water, Vents and Charging Pads; six band monsters (Leech Drone, Mimic, Brood Mother and nests, Slag Golem, Wisp, Archive Spider) and new monster fields; the Arc Welder, Pulse Cannon, Plasma Lance, Insulated Hull and band treasures; four Wardens and their Echoes, with Warden Cores; `myData.band`, `bandName`, `wardens`, `pads`; terrain-aware paths; the arena draws the new tiles, monsters and Crucible's flares, and tints the depth gauge by band. (Rubble and the Drill wait.)
   **Challenge ladder and scrolls.** *(Done, after 5.)* One new challenge every other level, gating monsters, traps, rooms, Shops, terrain and devices (§4.4); 16 scrolls with JavaScript and Python code; the arena pauses to show them; the workshop's Scrolls library.
6. **Together.** *(Done.)* Shared dungeon mode (one World, one clock, robots that see and hear each other, loot left where a robot falls; robots can't shoot each other), `otherRobots`; the class tournament with CSV exports. (*Cards with records: done early.*)
7. **Teaching.** *(Done.)* Lesson 8 (Warden-breaker), two samples (Sneak, which avoids fights, and Brawler, which hunts monsters), a **Save file** button, and the teacher pack in `Teachers/` (guide, rubric, answer key with measured results for every TRY THIS, worksheet, reference card, Python primer), modelled on Advolition's. Measuring the answer key showed several TRY THIS items that couldn't be seen with the lesson as written (Rust Hounds, Sensors, Decoys and vaults lie deeper than Lessons 5–7 usually go; `maxSteps: 30` never changes anything, because a robot only knows the loot it has scanned): those items were rewritten.
   **A simpler workshop.** *(Done, after 7.)* Removed the Dungeon setting and calm dungeons, Play: Race or Shared, Run trials, the class tournament, New seed, Load file, Save file and Remove. Each slot has **Load sample…**, **Load card**, **Save card** and a code editor with line numbers and syntax colours; below the slots, **Add robot** (up to 4), **Seed** and **Launch**. Two or more robots shared one dungeon (later, separate copies by default, with **Share one dungeon** to choose; §11.2). Monsters moved to Depth 7 (§4.4), Scrolls became Tutorials, and the Tutorials, Bestiary and Reference became pages of their own in the header menu.
8. **Dungeon Master.** Monster cards and custom dungeons.

## 16. Balance targets

*As built (balance pass, after the playtests):* the score is **banked wealth + 4 × depth²** (it was 10 × depth², and banked wealth was only 10–15% of a strong robot's score, so diving and dying always won); loot gains worth faster with depth (0.5 per level, was 0.3); depth pressure is 0.05 a level (was 0.1); the Sentry Turret takes a turn every 10 ticks (was 7), so a robot that steps aside between its look and its shot is missed, as its description says (turrets had done 46% of all armor damage); Lessons 6–8 and Delver no longer flee a turret, which only walked them back into its range. The race pauses only for scrolls the player hasn't read before, and the tournament ranking updates as each expedition ends (the tournament was later removed, §11).

Measured in Milestone 1 (no monsters), on 20 seeds (`node tools/run.js Samples/delver.js`):

| Robot | Average depth | Average banked | Average score |
|---|---|---|---|
| First Steps (walks to every shaft) | 30.1 (24–35) | 0 | 9,191 |
| Diver | 28.8 (24–35) | 2,355 | 10,724 |
| Delver | 28.8 (24–35) | 3,861 | 12,221 |

Every expedition ends stranded: depth pressure always wins in the end, and the question is how deep. Without monsters, the Blaster and Armor are dead weight, so a robot that drops them goes much deeper (about 49).

Measured in Milestone 3 (with the four monsters), on 20 seeds:

| Robot | Average depth | Average banked | Average score | Destroyed |
|---|---|---|---|---|
| First Steps | 3.8 (1–8) | 0 | 190 | 20 of 20 |
| Diver | 8.1 (4–14) | 59 | 748 | 20 of 20 |
| Delver (and Lesson 5) | 8.6 (5–14) | 187 | 985 | 15 of 20 |

Monsters now end most expeditions, which is where the room for better code is: most deaths are to Rust Hounds (the robot fights them while slowed by heavy loot) and Sentry Turrets (it walks into their range).

Measured in Milestone 4 (devices, traps and special rooms), on 20 seeds:

| Robot | Average depth | Average banked | Average score | Destroyed |
|---|---|---|---|---|
| First Steps | 4.0 (1–7) | 0 | 192 | 20 of 20 |
| Diver | 7.5 (4–11) | 94 | 680 | 20 of 20 |
| Lesson 5 | 7.3 (5–10) | 137 | 691 | 18 of 20 |
| Delver 3.0 (and Lesson 6) | 7.8 (5–15) | 213 | 887 | 18 of 20 |

Traps and guarded rooms made the dungeon harder, and devices win most of it back: using Repair Kits and Battery Cells and opening vaults is worth about half a level and 30% more score over Lesson 5. Rust Hounds and Sentry Turrets still do most of the damage; traps finish off about one expedition in ten. The targets:

| Robot | Average depth | How it usually ends |
|---|---|---|
| Lesson 1 | 4–6 | Destroyed by the first monster it can't beat |
| Lesson 4 (Budgeter) | 8–10 | Destroyed by the first Warden |
| Lesson 8 (Warden-breaker) | 15–20 | Stranded or destroyed deep |
| A strong player robot | 25+ | Stranded deep |

Rules of thumb: a robot that explores every level fully should strand before its second Station; a robot that only looks for shafts should get deep but bank nothing, and score below one that banks well; no single item should be worth always carrying; and every monster should have at least two counters a player can read from its code.

## 17. Open questions

1. **Depth pressure** (added in Milestone 1, see §3.4). It's a rules setting (`depthDrain`), easy to change. The survey plate it came with is gone (see §4.1).
2. **Shared dungeon rules.** *(For now: robots can't shoot each other; they only race and compete for loot.)* Rivals (Advolition-style robot fights, with a bounty) or a team variant could come later.
3. **Python monsters.** Monsters are JavaScript for speed. Should players be able to write monster cards in Python too?
4. **Credits and the score** (added with Shops). Credits left over at the end count for nothing. Should they count, at a discount, or should a Shop's prices fall the deeper it is? For now a Shop is only for getting deeper.
5. **Map size.** 30×30 keeps a level on screen, even with four side by side. Deeper bands could grow to 40×40.
