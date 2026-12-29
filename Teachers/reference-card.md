# Descent reference card

**The goal:** go as deep as you can and bank as much as you can. **Score = banked wealth + 10 × depth² + 2,000 for each Warden you get past** (you're past a Warden once you stand on a Station below it: the Station on Depth 21 for The Foreman, the one on 30 for The Teller). The expedition ends when the robot is destroyed, its battery runs flat, a monster blocks its way 100 turns in a row ("Stuck"), or its program fails 100 turns in a row ("Stopped"). Loot only counts once it's sent up from a Station.

**The dungeon:** each level has a **Landing** (where you arrive) and a **Drop Shaft** `>` (down, never up). Depth 3, every 5th level (5, 10, 15…) and Depth 21 have a **Station** ◆ (charge, repair, bank). Each Station holds one full battery for your robot on that level (charging and repairs both use it): one full charge, not more. Station levels carry half the usual loot. You start with a Scanner and a battery of 4,500, and every step costs more the deeper you are. A **Capacitor** (+4,000 battery) waits in the Landing room of Depth 5. From Depth 9 some levels have a **Shop** `$` (Battery Cells: +6,000 energy). A Blaster, Armor and a Kinetic Shield wait in the Landing room of Depth 15, and monsters arrive on Depth 16. From Depth 20, every 5th level (20, 25, 30…) has a **Warden** guarding its shaft: beat it for a Warden Core (worth 500 × the band: 500 on Depth 20), or slip past. Shooting it from afar doesn't work: The Foreman hunts whoever shoots it, and The Teller hides out of your sight, then comes after you if you hit it again. You start each level knowing nothing: scan and explore to find the way.

## Your program
```python
from descent import *

def run(my):
    # The game calls run(my) every turn. Return ONE action.
    return gear_up(my) or bank(my) or recharge(my) or head_down(my)
```
JavaScript: `function run(myData) { return gearUp(myData) || bank(myData) || recharge(myData) || headDown(myData); }`

Helpers return an action, or `None` (JavaScript: `null`) when they don't apply, so they chain with `or` (`||`): the first one that has something to do wins.

## Actions
| Python | What it does |
|---|---|
| `Move(pos)` | One step towards a neighbouring tile |
| `Scan()` | Charts everything in range (6 tiles). Loud |
| `Attack(pos)` | Fires every equipped weapon that reaches. Loud |
| `Take(name)`, `Drop(name)` | Pick up / put down an item here |
| `Equip(name)`, `Unequip(name)` | Up to 5 items equipped (and 8 carried) |
| `Descend()` | On the shaft: down a level |
| `Send(name)` | On a Station: bank an item for good |
| `Wait(ticks)` | 1 to 500 ticks; on a Station, charges (fails once `my.stationCharge` is 0: move on) |
| `Use(name, pos)` | Use a device: `Use('Repair Kit')`, `Use('Decoy', pos)` |
| `Sell(name)`, `Buy(name)` | On a Shop |

JavaScript writes them with `new`: `new Scan()`, `new Move(pos)`.

## What your robot knows (`my`)
| | |
|---|---|
| `my.depth`, `my.energy`, `my.maxEnergy` | Where you are; your battery |
| `my.shaft`, `my.station`, `my.shop` | Where they are, or `None` until seen |
| `my.nextStation` | Depth of the next Station to visit |
| `my.hasStation`, `my.hasShop` | This level has a Station / a Shop |
| `my.stationCharge` | What this level's Station still holds for you (one full battery when you arrive; 0 on levels without one) |
| `my.gameTime` | Time left: it counts down, so ticks since something happened = `thing.time - my.gameTime` |
| `my.monsters`, `my.noises`, `my.wardens` | What you've seen, and the monsters you've heard (robots don't hear each other) |
| `my.credits`, `my.stock` | Shop money and price list |
| `me(my).items`, `me(my).stats` | What you carry; armor, bulk… |

## Helpers you'll use most
| Python | JavaScript | Returns |
|---|---|---|
| `head_down(my)` | `headDown(myData)` | Station, then shaft (explores to find them) |
| `explore(my)` | `explore(myData)` | Scan or walk to the edge of the map |
| `go_to(my, pos, note)` | `goTo(myData, pos, note)` | One step towards pos |
| `fetch_gear(my)` | `fetchGear(myData)` | Walk to the supply cache gear you've seen (Depth 5 and 15) and take it |
| `gear_up(my)` | `gearUp(myData)` | Equip the gear you carry |
| `bank(my)`, `recharge(my)` | `bank`, `recharge` | On a Station: send loot; charge (until full or the Station is empty) |
| `best_item(my, max_steps=12)` | `bestItem(myData, { maxSteps: 12 })` | The best loot you know of, or `None` |
| `pick_up_here(my)` | `pickUpHere(myData)` | Take the best item here |
| `can_afford(my, pos)` | `canAfford(myData, pos)` | Can you go there and still reach the Station? |
| `should_move_on(my)` | `shouldMoveOn(myData)` | Time to stop collecting? |
| `known_monsters(my, 40)` | `knownMonsters(myData, 40)` | Monsters seen lately, nearest first |
| `threat(my, m)` | `threat(myData, m)` | `.iWin`, `.harmless`, `.reach` |
| `defend(my)`, `flee(my, m)` | `defend`, `flee` | Shoot what you'd beat; step away |
| `use_when_needed(my)` | `useWhenNeeded(myData)` | Repair Kit at half armor; Battery Cell when short of energy and most of it fits; EMP when worth it |
| `visit_shop(my, keep, wants, up_to, keep_best)` | `visitShop(...)` | Sell loot (except `keep`, and the `keep_best` most valuable items), then buy up to `up_to` of each of `wants` |

The full list is on the **Dictionary** page (in The Library menu, or the **Dictionary** button in The Workshop). Monsters' programs are on the **Bestiary** page (a monster shows up there once you've met it, or reached the level above where it first lives), and every tutorial your robots have unlocked is on the **Tutorials** page.

## Testing a change
1. **Save card** before you change your robot.
2. Change **one** thing.
3. **Load card** into a second slot (**Add robot**), so the old version plays beside the new one.
4. Type a name in the **Dungeon** box (any words; capitals, spaces and punctuation don't matter), or press the dice for a random one, and **Launch**: each goes down its own copy of the dungeon, side by side, so a difference comes from your change. Try a few dungeons: one dungeon is only one test.
5. Keep it or undo it. Write it on your worksheet.
