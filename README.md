# Descent
Rogue-like dungeons that are explored by a robot you code.

You write a program for a robot. It drops into a dungeon that goes down without end, collects loot, weapons, armor and devices, and banks its loot at the Stations it passes. The shafts only go down, the battery drains faster the deeper it goes, and death stops the game. Two records measure a robot: how deep it went and how much wealth it banked. Up to four robots can race side by side, each in its own copy of the same dungeon.

Descent builds on the engine, rules and robot API of [Advolition](https://github.com/ludocia/advolition): an Advolition robot's code is a Descent robot's starting point.

- **[Game design](Design/DESIGN.md)**: the expedition, the dungeon and its depth bands, monsters as programs, items and devices, the robot API, scoring, modes, and the plan for building it.

## Playing (Milestone 1)
Play it at https://ludocia.github.io/Descent/, or open `index.html` from a local web server (`python3 -m http.server` in this folder, then http://localhost:8000). The page loads the sample robots with `fetch`, so opening the file directly won't load them.

1. **Pick robots.** The workshop starts with the Delver sample. **Load sample…** swaps in another (Delver, Diver, First Steps), **Load file** loads a `.js` robot, and **Add robot** adds up to four for a race. Edit the code in place; it's kept in your browser.
2. **Pick a seed**, or leave it empty for a random one. The same seed always makes the same dungeon.
3. **Launch.** Each robot gets its own copy of the dungeon, side by side. The map shows the level as it really is: dim where the robot hasn't scanned, with loot it hasn't seen faded. The column beside it is the depth gauge (Stations are ◆), and the bar below is its energy; the white line marks about what it needs to reach the next Station.
4. When every expedition has ended, the results say who went deepest and banked most, with a recap and a tip for each robot. **Copy link** shares the seed.

Milestone 1 has no monsters yet, and robots are written in JavaScript; Python robots come in Milestone 2. See the design's §15.1 for the milestones.

## Writing a robot
A robot is a JavaScript file with a function `run(myData)` that returns an action, as in Advolition. **Writing a robot** at the bottom of the workshop lists the actions, `myData` and the helpers. The samples in [Samples](Samples) are commented, with things to try:

- [first-steps.js](Samples/first-steps.js): the simplest robot. It walks to each shaft and never picks anything up.
- [diver.js](Samples/diver.js): dives, and grabs loot on Station levels.
- [delver.js](Samples/delver.js): dives, and searches each Station level for loot while it can afford to.

## Building and testing
The game is TypeScript in `Code/src`, compiled to `Code/dist`, which `index.html` loads directly:

```bash
cd Code && npx -p typescript tsc -p .
```

Commit the updated `Code/dist` along with the source, since GitHub Pages serves it as is.

Headless tools, in Node (they use the compiled `Code/dist`):

```bash
node tools/test.js
```

```bash
node tools/run.js Samples/delver.js
```

```bash
node tools/measure.js 20
```

`test.js` checks the engine (levels depend only on the seed and depth, the same code on the same seed always plays out the same, Stations, banking, depth pressure, how expeditions end). `run.js` runs a robot on 10 seeds (or the seeds you list) and prints how each expedition ended. `measure.js` measures how much crossing a level costs, which sets `typicalCrossing` in `Code/src/rules.ts`, where all the game's settings are.
