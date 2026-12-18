# Answer key: the lessons' TRY THIS lists

How these numbers were made:
- Each lesson's .js robot ran headless on seeds `trial-1` … `trial-20`. The .py twins play the same moves.
- Lessons 0–4 ran in a calm dungeon (no monsters or traps). Lessons 5–7 ran in a normal dungeon.
- Score = banked wealth + 4 × depth² (10 × depth² before the balance pass; the TRY THIS numbers below are in the old score).
- "Better / worse / same" counts how many of the 20 seeds scored higher, lower or the same after the change than the unmodified lesson.
- Lessons 0–4 and 8 were measured on the current version. Most Lesson 5–7 items were measured just before a helpers change (`exploreTarget` now keeps away from monsters a robot can't beat); the main ones were checked again afterwards, and every direction stayed the same. Where both are given, "now" is the current version.
- After that, the Teller was made easier to get past (it now fires in volleys of three, then pauses). That only changes runs that reach Depth 10. The baselines and Lesson 8 below are measured with it; the Lesson 5–7 items were not measured again.
- **Your class's Trials use different seeds, so their numbers will differ. The direction (better or worse) should match.** Items marked **mixed: run 50 trials** split fewer than about 13 of 20 seeds one way. Twenty seeds are not enough to call those.

## Baselines (unmodified lessons, 20 seeds)

| Lesson | Dungeon | Avg depth | Avg banked | Avg score | How runs end |
|---|---|---|---|---|---|
| 0 First steps | calm | 15.4 | 0 | 955 | 20 stranded (battery flat) |
| 1 Recharger | calm | 50.4 | 0 | 10,285 | 20 stranded |
| 2 Collector | calm | 8.4 | 0 | 335 | 20 stranded |
| 3 Banker | calm | 25.8 | 11,838 | 14,673 | 20 stranded |
| 4 Budgeter | calm | 30.9 | 17,571 | 21,668 | 20 stranded |
| 5 Survivor | normal | 9.3 | 491 | 859 | 7 Sentry Turret, 5 The Teller, 4 stranded, 4 others |
| 6 Quartermaster | normal | 11.3 | 440 | 959 | 7 Sentry Turret, 4 Leech Drone, 3 The Teller, 6 others |
| 7 Trader | normal | 11.7 | 482 | 1,038 | 6 Leech Drone, 5 Sentry Turret, 4 stranded, 5 others |
| 8 Warden-breaker | normal | 11.1 | 237 | 735 | 4 Sentry Turret, 4 Rust Hound, 3 Leech Drone, 9 others |

**This table is measured on the current version**, after the balance pass (score = banked + 4 × depth², loot worth × (1 + 0.5 × depth), depth pressure 0.05 a level, a slower Sentry Turret), where sensing nearby tiles needs an equipped Scanner, 100 bumps in a row into a monster stop the program, robots start with only a Scanner and arm themselves from the Depth 2 supply cache (Lessons 2 and 5–8 do; Lessons 0, 1, 3 and 4 don't, and are lighter for it, so they reach deeper than before), and Lesson 4 uses MARGIN 2.0. The TRY THIS items below were measured on the earlier version, when robots started with a Blaster and Armor equipped: their numbers are older, but the directions should still hold.

Before the helpers change, Lessons 5, 6 and 7 scored 651, 1,190 and 1,212, and Sentry Turrets ended 14, 12 and 12 of their runs. Before the Teller change (and after the helpers change), Lessons 6, 7 and 8 scored 1,382, 1,225 and 1,235, and the Teller ended 6, 5 and 3 of their runs.

---

## Lesson 0: First steps

**"Lesson 1 teaches it to recharge at the Stations."**
- What happens: Lesson 0 averages Depth 10.0. Lesson 1 averages Depth 20.3, and it goes deeper on all 20 seeds. Scores: 1,009 vs 4,253.
- Lesson 0 always runs flat around Depth 8–12. It walks right past the Stations on Depths 5 and 10 without stopping.
- Why: one battery (20,000) lasts about 10 levels. Charging at each Station roughly doubles the distance.

**"What does it do on a level where the shaft is close to the Landing?"**
- What happens: the shaft is never right next to the Landing. The game puts it at least 20 steps away, and at least 65% of the farthest walk on the level. On these seeds the walk was between 21 and 97 steps.
- The robot can't tell that the shaft is close. It explores towards whichever edge of its map is nearest, so it's partly luck:
  - Seed 2, Depth 1 (shaft 21 steps away): found it quickly. 22 moves, 412 energy, about 40% of the level seen.
  - Seed 17, Depth 8 (also 21 steps away): explored the wrong way first. 100 moves, 2,910 energy, 86% of the level seen.
- On average, levels with a close shaft (≤ 24 steps) cost about 1,400 energy. Levels with a far shaft (≥ 35 steps) cost about 2,300.
- Once it has seen the shaft, it walks straight there and goes down. It never explores past the shaft.
- Why: `explore` only knows what it has seen (scans reach 6 tiles). `myData.shaft` stays null until the shaft is in view, however near it really is.

---

## Lesson 1: Recharger

**"Wait(100) waits 100 ticks. What happens with Wait(10), or Wait(500)?"**
- What happens: nothing changes on the scoreboard. Depth, wealth and score are identical on all 20 seeds for Wait(10), Wait(100) and Wait(500).
- What does change:
  - Wait(10) takes about 150 more turns per run (2,490 vs 2,343), because it asks for many short waits.
  - Wait(500) can overshoot a full battery by up to 499 ticks. That's about 650 more ticks per run and about 140 more energy spent waiting (528 vs 388), because the charge stops at 20,000.
- Why: a Station charges 25 energy a tick, up to full. Waiting costs only 1 energy per 10 ticks. The robot keeps waiting until it's full anyway, so the length of each wait barely matters.

**"Watch the Station levels: how much does it need to charge each time?"** (depth pressure)

| Station | Runs that got there | Arrives with (avg) | Charges (avg) | Ticks to charge | Drain |
|---|---|---|---|---|---|
| Depth 5 | 20 | 11,500 | 8,500 | ~340 | ×1.4 |
| Depth 10 | 20 | 7,100 | 12,900 | ~520 | ×1.9 |
| Depth 15 | 17 | 4,700 | 15,300 | ~610 | ×2.4 |
| Depth 20 | 6 | 3,600 | 16,400 | ~660 | ×2.9 |
| Depth 25 | 1 | 3,700 | 16,300 | ~650 | ×3.4 |

- It needs more charge each time, and fewer robots make it to the next Station.
- Why: every action costs `1 + 0.1 × (depth − 1)` times as much energy. Below Depth 20, five levels cost nearly a full battery, so most runs end around Depth 19–24.

**"It doesn't pick anything up yet. Lesson 2 does."**
- See Lesson 2. Picking things up makes it much worse: Depth 20.3 → 6.3.

---

## Lesson 2: Collector

**"Change maxSteps. With 0 it only takes what it finds underfoot: does it get deeper?"**
- maxSteps 0: Depth 6.9 vs 6.3, score 547 vs 450. Better on 5 seeds, worse on 2. **Mixed: run 50 trials**, but it leans better.
- maxSteps 30 (or 20, or 1000) gives exactly the same result as 12 on all 20 seeds, as the lesson's note says. maxSteps 5 is almost the same (score 436).
- Why: the robot only knows the items it has scanned (6 tiles around), so the best item it knows of was never more than 12 steps away (0 of 613 choices). The real limit is weight: every run ends carrying 4–5 pieces of loot, and half are full by Depth 1–3. Fewer detours means a little less weight and walking.

**"Compare its depth with Lesson 1's on the same seed."**
- What happens: Lesson 1 averages Depth 20.3, Lesson 2 averages 6.3. Lesson 2 is shallower on all 20 seeds, e.g. seed 5: 29 vs 5, seed 1: 24 vs 5.
- Lesson 2 banks nothing, so the loot it carries counts for 0. It ends stranded carrying 50–330 worth.
- Why: every carried item adds bulk. The robot's bulk goes from 11 to 17–26, and each step costs bulk × drain, so walking costs 1.5–2.4 times as much.

---

## Lesson 3: Banker

**"Collect on every level, not only Station levels. Does it bank more, or run flat sooner?"**
- What happens: much worse. Depth 6.1 vs 16.3, banked 81 vs 1,129, score 491 vs 3,886. It plays almost exactly like Lesson 2.
- Why: loot from an ordinary level has to be carried down to the next Station, and its weight makes every step cost more. Few runs even reach Depth 5 to bank it.
- (Two older items, now removed from the lesson: items worth at least 20 changed 1 seed of 20, because on Station levels nearly every item is worth that much; maxSteps 30 changed nothing, as in Lesson 2.)

**"Watch a Station level deep down, where it arrives with little energy: it collects anyway, and runs flat."**
- What happens: confirmed. 15 of 20 runs end stranded on a Station level (Depth 10, 15 or 20), and 14 of those were carrying loot they never banked.
  - Seed 3, Depth 20: arrived with 8,348 energy, collected 2,800 worth, ran flat before reaching the Station.
  - Seed 15, Depth 15: arrived with 9,027 energy and lost 2,146 worth.
- Robots lose 952 worth on average at the end. Lesson 4 loses 180.
- A few runs (seeds 2, 7, 17) arrive with under 500 energy and would be stranded anyway.
- Why: it collects whenever it is on a Station level and never checks whether it can still reach the Station. Lesson 4's `shouldMoveOn` / `canAfford` fix this: Lesson 4 averages Depth 18.0 and banks 1,643.

---

## Lesson 4: Budgeter

**"MARGIN = 1.5 or 2.5: braver, or more careful?"** (Lesson 4 now uses MARGIN 2.0: robots start with only a Scanner, and the numbers below were measured with the old 1.3 and the old starting kit.)
- MARGIN 1.1 (braver): Depth 17.6, banked 1,583, score 4,804. Better on 4 seeds, worse on 3, same on 13. It loses a bit more loot when stranded (avg 260 vs 180).
- MARGIN 1.6 (more careful): Depth 17.9, banked 1,673, score 5,006. Better on 2, worse on 5, same on 13.
- Both are **mixed: run 50 trials**. On average 1.3 is about right, and both changes cost a little.
- Why: the margin only matters on the few Station levels where energy is tight. On most seeds the robot does exactly the same thing either way.

**"COLLECT_BEFORE = 1 also collects on the level above each Station."**
- What happens: much worse. Depth 11.5 vs 18.0, banked 540 vs 1,643, score 2,025 vs 5,019. Worse on 17 seeds, better on 3.
- 15 of 20 runs now end stranded on a Station level, 3 of them already on Depth 5, carrying 561 worth on average.
- Example, seed 8: on Depth 4 it explored 100% of the level and spent about 10,000 energy. It arrived on Depth 5 with 4,822 energy and a heavy bag, and ran flat before finding the Station.
- Why: on the level above a Station, the budget only keeps enough for "half a typical search" on the Station level. That estimate is too hopeful when the bag is heavy and the Station is hard to find. Also, loot from the level above has to be carried down a whole level.

**"Switch the Dungeon to Normal and race it again."**
- What happens: confirmed. In a normal dungeon Lesson 4 reaches only Depth 3.4 on average (score 117 vs 5,019). All 20 runs are destroyed by Depth 3–5: 13 by Rust Mites, 6 by Sentry Turrets, 1 by The Foreman.
- Why: monsters start on Depth 3, and Lesson 4 neither fights nor runs.

---

## Lesson 5: Survivor (normal dungeon)

**"Sentry Turrets never move: out of range, they can't touch you. Watch one: why does the robot keep walking back into its range?"**
- Turrets are the number-one killer of Lesson 5 (11 of 20 runs now; 14 before the helpers change). Turret deaths take 2–14 hits, 8 on average, and the robot never fires back (a turret beats the Blaster in a stand-up fight).
- The pattern to watch for: it gets hit at the edge of the turret's range, steps back (`danger()` and `flee`), then its route to the next map edge or item brings it back to the same tile.
  - Seed 12, Depth 8 (before the change): hit 12 times, all on one tile.
  - Seed 3, Depth 5: stepped between (15,18) and (16,18) five times and was hit each time it stood on (16,18).
- Why: fleeing is one step; the next turn's plan doesn't remember why it stepped away. The helpers now steer exploring away from known turret fire, which cut these deaths, but a route to the shaft can still cross it.
- A good class discussion: "It knows the turret can't move. What would you add so it doesn't come back?"

**"Scans are loud, and Rust Hounds (from Depth 11) hunt by sound. What if it scanned less often?"**
- `lookAround(myData, 80)` instead of 20: Depth 7.2, score 671 vs 651. Better on 2, worse on 2, same on 16. Scans drop from about 261 to 240 per run.
- Removing the "heard something, look around" block entirely: Depth 7.2, score 702. Better on 4, worse on 2, same on 14.
- **mixed: run 50 trials.** There's a small gain on average, mostly from energy saved.
- Why: scans are loud (noise reaches 4 tiles), but Hounds only live on Depth 11 and below, which Lesson 5 doesn't reach. The noise question only matters once the robot gets that deep.

**"Make it fetch any Railgun it has seen: gearUp equips it, and it hits much harder."**
- Unchanged, Lesson 5 almost never has a Railgun: only 1 of 20 runs ends with one equipped. It only picks up items on Station levels.
- Code that goes and fetches any Railgun it has seen (add before `const charge = recharge(myData);`):
  ```js
  // Fetch a Railgun it has seen, if it hasn't got one (gearUp equips it).
  if (!itemNamed(myData, 'Railgun')) {
      const rail = findItems(myData, { affordable: true }).find(f => f.item.name == 'Railgun');
      if (rail) return samePlace(rail.pos, here(myData)) ? new Take('Railgun') : goTo(myData, rail.pos, 'Railgun');
  }
  ```
- What happens: a big improvement. Depth 9.2 vs 7.0, banked 235 vs 124, score 1,116 vs 651. Better on 12 seeds, worse on 1, same on 7.
- 16 of 20 runs now have a Railgun. Turret deaths fall from 14 to 8. More runs now end by running flat (7 vs 1) instead of being destroyed.
- Now: 731 → 1,146, better on 11 seeds, worse on 2.
- Why: the Railgun does 6 kinetic damage at range 12, against the Blaster's 4 thermal at range 8. Turrets, Mites and the Foreman now lose stand-up fights, so `defend` shoots them instead of fleeing.

---

## Lesson 6: Quartermaster (normal dungeon)

Lesson 6 averages Depth 9.8 and rarely gets past Depth 12, so Decoys and Rust Hounds (from Depth 11), Sensors (13) and Keycards (17) hardly ever come up. The TRY THIS list sticks to what it meets.

**"Sentry Turrets hit with heat. Wear a Thermal Shield before the Kinetic Shield: what kills it now?"**
- Change: `gearUp(myData, ['Scanner', 'Armor', 'Blaster', 'Railgun', 'Thermal Shield', 'Kinetic Shield'])`.
- What happens: score 1,380 vs 1,382, almost no change overall. But what kills it changes: Sentry Turret deaths fall from 7 to 5, while The Teller (7 vs 6) and Leech Drones (4 vs 3) take more.
- Why: a Thermal Shield blocks 4 of a turret's heat, so turrets hurt far less; but it comes off the Kinetic Shield's slot, and Rust Mites, Hounds and the Foreman hit with kinetic attacks. The best shield depends on what the robot is facing, which is what Lesson 8 does.

**"Heavy Plating has 140 armor: is it worth its bulk (4)?"**
- Code (add 'Heavy Plating' to HANDY so it's fetched on any level):
  ```js
  // Carrying Heavy Plating: take the Armor off, drop it, put the Plating on.
  function plateUp(myData) {
      const plate = itemNamed(myData, 'Heavy Plating'), armor = itemNamed(myData, 'Armor');
      if (!plate || plate.isEquipped) return null;
      if (armor && armor.isEquipped) return new Unequip('Armor');
      if (armor) return new Drop('Armor');
      return new Equip('Heavy Plating');
  }
  // first lines of run():   const plate = plateUp(myData); if (plate) return plate;
  ```
- What happens: Depth 10.2 vs 9.3, banked 361 vs 294, score 1,466 vs 1,190. Better on 7, worse on 1, same on 12.
- 11 of 20 runs wear Plating by the end. Turret deaths fall from 12 to 7, and more runs end by running flat (7 vs 1) instead.
- **Mixed: run 50 trials.** It looks like it helps, but only 8 seeds changed. Now: score 1,382 → 1,506, better on 5 seeds, worse on 4.
- Why: 140 armor survives more than twice as many turret hits as 60. But the extra 2 bulk (Armor is 2, Plating 4) makes every step cost about 15% more, so more runs end by running flat.

**"Repair Kits are worth 12 each banked. When is one worth more used?"**
- Never using them and banking them instead (remove 'Repair Kit' from HANDY and use `useWhenNeeded(myData, { repairAt: -1 })`): Depth 6.8 vs 9.3, banked 103 vs 294, score 596 vs 1,190. Worse on 15 seeds, better on 2. Clearly worse.
- Using them earlier (`repairAt: 0.75`): score 1,063, better on 7, worse on 7. **mixed**.
- Using them later (`repairAt: 0.25`): Depth 9.8, score 1,367, better on 9, worse on 3. **mixed: run 50 trials**. It may be slightly better because no repair is wasted.
- Why: a kit banked on Depth 10 is worth 12 × (1 + 0.3 × 10) = 48 points. One more level of depth there is worth 10 × (11² − 10²) = 210 points. So a kit is worth more used whenever it keeps the robot alive for another level. Banking only wins for kits that would never be needed.

**"Deeper down (from Depth 11) there are Decoys and Sensors: when would it be worth using one?"**
- An open question for discussion: Lesson 6 rarely gets that deep (on 80 seeds, a Decoy was thrown once and a Sensor equipped once).
- Good answers: a Decoy when a Rust Hound (faster than the robot) is coming and there's somewhere else to go; a Sensor on levels with traps and no monsters about. The Sneak sample uses Decoys this way.
- Code students can start from, for a Decoy (add 'Decoy' to HANDY):
  ```js
  // A Rust Hound about: throw a Decoy as far from here as it reaches, so it goes there to look.
  function throwDecoy(myData) {
      if (!itemNamed(myData, 'Decoy')) return null;
      const hound = knownMonsters(myData, 20).find(m => m.kind == 'Rust Hound');
      if (!hound || hound.distance < 2) return null;
      const at = here(myData), r = myData.rules.decoyRange;
      let best = null, far = 0;
      for (let x = at.x - r; x <= at.x + r; x++) for (let y = at.y - r; y <= at.y + r; y++) {
          const d = Math.hypot(x - at.x, y - at.y);
          if (d <= r && d > far && canWalk(myData, x, y)) { best = new Vector(x, y); far = d; }
      }
      return best ? new Use('Decoy', best) : null;
  }
  ```

---

## Lesson 7: Trader (normal dungeon)

Context: the first Shop is on Depth 7. Lesson 7 stands on it in 12 of 20 runs, with 50–440 credits. No run visited a second Shop (Depth 12–14), even though 3 runs got that deep.

**"Buy a Railgun when the Shop has one and there's credit to spare: does it get past the Sentry Turrets more often?"**
- Code: try a second shopping list after the kits:
  ```js
  const trade = visitShop(myData, HANDY, ['Repair Kit', 'Battery Cell'], 2)
             || visitShop(myData, HANDY, ['Railgun', 'EMP Charge'], 1);
  ```
- What happens (with EMP Charges on the list too): almost no change. Depth 9.7 vs 9.6, score 1,252 vs 1,212. Better on 2, same on 18. Only 2 runs could afford a Railgun (125 credits), and both went deeper (seed 6: Depth 10 vs 9, seed 18: 12 vs 10).
- The Depth 7 Shop offered a Railgun in 3 of those 12 visits and an EMP Charge (99 credits) in 2.
- Why: credits are scarce at Depth 7. Most go on kits and cells first. Compare Lesson 5, where fetching a free Railgun was worth +465 points.

**"Collect on the levels just before a Shop too, and sell it all there."**
- The robot isn't told where the next Shop is, so this code guesses from the rule "Depth 7, then one of 12–14, 17–19…":
  ```js
  let shopSeenAt = 0;   // the depth of the last Shop it found
  // Could the next level have a Shop?
  function shopMayBeNext(myData) {
      const next = myData.depth + 1;
      if (next == 7) return true;
      const sameStretch = Math.floor(shopSeenAt / 5) == Math.floor(next / 5);
      return next >= 12 && [2, 3, 4].includes(next % 5) && !sameStretch;
  }
  // first line of run():  if (myData.shop) shopSeenAt = myData.depth;
  // and:  const tradeLevel = myData.nextStation == myData.depth || myData.shop || shopMayBeNext(myData);
  ```
- What happens: Depth 8.9 vs 9.6, banked 247 vs 252, score 1,070 vs 1,212. Better on 6, worse on 6, same on 8. **mixed: run 50 trials**. Worse on average.
- Why: collecting on Depth 6 costs energy and armor right before Depth 7. The loot sells for only half its worth, and the extra kits don't make up for the risk. Same lesson as Lesson 4's COLLECT_BEFORE.

**"Should it keep its credits for a later Shop, where kits cost more but it needs them more?"**
- Code: buy nothing at the first Shop, sell only:
  ```js
  const trade = visitShop(myData, HANDY, myData.depth >= 12 ? ['Repair Kit', 'Battery Cell'] : [], 2);
  ```
- What happens: Depth 9.3 vs 9.6, banked 300 vs 252, score 1,220 vs 1,212. Better on 4, worse on 4, same on 12. **mixed: run 50 trials**.
- No run ever reached and used a second Shop, so the saved credits were never spent. Credits don't count in the score.
- Why: saving only pays off if the robot survives to the next Shop. Lesson 7 usually dies around Depth 8–10, so kits bought at Depth 7 are worth more now than credits later.

---

## Lesson 8: Warden-breaker (normal dungeon)

Context: 15 of 20 runs reach the Teller on Depth 10, and 12 of them get past it; it ends none. Lesson 8 beats The Foreman in 18 runs and The Teller in 6.

**"Never swap shields (empty SHIELD_FOR): which Warden ends the runs now?"**
- Change: `const SHIELD_FOR = {};` (it still picks a shield from the monsters it has seen).
- What happens: clearly worse. Depth 9.9 vs 10.7, score 1,144 vs 1,351. The Teller now ends 2 runs instead of none, the Foreman 2 instead of 1, and Rust Mites 3 instead of 2.
- Why: the Teller's EM bolts do double damage in Water and slow the robot as they hit, so without an EM Shield it gets stuck in the Teller's flooded vault; the Foreman and its Rust Mites hit with kinetic attacks, which a Kinetic Shield blocks.

**"WIN_MARGIN = 1 trusts duel() exactly: does it win more Warden Cores, or lose more robots?"**
- What happens: the same score (1,350 vs 1,351), but it beats The Teller 13 times instead of 6, and loses no more robots to it.
- Why: `duel` assumes the Teller fires all the time, but it pauses after every three bolts, so with the right shield the robot wins more fights than `duel` predicts. A good discussion: when is a safety margin worth what it costs, and what does a simulation leave out?

**"Skip the Station on Warden levels: how often does it still get past?"**
- Change: `const stationFirst = false;` in wardenPlan.
- What happens: just as deep (Depth 10.7), but it banks much less: 88 vs 145, score 1,288 vs 1,351. The Teller ends 2 runs instead of none.
- Why: without the Station visit it meets the Warden with less armor and energy, and its loot from the level is never banked.

**"Never fight a Warden (take out step 2 in wardenPlan): does slipping past work as well?"**
- Change: replace `if (easy.length == seen.length && !stationFirst) {` with `if (false) {`.
- What happens: a little worse. Depth 10.3, score 1,329 vs 1,351, though it banks more (203 vs 145). It beats the Foreman only 10 times instead of 18 (only when it's in the way), and the Foreman now ends 3 runs.
- Why: the Foreman usually stands on its shaft, so the robot has to get past it anyway; fighting it on purpose, with the right shield, is safer than being caught half-way.
