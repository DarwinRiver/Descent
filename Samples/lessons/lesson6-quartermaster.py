# Lesson 6: Quartermaster
#
# @name Lesson 6: Quartermaster
# @description Survives like Lesson 5, and now uses devices: it repairs and
#   recharges on the way with Repair Kits and Battery Cells, keeps them
#   instead of banking them, and opens vaults with Keycards on Station levels.
# @designer Descent lessons
# @version 1.0
# @colour gold
#
# Devices are items too. Passive ones (Sensor, Capacitor, Cargo Rack, Servo
# Pack, Muffler, Analyzer) work while equipped. The rest are used:
#   Use('Repair Kit')            60 armor back, anywhere
#   Use('Battery Cell')          2,500 energy, anywhere
#   Use('Keycard', door)         opens a Locked Door: a vault is behind it
#   Use('Decoy', pos)            a loud noise over there (monsters go to look)
#   Use('Mine'), Use('Sonar'), Use('EMP Charge'), Use('Grapple', pos)
# Helpers:
#   use_when_needed(my)          Repair Kit, Battery Cell or EMP Charge,
#                                when clearly worth it (or None)
#   open_vault(my)               with a Keycard: to the Locked Door, and open it
#   my.traps, is_trap(my, x, y)  traps you've found (with a Sensor's scans,
#                                or the hard way); paths avoid them
#
# From Depth 17, some devices are Unknown Devices. Equipping or using one
# says what it is (about 1 in 6 is faulty and works in reverse); so does an
# Analyzer's scan, or standing on a Station.
#
# TRY THIS
#   - Sentry Turrets hit with heat. Wear a Thermal Shield before the
#     Kinetic Shield (put it first in gear_up's list): what kills it now?
#   - Heavy Plating has 140 armor: is it worth its bulk (4)?
#   - Repair Kits are worth 12 each banked. When is one worth more used?
#   - Deeper down (from Depth 11) there are Decoys and Sensors: when would
#     it be worth using one? Use('Decoy', pos) makes a noise far away.

from descent import *

MARGIN = 1.3
SPARE = 300
HANDY = ['Repair Kit', 'Battery Cell', 'Keycard', 'EMP Charge']   # kept, not banked


def danger(my):
    """The nearest armed monster it has seen lately that it wouldn't beat."""
    for m in known_monsters(my, 40):
        t = threat(my, m)
        if not t.iWin and not t.harmless and t.reach < 40:
            return m
    return None


def bank_loot(my):
    """On a Station: banks its loot, but keeps the handy devices."""
    if not on_station(my):
        return None
    loot = sorted([i for i in loot_items(my) if i.name not in HANDY], key=lambda i: -i.stats.worth)
    return Send(loot[0].name) if loot else None


def fetch_handy(my):
    """Handy devices close by (on any level): it takes them."""
    robot = me(my)
    if len(robot.items) >= robot.stats.maxCarry:
        return None
    for item in items_here(my):
        if item.name in HANDY:
            return Take(item.name)
    for found in find_items(my, max_steps=10, affordable=True):
        if found.item.name in HANDY:
            return go_to(my, found.pos, found.item.name)
    return None


def run(my):
    action = gear_up(my) or fetch_gear(my) or bank_loot(my) or use_when_needed(my) or defend(my)
    if action:
        return action

    # Something it can't beat: get away from it, unless it's too fast to
    # outrun (then fight anyway: running only means being hit from behind).
    # A Sentry Turret never moves: fleeing it only walks back into its range
    # later. Keep moving instead (go_to keeps out of its reach where it can).
    bad = danger(my)
    if bad and not bad.stationary:
        faster = not bad.stationary and bad.stats.bulk < me(my).stats.bulk
        if faster and can_hit(my, bad.pos):
            return Attack(bad.pos)
        away = flee(my, bad)
        if away and not faster:
            return away

    # Heard something, or just hit: look around (once).
    hit = me(my).lastHit
    just_hit = hit is not None and hit.time - my.gameTime < 30
    if (len(heard(my, 40)) > 0 or just_hit) and my.lastScanTime != my.gameTime:
        look = look_around(my, 20)
        if look:
            return look

    charge = recharge(my)
    if charge:
        return charge

    # Handy devices close by, on any level, while it can afford them.
    if not should_move_on(my, MARGIN, SPARE):
        handy = fetch_handy(my)
        if handy:
            return handy

    # Collect on Station levels while it can afford to (Lesson 4).
    if my.nextStation == my.depth and not should_move_on(my, MARGIN, SPARE):
        min_worth = 10 * my.drain
        work = pick_up_here(my, min_worth) or scan_when_useful(my) or open_vault(my)
        if work:
            return work
        best = best_item(my, min_worth=min_worth, affordable=True)
        if best:
            return go_to(my, best.pos, best.item.name)
        edge = explore_target(my)
        if edge and can_afford(my, edge, 0, MARGIN, SPARE):
            return go_to(my, edge, 'explore')
    return head_down(my)
