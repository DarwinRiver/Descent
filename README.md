# Descent
Rogue-like dungeons that are explored by a robot you code.

You write a program for a robot. It drops into a dungeon that goes down without end, collects loot, weapons, armor and devices, and banks its loot at the Stations it passes. The shafts only go down, the battery drains faster the deeper it goes, and death stops the game. Two records measure a robot: how deep it went and how much wealth it banked. Up to four robots can race side by side, each in its own copy of the same dungeon.

Descent builds on the engine, rules and robot API of [Advolition](https://github.com/ludocia/advolition): an Advolition robot's code is a Descent robot's starting point.

- **[Game design](Design/DESIGN.md)**: the expedition, the dungeon and its depth bands, monsters as programs, items and devices, the robot API, scoring, modes, and the plan for building it.

## Playing

Play it at https://ludocia.github.io/Descent/, or open `index.html` from a local web server (`python3 -m http.server` in this folder, then http://localhost:8000). The page loads the sample robots with `fetch`, so opening the file directly won't load them.

1. **Pick robots.** The workshop starts with the Delver sample. **Load sample…** swaps in another sample (Delver, Diver, Sneak, Brawler, First steps) or a lesson (0–8), in Python or JavaScript; **Load file** loads a `.py` or `.js` robot or a robot card image, **Save file** downloads its code as a `.py` or `.js` file, **Save card** downloads the robot as a card (its code is stored in the card's code strip, and the front shows its best result so far), and **Add robot** adds up to four for a race. Edit the code in place; it's kept in your browser.
2. **Pick a seed**, or leave it empty for a random one. The same seed always makes the same dungeon. **Dungeon** picks Normal (monsters and traps) or Calm (the same levels with nothing that attacks); Lessons 0–4 switch it to Calm when you load them, Lesson 5 back to Normal.
3. **Launch.** Each robot gets its own copy of the dungeon, side by side. The robot starts each level knowing nothing about it, and the map shows only what it knows: the tiles it has charted by scanning and exploring, the loot and monsters it has seen, and the traps it has found. The column beside it is the depth gauge (Stations are ◆), and the bar below is its energy; the white line marks about what it needs to reach the next Station. The **Speed** slider goes from 0.05× (a robot step every few seconds, to follow every move) to 200× and Max; the keys `-` and `+` (or `[` and `]`) halve and double it, and space pauses. At any speed, stretches where every robot is just waiting go by 20 times as fast.
   **Play** picks a **Race** (each robot in its own copy of the dungeon: they never meet) or a **Shared** dungeon (all robots in one dungeon at once, competing for the same loot, Shops and shafts; monsters attack whichever robot they see). Robots can't shoot each other; a robot that falls leaves its loot behind for the others.
4. When every expedition has ended, the results say who went deepest and banked most, with a recap and a tip for each robot. **Copy link** shares the seed.
5. **Run trials** on a robot to play it on 10 (or 50) seeds made from the **trial seeds** phrase. Change the code and run the trials again: the report compares the two versions seed by seed and says whether the change is a clear improvement. **Watch** replays any of the seeds.

**For teachers.** [`Teachers/`](Teachers/README.md) has a teaching guide (pacing for about 16 periods, a lesson plan for each, classroom setup, standards), a [rubric](Teachers/rubric.md), an [answer key](Teachers/answer-key.md) for every lesson's TRY THIS with measured results, a [worksheet](Teachers/worksheet.md), a one-page [reference card](Teachers/reference-card.md) and a [Python primer](Teachers/python-primer.md). Students hand in work with **Save file** (a `.py` or `.js` file) or **Save card** (a robot card image).

**Class tournament.** In the workshop, add a class's robots (files or robot cards, many at once), type the seeds and run: every robot plays the same dungeons and they're ranked by average score, with depth, wealth, endings and program errors, and CSV downloads.

**The challenge ladder.** Every other level brings one new challenge, which stays from then on: exploring (Depth 1), monsters (3), Stations and the first Warden (5), Shops and thieves (7), Water (9), sound (11), traps (13), heat (15), secrets (17), shadows (19) and swarms (21, The Deep). On arrival the robot finds a **scroll** that explains what is new and the code that handles it, in the robot's language. The arena pauses to show it (untick **Pause for scrolls** to keep going), and the workshop's **Scrolls** section keeps every scroll your robots have found.

**Monsters** are programs too: Rust Mites, Sentry Turrets, Scavengers and Rust Hounds. They see and hear (moving, scanning, shooting and descending all make noise), and the arena shows them as letters in their own colours, dim when the robot doesn't know about them, with shots and noise rings. The **Bestiary** in the workshop lists every kind your robots have met, with its stats and its full code. **Devices** (Milestone 4): Repair Kits and Battery Cells to use on the way, Keycards for vaults behind Locked Doors, Sensors that find hidden traps, Decoys, Mines, Sonar, EMP Charges, a Grapple, and more. Some are found as Unknown Devices, and a few of those are faulty. Traps (Alarms, Shock Plates, Snares and Pits) hide on the floor from Depth 13. **Shops** `$` (the first on Depth 7, then one level in each stretch of five, marked `$` on the depth gauge) buy loot for credits at half its worth and sell Repair Kits, Battery Cells and some gear and devices; credits don't count in the score, so a Shop is for turning loot that won't reach a Station into what gets the robot deeper. Lesson 7 (Trader) shows how. **Depth bands** (Milestone 5): below the Upper Workings come the Flooded Vaults (Depth 6–10: Water slows the robot and doubles EM damage), the Foundry (11–15: Vents that burn, Charging Pads that recharge), the Data Crypts (16–20: more vaults and traps) and The Deep (21+: everything). Each band has its own monsters (Leech Drones, Mimics, Brood Mothers, Slag Golems, Wisps, Archive Spiders), weapons and treasure, and every Station level has a **Warden** guarding its Drop Shaft (The Foreman, The Teller, Crucible, The Archivist, then Echoes): beat it for a Warden Core, or slip past. See the design's §15.1 for the milestones.

## Writing a robot
A robot is a Python or JavaScript file with a function `run` that returns an action, as in Advolition:

```python
from descent import *

def run(my):
    return gear_up(my) or bank(my) or recharge(my) or head_down(my)
```

Python robots run in the browser with Pyodide. The [descent library](Python/descent.py) gives them every helper in snake_case (`head_down`, `best_item(my, min_worth=20, affordable=True)`), and calls the same JavaScript helpers, so a Python robot plays exactly as its JavaScript twin. **Writing a robot** at the bottom of the workshop lists the actions, `my` and the helpers.

The [lessons](Samples/lessons) start from scratch and add one idea each, in both languages: 0 First steps, 1 Recharger, 2 Collector, 3 Banker, 4 Budgeter, 5 Survivor (monsters), 6 Quartermaster (devices). The samples in [Samples](Samples) are commented, with things to try:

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
