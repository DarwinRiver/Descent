# Descent for teachers

Descent is a free browser game where students write short programs, in Python or JavaScript, that control a robot. The robot explores a dungeon that goes down without end, collects loot, sends it home from Stations, and deals with monsters that are programs too. The challenge is to see how deep a robot can go and how much it can bank before it is destroyed or its battery runs flat. Students read working code, change it, test the change on many dungeons, and keep what helps.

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
| Iterative development: predict, test, compare, keep or undo | Every lesson, with **Run trials** |
| Reading results with uncertainty (better on 7 seeds, worse on 2; average ± uncertainty) | Run trials and the class tournament |

The dungeon also teaches as it goes: each time a robot first reaches a depth with something new (Stations, monsters, traps, Shops, Wardens…), the arena pauses and shows a **scroll** that explains it, with code in the robot's own language. The workshop's **Scrolls** section keeps every scroll a student's robots have found.

Pathfinding is used (`go_to`, `find_path`) but not taught; a strong class could study `distanceMap` in `Code/src/helpers.ts` as an extension.

## Pacing: about 16 periods of 50 minutes
The lessons are in each robot slot's **Load sample…** menu, under **Lessons (Python)** and **Lessons (JavaScript)**. Lessons 0–4 play in a **calm** dungeon (no monsters or traps), so students see what their code does; loading one switches the **Dungeon** setting to Calm, and Lesson 5 or later switches it back to Normal.

| Period | Topic | Students do |
|---|---|---|
| 1 | The game and Lesson 0 | Launch Lesson 0 and watch it explore; read its notes. Slow the speed slider down to follow it. Note the depth where its battery runs flat. |
| 2 | Lesson 1 | Recharging at Stations. TRY THIS: `Wait(10)` and `Wait(500)`; how much it charges each time. Race Lesson 0 and Lesson 1 on the same seed (**Add robot**). |
| 3 | Lesson 2 | Gear and loot: find, take and equip the Depth 2 supply cache; why carrying loot costs depth. TRY THIS: `maxSteps`. Fill in the [worksheet](worksheet.md). |
| 4 | Lesson 3 | Banking at Stations; priorities with `or`. TRY THIS: collect on every level. |
| 5–6 | Lesson 4 | Energy budgets and margins. TRY THIS: `MARGIN` 1.1 and 1.6 with **Run trials**; then switch the Dungeon to Normal and watch the monsters end it. |
| 7–8 | Lesson 5 | Monsters: fight or flee with `threat`; noise. Read a Sentry Turret's code in the **Bestiary**. TRY THIS: fetching a Railgun (the biggest single improvement in the lessons). |
| 9 | Lesson 6 | Devices: Repair Kits, Battery Cells, shields. TRY THIS: Heavy Plating; using vs banking Repair Kits. |
| 10 | Lesson 7 | Shops: selling, buying, credits. |
| 11 | Lesson 8 | Wardens: read The Teller's code in the Bestiary first; shields for each Warden; a margin of safety. |
| 12–14 | Project | Each student starts from Lesson 8 (or any lesson, or a sample such as Sneak or Brawler), sets its `@name`, makes and tests changes with **Run trials**, and writes down why on the worksheet. |
| 15 | Tournament | Students hand in their robots; run the [class tournament](#running-a-class-tournament) on seeds they haven't seen. |
| 16 | Shared dungeon (optional) | Race the class's top robots in one shared dungeon (**Play: Shared**), where they compete for the same loot, Shops and shafts. |

**A shorter unit (8 periods)**, for students new to programming: Lessons 0, 1, 3 and 4 (one period each, all calm), Lesson 5 (two periods), a two-period project starting from Lesson 5, then a tournament in calm or normal dungeons.

## Teaching with JavaScript instead
Every lesson and sample comes in JavaScript too: the same robots, under **Lessons (JavaScript)** and **Samples (JavaScript)**. Each plays exactly the same moves and scores as the Python version of the same name, so the pacing and the [answer key](answer-key.md) numbers apply. The JavaScript versions call `myData` what Python calls `my`, use camelCase helper names (`goTo` for `go_to`) and write actions with `new` (`new Scan()`). The reference in the workshop (**Writing a robot: actions and helpers**) covers both. Python and JavaScript robots can race each other and enter the same tournament.

## A lesson plan for each period
Every period has the same shape:

1. **Warm-up (5 min).** Show one robot's code on the projector and ask: what will this robot do? Then launch it and watch (the speed slider goes down to a quarter speed).
2. **Read (10 min).** Students load the lesson from **Load sample…** and read its notes, top to bottom. New ideas also come up in the scrolls as their robot goes deeper.
3. **Predict, change, test (25 min).** For each TRY THIS: write a prediction on the worksheet, change the code, then press **Run trials**. The first run records the robot as it is; after each change, Run trials plays the same seeds again and compares the two versions seed by seed: *a clear improvement*, *clearly worse*, or *no clear difference yet* (then **50 trials** settles it). **Watch** replays any single trial in the arena.
4. **Exit ticket (10 min).** One sentence: what did you change, what happened (with numbers), and why do you think it happened?

The [answer key](answer-key.md) gives the expected result of every TRY THIS. Students' own trial seeds differ from the key's, so their numbers will differ; the direction (better or worse) should match where the key calls a result clear.

## Setting up
- **Nothing to install.** The game runs in any up-to-date browser, including managed Chrome on Chromebooks, at https://ludocia.github.io/Descent/ .
- **Python runs in the browser.** The first Python robot downloads about 14 MB once (then the browser keeps it) and takes a second or two to start. On a slow school network, have students launch Lesson 0 at the start of period 1, so the download happens while you talk.
- **Memory on Chromebooks.** Each Python robot runs in its own Python interpreter. On 4 GB Chromebooks, race one or two Python robots at a time, and use the JavaScript samples as opponents (they play the same way). Pilot one class set of your own devices before the unit.
- **No accounts and no tracking.** The page loads only its own files, Python included: no sign-in, no analytics, no adverts. Robot programs run in a sandbox that can't reach the network or the student's files.
- **Where work is kept.** The workshop keeps each student's robots, trial results, records and found scrolls in that browser's local storage, so they're there next time on the same device and profile. On shared or guest-mode devices they're lost at sign-out, so have students press **Save file** (a `.py` or `.js` file) at the end of every period and keep it in their drive. **Load file** brings it back.
- **The same dungeon for everyone.** A seed (any word or phrase) always makes the same dungeon. Put one on the board, or share a link with it: `https://ludocia.github.io/Descent/?seed=class-1` (add `&dungeon=calm` for a calm one).
- **If the site is blocked.** Ask IT to allow ludocia.github.io, or host the game yourself: download the repository as a ZIP from GitHub, unzip it, and serve the folder from any web server (for example `python3 -m http.server` in the folder, then open http://localhost:8000). Opening `index.html` straight from the disk doesn't work, because browsers won't let a page load its lessons and Python from disk.

## Handing in work
Students can hand in either:
- **a file** (**Save file**: `Name-v1.0.py` or `.js`, plain text you can read and comment on), or
- **a robot card** (**Save card**: a PNG trading card with the robot's portrait, its best run, a listing of its code, and the whole program stored in a strip of blocks along the edge, so it still loads after being resized or shared).

Both load back into the workshop (**Load file**) and into the class tournament. Ask students to set `@name`, `@designer` (their name or initials) and `@version` at the top, and to explain their changes in `@description` or comments.

## Running a class tournament
Open **Class tournament** in the workshop.
1. **Add robot files or cards**: every student's file or card, as many as you like, Python or JavaScript, picked all at once. The same code added twice is skipped.
2. Type a **seeds** phrase students haven't used (**New** makes one) and choose 10, 25 or 50 seeds. The **Dungeon** setting picks normal or calm dungeons.
3. Press **Run the tournament**. Every robot plays every seed, one at a time. Four JavaScript robots on 10 seeds take under a minute; Python robots are slower. Run it on the teacher's computer.
4. Robots are ranked by average score ± its uncertainty, with depth, banked wealth, how runs ended and program errors. **Download ranking (CSV)** gives a spreadsheet; **Download every expedition (CSV)** lists each run.

The same robots on the same seeds always get the same results, so you can re-run a tournament to check it. Two robots whose averages differ by less than about twice their ± may swap places on other seeds: 50 seeds settles close places.

For a show at the end, put the top robots in the workshop slots, choose **Play: Shared**, and launch: they explore the same dungeon at once and compete for its loot (they can't shoot each other).

## Grading
Use the [rubric](rubric.md). Grade the process (predictions, trials, explanations) and the code, not the tournament place: one dungeon is mostly luck. The same robot can reach Depth 5 on one seed and Depth 14 on the next. Averages over many seeds (Run trials, or the tournament) are fair to compare; single runs aren't.

## Accessibility
- Everything can be reached with the keyboard. The code editor takes the Tab key for indenting.
- The speed slider runs from a quarter speed (a step about every 0.7 seconds) up to the maximum; Space pauses, and scrolls pause the race until Continue.
- Robots are named next to their colour in the feed and the results.
- The arena is drawn on a canvas, so a screen reader can't read the map itself; the feed, the recap and the results are text.

## Standards (suggested alignment)
Check these against the current version of your framework.
- **CSTA 3A:** AP-15 (justify the choice of control structures), AP-16 (design and iteratively develop programs), AP-17 (decompose problems), AP-21 (evaluate and refine programs), AP-23 (document design decisions).
- **CSTA 3B:** AP-14 (use libraries and APIs: the helpers), AP-21 (develop and use a testing approach), AP-22 (modify an existing program).
- **AP CSP:** Creative Development (iterative development, debugging), Algorithms and Programming (variables, selection, lists, procedures, simulation through `duel`), Data (interpreting averages and uncertainty over many trials).

Descent is a modify-and-extend project, so it doesn't fit the AP CSP Create performance task, which asks for a program with user input.

## Troubleshooting
- **An error with a line number:** the code has a mistake there; the message says what, often with a hint. Common ones: a misspelled name (names are case-sensitive), wrong indenting, a missing `:` after `if` or `def`, `new Scan()` in Python (Python has no `new`).
- **`'NoneType' object has no attribute 'x'`:** a helper found nothing and returned `None` (such as `best_item` with no item known, or `my.shaft` before the robot has seen the shaft). Check with `if best is not None:` first.
- **The robot stands still and scans:** it has charted everything it can reach and can't find the way down, or it's waiting at a Station to charge. Watch the feed, or slow the speed down.
- **"Stranded":** the battery ran flat between Stations. That's how calm-dungeon runs end; Lesson 4 is about putting it off.
- **Lesson 4 dies at once in a normal dungeon:** expected. Monsters arrive on Depth 3, and Lesson 4 neither fights nor runs: that's what Lesson 5 is for.
- **Run trials says "no clear difference yet":** ten seeds can only show a big difference. Choose **50 trials**.
- **Python takes a while to start:** the first Python robot downloads the Python interpreter. Wait, or try again once the network is less busy; after that it comes from the browser's cache.
- **The tab crashes or the page goes blank:** the computer ran out of memory. Race fewer Python robots at once (see Setting up).
- **Work is gone:** it was in another browser, profile or a guest session. Load the saved file or card.
