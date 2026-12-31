# Descent
Rogue-like dungeons that are explored by a robot you code.

You write a program for a robot. It drops into a dungeon that goes down without end, collects loot, weapons, armor and devices, and banks its loot at the Stations it passes. The shafts only go down, the battery drains faster the deeper it goes, and death stops the game. Two records measure a robot: how deep it went and how much wealth it banked. Up to four robots can go down side by side, each in its own copy of the same dungeon, and compare their scores at the end.

Descent builds on the engine, rules and robot API of [Advolition](https://github.com/DarwinRiver/Advolition): an Advolition robot's code is a Descent robot's starting point.

- **[Game design](Design/DESIGN.md)**: the expedition, the dungeon and its depth bands, monsters as programs, items and devices, the robot API, scoring, modes, and the plan for building it.

## Playing

Play it at https://darwinriver.github.io/Descent/, or open `index.html` from a local web server (`python3 -m http.server` in this folder, then http://localhost:8000). The page loads the sample robots with `fetch`, so opening the file directly won't load them.

The site is laid out like Advolition's. The header links **Home** (watch four sample robots go down, and download their cards), **The Workshop** (load and edit robots, name a dungeon, launch), **The Dungeon** (the race itself) and **The Library**, a menu of: **How to play** (the player's guide, made from [Guide/how-to-play.md](Guide/how-to-play.md)), the **Tutorials** (a gold dot means a new one has unlocked), the **Bestiary**, the **Treasury** (every item your robots have found: its picture, worth, bulk, where it turns up and what it does; a gold dot means new finds), the **Dictionary** (`reference.html`: every action, helper and `myData` field; its code switches between Python and JavaScript, and it's also a button in The Workshop) and **For teachers**. A gold dot on The Library means something new inside. Arriving with a `?dungeon=` link opens The Workshop.

1. **Pick robots.** The workshop starts with Lesson 0 in Python. **Load sample…** swaps in a lesson (0–5) or a sample (Delver, Diver, Sneak, Brawler, First steps), in Python or JavaScript; if you've edited the code, it asks first. **Load card** loads a robot from a robot card image, and **Save card** downloads the robot as a card: its code is stored in the card's code strip, and the front shows its best result so far. **Add robot** adds an empty slot, up to four, each with its own colour. Edit the code in place, with line numbers and colours for Python or JavaScript (Enter keeps the indentation, and indents after `:` or `{`); it's kept in your browser. A robot whose code is empty doesn't play, and is gone next visit.
2. **Pick a dungeon.** Type a name in the **Dungeon** box, press the dice next to it for a random, memorable one (such as "Sunken Copper Crypt"), or leave it empty for a new random one. The dungeon's name is its seed: the same name always makes the same dungeon, and the same robot in it always does the same (levels, monsters and the robot's own `Math.random` all come from it). Capitals, spaces and punctuation don't matter: "Ember Falls!" and `emberfalls` are the same dungeon.
3. **Launch.** Each robot goes down its own copy of the dungeon, side by side, on the same clock. The copies are identical, so two copies of the same robot score exactly the same, and a difference in score comes from the code. Tick **Share one dungeon** (next to Launch) to put two or more robots in one dungeon together instead, competing for the same loot, Shops and shafts: monsters attack whichever robot they see, robots can't shoot or hear each other, and a robot that falls leaves its loot behind for the others. Tick **Expedition team** instead to send them down as a team, with one shared map of each level, a full view of each other (`teammates`), calls every robot understands (`heal`, `charge`, `attack`, `scout`), a radio (`Say`) and one score: what they all banked, plus the deepest robot's depth and each Warden passed, counted once. The link carries this choice. Each robot starts each level knowing nothing about it, and its map shows only what it knows: the tiles it has charted by scanning and exploring, the loot and monsters it has seen, and the traps it has found. The key under the maps says what each mark means. The column beside each map is the depth gauge (Stations are ◆), and the bar below is its energy; the white line marks about what it needs to reach the next Station. The **Speed** slider starts at 1× and goes from 0.05× (a robot step every few seconds) to 200× and Max; all the way left pauses; the keys `-` and `+` (or `[` and `]`) halve and double it, and space pauses and resumes. Stretches where every robot is just waiting go by 20 times as fast.
4. An expedition ends when the robot is destroyed, stranded (its battery ran flat), Stuck (a monster blocked its way 100 turns in a row) or stopped (its program failed 100 turns in a row). When every expedition has ended, the results rank the robots by score (equal scores tie), with a recap and a tip for each. The results' heading names the dungeon ("Lesson 5 wins in Sunken Copper Crypt"); **Again in the same dungeon** and **Again in a new dungeon** launch again. The page's address carries the dungeon as `?dungeon=` (older `?seed=` links still work), so copying it shares the dungeon. To test a change, save a card of the robot before changing it, load that card into a second slot, and launch both in the same dungeon: the old and new versions go down identical copies of the dungeon side by side, the old one named "(saved card)". One dungeon is one test, so try a few dungeons before trusting a small difference.

**Sprites.** The map's pictures are in `Graphics/sprites.png` (with a 4× `sprites-preview.png`), made by `python3 tools/sprites.py` (Pillow), which also writes `Code/src/sprite_index.ts`: edit the script and run it again to change them.

**For teachers.** The game's [For teachers](https://darwinriver.github.io/Descent/teachers.html) page (made from [`Teachers/`](Teachers/README.md) by `node tools/pages.js`, which also builds How to play and keeps every page's header the same: edit the Markdown, then run it) has a teaching guide (pacing for about 12 periods, a lesson plan for each, classroom setup, standards), a [rubric](Teachers/rubric.md), an [answer key](Teachers/answer-key.md) for every lesson's TRY THIS with measured results, a [worksheet](Teachers/worksheet.md), a one-page [reference card](Teachers/reference-card.md) and a [Python primer](Teachers/python-primer.md). Students hand in work as robot cards (**Save card**).

**The dungeon.** A robot sets out with a Scanner and a battery of 4,500, and every action costs more energy the deeper it is (1 + 0.03 × (depth − 1) times as much). It can equip 5 items and carry 8. **Stations** ◆ (Depth 3, then every 5th level: 5, 10, 15…, plus one on Depth 21, just past The Foreman) charge the battery, repair Armor and bank loot. Each holds one full battery for each robot on each level (`my.stationCharge`; repairs draw on it too): one charge, not a level's worth of round trips. Station levels carry half the usual loot. A supply cache in the Landing room of Depth 5 holds a **Capacitor** (+4,000 battery). **Shops** `$` (the first on Depth 9, then one level in each stretch of five: 12–14, 17–19…, never on a Station level) buy loot for credits at half its worth and sell Battery Cells (6,000 energy each, at 1.4 times their worth: 77 credits on Depth 9), Repair Kits and a few kinds of gear and devices; credits don't count in the score, so a Shop is for turning loot into what gets the robot deeper. A second cache on Depth 15 holds a Blaster, Armor and a Kinetic Shield (weapons, shields and Armor aren't found as loot above Depth 16, though a Shop may sell some), and **monsters** arrive on Depth 16. They are programs too: they see and hear (moving, scanning, shooting and descending all make noise), and the arena shows them as letters in their own colours, dim when the robot doesn't know about them, with shots and noise rings. The **Bestiary** page lists every kind your robots have met (or have come within a level of: it shows a monster once a robot reaches the level above where it first lives), with its stats and its full code. From Depth 20 every Station level has a **Warden** guarding its Drop Shaft (The Foreman 20, The Teller 25, Crucible 30, The Archivist 35, then two at once from Depth 40): beat it for a Warden Core (worth 500 × the band: 500 on Depth 20, 1,000 on 25), or slip past. A Warden stays near the Shaft, but shooting it from afar doesn't work: The Foreman hunts down whoever shoots it, and The Teller ducks out of the line of fire and stays out of the shooter's sight for a while (hit from afar again, or with no cover, it comes after the shooter), and Crucible leaves the shaft to hunt a robot that shoots it from afar, then goes back to it. Walking past isn't free either: Crucible's flares (20 thermal) and bite (15) hurt even an armored robot that doesn't time them or wear a Thermal Shield, and The Archivist's EM bolts (5, range 6) call for an EM Shield. Scavengers never take a Warden Core. **Depth bands**: the Upper Workings (Depth 1–20), the Flooded Vaults (21–25: Water slows the robot and doubles EM damage), the Foundry (26–30: from 27, Vents that burn and Charging Pads that recharge), the Data Crypts (31–35: more vaults and traps) and The Deep (36+: everything). Traps and Shrines hide from Depth 25; vaults behind Locked Doors, Keycards and Unknown Devices (a few of them faulty) from 29; turret rooms and nests from 33. **Devices**: Repair Kits and Battery Cells to use on the way, Keycards, Sensors that find hidden traps, Decoys, Mines, Sonar, EMP Charges, a Grapple, and more.

**Tutorials.** Reaching a new depth for the first time unlocks the matching **tutorial**, which explains what is new and the code that handles it, in the robot's language: Exploring (Depth 1), Stations (3), Gear (5), Shops (9), Monsters (15), Sound (19), The Foreman (20), Water (21), Traps and The Teller (25), Heat (27), Secrets (29), Crucible (30), Shadows (31), Swarms (33), The Archivist (35) and Echoes (40). Tutorials don't interrupt the race: each one unlocks quietly on the **Tutorials** page, and the arena's feed notes it.

**Score** = banked wealth + 10 × depth² + 2,000 for each Warden the robot gets past. A Warden counts as passed once the robot stands on a Station below it: the Station on Depth 21 for The Foreman (Depth 20), the one on 30 for The Teller (25), and so on.

## Writing a robot
A robot is a Python or JavaScript file with a function `run` that returns an action, as in Advolition:

```python
from descent import *

def run(my):
    return gear_up(my) or bank(my) or recharge(my) or head_down(my)
```

Python robots run in the browser with Pyodide. The [descent library](Python/descent.py) gives them every helper in snake_case (`head_down`, `best_item(my, min_worth=20, affordable=True)`), and calls the same JavaScript helpers, so a Python robot plays exactly as its JavaScript twin. The **Dictionary** page (in The Library) lists the actions, `my` and the helpers.

The [lessons](Samples/lessons) are a ladder, in both languages. Each lesson is the one before it plus one new skill, and that skill gets the robot past one more gate in the dungeon (and so unlocks the next tutorial):

| Lesson | New skill | Usually ends (20 seeds) |
|---|---|---|
| 0 First steps | explore, find the shaft, descend | battery flat around Depth 5–6 (average 5.6) |
| 1 Recharger | charge at Stations | flat between the Stations on 5 and 10 (8.9) |
| 2 Outfitter | find, take and equip the Capacitor | flat between the Stations on 10 and 15 (14.1) |
| 3 Trader | Shops: sell loot, buy and use Battery Cells | Stuck behind the first monsters on Depth 16–19 (17.0) |
| 4 Survivor | fight or flee; the combat cache on Depth 15 | The Foreman on Depth 20 (18.8) |
| 5 Warden-breaker | Wardens, shields, Repair Kits | past the Foreman to the Station on 21 in 8 of 20 runs, then a flat battery or a monster on Depth 22–30 (20.9) |

The samples in [Samples](Samples) are commented, with things to try:

- [first-steps](Samples/first-steps.py): the simplest robot. It charges at each Station, walks to each shaft and never picks anything up.
- [diver](Samples/diver.py): dives, fights what it can beat, and grabs loot on Station levels.
- [delver](Samples/delver.py): fights or flees, listens, keeps Repair Kits and Battery Cells for the way down, and searches each Station level for loot (and its vault) while it can afford to.
- [sneak](Samples/sneak.py): never starts a fight; keeps quiet near monsters and throws Decoys.
- [brawler](Samples/brawler.py): fights every monster it would beat, Wardens included.

On 20 seeds, Sneak reaches Depth 16.3 on average and banks 1,175, Delver 15.3 and 715, Brawler 14.9 and 914, and Diver 13.9 and 401. Unlike the lessons, they bank loot (the lessons sell theirs at Shops), and none of them buys at Shops.

Four more samples are an [expedition team](Samples/team) that works through the built-in calls (load all four and tick **Expedition team**):

- [scout](Samples/team/scout.py): goes first and finds the way; the others wait for it, then walk straight there. Short of energy at a shaft, it tops up or waits for a cell before going down.
- [fighter](Samples/team/fighter.py): follows, collects loot at Station levels, and attacks each Warden together with the Scout.
- [hauler](Samples/team/hauler.py): carries no weapon and more loot, and stays by the Station on a Warden's level until the Warden is gone.
- [supplier](Samples/team/supplier.py): picks up and buys Battery Cells, and brings one to whoever would run flat first.

On 40 dungeons the four score 22,353 on average, and 18,158 without the Supplier (a second Hauler in its place does better: 25,448). They also open Twin Doors, treasure rooms that take two robots. The calls work between strangers too: Lesson 5, Delver and Sneak score 10,658 as a team, and 12,786 with `askForHelp(myData) || helpTeam(myData)` added before `headDown` (`node tools/run.js` doesn't play teams; use `runShared` with `{ team: true }`).

Monster programs are in [Monsters](Monsters): reading them is how you find their weaknesses.

## Building and testing
The game is TypeScript in `Code/src`, compiled to `Code/dist`, which `index.html` loads directly:

```bash
cd Code && npx -p typescript tsc -p .
```

Commit the updated `Code/dist` along with the source, since GitHub Pages serves it as is.

The site is published by the [Pages workflow](.github/workflows/pages.yml) on every push to `main`: it runs the engine tests and publishes the repository as it is. Pages must be set to deploy from GitHub Actions (Settings → Pages → Source: GitHub Actions).

Headless tools, in Node (they use the compiled `Code/dist`):

```bash
node tools/test.js
```

Robot cards are checked in a browser (Chromium, through Playwright); `--write` also remakes the sample cards in `Samples/cards`:

```bash
node tools/cards-test.js
```

```bash
node tools/run.js Samples/delver.js
```

```bash
node tools/measure.js 20
```

```bash
node tools/pyparity.js Samples/delver.js Samples/delver.py trial-1 trial-2
```

`test.js` checks the engine (levels and monsters depend only on the seed and depth, the same code on the same seed always plays out the same, Stations, banking, depth pressure, fighting, how expeditions end). `run.js` runs a robot on 10 seeds (or the seeds you list) and prints how each expedition ended. `measure.js` measures how much crossing a level costs, which sets `typicalCrossing` in `Code/src/rules.ts`, where all the game's settings are. `pyparity.js` plays a JavaScript robot and its Python twin on the same seeds in Chromium (with Playwright) and checks they make the same move every turn; it also reports how long Python takes to start and to decide.
