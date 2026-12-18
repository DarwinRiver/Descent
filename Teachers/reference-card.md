# Descent reference card

**The goal:** go as deep as you can and bank as much as you can. **Score = banked wealth + 10 × depth².** The expedition ends when the robot is destroyed or its battery runs flat. Loot only counts once it's sent up from a Station.

**The dungeon:** each level has a **Landing** (where you arrive), a **Drop Shaft** `>` (down, never up), and every 5th level a **Station** ◆ (charge, repair, bank). From Depth 7 some levels have a **Shop** `$`. Each Station level has a **Warden** guarding its shaft. You start each level knowing nothing: scan and explore to find the way.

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
| `Equip(name)`, `Unequip(name)` | Up to 4 items equipped |
| `Descend()` | On the shaft: down a level |
| `Send(name)` | On a Station: bank an item for good |
| `Wait(ticks)` | 1 to 500 ticks; on a Station, charges |
| `Use(name, pos)` | Use a device: `Use('Repair Kit')`, `Use('Decoy', pos)` |
| `Sell(name)`, `Buy(name)` | On a Shop |

JavaScript writes them with `new`: `new Scan()`, `new Move(pos)`.

## What your robot knows (`my`)
| | |
|---|---|
| `my.depth`, `my.energy`, `my.maxEnergy` | Where you are; your battery |
| `my.shaft`, `my.station`, `my.shop` | Where they are, or `None` until seen |
| `my.nextStation` | Depth of the next Station to visit |
| `my.monsters`, `my.noises`, `my.wardens` | What you've seen and heard |
| `my.credits`, `my.stock` | Shop money and price list |
| `me(my).items`, `me(my).stats` | What you carry; armor, bulk… |

## Helpers you'll use most
| Python | JavaScript | Returns |
|---|---|---|
| `head_down(my)` | `headDown(myData)` | Station, then shaft (explores to find them) |
| `explore(my)` | `explore(myData)` | Scan or walk to the edge of the map |
| `go_to(my, pos, note)` | `goTo(myData, pos, note)` | One step towards pos |
| `fetch_gear(my)` | `fetchGear(myData)` | Walk to the Depth 2 supply cache and take it |
| `gear_up(my)` | `gearUp(myData)` | Equip the gear you carry |
| `bank(my)`, `recharge(my)` | `bank`, `recharge` | On a Station: send loot; charge |
| `best_item(my, max_steps=12)` | `bestItem(myData, { maxSteps: 12 })` | The best loot you know of, or `None` |
| `pick_up_here(my)` | `pickUpHere(myData)` | Take the best item here |
| `can_afford(my, pos)` | `canAfford(myData, pos)` | Can you go there and still reach the Station? |
| `should_move_on(my)` | `shouldMoveOn(myData)` | Time to stop collecting? |
| `known_monsters(my, 40)` | `knownMonsters(myData, 40)` | Monsters seen lately, nearest first |
| `threat(my, m)` | `threat(myData, m)` | `.iWin`, `.harmless`, `.reach` |
| `defend(my)`, `flee(my, m)` | `defend`, `flee` | Shoot what you'd beat; step away |
| `use_when_needed(my)` | `useWhenNeeded(myData)` | Repair Kit, Battery Cell, EMP when worth it |
| `visit_shop(my, keep, wants)` | `visitShop(...)` | Sell and buy at a Shop |

The full list is in the workshop: **Writing a robot: actions and helpers**. Monsters' programs are in the **Bestiary**, and every scroll your robot has found is in **Scrolls**.

## Testing a change
1. **Run trials** on your robot before changing it.
2. Change **one** thing.
3. **Run trials** again on the same trial seeds: *a clear improvement*, *clearly worse*, or *no clear difference yet* (try **50 trials**).
4. Keep it or undo it. Write it on your worksheet.
