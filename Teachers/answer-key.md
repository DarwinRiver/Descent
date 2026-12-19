# Answer key: the lessons' TRY THIS lists

How these numbers were made:
- Each lesson's .js robot ran headless, alone, on seeds `trial-1` … `trial-20`, in the normal dungeon, with the starting battery of 4,500. The .py twins are written to play the same moves (`node tools/pyparity.js` checks that); they were not run separately for this key.
- The numbers are for the current game: a Station holds 10,000 energy for each robot on each level, and `use_when_needed` uses a Battery Cell once 80% of it fits. Neither changes the six unmodified lessons, which score exactly as before.
- Score = banked wealth + 4 × depth². None of the six lessons banks anything (Lesson 3 and the lessons after it sell all their loot at Shops), so their scores come from depth alone.
- "Better / worse / same" counts how many of the 20 seeds scored higher, lower or the same after the change than the unmodified lesson.
- Each change was measured with the code shown under it (Python first, then JavaScript; both play the same moves). A student's version of the same idea may differ and give different numbers.
- Items marked **mixed** split fewer than about 13 of 20 seeds one way: twenty seeds are not enough to call those. Items marked **not measured** are things to watch or discuss; the key explains what to expect but gives no numbers for them.
- **Your class tries only a few seeds, so their numbers will differ. The direction (better or worse) should match where this key calls a result clear.**

## Baselines (unmodified lessons, 20 seeds)

Each lesson is the one before it plus one skill, and that skill gets it past one more gate.

| Lesson | Avg depth | Median | Avg score | Against the lesson before | How runs end |
|---|---|---|---|---|---|
| 0 First steps | 4.8 | 5 | 95 | | All 20 stranded on Depth 3–7, most on 4–5: it never recharges |
| 1 Recharger | 8.8 | 9 | 316 | better on all 20 | All 20 stranded on Depth 7–10, between the Stations on 5 and 10 |
| 2 Outfitter | 13.5 | 15 | 763 | better on all 20 | 15 stranded (8 on Depth 14–15, 7 on Depth 9–10); 5 reach the monsters on Depth 16–18 and end Stuck behind one |
| 3 Trader | 15.7 | 16 | 1,013 | better on 13, worse on 1, same on 6 | 15 Stuck: a monster blocked its way for 100 turns in a row (12 a Rust Mite, 3 a Sentry Turret), 14 of them on Depth 16–18; 5 stranded |
| 4 Survivor | 18.6 | 20 | 1,438 | better on 16, worse on 1, same on 3 | 11 destroyed by The Foreman on Depth 20; 5 stranded; 4 by Sentry Turrets or Rust Hounds |
| 5 Warden-breaker | 19.9 | 22 | 1,660 | better on 12, same on 8 | 13 stranded (most on Depth 21–24); 2 The Foreman, 2 Sentry Turrets, 2 Rust Hounds, 1 Leech Drone |

On 3 of the 20 seeds (`trial-5`, `trial-11`, `trial-12`) every lesson from 2 up ends early, on Depth 9–10, because those levels take unusually long to explore. That's why some lessons are "the same" as the one before on a few seeds.

For comparison, the sample robots on the same 20 seeds: Sneak Depth 15.7 with 1,032 banked (score 2,069), Delver 14.8 with 583 (score 1,533). Diver (13.3) and Brawler (10.7) were measured earlier, on 10 seeds, before the Station limit.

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
- Change: delete step 1. Python: the two lines `if on_station(my) and my.energy < my.maxEnergy:` and `return Wait(100)`. JavaScript: `if (onStation(myData) && myData.energy < myData.maxEnergy) return new Wait(100);`
- What happens: clearly worse. Depth 4.9 (median 5) against 8.8, worse on all 20 seeds. That's the same as Lesson 0 (4.8).
- Why: it still walks to each Station (step 2), but never charges there, so it runs flat where Lesson 0 does, around Depth 4–5. Charging is the whole difference between Lesson 0 and Lesson 1.

**"Charge only to half: my.energy < my.maxEnergy / 2. On which seeds does that cost it a level, and why only on some?"**
- Change: Python `if on_station(my) and my.energy < my.maxEnergy / 2:`. JavaScript `if (onStation(myData) && myData.energy < myData.maxEnergy / 2) return new Wait(100);`
- What happens: a little worse, and never better. Depth 8.1 (median 8) against 8.8. Worse on 9 seeds, the same on 11. **Mixed** by this key's rule, but the direction is always the same: it can only lose.
- Why only some seeds (likely): each `Wait(100)` charges up to 2,500 (25 a tick), more than half the 4,500 battery. So the robot doesn't stop at exactly half: it stops anywhere between half and full, depending on how much it had when it arrived. When one wait happens to fill it nearly to full, nothing changes. When it leaves with little more than half, it runs flat a level sooner between Depth 5 and 10. Students can print `my.energy` as it leaves each Station.

**"Its battery holds 4500, and the Stations on Depth 5 and 10 are five levels apart: where does it run flat? (my.maxEnergy)"**
- What happens: all 20 runs end stranded on Depth 7–10, never reaching the Station on Depth 10 (5 of them run flat on Depth 10 itself, before finding its Station).
- Why: from a full charge on Depth 5, the battery lasts three to five levels of exploring, and the gap is five. Every level also drains a little more than the one above it (`my.drain`: 1.12 on Depth 5, 1.27 on Depth 10). A bigger battery (Lesson 2) or extra energy on the way (Lesson 3) is the way past.

**"It walks past the Capacitor lying on Depth 5. Lesson 2 takes it."**
- Lesson 2 gets deeper on all 20 seeds: Depth 13.5 against 8.8. See Lesson 2.

**For teachers: the Station limit.** The lesson notes say a Station holds 10,000 energy for the robot on each level (`my.stationCharge`). That's more than a full charge of the 4,500 battery, so the limit never affects Lesson 1. It stops robots that come back to a Station again and again. If a student's robot keeps waiting on an empty Station, the Wait fails with "this Station has no charge left for this robot on this level", and after 100 failed turns in a row the program is stopped.

**Not in the TRY THIS (for teachers): skip the Station on Depth 3.** Measured: Depth 7.3 against 8.8. Worse on 7 seeds, the same on 13. Why (likely): it charges to full on Depth 5 anyway, so skipping Depth 3 only costs depth on the seeds where it runs flat before reaching the Station on 5.

---

## Lesson 2: Outfitter

**"Delete gearUp(myData) so it carries the Capacitor without equipping it: where does it run flat now?"**
- Change: Python `action = fetch_gear(my)`. JavaScript `const action = fetchGear(myData);`
- What happens: clearly worse. Depth 8.2 against 13.5, worse on all 20 seeds. All 20 strand on Depth 7–9, carrying the Capacitor.
- Why: carried gear does nothing until it's equipped, but it still weighs something (bulk 2), so every step costs more. It's even a little shallower than Lesson 1 (8.8), which never picked the Capacitor up.

**"Watch myData.maxEnergy on the Station on Depth 5, before and after."** (**not measured**)
- What to see: `maxEnergy` goes from 4,500 to 8,500 the turn it equips the Capacitor. The battery itself doesn't grow: the robot then has to charge the extra 4,000 at the Station, so it waits there longer than Lesson 1 did.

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
- What happens: clearly worse. Depth 5.9 against 13.5, worse on all 20 seeds. All 20 strand, on Depth 3–9, carrying loot.
- Why: every item adds bulk, and each step costs bulk × drain, so walking costs more and more; the detours to fetch loot cost energy too. And the loot is never banked (the lesson has no `Send`), so it scores nothing. Lesson 3 turns loot into energy instead.

---

## Lesson 3: Trader

Context: the first Shop is on Depth 9, then one level in each stretch of five (Depth 12–14, 17–19…). Monsters arrive on Depth 16, and Lesson 3 doesn't fight, so most of its runs end there whatever the change: "Stuck", with a Rust Mite or a Sentry Turret in its way for 100 turns in a row.

**"Buy 1 Battery Cell, or 6, instead of 3: how deep does it get, and how much does it bank?"**
- Change: the `3` in Python `visit_shop(my, HANDY, ['Battery Cell'], 3)` (JavaScript `visitShop(myData, HANDY, ['Battery Cell'], 3)`).
- 1 Battery Cell: Depth 15.8 against 15.7, score 1,032 against 1,013. Better on 5 seeds, worse on 1, the same on 14. **Mixed**, but it leans better.
- 6 Battery Cells: Depth 15.7, score 1,019. Better on 4, worse on 2, the same on 14. **Mixed.** More of its runs end destroyed by Rust Mites and Sentry Turrets instead of Stuck.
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
- What happens: shallower on average, but a much higher score. Depth 13.0 against 15.7 (the median is still 16), banked 1,348 against 0, score 2,115 against 1,013. Better on 14 seeds, worse on 6. (Measured again after the Station limit and the Battery Cell fix; it was 13.7 and 2,428 before.)
- 6 runs now strand early (1 on Depth 3, 2 on Depth 5, 3 on Depth 8), weighed down by loot.
- Why: loot picked up on ordinary levels reaches a Station before it reaches a Shop, and `bank_loot` sends it up there, so it's banked instead of sold. Banked loot counts in the score; credits don't. A good discussion: depth went down and the score went up. Which matters more, and why does the score formula say so?

**"It sells all its loot, so it banks nothing: its score is depth alone. Keep its most valuable item (add it to the keep list) and bank it at the next Station: does the score go up, or does the weight cost depth?"**
- Code (in step 3, instead of the plain `visit_shop` line), Python:
  ```python
  loot = [i for i in loot_items(my) if i.name not in HANDY]
  loot.sort(key=lambda i: -i.stats.worth)
  keep = HANDY + [loot[0].name] if loot else HANDY
  trade = visit_shop(my, keep, ['Battery Cell'], 3)
  ```
  JavaScript:
  ```js
  const top = lootItems(myData).filter(i => !HANDY.includes(i.name)).sort((a, b) => b.stats.worth - a.stats.worth)[0];
  const trade = visitShop(myData, top ? HANDY.concat([top.name]) : HANDY, ['Battery Cell'], 3);
  ```
- What happens: the score goes up a lot, and the weight costs a little depth. Depth 15.4 against 15.7, banked 949, score 1,938 against 1,013. Better on 17 seeds, worse on 1, the same on 2.
- Why: one item kept at each Shop is light, and `bank_loot` sends it up at the next Station. Loot is worth more the deeper it's found, and a Shop pays only half its worth in credits, so banking the best item is worth more to the score than the energy its credits would have bought.

---

## Lesson 4: Survivor

Context: monsters arrive on Depth 16 (Rust Mites, Sentry Turrets), then Scavengers (17) and Rust Hounds (19). The Foreman guards the shaft on Depth 20. 16 of the 20 runs reach the Foreman, and it ends 11 of them.

**"Take defend(my) out of step 1, so it only shoots at monsters too fast to outrun. How much sooner does it stop, and what ends the runs now?"**
- Change: Python `action = (gear_up(my) or fetch_gear(my) or use_when_needed(my) or bank_loot(my))`. JavaScript: delete `|| defend(myData)` from the first line of `run`.
- What happens: clearly worse. Depth 16.1 (median 16) against 18.6, score 1,085 against 1,438. Worse on 14 seeds, the same on 6. Most runs (14) now end stranded.
- Why: without shooting, monsters block its way and chase it, and it walks around them or away from them until the battery is gone. (It still fires at a monster that is faster than it in step 2, so "never" isn't quite true.)

**"Is running away worth it? Delete step 2 (fleeing) and race the two versions on a few seeds. Which monsters end the runs in each?"**
- Change: delete step 2. Python: from `bad = danger(my)` to `return away`. JavaScript: the same block, from `const bad = danger(myData);`.
- What happens: a little better on average, but **mixed**. Depth 19.2 (median 20) against 18.6, score 1,549 against 1,438. Better on 6 seeds, worse on 1, the same on 13.
- What ends the runs: The Foreman ends 6 runs instead of 11, but Rust Hounds end 5 instead of 2.
- Why (likely): fleeing only steps away, so the robot keeps coming back to the Foreman by the shaft and trading hits; without step 2 it pushes on to the shaft. But a Rust Hound is faster than the robot, and step 2 was also where it turned to shoot a faster monster. A good discussion: fleeing doesn't pay on average here, and what ends the runs changes.

**"The Foreman guards the shaft on Depth 20. Read it in the Bestiary: why does this robot so often stop there?"** (a reading task)
- It does: The Foreman ends 11 of the 20 runs.
- What students should find in its program: armor 60 and a kinetic attack of 4 at range 1; when it's hit, it calls two Rust Mites (at most once every 80 ticks, up to 4 alive); it fights a robot within 5 steps of the shaft and otherwise goes back to its post.
- Why Lesson 4 stops there (likely): the Foreman stands on the way to the shaft, so `headDown` walks right up to it. `defend` only shoots monsters it would beat, and fleeing only steps away, so the robot keeps coming back to the shaft and trading hits, and every shot brings more Rust Mites. Lesson 5 makes a plan instead: charge and repair at the Station first, then make for the shaft without stopping to fight. It's destroyed by The Foreman in only 2 of 20 runs.

**Not in the TRY THIS (for teachers): no `look_around`.** Deleting step 3 (listening and looking around): Depth 18.4 against 18.6. Better on 2 seeds, worse on 4, the same on 14. **Mixed.**

---

## Lesson 5: Warden-breaker

Context: 16 of the 20 runs reach The Foreman on Depth 20 and 14 get past it. The deepest run reaches Depth 24, so none of these 20 runs meets The Teller (Depth 25) or Crucible (Depth 30). Most runs (13 of 20) end stranded after the Foreman, on Depth 21–24.

**"Take the plan out (plan = None): it then treats The Foreman like any other monster. How often does The Foreman end the run now?"**
- Change: Python `plan = None` instead of `plan = warden_plan(my)`. JavaScript `const plan = null;` instead of `const plan = wardenPlan(myData);`.
- What happens: worse on some seeds, and never better. Depth 19.2 (median 20) against 19.9, score 1,548 against 1,660. Worse on 6 seeds, the same on 14. **Mixed** by this key's rule, but it can only lose. The Foreman ends 7 runs instead of 2.
- Why (likely): without the plan, nothing treats The Foreman as special. `danger` skips Wardens, so the robot doesn't keep away from it, and `defend` shoots it only when it would win. The plan's Repair Kit before facing it, its dash for the shaft without stopping, and its shot at a Warden standing on the shaft are gone. (It still charges at the Station first on a Warden level: that's step 2, before the plan.) On the seeds that never reach Depth 20, nothing changes.

**"Buy 4 Battery Cells on every Shop level instead of 2 once monsters are about. Deeper, or slower and easier to catch?"**
- Change: Python `trade = visit_shop(my, handy(my), ['Battery Cell'], 4 if monsters else 3)`. JavaScript `visitShop(myData, handy(myData), ['Battery Cell'], monsters ? 4 : 3)`.
- What happens: worse, but **mixed**. Depth 18.6 (median 20) against 19.9, score 1,475 against 1,660. Better on 1 seed, worse on 8, the same on 11. Sentry Turrets end 5 runs instead of 2.
- Why (likely): each Battery Cell weighs something, so a robot carrying 4 is heavier: every step costs more and takes longer, so it spends more time in a turret's range. It also has fewer credits left for Repair Kits. A Shop has only 4 Battery Cells.

**"It sells all its loot, so it banks nothing. Keep its most valuable item and send it up at the next Station (Lesson 3's TRY THIS): what does that do to the score?"** (**not measured** for Lesson 5)
- One way, Python (in step 4, instead of the two `visit_shop` lines):
  ```python
  loot = [i for i in loot_items(my) if i.name not in handy(my)]
  loot.sort(key=lambda i: -i.stats.worth)
  keep = handy(my) + [loot[0].name] if loot else handy(my)
  trade = visit_shop(my, keep, ['Battery Cell'], 2 if monsters else 3)
  if not trade and monsters:
      trade = visit_shop(my, keep, ['Repair Kit'], 2)
  ```
  JavaScript:
  ```js
  const top = lootItems(myData).filter(i => !handy(myData).includes(i.name)).sort((a, b) => b.stats.worth - a.stats.worth)[0];
  const keep = top ? handy(myData).concat([top.name]) : handy(myData);
  const trade = visitShop(myData, keep, ['Battery Cell'], monsters ? 2 : 3)
      || (monsters ? visitShop(myData, keep, ['Repair Kit'], 2) : null);
  ```
- What to expect: in Lesson 3 the same idea raised the score from 1,013 to 1,938 (better on 17 of 20 seeds) for a small cost in depth. `bank_loot` already sends anything not in `handy` up at each Station. Lesson 5's runs go deeper, where loot is worth more, so the score should go up here too, but that hasn't been measured.

**"Its runs mostly end with a flat battery on Depth 21-24. Watch one: where does the energy go? (The results show it.)"** (**not measured**)
- The recap under each robot's map says "Energy went on: walking …, scanning …, waiting …" as percentages. Walking is usually most of it.
- What students should find: past the Station on Depth 20, the next one is on 25. Depth 21–25 is the Flooded Vaults: Water takes twice as long to cross, depth pressure is about 1.6 there, and Leech Drones drain energy when they hit. The robot carries only 2 Battery Cells once monsters are about, and the Station on 20 gives one full charge at most (it holds 10,000 for the robot, and the battery is 8,500).
- Good follow-ups: buy more Battery Cells on the Shop level before Depth 20 (compare the "4 Battery Cells" item above: weight has a cost too), or scan less.
