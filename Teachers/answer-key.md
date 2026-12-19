# Answer key: the lessons' TRY THIS lists

How these numbers were made:
- Each lesson's .js robot ran headless, alone, on seeds `trial-1` … `trial-20`, in the normal dungeon (monsters arrive on Depth 7). The .py twins play the same moves.
- Score = banked wealth + 4 × depth².
- "Better / worse / same" counts how many of the 20 seeds scored higher, lower or the same after the change than the unmodified lesson.
- Items marked **mixed** split fewer than about 13 of 20 seeds one way: twenty seeds are not enough to call those. Items marked **older numbers** were measured on an earlier version of the game (before monsters moved to Depth 7) and not measured again; their explanations still hold, but the numbers won't match.
- **Your class tries only a few seeds, and two robots launched together share one dungeon, so their numbers will differ. The direction (better or worse) should match where this key calls a result clear.**

## Baselines (unmodified lessons, 20 seeds)

| Lesson | Avg depth | Avg banked | Avg score | How runs end |
|---|---|---|---|---|
| 0 First steps | 7.1 | 0 | 202 | All 20 on Depth 7–8: destroyed by Sentry Turrets or Rust Mites |
| 1 Recharger | 7.1 | 0 | 202 | The same as Lesson 0, seed for seed |
| 2 Collector | 6.2 | 0 | 162 | 10 stranded (7 of them on Depth 3–5), the rest at the first monsters on Depth 7–8 |
| 3 Banker | 7.3 | 284 | 496 | All 20 "program stopped" at a monster (bumped into it 100 times) |
| 4 Budgeter | 7.3 | 313 | 525 | All 20 "program stopped" at a monster |
| 5 Survivor | 12.6 | 687 | 1,340 | 7 Sentry Turret, 5 stranded, 2 Rust Hound, 2 Leech Drone, 4 others |
| 6 Quartermaster | 12.5 | 286 | 951 | 11 Sentry Turret, 5 stranded, 4 others |
| 7 Trader | 12.1 | 289 | 910 | 9 stranded, 9 Sentry Turret, 2 others |
| 8 Warden-breaker | 12.8 | 445 | 1,122 | 10 Sentry Turret, 6 stranded, 2 The Teller, 2 others |

The first five lessons don't fight, so the monsters on Depth 7 end nearly all their runs. That's expected: each still shows its own idea on the way down (Lesson 1 charges at the Depth 5 Station, Lesson 2 strands from carrying, Lessons 3 and 4 bank), and Lesson 4's last TRY THIS leads into Lesson 5. Lessons 3 and 4 carry the Blaster from the Depth 6 cache but never fire it, so they walk into the first monster until the game stops the program.

---

## Lesson 0: First steps

**"Lesson 1 teaches it to recharge at the Stations."**
- What happens: no difference. Lesson 1 scores exactly the same as Lesson 0 on all 20 seeds (Depth 7.1, score 202).
- Why: one battery (20,000) lasts about 10 levels, but monsters arrive on Depth 7 and neither robot fights, so both are destroyed before the battery matters. Watch Lesson 1 on Depth 5: it stops and charges at the Station, which Lesson 0 walks past. Charging only pays off once the robot can survive the monsters (Lesson 5).

**"What does it do on a level where the shaft is close to the Landing?"**
- The shaft is never right next to the Landing: the game puts it at least 20 steps away, and at least 65% of the farthest walk on the level.
- The robot can't tell that the shaft is close. It explores towards whichever edge of its map is nearest, so it's partly luck: sometimes it finds a close shaft in a couple of dozen moves, and sometimes it explores the wrong way first and sees most of the level. On an earlier version (**older numbers**), levels with a close shaft (≤ 24 steps) cost about 1,400 energy on average, and levels with a far shaft (≥ 35 steps) about 2,300.
- Once it has seen the shaft, it walks straight there and goes down. It never explores past the shaft.
- Why: `explore` only knows what it has seen (scans reach 6 tiles). `my.shaft` stays `None` until the shaft is in view, however near it really is.

---

## Lesson 1: Recharger

**"Wait(100) waits 100 ticks. What happens with Wait(10), or Wait(500)?"**
- What happens: nothing changes on the scoreboard. Depth, wealth and score are identical on all 20 seeds for Wait(10), Wait(100) and Wait(500).
- What does change, if students watch the Depth 5 Station: Wait(10) takes many more turns (lots of short waits), and Wait(500) can sit on a full battery for up to 499 ticks, because the charge stops at 20,000.
- Why: a Station charges 25 energy a tick, up to full. Waiting costs only 1 energy per 10 ticks. The robot keeps waiting until it's full anyway, so the length of each wait barely matters.

**"Watch the Station levels: how much does it need to charge each time?"** (depth pressure)
- It only reaches one Station now (Depth 5), before the monsters on Depth 7 end it, so students see one charge: it arrives with most of its battery used and waits until full.
- The idea still holds: every action costs `1 + 0.05 × (depth − 1)` times as much energy (`my.drain`: 1.2 on Depth 5, 1.45 on Depth 10, 2 on Depth 21), so each stretch of five levels takes more of the battery than the last. Students can see it with a robot that survives deeper, such as Lesson 5: it needs more charge at each Station.

**"It doesn't pick anything up yet. Lesson 2 does."**
- See Lesson 2. Picking things up makes it shallower: Depth 7.1 → 6.2.

---

## Lesson 2: Collector

**"Race it and watch Depth 7, where monsters arrive. Then delete gear_up(my)…; put it back, and add defend(my) or in front of it."**
- Deleting `gear_up` (it still fetches the cache, but never equips it): almost no change. Score 159 vs 162, worse on 1 seed, the same on 19. The runs that reach Depth 7 now all end "destroyed" (12 of 20, by Sentry Turrets and Rust Mites) instead of some being stopped for bumping into a monster.
- Why so little: half of Lesson 2's runs strand on Depth 3–5 before the monsters, and the rest are destroyed on Depth 7 either way, because a robot that doesn't shoot back loses with or without Armor.
- Adding `defend(my) or` in front of `gear_up`: Depth 6.8, score 209 vs 162. Better on 5 seeds, worse on none, the same on 15 (those strand before Depth 7). The runs that shoot back get to Depth 7–13, and most of them now end stranded instead of destroyed: carrying is the next problem.

**"Change maxSteps. With 0 it only takes what it finds underfoot: does it get deeper?"**
- maxSteps 0: Depth 6.7 vs 6.2, score 181 vs 162. Better on 5 seeds, worse on 2, the same on 13. **Mixed**, but it leans better.
- maxSteps 30 gives the same result as 12, as the lesson's note says.
- Why: the robot only knows the items it has scanned (6 tiles around), so the best item it knows of is rarely more than 12 steps away. The real limit is weight and scanning: every carried item adds bulk, and it scans at almost every step. Fewer detours means a little less weight and walking.

**"Compare its depth with Lesson 1's on the same seed (add both robots)."**
- What happens: Lesson 1 averages Depth 7.1, Lesson 2 6.2. Half of Lesson 2's runs strand on Depth 3–5, carrying loot it can never bank (it has no `bank`), while Lesson 1 always gets to the monsters on Depth 7.
- Why: every carried item adds bulk, and each step costs bulk × drain, so walking costs more and more. Scanning every step costs 5 extra energy each time too. Lesson 3 fixes it by collecting only where it can bank.

---

## Lesson 3: Banker

**"Collect on every level, not only Station levels. Does it bank more, or run flat sooner?"**
- What happens: worse. Depth 6.1 vs 7.3, banked 209 vs 284, score 365 vs 496. Worse on 14 seeds, better on 6.
- 8 of 20 runs now strand on Depth 3–7, as Lesson 2 does.
- Why: loot from an ordinary level has to be carried down to the next Station, and its weight makes every step cost more. Some runs bank a little more at Depth 5, but many never reach it.

**"Watch a Station level deep down, where it arrives with little energy: it collects anyway, and runs flat. Lesson 4 fixes that."**
- Lesson 3 doesn't get deep enough to show this any more: the monsters on Depth 7 stop every run, so it only collects on the Depth 5 Station level, where it arrives with plenty of energy.
- What students can see instead: compare Lesson 3 and Lesson 4 side by side. Lesson 4 banks a little more (313 vs 284), because it takes only loot it can afford to fetch and stops collecting when it's time to move on.
- The idea shows clearly once a robot survives deeper: with `defend(my) or` added (see Lesson 4), runs reach Station levels 10 and 15, where the energy check matters.

---

## Lesson 4: Budgeter

**"MARGIN = 1.5 or 2.5: braver, or more careful?"**
- What happens: nothing. MARGIN 1.5 and 2.5 give exactly the same result as 2.0 on all 20 seeds.
- Why: the only Station level it reaches is Depth 5, where it arrives with plenty of energy, so the margin is never the limit. A good discussion: a setting only matters when the situation it guards against comes up. With `defend(my) or` added, the robot reaches Depth 10 and 15, where the margin can start to matter.

**"COLLECT_BEFORE = 1 also collects on the level above each Station."**
- What happens: about the same on average. Depth 7.0 vs 7.3, banked 339 vs 313, score 535 vs 525. Better on 9 seeds, worse on 11. **Mixed.**
- Why: collecting on Depth 4 gives more loot to bank on Depth 5, but costs energy and weight on the way. Some runs now strand before Depth 7. Here the gain and the cost roughly cancel out.

**"Monsters end most of its expeditions a few levels after Depth 7. Add defend(my) or in front of gear_up (Lesson 5) so it shoots back: how much deeper now?"**
- What happens: a big improvement, the biggest in the lessons. Depth 12.9 vs 7.3, banked 793 vs 313, score 1,478 vs 525. Better on all 20 seeds.
- No run is stopped for bumping into monsters any more. Runs now end on Depth 10–16, mostly destroyed by Sentry Turrets, Leech Drones and Rust Hounds, a few stranded.
- Why: Lesson 4 already carries and equips the Blaster, Armor and Kinetic Shield from the Depth 6 cache, but never fires. `defend` shoots any monster it would beat. That's where Lesson 5 starts.

---

## Lesson 5: Survivor

**"Sentry Turrets never move: out of range, they can't touch you. Watch one: why does the robot keep walking back into its range?"**
- Turrets are the number-one killer of Lesson 5 (7 of 20 runs).
- The pattern to watch for: it gets hit at the edge of the turret's range, steps back (`danger()` and `flee`), then its route to the next map edge or item brings it back to the same tile.
- Why: fleeing is one step; the next turn's plan doesn't remember why it stepped away. The helpers steer exploring away from known turret fire, but a route to the shaft or the Station can still cross it.
- A good class discussion: "It knows the turret can't move. What would you add so it doesn't come back?"

**"Scans are loud, and Rust Hounds (from Depth 13) hunt by sound. What if it scanned less often?"**
- `lookAround(myData, 80)` instead of 20: the same depth (12.6), banked 737 vs 687, score 1,382 vs 1,340. Better on 7, worse on 6, the same on 7. **Mixed.**
- Why: fewer scans save energy, but the robot also sees monsters later. Hounds only live on Depth 13 and below, which about half of Lesson 5's runs reach, so the noise question matters on some seeds and not others.

**"It only picks up loot on Station levels, so it rarely has a Railgun. Make it fetch any Railgun it has seen."**
- Code that goes and fetches any Railgun it has seen (add before `const charge = recharge(myData);`):
  ```js
  // Fetch a Railgun it has seen, if it hasn't got one (gearUp equips it).
  if (!itemNamed(myData, 'Railgun')) {
      const rail = findItems(myData, { affordable: true }).find(f => f.item.name == 'Railgun');
      if (rail) return samePlace(rail.pos, here(myData)) ? new Take('Railgun') : goTo(myData, rail.pos, 'Railgun');
  }
  ```
- What happens: worse. Depth 11.6 vs 12.6, banked 525 vs 687, score 1,076 vs 1,340. Worse on 14 seeds, better on 4.
- How runs end changes: stranded 11 times instead of 5, while Sentry Turrets end about as many runs (6 vs 7).
- Why: a Railgun hits harder (6 kinetic at range 12, against the Blaster's 4 thermal at range 8), but fetching it means detours on levels without a Station, and it costs 4 energy a shot. The robot now survives its fights but runs flat between Stations. A good discussion: an earlier version of the game, where monsters came sooner, measured this change as the biggest single gain in the lessons. Why might the same change help in one dungeon and hurt in another? Students who want the Railgun could fetch it only when `can_afford` says yes with a bigger margin, or only on Station levels.

---

## Lesson 6: Quartermaster

Lesson 6 averages Depth 12.5, so Decoys, Rust Hounds (from Depth 13), Sensors (from 15) and Keycards (from 19) come up in about half its runs, or fewer.

**"Sentry Turrets hit with heat. Wear a Thermal Shield before the Kinetic Shield: what kills it now?"**
- Change: `gearUp(myData, ['Scanner', 'Armor', 'Blaster', 'Railgun', 'Thermal Shield', 'Kinetic Shield'])`.
- What happens: almost no change. Score 915 vs 951; better on 1 seed, worse on 2, the same on 17. Sentry Turrets still end 10 runs (11 before).
- Why: the robot rarely finds a Thermal Shield, so on most seeds there's nothing to wear. When it does, a Thermal Shield blocks most of a turret's heat, but it takes the Kinetic Shield's slot, and Rust Mites, Hounds and the Foreman hit with kinetic attacks. The best shield depends on what the robot is facing, which is what Lesson 8 does.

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
- **Older numbers:** score 1,382 → 1,506, better on 5 seeds, worse on 4. **Mixed.** Turret deaths fell, and more runs ended by running flat instead.
- Why: 140 armor survives more than twice as many turret hits as 60. But the extra 2 bulk (Armor is 2, Plating 4) makes every step cost about 15% more, so more runs end by running flat. Expect the same trade-off now: fewer turret deaths, more strandings.

**"Repair Kits are worth 12 each banked. When is one worth more used?"**
- Never using them and banking them instead (remove 'Repair Kit' from HANDY and use `useWhenNeeded(myData, { repairAt: -1 })`): Depth 11.8 vs 12.5, banked 362 vs 286, score 936 vs 951. Better on 10 seeds, worse on 6. **Mixed**: it banks more but dies sooner, and the two about cancel out.
- Using them earlier (`repairAt: 0.75`): Depth 12.7, score 1,020. Better on 3, worse on none, the same on 17.
- Using them later (`repairAt: 0.25`): Depth 13.1, score 1,078. Better on 6, worse on 3, the same on 11. **Mixed**, but it leans better: no repair is wasted.
- Why: a kit banked on Depth 10 is worth 12 × (1 + 0.5 × 10) = 72 points. One more level of depth there is worth 4 × (11² − 10²) = 84 points. So a kit is worth more used whenever it keeps the robot alive for another level; banking only wins for kits that would never be needed.

**"Deeper down (from Depth 13) there are Decoys and Sensors: when would it be worth using one?"**
- An open question for discussion: Lesson 6 meets Rust Hounds in about half its runs and finds few Decoys or Sensors.
- Good answers: a Decoy when a Rust Hound (faster than the robot) is coming and there's somewhere else to go; a Sensor on levels with traps (from Depth 15) and no monsters about. The Sneak sample uses Decoys this way.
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

## Lesson 7: Trader

Context: the first Shop is on Depth 9, then one level in each stretch of five (Depth 12–14, 17–19…). Lesson 7 averages Depth 12.1, so most runs meet the first Shop and some meet a second.

**"Buy a Railgun when the Shop has one and there's credit to spare: does it get past the Sentry Turrets more often?"**
- Code: try a second shopping list after the kits:
  ```js
  const trade = visitShop(myData, HANDY, ['Repair Kit', 'Battery Cell'], 2)
             || visitShop(myData, HANDY, ['Railgun', 'EMP Charge'], 1);
  ```
- What happens: no change at all on these 20 seeds.
- Why: credits are scarce. After Repair Kits and Battery Cells, the robot never had enough left for a Railgun or an EMP Charge. (And Lesson 5 showed that a Railgun isn't always a gain: it costs energy to carry and to fire.)

**"Collect on the levels just before a Shop too, and sell it all there."**
- The robot isn't told where the next Shop is, so this code guesses from the rule "Depth 9, then one of 12–14, 17–19…":
  ```js
  let shopSeenAt = 0;   // the depth of the last Shop it found
  // Could the next level have a Shop?
  function shopMayBeNext(myData) {
      const next = myData.depth + 1;
      if (next == 9) return true;
      const sameStretch = Math.floor(shopSeenAt / 5) == Math.floor(next / 5);
      return next >= 12 && [2, 3, 4].includes(next % 5) && !sameStretch;
  }
  // first line of run():  if (myData.shop) shopSeenAt = myData.depth;
  // and:  const tradeLevel = myData.nextStation == myData.depth || myData.shop || shopMayBeNext(myData);
  ```
- **Older numbers** (when the first Shop was on Depth 7): better on 6 seeds, worse on 6, **mixed**, and worse on average (score 1,070 vs 1,212).
- Why: collecting on the level before a Shop costs energy and armor on the way, and the loot sells for only half its worth. Expect it to be mixed now too. Same lesson as Lesson 4's COLLECT_BEFORE.

**"Should it keep its credits for a later Shop, where kits cost more but it needs them more?"**
- Code: buy nothing before Depth 12, sell only:
  ```js
  const trade = visitShop(myData, HANDY, myData.depth >= 12 ? ['Repair Kit', 'Battery Cell'] : [], 2);
  ```
- What happens: about the same. Depth 11.8 vs 12.1, banked 316 vs 289, score 906 vs 910. Better on 3, worse on 2, the same on 15. **Mixed.**
- Why: saving only pays off if the robot survives to the next Shop. Credits don't count in the score, so credits saved by a robot that is destroyed first are wasted.

---

## Lesson 8: Warden-breaker

Context: the first Warden, The Foreman, guards Depth 10; The Teller guards Depth 15. 19 of 20 runs reach the Foreman and 15 get past it; the 4 that don't are stranded (3) or shot by a Sentry Turret (1), and the Foreman itself ends none. 6 runs reach the Teller and only 1 gets past: the Teller ends 2, and the rest are stranded or shot by a turret. Between the Wardens, Sentry Turrets end the most runs (10 of 20).

**"Add the shields to HANDY (...SHIELDS): more Wardens beaten, or more runs stranded?"**
- Change: `const HANDY = ['Repair Kit', 'Battery Cell', 'Keycard', 'EMP Charge', ...SHIELDS];` (Python: `+ SHIELDS`).
- What happens: clearly worse. Depth 11.8 vs 12.8, banked 261 vs 445, score 863 vs 1,122. Better on 6 seeds, worse on 14. Only 15 runs reach the Foreman (19 without the spares), and only 3 reach the Teller (6).
- Why: a spare of each shield weighs a lot. Every step costs more energy, so more runs run flat between Stations, and every Shop visit buys shields instead of Repair Kits and Battery Cells. This was how Lesson 8 first shipped; taking the shields off HANDY is what made it the best of the later lessons. A good discussion: what does carrying something "just in case" cost, and how would you find out?

**"Never swap shields (empty SHIELD_FOR): which Warden ends the runs now?"**
- Change: `const SHIELD_FOR = {};` (it still picks a shield from the monsters it has seen).
- What happens: almost no change. Score 1,081 vs 1,122; worse on 1 seed, the same on 19.
- Why (likely): the Foreman hits with kinetic attacks, and with an empty list the robot still picks a shield from the monsters it has seen, which near Depth 10 hit mostly with kinetic attacks too. The shield for each Warden should matter more deeper (the Teller's EM bolts do double damage in Water), but only 6 runs get that far.

**"WIN_MARGIN = 1 trusts duel() exactly: does it win more Warden Cores, or lose more robots?"**
- What happens: a little better. Score 1,135 vs 1,122: better on 1 seed, the same on 19, and one more run gets past the Teller (2 instead of 1).
- Why (likely): `duel()` doesn't know the Teller pauses after every three bolts, so it thinks the Teller is stronger than it is; trusting it exactly makes up for that on a close fight. Against most Wardens no fight was close enough for 1 and 1.5 to decide differently. A good discussion: when is a safety margin worth what it costs, and what does a simulation leave out?

**"Skip the Station on Warden levels: how often does it still get past?"**
- Change: `const stationFirst = false;` in wardenPlan.
- What happens: **mixed**. Deeper (Depth 13.3 vs 12.8: 17 runs get past the Foreman instead of 15), but it banks less (392 vs 445). Score 1,127 vs 1,122; better on 3, worse on 2, the same on 15.
- Why: without the Station detour it reaches the shaft sooner, before turrets and the battery catch up, but the loot from the level is never banked.

**"Never fight a Warden (take out step 2 in warden_plan): does slipping past work as well? How many Warden Cores does it give up?"**
- Change: replace `if (easy.length == seen.length && !stationFirst) {` with `if (false) {`.
- What happens: **mixed**, a little worse. Depth 12.7 vs 12.8, banked 433 vs 445, score 1,106 vs 1,122. Better on 4, worse on 2, the same on 14. Only 13 runs get past the Foreman (15 when it fights), but 3 get past the Teller (1).
- Why: slipping past the Foreman fails more often than beating it, and gives up its Warden Core. Slipping past the Teller works better than fighting it. Beating a Warden it can beat is worth it; the hard part is knowing which ones.
