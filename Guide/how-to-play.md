# How to play

## Quick start
Descent is a game about programming a robot. The robot drops into a dungeon that goes down without end, and your program decides everything it does. The challenge: how deep can your code go, and how much can it bank on the way?

1. **Watch a descent.** On the home page, press **Watch a descent**: a team of four sample robots goes down a dungeon together. They start at 1× speed; drag the **Speed** slider right to go faster.
2. **Open a lesson.** Your **Party** starts with one card, **Lesson 0: First steps**, in Python. (The **Deck** has every lesson, in Python or JavaScript.) Press **Edit** to read its code, with notes at the top that explain what it does and a **TRY THIS** list.
3. **Launch.** Press **Launch** and watch the robot explore, find the Drop Shaft and go down, until its battery runs flat around Depth 5.
4. **Change one thing.** Do a TRY THIS, or add the next lesson from the Deck: each one adds one skill and gets the robot past one more gate in the dungeon.

If something goes wrong, a red message under the robot's code names the line, and the robot's log under its map says what it tried and why it failed.

## Your party
The **Party** page shows the robots that go down together, each as a card: one, or up to four as a team. They're kept in this browser.

- **Add a robot** on the blank card: choose one from the Deck, load card pictures from your computer, or write a new one.
- **Edit** opens a card's code in the workshop. **Save card** downloads the card. **Remove** takes it out of the party.
- **Dungeon** names the dungeon to play. Type any name, press the dice for a random, memorable one (such as "Sunken Copper Crypt"), or leave it empty for a new one.
- **Launch** sends the party down. The page moves to **The Dungeon**.
- **Save party** downloads the whole party as one file, with every robot's code in it, and **Open party…** brings one back. **Load the sample party** fills the party with four robots that work together.

## The Deck
The **Deck** holds cards to choose from, on shelves: **My cards**, **Team roles**, **All-rounders** and **Lessons**. Search by name, trait or what a robot does, or pick a shelf. The sample cards come in Python or JavaScript. **Add to party** puts a robot in your party; press it again (**Add another**) to take two of the same kind.

**My cards** is your own shelf. **Add cards from your computer…** puts card pictures on it, and **Keep a card from your party…** copies a robot there as it is now. These cards are kept in this browser only, so clearing the site's data erases them: use **Save card** to keep a copy on your computer.

## The workshop
**Edit** on a party card opens the workshop, with the robot's code beside its card.

- **Edit the code** in place, with line numbers and colours. Enter keeps the indentation, and indents after `:` or `{`. Your changes are kept in the party as you type, and **Undo changes** goes back to the code as it was when you opened the card.
- **Load sample…** and **Load card** put other code in this card. If you've edited the code, they ask first.
- **Launch party** sends the whole party down from here.

## The dungeon
Each level is a new map. The robot arrives on the **Landing** (↑) and goes down through the **Drop Shaft** (↓). The shafts only go down: there's no way back up.

- **The robot starts each level knowing nothing.** Its map shows only what it knows: the tiles it has charted by scanning and exploring, the loot and monsters it has seen, and the traps it has found. What's in view is bright, what it only remembers is dimmed, and black is unknown.
- **Energy.** The robot sets out with a Scanner and a battery of 4,500. Every action costs energy, and more the deeper it is (1 + 0.03 × (depth − 1) times as much). The bar under its map is its energy; the white line marks about what it needs to reach the next Station.
- **Stations** ◆ are on Depth 3, then every 5th level (5, 10, 15…), plus Depth 21. They charge the battery, repair Armor and bank loot. Each holds one full battery for each robot on each level (`my.stationCharge`).
- **Items.** A robot can equip 5 items and carry 8, and everything it carries slows it down. A cache on Depth 5 holds a **Capacitor** (+4,000 battery); a cache on Depth 15 holds a Blaster, Armor and a Kinetic Shield.
- **Shops** `$` (from Depth 9) buy loot for credits at half its worth and sell Battery Cells, Repair Kits, gear and devices. Credits don't count in the score: a Shop is for turning loot into what gets the robot deeper.
- **Devices**: Repair Kits and Battery Cells to use on the way, Keycards, Sensors that find hidden traps, Decoys, Mines, Sonar, EMP Charges, a Grapple, and more.

The **Treasury** page (in The Library menu) keeps every kind of item your robots have spotted, picked up or bought, on any of your descents: its picture, what it's worth, its bulk, where it's found and what it does. New finds are marked **New**, and a gold dot on the Treasury link (and on The Library) means there are some you haven't looked at. (Watching the sample robots doesn't count.)

The column beside each map is the depth gauge (Stations are ◆). The key under the maps says what each picture means; the labels name the best item in each pile, and the pile is drawn as that item. Each band of depth has its own stone, with several kinds of floor and wall in each, and each robot gets one of four bodies, in its colour.

## Monsters and Wardens
**Monsters** arrive on Depth 16. They are programs too: they see and hear (moving, scanning, shooting and descending all make noise). The map shows them as letters in their own colours, dim when the robot only remembers where they were. The **Bestiary** page lists every kind your robots have met, or have come within a level of, with its stats and its full code: reading it is how you find its weaknesses.

From Depth 20, every Station level has a **Warden** guarding its Drop Shaft: The Foreman (20), The Teller (25), Crucible (30), The Archivist (35), then two at once from Depth 40. Beat one for a Warden Core, or slip past. Shooting a Warden from afar doesn't work: each has its own answer to a sniper.

**Depth bands** change the rules as the robot goes down:

| Depth | Band | What's new |
|---|---|---|
| 1–20 | The Upper Workings | Stations, Shops, the first monsters and The Foreman |
| 21–25 | The Flooded Vaults | Water slows the robot and doubles EM damage |
| 26–30 | The Foundry | Vents that burn and Charging Pads that recharge |
| 31–35 | The Data Crypts | More vaults and traps |
| 36+ | The Deep | Everything |

Traps and Shrines hide from Depth 25; vaults behind Locked Doors, Keycards and Unknown Devices from 29; turret rooms and nests from 33.

## Scoring
**Score** = banked wealth + 10 × depth² + 2,000 for each Warden the robot gets past.

- Loot counts only once it's banked at a Station. Loot still in the robot's bag when it ends counts for nothing.
- Depth counts more and more: Depth 10 is worth 1,000, Depth 20 is worth 4,000.
- A Warden counts as passed once the robot stands on a Station below it: the one on Depth 21 for The Foreman, on 30 for The Teller, and so on.

An expedition ends when the robot is **destroyed**, **stranded** (its battery ran flat), **Stuck** (a monster blocked its way 100 turns in a row) or **stopped** (its program failed 100 turns in a row). Death stops the game: there's no second life.

## Playing as a team
Up to four robots go down one dungeon, and two or more are always a **team**: they share one map and one score, and they can call each other for help. A robot can go down alone, but a team gets further, because its robots can split up the work: one finds the way, one fights, others carry loot and supplies.

The robots don't have to be yours. Add a friend's card to your party: the calls are built in, so robots by people who have never met can work together.

The dungeon's name is its seed: the same name always makes the same dungeon, and the same robot in it always does the same. Capitals, spaces and punctuation don't matter: "Ember Falls!" and `emberfalls` are the same dungeon. The page's address carries it (`?dungeon=`), so copy the address to share it.

### What a team shares

- **One map.** What one robot sees, the whole team knows: tiles, loot, traps and monsters, even on a level the others haven't reached yet. A monster is shown where a robot last saw it.
- **They know each other.** A robot sees everything about its teammates that they see about themselves, on any level: position, energy, armor, items and so on. See below.
- **Calls.** Robots ask each other for help with calls every robot understands: `heal`, `charge`, `attack` and `scout`. A call raises a flag on the robot, for its teammates to see. See below.
- **Radio.** For anything else, `Say` sends a message to every teammate, on any level. It takes one tick and no energy. Messages arrive in `my.messages`, and `radio(my)` lists them, newest first, with who said it (`name`), where it was (`depth`, `pos`) and what it said (`text`).
- **One score** = everything the team banked + 10 × depth² for the deepest robot + 2,000 for each Warden any robot got past. Depth and Wardens count once, however many robots get there, so it pays to send some robots deep while others collect and bank loot.
- **Handing things over.** One robot can `Drop` an item for another to `Take`.

Each robot still has its own battery, Station charge and supply-cache items. A team run doesn't change the records on the robots' cards.

#### Seeing what teammates need
`teammates(my)` lists the rest of the team, those on your level first. Each one has the same fields as your own robot (`stats`, `items`, `energy`...), plus `depth`, `maxEnergy`, `credits`, `onStation`, `distance`, `needs` and `flags`:

```python
from descent import *

def run(my):
    for mate in teammates(my):
        if mate.needs.charge and mate.distance <= 1.5 and item_named(my, 'Battery Cell'):
            return Use('Battery Cell', mate.pos)
    return use_when_needed(my) or defend(my) or recharge(my) or head_down(my)
```

- `needs` has `heal`, `charge`, `attack` and `scout`, each 0 (nothing), 1 (when you can), 2 (soon) or 3 (now). It covers what the robot asked for (its `flags`, below), and the repairs and energy you can see it needs even if it didn't ask. A robot with its own Battery Cell doesn't show as needing yours.
- `triage(my)` puts all of it in one list, for every teammate on your level: the most urgent first, then the nearest. Each entry has `kind`, `priority`, `pos`, `mate`, `name`, `distance` and `flagged` (whether it asked). `triage(my, 'charge')` lists one kind.
- `as_teammate(my, mate)` gives you the teammate's own `my`, so any helper works for it: `energy_to_station(as_teammate(my, mate))` is how much energy it needs. On another level you don't get its map, so distances there are estimates.

#### Calls every robot understands
Robots ask each other for help with five calls. A call raises a flag on your robot, with the place and how urgent it is. The calls are built in, so robots written by people who have never met can work together:

| Call | What it tells the team |
|---|---|
| `heal(pos, priority)` | I need my armor repaired, at `pos` |
| `charge(pos, priority)` | I need energy, at `pos` |
| `attack(pos, priority)` | come and attack the monster at `pos` with me (with no monster there: gather at `pos` for an attack) |
| `scout(pos, priority)` | I'm finding the way on this level: wait for my map |
| `unlock(pos, priority)` | come and stand with me at the Twin Door at `pos` |

`priority` is 1 (when you can), 2 (soon, the default) or 3 (now). A call takes one tick and no energy, like `Say`. The flag stays up until it's answered, the robot leaves the level, or 1,500 ticks pass (an `unlock` stays until the door opens). Each call returns `None` when the same flag is already up or there's nothing to ask for, so you can chain them with `or`.

Two helpers do the usual asking and answering:

- `ask_for_help(my)` calls `heal` when your armor is at half or less, and `charge` when your energy is well short of the next Station.
- `help_team(my)` works through `triage(my)`, so even a robot that never calls gets help. It brings a Repair Kit or Battery Cell, joins an attack the team would win (or any attack with priority 3), comes to a Twin Door if it can afford to, or waits for a Scout's map.

Add both to any robot, just before it heads down, and it's a team player:

```python
from descent import *

def run(my):
    return (use_when_needed(my) or defend(my) or recharge(my)
            or ask_for_help(my) or help_team(my) or head_down(my))
```

To help in your own way, start from `triage(my)`. To give supplies by hand, stand next to a teammate and use a Repair Kit or Battery Cell on it: `Use('Battery Cell', mate.pos)`. On a Warden's Station, `attack_together(my)` calls `attack` and waits for a teammate to join.

#### Twin Doors
From Depth 6, some levels of a team's dungeon have a **Twin Door**, blue with two lights. It opens for good when two robots stand next to it, and behind it is a room of treasure. It never blocks the way down, and a robot on its own never meets one.

`open_twin_door(my)` does the job: it calls `unlock`, goes to the door and waits for a teammate, and it gives up if nobody answers. Any teammate that uses `help_team` comes if it can afford to. Put it just before the robot heads down:

```python
    return ask_for_help(my) or help_team(my) or open_twin_door(my) or head_down(my)
```

A detour costs energy, so it only goes when it can still reach the next Station with energy to spare. `open_twin_door(my, 1)` takes more risks. `twin_doors(my)` lists the doors on your map.

### After the launch
When every expedition has ended, the results show the score and what each robot did, with a recap and a tip for each. **Again in the same dungeon** and **Again in a new dungeon** launch again.

**In The Dungeon:** the **Speed** slider starts at 1× and runs from 0.05× (a robot step every few seconds) up to Max; drag it all the way left to pause. The keys `-` and `+` halve and double it, and space pauses and resumes. The race waits while you look at another screen. Each map shows where its robot is heading, and names the loot, Stations and Shops it knows of.

**Testing a change:** launch your robot, change it, and launch it again in the same dungeon. The same robots in the same dungeon always do the same, so any difference comes from your change. The results list your **Runs in this dungeon**, best first (until you close or reload the page), so you can also see what adding a teammate is worth. One dungeon is one test, so try a few before trusting a small difference. Press **Save card** first, so you can go back.

## Robot cards
**Save card** downloads the robot as a trading card: the front shows the robot and its best run, the back lists its code, and the whole program is stored in a strip of blocks along the edge, so it still loads after being resized or shared. **Load cards…** on the Party page brings it back, and so does **Add cards from your computer…** in the Deck. Set the lines `@name`, `@designer` and `@version` at the top of the code to name the card. (An Advolition card won't load: its robot plays Advolition.)

## Writing a robot
A robot is a Python or JavaScript program with a function `run`. The game calls it every turn with everything the robot knows, and it returns one action.

```python
from descent import *

def run(my):
    return gear_up(my) or recharge(my) or head_down(my)
```

```js
function run(myData) {
    return gearUp(myData) || recharge(myData) || headDown(myData);
}
```

- **Actions** are what a robot can do in one turn: `Move`, `Scan`, `Take`, `Equip`, `Use`, `Attack`, `Buy`, `Sell`, `Send`, `Descend`, `Wait` and more.
- **Helpers** are ready-made functions that return an action, or nothing (`None` in Python, `null` in JavaScript) when they have nothing to do. Chain them with `or` (`||` in JavaScript): the first helper with something to do wins.
- **`my`** (`myData` in JavaScript) holds what the robot knows: its position, energy, items, the map, the monsters it has seen and more.

The **Dictionary** (in The Library) lists every action, helper and `myData` field, in Python or JavaScript. Python robots run in the browser (the first one takes a few seconds to start), and a Python robot plays exactly as its JavaScript twin.

## Lessons and tutorials
The lessons are a ladder, in both languages. Each lesson is the one before it plus one new skill, and that skill gets the robot past one more gate:

| Lesson | New skill | Usually ends |
|---|---|---|
| 0 First steps | explore, find the shaft, descend | battery flat around Depth 5–6 |
| 1 Recharger | charge at Stations | flat between the Stations on 5 and 10 |
| 2 Outfitter | find, take and equip the Capacitor | flat between the Stations on 10 and 15 |
| 3 Trader | Shops: sell loot, buy and use Battery Cells | Stuck behind the first monsters on Depth 16–19 |
| 4 Survivor | fight or flee | The Foreman on Depth 20 |
| 5 Warden-breaker | Wardens, shields, Repair Kits | past The Foreman in many runs, then Depth 22–30 |

Reaching a new depth for the first time unlocks the matching **tutorial**, which explains what's new and the code that handles it, in your robot's language: Exploring (Depth 1), Stations (3), Gear (5), Shops (9), Monsters (15), Sound (19), The Foreman (20), Water (21), and more further down. Tutorials unlock quietly on the **Tutorials** page (a gold dot on the link means a new one), and the arena's feed notes each one.

## Sample robots
The samples are commented, with things to try:

- **First steps**: the simplest robot. It charges at each Station, walks to each shaft and never picks anything up.
- **Diver**: dives, fights what it can beat, and grabs loot on Station levels.
- **Delver**: fights or flees, listens, keeps Repair Kits and Battery Cells for the way down, and searches Station levels for loot.
- **Sneak**: never starts a fight; keeps quiet near monsters and throws Decoys.
- **Brawler**: fights every monster it would beat, Wardens included.

### A sample team
Press **Load the sample party** on the Party page, or add **Scout**, **Fighter**, **Hauler** and **Supplier** from the Deck, and launch. They work together through the calls every robot understands:

| Call | Who makes it | What the others do |
|---|---|---|
| `scout` | the Scout, on each level | wait at the Landing, then walk straight to what it found |
| `attack` | the Scout and the Fighter, charged up on a Warden's level | when both have called, attack the Warden together |
| `heal`, `charge` | any of them, when it runs low | a teammate with a Repair Kit or Battery Cell to spare brings it |

The **Supplier** doesn't wait to be asked. It picks up and buys Battery Cells, watches every teammate's energy, and brings a cell to whoever would run flat first.

The unarmed Hauler and Supplier stay by the Station until the shared map shows the Warden destroyed. Calls end when the robot that made them is lost, so the team survives losing its Scout. Swap any of the four for a robot of your own: with `ask_for_help` and `help_team` in it, it fits in.

## Debugging your robot
- **An error with a line number:** the code has a mistake there; the message says what, often with a hint. A syntax error found at **Launch** opens that robot in the workshop and puts the cursor on its line.
- **`AttributeError: no field named …`** (Python): the fields of `my` keep the game's spelling (`my.stationCharge`, `my.maxEnergy`), while helpers use Python names (`go_to`). The message suggests the right name when it's close.
- **`'NoneType' object has no attribute …`:** a helper found nothing and returned `None`. Check with `if thing is not None:` first.
- **The robot stands still and scans:** it has charted everything it can reach, or it's waiting at a Station to charge. Watch its log.
- **"Stranded":** the battery ran flat between Stations. Charge at every Station, carry less, or buy Battery Cells.
- **The old and new versions swap places from dungeon to dungeon:** one dungeon is one test. Try more before deciding.

## For teachers
The **For teachers** page has a teaching guide (pacing for about 12 periods and a lesson plan for each), an answer key for every lesson's TRY THIS, a worksheet, a rubric, a printable reference card and a Python primer. Nothing to install, no accounts and no tracking: the game runs in any up-to-date browser, Chromebooks included.
