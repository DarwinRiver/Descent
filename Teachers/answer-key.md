# Answer key: the lessons' TRY THIS lists

How these numbers were made:
- Each lesson's .js robot ran headless, alone, on seeds `trial-1` … `trial-20`, in the normal dungeon, with the starting battery of 4,500. The .py twins are written to play the same moves (`node tools/pyparity.js` checks that); they were not run separately for this key.
- The numbers are for the current game: a Station holds one full battery for each robot on each level (repairs draw on it too), Station levels carry half the usual loot, and `use_when_needed` uses a Battery Cell once 80% of it fits.
- Score = banked wealth + 10 × depth², plus 2,000 for each Warden level the robot gets below (reaching Depth 21 counts The Foreman as passed, Depth 26 The Teller too). None of the six lessons banks anything (Lesson 3 and the lessons after it sell all their loot at Shops), so their scores come from depth alone: Depth 10 is worth 1,000, Depth 20 is worth 4,000, and Depth 21 is worth 4,410 + 2,000 = 6,410.
- Stations are on Depth 3, every 5th level, and Depth 21 (just past The Foreman).
- "Better / worse / same" counts how many of the 20 seeds scored higher, lower or the same after the change than the unmodified lesson.
- Each change was measured with the code shown under it (Python first, then JavaScript; both play the same moves). A student's version of the same idea may differ and give different numbers.
- Items marked **mixed** split fewer than about 13 of 20 seeds one way: twenty seeds are not enough to call those. Items marked **not measured** are things to watch or discuss; the key explains what to expect but gives no numbers for them.
- **Your class tries only a few seeds, so their numbers will differ. The direction (better or worse) should match where this key calls a result clear.**

## Baselines (unmodified lessons, 20 seeds)

Each lesson is the one before it plus one skill, and that skill gets it past one more gate.

| Lesson | Avg depth | Median | Avg score | Against the lesson before | How runs end |
|---|---|---|---|---|---|
| 0 First steps | 4.8 | 5 | 238 | | All 20 stranded on Depth 3–7, most on 4–5: it never recharges |
| 1 Recharger | 8.8 | 9 | 791 | better on all 20 | All 20 stranded on Depth 7–10, between the Stations on 5 and 10 |
| 2 Outfitter | 13.5 | 15 | 1,907 | better on all 20 | 15 stranded (8 on Depth 14–15, 7 on Depth 9–10); 5 reach the monsters on Depth 16–18 and end Stuck behind one |
| 3 Trader | 15.7 | 16 | 2,655 | better on 13, worse on 1, same on 6 | 14 Stuck on Depth 16–18: a monster blocked its way for 100 turns in a row (11 a Rust Mite, 3 a Sentry Turret); 5 stranded; on `trial-14` it slips past The Foreman and a Sentry Turret ends it on Depth 22 |
| 4 Survivor | 18.8 | 20 | 3,985 | better on 16, worse on 1, same on 3 | 11 destroyed by The Foreman on Depth 20; 5 stranded; 4 by Sentry Turrets or Rust Hounds |
| 5 Warden-breaker | 20.7 | 22 | 6,157 | better on 12, same on 8 | 11 stranded (7 of them past the Foreman, on Depth 21–27); 4 Rust Hounds, 3 Sentry Turrets, 1 The Foreman, 1 Leech Drone |

On a few seeds the lessons end early whatever they do, because those levels take unusually long to explore: on `trial-5` and `trial-11` every lesson from 2 up ends on Depth 9, and on `trial-12` every lesson from 3 up ends on Depth 10. That's why some lessons are "the same" as the one before on a few seeds. For a class worksheet, use seeds where every lesson shows its step: see [Recommended class seeds](#recommended-class-seeds) at the end.

For comparison, the sample robots on the same 20 seeds: Sneak Depth 14.9 with 898 banked (score 3,322), Delver 14.7 with 542 (2,854), Brawler 13.0 with 619 (2,592), Diver 12.7 with 356 (2,086), First Steps 13.8 with nothing banked (2,009).

---

## Lesson 0: First steps

**"Its battery is small, and it never recharges. Lesson 1 teaches it to charge at the Stations."**
- What happens: Lesson 1 gets deeper on all 20 seeds: Depth 8.8 against 4.8.
- Why: the battery holds 4,500, and every step and scan uses some. Lesson 0 walks past the Stations on Depth 3 and 5 without charging, so it runs flat around Depth 4–5. Lesson 1 charges at each one.

**"What does it do on a level where the shaft is close to the Landing?"** (**not measured**)
- The shaft is never right next to the Landing: the game puts it at least 20 steps away, and at least 65% of the farthest walk on the level.
- The robot can't tell that the shaft is close. It explores towards whichever edge of its map is nearest, so it's partly luck: sometimes it finds a close shaft quickly, and sometimes it explores the wrong way first and sees most of the level.
- Once it has seen the shaft, it walks straight there and goes down. It never explores past the shaft.
- Why: `explore` only knows what it has seen (scans reach 6 tiles). `my.shaft` stays `None` until the shaft is in view, however near it really is.

---

## Lesson 1: Recharger

**"Delete step 1 (the Wait) so it never charges. Where does it run flat now? Compare with Lesson 0."**
- Change: delete step 1. Python: the two lines `if on_station(my) and my.energy < my.maxEnergy and my.stationCharge > 0:` and `return Wait(100)`. JavaScript: `if (onStation(myData) && myData.energy < myData.maxEnergy && myData.stationCharge > 0) return new Wait(100);`
- What happens: clearly worse. Depth 4.9 (median 5) against 8.8, worse on all 20 seeds. That's the same as Lesson 0 (4.8).
- Why: it still walks to each Station (step 2), but never charges there, so it runs flat where Lesson 0 does, around Depth 4–5. Charging is the whole difference between Lesson 0 and Lesson 1.

**"Charge only to half: my.energy < my.maxEnergy / 2. On which seeds does that cost it a level, and why only on some?"**
- Change: Python `if on_station(my) and my.energy < my.maxEnergy / 2 and my.stationCharge > 0:`. JavaScript `if (onStation(myData) && myData.energy < myData.maxEnergy / 2 && myData.stationCharge > 0) return new Wait(100);`
- What happens: a little worse, and never better. Depth 8.1 (median 8) against 8.8. Worse on 9 seeds, the same on 11. **Mixed** by this key's rule, but the direction is always the same: it can only lose.
- Why only some seeds (likely): each `Wait(100)` charges up to 2,500 (25 a tick), more than half the 4,500 battery. So the robot doesn't stop at exactly half: it stops anywhere between half and full, depending on how much it had when it arrived. When one wait happens to fill it nearly to full, nothing changes. When it leaves with little more than half, it runs flat a level sooner between Depth 5 and 10. Students can print `my.energy` as it leaves each Station.

**"Its battery holds 4500, and the Stations on Depth 5 and 10 are five levels apart: where does it run flat? (my.maxEnergy)"**
- What happens: all 20 runs end stranded on Depth 7–10, never reaching the Station on Depth 10 (5 of them run flat on Depth 10 itself, before finding its Station).
- Why: from a full charge on Depth 5, the battery lasts three to five levels of exploring, and the gap is five. Every level also drains a little more than the one above it (`my.drain`: 1.12 on Depth 5, 1.27 on Depth 10). A bigger battery (Lesson 2) or extra energy on the way (Lesson 3) is the way past.

**"It walks past the Capacitor lying on Depth 5. Lesson 2 takes it."**
- Lesson 2 gets deeper on all 20 seeds: Depth 13.5 against 8.8. See Lesson 2.

**For teachers: the Station limit.** The lesson notes say a Station holds one full battery for the robot on each level (`my.stationCharge`; repairs draw on it too). That's exactly one full charge, so it never stops Lesson 1, which charges once at each Station and moves on. It stops robots that come back to a Station again and again: a robot that charges to full, walks off, and comes back to top up can find the Station empty before its battery is full. That's why every lesson's charging line also checks `my.stationCharge > 0`. If a student's robot keeps waiting on an empty Station (for example after deleting that check), the Wait fails with "this Station has no charge left for this robot on this level", and after 100 failed turns in a row the program is stopped.

**Not in the TRY THIS (for teachers): skip the Station on Depth 3.** Measured: Depth 7.3 against 8.8. Worse on 7 seeds, the same on 13. Why (likely): it charges to full on Depth 5 anyway, so skipping Depth 3 only costs depth on the seeds where it runs flat before reaching the Station on 5.

---

## Lesson 2: Outfitter

**"Delete gearUp(myData) so it carries the Capacitor without equipping it: where does it run flat now?"**
- Change: Python `action = fetch_gear(my)`. JavaScript `const action = fetchGear(myData);`
- What happens: clearly worse. Depth 8.2 against 13.5, worse on all 20 seeds. All 20 strand on Depth 7–9, carrying the Capacitor.
- Why: carried gear does nothing until it's equipped, but it still weighs something (bulk 2), so every step costs more. It's even a little shallower than Lesson 1 (8.8), which never picked the Capacitor up.

**"Watch myData.maxEnergy on the Station on Depth 5, before and after."** (**not measured**)
- What to see: `maxEnergy` goes from 4,500 to 8,500 the turn it equips the Capacitor. The battery itself doesn't grow: the robot then has to charge the extra 4,000 at the Station, so it waits there longer than Lesson 1 did. `stationCharge` goes up by 4,000 at the same moment: the Station holds one full battery of whatever size the robot has while it's there.

**"Pick up loot on the way down too (pickUpHere, bestItem): every item makes each step cost more. How deep does it get now?"**
- Code, Python:
  ```python
  action = gear_up(my) or fetch_gear(my) or pick_up_here(my)
  if action:
      return action
  # ... (charging as before), then before head_down:
  best = best_item(my, max_steps=15)
  if best:
      return go_to(my, best.pos, best.item.name)
  return head_down(my)
  ```
  JavaScript:
  ```js
  const action = gearUp(myData) || fetchGear(myData) || pickUpHere(myData);
  if (action) return action;
  // ... (charging as before), then before headDown:
  const best = bestItem(myData, { maxSteps: 15 });
  if (best) return goTo(myData, best.pos, best.item.name);
  return headDown(myData);
  ```
- What happens: clearly worse. Depth 6.0 against 13.5, worse on all 20 seeds. All 20 strand, on Depth 3–9, carrying loot.
- Why: every item adds bulk, and each step costs bulk × drain, so walking costs more and more; the detours to fetch loot cost energy too. And the loot is never banked (the lesson has no `Send`), so it scores nothing. Lesson 3 turns loot into energy instead.

**For teachers: why the charging line checks `my.stationCharge > 0`.** Lesson 2 charges to full, sets off exploring for the shaft, and its path sometimes crosses the Station again; it stops to top up, and the Station's one battery can run out with the robot still short of full. Without the `my.stationCharge > 0` check, its Wait would fail every turn and the program would be stopped after 100 (on 2 of the 20 seeds: `trial-3` on Depth 10, `trial-9` on Depth 15). A good debugging exercise: delete the check and run `trial-3`.

---

## Lesson 3: Trader

Context: the first Shop is on Depth 9, then one level in each stretch of five (Depth 12–14, 17–19…). Monsters arrive on Depth 16, and Lesson 3 doesn't fight, so most of its runs end there whatever the change: "Stuck", with a Rust Mite or a Sentry Turret in its way for 100 turns in a row.

**"Buy 1 Battery Cell, or 6, instead of 3: how deep does it get, and how much does it bank?"**
- Change: the `3` in Python `visit_shop(my, keep_list(my), ['Battery Cell'], 3)` (JavaScript `visitShop(myData, keepList(myData), ['Battery Cell'], 3)`).
- 1 Battery Cell: Depth 15.8 against 15.7, score 2,581 against 2,655. Better on 5 seeds, worse on 1, the same on 14. **Mixed.** It leans better seed by seed, but the one seed it loses is `trial-14`, where the lesson slips past The Foreman to Depth 22 (6,840 with the Warden bonus) and this version is Stuck on 16, so its average score is lower.
- 6 Battery Cells: Depth 15.7, score 2,547 against 2,655. Better on 4, worse on 2 (one of them `trial-14`), the same on 14. **Mixed.** More of its runs end destroyed by Rust Mites and Sentry Turrets (9 runs) instead of Stuck (5).
- It banks nothing either way.
- Why: the monsters on Depth 16 end most runs whatever it carries, so extra energy rarely gets it further. Each Battery Cell also weighs something, and a Shop holds only 4.

**"Collect on every level, not only Shop levels. Deeper, or flat sooner?"**
- Code (step 4, before going down), Python:
  ```python
  take2 = pick_up_here(my)
  if take2:
      return take2
  best2 = best_item(my, max_steps=15)
  if best2:
      return go_to(my, best2.pos, best2.item.name)
  return head_down(my)
  ```
  JavaScript:
  ```js
  const take2 = pickUpHere(myData);
  if (take2) return take2;
  const best2 = bestItem(myData, { maxSteps: 15 });
  if (best2) return goTo(myData, best2.pos, best2.item.name);
  return headDown(myData);
  ```
- What happens: shallower on average, but a higher score. Depth 12.8 against 15.7 (the median is still 16), banked 1,219 against 0, score 3,151 against 2,655. Better on 13 seeds, worse on 7: only just clear by this key's rule.
- 6 runs strand far earlier than the lesson does (2 on Depth 3, 2 on Depth 5, 1 on 8, 1 on 9), weighed down by loot.
- Why: loot picked up on ordinary levels reaches a Station before it reaches a Shop, and `bank_loot` sends it up there, so it's banked instead of sold. Banked loot counts in the score; credits don't. A good discussion: depth went down and the score went up, but only on 13 seeds. On the other 7, the early strandings cost more depth than the loot was worth (Depth 16 alone is worth 2,560). Which matters more, and why does the score formula say so?

**"It sells all its loot, so it banks nothing: its score is depth alone. Set BANK_BEST = 1: it keeps its most valuable item instead of selling it, and banks it at the next Station. Does the score go up, or does the weight cost depth? (Adding a name to HANDY won't do it: HANDY items are never sold, but never banked either.)"**
- Change: Python `BANK_BEST = 1` (it's `0` in the lesson). JavaScript `const BANK_BEST = 1;`. `keep_list` then keeps its most valuable loot item out of the sale at each Shop, and `bank_loot` sends it up at the next Station.
- Adding the item's name to `HANDY` doesn't work: `HANDY` items are kept for the robot's own use, so they are never sold, but `bank_loot` never sends them up either. A student who tries that banks nothing (a playtester did). Earlier versions of this TRY THIS said "add it to the keep list", which led there; `BANK_BEST` replaced it.
- What happens: the score goes up, and the weight costs a little depth. Depth 15.4 against 15.7, banked 949, score 3,421 against 2,655. Better on 16 seeds, worse on 2, the same on 2.
- Why: one item kept at each Shop is light, and `bank_loot` sends it up at the next Station. Loot is worth more the deeper it's found, and a Shop pays only half its worth in credits, so banking the best item is worth more to the score than the energy its credits would have bought.

---

## Lesson 4: Survivor

Context: monsters arrive on Depth 16 (Rust Mites, Sentry Turrets), then Scavengers (17) and Rust Hounds (19). The Foreman guards the shaft on Depth 20. 16 of the 20 runs reach the Foreman, and it ends 11 of them.

**"Take defend(my) out of step 1, so it only shoots at monsters too fast to outrun. How much sooner does it stop, and what ends the runs now?"**
- Change: Python `action = (gear_up(my) or fetch_gear(my) or use_when_needed(my) or bank_loot(my))`. JavaScript: delete `|| defend(myData)` from the first line of `run`.
- What happens: clearly worse. Depth 16.1 (median 16) against 18.8, score 2,712 against 3,985. Worse on 14 seeds, the same on 6. Most runs (16) now end stranded.
- Why: without shooting, monsters block its way and chase it, and it walks around them or away from them until the battery is gone. (It still fires at a monster that is faster than it in step 2, so "never" isn't quite true.)

**"Is running away worth it? Delete step 2 (fleeing) and race the two versions on a few seeds. Which monsters end the runs in each?"**
- Change: delete step 2. Python: from `bad = danger(my)` to `return away`. JavaScript: the same block, from `const bad = danger(myData);`.
- What happens: a little better on average, but **mixed**. Depth 19.4 (median 20) against 18.8, score 4,547 against 3,985. Better on 4 seeds, worse on 1, the same on 15.
- What ends the runs: The Foreman ends 8 runs instead of 11, but Rust Hounds end 4 instead of 2.
- Why (likely): fleeing only steps away, so the robot keeps coming back to the Foreman by the shaft and trading hits; without step 2 it pushes on to the shaft. But a Rust Hound is faster than the robot, and step 2 was also where it turned to shoot a faster monster. A good discussion: fleeing doesn't pay on average here, and what ends the runs changes.

**"The Foreman guards the shaft on Depth 20. Read it in the Bestiary: why does this robot so often stop there?"** (a reading task)
- It does: The Foreman ends 11 of the 20 runs.
- What students should find in its program: armor 60 and a kinetic attack of 4 at range 1; when it's hit, it calls two Rust Mites (at most once every 80 ticks, up to 4 alive); it fights a robot within 5 steps of the shaft and otherwise goes back to its post.
- Why Lesson 4 stops there (likely): the Foreman stands on the way to the shaft, so `headDown` walks right up to it. `defend` only shoots monsters it would beat, and fleeing only steps away, so the robot keeps coming back to the shaft and trading hits, and every shot brings more Rust Mites. Lesson 5 makes a plan instead: charge and repair at the Station first, then make for the shaft without stopping to fight. It's destroyed by The Foreman in only 1 of 20 runs.

**Not in the TRY THIS (for teachers): no `look_around`.** Deleting step 3 (listening and looking around): Depth 18.8 against 18.8, score 4,096 against 3,985. Better on 3 seeds, worse on 4, the same on 13. **Mixed.**

---

## Lesson 5: Warden-breaker

Context: 16 of the 20 runs reach The Foreman on Depth 20 and 14 get past it, to the Station on Depth 21 (each of those earns the 2,000 Warden bonus). 3 runs reach The Teller on Depth 25 and 2 of them get past it too; the deepest reaches Depth 27, so none meets Crucible (Depth 30). 11 of the 20 runs end stranded, 7 of them after the Foreman, on Depth 21–27.

**"Take the plan out (plan = None): it then treats The Foreman like any other monster. How often does The Foreman end the run now?"**
- Change: Python `plan = None` instead of `plan = warden_plan(my)`. JavaScript `const plan = null;` instead of `const plan = wardenPlan(myData);`.
- What happens: worse on some seeds, and never better. Depth 19.9 (median 20) against 20.7, score 5,208 against 6,157. Worse on 7 seeds, the same on 13. **Mixed** by this key's rule, but it can only lose. The Foreman ends 8 runs instead of 1.
- Why (likely): without the plan, nothing treats The Foreman as special. `danger` skips Wardens, so the robot doesn't keep away from it, and `defend` shoots it only when it would win. The plan's Repair Kit before facing it, its dash for the shaft without stopping, and its shot at a Warden standing on the shaft are gone. (It still charges at the Station first on a Warden level: that's step 2, before the plan.) On the seeds that never reach Depth 20, nothing changes.

**"Buy 4 Battery Cells on every Shop level instead of 2 once monsters are about. Deeper, or slower and easier to catch?"**
- Change: Python `trade = visit_shop(my, keep_list(my), ['Battery Cell'], 4 if monsters else 3)`. JavaScript `visitShop(myData, keepList(myData), ['Battery Cell'], monsters ? 4 : 3)`.
- What happens: worse, and never better, but **mixed**. Depth 19.6 (median 20) against 20.7, score 4,884 against 6,157. Worse on 9 seeds, the same on 11. The Foreman ends 4 runs instead of 1.
- It never actually carries 4. "Up to 3" (`3 if monsters else 3`) plays exactly the same moves on all 20 seeds. Once monsters are about, the robot carries its Scanner, Capacitor, Blaster, Armor and Kinetic Shield, and with 3 Battery Cells that's 8 items, as many as it can carry; on some seeds it also runs out of credits first. So the edit really means "3 Battery Cells instead of 2", and the third cell takes the slot a Repair Kit would have had.
- Why it's worse (likely): with no room left, it can't buy Repair Kits, and the plan's Repair Kit before facing The Foreman is gone. Each Battery Cell also weighs something, so every step costs a little more. A good discussion: `my.items` and its length show the carry limit; what would students drop to make room?

**"It sells all its loot, so it banks nothing. Set BANK_BEST = 1 (as in Lesson 3) to keep its most valuable item and bank it at the next Station: what does that do to the score, and to the depth?"**
- Change: Python `BANK_BEST = 1` (it's `0` in the lesson). JavaScript `const BANK_BEST = 1;`. As in Lesson 3, adding a name to the handy items doesn't bank it: those are never sold and never banked.
- What happens: clearly worse. It banks something, but it costs a lot of depth, and the score goes down. Depth 17.7 (median 19) against 20.7, banked 1,082 against 0, score 4,794 against 6,157. Better on 5 seeds, worse on 13, the same on 2.
- How runs end: 13 stranded (8 of them on Depth 15–19, where the lesson got further), 4 Sentry Turrets, 1 Rust Hound, 1 The Foreman, 1 Stuck. Only 4 runs get past the Foreman, against 14.
- Why (likely): the best item is usually a large share of what the Shop would have paid, so the robot has fewer credits for Battery Cells and Repair Kits, and it runs flat sooner. The kept item also takes one of the 8 carry slots until the next Station. In Lesson 3 the same idea cost only about a quarter of a level because Lesson 3 stops at Depth 16 anyway; Lesson 5 needs those Battery Cells to get from 15 to 20 and past.
- A good discussion: the score formula decides this one. Each level near Depth 20 is worth about 400 points (Depth 19 is 3,610, Depth 20 is 4,000), and getting past The Foreman adds 2,000 more (Depth 21 is worth 6,410). Banking 1,082 on average doesn't pay for the 3 levels it gives up, let alone the Warden bonus on the 10 runs that no longer get past the Foreman. Before the Warden bonus (10 × depth² alone) the same change was mixed (better on 10 seeds, worse on 8), and under the game's earlier formula (4 × depth²) it would have been better on 13. Can a student keep the best item only when it's worth more than, say, two Battery Cells, or only once the robot is past Depth 21?

**"Past The Foreman, half its runs end with a flat battery on Depth 21-27. Watch one: where does the energy go? (The results show it.)"** (**not measured**)
- The recap under each robot's map says "Energy went on: walking …, scanning …, waiting …" as percentages. Walking is usually most of it.
- What happens: of the 14 runs that get past The Foreman, 7 end with a flat battery (5 of them on Depth 21–24, the others on 25 and 27) and 7 are destroyed (Rust Hounds, Sentry Turrets, a Leech Drone).
- What students should find: past the Stations on Depth 20 and 21, the next one is on 25. Depth 21–25 is the Flooded Vaults: Water takes twice as long to cross, depth pressure is about 1.6 there, and Leech Drones drain energy when they hit. The robot carries only 2 Battery Cells once monsters are about, and each Station gives one full charge at most (it holds one full battery, 8,500, for the robot, and repairs draw on it too). The Station on 21 is there so that a robot that gets past The Foreman can charge up again; from 21 to 25 it has to last four levels.
- Good follow-ups: carry more Battery Cells past Depth 20 (compare the "4 Battery Cells" item above: there's only room for 3, and weight has a cost too), or scan less.

---

## Recommended class seeds

The worksheet asks for three seeds, and the seed matters: on some seeds the lessons end early whatever they do, so a student sees "the same" where the key says "better". These six seeds were picked from `class1` … `class80` (every lesson, and each TRY THIS change below, run on each) so that every step of the ladder shows:

| Seed | L0 | L1 | L2 | L3 | L4 | L5 |
|---|---|---|---|---|---|---|
| `class23` | 5 | 9 | 14 | 16 | 21 | 27 |
| `class25` | 6 | 10 | 14 | 16 | 20 | 23 |
| `class28` | 4 | 14 | 18 | 19 | 20 | 21 |
| `class42` | 5 | 9 | 15 | 16 | 20 | 23 |
| `class67` | 4 | 9 | 15 | 17 | 20 | 27 |
| `class77` | 5 | 9 | 15 | 17 | 20 | 29 |

(Depth reached by each unmodified lesson; the same robot on the same seed always plays the same way.)

- **Every lesson gets deeper than the one before on all six.** Lesson 5 beats Lesson 4 by 1 to 9 levels (by only one on `class28`); on trial-1 … trial-20 it beats it on only 12 of 20.
- **The TRY THIS items the key calls clear show on all six** (depth, unless it says score):

| Seed | L1 delete the Wait | L2 delete `gear_up` | L3 `BANK_BEST = 1`: score | L4 take out `defend` | L5 `plan = None` |
|---|---|---|---|---|---|
| `class23` | 9 → 5 | 14 → 8 | 2,560 → 4,315 | 21 → 16 | 27 → 20, The Foreman |
| `class25` | 10 → 6 | 14 → 8 | 2,560 → 4,175 | 20 → 16 | 23 → 20, The Foreman |
| `class28` | 14 → 5 | 18 → 9 | 3,610 → 4,776 | 20 → 19 | 21 → 20, The Foreman |
| `class42` | 9 → 6 | 15 → 8 | 2,560 → 3,545 | 20 → 19 | 23 → 20, The Foreman |
| `class67` | 9 → 5 | 15 → 8 | 2,890 → 3,258 | 20 → 17 | 27 → 20, The Foreman |
| `class77` | 9 → 5 | 15 → 8 | 2,890 → 4,060 | 20 → 17 | 29 → 20, The Foreman |

- Without the plan, The Foreman ends the run on all six; Lesson 5 itself never dies to it on these seeds.
- **What still doesn't separate much.** Lesson 3 beats Lesson 2 by only one level on `class28` and `class42` (it stops at the first monsters on Depth 16–19 either way). Taking out `defend` costs only one level on `class28` and `class42` (it still loses: 20 → 19). Lesson 5 beats Lesson 4 by only one level on `class28`: it gets past The Foreman (6,410 against 4,000), then a Leech Drone ends it on Depth 21. `BANK_BEST = 1` raises the score on all six, but costs a level of depth on `class28` (19 → 18) and `class67` (17 → 16), so the "does the weight cost depth?" question has a real answer. Lesson 4 meets The Foreman's end on only 2 of the six (`class28`, `class77`); on the others it ends on Depth 20 or 21 another way (a Rust Hound, a Sentry Turret, a flat battery), so for the Lesson 4 Bestiary task use `class28` or `class77`. The items the key calls **mixed** stay mixed: don't expect these seeds to settle them.
- **For a three-seed worksheet**, `class23`, `class67` and `class77` show the biggest steps; add the others for more.

**Seeds to avoid for comparing lessons** (each measured with the current lessons):

| Seed | L0 | L1 | L2 | L3 | L4 | L5 | Why |
|---|---|---|---|---|---|---|---|
| `trial-5` | 4 | 7 | 9 | 9 | 9 | 9 | Lessons 2–5 all strand on Depth 9 |
| `trial-11` | 5 | 8 | 9 | 9 | 9 | 9 | Lessons 2–5 all strand on Depth 9 |
| `trial-12` | 5 | 9 | 16 | 10 | 10 | 10 | Lessons 3–5 strand on Depth 10, shallower than Lesson 2 |
| `maya1` | 4 | 8 | 9 | 9 | 9 | 9 | Lessons 2–5 all strand on Depth 9 |
| `period3` | 5 | 9 | 10 | 16 | 16 | 16 | Lessons 3–5 all end on Depth 16 (Lessons 4 and 5 destroyed by a Sentry Turret) |

Those levels take unusually long to explore (or hold a turret in an awkward place), so the battery or the first monster decides the run whatever the code does. They are fine for the project and the competition, where robots differ more than the lessons do; just don't use them to show that a lesson helps. Among `class1` … `class80`, `class7`, `class17`, `class19` and `class24` are duds of the same kind (Lessons 3–5, or 2–5, end on the same depth, 8 to 10).

**Lesson 5 against Lesson 4 is the pair to watch.** Lesson 5's plan only matters where Lesson 4 meets trouble at The Foreman, and on many seeds it doesn't: Lesson 4 gets past the Foreman on its own, or something else ends both on the same level. On a playtester's seeds `period1` … `period8`, Lesson 5 went deeper than Lesson 4 only on `period1` (26 against 25) and `period4` (23 against 22). On the other six both ended on the same depth: a Sentry Turret on Depth 16 (`period3`), The Foreman on Depth 20 (`period2`, `period8`: there the plan doesn't save it), a flat battery on Depth 20 (`period6`), or a Leech Drone or Rust Hound on Depth 21 (`period5`, `period7`). That's why the six seeds above were chosen for this pair in particular.
