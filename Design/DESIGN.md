# Descent: game design

*Design document, draft 8 (updated with what Milestones 1–4, Shops, calm dungeons and exploring measured, with the simpler workshop that replaced trials, the class tournament and calm dungeons, and with the lesson ladder of §14.1). Builds on the rules, engine and tools of [Advolition](https://github.com/DarwinRiver/Advolition).*

## 1. The pitch

In Advolition, four coded robots race each other around one small dungeon for 10,000 ticks. **Descent** turns that inside out: a robot, its program, and a dungeon that goes **down without end**.

You write a program for a robot and press **Launch**. Your robot drops down a shaft into a dungeon it has never seen, explores, fights the monsters it meets, picks up loot, weapons, armor and devices, and finds the shaft to the next level down. The shafts only go **down**. Every level is deeper, richer and more dangerous than the last. Depth 3 and every fifth level have a **Station** where the robot can recharge, repair, and send its loot up to its **vault** at Base, where it's safe for good.

**Death stops the game.** When the robot is destroyed, or its battery runs flat between Stations, the expedition is over: whatever it was carrying is lost, and the vault and the depth it reached are its result.

The monsters are coded too. Every monster runs a program written with the same `run(my)` interface your robot uses, sees only what its own senses tell it, and can be read in the **Bestiary**. Learning how a Rust Hound hunts is how you write a robot that survives one.

Two numbers measure an expedition, and both go on the robot's card:
- **Depth:** the deepest level the robot reached.
- **Wealth:** the total worth it banked in its vault.

Both come from going deeper. Loot is worth more the deeper it's found, and there's no going back for what was left behind. The challenge is to **improve your robot's code** until it goes deeper than it did before: exploring enough to find what it needs, but not so much that the battery dies before the next Station; fighting what it can beat, and slipping past what it can't.

**Teamwork is a core part of the game.** One robot can go down alone, but two to four robots always go down one dungeon as a **team**, with one map and one score. Players are expected to add cards, their own or other people's, and find out what teammates are worth.

## 2. Design goals

1. **Same robot, new world.** Anyone who has written an Advolition robot can write a Descent robot on day one. `run(my)`, `Move`, `Scan`, `Take`, `Drop`, `Equip`, `Attack`, `find_path`, `go_to`, `best_item`, `Memory`, bulk, the three elements, shields and armor all carry over unchanged. Descent adds to the API; it doesn't rename anything.
2. **Deeper is the goal, and the reward.** Depth is the score, and wealth comes from depth. Nothing pays the robot to stay where it is or to go back: explored levels are never restocked, and the shafts only go down.
3. **Every level is a budget.** The robot has one battery charge to get from one Station to the next. How much of each level to explore, which loot is worth its weight, and when to head for the shaft are the decisions that separate good code from great code.
4. **Monsters are programs, not dice.** Monster behaviour is deterministic code you can read. Monsters obey the same information rules as robots: they only know what they've sensed.
5. **Seeds you can share.** Every dungeon comes from a seed, its name: random, or typed in by the player. The same code on the same seed always plays out the same way, so a player can replay a run, share a tough seed with a friend, or launch a friend's robot beside their own on it.
6. **Watchable.** A run should be fun to watch at 1× and quick to skip at Max. The depth gauge and the energy bar tell a spectator at a glance how much trouble the robot is in.
7. **Teachable.** Lessons build one idea at a time, as Advolition's do, and the same Python/JavaScript parity and cards apply.

## 3. The expedition

### 3.1 Structure of a run

A run is called an **expedition**.

```
          BASE  ── the vault (where banked loot is kept)
            │  Drop Shaft (down only)
            ▼
        Depth 1 ─▶ 3 ◆ ─▶ 5 ◆ ─▶ … ─▶ 20 ◆  Upper Workings      ◆ Station (+ Warden from 20)
        Depth 21 ◆ ─▶ … ─▶ 25 ◆             Flooded Vaults
        Depth 26 ─▶ … ─▶ 30 ◆               The Foundry
        Depth 31 ─▶ … ─▶ 35 ◆               Data Crypts
        Depth 36 ─▶ …  (every 5th ◆)        The Deep (endless)
```

- The robot starts on the **Landing** of Depth 1, with only a Scanner and a full battery (4,500 energy). A Capacitor waits in a supply cache on Depth 5, and a Blaster, Armor and a Kinetic Shield in a second cache on Depth 15.
- Each level has one **Drop Shaft** (`>`). Standing on it, `Descend()` takes the robot to the Landing (`<`) of the next level down. **There is no way back up**: the level above is sealed.
- Depth 3, every 5th level (5, 10, 15, …) and Depth 21, just past The Foreman, have a **Station** (`◆`) (`rules.stationEvery`, `rules.extraStations`).
- The expedition ends when:
  - the robot is **destroyed** (death stops the game),
  - the robot is **stranded**: its battery hits 0 (same outcome),
  - it is **stuck**: a monster blocked its way 100 turns in a row ("Stuck on Depth 16: a Rust Mite blocked its way for 100 turns in a row"),
  - its program stops working for good (it fails 100 turns in a row: "Stopped"), or
  - the **expedition clock** runs out (200,000 ticks). The clock exists so that every launch finishes; a robot that keeps going deeper never comes near it.
- When it ends, items in the vault are kept, and anything the robot was carrying is lost.

### 3.2 Stations

A Station is the only safe place in the dungeon. Standing on it:
- the battery **recharges** 25 energy per tick, whatever the robot is doing (`Wait` is the usual way to charge up);
- every equipped Armor **repairs** 1 point per 5 ticks;
- `Send(item)` puts an item in the **cargo lift**: it goes up to the vault and is **banked** for good.

A Station holds **one full battery for each robot on each level** (`rules.stationFills` = 1), counted against the battery the robot has while it's there: a robot that equips the Capacitor on the Depth 5 Station level can still fill its 8,500 battery. Charging draws on it, and so do repairs, at 20 per armor point (`rules.stationRepairCost`). `my.stationCharge` shows what's left (battery size × `stationFills`, less what the robot has drawn; 0 on levels without a Station). That's one full charge, or a little less and a repair, but not a level's worth of round trips (§16). (It was a flat 10,000, `rules.stationReserve`, until the scoring change in §16.) Once it's used up, `Wait` on that Station fails with "this Station has no charge left for this robot on this level (myData.stationCharge is 0): move on", and `recharge(my)` stops; 100 failures in a row stop the program.

Stations are what make depth possible. The starting battery (4,500) gets a careful robot from Depth 3 to 5 but not from 5 to 10; with the Capacitor (8,500) it gets from 5 to 10 but not from 10 to 15, and from there it needs Battery Cells bought at Shops. A robot that reaches a Station with loot banks it, charges up, and sets off on the next stretch. The Station on Depth 21 lets a robot that gets past The Foreman charge up again before the Flooded Vaults (§16).

### 3.3 Shops

From Depth 9, one level in each stretch of five has a **Shop** `$`: Depth 9, then 12, 13 or 14, then 17, 18 or 19, and so on, picked by the seed and never on a Station level. It stands in the middle of a room of its own, at least 6 steps from the Landing, and, like the Station, the robot has to find it; once seen, its price list is in `my.stock`. Standing on it:
- `Sell(item)` turns a carried item into **credits**, at half its worth;
- `Buy(item)` buys from its price list with credits. A Shop always stocks 3 Repair Kits and 4 Battery Cells, and 4 other kinds of gear and devices (one or two of each, up to two depths deeper than it is). It charges 1.6 times an item's worth at that depth (Battery Cells 1.4 times, since playtest 11: `cellMarkup`), and what it sells is never faulty or unknown.

Credits **don't count in the score**: only the vault does. So a Shop is not a way to bank; it's a way to turn loot that would never reach a Station (loot from the levels between Stations, spare gear, unknown devices) into what gets the robot deeper. Buying costs twice what selling pays, so there's no profit in trading for its own sake, and stock runs out. Credits carry over to the next Shop.

*As built:* shops came between Milestones 4 and 5. `myData.hasShop` says a level has one (a sign at the Landing), so a robot knows to look for it. In the lesson ladder (§14) Shops are the gate past Depth 10: Lesson 3 (Trader) collects loot on Shop levels, sells it all, and buys Battery Cells (6,000 energy each) to cross the stretch from Depth 10 to 15 and beyond.

### 3.4 Energy

The battery is Descent's clock: it's what a robot must watch.

- The starting robot has **4,500 energy** (`maxEnergy`); the Capacitor in the Depth 5 cache adds 4,000. *(8,000 until robots had to explore, then 20,000 until the lesson ladder, which made the battery the first gate: §14.1.)*
- Every action uses energy equal to the ticks it takes (the robot's action time, which is its bulk, as in Advolition). So **heavy robots drain faster as well as moving slower**: a Golden Statue (bulk 5) costs energy on every step to the next Station.
- `Scan` costs an extra 5. `Attack` costs an extra amount per equipped weapon (its `energy` stat).
- `Wait(ticks)` costs 1 energy per 10 ticks (standby), and gains 25 per tick on a Station.
- At 0 energy, the robot is **stranded** and the expedition ends.

- **Depth pressure.** On Depth *d*, every action costs **1 + 0.03 × (d − 1)** times as much energy (`depthDrain`, `my.drain`): 1.27 times on Depth 10, 1.57 on Depth 20, twice as much on Depth 35. (It was 0.1 at first, then 0.05 after the balance pass, and 0.03 with the lesson ladder.) Stations stay every 5 levels and the battery stays the same size, so every robot has a depth it can't get past, and better code pushes that depth further down. Without it, a robot that does nothing but walk to each shaft would go down forever (Milestone 1 measured one reaching Depth 354 before the clock ran out).

For scale (measured in Milestone 1, with the old battery and starting kit, so only the proportions still hold), with the starting kit (bulk 11) a step costs 11 energy on Depth 1, so a full battery is about 700 steps. Crossing a level from Landing to Drop Shaft takes about 40 steps (10% of levels take 26 or fewer, 10% take 60 or more). Exploring a whole level costs several times that, mostly in scans. With depth pressure, a robot that never picks anything up runs flat around Depth 30; one that drops its useless-for-now Blaster and Armor reaches about 49.

### 3.5 Levels are never restocked

A level holds the items it was generated with, plus whatever its monsters carry. Nothing new appears, and there's no way back to a level once the robot has left it. Wealth comes from going deeper (§4.5).

## 4. The dungeon

### 4.1 Levels

Each level is **30×30** tiles, generated from the expedition seed and the depth with the Advolition generator (`generator.ts`, its rooms-and-corridors dungeon), extended with the tiles below.

**Exploring.** A robot arrives on each level **knowing nothing about it**. A `Scan` charts everything it can see within its Scanner's range (6 tiles): tiles, loot and monsters. With a Scanner equipped it also senses the 8 tiles around it after every step (what they are, not what's on them), so walking to the edge of its map always teaches it something; without one, it learns a tile only by bumping into it. `my.shaft`, `my.station` and `my.shop` are `None` until it has seen them. And **the player sees only what the robot knows**: the arena draws the tiles it has charted, the loot and monsters it has seen (monsters where it last saw them), the traps it has found and the noises it heard.

*History:* Milestones 1–5 gave each Landing a survey plate with the level's layout, because finding the shaft without one cost as much as exploring the whole level and varied up to 5× between levels, which made energy hard to budget. After the first playtest the survey plate went: exploring is the heart of a dungeon crawl, and the player should know only what the robot knows. To make up for it, the battery grew from 8,000 to 20,000 (Stations charge 25 a tick, Battery Cells hold 6,000, a Capacitor added 7,500; the lesson ladder later set them to 4,500 and 4,000), the Scanner's range grew from 4 to 6, and `explore(my)` explores efficiently: it scans when there's unknown ground in range at least 3 steps from its last scan, else it walks to the nearest edge of its map. Measured with `tools/measure.js`, finding the shaft costs about 140 steps a level (scans included; 10% of levels take under 70, 10% over 215), which sets `rules.typicalSearch` for the energy estimates. (`rules.surveyShowsMap` brings the survey plate back.)

Rules that matter to code:
- The Landing and the Drop Shaft are at least 20 walking steps apart.
- On a Station level, the Station is about halfway between them, so banking means crossing half the level first.
- Room types (from Milestone 4): plain rooms, **vaults** (behind a Locked Door, more and better loot), **turret rooms** (treasure guarded by Sentry Turrets), **nests** (a Brood spawner and its swarm), **shrines** (one device on a pedestal, often trapped).

  *As built (Milestone 4, at today's depths):* vaults from Depth 29 (on half the levels, 90% in the Data Crypts): a room with a single door, which is locked, holding 2 + depth ÷ 5 items (each the better of two draws), with its Keycard lying somewhere the robot can reach. Shrines from Depth 25 (35% of levels): a device on the room's centre tile, with two traps beside it. Turret rooms from Depth 33 (30% of levels): two treasures and a Sentry Turret. Nests from Depth 33 (30% of levels), for the Brood Mother. The survey plate (`surveyShowsMap`) shows Locked Doors, but not what a room is for.

### 4.2 Tiles

Advolition's tiles all stay: Floor `.`, Wall `#`, Door `+` (walk through, can't see or shoot through). New ones:

| Tile | Key | Enter? | See/shoot through? | Notes |
|---|---|---|---|---|
| Landing | `<` | Yes | Yes | Where the robot arrives. Sealed: no way up |
| Drop Shaft | `>` | Yes | Yes | `Descend()` here |
| Station | `◆` | Yes | Yes | Depth 3, every 5th level and Depth 21: recharge, repair, `Send` (§3.2) |
| Shop | `$` | Yes | Yes | One level in each stretch of five: `Sell`, `Buy` (§3.3) |
| Twin Door | `&` | Once open | No | Expedition teams only: opens for good when two robots stand next to it |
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

*As built (Milestone 5):* `myData.band` (1–5) and `myData.bandName` say which band a level is in. Flooded Vaults: three rooms a level are mostly Water (pools). The Foundry: 3 Vents plus one per 4 levels of depth, and 2 Charging Pads. Data Crypts: a vault on 90% of levels (50% above), and 2 more traps. The Deep: pools, Vents and Pads together, and every monster kind. (For a while monster `@depth` ranges had an end; see below.)

*As built (challenge ladder and lesson ladder):* the bands still set each level's treasure and how much terrain it has, but every hazard and monster now arrives with its challenge (§4.4) and stays from then on: no monster `@depth` range has an end. When the lesson ladder (§14.1) moved monsters down to Depth 16, the bands moved with them: the **Upper Workings** are Depth 1–20, the **Flooded Vaults** 21–25, **The Foundry** 26–30, the **Data Crypts** 31–35 and **The Deep** 36+ (`bandOf` in `level.ts`). Water starts at Depth 21, Vents and Pads at 27 (two Vents a level outside the Foundry and The Deep).

### 4.4 The challenge ladder and tutorials

New complexities arrive at set depths, each with the coding idea that handles it, and each stays in the dungeon from then on. Reaching a challenge's depth unlocks a **tutorial** (called a scroll in earlier drafts): a short, player-readable page on what is new and the techniques that master it, with code in the robot's own language. Tutorials replace a manual read all at once. The early gates are spaced so that each lesson of §14 gets past exactly one more of them.

| Depth | Challenge | What arrives | Techniques in the tutorial |
|---|---|---|---|
| 1 | Exploring | Unknown levels, the Shaft | `run(myData)` and actions, `explore`, `headDown`, `goTo` |
| 3 | Stations | The first Station, then one on every 5th level (and on 21) | `myData.nextStation`, `myData.station`, `Wait` to charge, `myData.stationCharge` |
| 5 | Gear (supplies) | A supply cache in the Landing room: a Capacitor | `fetchGear`, `gearUp`; `Take` and `Equip` by hand |
| 9 | Shops | The first Shop (then one in each stretch of five), Battery Cells | `visitShop`, `Sell`/`Buy`, `bestItem`/`pickUpHere`, `useWhenNeeded` |
| 15 | Monsters | A second cache (Blaster, Armor, Kinetic Shield); Rust Mites and Sentry Turrets from 16, Scavengers from 17 | `knownMonsters`, `threat`, `defend`/`Attack`, `gearUp` |
| 19 | Sound | Rust Hounds; Muffler, Decoy, Mine and Sonar from 23 | `heard`, silent `Wait`, `Use` |
| 20 | *Briefing:* The Foreman | The first Warden | `myData.wardens`, `m.warden`, charging first |
| 21 | Water | Pools, Leech Drones, Insulated Hull, EMP | `stepCost`, `m.drain`, the Hull and EMP |
| 25 | Traps | Hidden traps, shrines, Sensor | `trapMap`/`isTrap`, the Sensor |
| 25 | *Briefing:* The Teller | | timing a dash; counting the cost of a fight |
| 27 | Heat | Vents, Charging Pads, Slag Golems | `myData.pads`, `m.immune` |
| 29 | Secrets | Vaults and Keycards, Unknown Devices, Analyzer, Mimics | `openVault`, Unknown Devices |
| 30 | *Briefing:* Crucible | | reading a pattern |
| 31 | Shadows | Wisps, Archive Spiders | `lastHit`, `m.cloaked` |
| 33 | Swarms | Brood Mothers and nests, turret rooms | priorities, `shouldMoveOn` |
| 35 | *Briefing:* The Archivist | | patience: `Wait` |
| 40 | *Briefing:* Echoes | Two Wardens on every Station level | `myData.wardens` |

*As built:* `Code/src/scrolls.ts` holds the tutorials; the gates live in `rules.ts` (`monstersFrom`, `cacheDepth`, `gearCacheDepth`, `gearFrom`, `extraStations`, `shopFrom`, `firstWardenDepth`, `waterFrom`, `trapsFrom`, `shrineFrom`, `ventsFrom`, `vaultFrom`, `unknownFrom`, `turretRoomFrom`, `nestFrom`), the monsters' `@depth` lines and the items' `from` depths, and a test checks that no monster arrives above `monstersFrom` and that each one is introduced by a tutorial found on or above its depth. `myData.scrolls` lists the ids of the tutorials unlocked so far and `myData.challenge` names the challenge that starts on this depth. A tutorial unlocks when one of the player's robots reaches its depth: the arena's feed notes it ("Unlocked a tutorial: …") and the arena carries on. The **Tutorials** page keeps every tutorial unlocked so far (in the browser), with the rest locked, in Python or JavaScript. (Scrolls used to pop up and pause the race the first time; tutorials unlock quietly.)

*History:* the first ladder put the gear cache on Depth 2, monsters on Depth 3, Stations and the Foreman on Depth 5, Shops on 7 and Water on 9, so the lessons without monsters had to play in calm dungeons (§11). The second brought one challenge every other level, with monsters on Depth 7 and the first Warden on 10, which gave the early lessons a quiet stretch in the normal dungeon, and calm dungeons were removed. But monsters still ended every early lesson's runs before its own idea could show (§14.2). The lesson ladder (§14.1) spread the gates out: a Station on Depth 3, the Capacitor on 5, Shops from 9, monsters from 16 and Wardens from 20, with a smaller battery, so each lesson meets its own gate first.

### 4.5 Loot by depth

- Each level starts with **1 + 0.7 × (depth − 1)** items (rounded down, at most 12), plus what monsters carry and the supply caches on Depth 5 and 15. A Station level gets half as many (`rules.stationLoot` = 0.5); its layout, rooms and traps are the same as any level's (§16).
- Item worth scales with depth: **worth × (1 + 0.5 × depth)**. A Ruby (25) is worth 38 on Depth 1, 150 on Depth 10, 275 on Depth 20. (0.3 until the balance pass.)
- Deeper levels are more often treasure (20% at Depth 1, rising 3% a level to 80%) and more often the valuable kinds.
- Each band adds new items to the pool (§6), so the best gear is only found deep.

So a robot that reaches Depth 15 finds far more than one that scours Depths 1–5. Wealth follows depth.

## 5. Monsters

### 5.1 Monsters are programs

Every monster type is a program with a `run(my)` function, exactly like a robot. It lives in `Monsters/` as a `.js` file (fast, no Python start-up) with a header of fields:

```javascript
// @name Rust Hound
// @depth 19+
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

*As built (Milestone 3):* monster programs are trusted code from this repository, so they run in the page rather than in a worker: each monster gets its own copy of its program (its own variables) and its own seeded `Math.random`. Monsters and the robot share one clock: before each robot turn, every monster whose turn comes first plays. A library of monster helpers (`goTo`, `wander`, `fleeFrom`, `canShoot`, `friends`, `loudestNoise`, …) keeps the programs short enough to read in the Bestiary. Header fields also include `@pack` (how many appear together), `@weight` (how often the kind is picked) and `@moves never` (shown to robots as `stationary`). The first monster level (Depth 16) has one group of monsters, and every 3 levels deeper adds one more (at most 8), none within 8 steps of the Landing.

The **Bestiary** (a page of its own, in The Library menu) lists every monster your robots have met on any of your expeditions, or have come close to (a robot has reached the level above where it first lives, so a Lesson 5 student can read the Wardens before facing them), with its stats, the depths it appears at, and **its full source code**. Reading the Rust Hound's code and noticing that it gives up after losing the trail for 200 ticks is exactly the kind of insight Descent rewards.

The **Treasury** (also its own page, in The Library menu) does the same for items: every kind of item your robots have spotted, picked up or bought, with its sprite, base worth, bulk, the depths it's found at, what it does (its stats worked out from the item itself, its device effect in words) and whether it is equipped or used. Entries found since the page was last opened are marked New, and a gold dot on the header link says there are some. The expedition notes the kinds it sees (`itemsSeen`); the arena saves them when a race ends, except for watched samples.

**The Library.** The header has four links (Home, Party, Deck, The Dungeon) and **The Library**, a menu of How to play, Tutorials, Bestiary, Treasury, the **Dictionary** (`reference.html`: every action, helper and `myData` field, each field in a table) and For teachers. It opens on hover, or on a click or tap; a gold dot on it means a new tutorial or a new find inside. `tools/pages.js` writes the header, menu script included, on every page.

### 5.2 The roster

Monster behaviours deliberately echo the Advolition samples, so players recognise the patterns they've already fought. This was the design; the as-built stats follow it (the Depths are where each kind arrives now).

| Monster | Depths | Bulk | Armor | Attack | Behaviour (its program) | Echoes |
|---|---|---|---|---|---|---|
| **Rust Mite** | 16+ | 4 | 8 | Kinetic 2, range 1 | Wanders in packs of 3–5. Chases the robot when it sees it within 4 tiles; flees when it's the last one left | — |
| **Sentry Turret** | 16+ | 6 | 40 | Thermal 4, range 8 | Never moves. Scans every turn, shoots what it sees; after a miss, scans again; when hit from out of sight, fires back along the shot's direction | Sentinel |
| **Scavenger** | 17+ | 3 | 15 | none | Picks up items, carries them to its den, and runs from the robot. If it reaches a robot from behind it **snatches** a random unequipped item (`Ability('snatch')`). Killing it drops everything it holds | Pirate |
| **Rust Hound** | 19+ | 3 | 30 | Kinetic 5, range 1 | Hunts by sound: walks to the last noise it heard. Gives up after 200 ticks without a new noise | Bounty Hunter |
| **Leech Drone** | 21+ | 3 | 20 | EM 3, range 5 | Hovers at range. Each hit **drains 50 energy** from the robot. Retreats over water | Ion Gun |
| **Mimic** | 29+ | 5 | 50 | Kinetic 8, range 1 | Sits still and appears in `itemMap` as a treasure. Only reveals itself when the robot steps next to it, or scans it with an Analyzer equipped | — |
| **Brood Mother** | 33+ | 8 | 80 | none | Stays in its nest room and spawns a Rust Mite every 300 ticks while the robot is on the level (max 6 alive) | — |
| **Slag Golem** | 27+ | 9 | 120 | Thermal 9, range 1 | Slow, very tough, immune to Thermal. Guards rooms. Walks over Vents unharmed | Bulwark |
| **Wisp** | 31+ | 2 | 10 | EM 4, range 6 | Cloaked: invisible to scans beyond 2 tiles unless the robot has a Sensor. Hit and run | Sprinter |
| **Archive Spider** | 31+ | 4 | 40 | Kinetic 4 + EM 4 | Lays traps (`Ability('trap')`) on corridors it patrols | — |

Monster stats scale with depth below their first depth: **+5% armor and attack per level below their lowest depth**, so a Rust Hound on Depth 27 is noticeably worse than one on Depth 19.

*As built (Milestone 3)*, the first four monsters had to be weaker than the table above, or no robot got past the first monster levels (Armor only repairs at Stations). The Depths columns below give where each kind arrives now, with the lesson ladder:

| Monster | Depths | Bulk | Armor | Attack | Senses | Notes |
|---|---|---|---|---|---|---|
| Rust Mite | 16+ | 5 | 3 | Kinetic 1, range 1 | sight 4, hearing 5 | Packs of 2–4; chases for 60 ticks what it saw; the last of a pack flees. Drops Scrap (worth 8) |
| Sentry Turret | 16+ | 9 | 24 | Thermal 2, range 7 | sight 7 | Never moves. Aims for one turn, then fires where it saw the robot, so a robot that keeps moving is hard to hit. Fires back where a shot came from |
| Scavenger | 17+ | 3 | 15 | none | sight 6 | Snatches an item from a robot carrying loot, runs, and hoards at its den |
| Rust Hound | 19+ | 5 | 16 | Kinetic 2, range 1 | sight 6, hearing 10 | Follows noises and sightings for 200 ticks. Faster than any robot, so it can't simply be outrun |

*As built (Milestone 5)*, the band monsters, again weaker than the table above and slower firing, so no single kind ends most runs (EM hits slow the robot, so an EM monster that fires faster than every 6 ticks could hold a robot in place):

| Monster | Depths | Bulk | Armor | Attack | Notes |
|---|---|---|---|---|---|
| Leech Drone | 21+ | 6 | 12 | EM 1, range 5 | `@drain 150`: each hit drains 150 energy. Keeps 3–5 tiles away |
| Mimic | 29+ | 5 | 30 | Kinetic 4, range 1 | `@disguise treasure`: on the robot's map it's a treasure, until the robot comes next to it, bumps into it, or scans it with an Analyzer. Never moves |
| Brood Mother | 33+ | 8 | 40 | none | `@where nest`: only in nests (30% of levels from Depth 33). Spawns a Rust Mite every 300 ticks, up to 6 alive |
| Slag Golem | 27+ | 9 | 60 | Thermal 4, range 1 | `@immune thermal`: Blasters and Arc Welders do nothing. Guards its home; chases within 6 tiles of it |
| Wisp | 31+ | 5 | 8 | EM 2, range 6 | `@cloaked`: a scan shows it only within 2 tiles, unless the robot has a Sensor. Fires, then runs for 3 turns |
| Archive Spider | 31+ | 4 | 25 | Kinetic 3 + EM 3, range 1 | Lays up to 4 hidden traps (Snares, Shock Plates) as it patrols: `Ability('trap')` |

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

A noise is reported as `{'pos', 'time', 'loudness'}`, with `pos` rounded to a 3×3 block, so a listener knows roughly, not exactly, where it came from. Robots hear monsters' noises too (`my['noises']`), which lets careful code avoid fights it can't win. Robots don't hear each other, even in a shared dungeon: only monsters' noises are heard, and only a monster's noise wakes a waiting robot. Monsters that hunt by sound (Rust Hound) make **stealth** a real strategy: a light robot that doesn't fire or scan more than it must can slip past.

### 5.4 Traps

Hidden traps look like Floor on the robot's map until detected. A robot with a **Sensor** equipped detects traps within its scan range on every scan; otherwise a trap shows only once it has gone off.

| Trap | Effect |
|---|---|
| Shock Plate | 10 EM damage (20 in water) |
| Alarm | Makes a noise of radius 20 |
| Pit | The robot falls to the level below, takes 10 kinetic damage, and lands at a random floor tile there. A shortcut down, never up |
| Snare | The robot can't move for 100 ticks |

### 5.5 Wardens

Every 5th level from Depth 20 (each one a Station level) has a **Warden** guarding its Drop Shaft: a unique boss with its own program, armour two to three times a band monster's, and a behaviour that tests one skill. The Station itself is outside the Warden's lair, so a robot can always bank and recharge first; to go deeper it must destroy the Warden or slip past it.

| Depth | Warden | The test |
|---|---|---|
| 20 | **The Foreman** | Calls Rust Mites from the walls when hit. Tests target choice: kill the Foreman or the swarm? |
| 25 | **The Teller** | Fights in a flooded vault, drains energy. Tests energy management and fighting off water tiles |
| 30 | **Crucible** | Floods the room with Vent heat in a pattern. Tests reading a pattern and timing moves |
| 35 | **The Archivist** | Cloaked, teleports between three pedestals. Tests memory and the Sensor |
| 40, 45, … | **Echoes** | Stronger copies of earlier Wardens, two at a time |

A Warden always drops a **Warden Core** (treasure, worth 150 × the depth band; *as built*, 500 × the band since playtest 7, §16) and one rare device.

*As built (Milestone 5):* each Warden is a monster program (`Monsters/the-foreman.js`, …) with `@warden` and `@where lair`. Its lair is every tile within 4 steps of the Drop Shaft; the Station is always outside it. Monster programs get `my.shaft`, `my.lair` and `my.pedestals`, and new abilities: `call` and `spawn` (Rust Mites), `flare` (heat on a 3 × 3 patch of the lair), `teleport` (to a pedestal) and `trap`.

| Warden | Depth | Bulk | Armor | Attack | What it does |
|---|---|---|---|---|---|
| The Foreman | 20 | 7 | 60 | Kinetic 4, range 1 | Hit, it calls two Rust Mites (every 80 ticks at most, 4 alive). Fights a robot within 5 steps of the shaft; shot from further off, it hunts the shooter for 60 ticks after the last hit, wherever it is |
| The Teller | 25 | 7 | 50 | EM 2, range 4, drains 200 | Its lair is flooded (70% Water), so its hits do double unless the robot has an Insulated Hull. Fires in volleys of 3, then counts for 4 turns (about 32 ticks) without shooting. Keeps to its vault; shot from beyond its own range, it steps out of the shooter's line of fire (`inSight`) and stays out of the shooter's sight for 150 ticks rather than walking back to its post; hit from beyond its range a second time, or with no cover next to it, it leaves its vault and goes after the shooter until it can shoot back |
| Crucible | 30 | 6 | 90 | Thermal 15, range 1 | Immune to Thermal. Flares heat (20 thermal, `flareDamage`) over a 3 × 3 patch two tiles north, east, south and west of the shaft, in that order, one a turn. Shot from beyond its bite, it leaves the shaft and hunts the shooter for 60 ticks after the last hit, then goes back to the shaft |
| The Archivist | 35 | 6 | 60 | EM 5, range 6 | Cloaked. Teleports between three pedestals every 4 turns, and when hit |
| Echoes | 40, 45, … | | | | Two of the four, picked by the seed, 5% stronger per level below their first depth |

With the lesson ladder (§14.1) the Station levels above Depth 20 are unguarded: the Foreman guards Depth 20, the Teller 25, Crucible 30, the Archivist 35, and two Echoes every 5th level from 40 (`firstWardenDepth`); the Station on Depth 21 has no Warden. The Foreman is the gate between Lesson 4 and Lesson 5, so it was made strong enough that a robot without a plan rarely gets past it: armor 60 and Kinetic 4 (it was armor 30 and Kinetic 2 when it guarded Depth 10). It ends 12 of 20 Lesson 4 runs and 3 of 20 Lesson 5 runs (§14.2). Robots learn who guards a level from `myData.wardens`, and each Warden's `myData.monsters` entry has `warden: true`. Beaten Wardens are listed in the recap.

### 5.6 Dungeon Master mode (later)

Because monsters are just programs with a header, players can write their own and save them as **monster cards**, using the same card format as robot cards. A teacher (or a student) can build a **custom dungeon**: a seed plus a list of monster cards per band. Classes can then run "robot coders vs. monster coders" tournaments.

## 6. Items

All of Advolition's items keep their stats and behaviour. Descent adds **range** to weapons (monsters and robots fight at close quarters underground), an **energy** cost per shot, and a new category, **devices**.

### 6.1 Weapons

"First found" is the first depth where an item can turn up as loot (`from` in `items.ts`). Weapons, shields and Armor aren't loot above Depth 16 (`gearFrom`), except in the Depth 15 supply cache and in Shops.

| Item | Worth | Bulk | Attack | Range | Energy/shot | First found | Notes |
|---|---|---|---|---|---|---|---|
| Blaster | 20 | 2 | Thermal 4 | 8 | 2 | Depth 15 cache; 16 | |
| Railgun | 25 | 4 | Kinetic 6 | 12 | 4 | 16 | Passes through the first monster it hits (hits two in a line) |
| Ion Gun | 15 | 1 | EM 3 | 6 | 1 | 16 | Slows, as in Advolition |
| Drill | 12 | 3 | Kinetic 5 | 1 | 1 | not built | Clears Rubble; ×2 damage vs. Turrets and Golems |
| Arc Welder | 30 | 2 | Thermal 7 | 2 | 3 | 21 | |
| Pulse Cannon | 45 | 5 | Kinetic 6 + EM 4 | 8 | 6 | 26 | |
| Plasma Lance | 60 | 3 | Thermal 10 | 10 | 5 | 31 | |

### 6.2 Defence

| Item | Worth | Bulk | Effect | First found |
|---|---|---|---|---|
| Armor | 6 | 2 | 60 armor | Depth 15 cache; 16 |
| Thermal / Kinetic / EM Shield | 8 | 1 | As in Advolition | Kinetic in the Depth 15 cache; 16 |
| Heavy Plating | 15 | 4 | 140 armor | 21 |
| Reactive Armor | 30 | 2 | 80 armor; the first hit each 100 ticks is halved | 26 |
| Insulated Hull | 20 | 1 | Immune to Water's EM penalty and to Shock Plates | 21 |

### 6.3 Devices

Devices are the new category. **Passive** devices work while equipped (they take an equip slot, like any item). **Active** devices are used with the new action `Use(item, target=None)`, which takes the robot's action time; consumables are used up.

| Device | Kind | Worth | Bulk | Effect | First found |
|---|---|---|---|---|---|
| Scanner | Passive | 10 | 3 | Scan range 6; senses the 8 tiles around the robot | Start |
| Long-range Scanner | Passive | 40 | 3 | Scan range 9 | 11 |
| Deep Scanner | Passive | 90 | 3 | Scan range 12 | 27 |
| Sensor | Passive | 18 | 1 | Scans also detect traps and cloaked monsters | 25 |
| Capacitor | Passive | 25 | 2 | Max energy +4,000 | Depth 5 cache; 5 |
| Cargo Rack | Passive | 15 | 2 | Max items carried +4 | 2 |
| Servo Pack | Passive | 35 | 1 | Action time −2 (minimum 3) | 23 |
| Muffler | Passive | 20 | 1 | Halves the noise of moves and attacks | 23 |
| Analyzer | Passive | 25 | 1 | Scans reveal Mimics, and identify Unknown Devices in range (§6.4) | 29 |
| Battery Cell | Consumable | 10 | 1 | Restores 6,000 energy | 1 |
| Repair Kit | Consumable | 12 | 1 | Restores 60 armor to the most worn Armor | 1 |
| Keycard | Consumable | 5 | 0 | Opens one Locked Door | 29 |
| Mine | Consumable | 8 | 1 | `Use('Mine')` drops it here; the next monster to step on it takes 20 kinetic damage | 23 |
| Decoy | Consumable | 10 | 1 | `Use('Decoy', pos)`: makes a noise of radius 15 at `pos` (within 8 tiles) | 23 |
| Sonar | Consumable | 15 | 1 | Shows every monster on the level, where it is now (*as built*: Sonar finds monsters, not the layout) | 23 |
| EMP Charge | Consumable | 20 | 1 | 12 EM damage to every monster within 3 tiles, and stops each one's current action | 21 |
| Cargo Beacon | Consumable | 60 | 1 | Sends every unequipped item to the vault from anywhere, after 60 ticks of charging during which the robot can't act. Banking without a Station | 16 (rare) |
| Grapple | Active | 25 | 2 | `Use('Grapple', pos)`: jumps to a tile up to 5 away in line of sight, over Water and traps. 30 energy | 25 |

### 6.4 Unknown devices

From Depth 29 down, some devices are found **unidentified**: their name is `Unknown Device`, and their `stats` are hidden (all zeros). A robot learns what one is by:
- equipping or using it (risky: see below), or
- scanning it with an **Analyzer** equipped, or
- standing on a Station, which identifies everything the robot carries.

*As built (Milestone 4):* an Unknown Device shows its worth and bulk (what the cargo lift would credit, and what it weighs), but nothing else. 40% of the devices found from Depth 29 are unknown. A faulty consumable fizzles when used. Heavy Plating and Reactive Armor are built; the Insulated Hull came with Water (Milestone 5).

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
| Warden Core | 500 × band | 3 | Wardens only |

*As built (Milestone 5):* the Arc Welder, Pulse Cannon and Plasma Lance are built as in §6.1; so is the Insulated Hull (no extra EM damage in Water, and Shock Plates do nothing). Each band's two treasures are found only in that band (and in The Deep). The Warden Core is worth exactly 150 × the band, not scaled by depth (500 × the band since playtest 7, `rules.wardenCoreWorth`: §16). The Drill is not built yet.

Heavy, valuable treasure bites twice in Descent: it slows the robot (as in Advolition) *and* drains the battery faster on every step to the next Station. `time_for_trip`'s `extra_bulk` idea carries straight over to energy (`can_afford`, §8.4).

## 7. Fighting

Combat uses Advolition's rules unchanged (§ "Fighting" in its README): per-element attack and shield, shields block at most half of each element, armor absorbs damage of every element, EM slows. Changes:

- **Range and energy.** Each weapon has a range (Blaster 8, Railgun 12, Ion Gun 6; distances are straight-line) and an energy cost per shot (2, 4, 1). `Attack(target)` fires every equipped weapon that reaches the target, and only those cost energy; beyond every weapon's range it fails with `out of range`. A shot needs a clear line. A Railgun shot goes on through its target to the next monster in line.
- **Being shot reveals the shooter.** A robot always learns where a shot came from (`my.lastHit`), and the shooter appears in `my.monsters`. Monsters learn the same.
- **Robots start with only a Scanner** (equipped). *As built (gear):* two supply caches lie in Landing rooms: a Capacitor on Depth 5, and a Blaster, Armor and a Kinetic Shield on Depth 15, a level before monsters arrive (the combat cache was on Depth 2, then 6, as the ladder moved). A robot must find (Scan), take and equip them (`fetch_gear`, `gear_up`); one that skips the combat cache meets monsters unarmed, and its end-of-run tip says so. The Gear tutorial (Depth 5) and Lesson 2 teach this; the Monsters tutorial (Depth 15) and Lesson 4 use the combat cache, which `fetch_gear` already takes.
- *As built (playtest fixes, after the gear change):* robots that dropped their Scanner went 0.5–1.4 levels deeper, because a robot without one still felt the 8 tiles around it after every step, and the helpers path through unknown tiles: it groped its way down without paying for scans or the Scanner's 3 bulk. Sensing the tiles around the robot is now the Scanner's job: without one equipped, the robot learns a tile only by bumping into it. The Scanner can still be unequipped, dropped or sold, and two better ones (Long-range Scanner, range 9, from Depth 11; Deep Scanner, range 12, from Depth 27) are found as loot and in Shops; `gear_up` equips the best one carried. `goTo` only ever returns one `Move` (one step; the program decides again every turn). Robots used to walk into a Rust Mite thousands of times until the battery ran flat: now 100 bumps into monsters in a row end the expedition (at first as a stopped program; now as **Stuck**, §3.1), and the tip names the monster and suggests `defend` or `Attack`. `canHit` counts unseen tiles as possible walls. Station repair carries leftover ticks over, so short actions repair too. A shared dungeon's supply caches hold one copy of each item for every robot (and, since the scoring change in §16, each robot can take only one copy of each: §11). `gear_up` unequips a lower-priority item to make room. Python players see Python names in tutorials and end-of-run tips.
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
| `Wait(ticks)` | Do nothing for 1–500 ticks, quietly, at 1 energy per 10 ticks (on a Station, it recharges instead, from the Station's reserve, §3.2). Woken early if hit or if it hears a monster's noise within 4 tiles |

`Move`, `Scan`, `Take`, `Drop`, `Equip`, `Unequip`, `Attack` and `Say` are unchanged, except that `Attack` on Rubble with a Drill digs it.

### 8.3 What's new in `my`

| Field | Type | Description |
|---|---|---|
| `depth` | number | The current level |
| `deepest` | number | The deepest level reached (the same as `depth`, since there's no way up) |
| `energy`, `maxEnergy` | number | Battery level and capacity |
| `drain` | number | Depth pressure on this level: how many times as much energy each action costs |
| `gameTime` | number | Ticks left on the expedition clock (counts down, as in Advolition). Ticks since an event = `event.time - my.gameTime` (`lastHit.time`, `noises[i].time`) |
| `tileMap`, `itemMap`, `scanTime` | as Advolition | For the current level. `tileMap` is -1 where the robot knows nothing; `itemMap` is empty and `scanTime` is -1 until a tile is scanned |
| `landing`, `shaft`, `station`, `shop` | Vector or None | On the current level: `None` until the robot has seen it (and on levels without one) |
| `lastScanPos` | Vector or None | Where the robot last scanned on this level |
| `nextStation` | number | The depth of the next Station the robot hasn't visited, at or below this level |
| `hasStation`, `hasShop` | boolean | This level has a Station (Depth 3, every 5th level and 21) / a Shop |
| `stationCharge` | number | What this level's Station still holds for this robot: one full battery (`maxEnergy` × `rules.stationFills`) less what it has drawn, used up by charging and repairs; 0 on levels without a Station (§3.2) |
| `vault` | Item[] | Items banked so far |
| `monsterMap[x][y]` | number | ID of the monster last seen at x, y, or -1 |
| `monsters[n]` | MonsterData | The monsters the robot has seen on this level: `id`, `name`, `pos`, `stats`, `isAlive`, `stationary`, `lastSeen` (where and when it last saw them) |
| `noises` | Noise[] | Noises heard in the last 500 ticks, newest first: `pos` (rounded), `time`, `loudness` |
| `lastHit` | object or None | The last time the robot was hit: `time`, `attackerID`, `kind`, `from`, `direction`, `damage` |
| `lastScanTime` | number | When the robot last scanned on this level (game time), or -1 |
| `rules` | object | The game's settings: `maxEnergy`, `scanEnergy`, `stationEvery`, `stationCharge`, `stationFills`, `depthScore`, `wardenBonus`, `waitEnergy`, `typicalCrossing`, `depthWorthBonus`, … |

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
| `look_around(my, every=80)` | Scans if it hasn't for `every` ticks (and never more than one turn in three, however heavy the robot) |
| `danger_map(my)` | The tiles known monsters can hit. `find_path` and `go_to` walk around them (each such step counts as 8) and around monsters |
| `heard(my, within_ticks=200)` | Recent noises, nearest first |
| `bestiary(name)` | A monster type's header fields (not built yet: `my.monsters` gives each monster's stats) |
| `is_trap(my, x, y)` | `True` for a detected trap (Milestone 4) |

`find_items` and `best_item` gain `affordable=True`, which leaves out items the robot can't fetch and still reach the next Station.

### 8.5 One-line steps

| Step | What it does |
|---|---|
| `gear_up(my)` | Equips the best Scanner, the Capacitor, Armor, Blaster, Railgun and Kinetic Shield, if carried and not equipped (5 slots: it unequips a later one to make room) |
| `fetch_gear(my)` | Goes to and takes the cache gear (Capacitor, Blaster, Armor, Kinetic Shield) it has seen within 20 steps and doesn't carry yet |
| `scan_when_useful(my, min_unseen=4)` | Scans if the robot hasn't scanned from here and enough unseen ground is in range |
| `bank(my)` | On a Station with loot: `Send`s it, one item a turn |
| `recharge(my, up_to=None)` | On a Station below `up_to` energy (default: full): `Wait`s to charge. Stops when the Station has no charge left for the robot |
| `pick_up_here(my, min_worth=1)` | Takes the most valuable item here worth at least `min_worth`, if there's room |
| `head_down(my)` | Goes to this level's Station if it has one the robot hasn't visited yet, else to the shaft and `Descend()`s; explores to find them if they aren't known yet. Always returns an action |
| `use_when_needed(my)` | Uses a Repair Kit at half armor; a Battery Cell when at least 80% of its charge (or of the whole battery, if smaller) fits and the energy left won't reach the next Station with the margin (1.3); an EMP Charge when two or more monsters are close (Milestone 4). (The Battery Cell rule used to need more room than a 4,500 battery has, so it never used one before the Capacitor) |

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
- **Descent score** = Wealth + 10 × Depth² (`rules.depthScore`) + 2,000 for each Warden the robot gets past (`rules.wardenBonus`). A Warden counts as passed once the robot has stood on a Station below it: the deepest Station it has stood on decides, so the Station on Depth 21 counts The Foreman, the one on 30 The Teller too. The square makes each level worth more than the last: Depth 10 is worth 1,000, Depth 20 is worth 4,000, Depth 25 is worth 6,250, plus 2,000 once the robot has stood on the Station on 21 or 25. The Warden bonus came after playtest 6, and its Station rule after playtest 7 (§16). Since loot is worth more deeper down too, a robot can't lead by being careful in the shallows. (Draft 2 had 25 × Depth², and Milestone 1 showed that this made banking almost worthless next to depth, so a robot that never picked anything up won; it was 10 × Depth² until the balance pass, 4 × Depth² from then until a playtest showed looting beating depth, and 10 × Depth² again since, §16.)

Measured in Milestone 1 (no monsters, the old battery, 10 × Depth²):

| Expedition | Wealth | Depth | Score |
|---|---|---|---|
| First Steps sample: walks to every shaft, picks up nothing (Milestone 1 average) | 0 | 30 | 9,191 |
| Diver sample: grabs loot on Station levels only | 2,355 | 29 | 10,724 |
| Delver sample: searches each Station level while it can afford to | 3,861 | 29 | 12,221 |
| Collects on every level, carrying loot through several levels before banking | ~1,500 | 18 | ~4,900 |

The **expedition recap** after every run tells the story, in the spirit of Advolition's Test against report: how it ended ("Stranded on Depth 4, 3 levels short of a Station, carrying 240 worth"), how much energy went on walking, scanning, waiting and fighting, the loot it saw and left behind, and a tip that points at the biggest problem and the lesson that fixes it ("Ran flat between Stations: use `should_move_on` to stop exploring sooner").

## 10. Seeds

Every expedition is generated from a **seed**.
- The workshop calls it the **Dungeon**: the dungeon's name is its seed.
- **Random** is the default: an empty box makes a new dungeon on every launch, and the dice button next to the box fills in a random name that is easy to say and remember, an adjective, a thing and a place, such as "Sunken Copper Crypt" (`randomSeedText`, 27,000 of them).
- **Typed in**: any word, phrase or number, such as `Ember Falls` or `42`. Only its letters and digits count, in lower case (`seedKey` in `seed.ts`), so "Ember Falls!", `ember-falls` and `emberfalls` are the same dungeon. The same seed always makes the same dungeon, on any computer, and the same robot in it always does the same: levels, monsters and the robot's own `Math.random` all come from it.
- The arena and the results always show the dungeon's name ("… wins in Sunken Copper Crypt"), and the page address carries it (`?dungeon=Ember Falls`; older links with `?seed=` still work), so a player can share a dungeon, replay a run (**Again in the same dungeon**), or go down it with a friend's robot.

Each level is generated from the seed and its depth alone, so it doesn't change when the robot's code does. That's what makes comparing two versions of a robot on the same seed fair.

## 11. Modes

| Mode | Robots | Dungeon | Use |
|---|---|---|---|
| **Alone** | 1 | One seed | Learning, the lessons, testing a change |
| **Team** | 2–4 | One seed, all robots in **one** dungeon: one map, calls, a radio and one score | The main game: cards with different jobs, by different people |

There's nothing to choose: the number of robots in the party decides. Every dungeon has its monsters and traps at their depths.

There are no upgrades bought between expeditions. **Robots go deeper by getting better code**, so every result says something about the program.

*As built (Milestone 6):* a `World` holds a dungeon's floors (each depth's level, monsters, noises and shots) and its robots. In a World with several robots, the robots and every monster on an occupied floor take turns on one clock (`World.step()`); a floor nobody is on stands still until a robot arrives. Robots can share a tile (so a Station or Shop never jams); monsters see, chase, shoot and rob whichever robot they see (`my.robots` for monsters, `my.robot` the nearest). Robots see each other by scanning or next to each other (`myData.robots[i]`, `otherRobots`, `myData.shared`), but don't hear each other (only monsters' noises are heard). Robots can't shoot each other: their shots pass over other robots. A destroyed or stranded robot's carried loot stays on its tile, for anyone to take.

*As built (teams):* the page makes a `World` with two or more robots a team (`World.team`). Four things change from a shared dungeon. *One map:* each floor holds a `chart` (tiles, items, when each tile was seen, traps and monsters found) that every robot on it reads and adds to, and that stays for robots that arrive later. Teammates know all about each other (below). *Calls:* see below. *Radio:* `Say` reaches every teammate on any level (`myData.messages`, the last 50; `radio()`), takes one tick, costs no energy and doesn't wake a waiting robot. *One score:* the loot all robots banked + 10 × the deepest robot's depth² + 2,000 for each Warden level a robot got past, so depth and Wardens count once. Supply caches still hold one copy for each robot. A team run doesn't set the records on robots' cards. *The sample team* is in `Samples/team` (Scout, Fighter, Hauler, Supplier, in both languages).

*As built (calls to the team):* robots written by strangers need to share a language, so the requests are built in rather than agreed by `Say`: `heal(pos, priority)`, `charge(pos, priority)`, `attack(pos, priority)` and `scout(pos, priority)`. Each makes a `Call` action (one tick, no energy). The `World` keeps one standing call of each kind for each robot, shown as a flag on that robot (`flags`), and drops it when it's met (armor full, battery at 80%, the monster destroyed), when the robot leaves the level or is lost, or after 1,500 ticks (`callMemory`), so cards needn't track any of that. A call returns null when it already stands or there's nothing to ask for. An `attack` near a known monster is about that monster and follows where it was last seen; at the robot's own tile it's a place to gather. Two rules make the calls answerable: a Repair Kit or Battery Cell can be used on a teammate within a tile, and a team's robots may wait on a Station that has no charge left for them. `askForHelp`, `helpTeam` and `attackTogether` do the usual asking and answering in one line each.

On 40 dungeons (`fresh-1` to `fresh-40`) the sample team scores 18,348 ± 765, and 15,644 ± 699 when nobody hears the calls. Three samples not written for a team (Lesson 5, Delver, Sneak) score 10,658 ± 526, and 12,169 ± 516 with `askForHelp(myData) || helpTeam(myData)` added before `headDown`: 1,511 ± 443 more, dungeon by dungeon. About 1 call for a charge in 12 is answered with a cell, since few robots carry a spare.

*As built (teammates see each other):* `myData.teammates` holds, for every other robot in the team and on any level, all it knows of itself (stats, items, energy, last hit) with its depth, battery size, credits and Station charge; those on the same level are in `robots` too. An Unknown Device stays unknown to everyone. `teammates()` lists the ones still going, with their `needs`; `needsOf` gives a robot's need of each kind (`heal`, `charge`, `attack`, `scout`) as a priority from 0 to 3, from its flags and from what its armor and energy show; `triage()` puts every teammate's needs in one list, by urgency and then distance, and is what `helpTeam` works through; `asTeammate` gives a teammate's own `myData`, so every helper works from its side. Waiting for a Scout comes last in `helpTeam`: ranked by urgency alone, robots waited for the map of a Scout that was running flat beside them. Rivals in a shared dungeon still see only what a scan shows.

On the same 40 dungeons, Lesson 5, Delver and Sneak with only `helpTeam` (nobody ever calls) score 11,164 ± 482, against 10,658 ± 526 before: 506 ± 370 more, dungeon by dungeon, so not a clear gain, though 36 repairs and charges are now given where none were. Teams that also call score the same as before (12,142 and, for the sample team, 18,504). Spare kits and cells, not knowing who needs them, are what's scarce.

*As built (the Supplier):* the fourth sample card holds three Battery Cells, picked up or bought with its cheapest loot, and brings one to the teammate with the smallest share of the energy it needs. On 40 dungeons the cards weren't tuned on (`fresh-1` to `fresh-40`), Scout, Fighter and Hauler score 18,925 ± 634, and 22,492 ± 949 with the Supplier: 3,567 ± 893 more, dungeon by dungeon. Robots get a cell 137 times instead of 72. A second Hauler instead of the Supplier scores 25,433 ± 1,032, which is 2,941 ± 1,000 more: the Supplier's gain is mostly the loot it banks itself (3,907), and the deepest robot gets hardly deeper (24.6 against 24.4). Bag space is the price of supplies: with four cells and a kit it banked almost nothing. Now and then a robot ends stuck behind a monster in a corridor. Three samples not written for a team score 12,786 ± 573 with the two helpers added (measured just before `askForHelp` stopped waiting where nobody has a cell).

*As built (the Scout gets energy first):* the Scout used to go down a shaft nearly flat while teammates one level up, out of reach for good, held cells. Now, at the shaft with less than 1.5 times the energy it needs and room for half a cell, it goes back to the Station if that has charge left, or calls for a charge and waits up to 1,500 ticks if a teammate on the level or above has a cell. On the same 40 dungeons it gets to Depth 22.7 on average instead of 21.9, and ends by Depth 21 in 11 of them instead of 18. The team score doesn't show it (22,492 against 23,211 with the old Scout, 719 ± 804 less, dungeon by dungeon, which could be chance): depth counts once, for the deepest robot, and the cells it uses are cells the others don't have. It still ends by running flat in 27 of the 40, mostly deeper, since from Depth 21 the next Station takes more than a full battery.

*As built (Twin Doors):* from Depth 6 (`twinFrom`), half the levels of a team's dungeon that have a suitable room (`twinChance`) get a treasure room behind a Twin Door `&`. The door opens for good when two robots of the team stand next to it at the same time; no key, no action. The team then sees what's inside: 3 + depth ÷ 10 treasures, each the better of two. The room has one door, and closing it cuts off nothing else, so the way down, the Station, the Shop and every Keycard stay in reach. It's added to the finished level with its own random numbers, and only for a team of two or more, so every other dungeon is exactly as it was. The fifth call, `unlock(pos)`, asks for a second robot; it stands until the door opens, so a robot waits there at most once. `openTwinDoor` calls, walks and waits (200 ticks if nobody answers, 800 at most), and `helpTeam` answers. The Hauler and Supplier look for doors and the others answer. On `fresh-1` to `fresh-40` the four open 27 of them and score 22,353 ± 859, against 21,896 ± 980 in the same dungeons when they ignore the doors: 458 ± 955 more, dungeon by dungeon, so no clear gain yet. With a second Hauler instead of the Supplier: 28 doors, 25,448 ± 1,141. Three robots without the Supplier: 12 doors, 18,158 ± 757. Being choosy matters: on 16 tuning dungeons, a margin of 0.8 opened 21 doors and scored 1,140 ± 1,928 less than ignoring them, and the usual 1.3 opened 9 and scored 2,118 ± 814 more, a gain the 40 dungeons didn't confirm. A vault is worth about 900 at Depth 6 and 5,000 at Depth 22, but deep down energy decides which detours a robot can make.

*As built (one supply-cache copy per robot, after a playtest):* the supply caches (the Capacitor on Depth 5; the Blaster, Armor and Kinetic Shield on Depth 15) hold one copy of each item for each robot in a shared dungeon, but any robot used to be able to take every copy: in a playtest, Sneak took all three Capacitors and left Lesson 5 stranded on Depth 7. Now each robot takes one copy of each item. Once it has, it no longer sees the other copies, and `Take` on one fails with "the supply cache holds one Capacitor for each robot, and this robot has taken its own".

*As built (teams are the game, not an option):* there used to be three ways for several robots to play, chosen with two checkboxes next to Launch: each in its own copy of the dungeon (the usual way), **Share one dungeon** (competing) and **Expedition team**. The checkboxes are gone, and two or more robots are always a team; old links with `&together=1` or `&team=1` still open, and the choice in them is ignored. The engine still plays competing robots in one dungeon (a `World` without `team`), for the tests. Side by side was also how two versions of a robot were compared, so the results now list the **Runs in this dungeon** since the page opened, best first: the last eight different line-ups, with depth, banked loot and score. **Watch a descent** shows the sample team.

*History:* until the workshop was simplified, there were more modes. **Race** gave each robot its own copy of the seed's dungeon, side by side, and **Play: Race or Shared** chose between that and a shared dungeon. **Trials** (Advolition's Test against) ran a robot on 10 or 50 seeds made from a trial phrase and compared it seed by seed with its previous version ("a clear improvement", "clearly worse", "no clear difference yet"), with **Watch** to replay a seed. The **Class tournament** ran every robot loaded from files or cards on 10, 25 or 50 seeds and ranked them by average score ± its uncertainty, with CSV downloads. And any of these could be played in a **calm dungeon**, with no monsters or traps, for Lessons 0–4. All of them were removed to keep the workshop small: the challenge ladder (§4.4) gives the early lessons a quiet stretch in the normal dungeon, and a robot is compared with its old version, or with classmates' robots, by launching them side by side on the same seed (§11.2). For a while after that, two or more robots always shared one dungeon; separate copies came back as the default after a playtest (§11.2).

### 11.1 The arena

The arena shows the dungeon as the robots know it, with a depth gauge and energy bar for each, and a leaderboard above (depth, wealth, score, status). Robots that are destroyed or stranded stay on the leaderboard with how they ended. The launch finishes when the last robot's expedition ends, or the clock runs out, and the results show the score and what each robot did, with a recap and a tip for each.

### 11.2 Comparing versions, and class competitions

To test a change, a player launches the robot alone, changes it, and launches it again on the same seed. The same robot on the same seed always does the same, so a difference in score comes from the code alone, and the results list both under **Runs in this dungeon**. A seed is any word. One seed is still one dungeon, so trying a few seeds is the way to tell a real improvement from a change that only helps on that seed.

For a class competition, a teacher launches each student's robot alone on the same seeds and adds up the scores, or has groups play as teams.

*Why versions are compared one after the other:* while two or more robots always shared one dungeon, comparing two versions was mostly luck. In a playtest, two identical copies of one lesson robot did not tie: slot 1 "won" 13 of 20 seeds. A change that did nothing "won" 15–5, reversing the slot order changed a class heat's winner, and robots gained from others drawing fire and dropping loot. Telling two versions apart took about 30 seeds. So for a while each robot got its own copy of the dungeon by default. Launching the versions one after the other, each alone, is as exact, and a few seeds are enough to check a difference.

## 12. Watching an expedition

- **The level map**, as it really is, with the robot, every monster (in a colour per type), items (treasure with the gold diamond), noises as fading rings, and shots. Tiles the robot hasn't scanned are dimmed, so a spectator sees what the robot knows. The map always draws the robot's route and note, and each monster's plan too, and names what the robot knows of: the Station, the Shop, and each pile of loot (its most valuable item, and how many more lie there); a label that would cover another is left out.
- **The depth gauge**, down the side: every level reached, with Stations marked, and the robot's position.
- **The robot panel**: energy bar with a marker for `energy_to_station` (when the bar's end gets close to the marker, the robot is cutting it fine), armor, load and speed, carried worth, vault, equipment, and its log.
- **The feed**: new depths, banks, finds over 100 worth, kills, near misses ("Reached the Station with 140 energy to spare"), and how it ended.
- **Speed** (0.05× to 200×, and Max; it starts at 1×; all the way left pauses) and **Stop**. The race waits while another screen is shown; the header goes back to the Party. (A Pause button, a Back to the workshop button, Skip to next level, Show plans and Show labels boxes and a Copy link button were taken out to keep the controls simple.)

## 13. Cards

**The Deck and the Party** (as in Frontiers, whose Deck page fills a Colony). The **Deck** is where cards are chosen: shelves (My cards, Team roles, All-rounders, Lessons), a search, and Add to party. The **Party** is the one to four cards that go down together, with the dungeon box and Launch. The **workshop** is no longer a page of its own in the header: it opens to edit one card of the party. The point is that players think in cards and teams first, and in code when they want to change a card. Two differences from Frontiers: a party can hold two of the same card (a second Hauler did well in tests), and edits are kept as they're typed, with Undo changes, rather than by Save and Cancel. My cards is kept in the browser (`descent.myCards`), and a party can be saved as a `.party.json` file.

Robot cards work as in Advolition (same format, so the same encoder and decoder): the back carries the complete code. Descent cards add a **record line** on the front: the robot's best result and the seed it was on, such as `Depth 14 · 3,120 banked · seed ember-falls`. Because the seed and the code are both on the card, anyone can load it and replay the exact run, or launch their own robot beside it.

*As built (Cards):* `cards.ts` is Advolition's, with Descent's own header in the strip (`DSC` instead of `ADV`), so each game recognises the other's cards: an Advolition card loaded in Descent is refused with a message saying where it plays. Each card in the party has **Save card**, which downloads the card as a PNG, and **Load cards…** on the Party page (**Load card** in the workshop) reads card images (PNG or JPEG, resized, or the back alone). Cards are how students hand in work (the **Save file** and **Load file** buttons for `.py` and `.js` files were removed with the workshop's other extras). The front shows the robot's `@name`, its portrait, traits (its `@traits`, or guessed from the helpers it uses: Trader, Vault Breaker, Quartermaster, Fighter, Banker, Collector, Recharger, Explorer, Delver), its `@description`, `@designer` and `@version`, and the record line: the best expedition, by score, this exact code has played in the arena in this browser (editing the code starts a new record). Cards saved when calm dungeons existed may say *(calm)* on the record line. Sample cards for the lessons and sample robots are in `Samples/cards`; they have no record line, since they haven't played yet. `node tools/cards-test.js` checks every sample round trip (PNG, JPEG, half size, back only) and uses the Party, Deck and workshop pages as a player would.

## 14. Lessons

As Advolition's, each lesson is a complete robot that adds one idea, in Python and JavaScript (`Samples/lessons/`).

| Lesson | The new skill | Key helpers |
|---|---|---|
| 0. First steps | Explore until you've seen the shaft, then go there and down | `explore`, `go_to`, `Descend` |
| 1. Recharger | Find this level's Station and charge there (Depth 3, then every 5th level, and 21) | `on_station`, `Wait`, `my.nextStation`, `my.station` |
| 2. Outfitter | Find, take and equip the Capacitor in the Depth 5 cache | `fetch_gear`, `gear_up`, `head_down` |
| 3. Trader | Shops: collect loot on Shop levels, sell it, buy Battery Cells and use them when low | `my.hasShop`, `visit_shop` (with `keep_best`), `pick_up_here`, `best_item`, `use_when_needed`, `Send` |
| 4. Survivor | Monsters: take the combat cache on Depth 15, fight what it would beat, flee the rest, listen | `known_monsters`, `threat`, `defend`, `flee`, `heard`, `look_around` |
| 5. Warden-breaker | Wardens: Station first, the right shield for each Warden, fight only one it would beat, else slip past; Repair Kits | `my.wardens`, `monster.warden`, `Equip`/`Unequip`, `threat` with a margin, `Use('Repair Kit')` |

Each lesson ends with a TRY THIS list, and the teacher pack (`Teachers/`) follows Advolition's layout, with an answer key measured on 20 seeds.

### 14.1 The ladder

The lessons and the dungeon are built together, as a ladder:

- **Every lesson gets past one new gate.** Each lesson's new skill is exactly what the previous lesson lacks to get further, and without it the robot stops at that gate: Lesson 0 never recharges, so its battery runs flat around Depth 5–6; Lesson 1 charges, but its 4,500 battery doesn't reach from the Station on 5 to the one on 10; Lesson 2's Capacitor (8,500) reaches 10 but not 15; Lesson 3's Battery Cells cross that stretch, but it has no answer to the monsters on Depth 16; Lesson 4 fights and flees, but The Foreman on Depth 20 stops it; Lesson 5 has a plan for Wardens.
- **Each new depth unlocks the next tutorial.** The gates are where the tutorials are (§4.4): a student whose robot gets one gate further finds the tutorial for what comes next on the Tutorials page.
- **The lessons are cumulative.** Each lesson is the one before it plus one skill, so a student reads only what is new.
- **Same dungeon, same starting kit.** Every lesson plays the normal dungeon (no calm or special dungeons), with the same battery and the same Scanner; only the code differs. That is why a lesson's result can be compared with the one before it, seed for seed.

The gates are set in `rules.ts` (`maxEnergy`, `extraStations`, `cacheDepth`, `shopFrom`, `gearCacheDepth`, `gearFrom`, `monstersFrom`, `firstWardenDepth`, `depthDrain`) and in the monsters' `@depth` lines.

### 14.2 Measured

On 20 seeds (`trial-1` to `trial-20`), headless, alone, score = banked + 10 × depth² + 2,000 for each Warden passed (once the robot has stood on a Station below it). These seeds' dungeons changed when seeds stopped counting capitals, spaces and punctuation (after playtest 7), so these numbers were all measured again then:

| Robot | Average depth | Median | Average banked | Average score | What usually ends it |
|---|---|---|---|---|---|
| Lesson 0. First steps | 5.6 | 6 | 0 | 319 | Battery flat around Depth 5–6 (it never recharges) |
| Lesson 1. Recharger | 8.9 | 9 | 0 | 814 | Flat between the Stations on 5 and 10 |
| Lesson 2. Outfitter | 14.1 | 15 | 0 | 2,065 | Flat between the Stations on 10 and 15 |
| Lesson 3. Trader | 17.0 | 17.5 | 0 | 2,981 | The first monsters on Depth 16–19: it has no answer, so it ends Stuck behind a Rust Mite, a Sentry Turret or a Rust Hound (12 of 20 runs) or destroyed (6) |
| Lesson 4. Survivor | 18.8 | 20 | 0 | 3,756 | The Foreman on Depth 20 (12 of 20 runs) |
| Lesson 5. Warden-breaker | 20.9 | 20.5 | 100 | 5,501 | Past the Foreman to the Station on 21 in 8 of 20 runs (3 past The Teller too, but none reaches the Station on 30), banking the Foreman's Warden Core on 4; then stranded (4) or destroyed (4) on Depth 22–30; The Foreman ends 3 (measured again after playtest 11) |
| Sneak | 16.3 | 18 | 1,175 | 3,983 | Stranded (18 of 20); The Foreman 2 |
| Delver | 15.3 | 16.5 | 715 | 3,434 | Mostly stranded; a few Rust Mites, a Sentry Turret, a Rust Hound and The Foreman |
| Diver | 13.9 | 15 | 401 | 2,438 | Stranded |
| Brawler | 14.9 | 17.5 | 914 | 3,373 | Stranded |
| First Steps (sample) | 14.2 | 15 | 0 | 2,100 | Stranded |
| A playtester's Station looter (playtest 6) | 19.3 | 20 | 5,031 | 9,186 | Stranded (13 of 20); The Foreman 7 |

A few seeds end the lessons early whatever they do (`trial-3` on Depth 9 from Lesson 3 up, `trial-9` on Depth 9 from Lesson 2 up), because those levels take unusually long to explore. The lessons bank no loot: the Trader and the lessons after it sell all their loot at Shops, so a lesson's score is its depth, with the Warden bonus once it reaches the Station on 21, and for Lesson 5 the Warden Core it picks up when it beats The Foreman (since playtest 8; Lesson 3's and Lesson 5's TRY THIS ask students to keep and bank their best item). Every lesson's charging line checks `stationCharge > 0`; without that check, Lesson 2 would end "Stopped" on 2 seeds (`trial-1`, `trial-13`): it charges to full, crosses the Station again while exploring for the shaft, and waits to top up on a Station that has no charge left for it (§3.2). Under the earlier rules (a Station held 10,000, full loot on Station levels, 4 × depth²) Lesson 2 reached 13.5 and Lesson 5 19.9, and the looter scored 9,865 (8,246 banked) against Lesson 5's 1,660, six times as much; now it scores about 1.7 times as much (9,186 against 5,501), and its banked wealth is about half its score (§16).

*As built (a banking setting, after playtest 6):* Lesson 3's TRY THIS used to say "keep its most valuable item (add it to the keep list) and bank it". A playtester added the item to `HANDY` and banked nothing: `HANDY` items are kept for the robot's own use, never sold and never banked. Lessons 3 and 5 now have a setting, `BANK_BEST` (0 in the lesson): how many of its most valuable loot items `keep_list` holds back from the Shop, for `bank_loot` to send up at the next Station (since playtest 7, `visit_shop`'s `keep_best` argument does it: §16). `BANK_BEST = 0` plays exactly as before; `BANK_BEST = 1` scores 3,421 in Lesson 3 (depth 15.4, 949 banked) and 4,282 in Lesson 5 (depth 17.4, 1,082 banked), the numbers the old hand-written version gave. In the same pass, Lesson 5 stopped fleeing back and forth in front of a Warden before it had found that level's Station (it explores, and shoots a Warden in its way): the same scores on the 20 seeds, but one run now ends at a Sentry Turret instead of The Foreman, so The Foreman ends 1 run instead of 2.

*As built (recommended class seeds, after a teacher's playtest):* a teacher's three-seed worksheets misled: on some seeds every lesson from 2 or 3 up ends on the same early depth (`trial-5`, `trial-11` and `maya1` on Depth 9, `trial-12` on 10, `period3` at a Sentry Turret on 16), and on their seeds `period1` … `period8` Lesson 5 reached the same depth as Lesson 4 on 7 of 8. Lesson 5 gains only where Lesson 4 is stopped at The Foreman (11 of the 20 trial seeds). Rather than retune the lessons, the answer key now recommends six seeds, chosen from `class1` … `class80`, on which every lesson goes deeper than the one before and each clear TRY THIS shows its effect: `class23`, `class25`, `class28`, `class42`, `class67`, `class77` (Lesson 5 beats Lesson 4 by 2–6 levels on them).

*History:* before the ladder there were nine lessons, with a 20,000 battery, monsters from Depth 7 and the first Warden on Depth 10. Monsters ended every early lesson's runs on Depth 7–8 whatever its code did (Lessons 0 and 1 scored the same on every seed), so most lessons' ideas didn't show in their results, and some lessons had to play calm dungeons for a while. The ladder replaced them with six lessons whose results each go up one gate.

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
3. **Monsters.** *(Done.)* Monster programs with their own seeded randomness, on one clock with the robot; Rust Mite, Sentry Turret, Scavenger, Rust Hound; noise, hearing and waking; weapon range, shot energy and piercing; the robot learns who shot it; fight helpers and danger-aware paths; monsters, shots and noises in the arena; the Bestiary with each monster's code; a Survivor lesson.
4. **Devices.** *(Done.)* `Use`; every device in §6.3 but the Insulated Hull; Heavy Plating and Reactive Armor; traps (Alarm, Shock Plate, Snare, Pit) and the Sensor; Unknown Devices, faulty ones, the Analyzer and Station identification; vaults with Keycards, shrines and turret rooms; helpers (`useWhenNeeded`, `openVault`, `isTrap`, `trapMap`, `lockedDoors`; paths avoid known traps); traps, doors, devices and rooms in the arena; a devices lesson.
   **Shops.** *(Done, between 4 and 5.)* A Shop on one level in each stretch of five; `Sell`, `Buy` and credits; `myData.shop`, `stock`, `credits` (and later `hasShop`); helpers (`visitShop`, `sellLoot`, `shopPick`, `offer`, `sellPrice`, `onShop`); Shops in the arena and the depth gauge; a Trader lesson.
5. **Bands and Wardens.** *(Done.)* Bands 2–4 and The Deep: Water, Vents and Charging Pads; six band monsters (Leech Drone, Mimic, Brood Mother and nests, Slag Golem, Wisp, Archive Spider) and new monster fields; the Arc Welder, Pulse Cannon, Plasma Lance, Insulated Hull and band treasures; four Wardens and their Echoes, with Warden Cores; `myData.band`, `bandName`, `wardens`, `pads`; terrain-aware paths; the arena draws the new tiles, monsters and Crucible's flares, and tints the depth gauge by band. (Rubble and the Drill wait.)
   **Challenge ladder and scrolls.** *(Done, after 5.)* One new challenge every other level, gating monsters, traps, rooms, Shops, terrain and devices (§4.4); 16 scrolls with JavaScript and Python code; the arena paused to show them (tutorials later unlocked quietly); the workshop's Scrolls library.
6. **Together.** *(Done.)* Shared dungeon mode (one World, one clock, robots that see each other (they heard each other too, until that was removed), loot left where a robot falls; robots can't shoot each other), `otherRobots`; the class tournament with CSV exports. (*Cards with records: done early.*)
7. **Teaching.** *(Done.)* A Warden-breaker lesson, two samples (Sneak, which avoids fights, and Brawler, which hunts monsters), a **Save file** button, and the teacher pack in `Teachers/` (guide, rubric, answer key with measured results for every TRY THIS, worksheet, reference card, Python primer), modelled on Advolition's. Measuring the answer key showed several TRY THIS items that couldn't be seen with the lesson as written: those items were rewritten.
   **A simpler workshop.** *(Done, after 7.)* Removed the Dungeon setting (normal or calm, not today's Dungeon box) and calm dungeons, Play: Race or Shared, Run trials, the class tournament, New seed, Load file, Save file and Remove. Each slot has **Load sample…**, **Load card**, **Save card** and a code editor with line numbers and syntax colours; below the slots, **Add robot** (up to 4), **Seed** and **Launch**. Two or more robots shared one dungeon (later, separate copies by default, with **Share one dungeon** to choose; §11.2). Monsters moved to Depth 7 (§4.4), Scrolls became Tutorials, and the Tutorials, Bestiary and Reference became pages of their own in the header menu.
   **The lesson ladder.** *(Done, after 7.)* Six cumulative lessons, each past one more gate (§14.1): a 4,500 battery and depth pressure 0.03; a Station on Depth 3; the Capacitor cache on Depth 5; Shops from Depth 9 with `myData.hasShop`; the combat cache on 15 and monsters from 16; Wardens from Depth 20 and a stronger Foreman; 5 equip slots; the bands moved down with them (§4.3). Tutorials unlock quietly.
8. **Dungeon Master.** Monster cards and custom dungeons.

## 16. Balance targets

*As built (balance pass, after the playtests):* the score is **banked wealth + 4 × depth²** (it was 10 × depth², and banked wealth was only 10–15% of a strong robot's score, so diving and dying always won; a later playtest showed the opposite problem, and it is 10 × depth² again: see the end of this section); loot gains worth faster with depth (0.5 per level, was 0.3); depth pressure is 0.05 a level (was 0.1; 0.03 since the lesson ladder); the Sentry Turret takes a turn every 10 ticks (was 7), so a robot that steps aside between its look and its shot is missed, as its description says (turrets had done 46% of all armor damage); the fighting lessons and Delver no longer flee a turret, which only walked them back into its range. The race pauses only for scrolls the player hasn't read before, and the tournament ranking updates as each expedition ends (the tournament was later removed, §11).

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
| Delver | 8.6 (5–14) | 187 | 985 | 15 of 20 |

Monsters now end most expeditions, which is where the room for better code is: most deaths are to Rust Hounds (the robot fights them while slowed by heavy loot) and Sentry Turrets (it walks into their range).

Measured in Milestone 4 (devices, traps and special rooms), on 20 seeds:

| Robot | Average depth | Average banked | Average score | Destroyed |
|---|---|---|---|---|
| First Steps | 4.0 (1–7) | 0 | 192 | 20 of 20 |
| Diver | 7.5 (4–11) | 94 | 680 | 20 of 20 |
| Delver 3.0 | 7.8 (5–15) | 213 | 887 | 18 of 20 |

Traps and guarded rooms made the dungeon harder, and devices win most of it back: using Repair Kits and Battery Cells and opening vaults is worth about half a level and 30% more score over the same robot without them. Rust Hounds and Sentry Turrets still do most of the damage; traps finish off about one expedition in ten.

Those milestones were measured in older dungeons (monsters from Depth 1, then 7; a bigger battery). With the lesson ladder (§14), on 20 seeds, the lessons reach Depth 5.6, 8.9, 14.1, 17.0, 18.8 and 20.9 (§14.2), and the samples reach Sneak 16.3 (1,175 banked), Delver 15.3 (715), Brawler 14.9 (914) and Diver 13.9 (401). The targets:

| Robot | Average depth | How it usually ends |
|---|---|---|
| Each lesson | One gate deeper than the lesson before it | At its own gate (§14.1) |
| Lesson 5 (Warden-breaker) | 20+ | Past the Foreman, then stranded or destroyed in the Flooded Vaults |
| A strong player robot | 25+ | Stranded deep |

*As built (the Station limit, after a playtest):* a Station used to charge without end. A playtester's robot looted whole Station levels in repeated round trips to the Station, charging up after each one (and wore Wardens down with repeated repairs between fights), and scored 11,124 against Lesson 5's 1,660. Now a Station holds 10,000 for each robot on each level (§3.2): one full charge and a repair, not a level's worth of round trips. With the limit, the same robot scores 2,433. One full charge per level is unaffected, so the six lessons score exactly as before. (The limit is now one full battery: see the next note.)

*As built (one battery per Station, half loot on Station levels, 10 × depth², after another playtest):* a playtester's robot showed the opposite of the problem the balance pass fixed. It looted the Station levels, banked at each Station, and then ran down on Depth 20: going on from Depth 20 to 25 would have added only 900 points (4 × (625 − 400)), less than one Station level's loot. It scored 9,865 (8,246 banked) against Lesson 5's 1,660, six times as much. Three changes, together:
- A Station holds **one full battery** for each robot on each level (`rules.stationFills` = 1, was a flat 10,000, `rules.stationReserve`), counted against the battery the robot has while it's there, so a robot that equips the Capacitor on the Depth 5 Station level can still fill its 8,500. Repairs draw on it too (§3.2).
- **Station levels carry half the usual loot** (`rules.stationLoot` = 0.5); their layout, rooms and traps are unchanged (§4.5).
- The score is **banked wealth + 10 × depth²** again (`rules.depthScore`), so Depth 20 to 25 is now worth 2,250.

On the same 20 seeds (§14.2), the looter now scores 8,244 (4,207 banked) against Lesson 5's 4,082: about twice as much, with banked wealth about half its score. The lessons go about as deep as before (Lesson 2 13.5, unchanged; Lesson 5 19.7, was 19.9), and their scores rise with the formula. A robot that charges to full, crosses the Station again while exploring and stops to top up can now find it empty before its battery is full: Lesson 2 and the First Steps sample ended "Stopped" that way on 2 of the 20 seeds, so every lesson's charging line now also checks `stationCharge > 0`. In the answer key, keeping and banking Lesson 5's best item moved from a likely win (it would have been better on 13 of 20 seeds under 4 × depth²) to mixed (better on 10, worse on 8): it costs about two levels, and each level near Depth 20 is now worth about 400. In the same change, a shared dungeon's supply caches give each robot one copy of each item (§11).

*As built (Warden bonus and a Station on Depth 21, after playtest 6):* a playtester found that burning everything on Depth 20 and dying there beat diving deeper. An extra Station on Depth 22 or 23, and a smaller Foreman summon, changed nothing, because the runs ended before either came into play. Two changes, together:
- A **Station on Depth 21** (`rules.extraStations` = [3, 21]), just past The Foreman, so a robot that gets past it can recharge before the Flooded Vaults. It has no Warden. Lesson 5 goes about one level deeper.
- A **Warden bonus**: 2,000 for each Warden level the robot gets below (`rules.wardenBonus`; reaching Depth 21 counted The Foreman, Depth 26 The Teller too; since playtest 7 the robot must stand on a Station below the Warden, see below), so getting past a Warden is the goal, not just one more level.

On `trial-1` to `trial-20` (§14.2, with the seed hashing of the time): Lesson 4 3,616 → 3,985 (depth 18.6 → 18.8), Lesson 5 4,082 → 6,157 (depth 19.7 → 20.7). The playtester's burn-out looter went from 8,769 to 8,848, and the same robot diving on from Depth 20 from 8,002 to 8,315: the gap shrank from 767 to 533, but burning out still wins for a robot that can't beat The Foreman (it is destroyed by The Foreman on 8 of 20 seeds while looting Depth 20, without a Kinetic Shield). Beating the Foreman as Lesson 5 does is what now pays. In the answer key, keeping and banking Lesson 5's best item went from mixed to clearly worse (better on 5 seeds, worse on 13): it gives up the Warden bonus on 10 runs. On the recommended class seeds Lesson 5 now beats Lesson 4 by 1–9 levels.

*As built (after playtest 7):* a competitive playtester found two ways to earn the Warden bonus without getting past a Warden, and a lesson setting that didn't do what it said. Six changes:
- **The Foreman chases snipers.** It fought only robots within 5 steps of the shaft, so a robot with a Blaster (range 8) shot it from outside that leash and took no damage; only the Rust Mites it called fought back. Now, shot from further off, it hunts the shooter for 60 ticks after the last hit, wherever it is (`ANGRY` in `Monsters/the-foreman.js`), and The Teller, shot from beyond its own range, steps out of the shooter's line of fire (monster programs get `inSight`). On 20 seeds the playtester's expert robot killed The Foreman about 5 times before the chase and 2 times after, and its score fell from 12,927 to 11,449: still above the same robot burning out on Depth 20 (9,625), so pushing on still pays (measured with the old seed hashing).
- **The bonus needs a Station below the Warden.** Arriving on Depth 21 and dying at once still earned the 2,000 (10 of the playtester's 38 runs past Depth 20 did). A Warden now counts as passed once the robot has stood on a Station below it (`deepestStation`): the Station on 21 for The Foreman, the one on 30 for The Teller.
- **A Warden Core is worth 500 × the band** (`rules.wardenCoreWorth`, was 150): the tutorials called it "worth a fortune", and it was 150 on Depth 20.
- **`keep_best`.** With `BANK_BEST = 1`, Lessons 3 and 5's `keep_list` kept the most valuable item's name out of the sale, so every copy of that item stayed unsold and could fill the bag. `visit_shop` and `sell_loot` now take a fifth argument, `keep_best`, which keeps exactly that many of the most valuable loot items unsold (`for_sale` lists what would be sold); the lessons pass `BANK_BEST` and dropped `keep_list`, and they bank before fetching gear. Lesson 3's TRY THIS "buy 1 Battery Cell, or 6" became "buy none, then 6", whose first half shows clearly.
- **`look_around` scans at most one turn in three.** It scanned whenever `every` ticks had passed since the last scan, and a heavily loaded robot's turn can take that long, so it could scan forever. A program error repeated turn after turn is now logged once, and the no-Armor tip says when the Armor was never taken from the Depth 15 cache.
- **Dungeon names.** The workshop's seed box is labelled **Dungeon**, with a dice button that fills in a memorable random name ("Sunken Copper Crypt"), and links use `?dungeon=` (§10). Seeds ignore capitals, spaces and punctuation (`seedKey` keeps only letters and digits). That gave every seed with a hyphen or a space a new dungeon (`trial-1` … `trial-20` among them), so every number in §14.2 and the answer key was measured again; seeds of letters and digits only (`class23`, `maya1`, `period3`) kept their dungeons, though the lesson changes still moved some of their results.

On the new `trial-1` to `trial-20` (§14.2): Lesson 4 scores 3,756 (depth 18.8) and Lesson 5 5,441 (depth 20.8), better than Lesson 4 on 11 seeds and worse on 1; 9 Lesson 5 runs reach the Station on 21, and none earns The Teller's bonus. In the answer key, keeping and banking Lesson 5's best item went from clearly worse to mixed (better on 12 seeds, worse on 6, average 5,441 → 5,099: it still loses the Warden bonus on 4 runs), and in Lesson 3 it stays clear (better on 15). Of the recommended class seeds, `class28` dropped out (Lessons 4 and 5 now both fall to The Foreman on Depth 20) and so did `class25` (without the plan, The Teller still ends it on 25, so the plan's TRY THIS shows nothing); `class13` and `class71`, from `class1` … `class100`, replaced them. On the six, Lesson 5 beats Lesson 4 by 3–6 levels.

*As built (after playtest 8):*
- **The Teller and snipers.** Shot from beyond its range, The Teller stepped out of the shooter's line of fire; with no such tile next to it, it stayed in its vault and took the hits. Now, with no cover next to it, it leaves its vault and goes after the shooter until it can shoot back (`Monsters/the-teller.js`). No lesson snipes, so no lesson's numbers moved.
- **Scavengers spare Warden Cores.** A Scavenger's `snatch` and `take` skip a Warden Core (too heavy to run off with), so a robot carrying a Core to the next Station can lose it only by being destroyed.
- **Lesson 5 picks up Warden Cores.** It beat The Foreman and walked past the Core it dropped. Its plan now picks up a Warden Core within 10 steps once no Warden is in sight, and banks it at the next Station. *Lair widening* (2-tile-wide approaches to a Warden's lair, so a robot could get round a Warden instead) was tried first and rejected: it dropped Lesson 5 on `trial-1` … `trial-20` from 5,441 to 5,116 and broke the ladder test (Lesson 5's median was no better than Lesson 4's).
- **Results explain a missing Warden bonus** ("no Warden bonus for the last Warden it got past: it didn't reach the Station below it"), and a program error repeated every turn is shown once.
- **A frozen clock.** Robot programs see a fixed time (`Date.now`, `new Date()`, `performance.now`, and Python's `time.time`, `time.monotonic`, `time.perf_counter` and the rest), so a robot that reads the clock still replays exactly: the same robot in the same dungeon always gives the same result.

On `trial-1` … `trial-20` (§14.2), Lesson 5 now averages depth 20.6 (was 20.8) and 5,397 (was 5,441): it banks a 500 Core on 4 seeds, but on `trial-20` the detour for the Core leaves it on Depth 21 when a Leech Drone finds it, before the Station (4,410, was 7,290); 8 runs reach the Station on 21 (was 9). It still beats Lesson 4 on 11 seeds and loses on 1. Lessons 0–4 are unchanged. In the answer key, keeping and banking Lesson 5's best item stays mixed (better on 13 seeds, worse on 5, average 5,397 → 5,124: small gains of 345–1,623, and losses of 1,690–7,450 where it no longer reaches the Station on 21 or runs flat early). The six recommended class seeds still qualify with the same depths; Lesson 3's Battery Cell and `BANK_BEST` questions didn't show on them (buying none changes nothing on `class67` and `class77`, and `BANK_BEST = 1` costs no depth on any of the six), so the answer key adds `class14` and `class99` for the Lesson 3 period. Seeds ignore punctuation, so the teacher guide now warns that names such as `trial-7-1` and `trial-71` are the same dungeon.

*As built (after playtest 9):*
- **The Teller remembers a sniper.** Sniped from beyond its range, it ducked out of the shooter's line of fire, then walked back to its post, into the line of fire again. Now it stays out of the shooter's sight for 150 ticks (it waits rather than take a step the shooter can see), and hit from beyond its range a second time, or with no cover next to it, it leaves its vault and goes after the shooter (`Monsters/the-teller.js`). The playtester's sniper on Depth 25 (`trial-1` … `trial-20`) used to kill The Teller on `trial-14` without taking any damage; now the sniper is destroyed on every map and The Teller survives all 20. The tutorial says so too.
- **Results name the Wardens.** The summary lists "Wardens it got past without beating: The Teller (Depth 25).", and the missing-bonus note names the Warden, its depth and the Station that would have paid it ("no Warden bonus for The Teller (Depth 25): it didn't reach the Station below it, on Depth 30"), replacing the "(on Depth 21)" special case.
- **A repeated program error, shown three times, not five:** the robot's status line, once in its log ("Program error: …") and its summary below the results. The results table says only "Stopped on Depth N: a program error on line L, every turn (see its summary)". Going back to The Workshop shows the error under that robot's code and selects the line it names in the editor; a syntax error found at Launch jumps to its line too.
- **Tips and TRY THIS.** The stuck-behind-a-monster tip says "defend(myData) does that: Lesson 4 teaches it". Lesson 3's "buy no Battery Cells" names the dungeons to race it in (`class14`, `class23`, `class99`). Lesson 5's `BANK_BEST` item says the lesson banks only the Warden Cores it picks up, and asks for at least 3 dungeons: it often wins a few hundred points, but now and then the extra weight runs the battery flat before a Station and costs thousands. On the worksheet's `class23`, `class67` and `class77` it gains 698 and 210 on the last two but loses 1,325 on `class23` (Depth 27 → 22), −417 in all; on the six recommended seeds it splits 3–3.
- **The Core detour isn't what cost `trial-20`.** Picking up a Core within 4, 6 or 10 steps gives the same results; against not picking up Cores (5,441), apart from the 500 banked on 4 seeds the only seed that differs is `trial-20`, where a Leech Drone catches it on Depth 21: chance, not the detour (the playtest 8 note above put it down to the detour).
- **The headless runner** (`tools/run.js`) gives robots `performance.now`, as a worker does (frozen like the rest of the clock).

No lesson's numbers moved: Lesson 5 on `trial-1` … `trial-20` is still depth 20.6, score 5,397, banked 100.

Rules of thumb: a robot that explores every level fully should strand before its second Station; a robot that only looks for shafts should get deep but bank nothing, and score below one that banks well; no single item should be worth always carrying; and every monster should have at least two counters a player can read from its code.


**As built (after playtest 10).** The game moved to darwinriver.github.io/Descent (GitHub DarwinRiver/Descent); every link and the robot cards' printed address changed, and the teacher guide tells classes that browser storage doesn't follow the move (load robots from cards). Crucible, unchanged until now, could be sniped: a Railgun parked 3.7 tiles away killed it on 6 of 20 seeds without a scratch. Shot from beyond its bite, it now leaves the shaft and hunts the shooter for 60 ticks after the last hit (`ANGRY` in `Monsters/crucible.js`); the same sniper, at 3.7 or 2.5 tiles, killed it on none of 20. A playtester's 180 runs against the new Teller (parked, kiting and luring) never killed it. Launch refuses a race in which a robot can't play (a syntax error), naming it and putting the cursor on its line, instead of racing without it; jumping to an error now leaves the cursor at the end of the line rather than selecting it. For a robot that already shoots, the stuck-behind-a-monster tip explains what `defend` won't shoot. Lesson 3 says its runs usually end stuck behind a monster from Depth 16 (Lesson 4's job). No lesson's numbers changed.

**As built (after playtest 11).**
- **A cheaper Battery Cell.** Battery Cells cost 1.4 times their worth (`cellMarkup`; other goods stay at `buyMarkup`, 1.6). At 1.6 the first Shop, on Depth 9, charged 88 for a Cell, while a light haul there sold for 84, so on dungeons such as the dice dungeon "Broken Wolf Pits" Lessons 3–5 all ran flat on Depth 9 with credits in hand. Now a Cell costs 77 there, and on Broken Wolf Pits Lesson 3 reaches Depth 20, Lesson 4 20 and Lesson 5 23 (7,290). A new results tip names the shortfall when a robot ran flat with too few credits for a Cell ("It ran flat with N credits, short of the M a Battery Cell costs at the Shop on Depth D…").
- **Keep-best gives way.** When `visit_shop` can't afford anything it wants, it now sells the loot it meant to keep (`keep_best`, the lessons' `BANK_BEST`) if that pays for it, instead of buying nothing. Lesson 3 with `BANK_BEST = 1` goes from 3,440 to 3,500 (depth 15.8 → 16.5, banked 697), and no longer runs flat at the first Shop where the lesson doesn't. Lesson 5 with `BANK_BEST = 1` goes from 5,124 to 5,694 (depth 18.4 → 20.1, banked 825), now better than the lesson (5,501) on average: better on 13 seeds, worse on 5. On "Gilded Beetle Sewers" it went from Depth 9 (810) to 23 (8,510). Lesson 5's TRY THIS and the answer key say so, and still say where it loses (on `trial-6` and `trial-8` it misses the Station on 21; on the six recommended seeds it loses on `class42` and `class77`).
- **The lessons on `trial-1` … `trial-20`.** Lessons 0–4 give the same results (Lessons 0–2 don't shop). Lesson 5 goes from depth 20.6 and 5,397 to 20.9 and 5,501 (deeper on `trial-5`, `trial-11` and `trial-13`; a Rust Hound on 23 instead of a Rust Mite on 26 on `trial-4`). The six recommended class seeds still show every step of the ladder. For the Lesson 3 period, `class83` replaces `class23`: `BANK_BEST = 1` no longer costs depth on `class23` or `class99`, and on `class83` it does (19 → 16), and buying 6 Cells there costs two levels.
- **Deep Wardens cost something to walk past.** Crucible's flares went from 5 to 20 thermal and its bite from 5 to 15, so an armored robot could no longer walk straight through: walking past without timing the flares, it was destroyed on 0 of 20 maps before and 5 of 20 now. The Archivist's EM went from 3 to 5: an armored robot walking past without an EM Shield is destroyed on 8 of 20 maps, and with one on none. Each Warden still has a counter a player can read from its code (the flare pattern, the right shield).
- **Crucible goes home.** After hunting a sniper (60 ticks after the last hit), it walks back to the shaft before flaring again, instead of staying where the hunt ended. Sniping it still fails, armored too: a Railgun at 3.7 tiles killed it on 0 of 20.
- **Clearer fights.** The fight log says whose armor is left: "Hits the Rust Mite for N (its armor N left)" for the monster, "Hit by … for N (its own armor N left)" for the robot (both used to say "(armor N left)"). While the robot shoots, its map label says "fight" (and points at the target) instead of where it last meant to walk.
- **Launch messages clear.** Fixing a broken robot's code clears the "can't play" message under **Launch** as well as the one under the robot, once no robot in the workshop still has an error. The worksheet now tells students what a syntax error at **Launch** looks like, and to change `@version` on the edited copy so the two robots can be told apart; the teacher guide's "game moved" note adds that the Bestiary, tutorials and Python download start afresh at the new address, and that old links and unsaved robots are gone.

## 17. Open questions

1. **Depth pressure** (added in Milestone 1, see §3.4). It's a rules setting (`depthDrain`), easy to change. The survey plate it came with is gone (see §4.1).
2. **Shared dungeon rules.** *(For now: robots can't shoot each other; they only race and compete for loot.)* Rivals (Advolition-style robot fights, with a bounty) or a team variant could come later.
3. **Python monsters.** Monsters are JavaScript for speed. Should players be able to write monster cards in Python too?
4. **Credits and the score** (added with Shops). Credits left over at the end count for nothing. Should they count, at a discount, or should a Shop's prices fall the deeper it is? For now a Shop is only for getting deeper.
5. **Map size.** 30×30 keeps a level on screen, even with four side by side. Deeper bands could grow to 40×40.
