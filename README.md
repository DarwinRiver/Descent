# Descent
Rogue-like dungeons that are explored by a robot you code.

You write a program for a robot. It drops into a dungeon that goes down without end, collects loot, weapons, armor and devices, and banks its loot at the Stations it passes. The shafts only go down, the battery drains faster the deeper it goes, and death stops the game. Two records measure a robot: how deep it went and how much wealth it banked. Up to four robots can go down side by side, each in its own copy of the same dungeon, and compare their scores at the end.

Descent builds on the engine, rules and robot API of [Advolition](https://github.com/ludocia/advolition): an Advolition robot's code is a Descent robot's starting point.

- **[Game design](Design/DESIGN.md)**: the expedition, the dungeon and its depth bands, monsters as programs, items and devices, the robot API, scoring, modes, and the plan for building it.

## Playing

Play it at https://ludocia.github.io/Descent/, or open `index.html` from a local web server (`python3 -m http.server` in this folder, then http://localhost:8000). The page loads the sample robots with `fetch`, so opening the file directly won't load them.

The header links the four pages: the **Workshop**, the **Tutorials** (a gold dot on the link means a new one has unlocked), the **Bestiary** and the **Reference** (its code switches between Python and JavaScript).

1. **Pick robots.** The workshop starts with Lesson 0 in Python. **Load sample…** swaps in a lesson (0–8) or a sample (Delver, Diver, Sneak, Brawler, First steps), in Python or JavaScript; if you've edited the code, it asks first. **Load card** loads a robot from a robot card image, and **Save card** downloads the robot as a card: its code is stored in the card's code strip, and the front shows its best result so far. **Add robot** adds an empty slot, up to four, each with its own colour. Edit the code in place, with line numbers and colours for Python or JavaScript (Enter keeps the indentation, and indents after `:` or `{`); it's kept in your browser. A robot whose code is empty doesn't play, and is gone next visit.
2. **Pick a seed**, or leave it empty for a new random one. The same seed always makes the same dungeon.
3. **Launch.** Each robot goes down its own copy of the seed's dungeon, side by side, on the same clock. The copies are identical, so two copies of the same robot score exactly the same, and a difference in score comes from the code. Tick **Share one dungeon** (next to Launch) to put two or more robots in one dungeon together instead, competing for the same loot, Shops and shafts: monsters attack whichever robot they see, robots can't shoot each other, and a robot that falls leaves its loot behind for the others. The link carries this choice. Each robot starts each level knowing nothing about it, and its map shows only what it knows: the tiles it has charted by scanning and exploring, the loot and monsters it has seen, and the traps it has found. The key under the maps says what each mark means. The column beside each map is the depth gauge (Stations are ◆), and the bar below is its energy; the white line marks about what it needs to reach the next Station. The **Speed** slider goes from 0.05× (a robot step every few seconds) to 200× and Max; the keys `-` and `+` (or `[` and `]`) halve and double it, and space pauses. Stretches where every robot is just waiting go by 20 times as fast.
4. When every expedition has ended, the results rank the robots by score (equal scores tie), with a recap and a tip for each. **Copy link** shares the seed. To test a change, save a card of the robot before changing it, load that card into a second slot, and launch both on the same seed: the old and new versions go down identical copies of the dungeon side by side, the old one named "(saved card)". One seed is one dungeon, so try a few seeds before trusting a small difference.

**For teachers.** [`Teachers/`](Teachers/README.md) has a teaching guide (pacing for about 16 periods, a lesson plan for each, classroom setup, standards), a [rubric](Teachers/rubric.md), an [answer key](Teachers/answer-key.md) for every lesson's TRY THIS with measured results, a [worksheet](Teachers/worksheet.md), a one-page [reference card](Teachers/reference-card.md) and a [Python primer](Teachers/python-primer.md). Students hand in work as robot cards (**Save card**).

**The challenge ladder.** Every other level brings one new challenge, which stays from then on: exploring (Depth 1), loot (3), Stations (5), the gear cache (6), monsters (7), Shops and thieves (9), the first Warden (10), Water (11), sound (13), traps and The Teller (15), heat (17), secrets (19), shadows (21), swarms (23) and The Deep (26+). Reaching a challenge's depth unlocks its **tutorial**, which explains what is new and the code that handles it, in the robot's language. Tutorials don't interrupt the race: each one unlocks on the **Tutorials** page as your robots go deeper, and the arena's feed notes it.

**Monsters** are programs too, and the first ones arrive on Depth 7, after the first Station and the gear cache. They see and hear (moving, scanning, shooting and descending all make noise), and the arena shows them as letters in their own colours, dim when the robot doesn't know about them, with shots and noise rings. The **Bestiary** page lists every kind your robots have met, with its stats and its full code. **Devices**: Repair Kits and Battery Cells to use on the way, Keycards for vaults behind Locked Doors, Sensors that find hidden traps, Decoys, Mines, Sonar, EMP Charges, a Grapple, and more. Some are found as Unknown Devices, and a few of those are faulty. Traps (Alarms, Shock Plates, Snares and Pits) hide on the floor from Depth 15. **Shops** `$` (the first on Depth 9, then one level in each stretch of five) buy loot for credits at half its worth and sell Repair Kits, Battery Cells and some gear and devices; credits don't count in the score, so a Shop is for turning loot that won't reach a Station into what gets the robot deeper. Lesson 7 (Trader) shows how. **Depth bands**: the Upper Workings (Depth 1–10), the Flooded Vaults (11–15: Water slows the robot and doubles EM damage), the Foundry (16–20: Vents that burn, Charging Pads that recharge), the Data Crypts (21–25: more vaults and traps) and The Deep (26+: everything). Each band has its own monsters, weapons and treasure, and from Depth 10 every Station level has a **Warden** guarding its Drop Shaft (The Foreman, The Teller, Crucible, The Archivist, then two at once from Depth 30): beat it for a Warden Core, or slip past.

## Writing a robot
A robot is a Python or JavaScript file with a function `run` that returns an action, as in Advolition:

```python
from descent import *

def run(my):
    return gear_up(my) or bank(my) or recharge(my) or head_down(my)
```

Python robots run in the browser with Pyodide. The [descent library](Python/descent.py) gives them every helper in snake_case (`head_down`, `best_item(my, min_worth=20, affordable=True)`), and calls the same JavaScript helpers, so a Python robot plays exactly as its JavaScript twin. The **Reference** page lists the actions, `my` and the helpers.

The [lessons](Samples/lessons) start from scratch and add one idea each, in both languages: 0 First steps, 1 Recharger, 2 Collector, 3 Banker, 4 Budgeter, 5 Survivor (monsters), 6 Quartermaster (devices), 7 Trader (Shops), 8 Warden-breaker (Wardens). The samples in [Samples](Samples) are commented, with things to try:

- [first-steps](Samples/first-steps.py): the simplest robot. It walks to each shaft and never picks anything up.
- [diver](Samples/diver.py): dives, fights what it can beat, and grabs loot on Station levels.
- [delver](Samples/delver.py): fights or flees, listens, keeps Repair Kits and Battery Cells for the way down, and searches each Station level for loot (and its vault) while it can afford to.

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
