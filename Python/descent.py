"""
descent: the Python library for Descent robots.

A Python robot is a file with a function run(my), called once per turn with
your robot's view of the dungeon, that returns one action:

    from descent import *

    def run(my):
        return gear_up(my) or bank(my) or recharge(my) or head_down(my)

Names follow Python style (snake_case) but match the JavaScript helpers one
for one: findPath is find_path, energyToStation is energy_to_station, and so
on. The helpers themselves run as JavaScript, so they are as fast as in a
JavaScript robot, and a Python robot plays exactly as its JavaScript twin.

Reading the game data
---------------------
`my` is the robot's view (myData in JavaScript). Read it with either style:
    my['energy']    or  my.energy
    me(my)['items'] or  me(my).items
Field names are the game's own (camelCase), as listed in the game's
reference: my.gameTime, my.nextStation, my.maxEnergy and so on. Lists work
like Python lists (len, for, [i], [-1], slices).

Positions
---------
Anything with x and y works as a position: a Pos(3, 4), a tuple (3, 4), a
dict {'x': 3, 'y': 4}, or a position from the game data. Two positions
compare equal if they are the same tile: here(my) == my.shaft.
"""

import math
import js
from pyodide.ffi import JsProxy, JsException, to_js, create_proxy

try:
    from pyodide.ffi import JsArray as _JsArray
except ImportError:  # older Pyodide
    _JsArray = None

__all__ = [
    # positions and data
    'Pos', 'pos', 'me', 'here', 'same_place', 'distance', 'item_named', 'items_here', 'loot_items', 'carried_worth',
    'on_station', 'way_down', 'on_shop', 'sell_price', 'offer',
    # actions
    'Scan', 'Move', 'Attack', 'Take', 'Drop', 'Equip', 'Unequip', 'Say', 'Descend', 'Send', 'Wait', 'Use', 'Sell', 'Buy', 'show',
    # getting around
    'find_path', 'walking_distance', 'distance_map', 'nearest_tile', 'can_walk',
    # exploring
    'is_unseen', 'is_frontier', 'explore_target', 'unseen_in_range', 'unknown_in_range', 'explore',
    # energy
    'drain_at', 'step_energy', 'energy_to', 'energy_to_station', 'can_afford', 'should_move_on',
    # items
    'find_items', 'best_item',
    # monsters and fighting
    'known_monsters', 'other_robots', 'weapon_range', 'can_hit', 'hit_damage', 'duel', 'threat', 'danger_map', 'heard', 'radio',
    # teammates, and calls to the team
    'teammates', 'as_teammate', 'needs_of', 'triage', 'heal', 'charge', 'attack', 'scout', 'unlock', 'ask_for_help', 'help_team', 'attack_together',
    # one-line steps for common jobs
    # devices and traps
    'trap_map', 'is_trap', 'locked_doors', 'use_when_needed', 'open_vault', 'twin_doors', 'open_twin_door',
    # shops
    'for_sale', 'sell_loot', 'shop_pick', 'visit_shop',
    'go_to', 'look_around', 'defend', 'flee', 'fetch_gear', 'gear_up', 'scan_when_useful', 'bank', 'recharge', 'pick_up_here', 'head_down',
    'INFINITY', 'to_py',
]

INFINITY = math.inf


# ---------------------------------------------------------------- game data

class _Obj:
    """A JavaScript object from the game, read like a dict or by attribute."""
    __slots__ = ('_js',)

    def __init__(self, obj):
        object.__setattr__(self, '_js', obj)

    def __getattr__(self, name):
        if name.startswith('__'):
            raise AttributeError(name)
        try:
            value = getattr(self._js, name)
        except AttributeError:
            raise AttributeError(_missing(self._js, name)) from None
        return _Robots(value) if name == 'robots' and isinstance(value, JsProxy) else _wrap(value)

    def __getitem__(self, key):
        if not isinstance(key, str):
            raise KeyError(f"{key!r}: game data fields are named with text, such as my['gameTime']")
        try:
            return self.__getattr__(key)
        except AttributeError as e:
            raise KeyError(str(e)) from None

    def __contains__(self, key):
        return str(key) in self._keys()

    def get(self, key, default=None):
        try:
            return self[key]
        except KeyError:
            return default

    # No items() method: a robot has a field with that name, and
    # robot.items must be the field. Use to_py(obj) for a plain dict.
    def _keys(self):
        return list(js.Object.keys(self._js))

    def keys(self):
        """The field names, so dict(obj) and `for key in obj.keys()` work."""
        return self._keys()

    def values(self):
        return [self[k] for k in self._keys()]

    def __iter__(self):
        keys = self._keys()
        # A position iterates as (x, y), like Pos and tuples: x, y = robot.pos
        if set(keys) == {'x', 'y'}:
            return iter((self._js.x, self._js.y))
        return iter(keys)

    def __len__(self):
        return len(self._keys())

    def __eq__(self, other):
        if isinstance(other, _Obj) and other._js == self._js:
            return True
        a, b = _xy(self, quiet=True), _xy(other, quiet=True)
        return a is not None and a == b

    def __hash__(self):
        xy = _xy(self, quiet=True)
        return hash(xy) if xy is not None else id(self._js)

    def __repr__(self):
        try:
            return js.JSON.stringify(self._js)
        except Exception:
            return '<game object>'

    def __setattr__(self, name, value):
        raise AttributeError("the game data can't be changed (it's a fresh copy every turn); keep your own values in variables")

    def __setitem__(self, key, value):
        self.__setattr__(key, value)

    def __delitem__(self, key):
        self.__setattr__(key, None)


class _List:
    """A JavaScript array from the game, used like a Python list."""
    __slots__ = ('_js',)

    def __init__(self, arr):
        self._js = arr

    def __len__(self):
        return self._js.length

    def __getitem__(self, i):
        if isinstance(i, slice):
            return [self[k] for k in range(*i.indices(len(self)))]
        n = self._js.length
        if i < 0:
            i += n
        if not 0 <= i < n:
            raise IndexError(f'index {i} is out of range: this list has {n} entries')
        return self._at(i)

    def _at(self, i):
        # An empty place in the list (a robot you haven't seen yet) is None.
        try:
            return _wrap(self._js[i])
        except IndexError:
            return None

    def __iter__(self):
        for i in range(self._js.length):
            yield self._at(i)

    def __contains__(self, value):
        return any(v == value for v in self)

    def __eq__(self, other):
        try:
            return list(self) == list(other)
        except TypeError:
            return False

    def index(self, value):
        for i, v in enumerate(self):
            if v == value:
                return i
        raise ValueError(f'{value!r} is not in the list')

    def count(self, value):
        return sum(1 for v in self if v == value)

    def __add__(self, other):
        return list(self) + list(other)

    def __radd__(self, other):
        return list(other) + list(self)

    def __getattr__(self, name):
        hint = {'length': ': the length of a list is len(x)', 'push': ': add to your own list with append',
                'forEach': ': use a for loop', 'find': ': use next((x for x in xs if ...), None)', 'includes': ': use x in xs'}.get(name, '')
        raise AttributeError(f"a list has no '{name}'{hint}")

    def __setitem__(self, i, value):
        raise TypeError("the game data can't be changed (it's a fresh copy every turn); copy it first: mine = list(...)")

    def __bool__(self):
        return self._js.length > 0

    def __repr__(self):
        try:
            return js.JSON.stringify(self._js)
        except Exception:
            return '<game list>'


class _Robots(_List):
    """my.robots: robot i is my.robots[i], or None if you haven't seen robot i yet."""
    __slots__ = ()

    def __getitem__(self, i):
        if isinstance(i, int) and i >= self._js.length:
            return None
        value = super().__getitem__(i)
        return value


def _wrap(value):
    if isinstance(value, JsProxy):
        if (_JsArray is not None and isinstance(value, _JsArray)) or js.Array.isArray(value):
            return _List(value)
        if getattr(value, 'typeof', 'object') == 'function':
            return value
        return _Obj(value)
    return value


def _plain(obj, convert, cache):
    # Objects that aren't plain JavaScript objects (positions from the
    # helpers) become dicts too.
    result = {}
    cache(obj, result)
    for key in js.Object.keys(obj):
        result[key] = convert(getattr(obj, key))
    return result


def to_py(value):
    """A plain Python copy of game data or of what a helper returns: dicts,
    lists, numbers and text (positions become {'x': .., 'y': ..} dicts).
    Quicker than reading the game data one value at a time when you go
    through a lot of it, such as grid = to_py(my['tileMap'])."""
    if isinstance(value, (_Obj, _List)):
        value = value._js
    if isinstance(value, Pos):
        return {'x': value.x, 'y': value.y}
    if isinstance(value, list):
        return [to_py(v) for v in value]
    if isinstance(value, JsProxy):
        return value.to_py(default_converter=_plain)
    return value


def _missing(obj, key):
    try:
        keys = [str(k) for k in js.Object.keys(obj)]
    except Exception:
        keys = []
    text = f"no field named '{key}'"
    # station_charge -> stationCharge: fields keep the game's names, even in Python.
    parts = str(key).split('_')
    camel = parts[0] + ''.join(p[:1].upper() + p[1:] for p in parts[1:])
    import difflib
    close = [camel] if camel != key and camel in keys else difflib.get_close_matches(str(key), keys, 1, 0.6)
    if close:
        return text + f". Did you mean {close[0]}?"
    if keys:
        shown = ', '.join(sorted(keys, key=str.lower)[:14])
        more = f" and {len(keys) - 14} more (the Reference page lists them all)" if len(keys) > 14 else ''
        text += f" It has: {shown}{more}."
    return text + " Field names are case-sensitive and keep the game's spelling, such as stationCharge and maxCarry"


def _unwrap(value):
    """Turns Python values into what the JavaScript helpers expect."""
    if isinstance(value, (_Obj, _List)):
        return value._js
    if isinstance(value, Pos):
        return js.Vector.new(value.x, value.y)
    if isinstance(value, tuple) and len(value) == 2:
        return js.Vector.new(value[0], value[1])
    if isinstance(value, dict):
        if set(value) == {'x', 'y'}:
            return js.Vector.new(value['x'], value['y'])
        return to_js(value, dict_converter=js.Object.fromEntries)
    return value


# ---------------------------------------------------------------- positions

class Pos:
    """A tile position. Pos(3, 4).x is 3; it also works as pos['x'] and x, y = pos.
    Pos(3, 4) + (1, 0) is Pos(4, 4); p.neighbors() lists the 8 tiles around p."""
    __slots__ = ('x', 'y')

    def __init__(self, x, y):
        self.x = x
        self.y = y

    def __getitem__(self, key):
        if key in ('x', 0):
            return self.x
        if key in ('y', 1):
            return self.y
        raise KeyError(key)

    def __iter__(self):
        yield self.x
        yield self.y

    def __eq__(self, other):
        b = _xy(other, quiet=True)
        return b is not None and (round(self.x), round(self.y)) == b

    def __hash__(self):
        return hash((round(self.x), round(self.y)))

    def __repr__(self):
        return f'Pos({self.x}, {self.y})'

    def __add__(self, other):
        x, y = _xy(other)
        return Pos(self.x + x, self.y + y)

    __radd__ = __add__

    def __sub__(self, other):
        x, y = _xy(other)
        return Pos(self.x - x, self.y - y)

    def __rsub__(self, other):
        x, y = _xy(other)
        return Pos(x - self.x, y - self.y)

    def __lt__(self, other):
        return _xy(self) < _xy(other)

    def __le__(self, other):
        return _xy(self) <= _xy(other)

    def __gt__(self, other):
        return _xy(self) > _xy(other)

    def __ge__(self, other):
        return _xy(self) >= _xy(other)

    def neighbors(self):
        """The 8 tiles around this one (some may be walls or off the map)."""
        return [Pos(self.x + dx, self.y + dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1) if dx or dy]

    def distance_to(self, other):
        """Straight-line distance in tiles (not walking distance)."""
        x, y = _xy(other)
        return math.hypot(self.x - x, self.y - y)


def _xy(p, quiet=False):
    """(x, y) of anything position-like, rounded to a tile, or None."""
    try:
        if isinstance(p, (Pos, _Obj)):
            return (round(p.x), round(p.y))
        if isinstance(p, tuple) and len(p) == 2:
            return (round(p[0]), round(p[1]))
        if isinstance(p, dict):
            return (round(p['x']), round(p['y']))
        if isinstance(p, JsProxy):
            return (round(p.x), round(p.y))
    except (AttributeError, KeyError, TypeError):
        pass
    if quiet:
        return None
    raise TypeError(f'expected a position such as Pos(3, 4), (3, 4) or a position from the game data, got {p!r}')


def _pos_or_none(p):
    return None if p is None else pos(p)


def pos(p):
    """Any position-like value (a tuple, a dict, game data) as a Pos."""
    x, y = _xy(p)
    return Pos(x, y)


def me(my):
    """Your own robot: my['robots'][my['myID']]."""
    return my.robots[my.myID]


def here(my):
    """The tile your robot is on, as a Pos."""
    return pos(me(my).pos)


def same_place(a, b):
    """True if a and b are the same tile."""
    return _xy(a) == _xy(b)


def distance(a, b):
    """Straight-line distance between two positions, in tiles (not walking distance)."""
    return pos(a).distance_to(b)



def item_named(my, name):
    """The first item you carry with this name, or None."""
    for item in me(my).items:
        if item.name == name:
            return item
    return None


def items_here(my, p=None):
    """The items your map shows on a tile (default: the one you're on)."""
    x, y = _xy(p if p is not None else here(my))
    return my.itemMap[x][y]


def loot_items(my):
    """The items you carry but haven't equipped: your loot."""
    return [item for item in me(my).items if not item.isEquipped]


def carried_worth(my):
    """The total worth of your loot."""
    return sum(item.stats.worth for item in loot_items(my))


def on_station(my):
    """True if you're standing on this level's Station."""
    return my.station is not None and same_place(my.station, me(my).pos)


def way_down(my):
    """This level's Drop Shaft as a Pos, or None."""
    return _pos_or_none(my.shaft)


# ---------------------------------------------------------------- actions

def _name(item):
    if isinstance(item, str):
        return item
    try:
        return str(item.name)
    except AttributeError:
        raise TypeError(f'expected an item or its name (text), got {item!r}') from None


def _item_action(cls, item, index):
    return cls.new(_name(item)) if index is None else cls.new(_name(item), index)


def Scan():
    """Look around: shows the loot within scan range (costs energy)."""
    return js.Scan.new()


def Move(step):
    """Move to a neighbouring tile, such as find_path(my, target)[0]."""
    x, y = _xy(step)
    return js.Move.new(js.Vector.new(x, y))


def Attack(target):
    """Fire at a tile (with a Blaster or Railgun equipped)."""
    x, y = _xy(target)
    return js.Attack.new(js.Vector.new(x, y))


def Take(item, index=None):
    """Pick up an item on your tile (an item or its name; index picks the exact copy)."""
    return _item_action(js.Take, item, index)


def Drop(item, index=None):
    """Put down an item you carry."""
    return _item_action(js.Drop, item, index)


def Equip(item, index=None):
    """Start using an item you carry, such as 'Scanner'."""
    return _item_action(js.Equip, item, index)


def Unequip(item, index=None):
    """Stop using an equipped item."""
    return _item_action(js.Unequip, item, index)


def Say(message):
    """Write a message in the robot's log. In an expedition team, every teammate hears it (radio)."""
    return js.Say.new(str(message))


def Descend():
    """Drop down the shaft you're standing on to the next level (there's no way back up)."""
    return js.Descend.new()


def Send(item, index=None):
    """On a Station: send loot up the cargo lift to your vault, where it counts as wealth."""
    return _item_action(js.Send, item, index)


def Wait(ticks=1):
    """Do nothing for some ticks (on a Station, that charges the battery)."""
    return js.Wait.new(int(ticks))


def Use(item, target=None, index=None):
    """Use a device you carry: a consumable (used up), or an active device such as the Grapple.
    Some take a target position: Use('Decoy', pos), Use('Grapple', pos), Use('Keycard', door)."""
    name = _name(item)
    if target is None:
        return js.Use.new(name) if index is None else js.Use.new(name, None, index)
    x, y = _xy(target)
    return js.Use.new(name, js.Vector.new(x, y)) if index is None else js.Use.new(name, js.Vector.new(x, y), index)


def Sell(item, index=None):
    """On a Shop: sell a carried item for credits (half its worth). An unequipped one goes first."""
    return _item_action(js.Sell, item, index)


def Buy(item):
    """On a Shop: buy an item from its price list (my.stock) with credits."""
    return js.Buy.new(_name(item))


def show(target, note=''):
    """Show your plan in the arena (with "Show plans" ticked): a route to target, and a note.
    show(None) clears the route. It doesn't change how the game plays."""
    if target is None:
        js.show(None, str(note))
    else:
        x, y = _xy(target)
        js.show(js.Vector.new(x, y), str(note))


# ---------------------------------------------------------------- calling the JavaScript helpers

_NAMES = {'minWorth': 'min_worth', 'maxSteps': 'max_steps', 'myData': 'my', 'position {x, y}': 'position such as Pos(3, 4) or (3, 4)',
          'a function test(x, y)': 'a function test(x, y) that returns True or False'}


def _call(pyname, fn, *args):
    proxies = []

    def prep(a):
        if callable(a) and not isinstance(a, JsProxy):
            p = create_proxy(a)
            proxies.append(p)
            return p
        return _unwrap(a)
    try:
        return _wrap(fn(*[prep(a) for a in args]))
    except JsException as e:
        message = str(e.message) if hasattr(e, 'message') else str(e)
        jsname = message.split(':', 1)[0]
        message = message.replace(jsname + ':', pyname + ':', 1)
        for camel, snake in _NAMES.items():
            message = message.replace(camel, snake)
        message = message.replace('got undefined', 'got None').replace('got null', 'got None')
        raise ValueError(message) from None
    finally:
        for p in proxies:
            p.destroy()


# ---------------------------------------------------------------- getting around

def can_walk(my, x, y):
    """True if your map shows the tile at x, y and you can walk on it."""
    return _call('can_walk', js.canWalk, my, x, y)


def distance_map(my, start, allow_unknown=False, unknown_cost=1):
    """Walking distances from start to every tile: distances[x][y] (INFINITY where there's no known route).
    A diagonal step counts 1.41. With allow_unknown, tiles you know nothing about count unknown_cost steps each."""
    return _call('distance_map', js.distanceMap, my, start, allow_unknown, unknown_cost)


def find_path(my, target, allow_unknown=False):
    """The quickest known walking route to target, as a list of steps (empty if there's none).
    Walk it one step at a time: Move(find_path(my, target)[0])."""
    route = _call('find_path', js.findPath, my, target, allow_unknown)
    return [Pos(step.x, step.y) for step in route._js]


def walking_distance(my, target, allow_unknown=False):
    """Steps to target by the quickest known route (a diagonal counts 1.41), or INFINITY."""
    return _call('walking_distance', js.walkingDistance, my, target, allow_unknown)


def nearest_tile(my, test, allow_unknown=False):
    """The closest tile (by walking) for which test(x, y) is True, or None."""
    return _pos_or_none(_call('nearest_tile', js.nearestTile, my, test, allow_unknown))


# ---------------------------------------------------------------- exploring

def is_unseen(my, x, y):
    """True for a tile you can walk on that you've never seen (scanned)."""
    return _call('is_unseen', js.isUnseen, my, x, y)


def is_frontier(my, x, y):
    """True for a tile you can walk on next to one you know nothing about yet: the edge of your map."""
    return _call('is_frontier', js.isFrontier, my, x, y)


def explore_target(my):
    """The nearest edge of your map (known floor next to a tile you know nothing about), or None once you
    know all of the level you can reach."""
    return _pos_or_none(_call('explore_target', js.exploreTarget, my))


def unseen_in_range(my):
    """How many tiles within scan range of here you could walk on and have never seen."""
    return _call('unseen_in_range', js.unseenInRange, my)


def unknown_in_range(my):
    """How many tiles within scan range are still unknown and next to the edge of your map."""
    return _call('unknown_in_range', js.unknownInRange, my)


def explore(my):
    """Explore: scan when there's unknown ground in range, else walk to the edge of your map.
    Always returns an action."""
    return _call('explore', js.explore, my)


# ---------------------------------------------------------------- energy

def drain_at(my, depth=None):
    """Depth pressure: how many times as much energy each action costs on level depth (default: this one)."""
    return _call('drain_at', js.drainAt, my, my.depth if depth is None else depth)


def step_energy(my, extra_bulk=0, depth=None):
    """Energy for one straight step at your bulk (plus extra_bulk), on this level (or on depth)."""
    return _call('step_energy', js.stepEnergy, my, extra_bulk, my.depth if depth is None else depth)


def energy_to(my, target, extra_bulk=0, start=None):
    """About how much energy walking to target on this level takes (from start, or from here), or INFINITY."""
    return _call('energy_to', js.energyTo, my, target, extra_bulk, start)


def energy_to_station(my, extra_bulk=0, start=None):
    """About how much energy it takes to reach the next Station from here (or from start), carrying extra_bulk more."""
    return _call('energy_to_station', js.energyToStation, my, extra_bulk, start)


def can_afford(my, target, extra_bulk=0, margin=1.3, spare=200):
    """True if there's energy to go to target (picking up extra_bulk there) and still reach the next Station,
    with margin times the estimate plus spare."""
    return _call('can_afford', js.canAfford, my, target, extra_bulk, margin, spare)


def should_move_on(my, margin=1.3, spare=200):
    """True when it's time to stop exploring this level and head for the Station or the shaft."""
    return _call('should_move_on', js.shouldMoveOn, my, margin, spare)


# ---------------------------------------------------------------- items

def _find_options(min_worth, max_steps, affordable):
    opts = js.Object.new()
    if min_worth is not None:
        opts.minWorth = min_worth
    if max_steps is not None:
        opts.maxSteps = max_steps
    if affordable:
        opts.affordable = True
    return opts


def find_items(my, min_worth=None, max_steps=None, affordable=False):
    """Every item you know of on this level and could go and take, best first. Each entry has
    pos, item, steps and value (worth per step). affordable=True leaves out items you can't
    fetch and still reach the next Station."""
    return _call('find_items', js.findItems, my, _find_options(min_worth, max_steps, affordable))


def best_item(my, min_worth=None, max_steps=None, affordable=False):
    """The first entry of find_items (same options), or None."""
    return _call('best_item', js.bestItem, my, _find_options(min_worth, max_steps, affordable))


# ---------------------------------------------------------------- monsters and fighting
# The robot knows of a monster once it has seen it: by scanning, by being hit
# by it, or by bumping into it. my.monsters lists them as last seen (id, kind,
# pos, stats, lastSeen, stationary); my.monsterMap[x][y] is the id of the
# monster last seen on a tile, or -1.

def other_robots(my, max_age=INFINITY):
    """In a shared dungeon: the other robots on this level you've seen, seen within
    max_age ticks, nearest first. Each has name, pos, stats, loot, age and distance.
    Empty when you're alone."""
    return _call('other_robots', js.otherRobots, my, max_age)


def known_monsters(my, max_age=INFINITY):
    """Monsters you know are on this level, seen within max_age ticks, nearest first.
    Each has age (ticks since you saw it) and distance (in a straight line)."""
    return _call('known_monsters', js.knownMonsters, my, max_age)


def weapon_range(my):
    """The longest range of your equipped weapons (0 with none)."""
    return _call('weapon_range', js.weaponRange, my)


def can_hit(my, target):
    """True if a shot at target would reach it: in range, with nothing in the way as far as you know."""
    return _call('can_hit', js.canHit, my, target)


def hit_damage(my, attacker, defender):
    """The damage one hit from attacker does to defender (yours is me(my)), after shields."""
    return _call('hit_damage', js.hitDamage, my, attacker, defender)


def duel(my, other):
    """How a stand-up fight with other would go: has iWin, myHits, theirHits, myTicks and theirTicks."""
    return _call('duel', js.duel, my, other)


def threat(my, monster):
    """duel's result, plus reach (about how many ticks until it could hit you) and harmless (no weapon)."""
    return _call('threat', js.threat, my, monster)


def danger_map(my):
    """danger[x][y] is True where a monster you can't beat could hit you. go_to and find_path avoid those tiles."""
    return _call('danger_map', js.dangerMap, my)


def heard(my, within_ticks=200):
    """Noises you heard in the last within_ticks ticks, nearest first: each has pos, time and loudness."""
    return _call('heard', js.heard, my, within_ticks)


def radio(my, within_ticks=INFINITY):
    """In an expedition team: what your teammates have said (Say) in the last within_ticks
    ticks, newest first. Each has name and robotID (who said it), depth and pos (where it was),
    time, text and age. Empty when you have no team."""
    return _call('radio', js.radio, my, within_ticks)


# ---------------------------------------------------------------- teammates

def teammates(my):
    """In an expedition team: your teammates still going, on any level, those on yours first, nearest
    first. You see all of each one that it sees of itself: name, robotID, depth, pos, stats, items,
    energy, maxEnergy, credits, onStation, stationCharge, lastHit... and also distance (INFINITY on
    another level) and needs (see needs_of)."""
    return _call('teammates', js.teammates, my)


def as_teammate(my, mate):
    """Your data as this teammate would see it: its robot, energy and position with the team's map.
    Any helper works on it, such as energy_to_station(as_teammate(my, mate)). On another level the map
    isn't included, so distances there are typical ones."""
    return _call('as_teammate', js.asTeammate, my, mate)


def needs_of(my, mate=None):
    """What a robot needs: heal, charge, attack, scout and unlock, each 0 (nothing), 1 (when you can),
    2 (soon) or 3 (now). It's the priority of the flag the robot raised, or for heal and charge what
    its armor and energy show, if that's more. Yours if you leave out mate."""
    return _call('needs_of', js.needsOf, my, mate)


def triage(my, kind='', min_priority=1):
    """Everything your teammates on this level need (only this kind, if you give one), the most urgent
    first, then the nearest: flags they raised and needs you can see for yourself, in one list. Each
    has kind, priority, pos, mate, name, robotID, distance, flagged (True if they asked), age (ticks
    since they did) and monsterID (attack)."""
    return _call('triage', js.triage, my, kind, min_priority)


# ---------------------------------------------------------------- calls to the team
# In an expedition team, a robot asks for help with one of these calls, and
# every robot understands them, whoever wrote it. A call raises a flag on your
# robot, which your teammates see (triage, or mate.flags). Each returns an
# action, or None if there's no team to call, nothing to ask for, or the same
# flag is up already, so they chain with `or`. priority: 1 when you can, 2 soon,
# 3 now. A flag comes down by itself once it's answered, or the robot leaves
# the level.

def heal(pos, priority=2):
    """Call the team for repairs to your armor at pos."""
    return _call('heal', js.heal, pos, priority)


def charge(pos, priority=2):
    """Call the team for energy at pos."""
    return _call('charge', js.charge, pos, priority)


def attack(pos, priority=2):
    """Call the team to attack the monster at pos with you; if there's none, to gather at pos for an attack."""
    return _call('attack', js.attack, pos, priority)


def scout(pos, priority=2):
    """Tell the team you're finding the way on this level, so the others can wait for your map."""
    return _call('scout', js.scout, pos, priority)


def unlock(pos, priority=1):
    """Call a teammate to the Twin Door at pos: it opens once two robots stand next to it."""
    return _call('unlock', js.unlock, pos, priority)


def ask_for_help(my, patience=400):
    """Call for what you need: heal at half armor or less with no Repair Kit, charge when the energy left
    is well short of the next Station and you have no Battery Cell (and wait for an urgent charge, up to
    patience ticks, while a teammate on this level has a cell). Else None."""
    return _call('ask_for_help', js.askForHelp, my, patience)


def help_team(my, min_priority=1):
    """Help your teammates on this level, with what triage lists, the most urgent first: what
    they called for, and the repairs and energy it sees they need. Bring a Repair Kit or Battery
    Cell, join an attack the team would win (any, with priority 3), or wait while a Scout finds the way.
    None when there's nothing it can do. min_priority=2 or 3 leaves out what's less urgent."""
    return _call('help_team', js.helpTeam, my, min_priority)


def attack_together(my, patience=1200):
    """On the Station of a level guarded by a Warden: call attack there, and wait up to patience ticks
    until a teammate has called it too, so you go to the Warden together. Else None."""
    return _call('attack_together', js.attackTogether, my, patience)


# ---------------------------------------------------------------- one-line steps
# Each returns an action to take now, or None if it doesn't apply, so they
# chain with `or`:  return gear_up(my) or bank(my) or recharge(my) or head_down(my)

def go_to(my, target, note=''):
    """One step towards target: by the known route, else through unseen tiles. Scans if there's no way.
    Always returns an action, and shows the plan in the arena."""
    return _call('go_to', js.goTo, my, target, str(note))


def look_around(my, every=80):
    """Scan if you haven't scanned on this level for every ticks (to see what's moving around)."""
    return _call('look_around', js.lookAround, my, every)


def defend(my, max_age=30):
    """Fire at the nearest monster seen in the last max_age ticks that you can hit and would beat
    (harmless ones only while you carry loot), else None."""
    return _call('defend', js.defend, my, max_age)


# ---------------------------------------------------------------- devices and traps
# my.traps lists the traps you've found (with a Sensor's scans, or by setting
# one off): pos, kind and sprung. A Keycard opens a Locked Door you've
# found, and there's a vault behind it.

def trap_map(my):
    """trap[x][y] is True where you know of a trap that hasn't gone off."""
    return _call('trap_map', js.trapMap, my)


def is_trap(my, x, y=None):
    """True if you know of a trap at x, y (or at the position x) that hasn't gone off."""
    if y is None:
        x, y = _xy(x)
    return _call('is_trap', js.isTrap, my, x, y)


def locked_doors(my):
    """The Locked Doors on your map."""
    return _call('locked_doors', js.lockedDoors, my)


def use_when_needed(my, repair_at=0.5, margin=1.3):
    """Use a Repair Kit, Battery Cell or EMP Charge when it's clearly worth it, or None.
    A Repair Kit when your armor is down to repair_at of full or less (0.5: half), a Battery Cell
    when the energy left won't reach the next Station with margin to spare, an EMP Charge when two
    or more armed monsters are within its reach."""
    opts = js.Object.new()
    opts.repairAt = repair_at
    opts.margin = margin
    return _call('use_when_needed', js.useWhenNeeded, my, opts)


def on_shop(my):
    """True if you're standing on this level's Shop."""
    return my.shop is not None and same_place(my.shop, me(my).pos)


def sell_price(my, item):
    """What this level's Shop would pay for a carried item."""
    return _call('sell_price', js.sellPrice, my, item)


def offer(my, name):
    """This level's price list entry for name (name, price, count), or None if the Shop has none left."""
    return _call('offer', js.offer, my, _name(name))


def _names(names):
    return js.Array.of(*[_name(n) for n in (names or [])])


def for_sale(my, keep=(), keep_best=0):
    """The loot it would sell: unequipped items whose names aren't in keep, most valuable first,
    leaving out the keep_best most valuable of them."""
    return _call('for_sale', js.forSale, my, _names(keep), keep_best)


def sell_loot(my, keep=(), keep_best=0):
    """On a Shop: sell the most valuable unequipped item whose name isn't in keep, keeping its
    keep_best most valuable loot items unsold; or None."""
    return _call('sell_loot', js.sellLoot, my, _names(keep), keep_best)


def shop_pick(my, wants, up_to=2, credits=None):
    """The first of wants the Shop sells that you can pay for and carry, holding fewer than up_to; or None."""
    if credits is None:
        credits = my.credits
    return _call('shop_pick', js.shopPick, my, _names(wants), up_to, credits)


def visit_shop(my, keep=(), wants=('Repair Kit', 'Battery Cell'), up_to=2, keep_best=0):
    """Trade at this level's Shop: go there if it's worth it and affordable, sell loot (except keep,
    and its keep_best most valuable loot items), then buy from wants (up to up_to of each).
    None when there's nothing worth doing here."""
    return _call('visit_shop', js.visitShop, my, _names(keep), _names(wants), up_to, keep_best)


def open_vault(my):
    """With a Keycard: go to the nearest Locked Door you can afford to reach and open it, or None."""
    return _call('open_vault', js.openVault, my)


def twin_doors(my):
    """The Twin Doors on your map that are still shut."""
    return _call('twin_doors', js.twinDoors, my)


def open_twin_door(my, margin=1.3, patience=800):
    """In an expedition team: open a Twin Door on your map, which takes two robots standing next to it.
    Calls unlock, goes there and waits for a teammate. None when there's no such door, no teammate on
    this level or the walk costs too much, when nobody has answered 200 ticks after the call, and
    after patience ticks in any case."""
    return _call('open_twin_door', js.openTwinDoor, my, margin, patience)


def flee(my, away_from):
    """A step away from away_from (a monster or a position), or None if no step gets farther."""
    return _call('flee', js.flee, my, away_from)


def fetch_gear(my, names=('Capacitor', 'Blaster', 'Armor', 'Kinetic Shield'), max_steps=20):
    """Go and get gear you don't carry yet: Take it if it's on your tile, else a step towards the
    nearest one you know of (within max_steps). None when there's nothing to fetch, or no room.
    The default names are the supply caches on Depth 5 and Depth 15; gear_up then equips what it fetched."""
    return _call('fetch_gear', js.fetchGear, my, to_js(list(names)), max_steps)


def gear_up(my, names=('Scanner', 'Capacitor', 'Armor', 'Blaster', 'Railgun', 'Kinetic Shield')):
    """Equip the first of these items that you carry but haven't equipped yet (a robot can equip 5)."""
    return _call('gear_up', js.gearUp, my, to_js(list(names)))


def scan_when_useful(my, min_unseen=4):
    """Scan if you haven't scanned from here yet and at least min_unseen tiles in range are unseen."""
    return _call('scan_when_useful', js.scanWhenUseful, my, min_unseen)


def bank(my):
    """On a Station with loot: send the most valuable piece up to the vault."""
    return _call('bank', js.bank, my)


def recharge(my, up_to=None):
    """On a Station below up_to energy (default: full): wait there to charge."""
    return _call('recharge', js.recharge, my, up_to)


def pick_up_here(my, min_worth=1):
    """Take the most valuable item here worth at least min_worth, if there's room."""
    return _call('pick_up_here', js.pickUpHere, my, min_worth)


def head_down(my):
    """Head on: to this level's Station if you haven't been to it, else to the Drop Shaft and down it.
    Always returns an action."""
    return _call('head_down', js.headDown, my)
