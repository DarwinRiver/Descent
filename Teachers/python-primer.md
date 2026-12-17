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

## Lessons 1–2: numbers and comparisons
```python
if on_station(my) and my.energy < my.maxEnergy:
    return Wait(100)
```
- `and`, `or`, `not` combine conditions. `<`, `>`, `<=`, `>=`, `==` (equal), `!=` (not equal) compare.
- Names are case-sensitive: `my.maxEnergy` is not `my.maxenergy`.

## Lesson 3: `or` chains
```python
action = gear_up(my) or bank(my) or recharge(my)
if action:
    return action
```
- `a or b` gives `a` if it is "truthy", otherwise `b`. Helpers return an action or `None` (which is falsy), so the first helper with something to do wins. This is how robots set priorities.

## Lesson 4: constants and arithmetic
```python
MARGIN = 1.3       # a name in capitals: a setting you might change
if not should_move_on(my, MARGIN, SPARE): ...
```
- `*`, `/`, `+`, `-` work as usual; `//` divides and rounds down.
- A constant at the top of the file makes a setting easy to find and test.

## Lessons 5–6: your own functions, loops and lists
```python
def danger(my):
    """The nearest armed monster it has seen lately that it wouldn't beat."""
    for m in known_monsters(my, 40):
        t = threat(my, m)
        if not t.iWin and not t.harmless:
            return m
    return None
```
- A `for` loop runs its block once for each item of a list. `return` inside it stops the loop and the function.
- The `"""text"""` line under `def` describes what the function does.
- Lists: `['Repair Kit', 'Battery Cell']`; `name in HANDY` is true if the list holds that name; `len(items)` counts them.

## Lessons 6–8: building lists, sorting, `lambda`
```python
loot = [i for i in loot_items(my) if i.name not in HANDY]   # a list comprehension
loot.sort(key=lambda i: -i.stats.worth)                      # most valuable first
```
- A list comprehension builds a new list from another, keeping the items that pass the `if`.
- `lambda i: -i.stats.worth` is a tiny function with no name: here it tells `sort` what to sort by.
- `any(i.name == want for i in items)` is true if any item matches.

## Lesson 8: dictionaries
```python
SHIELD_FOR = {
    'The Foreman': 'Kinetic Shield',
    'The Teller': 'EM Shield',
}
if name in SHIELD_FOR:
    shield = SHIELD_FOR[name]
```
- A dictionary maps keys to values. `SHIELD_FOR['The Teller']` is `'EM Shield'`; `name in SHIELD_FOR` checks a key exists first.

## Reading errors
An error names the line and the problem:
- `NameError: name 'scan' is not defined`: a misspelled name (actions start with a capital: `Scan()`).
- `IndentationError`: the indenting doesn't line up.
- `SyntaxError`: often a missing `:` after `if`, `for` or `def`, or a missing bracket.
- `'NoneType' object has no attribute 'x'`: you used something that was `None`. Check with `is not None` first.
