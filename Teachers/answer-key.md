# Answer key: the lessons' TRY THIS lists

How these numbers were made:
- Each lesson's .js robot ran headless, alone, on seeds `trial-1` … `trial-20`, in the normal dungeon, with the starting battery of 4,500. The .py twins are written to play the same moves (`node tools/pyparity.js` checks that); they were not run separately for this key.
- Score = banked wealth + 4 × depth². None of the six lessons banks anything (Lesson 3 and the lessons after it sell all their loot at Shops), so their scores come from depth alone.
- "Better / worse / same" counts how many of the 20 seeds scored higher, lower or the same after the change than the unmodified lesson.
- Each change was measured with the code shown under it. A student's version of the same idea may differ and give different numbers.
- Items marked **mixed** split fewer than about 13 of 20 seeds one way: twenty seeds are not enough to call those. Items marked **not measured** are things to watch or discuss; the key explains what to expect but gives no numbers for them.
- **Your class tries only a few seeds, so their numbers will differ. The direction (better or worse) should match where this key calls a result clear.**

## Baselines (unmodified lessons, 20 seeds)

Each lesson is the one before it plus one skill, and that skill gets it past one more gate.

| Lesson | Avg depth | Median | Avg score | Against the lesson before | How runs end |
|---|---|---|---|---|---|
| 0 First steps | 4.8 | 5 | 95 | | All 20 stranded on Depth 3–7, most on 4–5: it never recharges |
| 1 Recharger | 8.8 | 9 | 316 | better on all 20 | All 20 stranded on Depth 7–10, between the Stations on 5 and 10 |
| 2 Outfitter | 13.5 | 15 | 763 | better on all 20 | 15 stranded (8 on Depth 14–15, 7 on Depth 9–10); 5 reach the monsters on Depth 16–18 and are stopped |
| 3 Trader | 15.7 | 16 | 1,013 | better on 13, worse on 1, same on 6 | 15 "program stopped" at a monster (mostly Rust Mites) from Depth 16; 5 stranded |
| 4 Survivor | 18.6 | 20 | 1,438 | better on 16, worse on 1, same on 3 | 11 destroyed by The Foreman on Depth 20; 5 stranded; 4 by Sentry Turrets or Rust Hounds |
| 5 Warden-breaker | 19.9 | 22 | 1,660 | better on 12, same on 8 | 13 stranded (most on Depth 21–24); 2 The Foreman, 2 Sentry Turrets, 2 Rust Hounds, 1 Leech Drone |

On 3 of the 20 seeds (`trial-5`, `trial-11`, `trial-12`) every lesson from 2 up ends early, on Depth 9–10, because those levels take unusually long to explore. That's why some lessons are "the same" as the one before on a few seeds.

For comparison, the sample robots on 10 seeds: Delver Depth 15.2 with 789 banked, Sneak 16.4 with 1,242, Diver 13.3, Brawler 10.7.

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

**"Wait(100) waits 100 ticks. What happens with Wait(10), or Wait(500)?"**
- What happens: nothing changes on the scoreboard. Depth and score are identical on all 20 seeds for Wait(10), Wait(100) and Wait(500).
- What does change, if students watch a Station: Wait(10) takes many more turns (lots of short waits), and Wait(500) can sit on a full battery for the rest of the 500 ticks.
- Why: a Station charges 25 energy a tick, up to full, and waiting costs only 1 energy per 10 ticks. The robot keeps waiting until it's full anyway, so the length of each wait barely matters.

**"The deeper it goes, the faster its battery drains (depth pressure: my.drain). Watch the Station levels: how much does it need to charge each time?"** (**not measured**)
- Every action costs `1 + 0.03 × (depth − 1)` times as much energy: `my.drain` is 1.06 on Depth 3, 1.12 on Depth 5 and 1.27 on Depth 10.
- What to watch: each level costs a little more than the one above it. Between Depth 3 and 5 the Stations are two levels apart, so a full battery is plenty; between 5 and 10 they're five apart, at a higher drain, and it runs flat. Students can print `my.energy` and `my.drain` when it reaches each Station.

**"Its battery holds 4500, and the Stations on Depth 5 and 10 are five levels apart: where does it run flat?"**
- What happens: all 20 runs end stranded on Depth 7–10, never reaching the Station on Depth 10 (5 of them run flat on Depth 10 itself, before finding its Station).
- Why: from a full charge on Depth 5, the battery lasts three to five levels of exploring, and the gap is five. A bigger battery (Lesson 2) or extra energy on the way (Lesson 3) is the way past.

**"It walks past the Capacitor lying on Depth 5. Lesson 2 takes it."**
- Lesson 2 gets deeper on all 20 seeds: Depth 13.5 against 8.8. See Lesson 2.

---

## Lesson 2: Outfitter

**"Delete gearUp(myData) so it carries the Capacitor without equipping it: where does it run flat now?"**
- Change: `const action = fetchGear(myData);` (Python: `action = fetch_gear(my)`).
- What happens: clearly worse. Depth 8.2 against 13.5, worse on all 20 seeds. All 20 strand on Depth 7–9, carrying the Capacitor.
- Why: carried gear does nothing until it's equipped, but it still weighs something (bulk 2), so every step costs more. It's even a little shallower than Lesson 1 (8.8), which never picked the Capacitor up.

**"Watch myData.maxEnergy on the Station on Depth 5, before and after."** (**not measured**)
- What to see: `maxEnergy` goes from 4,500 to 8,500 the turn it equips the Capacitor. The battery itself doesn't grow: the robot then has to charge the extra 4,000 at the Station, so it waits there longer than Lesson 1 did.

**"Pick up loot on the way down too (pickUpHere, bestItem): every item makes each step cost more. How deep does it get now?"**
- Code:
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

Context: the first Shop is on Depth 9, then one level in each stretch of five (Depth 12–14, 17–19…). Monsters arrive on Depth 16, and Lesson 3 doesn't fight, so most of its runs end there whatever the change.

**"Buy 1 Battery Cell, or 6, instead of 3: how deep does it get, and how much does it bank?"**
- Change: the `3` in `visitShop(myData, HANDY, ['Battery Cell'], 3)`.
- 1 Battery Cell: Depth 15.8 against 15.7, score 1,032 against 1,013. Better on 5 seeds, worse on 1, the same on 14. **Mixed**, but it leans better.
- 6 Battery Cells: Depth 15.7, score 1,019. Better on 4, worse on 2, the same on 14. **Mixed.** More of its runs end destroyed by Rust Mites and Sentry Turrets instead of "stopped".
- It banks nothing either way.
- Why: the monsters on Depth 16 end most runs whatever it carries, so extra energy rarely gets it further. Each Battery Cell also weighs something, and a Shop holds only 4.

**"Collect on every level, not only Shop levels. Deeper, or flat sooner?"**
- Code (step 4, before going down):
  ```js
  const take2 = pickUpHere(myData);
  if (take2) return take2;
  const best2 = bestItem(myData, { maxSteps: 15 });
  if (best2) return goTo(myData, best2.pos, best2.item.name);
  return headDown(myData);
  ```
- What happens: shallower on average, but a much higher score. Depth 13.7 against 15.7 (the median is still 16), banked 1,565 against 0, score 2,428 against 1,013. Better on 16 seeds, worse on 4.
- 4 runs now strand very early (3 on Depth 3, 1 on Depth 5), weighed down by loot.
- Why: loot picked up on ordinary levels reaches a Station before it reaches a Shop, and `bankLoot` sends it up there, so it's banked instead of sold. Banked loot counts in the score; credits don't. A good discussion: depth went down and the score went up. Which matters more, and why does the score formula say so?

**"It sells all its loot, so it banks nothing: its score is depth alone. Keep its most valuable item (add it to the keep list) and bank it at the next Station: does the score go up, or does the weight cost depth?"**
- Code (in step 3, instead of the plain `visitShop` line):
  ```js
  const top = lootItems(myData).filter(i => !HANDY.includes(i.name)).sort((a, b) => b.stats.worth - a.stats.worth)[0];
  const trade = visitShop(myData, top ? HANDY.concat([top.name]) : HANDY, ['Battery Cell'], 3);
  ```
- What happens: the score goes up a lot, and the weight costs a little depth. Depth 15.4 against 15.7, banked 949, score 1,938 against 1,013. Better on 17 seeds, worse on 1, the same on 2.
- Why: one item kept at each Shop is light, and `bankLoot` sends it up at the next Station. Loot is worth more the deeper it's found, and a Shop pays only half its worth in credits, so banking the best item is worth more to the score than the energy its credits would have bought.

---

## Lesson 4: Survivor

Context: monsters arrive on Depth 16 (Rust Mites, Sentry Turrets), then Scavengers (17) and Rust Hounds (19). The Foreman guards the shaft on Depth 20. 16 of the 20 runs reach the Foreman, and it ends 11 of them.

**"Sentry Turrets never move (monster.stationary): fleeing one only walks back into its range later, so it keeps moving instead. Make it flee turrets too: what happens?"**
- Change: `if (bad) {` instead of `if (bad && !bad.stationary) {`.
- What happens: almost no change. Depth 18.5 against 18.6; worse on 1 seed, the same on 19.
- Why (likely): Sentry Turrets end only 2 of its runs, and with the Blaster, Armor and Kinetic Shield from the Depth 15 cache, `threat` often says it would win, so it shoots instead of fleeing. The Foreman is what stops this robot.

**"Scans are loud, and Rust Hounds (from Depth 19) hunt by sound. What if it scanned less often (lookAround's 20)?"**
- Change: `lookAround(myData, 80)`.
- What happens: about the same. Depth 18.6, score 1,440 against 1,438. Better on 2 seeds, worse on 2, the same on 16. **Mixed.**
- How runs end changes: The Foreman ends 8 runs instead of 11, but Sentry Turrets end 5 instead of 2.
- Why: fewer scans make less noise, but the robot also sees turrets later. Rust Hounds live only from Depth 19, and most runs end on Depth 20, so the noise matters on only a level or two.

**"The Foreman guards the shaft on Depth 20. Read it in the Bestiary: why does this robot so often stop there?"** (a reading task)
- It does: The Foreman ends 11 of the 20 runs.
- What students should find in its program: armor 60 and a kinetic attack of 4 at range 1; when it's hit, it calls two Rust Mites (at most once every 80 ticks, up to 4 alive); it fights a robot within 5 steps of the shaft and otherwise goes back to its post.
- Why Lesson 4 stops there (likely): the Foreman stands on the way to the shaft, so `headDown` walks right up to it. `defend` only shoots monsters it would beat, and fleeing only steps away, so the robot keeps coming back to the shaft and trading hits, and every shot brings more Rust Mites. Lesson 5 makes a plan instead: charge and repair at the Station first, then make for the shaft without stopping to fight. It's destroyed by The Foreman in only 2 of 20 runs.

---

## Lesson 5: Warden-breaker

Context: 16 of the 20 runs reach The Foreman on Depth 20 and 14 get past it. The deepest run reaches Depth 24, so none of these 20 runs meets The Teller (Depth 25) or Crucible (Depth 30). Most runs (13 of 20) end stranded after the Foreman, on Depth 21–24.

**"Never swap shields (empty SHIELD_FOR): which Warden ends the runs now?"**
- Change: `const SHIELD_FOR = {};` (it still picks a shield from the monsters it has seen).
- What happens: no change. Identical on all 20 seeds; The Foreman still ends 2 runs.
- Why (likely): the only Warden these runs meet is The Foreman, which hits with kinetic attacks. With an empty list the robot picks the shield that blocks most of what it has seen lately, and near Depth 20 that's kinetic too (The Foreman, Rust Mites), so it wears the Kinetic Shield either way. The shield for each Warden would matter at The Teller (EM bolts, double damage in Water), which these runs don't reach.

**"WIN_MARGIN = 1 trusts duel() exactly: does it win more Warden Cores, or lose more robots?"**
- What happens: no change in depth or score on any of the 20 seeds. One run ends stranded instead of shot by a Sentry Turret, on the same depth.
- Why (likely): against The Foreman (armor 60, and its Rust Mites) no fight was close enough for a margin of 1 and of 1.5 to decide differently. How many Warden Cores it wins was **not measured**.

**"Never fight a Warden (take out step 2 in wardenPlan): does slipping past work as well? How many Warden Cores does it give up?"**
- Change: replace `if (easy.length == seen.length && !stationFirst) {` with `if (false) {`.
- What happens: no change. Identical on all 20 seeds.
- Why (likely): on these seeds Lesson 5 never judged that it would beat The Foreman with its margin, so it always slipped past and never fought it for a Core. Taking step 2 out gives up nothing here. It could matter for a robot with better weapons, or against a weaker Warden.

**"Buy more Repair Kits, or none: deeper, or slower and heavier?"**
- More (up to 3 instead of 2: `visitShop(myData, handy(myData), ['Repair Kit'], 3)`): no change, identical on all 20 seeds.
- None (take out the Repair Kit `visitShop` line): a little worse. Depth 19.4 against 19.9, score 1,596 against 1,660. Better on 2 seeds, worse on 5, the same on 13. **Mixed**, but it leans worse. The Foreman ends 4 runs instead of 2. On one seed it gets further than ever (Depth 25) and is destroyed by The Teller.
- Why (likely): between Depth 16 and 20 there's only one Shop, and after Battery Cells the robot rarely has credits for a third kit, so "more" changes nothing. Without kits it reaches The Foreman with less armor, and more runs end there.
