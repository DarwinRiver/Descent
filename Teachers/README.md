# Descent for teachers

Descent is a free browser game where students write short programs, in Python or JavaScript, that control a robot. The robot explores a dungeon that goes down without end, collects loot, sends it home from Stations, and deals with monsters that are programs too. The challenge is to see how deep a robot can go and how much it can bank before it is destroyed or its battery runs flat. Students read working code, change it, test the change on several dungeons, and keep what helps.

This folder has what you need to teach a unit with it:

- this guide: what students learn, pacing, lesson plans, classroom setup, privacy and standards;
- [rubric.md](rubric.md): a grading rubric that rewards testing and reasoning, not luck;
- [answer-key.md](answer-key.md): what each lesson's TRY THIS should show, with measured results;
- [worksheet.md](worksheet.md): a predict, test, record sheet for every change a student makes;
- [reference-card.md](reference-card.md): a one-page printable reference for students;
- [python-primer.md](python-primer.md): the Python students meet in each lesson, for a quick review first.

## Who it's for
- **Course:** an introductory programming course after a few weeks of Python (or JavaScript), or AP Computer Science Principles. Lesson 0 is a dozen lines of plain code (a function, `if`, `return`). Later lessons add the game's helper functions, `None`, `or` chains, lists, a dictionary and the odd `lambda`; the [primer](python-primer.md) covers them.
- **Age:** about 13 and up. The text reads at around grade 6 to 8; the code is the hard part.
- **Content:** robots fire Blasters at "monsters" (other programs, drawn as letters on a grid) and can be "destroyed". There's no blood or gore. Death ends the expedition: the score is what the robot banked plus how deep it got.

## What students learn
| Idea | Where |
|---|---|
| A program as a loop: the game calls `run(my)` every turn; read the situation, return one action | Lesson 0 |
| Conditions; `None` for "not found yet"; exploring with incomplete information | Lesson 0 |
| State in the world, not in the program: the battery, the next Station | Lesson 1 |
| Using a library of helper functions (an API); trade-offs (loot costs energy) | Lesson 2 |
| Priorities with `or`: each helper returns an action or `None` | Lesson 3 |
| Arithmetic models and safety margins: "only start what you can finish" | Lesson 4 |
| Deciding with a simulation (`duel`, `threat`); sensing (scans, noise) | Lesson 5 |
| Resources and when to spend them; writing your own small functions | Lesson 6 |
| Economics: selling, buying, prices; lists of wants | Lesson 7 |
| Planning for a known opponent: reading the monster's code in the Bestiary; data in a dictionary; margins of safety | Lesson 8 |
| Debugging from error messages, the robot's log and watching the arena | Every lesson |
| Iterative development: predict, test, compare, keep or undo | Every lesson: the old and new versions side by side on the same seed |
| Reading results with uncertainty (better on 3 seeds, worse on 1; one seed is only one dungeon) | Comparing versions, and the class competition |

The dungeon also teaches as it goes: each time a robot first reaches a depth with something new (loot, Stations, the gear cache, monsters, Shops, Wardens, traps…), it unlocks that part of the **Tutorials** page, which explains what is new, with code in the robot's own language. The arena's feed notes each one ("Unlocked a tutorial: …"), and the Tutorials page keeps every tutorial a student's robots have unlocked.

Pathfinding is used (`go_to`, `find_path`) but not taught; a strong class could study `distanceMap` in `Code/src/helpers.ts` as an extension.

## Pacing: about 16 periods of 50 minutes
The lessons are in each robot slot's **Load sample…** menu, under **Lessons (Python)** and **Lessons (JavaScript)**. Every dungeon has monsters, but they don't arrive until Depth 7: the levels above are quiet, so Lessons 0–4 have room to show what their code does (loot from Depth 3, the first Station on Depth 5, the gear cache on Depth 6) before monsters end their expeditions. Lesson 5 is the first that fights back.

| Period | Topic | Students do |
|---|---|---|
| 1 | The game and Lesson 0 | Launch Lesson 0 and watch it explore; read its notes. Slow the speed slider down to follow it. Note the depth where it ends, and what ends it. |
| 2 | Lesson 1 | Recharging at Stations: watch it charge at the Depth 5 Station. TRY THIS: `Wait(10)` and `Wait(500)`. Launch Lesson 0 and Lesson 1 together on the same seed (**Add robot**): why do they end in the same place? |
| 3 | Lesson 2 | Gear and loot: find, take and equip the Depth 6 supply cache; why carrying loot (and scanning every step) costs depth. TRY THIS: `maxSteps`. Fill in the [worksheet](worksheet.md). |
| 4 | Lesson 3 | Banking at Stations; priorities with `or`. TRY THIS: collect on every level. |
| 5–6 | Lesson 4 | Energy budgets and margins. TRY THIS: `MARGIN` and `COLLECT_BEFORE`, old and new side by side; then add `defend(my) or` in front of `gear_up` and watch it get past the first monsters. |
| 7–8 | Lesson 5 | Monsters: fight or flee with `threat`; noise. Read a Sentry Turret's code in the **Bestiary**. TRY THIS: scanning less often; fetching a Railgun. |
| 9 | Lesson 6 | Devices: Repair Kits, Battery Cells, shields. TRY THIS: Heavy Plating; using vs banking Repair Kits. |
| 10 | Lesson 7 | Shops: selling, buying, credits. |
| 11 | Lesson 8 | Wardens: read The Foreman's code in the Bestiary first (it guards Depth 10); shields for each Warden; a margin of safety. |
| 12–14 | Project | Each student starts from Lesson 8 (or any lesson, or a sample such as Sneak or Brawler), sets its `@name`, makes changes and tests each one against the saved old version, and writes down why on the worksheet. |
| 15 | Competition | Students hand in their robot cards; run the [class competition](#running-a-class-competition) on seeds they haven't seen. |
| 16 | Final (optional) | Launch the class's top four robots together on a few new seeds, on the projector. |

**A shorter unit (8 periods)**, for students new to programming: Lessons 0, 1, 3 and 4 (one period each), Lesson 5 (two periods), a two-period project starting from Lesson 5, then a class competition.

## Teaching with JavaScript instead
Every lesson and sample comes in JavaScript too: the same robots, under **Lessons (JavaScript)** and **Samples (JavaScript)**. Each plays exactly the same moves and scores as the Python version of the same name, so the pacing and the [answer key](answer-key.md) numbers apply. The JavaScript versions call `myData` what Python calls `my`, use camelCase helper names (`goTo` for `go_to`) and write actions with `new` (`new Scan()`). The **Reference** page covers both. Python and JavaScript robots can launch side by side, or share one dungeon.

## A lesson plan for each period
Every period has the same shape:

1. **Warm-up (5 min).** Show one robot's code on the projector and ask: what will this robot do? Then launch it and watch (slow the speed slider down to follow it).
2. **Read (10 min).** Students load the lesson from **Load sample…** and read its notes, top to bottom. New ideas also come up in the tutorials as their robot goes deeper.
3. **Predict, change, test (25 min).** For each TRY THIS: write a prediction on the worksheet, press **Save card**, then change the code. **Load card** the saved card into a second slot (**Add robot**) and **Launch** both on the same seed: the old and new versions go down identical copies of the dungeon side by side, and the results rank them by score. Any difference comes from the code, but one seed is only one dungeon: try a few seeds (any word: the same seed always makes the same dungeon) before trusting a small difference.
4. **Exit ticket (10 min).** One sentence: what did you change, what happened (with numbers), and why do you think it happened?

The [answer key](answer-key.md) gives the expected result of every TRY THIS, averaged over 20 seeds. Students try only a few seeds, so their numbers will differ; the direction (better or worse) should match where the key calls a result clear. Each robot has its own copy of the dungeon (unless **Share one dungeon** is ticked), so it plays exactly as it would alone.

## Setting up
- **Nothing to install.** The game runs in any up-to-date browser, including managed Chrome on Chromebooks, at https://ludocia.github.io/Descent/ .
- **Python runs in the browser.** The first Python robot downloads about 14 MB once (then the browser keeps it) and takes a second or two to start. On a slow school network, have students launch Lesson 0 at the start of period 1, so the download happens while you talk.
- **Memory on Chromebooks.** Each Python robot runs in its own Python interpreter. On 4 GB Chromebooks, launch one or two Python robots at a time, and use the JavaScript samples as opponents (they play the same way). Pilot one class set of your own devices before the unit.
- **No accounts and no tracking.** The page loads only its own files, Python included: no sign-in, no analytics, no adverts. Robot programs run in a sandbox that can't reach the network or the student's files.
- **Where work is kept.** The workshop keeps each student's robots, records and unlocked tutorials in that browser's local storage, so they're there next time on the same device and profile. On shared or guest-mode devices they're lost at sign-out, so have students press **Save card** at the end of every period and keep the card in their drive. **Load card** brings it back.
- **The same dungeon for everyone.** A seed (any word) always makes the same dungeon. Put one on the board, or share a link with it: `https://ludocia.github.io/Descent/?seed=class-1`.
- **If the site is blocked.** Ask IT to allow ludocia.github.io, or host the game yourself: download the repository as a ZIP from GitHub, unzip it, and serve the folder from any web server (for example `python3 -m http.server` in the folder, then open http://localhost:8000). Opening `index.html` straight from the disk doesn't work, because browsers won't let a page load its lessons and Python from disk.

## Handing in work
Students hand in a **robot card** (**Save card**): a PNG trading card with the robot's portrait, its best run, a listing of its code, and the whole program stored in a strip of blocks along the edge, so it still loads after being resized or shared. **Load card** loads it back into a workshop slot, where you can read the code and launch it. Ask students to set `@name`, `@designer` (their name or initials) and `@version` at the top, and to explain their changes in `@description` or comments.

## Running a class competition
1. Put up to four robots in the workshop: **Load card** in each slot (**Add robot** for more slots), from the students' cards.
2. Leave **Share one dungeon** unticked, type a **Seed** students haven't seen, and **Launch**. Each robot goes down its own copy of the dungeon, side by side, so the slot order doesn't matter and the scores compare the programs alone. The results rank them by score.
3. Run several seeds and add up each robot's scores: the same robot can reach Depth 7 on one seed and Depth 14 on the next.

For a larger class, run heats of four and put the winners into a final. The same robots on the same seed always play out the same way, so you can re-run a heat to check it.

For a fun round, tick **Share one dungeon**: the robots go down one dungeon together, on one clock, competing for the same loot, Shops and shafts (they can't shoot each other). Who went where first counts too, so don't use it for the ranking: in a playtest, two identical copies of one robot didn't tie, and changing the slot order changed a heat's winner.

## Grading
Use the [rubric](rubric.md). Grade the process (predictions, tests, explanations) and the code, not the competition place: one seed is only one dungeon. Results added up over several seeds are fair to compare; single runs aren't.

## Accessibility
- Everything can be reached with the keyboard. The code editor takes the Tab key for indenting.
- The speed slider runs from 0.05× (a robot step every few seconds) up to Max; and Space pauses.
- Robots are named next to their colour in the feed and the results.
- The arena is drawn on a canvas, so a screen reader can't read the map itself; the feed, the recap and the results are text.

## Standards (suggested alignment)
Check these against the current version of your framework.
- **CSTA 3A:** AP-15 (justify the choice of control structures), AP-16 (design and iteratively develop programs), AP-17 (decompose problems), AP-21 (evaluate and refine programs), AP-23 (document design decisions).
- **CSTA 3B:** AP-14 (use libraries and APIs: the helpers), AP-21 (develop and use a testing approach), AP-22 (modify an existing program).
- **AP CSP:** Creative Development (iterative development, debugging), Algorithms and Programming (variables, selection, lists, procedures, simulation through `duel`), Data (interpreting results over several seeds, and how much one dungeon is luck).

Descent is a modify-and-extend project, so it doesn't fit the AP CSP Create performance task, which asks for a program with user input.

## Troubleshooting
- **An error with a line number:** the code has a mistake there; the message says what, often with a hint. Common ones: a misspelled name (names are case-sensitive), wrong indenting, a missing `:` after `if` or `def`, `new Scan()` in Python (Python has no `new`).
- **`'NoneType' object has no attribute 'x'`:** a helper found nothing and returned `None` (such as `best_item` with no item known, or `my.shaft` before the robot has seen the shaft). Check with `if best is not None:` first.
- **The robot stands still and scans:** it has charted everything it can reach and can't find the way down, or it's waiting at a Station to charge. Watch the feed, or slow the speed down.
- **"Stranded":** the battery ran flat between Stations. Lesson 2 strands on Depth 3–5 in about half its runs, from carrying too much and scanning every step; Lessons 3 and 4 are about putting it off.
- **Lessons 0–4 never get much past Depth 7:** expected. Monsters arrive on Depth 7, and these lessons don't fight back. Lessons 3 and 4 carry a Blaster but never fire it, so they bump into the first monster 100 times and their program is stopped. Adding `defend(my) or` (Lesson 4's TRY THIS), or Lesson 5, fixes that.
- **The old and new versions swap places from seed to seed:** one seed is only one dungeon. Try more seeds before deciding.
- **Python takes a while to start:** the first Python robot downloads the Python interpreter. Wait, or try again once the network is less busy; after that it comes from the browser's cache.
- **The tab crashes or the page goes blank:** the computer ran out of memory. Launch fewer Python robots at once (see Setting up).
- **Work is gone:** it was in another browser, profile or a guest session. Load the saved card.
