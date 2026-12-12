# Descent: game design

*Design document, draft 1. Builds on the rules, engine and tools of [Advolition](https://github.com/ludocia/advolition).*

## 1. The pitch

In Advolition, four coded robots race each other around one small dungeon for 10,000 ticks. **Descent** turns that inside out: **one** robot, **one** program, and a dungeon that goes **down without end**.

You write a program for a robot that starts at its **Base** on the surface. You press **Launch** and watch. Your robot drops down a shaft into a fresh dungeon, explores, fights the monsters it meets, picks up loot, weapons, armor and devices, and keeps going deeper, where the treasure is worth more and the monsters are worse. At some point it has to decide to **turn back**, because loot only counts once it is carried all the way back up to Base. A robot that is destroyed, or whose battery runs flat on Depth 9, loses everything it is carrying.

The monsters are coded too. Every monster runs a program written with the same `run(my)` interface your robot uses, sees only what its own senses tell it, and can be read in the **Bestiary**. Learning how a Rust Hound hunts is how you write a robot that survives one.

Two numbers measure a run, and both go on the robot's card:
- **Depth:** the deepest level your robot reached and then got home from.
- **Wealth:** the total worth it brought back to Base.

The challenge is the same one Advolition teaches (*only start trips you can finish*), stretched across many levels, with a battery instead of a clock, and with real permadeath.

## 2. Design goals

1. **Same robot, new world.** Anyone who has written an Advolition robot can write a Descent robot on day one. `run(my)`, `Move`, `Scan`, `Take`, `Drop`, `Equip`, `Attack`, `find_path`, `go_to`, `best_item`, `Memory`, bulk, the three elements, shields and armor all carry over unchanged. Descent adds to the API; it doesn't rename anything.
2. **Push your luck is the core decision.** Every interesting choice comes back to "one more level, or go home now?" The game must give the program the information to make that call well (energy, distance home, threat) and reward code that makes it well.
3. **Monsters are programs, not dice.** Monster behaviour is deterministic code you can read. Monsters obey the same information rules as robots: they only know what they've sensed. Beating them is a matter of understanding them.
4. **Single player, fair comparison.** Every run is seeded. The same code on the same seed always plays out the same way, so two versions of a robot can be compared fairly (the Advolition **Test against** idea), and a class can be ranked on the same dungeons.
5. **Watchable.** A run should be fun to watch at 1× and quick to skip at Max. The depth gauge, the energy bar and the "distance home" readout tell a spectator at a glance how much trouble the robot is in.
6. **Teachable.** Lessons build one idea at a time, as Advolition's do, and the same Python/JavaScript parity, cards and tournament tools apply.

## 3. The expedition

### 3.1 Structure of a run

A run is called an **expedition**.

```
          BASE (Depth 0)  ── vault, dock, workshop
            │  Drop Shaft
        ┌── Depth 1  ──┐   Upper Workings
        │   Depth 2    │
        │   Depth 3    │
        │   Depth 4    │
        └── Depth 5  ──┘   Warden + Lift ◆
            Depth 6–9      Flooded Vaults
            Depth 10       Warden + Lift ◆
            Depth 11–14    The Foundry
            Depth 15       Warden + Lift ◆
            Depth 16–19    Data Crypts
            Depth 20       Warden + Lift ◆
            Depth 21+      The Deep (endless)
```

- The robot starts at **Base** with its starting kit, a full battery, and an empty vault.
- It can make as many **trips** as it likes. A trip is: leave Base, go down, come back, dock. At the dock the battery recharges and armor repairs; anything dropped in the **vault** is banked for good.
- The expedition ends when:
  - the robot is **destroyed** (permadeath: the expedition ends; its carried items are lost, banked wealth is kept),
  - the robot is **stranded** (its battery hits 0 away from Base; same outcome as destroyed),
  - the robot's program calls `Retire()` at Base, or
  - the **expedition clock** runs out (200,000 ticks; a robot not at Base then counts as stranded). The clock exists so that runs, benches and tournaments always finish, not as the main pressure. The battery is the main pressure.

### 3.2 Persistent levels

Levels are generated once per expedition (from the expedition seed and the depth) and **persist**: items left behind stay where they were, dead monsters stay dead, and the robot's own map of each level is kept (see `my['atlas']`, §8.3). A second trip down is faster because the robot already knows the way.

What stops a robot from simply clearing Depth 1 forever:
- **No new loot on cleared levels.** Unlike Advolition, items don't keep appearing on a level. A level holds what it was generated with, plus what monsters carry into it.
- **The deep rises.** Every 5,000 ticks, a **wanderer** (a monster from 2–3 levels deeper than the deepest level the robot has reached) climbs onto a random already-visited level. Wanderers carry loot from their own depth, so they're dangerous and worth killing. A robot that farms shallow levels gets hunted by deeper and deeper monsters.

### 3.3 Getting down, getting back

Each level has one **Up Stair** (`<`, where you arrived) and one **Down Stair** (`>`). On a stair tile, the robot can `Descend()` or `Ascend()`. Both take the robot's normal action time × 3 and cost energy like any action. The robot arrives on the matching stair of the next level.

Getting home is the hard part, so Descent gives a few ways to shorten it, each with a cost:

| Way up | How | Cost |
|---|---|---|
| Stairs | `Ascend()` on every `<`, walking each level | Time and energy for every step |
| **Lift** | Every 5th level has a Lift (`◆`) guarded by a **Warden** (a boss). Once the Warden is destroyed, standing on the Lift and calling `Ascend()` goes straight to Base, and `Descend()` at Base goes straight to that depth | 400 energy per ride (any direction). Lifts stay active for the rest of the expedition |
| **Recall Beacon** (device) | `Use('Recall Beacon')` anywhere | Rare, single use. Takes 60 ticks to charge, during which the robot can't act |
| **Pit trap** (§5.4) | Falling in | Drops you *down* a level, with damage. Fast, but the wrong way |

Lifts are what let an expedition go deep: the first trip might reach Depth 4, a later one kills the Depth 5 Warden, and from then on trips start at Depth 5.

### 3.4 Energy

The battery is Descent's clock. It replaces Advolition's `gameTime` as the thing a robot must watch.

- The starting robot has **8,000 energy** (`maxEnergy`).
- Every action uses energy equal to the ticks it takes (the robot's action time, which is its bulk, as in Advolition). So **heavy robots drain faster as well as moving slower**: a Golden Statue (bulk 5) costs energy on every step home.
- `Scan` costs an extra 5. `Attack` costs an extra amount per equipped weapon (its `energy` stat: Blaster 2, Railgun 4, Ion Gun 1, …).
- `Wait(ticks)` costs 1 energy per 10 ticks (standby).
- Docking at Base recharges 10 energy per tick. **Charging Pads** (`=`) on some levels recharge 2 energy per tick while the robot stands on them, and each pad holds 2,000 energy before it's drained for the expedition.
- At 0 energy away from Base, the robot is **stranded**: the expedition ends and its carried items are lost.

For scale, with the starting kit (bulk 11) a step costs 11 energy, so a full battery is about 700 steps. Crossing a level from stair to stair is roughly 30–60 steps; exploring all of one is roughly 150–250. A starting robot that explores everything can reach about Depth 3 and get home; one that heads for the stairs can reach Depth 6 or 7, but with less loot and no way to recharge. That gap is where good code shows.

### 3.5 Base

Base is Depth 0: a small, safe map (no monsters ever enter it).

| Tile | Key | Purpose |
|---|---|---|
| Dock | `D` | Recharges the battery (10/tick) and repairs every equipped Armor (1 point per 5 ticks), as Advolition's nest does but faster |
| Vault | `$` | Items dropped here are **banked**: they count toward Wealth and can never be lost. Banked items can be taken back out (to equip a found weapon on the next trip, say), and then they're at risk again |
| Drop Shaft | `>` | `Descend()` here goes to Depth 1 |
| Lift | `◆` | `Descend()` here goes to the deepest active Lift (or a shallower one: `Descend(5)`) |

There are no raids and no locks in Descent: the vault is yours.

## 4. The dungeon

### 4.1 Levels

Each level is **30×30** tiles, generated from the expedition seed and the depth with the Advolition generator (`generator.ts`, its ordinary rooms-and-corridors dungeon, plus loops), extended with the tiles below. Rules that matter to code:
- The Up Stair and Down Stair are at least 20 walking steps apart, and out of each other's line of sight.
- Every level has at least two routes between the stairs (a loop), so a single monster can't wall the way home.
- Room types: plain rooms, **vaults** (behind a Locked Door, more and better loot), **turret rooms** (treasure guarded by Sentry Turrets), **nests** (a Brood spawner and its swarm), **shrines** (one device on a pedestal, often trapped).

### 4.2 Tiles

Advolition's tiles all stay: Floor `.`, Wall `#`, Door `+` (walk through, can't see or shoot through). New ones:

| Tile | Key | Enter? | See/shoot through? | Notes |
|---|---|---|---|---|
| Up Stair | `<` | Yes | Yes | `Ascend()` here |
| Down Stair | `>` | Yes | Yes | `Descend()` here |
| Lift | `◆` | Yes | Yes | Every 5th level; locked until its Warden is destroyed |
| Locked Door | `%` | With a Keycard | No | `Use('Keycard', door)` from an adjacent tile opens it for good (the Keycard is used up) |
| Rubble | `:` | No | No | Cleared by a Drill (`Attack` it: 3 hits), opens shortcuts |
| Water | `~` | Yes | Yes | Moves through water take 2× time. A robot standing in water takes 2× EM damage |
| Vent | `^` | Yes | Yes | Every 50 ticks, deals 6 thermal damage to whatever stands on it |
| Charging Pad | `=` | Yes | Yes | Recharges energy (see §3.4) |
| Trap (hidden) | (shows as Floor) | Yes | Yes | See §5.4. Shows as `!` once detected |

Deeper bands use more of the hazardous tiles: Water in the Flooded Vaults, Vents in the Foundry, Locked Doors and traps in the Data Crypts.

### 4.3 Depth bands

| Band | Depths | Theme | Hazards | Monster element | What to bring |
|---|---|---|---|---|---|
| Upper Workings | 1–5 | Old mine | Rubble | Kinetic | Anything; learn to fight |
| Flooded Vaults | 6–10 | Drowned bank | Water | EM | EM Shield; avoid fighting in water |
| The Foundry | 11–15 | Live machinery | Vents, Pads | Thermal | Thermal Shield, energy |
| Data Crypts | 16–20 | Server tombs | Locked Doors, traps | Mixed, cloaked | Sensor, Keycards |
| The Deep | 21+ | Endless | All | All, scaling | Everything |

Each band's monsters lean towards one element, so the shield a robot equips is a decision its code can make from `my['depth']`, or better, from the monsters it has actually seen.

### 4.4 Loot by depth

- Each level starts with **6 + depth/2** items (rounded down), plus what monsters carry.
- Item worth scales with depth: **worth × (1 + 0.3 × depth)**. A Ruby (25) is worth 32 on Depth 1, 100 on Depth 10, 175 on Depth 20.
- Deeper levels are more often treasure (20% at Depth 1, rising 3% a level to 80%) and more often the valuable kinds, like Advolition's late-game spawns.
- Each band adds new items to the pool (§6), so the best gear is only found deep.

## 5. Monsters

### 5.1 Monsters are programs

Every monster type is a program with a `run(my)` function, exactly like a robot. It lives in `Monsters/` as a `.js` file (fast, no Python start-up) with a header of fields:

```javascript
// @name Rust Hound
// @depth 4-12
// @bulk 3
// @armor 30
// @attack kinetic 5
// @shield thermal 2
// @senses scan 6, hearing 10
// @loot 1 item, Scrap
// @description Hunts by sound. Fast, but gives up the chase after a while.
```

The engine runs monster programs for every monster on the robot's current level (monsters on other levels are frozen, except wanderers on the move). Monster programs:
- get a `my` built from **their own senses**: their scanned map, the robot if they've seen it, and noises they've heard (§5.3). They are never told where the robot is unless they sensed it;
- return the same actions as robots (`Move`, `Attack`, `Take`, `Drop`, `Scan`, `Say`), plus `Ability(name, target)` for the monster's special move, and `Wait(ticks)`;
- use the same action-time rules: a monster's bulk is its action time, so a monster with bulk 3 gets a turn every 4 ticks;
- are deterministic: their `random` is seeded from the expedition, like a robot's.

The **Bestiary** (a workshop panel) lists every monster the robot has met on any of your expeditions, with its stats, the depths it appears at, and **its full source code**. Reading the Rust Hound's code and noticing that it gives up after losing the trail for 200 ticks is exactly the kind of insight Descent rewards.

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

Monster stats scale with depth beyond their first band: **+10% armor and attack per level below their lowest depth**, so a Rust Hound on Depth 12 is noticeably worse than one on Depth 4.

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
| Descend / Ascend | 6 |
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

Every 5th level has a **Warden** guarding its Lift: a unique boss with its own program, armour two to three times a band monster's, and a behaviour that tests one skill.

| Depth | Warden | The test |
|---|---|---|
| 5 | **The Foreman** | Calls Rust Mites from the walls when hit. Tests target choice: kill the Foreman or the swarm? |
| 10 | **The Teller** | Fights in a flooded vault, drains energy. Tests energy management and fighting off water tiles |
| 15 | **Crucible** | Floods the room with Vent heat in a pattern. Tests reading a pattern and timing moves |
| 20 | **The Archivist** | Cloaked, teleports between three pedestals. Tests memory and the Sensor |
| 25, 30, … | **Echoes** | Stronger copies of earlier Wardens, two at a time |

A Warden always drops a **Warden Core** (treasure, worth 150 × the depth band) and one rare device.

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
| Scanner | Passive | 10 | 3 | Scan range +4 | Start |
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
| Sonar | Consumable | 15 | 1 | Reveals the layout (tiles only, no items or monsters) of the whole level | 4 |
| EMP Charge | Consumable | 20 | 1 | 12 EM damage to every monster within 3 tiles, and stops each one's current action | 9 |
| Recall Beacon | Consumable | 60 | 1 | Returns to Base after 60 ticks of charging (see §3.3) | 5 (rare) |
| Grapple | Active | 25 | 2 | `Use('Grapple', pos)`: jumps to a tile up to 5 away in line of sight, over Water and traps. 30 energy | 10 |

### 6.4 Unknown devices

From Depth 4 down, some devices are found **unidentified**: their name is `Unknown Device`, and their `stats` are hidden (all zeros). A robot learns what one is by:
- equipping or using it (risky: see below), or
- scanning it with an **Analyzer** equipped, or
- bringing it back to Base, where the dock identifies everything.

Most unknown devices are ordinary devices from the table above. About 1 in 6 is **faulty**: it drains 1 energy per 10 ticks while equipped, and its effect is reversed (a faulty Capacitor *lowers* max energy). Faulty devices can always be unequipped and are still worth their worth at Base. This gives code a classic roguelike decision (try it now, or carry it home?) without making a single bad roll end a run.

### 6.5 Treasure

Advolition's nine treasures carry over, scaled by depth (§4.4). Each band adds two:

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

Heavy, valuable treasure bites twice in Descent: it slows the robot (as in Advolition) *and* drains the battery faster on every step of a long climb home. `time_for_trip`'s `extra_bulk` idea carries straight over to energy (`energy_for_trip`, §8.4).

## 7. Fighting

Combat uses Advolition's rules unchanged (§ "Fighting" in its README): per-element attack and shield, shields block at most half of each element, armor absorbs damage of every element, EM slows. Changes:

- **Range.** A shot only reaches as far as the shortest range among the weapons fired; weapons whose range is too short for the target are not fired (and cost no energy). `Attack(target)` beyond every weapon's range fails with `out of range`.
- **Destroyed means destroyed.** When the robot's armor runs out and damage gets through, the expedition ends. There is no respawn.
- **Monster drops.** A destroyed monster drops what it carried plus its `@loot`.
- **Repair** happens at the Base dock, with Repair Kits, and nowhere else. Armor isn't repaired anywhere in the dungeon.

The existing `duel` helper works against monsters as it does against robots (a monster's data has the same `stats` fields), which gives a robot a ready "can I win this?" check.

## 8. Programming your robot

### 8.1 What stays the same

A Descent robot is a Python (or JavaScript) file with a `run(my)` function that returns an action, like an Advolition robot: `from descent import *` instead of `from advolition import *`. All Advolition helpers work, on the robot's current level: `find_path`, `go_to`, `best_item`, `find_items`, `nearest_tile`, `is_frontier`, `explore_target`, `can_hit`, `hit_damage`, `duel`, `Memory`, `show`, `item_named`, `loot_items`, `carried_worth`, `gear_up`, `pick_up_here`. Helpers about nests (`home`, `at_home`, `bank`) refer to Base. Helpers about raids and locks (`relock`, `expiring_items`, `nest_unlock_in`) are gone, since there are no rivals.

### 8.2 New actions

| Action | What it does |
|---|---|
| `Descend(depth=None)` | On a Down Stair: go one level down. On the Base Lift: go to the deepest active Lift, or to `depth` if given. On a dungeon Lift: go down to the next active Lift |
| `Ascend()` | On an Up Stair: go one level up. On an active dungeon Lift: go to Base (400 energy) |
| `Use(item, target=None)` | Use an active device (§6.3) |
| `Wait(ticks)` | Do nothing for 1–500 ticks, quietly, at 1 energy per 10 ticks. A robot waiting is woken early if it's hit or hears a noise within 4 tiles |
| `Retire()` | At Base only: end the expedition now |

`Move`, `Scan`, `Take`, `Drop`, `Equip`, `Unequip`, `Attack` and `Say` are unchanged, except that `Attack` on Rubble with a Drill digs it, and `Drop` on a Vault tile banks the item.

### 8.3 What's new in `my`

| Field | Type | Description |
|---|---|---|
| `depth` | number | The current level (0 is Base) |
| `deepest` | number | The deepest level reached this expedition |
| `energy`, `maxEnergy` | number | Battery level and capacity (also in `me(my)['stats']`) |
| `expeditionTime` | number | Ticks left on the expedition clock (counts down, like Advolition's `gameTime`) |
| `tileMap`, `itemMap`, `scanTime` | as Advolition | For the **current** level |
| `monsterMap[x][y]` | number | ID of the monster seen at x, y, or -1 |
| `monsters[n]` | MonsterData | What the robot knows about monster `n` on this level: same fields as RobotData (`name`, `pos`, `stats`, `items`, `isAlive`, `lastScan`), plus `kind` (its Bestiary name) |
| `noises` | Noise[] | Noises heard in the last 500 ticks, newest first: `pos` (rounded), `time`, `loudness` |
| `stairsUp`, `stairsDown`, `lift` | Vector or None | On the current level, once seen |
| `atlas[d]` | LevelMemory | The robot's memory of level `d`: its `tileMap`, `itemMap`, `scanTime`, `stairsUp`, `stairsDown`, `lift`, and `lastVisit` |
| `lifts` | number[] | Depths with an active Lift |
| `vault` | Item[] | Items banked at Base |
| `rules` | object | As Advolition, plus `energyPerScan`, `liftEnergy`, `wandererInterval`, `depthWorthBonus` |

`robots` keeps working, but holds only the robot itself, so `me(my)` reads the same as before.

### 8.4 New helpers

| Helper | Returns |
|---|---|
| `energy_to_base(my, extra_bulk=0)` | About how much energy it takes to get home from here, by known routes: the walk to this level's `<` (or an active Lift), then each level above, stair to stair (or the Lift ride). Uses the current bulk plus `extra_bulk`. `INFINITY` if a level's way up isn't known |
| `energy_for_trip(my, target, extra_bulk=0)` | Energy to go to `target` on this level, then home from there |
| `should_turn_back(my, margin=1.3, spare=300)` | `True` when `energy_to_base(my) * margin + spare` is more than the energy left. The Descent counterpart of `time_to_go_home` |
| `can_afford(my, target, extra_bulk=0, margin=1.3, spare=300)` | `True` if there's energy to go to `target` and still get home. The counterpart of `has_time` |
| `way_down(my)` | This level's Down Stair if known, else `None` |
| `way_up(my)` | The quickest known way towards Base from here: the active Lift if there is one on this level, else the Up Stair |
| `go_home(my)` | One step towards Base: walks to `way_up`, then `Ascend()`s, level by level; at Base, walks to the Vault. Always returns an action |
| `known_monsters(my, max_age=INFINITY)` | Monsters on this level seen within `max_age` ticks, nearest first, each with `age` |
| `threat(my, monster)` | How dangerous a monster is to this robot right now: the `duel` result plus `reach` (ticks until it could hit us) |
| `heard(my, within_ticks=200)` | Recent noises, nearest first |
| `bestiary(name)` | A monster type's header fields (`depth`, `bulk`, `armor`, `attack`, `senses`), as the Bestiary shows them |
| `is_trap(my, x, y)` | `True` for a detected trap |

`find_path` and `go_to` avoid detected traps, Vents and (by default) Water. `find_items` and `best_item` gain `max_energy` (leave out items you can't afford to fetch and still get home) and skip Mimics the robot has identified.

### 8.5 One-line steps

The new steps chain with Advolition's, so a first Descent robot is a few lines:

| Step | What it does |
|---|---|
| `bank(my)` | At Base with loot: walks to the Vault and drops it |
| `dock(my)` | At Base, below full energy or armor: walks to the Dock and waits there until full |
| `retreat(my)` | `should_turn_back` is true, or armor is below a quarter: `go_home(my)` |
| `fight_or_flee(my, memory)` | A monster is close: shoot it if `duel` says we win, else move away from it, towards the way up |
| `descend_when_done(my, min_worth=10)` | Nothing worth `min_worth` left to fetch here that we can afford: go to `way_down` and `Descend()` |
| `use_when_needed(my)` | Uses a Repair Kit when armor is low and a Battery Cell when `should_turn_back` would otherwise be true |

### 8.6 Example: a first robot

```python
# @name Delver
# @description Explores each level for loot, goes down when it's done,
#   and turns back for Base while it still has the energy to get there.
# @designer Descent samples
# @version 0.1
#
from descent import *

memory = Memory()

def run(my):
    memory.update(my)
    action = (gear_up(my)
              or use_when_needed(my)
              or bank(my)
              or dock(my)
              or retreat(my)
              or fight_or_flee(my, memory)
              or pick_up_here(my, memory=memory))
    if action:
        return action

    # The best thing to fetch that we can still afford to bring home.
    best = best_item(my, min_worth=8, memory=memory, max_energy=True)
    if best is not None:
        return go_to(my, best['pos'], best['item']['name'])

    # Nothing left worth fetching that we've seen: look further, or go down.
    edge = nearest_tile(my, lambda x, y: is_frontier(my, x, y))
    if edge is not None and can_afford(my, edge):
        return go_to(my, edge, 'explore')
    return descend_when_done(my) or go_home(my)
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

## 9. Scoring and records

When an expedition ends:

- **Wealth** = the total worth of the items in the vault.
- **Depth** = the deepest level the robot reached **and then got back to Base from**. Reaching Depth 12 and dying there records the robot's earlier best, not 12. (The deepest level reached at all is shown too, as "seen", but doesn't score.)
- **Descent score** = Wealth + 25 × Depth². The square makes depth matter more the further you go: returning from Depth 10 is worth 2,500, from Depth 20 is worth 10,000. Wealth from deep levels is worth more too (§4.4), so a robot can lead with either.

| Expedition | Wealth | Depth | Score |
|---|---|---|---|
| Careful: clears Depths 1–3, home every trip | 1,400 | 3 | 1,625 |
| Diver: runs stairs to Depth 8, back, dies on Depth 9 | 600 | 8 | 2,200 |
| Strong: kills the Depth 5 and 10 Wardens, uses the Lifts | 4,100 | 12 | 7,700 |

The **expedition recap** after every run tells the story, in the same spirit as Advolition's Test against report: where the robot died and to what ("Destroyed by a Leech Drone on Depth 9, carrying 640 worth, 2,200 energy from Base"), how much energy went on walking, scanning and fighting, the loot left behind, the levels it never finished, and a tip that points at the biggest problem and the lesson that fixes it ("Stranded twice: try `should_turn_back` with a bigger margin").

## 10. Modes

| Mode | Seeds | Robot | Progression | Use |
|---|---|---|---|---|
| **Expedition** | New each run | Standard chassis + your upgrades | Campaign: wealth buys upgrades | The main game |
| **Trial** | Fixed set of 10 (or 50) | Standard chassis, no upgrades | None | Testing a change fairly, the classroom, tournaments |
| **Daily Descent** | One per day, the same for everyone | Standard chassis | None | A shared challenge; your result goes on your card |
| **Custom dungeon** | Chosen | Chosen | None | Teachers' and players' own monster sets (§5.6) |

### 10.1 Campaign upgrades

In Expedition mode, banked wealth also becomes **credits** that persist in the browser between expeditions. Between expeditions, the workshop's **Base upgrades** panel spends them:

| Upgrade | Cost | Effect |
|---|---|---|
| Battery I / II / III | 500 / 1,500 / 4,000 | Max energy +1,500 each |
| Equip Slot | 2,000 | Max items equipped 4 → 5 (once) |
| Cargo Bay I / II | 800 / 2,400 | Max items carried +2 each |
| Lightweight Frame | 3,000 | Base bulk 4 → 3 |
| Blueprints | Varies | Any item your robots have brought home at least once can be added to the starting kit for its worth × 3 |

Upgrades never apply in Trial, Daily or tournament modes, so comparisons between players stay fair: **upgrades make your expeditions easier, they never make your code look better**.

### 10.2 Testing and benches

Advolition's **Test against** becomes **Run trials**: 10 expeditions on the 10 fixed Trial seeds, with the average score ± its uncertainty, average depth, wealth, deaths by cause, strandings, and the battle-by-battle comparison with your previous version ("better on 7 of 10 seeds, a clear improvement"). **Run 50 trials** settles small differences, as **Test on 50 maps** does now.

### 10.3 Class tournament

The tournament page runs every loaded robot on the same Trial seeds (no groups needed: it's single player) and ranks them by average Descent score, with depth and wealth columns, deaths, strandings and program errors, and the same CSV exports.

## 11. Watching an expedition

The arena keeps Advolition's layout, adapted to one robot and many levels:

- **The level map**, as it really is, with the robot, every monster (in a colour per monster type), items (treasure with the gold diamond), noises as fading rings, shots as lines. **Show plans** draws the robot's route and note, and, new, each monster's plan too (monster programs call `show` as well), so a spectator can see the Hound following its trail.
- **The depth gauge**, down the side: every level as a bar, marked with how much of it the robot has explored, the Lifts, where the robot is, and its deepest point.
- **The robot panel**: energy bar with a marker showing `energy_to_base` (when the bar's end gets close to the marker, the robot is cutting it fine), armor, load and speed, carried worth, equipment, and its log.
- **The feed**: kills, finds over 100 worth, new depths, Warden fights, near misses ("Back at Base with 180 energy to spare"), and traps.
- **Skip to next event** plays on fast to the next kill, find, level change or danger.
- **Death and stranding replay**: the last 500 ticks are always kept, so a run that ends badly can be replayed slowly to see what went wrong.

## 12. Cards

Robot cards work as in Advolition (same format, so the same encoder and decoder): the back carries the complete code. Descent cards add a **record line** on the front: the robot's best Daily Descent or Trial result, with the seed, such as `Trial avg 3,120 · Depth 9 · v1.4`. Because the seed and code are both on the card, anyone can load it and replay the exact run.

## 13. Lessons

As Advolition's, each lesson is a complete robot that adds one idea.

| Lesson | The idea | Key helpers |
|---|---|---|
| 0. First steps | Plain Python: walk to the Down Stair you can see, and back | `Move`, `find_path` |
| 1. Delver | The game loop; explore one level and come home | `explore_target`, `go_home` |
| 2. Collector | Loot: take, carry home, bank in the vault | `best_item`, `bank` |
| 3. Diver | Going down, and remembering the way up | `way_down`, `atlas`, `Descend` |
| 4. Budgeter | Energy: only start what you can finish | `energy_to_base`, `can_afford`, `should_turn_back` |
| 5. Survivor | Monsters: when to fight, when to flee, and what they can hear | `duel`, `threat`, `heard`, `Memory` |
| 6. Quartermaster | Devices: shields for the band, Batteries, Repair Kits, unknown devices | `Use`, `use_when_needed` |
| 7. Warden-breaker | Bosses and Lifts: a plan across many trips | `lifts`, multi-trip state |

Each lesson ends with a TRY THIS list, and the teacher pack (guide, primer, reference card, worksheet, rubric, answer key) follows Advolition's `Teachers/` layout.

## 14. Building it from Advolition

Descent is a fork of the Advolition engine plus a layer on top, not a rewrite.

| Advolition | In Descent |
|---|---|
| `game.ts` (event queue, action resolution, scoring, display) | Kept. Robots and monsters both become "actors" in the existing event queue. Adds levels (only the current one is simulated), energy accounting, stairs, Use, Wait, noise, traps, permadeath, expedition end |
| `generator.ts` | Ordinary dungeon generator kept, at 30×30; adds stairs placement and distance rules, room types, hazard tiles per band. Quarter maps and hub not used |
| `hardware.ts`, `items.ts`, `world_data.ts` | Kept; new items, `range` and `energy` stats, device kinds, depth bands as `WorldData` settings (so balance is tuned in one place, as now) |
| `fov.ts`, `preciseshadowcasting.ts` | Kept unchanged for scans, line of sight and shots |
| `sandbox.ts` | Kept for the player's robot. Monsters run in a single trusted worker (their code is the game's own, and all monsters on a level share it) |
| `helpers.ts`, `Python/advolition.py` | Become `descent` helpers; existing helpers kept; new helpers in §8.4. The JS/Python parity tests (`Python/tools/parity.js`) carry over |
| `game.ts`'s `Bot` interface | Becomes the monster interface: monsters are `Bot`s whose programs come from `Monsters/*.js` |
| `cards.ts` | Unchanged encoder; front layout adds the record line |
| `tournament.ts`, Test against | Become Trials and the single-player tournament |
| `workshop.ts`, `arena.ts` | One robot slot instead of four; add Bestiary, Base upgrades, depth gauge, energy bar |
| `rng.ts` | Unchanged; one seed per expedition, sub-seeded per level and per monster so levels don't change when the robot's code does |

**Determinism**: as in Advolition, the same code on the same seed must always give the same expedition. Level generation is seeded by `(expedition seed, depth)` only, so a level is identical whatever the robot did before reaching it, which keeps Trial comparisons fair.

### 14.1 Milestones

1. **One level, one robot.** Fork the engine; 30×30 level with stairs; `Descend`/`Ascend` to a second level; Base with Dock and Vault; energy; permadeath. No monsters.
2. **The descent.** Persistent levels, `atlas`, `energy_to_base`, `go_home`, depth-scaled loot, the depth gauge, the recap, Trials on fixed seeds.
3. **Monsters.** Monster programs in a worker; Rust Mite, Sentry Turret, Scavenger, Rust Hound; noise; weapon range; the Bestiary.
4. **Devices.** `Use`, `Wait`, the device table, traps and the Sensor, unknown devices and the Analyzer.
5. **Bands and Wardens.** Bands 2–4 with their tiles, monsters and items; Wardens and Lifts; wanderers; The Deep.
6. **Modes.** Campaign upgrades, Daily Descent, cards with records, the class tournament.
7. **Teaching.** Lessons 0–7 in Python and JavaScript, samples, teacher pack.
8. **Dungeon Master.** Monster cards and custom dungeons.

Milestones 1–3 make a complete, playable game; the rest deepen it.

## 15. Balance targets

To check while tuning, on the 50 Trial seeds with the standard chassis:

| Robot | Average depth | Average score | Deaths + strandings |
|---|---|---|---|
| Lesson 1 (Delver) | 1 | ~100 | < 10% |
| Lesson 4 (Budgeter) | 3–4 | ~1,500 | < 20% |
| Lesson 7 (Warden-breaker) | 8–10 | ~5,000 | ~30% |
| A strong player robot | 12–15 | 10,000+ | ~30% |

Rules of thumb: a robot that never turns back should be stranded or destroyed on almost every seed; a robot that never goes below Depth 2 should score clearly worse than one that dives sensibly; no single item should be worth always carrying (check equip rates in the recap data); and every monster should have at least two counters a player can read from its code.

## 16. Open questions

1. **Permadeath vs. respawn.** This draft makes destruction end the expedition, which is the roguelike way and gives the turn-back decision teeth. A gentler alternative for younger classes: a destroyed robot respawns at Base, but loses everything carried *and* the expedition loses 20,000 ticks. Worth a setting?
2. **Lifts.** Are Lifts every 5 levels too generous, making deep runs routine once the robot can beat Wardens? Alternative: a Lift only goes *up*, so every trip still walks down.
3. **Campaign upgrades.** Keep them (more "game", a reason to keep playing) or drop them (simpler, everything is about the code)? They never touch Trials either way.
4. **Python monsters.** Monsters are JavaScript for speed. Should players be able to write monster cards in Python too, at the cost of start-up time?
5. **Map size.** 30×30 per level keeps a level on screen at Advolition's tile size. Deeper bands could grow to 40×40 for longer walks home.
6. **Co-op.** A later two-robot mode (one scout, one hauler, coded by two players, sharing a vault) fits the engine, which already runs four robots. In scope, or a separate game?
