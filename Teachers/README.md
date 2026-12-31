# Descent for teachers

Descent is a free browser game where students write short programs, in Python or JavaScript, that control a robot. The robot explores a dungeon that goes down without end, collects loot, sends it home from Stations, and deals with monsters that are programs too. The challenge is to see how deep a robot can go and how much it can bank before it is destroyed or its battery runs flat. Students read working code, change it, test the change on several dungeons, and keep what helps.

The teacher pack has what you need to teach a unit with it:

- this guide: what students learn, pacing, lesson plans, classroom setup, privacy and standards;
- [rubric.md](rubric.md): a grading rubric that rewards testing and reasoning, not luck;
- [answer-key.md](answer-key.md): what each lesson's TRY THIS should show, with measured results;
- [worksheet.md](worksheet.md): a predict, test, record sheet for every change a student makes;
- [reference-card.md](reference-card.md): a one-page printable reference for students;
- [python-primer.md](python-primer.md): the Python students meet in each lesson, for a quick review first.

## Who it's for
- **Course:** an introductory programming course after a few weeks of Python (or JavaScript), or AP Computer Science Principles. Lesson 0 is a dozen lines of plain code (a function, `if`, `return`). Later lessons add the game's helper functions, `None`, `or` chains, lists, a dictionary and the odd `lambda`; the [primer](python-primer.md) covers them.
- **Age:** about 13 and up. The text reads at around grade 6 to 8; the code is the hard part.
- **Content:** robots fire Blasters at "monsters" (other programs, drawn as letters on a grid) and can be "destroyed". There's no blood or gore. Death ends the expedition: the score is what the robot banked plus how deep it got, plus a bonus for each Warden it got past (counted once the robot reaches the Station below that Warden).

## What students learn
| Idea | Where |
|---|---|
| A program as a loop: the game calls `run(my)` every turn; read the situation, return one action | Lesson 0 |
| Conditions; `None` for "not found yet"; exploring with incomplete information | Lesson 0 |
| State in the world, not in the program: the battery, the next Station; combining conditions with `and` | Lesson 1 |
| Using a library of helper functions (an API); priorities with `or`: each helper returns an action or `None`; gear does nothing until it's equipped | Lesson 2 |
| Writing your own small function; lists, a list comprehension and sorting; trade-offs (loot weighs, credits buy energy) | Lesson 3 |
| Deciding with a simulation (`threat`); a `for` loop over what the robot has seen; sensing (scans, noise) | Lesson 4 |
| Planning for a known opponent: reading the monster's code in the Bestiary; data in a dictionary; margins of safety | Lesson 5 |
| Debugging from error messages, the robot's log and watching the arena | Every lesson |
| Iterative development: predict, test, compare, keep or undo | Every lesson: the old and new versions, one after the other, on the same seed |
| Reading results with uncertainty (better on 3 seeds, worse on 1; one seed is only one dungeon) | Comparing versions, and the class competition |

The lessons are a ladder. Each one is the lesson before it plus one new skill, and that skill gets the robot past exactly one gate that stops the lesson before:

| Lesson | New skill | Average depth (20 seeds) | What usually ends it |
|---|---|---|---|
| 0 First steps | explore, find the shaft, descend | 5.6 | battery flat around Depth 5–6: it never recharges |
| 1 Recharger | charge at Stations (Depth 3, then every 5th level, and 21) | 8.9 | flat between the Stations on 5 and 10 |
| 2 Outfitter | find, take and equip the Capacitor (Depth 5) | 14.1 | flat between the Stations on 10 and 15 |
| 3 Trader | Shops: sell loot, buy and use Battery Cells | 17.0 | the first monsters, on Depth 16–19: it doesn't fight |
| 4 Survivor | fight or flee; the combat cache on Depth 15 | 18.8 | The Foreman, the Warden on Depth 20 |
| 5 Warden-breaker | Wardens, shields, Repair Kits | 20.9 | past the Foreman to the Station on 21 in 8 of 20 runs; then a flat battery or a monster on Depth 22–30 |

The dungeon also teaches as it goes: each time a robot first reaches a depth with something new (Stations on 3, the Capacitor on 5, Shops on 9, the combat cache on 15, Rust Hounds on 19, the Foreman on 20, Water on 21…), it unlocks that part of the **Tutorials** page, which explains what is new, with code in the robot's own language. So each lesson unlocks the tutorial for the next gate. Tutorials unlock quietly: the arena's feed notes each one ("Unlocked a tutorial: …"), and the Tutorials page keeps every tutorial a student's robots have unlocked. The **Bestiary** works the same way: a monster's entry and its code appear once one of the student's robots has met it, or has reached the level above where it first lives (Depth 15 for Rust Mites and Sentry Turrets, Depth 19 for The Foreman), so students can read up on a monster before they meet it.

Pathfinding is used (`go_to`, `find_path`) but not taught; a strong class could study `distanceMap` in `Code/src/helpers.ts` as an extension.

## Pacing: about 12 periods of 50 minutes
The lessons are on the **Lessons** shelf of the **Deck**, in Python and JavaScript: **Add to party** puts one in the student's party, and **Edit** there opens its code. Every lesson plays the same dungeon with the same starting kit (a Scanner and a 4,500 battery); only the code differs. Monsters don't arrive until Depth 16, so the first lessons play a quiet dungeon where the battery is the challenge.

| Period | Topic | Students do |
|---|---|---|
| 1 | The game and Lesson 0 | Launch Lesson 0 and watch it explore; read its notes. It starts at 1× speed: speed it up once students have seen how it moves. Note the depth where it ends (around 5–6), and what ends it (the battery). |
| 2 | Lesson 1 | Recharging at Stations: watch it find and charge at the Stations on Depth 3 and 5. Launch Lesson 0, then Lesson 1 in the same dungeon, and compare them under **Runs in this dungeon**. TRY THIS: delete the Wait and compare with Lesson 0; charge only to half (why does that cost a level on only some seeds?); where does it run flat now, and why? |
| 3 | Lesson 2 | Gear: find, take and equip the Capacitor on Depth 5. TRY THIS: delete `gear_up` and watch it carry the Capacitor without using it. Fill in the [worksheet](worksheet.md). |
| 4–5 | Lesson 3 | Shops: sell loot, buy Battery Cells, use them when low; writing a small function (`bank_loot`), lists and sorting. TRY THIS: how many Battery Cells to buy (none, or 6: compare them in `class14`, `class83` and `class99`; buying none shows in all three, buying 6 only in `class83` and `class99`); collecting on every level; keeping the best item to bank (`BANK_BEST = 1`). |
| 6–7 | Lesson 4 | Monsters: take the combat cache on Depth 15, fight or flee with `threat`; noise. Read a Sentry Turret's code in the **Bestiary**. TRY THIS: take `defend` out; delete fleeing and compare the two versions (is running away worth it?). Then read The Foreman's code: why does it stop this robot? |
| 8 | Lesson 5, part 1 | Lesson 5 is long (210 lines in JavaScript, 252 in Python), so it takes two periods. Wardens: read The Foreman in the **Bestiary** first (why does shooting it from afar not work?); the plan for a Warden level: the Station first, then a dash for the shaft; getting past a Warden means reaching the Station below it. TRY THIS: take the plan out. |
| 9 | Lesson 5, part 2 | Shields for each Warden (a dictionary); a margin of safety (`beats`); Repair Kits. TRY THIS: buy 4 Battery Cells; keep and bank the best item (`BANK_BEST = 1`: it now wins on most dungeons, usually by several hundred points (class23: +713), but on some the weight costs a level or the Warden bonus and it loses more than it gained (class42: Depth 23 → 19, −2,695), so try at least 3); where does the energy go? |
| 10–11 | Project | Each student starts from Lesson 5 (or any lesson, or a sample such as Sneak or Brawler), sets its `@name`, makes changes and tests each one against the saved old version, and writes down why on the worksheet. |
| 12 | Competition | Students hand in their robot cards; run the [class competition](#running-a-class-competition) in dungeons they haven't seen. |
| 13 | Teams (optional) | Groups build [teams](#playing-as-teams) from their robots and play the same few new dungeons, on the projector. |

**A shorter unit (7 periods)**, for students new to programming: Lessons 0, 1, 2, 3 and 4 (one period each), a one-period project starting from Lesson 4, then a class competition.

## Teaching with JavaScript instead
Every lesson and sample comes in JavaScript too: the same robots, under **Lessons (JavaScript)** and **Samples (JavaScript)**. Each plays exactly the same moves and scores as the Python version of the same name, so the pacing and the [answer key](answer-key.md) numbers apply. The JavaScript versions call `myData` what Python calls `my`, use camelCase helper names (`goTo` for `go_to`) and write actions with `new` (`new Scan()`). The **Dictionary** page covers both. Python and JavaScript robots can play in one team.

## A lesson plan for each period
Every period has the same shape:

1. **Warm-up (5 min).** Show one robot's code on the projector and ask: what will this robot do? Then launch it and watch (it starts at 1×: drag the speed slider right to go faster). The arena map names what the robot knows of: the Station, the Shop, and each pile of loot (its most valuable item, and "+N" when more lie there), which makes it easy to ask "where is it heading, and why?".
2. **Read (10 min).** Students add the lesson from the **Deck**, press **Edit** on its card and read its notes, top to bottom. New ideas also come up in the tutorials as their robot goes deeper.
3. **Predict, change, test (25 min).** For each TRY THIS: write a prediction on the worksheet, press **Save card** and **Launch** the robot on its own. Then change the code and launch it again in the same dungeon: the results list both under **Runs in this dungeon**, best first. Any difference comes from the code, but one seed is only one dungeon: try a few dungeons (type any name in the **Dungeon** box, or press the dice for a random one: the same name always makes the same dungeon) before trusting a small difference.
4. **Exit ticket (10 min).** One sentence: what did you change, what happened (with numbers), and why do you think it happened?

The [answer key](answer-key.md) gives the expected result of every TRY THIS, measured over 20 seeds where it can be, and says what to watch for where it can't. Students try only a few seeds, so their numbers will differ; the direction (better or worse) should match where the key calls a result clear. The key's numbers are for one robot alone in the dungeon. Keep only one robot in the party for these tests: with two or more, they're a team, and play differently.

## Setting up
- **Nothing to install.** The game runs in any up-to-date browser, including managed Chrome on Chromebooks, at https://darwinriver.github.io/Descent/ . It opens on a home page: students choose cards in the **Deck**, launch them from their **Party**, watch them in **The Dungeon**, and **How to play** is the players' guide. The **Dictionary** (every action, helper and field) is in The Library menu and is a button in the workshop, where a card's code is edited.
- **The game moved.** Until 20 December 2026 it was at ludocia.github.io/Descent, which no longer opens. A browser keeps robots, records, the Bestiary and unlocked tutorials for each web address separately, so at the new address everything starts afresh:
  - Students start with a new party: they load their saved robot cards (cards saved at the old address load fine). A robot that was never saved as a card can't be recovered: restart from the lesson's card in the Deck.
  - The Bestiary and the tutorials are locked again until a robot reaches each depth. For example, The Foreman's Bestiary entry stays locked until a robot reaches Depth 19, so have students run Lesson 4 once before period 8's "read The Foreman in the Bestiary".
  - Python downloads again (about 14 MB) on each device, the first time a Python robot launches at the new address.
  - Old bookmarks and shared `?dungeon=` links at the old address are dead: re-post them with the new address.
- **Python runs in the browser.** The first Python robot downloads about 14 MB once (then the browser keeps it) and takes a second or two to start. On a slow school network, have students launch Lesson 0 at the start of period 1, so the download happens while you talk.
- **Memory on Chromebooks.** Each Python robot runs in its own Python interpreter. On 4 GB Chromebooks, launch one or two Python robots at a time, and use the JavaScript samples as teammates (they play the same way). Pilot one class set of your own devices before the unit.
- **No accounts and no tracking.** The page loads only its own files, Python included: no sign-in, no analytics, no adverts. Robot programs run in a sandbox that can't reach the network or the student's files.
- **Where work is kept.** The game keeps each student's party, My cards shelf, records and unlocked tutorials in that browser's local storage, so they're there next time on the same device and profile. On shared or guest-mode devices they're lost at sign-out, so have students press **Save card** at the end of every period and keep the card in their drive. **Load cards…** on the Party page brings it back.
- **The same dungeon for everyone.** The name in the **Dungeon** box is the dungeon's seed: the same name always makes the same dungeon, and the same robot in it always does the same. Any word or phrase works, and capitals, spaces and punctuation don't matter (`Class 23` is the same dungeon as `class23`); the dice next to the box makes up a random name such as "Sunken Copper Crypt". The same goes for a robot that reads the clock: robot programs see a frozen clock (`Date.now()`, `new Date()` and `performance.now()` in JavaScript, `time.time()` and the other `time` functions in Python always give the same time), so the same robot in the same dungeon gives exactly the same result every time, on any computer. Put one on the board, or share a link with it: `https://darwinriver.github.io/Descent/?dungeon=class23` (older links with `?seed=` still work).
- **Making a list of dungeon names.** Because only the letters and digits count, two names that differ only in punctuation are one dungeon: `trial-7-1` and `trial-71` are the same dungeon, and so are `week1-2` and `week-12`. When you number a list, make sure no two names are the same once the hyphens and spaces are gone (`set7a` and `set71`, or `w1d2` and `w12`, are safely different).
- **Which seeds for the worksheet.** Some seeds end every lesson early (on `trial-9` and `maya1`, Lessons 2–5 all strand on Depth 9), so a change that helps looks like it does nothing. The [answer key](answer-key.md#recommended-class-seeds) recommends six seeds where each lesson gets deeper than the one before and the TRY THIS results show: `class13`, `class23`, `class42`, `class67`, `class71`, `class77` (for three, `class23`, `class67`, `class77`). Lesson 3's Battery Cell and `BANK_BEST` questions show better on `class14`, `class83` and `class99`: use those three for the Lesson 3 period. Keep other seeds for the competition, so students haven't tuned their robots to them.
- **If the site is blocked.** Ask IT to allow darwinriver.github.io, or host the game yourself: download the repository as a ZIP from GitHub, unzip it, and serve the folder from any web server (for example `python3 -m http.server` in the folder, then open http://localhost:8000). Opening `index.html` straight from the disk doesn't work, because browsers won't let a page load its lessons and Python from disk.

## Handing in work
Students hand in a **robot card** (**Save card**): a PNG trading card with the robot's portrait, its best run, a listing of its code, and the whole program stored in a strip of blocks along the edge, so it still loads after being resized or shared. **Load cards…** on the Party page loads it, and you can launch it, or press **Edit** to read the code. Ask students to set `@name`, `@designer` (their name or initials) and `@version` at the top, and to explain their changes in `@description` or comments.

## Running a class competition
1. Empty your party, and press **Load cards…** on the Party page to load the first student's card.
2. Type a **Dungeon** name students haven't seen (or press the dice) and **Launch**. Then **Remove** that robot, load the next card and launch again in the same dungeon. Every robot plays the identical dungeon alone, so the scores compare the programs, and **Runs in this dungeon** ranks the last eight. Drag **Speed** to Max to get through them quickly, and don't reload the page between robots.
3. Run several dungeons and add up each robot's scores: the same robot can reach Depth 9 on one seed and Depth 20 on the next.

For a larger class, have students run their own robot in the same dungeons and report the scores. The same robots in the same dungeon always play out the same way, so you can re-run one to check it (**Again in the same dungeon** on the results).

## Playing as teams
Two or more robots in the party go down as a team, in one dungeon: they share one map, see each other's energy, armor and items, can call each other for help (`heal`, `charge`, `attack`, `scout`, `unlock`), and get one score. The calls are built in, so robots by different students understand each other. The supply caches on Depth 5 and 15 hold one copy of each item for each robot, so nobody can take a teammate's Capacitor.

- **Start with a pair.** Launch one robot alone, then add a teammate and launch in the same dungeon: **Runs in this dungeon** shows what the teammate was worth. Then add `ask_for_help(my) or help_team(my)` just before `head_down(my)` in both, and compare again.
- **Plan roles.** In groups of four, students decide who scouts, who collects loot, who fights and who carries supplies, and each writes one card.
- **Compete as teams.** Every group plays the same few dungeons, and you add up the team scores. Mixing cards from different groups shows which robots are good teammates.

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
- **An error with a line number:** the code has a mistake there; the message says what, often with a hint. The error shows on that robot's card in the **Party**; **Edit** shows it under the code and selects the line it names in the editor; a syntax error found at **Launch** jumps to its line too. Common ones: a misspelled name (names are case-sensitive), wrong indenting, a missing `:` after `if` or `def`, `new Scan()` in Python (Python has no `new`).
- **`AttributeError: no field named 'station_charge'`** (Python): the fields of `my` keep the game's spelling, even in Python (`my.stationCharge`, `my.maxEnergy`), while the helper functions use Python names (`go_to`). When the name is close to a real one, the message suggests it: `AttributeError: no field named 'station_charge'. Did you mean stationCharge? (line 33)`. The Dictionary page lists them all.
- **`'NoneType' object has no attribute 'x'`:** a helper found nothing and returned `None` (such as `best_item` with no item known, or `my.shaft` before the robot has seen the shaft). Check with `if best is not None:` first.
- **The robot stands still and scans:** it has charted everything it can reach and can't find the way down, or it's waiting at a Station to charge. Watch the feed.
- **"Stranded":** the battery ran flat between Stations. That's how Lessons 0, 1 and 2 are meant to end: each runs flat at its own gate (around Depth 5–6, between 5 and 10, between 10 and 15), and the next lesson gets past it.
- **Lesson 3 ends "Stuck" around Depth 16:** expected. Monsters arrive on Depth 16 and Lesson 3 doesn't fight, so it walks into the first Rust Mite or Sentry Turret in its way 100 turns in a row, and the expedition ends "Stuck on Depth 16: a Rust Mite blocked its way for 100 turns in a row". Lesson 4 fixes that.
- **"Stopped: its program failed 100 turns in a row":** the robot tried the same thing that can't work 100 times (the reason is in brackets). A common one: "this Station has no charge left for this robot on this level". A Station holds one full battery for each robot on each level (`my.stationCharge` shows what's left), and repairs draw on it too; a robot that keeps coming back to wait there is stopped. Charge once, then move on (`recharge(my)` stops when the Station is empty). The lessons' charging line checks `my.stationCharge > 0` for this reason: without it, Lesson 2 ends this way on 2 of the 20 test seeds (see the [answer key](answer-key.md)).
- **A run ends on Depth 9 or 10 whatever the lesson:** on 2 of the 20 test seeds (`trial-3`, `trial-9`), those levels take unusually long to explore, and every lesson from 2 or 3 up runs flat there. Try another seed, such as the [recommended class seeds](answer-key.md#recommended-class-seeds).
- **Lesson 3's "keep the best item" banks nothing:** the student probably added the item's name to `HANDY`. `HANDY` items are kept for the robot's own use: never sold, but never banked either. The lesson's setting for it is `BANK_BEST`: set it to 1 (Lesson 5 has the same setting).
- **No Warden bonus, though the robot reached Depth 21:** the bonus counts only once the robot has stood on a Station below the Warden (the Station on Depth 21 for The Foreman, the one on 30 for The Teller). A robot destroyed on Depth 21 before it reaches the Station there doesn't get it. The results say so next to the score, naming the Warden and the Station ("no Warden bonus for The Foreman (Depth 20): it didn't reach the Station below it, on Depth 21"; for The Teller, "… (Depth 25): … on Depth 30"), so students can see why the score is 2,000 short. The summary also lists any Warden the robot slipped past without beating it ("Wardens it got past without beating: The Teller (Depth 25).").
- **A robot that uses the time (`Date.now()`, `performance.now()`, `time.time()`) gets the same time every turn:** expected. Robot programs see a frozen clock, so replays are exact; time things with `my.gameTime` (the game's own clock, which counts down) or a counter in memory instead.
- **The same error shows only once in the log:** a program error that repeats turn after turn is logged once; the count of failed turns still goes on, and after 100 in a row the robot is stopped. It then appears three times: in the robot's status line, once in its log ("Program error: …"), and in its summary below the results. The results table only names it: "Stopped on Depth 12: a program error on line 33, every turn (see its summary)".
- **The old and new versions swap places from seed to seed:** one seed is only one dungeon. Try more seeds before deciding.
- **Python takes a while to start:** the first Python robot downloads the Python interpreter. Wait, or try again once the network is less busy; after that it comes from the browser's cache.
- **The tab crashes or the page goes blank:** the computer ran out of memory. Launch fewer Python robots at once (see Setting up).
- **Work is gone:** it was in another browser, profile or a guest session. Load the saved card.
