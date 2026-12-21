# Answer key: the lessons' TRY THIS lists

How these numbers were made:
- Each lesson's .js robot ran headless, alone, on seeds `trial-1` … `trial-20`, in the normal dungeon, with the starting battery of 4,500. The .py twins are written to play the same moves (`node tools/pyparity.js` checks that); they were not run separately for this key.
- The numbers are for the current game: a Station holds one full battery for each robot on each level (repairs draw on it too), Station levels carry half the usual loot, `use_when_needed` uses a Battery Cell once 80% of it fits, and a Battery Cell costs 1.4 times its worth (77 credits on Depth 9). Since playtest 11, when Cells got cheaper (they cost 1.6 times, 88 on Depth 9) and `visit_shop` started selling the item it meant to keep when it can't afford anything else, Lessons 3–5 and every change to them were measured again; Lessons 0–2 don't shop and didn't change.
- Score = banked wealth + 10 × depth², plus 2,000 for each Warden the robot gets past. A Warden counts as passed once the robot has stood on a Station below it: the Station on Depth 21 for The Foreman (Depth 20), the one on Depth 30 for The Teller (Depth 25). Reaching Depth 21 and being destroyed before the Station there doesn't count. The lessons bank no loot (Lesson 3 and the lessons after it sell all their loot at Shops); the one thing any of them banks is the Warden Core Lesson 5 picks up when it beats The Foreman (500, on 4 of the 20 seeds). So their scores come almost from depth alone: Depth 10 is worth 1,000, Depth 20 is worth 4,000, and Depth 21 is worth 4,410, or 6,410 once the robot has stood on the Station there.
- Stations are on Depth 3, every 5th level, and Depth 21 (just past The Foreman).
- A seed ignores capitals, spaces and punctuation (`trial-1`, `Trial 1` and `trial1` are the same dungeon). That change gave every seed with a hyphen a new dungeon, so every number in this key was measured again for it; older copies of the key don't match.
- "Better / worse / same" counts how many of the 20 seeds scored higher, lower or the same after the change than the unmodified lesson.
- Each change was measured with the code shown under it (Python first, then JavaScript; both play the same moves). A student's version of the same idea may differ and give different numbers.
- Items marked **mixed** split fewer than about 13 of 20 seeds one way: twenty seeds are not enough to call those. Items marked **not measured** are things to watch or discuss; the key explains what to expect but gives no numbers for them.
- **Your class tries only a few seeds, so their numbers will differ. The direction (better or worse) should match where this key calls a result clear.**

## Baselines (unmodified lessons, 20 seeds)

Each lesson is the one before it plus one skill, and that skill gets it past one more gate.

| Lesson | Avg depth | Median | Avg score | Against the lesson before | How runs end |
|---|---|---|---|---|---|
| 0 First steps | 5.6 | 6 | 319 | | All 20 stranded on Depth 4–7, most on 5–6: it never recharges |
| 1 Recharger | 8.9 | 9 | 814 | better on all 20 | All 20 stranded, 19 of them on Depth 8–10, between the Stations on 5 and 10 |
| 2 Outfitter | 14.1 | 15 | 2,065 | better on all 20 | 18 stranded (9 on Depth 14–15, 6 on Depth 9–10, 3 on 18); 2 reach the monsters and end Stuck behind one, on Depth 16 and 18 |
| 3 Trader | 17.0 | 17.5 | 2,981 | better on 16, worse on 2, same on 2 | 12 Stuck on Depth 16–19: a monster blocked its way for 100 turns in a row (10 a Rust Mite); 6 destroyed by Rust Hounds and Rust Mites on Depth 17–20; 2 stranded on Depth 9 |
| 4 Survivor | 18.8 | 20 | 3,756 | better on 13, worse on 1, same on 6 | 12 destroyed by The Foreman on Depth 20; 4 stranded; 4 by other monsters on Depth 17–21 (one of them Stuck behind a Scavenger) |
| 5 Warden-breaker | 20.9 | 20.5 | 5,501 | better on 11, worse on 1, same on 8 | 9 stranded (5 of them past the Foreman, on Depth 22–27); 3 The Foreman; 8 other monsters (4 Rust Hounds, 2 Rust Mites, a Leech Drone, a Slag Golem on Depth 30) |

On a few seeds the lessons end early whatever they do, because those levels take unusually long to explore: on `trial-3` every lesson from 3 up ends on Depth 9 (Lesson 2 reaches 10), and on `trial-9` every lesson from 2 up ends on Depth 9. On `trial-16` and `trial-17`, Lessons 3, 4 and 5 all end on the same depth (19 and 17). That's why some lessons are "the same" as the one before on a few seeds. For a class worksheet, use seeds where every lesson shows its step: see [Recommended class seeds](#recommended-class-seeds) at the end.

Lesson 5 against Lesson 4: the one seed where Lesson 5 scores less is `trial-7`, where Lesson 4 gets to Depth 21 (4,410) and Lesson 5 runs flat on Depth 20 before reaching its Station (4,000).

For comparison, the sample robots on the same 20 seeds: Sneak Depth 16.3 with 1,175 banked (score 3,983), Delver 15.3 with 715 (3,434), Brawler 14.9 with 914 (3,373), Diver 13.9 with 401 (2,438), First Steps 14.2 with nothing banked (2,100).

---

## Lesson 0: First steps

**"Its battery is small, and it never recharges. Lesson 1 teaches it to charge at the Stations."**
- What happens: Lesson 1 gets deeper on all 20 seeds: Depth 8.9 against 5.6.
- Why: the battery holds 4,500, and every step and scan uses some. Lesson 0 walks past the Stations on Depth 3 and 5 without charging, so it runs flat around Depth 5–6. Lesson 1 charges at each one.

**"What does it do on a level where the shaft is close to the Landing?"** (**not measured**)
- The shaft is never right next to the Landing: the game puts it at least 20 steps away, and at least 65% of the farthest walk on the level.
- The robot can't tell that the shaft is close. It explores towards whichever edge of its map is nearest, so it's partly luck: sometimes it finds a close shaft quickly, and sometimes it explores the wrong way first and sees most of the level.
- Once it has seen the shaft, it walks straight there and goes down. It never explores past the shaft.
- Why: `explore` only knows what it has seen (scans reach 6 tiles). `my.shaft` stays `None` until the shaft is in view, however near it really is.

---

## Lesson 1: Recharger

**"Delete step 1 (the Wait) so it never charges. Where does it run flat now? Compare with Lesson 0."**
- Change: delete step 1. Python: the two lines `if on_station(my) and my.energy < my.maxEnergy and my.stationCharge > 0:` and `return Wait(100)`. JavaScript: `if (onStation(myData) && myData.energy < myData.maxEnergy && myData.stationCharge > 0) return new Wait(100);`
- What happens: clearly worse. Depth 5.8 (median 6) against 8.9, worse on all 20 seeds. That's about the same as Lesson 0 (5.6).
- Why: it still walks to each Station (step 2), but never charges there, so it runs flat where Lesson 0 does, around Depth 5–6. Charging is the whole difference between Lesson 0 and Lesson 1.

**"Charge only to half: my.energy < my.maxEnergy / 2. On which seeds does that cost it a level, and why only on some?"**
- Change: Python `if on_station(my) and my.energy < my.maxEnergy / 2 and my.stationCharge > 0:`. JavaScript `if (onStation(myData) && myData.energy < myData.maxEnergy / 2 && myData.stationCharge > 0) return new Wait(100);`
- What happens: a little worse, and never better. Depth 8.3 (median 8) against 8.9. Worse on 12 seeds, the same on 8. **Mixed** by this key's rule, but the direction is always the same: it can only lose.
- Why only some seeds (likely): each `Wait(100)` charges up to 2,500 (25 a tick), more than half the 4,500 battery. So the robot doesn't stop at exactly half: it stops anywhere between half and full, depending on how much it had when it arrived. When one wait happens to fill it nearly to full, nothing changes. When it leaves with little more than half, it runs flat a level sooner between Depth 5 and 10. Students can print `my.energy` as it leaves each Station.

**"Its battery holds 4500, and the Stations on Depth 5 and 10 are five levels apart: where does it run flat? (my.maxEnergy)"**
- What happens: all 20 runs end stranded. 17 run flat on Depth 8–9 and 2 on Depth 10 itself, before finding its Station. Only on `trial-4` does it charge on Depth 10, and it runs flat on 13.
- Why: from a full charge on Depth 5, the battery lasts three to five levels of exploring, and the gap is five. Every level also drains a little more than the one above it (`my.drain`: 1.12 on Depth 5, 1.27 on Depth 10). A bigger battery (Lesson 2) or extra energy on the way (Lesson 3) is the way past.

**"It walks past the Capacitor lying on Depth 5. Lesson 2 takes it."**
- Lesson 2 gets deeper on all 20 seeds: Depth 14.1 against 8.9. See Lesson 2.

**For teachers: the Station limit.** The lesson notes say a Station holds one full battery for the robot on each level (`my.stationCharge`; repairs draw on it too). That's exactly one full charge, so it never stops Lesson 1, which charges once at each Station and moves on. It stops robots that come back to a Station again and again: a robot that charges to full, walks off, and comes back to top up can find the Station empty before its battery is full. That's why every lesson's charging line also checks `my.stationCharge > 0`. If a student's robot keeps waiting on an empty Station (for example after deleting that check), the Wait fails with "this Station has no charge left for this robot on this level", and after 100 failed turns in a row the program is stopped. The robot's log shows that error once, not 100 times.

**Not in the TRY THIS (for teachers): skip the Station on Depth 3.** Measured: Depth 8.1 against 8.9. Worse on 3 seeds, the same on 17. Why (likely): it charges to full on Depth 5 anyway, so skipping Depth 3 only costs depth on the seeds where it runs flat before reaching the Station on 5.

---

## Lesson 2: Outfitter

**"Delete gearUp(myData) so it carries the Capacitor without equipping it: where does it run flat now?"**
- Change: Python `action = fetch_gear(my)`. JavaScript `const action = fetchGear(myData);`
- What happens: clearly worse. Depth 8.1 against 14.1, worse on all 20 seeds. All 20 strand on Depth 7–10, carrying the Capacitor.
- Why: carried gear does nothing until it's equipped, but it still weighs something (bulk 2), so every step costs more. It's even a little shallower than Lesson 1 (8.9), which never picked the Capacitor up.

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
- What happens: clearly worse. Depth 6.3 against 14.1, worse on all 20 seeds. All 20 strand, on Depth 3–9, carrying loot.
- Why: every item adds bulk, and each step costs bulk × drain, so walking costs more and more; the detours to fetch loot cost energy too. And the loot is never banked (the lesson has no `Send`), so it scores nothing. Lesson 3 turns loot into energy instead.

**For teachers: why the charging line checks `my.stationCharge > 0`.** Lesson 2 charges to full, sets off exploring for the shaft, and its path sometimes crosses the Station again; it stops to top up, and the Station's one battery can run out with the robot still short of full. Without the `my.stationCharge > 0` check, its Wait would fail every turn and the program would be stopped after 100 (on 2 of the 20 seeds: `trial-1` on Depth 10, `trial-13` on Depth 15). A good debugging exercise: delete the check and run `trial-1`.

---

## Lesson 3: Trader

Context: the first Shop is on Depth 9, then one level in each stretch of five (Depth 12–14, 17–19…). Monsters arrive on Depth 16, and Lesson 3 doesn't fight, so most of its runs end there or soon after whatever the change: "Stuck", with a Rust Mite or a Sentry Turret in its way for 100 turns in a row, or destroyed by a Rust Hound (Depth 19 and below).

**"Buy no Battery Cells (change the 3 to 0): how much shallower does it end? Then try 6. (Race them in dungeons class14, class83 and class99: buying none shows in all three, buying 6 only in class83 and class99. In some other dungeons it makes no difference.)"**
- Change: the `3` in Python `visit_shop(my, HANDY, ['Battery Cell'], 3, BANK_BEST)` (JavaScript `visitShop(myData, HANDY, ['Battery Cell'], 3, BANK_BEST)`).
- No Battery Cells: clearly worse. Depth 12.9 (median 13.5) against 17.0, score 1,782 against 2,981. Worse on 15 seeds, better on 1, the same on 4. 16 of the 20 runs end stranded, 7 of them on Depth 9: it's even shallower than Lesson 2 (14.1), because it still walks to the Shop to sell its loot, and that energy buys nothing back.
- 6 Battery Cells: a little worse, and never better. Depth 16.4 (median 16), score 2,752 against 2,981. Worse on 7 seeds, the same on 13. **Mixed** by this key's rule, but it can only lose. More of its runs end destroyed (13, mostly by Rust Mites and Sentry Turrets) instead of Stuck (5; the lesson: 6 destroyed, 12 Stuck).
- It banks nothing either way.
- On class seeds: buying none strands it on Depth 9 or 10 on `class14`, `class23`, `class71`, `class83` and `class99`, but changes nothing on `class67` and `class77` (17 either way), so a student using only those two sees no difference. Buying 6 makes no difference on `class14` or `class23`; it costs a level on `class67`, two on `class83` (19 → 17) and three on `class99` (19 → 16, destroyed by a Rust Mite). See [Recommended class seeds](#recommended-class-seeds).
- Why: the Battery Cells are what carry it from the Station on 10 to the next ones; without them it runs flat as Lesson 2 did. Past 3, extra energy doesn't help, because the monsters from Depth 16 end most runs whatever it carries. Each Battery Cell also weighs something, so a robot carrying 6 is slower and easier to catch, and a Shop holds only 4.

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
- What happens: shallower on average, and a slightly higher average score, but **mixed**. Depth 13.4 against 17.0 (the median is 16 against 17.5), banked 1,129 against 0, score 3,122 against 2,981. Better on 11 seeds, worse on 8, the same on 1.
- 9 runs strand (the lesson: 2), most of them far earlier than the lesson ends (1 on Depth 5, 4 on 8, 2 on 9), weighed down by loot.
- Why: loot picked up on ordinary levels reaches a Station before it reaches a Shop, and `bank_loot` sends it up there, so it's banked instead of sold. Banked loot counts in the score; credits don't. A good discussion: depth went down and the average score went up, but only 11 seeds scored higher. On the other 8, the early strandings cost more depth than the loot was worth (Depth 16 alone is worth 2,560). Which matters more, and why does the score formula say so?

**"It sells all its loot, so it banks nothing: its score is depth alone. Set BANK_BEST = 1: it keeps its most valuable item instead of selling it, and banks it at the next Station. Does the score go up, or does the weight cost depth? (Adding a name to HANDY won't do it: HANDY items are never sold, but never banked either.)"**
- Change: Python `BANK_BEST = 1` (it's `0` in the lesson). JavaScript `const BANK_BEST = 1;`. `visit_shop`'s last argument then keeps exactly that many of its most valuable loot items unsold at each Shop, and `bank_loot` sends them up at the next Station.
- Adding the item's name to `HANDY` doesn't work: `HANDY` items are kept for the robot's own use, so they are never sold, but `bank_loot` never sends them up either. A student who tries that banks nothing (a playtester did). Earlier versions of this TRY THIS said "add it to the keep list", which led there; `BANK_BEST` replaced it.
- What happens: clearly better for the score, and the weight costs about half a level. Depth 16.5 (median 16.5) against 17.0, banked 697, score 3,500 against 2,981. Better on 15 seeds, worse on 3, the same on 2.
- The 3 that lose: `trial-11` (19 → 16, 3,610 → 3,235), `trial-12` (20 → 16, 4,000 → 3,565) and `trial-19` (19 → 18, 3,610 → 3,323): each ends Stuck behind a Rust Mite a level or more sooner. It never runs flat at the first Shop where the lesson doesn't (it used to on `trial-8` and `trial-16`): when it can't afford a Battery Cell there, `visit_shop` sells the item it meant to keep after all.
- On the six recommended class seeds it costs no depth at all (on `class71` it even ends two levels deeper, 18 → 20), so students using only those will answer "the score goes up, and no depth lost". To see the depth cost, use `class14` (18 → 16, but the score still goes up, 3,240 → 3,730) or `class83` (19 → 16, and the score goes down, 3,610 → 3,383), or `trial-11` and `trial-12`. (`class99` no longer shows it: 19 either way, 3,610 → 4,390.)
- Why: one item kept at each Shop is light, and `bank_loot` sends it up at the next Station. Loot is worth more the deeper it's found, and a Shop pays only half its worth in credits, so banking the best item is usually worth more to the score than the energy its credits would have bought. At the first Shop, on Depth 9, those credits are what buy its first Battery Cells; if it can't afford one without the kept item, it sells that too. The cost is the weight and the Battery Cells it does without later: on a few seeds it meets the monsters on Depth 16–19 with less energy or more to carry, and ends sooner.

---

## Lesson 4: Survivor

Context: monsters arrive on Depth 16 (Rust Mites, Sentry Turrets), then Scavengers (17) and Rust Hounds (19). The Foreman guards the shaft on Depth 20. 15 of the 20 runs reach the Foreman, and it ends 12 of them. 3 get past it to Depth 21, and only one (`trial-4`, Depth 23) reaches the Station there and earns the Warden bonus.

**"Take defend(my) out of step 1, so it only shoots at monsters too fast to outrun. How much sooner does it stop, and what ends the runs now?"**
- Change: Python `action = (gear_up(my) or fetch_gear(my) or use_when_needed(my) or bank_loot(my))`. JavaScript: delete `|| defend(myData)` from the first line of `run`.
- What happens: worse, and never better. Depth 16.9 (median 17) against 18.8, score 2,950 against 3,756. Worse on 12 seeds, the same on 8. **Mixed** by this key's rule, but it can only lose. Most runs (14) now end stranded, 7 of them on Depth 16.
- Why: without shooting, monsters block its way and chase it, and it walks around them or away from them until the battery is gone. (It still fires at a monster that is faster than it in step 2, so "never" isn't quite true.)

**"Is running away worth it? Delete step 2 (fleeing) and race the two versions on a few seeds. Which monsters end the runs in each?"**
- Change: delete step 2. Python: from `bad = danger(my)` to `return away`. JavaScript: the same block, from `const bad = danger(myData);`.
- What happens: a little better on average, but **mixed**. Depth 19.6 (median 20) against 18.8, score 4,403 against 3,756. Better on 4 seeds, worse on 2, the same on 14.
- What ends the runs: The Foreman ends 10 runs instead of 12, and 5 get past it instead of 3 (one, on `trial-12`, reaches Depth 27). A Scavenger blocks it on 1 run, as in the lesson.
- Why (likely): fleeing only steps away, so the robot keeps coming back to the Foreman by the shaft and trading hits; without step 2 it pushes on to the shaft. A good discussion: fleeing doesn't pay on average here, and what ends the runs changes.

**"The Foreman guards the shaft on Depth 20. Read it in the Bestiary: why does this robot so often stop there?"** (a reading task)
- It does: The Foreman ends 12 of the 20 runs.
- What students should find in its program: armor 60 and a kinetic attack of 4 at range 1; when it's hit, it calls two Rust Mites (at most once every 80 ticks, up to 4 alive); it fights a robot within 5 steps of the shaft and otherwise goes back to its post, except that when something shoots it, it hunts the shooter for 60 ticks, wherever it is (so shooting it from out of its reach doesn't work).
- Why Lesson 4 stops there (likely): the Foreman stands on the way to the shaft, so `headDown` walks right up to it. `defend` only shoots monsters it would beat, and fleeing only steps away, so the robot keeps coming back to the shaft and trading hits, and every shot brings more Rust Mites. Lesson 5 makes a plan instead: charge and repair at the Station first, then make for the shaft without stopping to fight. It's destroyed by The Foreman in only 3 of 20 runs.

**Not in the TRY THIS (for teachers): no `look_around`.** Deleting step 3 (listening and looking around): Depth 19.1 against 18.8, score 3,879 against 3,756. Better on 3 seeds, worse on 1, the same on 16. **Mixed.** (`look_around` scans at most one turn in three, however heavy the robot is; before that, a heavily loaded robot could get stuck scanning every turn.)

---

## Lesson 5: Warden-breaker

Context: 16 of the 20 runs reach The Foreman on Depth 20. 10 get past it to Depth 21, and 8 of those reach the Station there, which earns the 2,000 Warden bonus (on `trial-19` a Rust Hound and on `trial-20` a Leech Drone destroy it on Depth 21 before it finds the Station: 4,410, no bonus, and the results say why). Where it beats The Foreman, it picks up the Warden Core it drops (worth 500 on Depth 20) and banks it at the Station on 21: 4 runs bank 500 that way. 3 runs reach The Teller on Depth 25 and all 3 get past it (to Depth 27, 28 and 30), but none reaches the Station on 30, so no run earns The Teller's bonus. The deepest run, on `trial-12`, reaches Depth 30, Crucible's level, and is destroyed there by a Slag Golem. 9 of the 20 runs end stranded, 5 of them past the Foreman, on Depth 22–27.

Before Battery Cells got cheaper (playtest 11) this lesson scored 5,397 on these seeds (depth 20.6). Four seeds changed: it now goes deeper on `trial-5` (22 → 24), `trial-11` (25 → 27) and `trial-13` (25 → 28), and on `trial-4` a Rust Hound ends it on Depth 23 instead of a Rust Mite on 26 (9,260 → 7,790). (Before it picked up Warden Cores, it scored 5,441. Picking up a Core within 4, 6 or 10 steps gives the same results.)

**"Take the plan out (plan = None): it then treats The Foreman like any other monster. How often does The Foreman end the run now?"**
- Change: Python `plan = None` instead of `plan = warden_plan(my)`. JavaScript `const plan = null;` instead of `const plan = wardenPlan(myData);`.
- What happens: worse on some seeds, and never better. Depth 19.8 (median 20) against 20.9, score 4,492 against 5,501. Worse on 8 seeds, the same on 12. **Mixed** by this key's rule, but it can only lose. The Foreman ends 10 runs instead of 3, and only 4 runs reach the Station on 21 instead of 8.
- Why (likely): without the plan, nothing treats The Foreman as special. `danger` skips Wardens, so the robot doesn't keep away from it, and `defend` shoots it only when it would win. The plan's Repair Kit before facing it, its dash for the shaft without stopping, and its shot at a Warden standing on the shaft are gone. (It still charges at the Station first on a Warden level: that's step 2, before the plan.) On the seeds that never reach Depth 20, nothing changes.

**"Buy 4 Battery Cells on every Shop level instead of 2 once monsters are about. Deeper, or slower and easier to catch?"**
- Change: Python `trade = visit_shop(my, handy(my), ['Battery Cell'], 4 if monsters else 3, BANK_BEST)`. JavaScript `visitShop(myData, handy(myData), ['Battery Cell'], monsters ? 4 : 3, BANK_BEST)`.
- What happens: worse. Depth 20.1 (median 20) against 20.9, score 4,779 against 5,501. Worse on 7 seeds, better on 1, the same on 12: **mixed** by this key's rule, but it nearly always loses. The Foreman ends 7 runs instead of 3.
- It never actually carries 4. "Up to 3" (`3 if monsters else 3`) plays exactly the same moves on all 20 seeds. Once monsters are about, the robot carries its Scanner, Capacitor, Blaster, Armor and Kinetic Shield, and with 3 Battery Cells that's 8 items, as many as it can carry; on some seeds it also runs out of credits first. So the edit really means "3 Battery Cells instead of 2", and the third cell takes the slot a Repair Kit would have had.
- Why it's worse (likely): with no room left, it can't buy Repair Kits, and the plan's Repair Kit before facing The Foreman is gone. Each Battery Cell also weighs something, so every step costs a little more. A good discussion: `my.items` and its length show the carry limit; what would students drop to make room?

**"It sells its loot at Shops, so all it banks is a Warden Core it picks up. Set BANK_BEST = 1 (as in Lesson 3) to keep its most valuable item and bank it at the next Station. Try at least 3 dungeons: it often banks several hundred points more, and when it's short of credits it sells the kept item for a Battery Cell after all. But in some dungeons the extra weight slows it, so it ends shallower or misses the Station past The Foreman, and loses more than it gained. Worth it?"**
- Change: Python `BANK_BEST = 1` (it's `0` in the lesson). JavaScript `const BANK_BEST = 1;`. As in Lesson 3, adding a name to the handy items doesn't bank it: those are never sold and never banked.
- What happens: better on average now, but **mixed**: many gains of a few hundred to a thousand points against fewer, larger losses. Depth 20.1 (median 20) against 20.9, banked 825 against 100, score 5,694 against 5,501. Better on 13 seeds, worse on 5, the same on 2.
- The 13 that gain gain 23 to 1,718 each, mostly 550 to 1,250, about the worth of what it banked (on `trial-4` it also goes two levels deeper, 23 → 25, +1,718; on `trial-17` one level, +1,015). The 5 that lose lose 40 to 3,185: on 2 seeds it no longer reaches the Station on 21, so it loses the 2,000 Warden bonus along with the depth (`trial-6` 7,290 → 4,105, a Sentry Turret on Depth 17; `trial-8` 8,260 → 5,670, a Rust Hound on 21 before the Station). On `trial-13` it ends on 25 instead of 28 (9,840 → 8,880), on `trial-11` The Teller ends it on 25 instead of a flat battery on 27 (9,790 → 9,425), and on `trial-7` a Sentry Turret on 18 costs it two levels (4,000 → 3,960). 6 runs reach the Station on 21, against 8. In a playtest, on the dungeon "Smoking Crystal Abyss", it scores 4,630 (flat on Depth 20, before the Station) against the lesson's 8,750 (The Teller on 25): still one of the big losses.
- On these seeds it no longer runs flat at the first Shop. Before playtest 11 it ran flat on Depth 9 on `trial-8` and `trial-16` (810 each), because the kept item took the credits for its first Battery Cell. Now a Battery Cell costs less (77 credits on Depth 9, was 88), and when `visit_shop` can't afford anything it wants it sells the kept item too. That is most of why it went from 5,124 (worse than the lesson) to 5,694 (better). It can still run flat there, though: on the dice dungeon "Broken Wolf Pits" it runs flat on Depth 9 (810), where the lesson reaches Depth 23 (7,290).
- What students see on three seeds: on the worksheet's `class23`, `class67` and `class77` it gains 713 on `class23` (Depth 25 either way) and 560 on `class67`, but loses 285 on `class77`, where a Sentry Turret ends it on Depth 23 instead of a flat battery on 25: +988 in all. On the six recommended seeds it wins 4 and loses 2 (see below; the big loss is `class42`, −2,695, where it no longer reaches the Station on 21). So a student who tries three seeds will usually see it win overall, and a student who tries ten will probably also see a big loss that wipes out several wins. The 20-seed average is what settles it, and it now says keeping the best item pays a little, about 200 points a run.
- How runs end: 6 stranded (2 of them on Depth 9, as in the lesson), 5 The Foreman, 3 Sentry Turrets, 3 Rust Hounds, a Shock Plate, The Teller and a Slag Golem.
- Why (likely): the best item is usually a large share of what the Shop would have paid, so the robot has fewer credits for Battery Cells and Repair Kits, and the kept item takes one of the 8 carry slots and adds weight until the next Station. Where it can't afford anything at all, it now sells the item rather than go without; where it can afford something, it keeps the item and makes do with less. That is enough on most seeds, but on a few it meets a turret or a Rust Hound with less armor or energy, or runs flat before a Station.
- A good discussion: the score formula decides this one. Each level near Depth 20 is worth about 400 points (Depth 19 is 3,610, Depth 20 is 4,000), and reaching the Station on 21 adds 2,000 more (6,410 there), plus 500 for the Foreman's Core when it beat The Foreman. Banking about 800 pays on most seeds, but not on the 2 runs that no longer reach the Station on 21. Is a likely 800 worth risking 2,500 now and then? Can a student keep the best item only once the robot is past Depth 21, or only when it's worth more than, say, two Battery Cells? (This key used to call the change a loss on average: 5,397 → 5,124, better on 13 seeds and worse on 5, with 3 seeds losing the Warden bonus and 2 running flat on Depth 9. Cheaper Battery Cells and `visit_shop` selling the kept item when it's short of credits turned it around.)

**"Past The Foreman, many of its runs end with a flat battery on Depth 22-27. Watch one: where does the energy go? (The results show it.)"** (**not measured**)
- The recap under each robot's map says "Energy went on: walking …, scanning …, waiting …" as percentages. Walking is usually most of it.
- What happens on these seeds: of the 8 runs that reach the Station on 21, 4 end with a flat battery (on Depth 22, 23, 24 and 27) and 4 are destroyed (Rust Hounds on 23, 24 and 28, a Slag Golem on 30). On the six recommended class seeds, 5 of the 6 end with a flat battery, on Depth 23–27.
- What students should find: past the Stations on Depth 20 and 21, the next one is on 25. Depth 21–25 is the Flooded Vaults: Water takes twice as long to cross, depth pressure is about 1.6 there, and Leech Drones drain energy when they hit. The robot carries only 2 Battery Cells once monsters are about, and each Station gives one full charge at most (it holds one full battery, 8,500, for the robot, and repairs draw on it too). The Station on 21 is there so that a robot that gets past The Foreman can charge up again; from 21 to 25 it has to last four levels.
- Good follow-ups: carry more Battery Cells past Depth 20 (compare the "4 Battery Cells" item above: there's only room for 3, and weight has a cost too), or scan less.

**For teachers: Wardens and snipers, and Scavengers and Cores.** (Not in the TRY THIS; students meet these when they change the robot.)
- Shooting a Warden from beyond its reach doesn't come free. The Foreman hunts a robot that shoots it, wherever it is, for 60 ticks after the last hit. The Teller (Depth 25, range 4) keeps to its flooded vault: shot from beyond its range, it steps out of the shooter's line of fire and stays out of the shooter's sight for 150 ticks rather than walking back to its post; hit from beyond its range a second time, or with no tile next to it for cover, it leaves the vault and comes after the shooter until it can shoot back. Its Bestiary entry, its tutorial and its code say so. Lesson 5 doesn't snipe, so this doesn't change its numbers; a student's robot with a Blaster (range 8) that tries it will see The Teller hide, then come out. A playtester's sniper on Depth 25 was destroyed on all 20 trial seeds, and The Teller survived every one. Crucible (Depth 30, bite range 1) used to be the exception: a Railgun parked 3.7 tiles away killed it with no damage on 6 of 20 seeds. Now, shot from beyond its bite, it leaves the shaft and hunts the shooter for 60 ticks after the last hit, like The Foreman; the same sniper killed it on none of the 20 (armored, at 3.7 tiles, it still kills it on none), and once the hunt is over Crucible goes back to the shaft.
- The deeper Wardens cost something to walk past (since playtest 11). Crucible's flares (20 thermal each, a 3 × 3 patch two tiles north, east, south and west of the shaft in turn) and its bite (15 thermal, range 1) used to be 5 each, so an armored robot could walk straight through; now an armored robot that walks past without timing the flares is destroyed on 5 of 20 maps (it was 0). A Thermal Shield, or counting its turns (the pattern never changes), is the answer. The Archivist's EM bolts (range 6) went from 3 to 5: an armored robot walking past without an EM Shield is destroyed on 8 of 20 maps, and with one on none. Lesson 5 rarely gets this deep (one of the 20 trial runs reaches Depth 30, and a Slag Golem ends it before Crucible).
- A Warden Core is too heavy for a Scavenger. Scavengers snatch any other unequipped item from a robot (loot, Battery Cells, Repair Kits, a spare Capacitor) and pick items up off the floor, but never a Warden Core, so a robot carrying a Core to the next Station can lose it only by being destroyed.

---

## Recommended class seeds

The worksheet asks for three seeds, and the seed matters: on some seeds the lessons end early whatever they do, so a student sees "the same" where the key says "better". These six seeds were picked from `class1` … `class100` (every lesson, and each TRY THIS change below, run on each) so that every step of the ladder shows:

| Seed | L0 | L1 | L2 | L3 | L4 | L5 |
|---|---|---|---|---|---|---|
| `class13` | 5 | 10 | 14 | 16 | 20 | 23 |
| `class23` | 5 | 9 | 14 | 16 | 21 | 25 |
| `class42` | 5 | 9 | 15 | 16 | 20 | 23 |
| `class67` | 4 | 9 | 15 | 17 | 20 | 23 |
| `class71` | 6 | 9 | 15 | 18 | 21 | 27 |
| `class77` | 5 | 9 | 15 | 17 | 20 | 25 |

(Depth reached by each unmodified lesson; the same robot on the same seed always plays the same way. Seeds of letters and digits only, such as these, kept their dungeons when seeds stopped counting capitals, spaces and punctuation, but the lessons changed since this list was first made, so it was measured again: `class25` and `class28` dropped out and `class13` and `class71` replaced them. Measured again after Lesson 5 started picking up Warden Cores, and again after Battery Cells got cheaper (playtest 11): all six still qualify. Two depths moved with the cheaper Cells: Lesson 5 on `class23` now runs flat on Depth 25 instead of 27 (8,750, was 9,790), and on `class71` Lesson 3 ends on 18 instead of 20 and Lesson 5 on 27 instead of 26. Lesson 5 scores 500 more on `class23`, `class67`, `class71` and `class77`, where it banks The Foreman's Core.)

- **Every lesson gets deeper than the one before on all six.** Lesson 5 beats Lesson 4 by 3 to 6 levels, and gets past The Foreman to the Station on 21 on all six (Depth 23 is worth 7,290 with the Warden bonus, against 4,000 for Depth 20); on trial-1 … trial-20 it beats Lesson 4 on only 11 of 20.
- **The TRY THIS items that go one way show on all six** (depth, unless it says score):

| Seed | L1 delete the Wait | L2 delete `gear_up` | L3 `BANK_BEST = 1`: score | L4 take out `defend` | L5 `plan = None` |
|---|---|---|---|---|---|
| `class13` | 10 → 5 | 14 → 9 | 2,560 → 3,190 | 20 → 16 | 23 → 20, The Foreman |
| `class23` | 9 → 5 | 14 → 8 | 2,560 → 3,273 | 21 → 17 | 25 → 20, The Foreman |
| `class42` | 9 → 6 | 15 → 8 | 2,560 → 3,545 | 20 → 19 | 23 → 20, The Foreman |
| `class67` | 9 → 5 | 15 → 8 | 2,890 → 3,450 | 20 → 17 | 23 → 20, The Foreman |
| `class71` | 9 → 6 | 15 → 8 | 3,240 → 4,188 | 21 → 20 | 27 → 20, The Foreman |
| `class77` | 9 → 5 | 15 → 8 | 2,890 → 3,565 | 20 → 17 | 25 → 20, The Foreman |

- Without the plan, The Foreman ends the run on all six; Lesson 5 itself never dies to it on these seeds.
- **Lesson 5's other two TRY THIS items** (depth and score, against the lesson's; what ends the run):

| Seed | Lesson 5 | L5 `BANK_BEST = 1` | L5 4 Battery Cells |
|---|---|---|---|
| `class13` | 23, 7,290 | 23, 7,920 (better: a Sentry Turret, as the lesson) | 23, 7,290 (the same) |
| `class23` | 25, 8,750 | 25, 9,463 (better: a Rust Hound on 25, where the lesson runs flat) | 20, 4,000 (worse: The Foreman) |
| `class42` | 23, 7,290 | 19, 4,595 (worse: a Rust Hound on 19, no Warden bonus) | 23, 7,290 (the same depth: a Rust Hound on 23) |
| `class67` | 23, 7,790 | 23, 8,350 (better: flat on 23, as the lesson) | 20, 4,000 (worse: The Foreman) |
| `class71` | 27, 9,790 | 26, 10,113 (better, a level shallower: flat on 26) | 20, 4,000 (worse: The Foreman) |
| `class77` | 25, 8,750 | 23, 8,465 (worse: a Sentry Turret on 23) | 20, 4,000 (worse: The Foreman) |

  (Lesson 5's own scores include the Foreman's Warden Core, 500, on `class23`, `class67`, `class71` and `class77`.) `BANK_BEST = 1` wins on 4 and loses on 2, about as on the 20 trial seeds (13 and 5, see Lesson 5): it gains 323 to 713 where it still gets past the Foreman, loses a little where it ends shallower (`class77`, −285), and loses a lot where it doesn't reach the Station on 21 (`class42`, −2,695). 4 Battery Cells loses to The Foreman on four of the six (it has no room left for a Repair Kit), more clearly than on the 20 trial seeds.
- **What still doesn't separate much.** Taking out `defend` costs only one level on `class42` and `class71` (it still loses). `BANK_BEST = 1` in Lesson 3 raises the score on all six and costs no depth on any of them (on `class71` it even ends two levels deeper), so for the "does the weight cost depth?" question use the Lesson 3 seeds below. Lesson 4 meets The Foreman's end on four of the six (`class13`, `class42`, `class67`, `class77`); on `class23` and `class71` it gets past it and a Sentry Turret ends it on Depth 21, before the Station, so for the Lesson 4 Bestiary task use one of the other four. The items the key calls **mixed** stay mixed: don't expect these seeds to settle them.
- **Lesson 3's Battery Cell and `BANK_BEST` questions need other seeds.** Buying no Battery Cells shows clearly on `class23` (16 → 9) and `class71` (18 → 9), stranding it on Depth 9, the first Shop level; on `class13` and `class42` it costs one level (16 → 15), and on `class67` and `class77` none (17 → 17: the monsters on Depth 17 end the run either way). Buying 6 shows only on `class67` (17 → 16). And `BANK_BEST = 1` costs no depth on any of the six. These three seeds, from `class1` … `class100`, show all three questions (Lesson 3's depth and score):

| Seed | Lesson 3 | Buy no Battery Cells | Buy 6 | `BANK_BEST = 1` |
|---|---|---|---|---|
| `class14` | 18, 3,240 | 9, 810 (flat on 9) | 18, 3,240 (the same) | 16, 3,730 (two levels shallower, but the score goes up) |
| `class83` | 19, 3,610 | 9, 810 (flat on 9) | 17, 2,890 (worse: Stuck behind a Rust Mite) | 16, 3,383 (three levels shallower, and the score goes down) |
| `class99` | 19, 3,610 | 10, 1,000 (flat on 10) | 16, 2,560 (worse: destroyed by a Rust Mite) | 19, 4,390 (the same depth, and the score goes up) |

  On the 20 trial seeds, `trial-11` (19 → 16) and `trial-12` (20 → 16, score 4,000 → 3,565) show the depth cost of `BANK_BEST = 1` too. Every lesson goes deeper than the one before on all three (`class14`: 5, 9, 16, 18, 20, 26; `class83`: 6, 9, 14, 19, 20, 23; `class99`: 6, 9, 10, 19, 20, 23), but they were picked for Lesson 3, not checked against every TRY THIS like the six. `class83` replaces `class23` in the Lesson 3 trio since playtest 11: with cheaper Battery Cells, `BANK_BEST = 1` no longer costs depth on `class23` or `class99` (on `class99` it used to end on Depth 16 and lower the score, 3,610 → 3,340), so `class14`, `class23` and `class99` showed the depth cost on only one seed.
- **For a three-seed worksheet**, use `class23`, `class67` and `class77` (Lesson 4 meets The Foreman on two of them); add the others for more. For the Lesson 3 period, use `class14`, `class83` and `class99` instead: buying no Battery Cells strands it early on all three, buying 6 costs depth on two (`class83`, `class99`), and `BANK_BEST = 1` costs depth on two (`class14`, `class83`).

**Seeds to avoid for comparing lessons** (each measured with the current lessons):

| Seed | L0 | L1 | L2 | L3 | L4 | L5 | Why |
|---|---|---|---|---|---|---|---|
| `trial-3` | 5 | 8 | 10 | 9 | 9 | 9 | Lessons 3–5 all strand on Depth 9, shallower than Lesson 2 |
| `trial-9` | 5 | 8 | 9 | 9 | 9 | 9 | Lessons 2–5 all strand on Depth 9 |
| `maya1` | 4 | 8 | 9 | 9 | 9 | 9 | Lessons 2–5 all strand on Depth 9 |
| `period3` | 5 | 9 | 10 | 16 | 16 | 16 | Lessons 3–5 all end on Depth 16, destroyed by a Sentry Turret |

Those levels take unusually long to explore (or hold a turret in an awkward place), so the battery or the first monster decides the run whatever the code does. They are fine for the project and the competition, where robots differ more than the lessons do; just don't use them to show that a lesson helps. (`trial-5`, `trial-11` and `trial-12` used to be on this list; their dungeons changed with the seed change, and the lessons now go deeper there step by step, except Lessons 3 and 4 on `trial-12`, which both reach Depth 20.) Among `class1` … `class100`, `class7`, `class17`, `class19`, `class24`, `class43`, `class44`, `class54`, `class55`, `class56`, `class62`, `class82`, `class87`, `class94`, `class96` and `class100` are duds of the same kind (Lessons 3–5, or 2–5, end on the same depth, 5 to 10); so are `class48` and `class50`, where Lessons 2–5 all end on Depth 15 and on Depth 20. (All measured again after playtest 11. Cheaper Battery Cells rescued one playtester's dice dungeon, "Broken Wolf Pits", where Lessons 3–5 all used to run flat on Depth 9 at the first Shop: they now reach Depth 20, 20 and 23.)

**Lesson 5 against Lesson 4 is the pair to watch.** Lesson 5's plan only matters where Lesson 4 meets trouble at The Foreman, and on many seeds it doesn't: Lesson 4 gets past the Foreman on its own, or something else ends both on the same level. On a playtester's seeds `period1` … `period8`, Lesson 5 went deeper than Lesson 4 only on `period1` (25 against 20) and `period7` (21 against 20, but destroyed by a Leech Drone before the Station on 21, so 4,410 against 4,000). On `period5` both reach Depth 21, but Lesson 4 stands on the Station there first and scores 6,410, while a Rust Hound ends Lesson 5 before it (4,410). On the other five both ended on the same depth: a Sentry Turret on Depth 16 (`period3`), The Foreman on Depth 20 (`period2`, `period4`, `period8`: there the plan doesn't save it), or The Foreman for Lesson 4 and a flat battery for Lesson 5, both on Depth 20 (`period6`). That's why the six seeds above were chosen for this pair in particular.
