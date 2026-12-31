# Python primer: what the lessons use

The lessons use a small part of Python. Review these before the lesson where they first appear. (JavaScript classes: the JavaScript lessons use the same ideas with JavaScript syntax; `None` is `null`, `or` is `||`, `and` is `&&`, `not` is `!`.)

## Lesson 0: a function that returns a value
```python
from descent import *        # the game's actions and helpers

def run(my):                 # the game calls this every turn
    if my.shaft is None:     # haven't seen the shaft yet
        return explore(my)
    if here(my) == my.shaft: # standing on it?
        return Descend()
    return go_to(my, my.shaft, 'down')
```
- `def` makes a function; `return` ends it and gives back a value (here, an action).
- `if` runs its block only when the condition is true. Indenting shows what's inside.
- `None` means "nothing": `my.shaft` is `None` until the robot has seen the shaft. Test it with `is None` / `is not None`.
- `my.shaft` reads a field of `my` (everything the robot knows). `==` compares two things.

## Lesson 1: numbers and comparisons
```python
if on_station(my) and my.energy < my.maxEnergy and my.stationCharge > 0:
    return Wait(100)
```
- `and`, `or`, `not` combine conditions. `<`, `>`, `<=`, `>=`, `==` (equal), `!=` (not equal) compare.
- Names are case-sensitive: `my.maxEnergy` is not `my.maxenergy`.
- `my.stationCharge` is a number too: what this level's Station still holds for the robot (one full battery when it arrives). Charging uses it up, so a Station gives one full charge per level.

## Lesson 2: `or` chains
```python
action = gear_up(my) or fetch_gear(my)
if action:
    return action
```
- `a or b` gives `a` if it is "truthy", otherwise `b`. Helpers return an action or `None` (which is falsy), so the first helper with something to do wins. This is how robots set priorities.

## Lesson 3: your own functions, lists, sorting, `lambda`
```python
HANDY = ['Battery Cell']      # a name in capitals: a setting you might change

def bank_loot(my):
    """On a Station: sends its loot up to base, best first, keeping HANDY items."""
    if not on_station(my):
        return None
    loot = [i for i in loot_items(my) if i.name not in HANDY]   # a list comprehension
    loot.sort(key=lambda i: -i.stats.worth)                      # most valuable first
    return Send(loot[0].name) if loot else None
```
- `def` makes your own function; the `"""text"""` line under it describes what it does. Like the helpers, it returns an action or `None`.
- Lists: `['Battery Cell']`; `name in HANDY` is true if the list holds that name; `len(items)` counts them; `loot[0]` is the first item.
- A list comprehension builds a new list from another, keeping the items that pass the `if`.
- `lambda i: -i.stats.worth` is a tiny function with no name: here it tells `sort` what to sort by.
- `best_item(my, max_steps=15)` passes an argument by name.
- `visit_shop(my, HANDY, ['Battery Cell'], 3, BANK_BEST)` passes five arguments in order: what never to sell, what to buy, how many of each, and how many of its most valuable loot items to keep unsold (to bank). A setting in capitals, such as `BANK_BEST = 0`, is just a variable the lesson reads.

## Lesson 4: `for` loops
```python
def danger(my):
    """The nearest armed monster it has seen lately that it wouldn't beat."""
    for m in known_monsters(my, 40):
        t = threat(my, m)
        if not t.iWin and not t.harmless and t.reach < 40:
            return m
    return None
```
- A `for` loop runs its block once for each item of a list. `return` inside it stops the loop and the function.

```python
hit = me(my).lastHit
just_hit = hit is not None and hit.time - my.gameTime < 30
```
- `my.gameTime` is the time *left*: it counts down. So the ticks since something happened are `thing.time - my.gameTime` (the bigger number first), as for `lastHit.time` and each noise's `time`.
- `x is not None and ...`: Python stops at the first false part, so `hit.time` is only read when there was a hit.

## Lesson 5: dictionaries and `any`
```python
SHIELD_FOR = {
    'The Foreman': 'Kinetic Shield',
    'The Teller': 'EM Shield',
}
for name in my.wardens:
    if name in SHIELD_FOR:
        return SHIELD_FOR[name]
```
- A dictionary maps keys to values. `SHIELD_FOR['The Teller']` is `'EM Shield'`; `name in SHIELD_FOR` checks a key exists first.
- `any(i.name == want for i in items)` is true if any item matches.

## Reading errors
An error names the line and the problem (press **Edit** on its card in your **Party**, and the editor goes to that line in the robot's code and shows the error under it):
- `NameError: name 'scan' is not defined`: a misspelled name (actions start with a capital: `Scan()`).
- `IndentationError`: the indenting doesn't line up.
- `SyntaxError`: often a missing `:` after `if`, `for` or `def`, or a missing bracket.
- `'NoneType' object has no attribute 'x'`: you used something that was `None`. Check with `is not None` first.
