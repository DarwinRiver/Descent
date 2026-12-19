# Brawler: a sample robot that hunts monsters.
#
# @name Brawler
# @description Picks up the heaviest weapon and armor it finds and fights
#   every monster it would beat, Wardens included, for their loot and Warden
#   Cores. It repairs often and banks on Station levels.
# @designer Descent samples
# @version 1.0
# @colour red
#
# What it does, in order:
#   1. Equips its best weapon, its heaviest armor, a shield and its Scanner.
#   2. On a Station: banks its loot, then charges up to full.
#   3. Repairs when its armor is below two thirds.
#   4. Fights any monster it would beat; hunts one it has seen lately (up to
#      12 steps away), and picks up what it drops.
#   5. Runs from a monster it wouldn't beat, unless it's cornered.
#   6. Otherwise heads for the Station or the shaft, picking up weapons and
#      armor on the way.
#
# TRY THIS
#   - Count the Warden Cores it banks over 10 seeds (the recap lists the
#     Wardens it beat). Is hunting Wardens worth the risk?
#   - Make it hunt only on Station levels, where it can bank what it wins.
#   - Hunting is loud. Give it a Muffler: does it meet fewer monsters?

from descent import *

# Best first.
WEAPONS = ['Plasma Lance', 'Pulse Cannon', 'Railgun', 'Arc Welder', 'Blaster', 'Ion Gun']
ARMOR = ['Heavy Plating', 'Reactive Armor', 'Armor']
SHIELDS = ['Kinetic Shield', 'Thermal Shield', 'EM Shield']
WANTED = WEAPONS + ARMOR + ['Repair Kit', 'Battery Cell', 'Warden Core']


def best_of(my, names):
    """The best of these it carries (or None)."""
    for name in names:
        if item_named(my, name):
            return name
    return None


def arm(my):
    """Equips the best weapon and armor it carries, a shield and its Scanner."""
    items = me(my).items
    for name in [best_of(my, WEAPONS), best_of(my, ARMOR)]:
        if name is None or any(i.name == name and i.isEquipped for i in items):
            continue
        # Take off the weaker one of the same sort first.
        sort = WEAPONS if name in WEAPONS else ARMOR
        for i in items:
            if i.isEquipped and i.name in sort:
                return Unequip(i.name)
        return Equip(name)
    return gear_up(my, ['Scanner', 'Capacitor'] + SHIELDS)


def run(my):
    action = arm(my) or fetch_gear(my) or bank(my) or use_when_needed(my, repair_at=0.66)
    if action:
        return action

    # Fight what it would beat: shoot if it can, otherwise go after it.
    for m in known_monsters(my, 40):
        t = threat(my, m)
        if t.harmless or not t.iWin:
            continue
        if can_hit(my, m.pos):
            return Attack(m.pos)
        if walking_distance(my, m.pos) <= 12:
            return go_to(my, m.pos, 'hunting ' + m.name)
    # Run from what it wouldn't beat, unless cornered.
    for m in known_monsters(my, 30):
        t = threat(my, m)
        if t.harmless or t.iWin or t.reach > 30:
            continue
        away = None if m.stationary else flee(my, m)
        if away:
            return away
        if can_hit(my, m.pos) and t.reach == 0:
            return Attack(m.pos)

    charge = recharge(my)
    if charge:
        return charge

    # Spoils of battle, weapons and armor close by.
    robot = me(my)
    if len(robot.items) < robot.stats.maxCarry:
        here_now = items_here(my)
        take = next((i for i in here_now if i.name in WANTED), None)
        if take is None and my.nextStation == my.depth and len(here_now) > 0:
            take = here_now[0]
        if take:
            return Take(take.name)
        for found in find_items(my, max_steps=10, affordable=True):
            if found.item.name in WANTED:
                return go_to(my, found.pos, found.item.name)
    if my.nextStation == my.depth:
        scan = scan_when_useful(my)
        if scan:
            return scan
        best = best_item(my, affordable=True, max_steps=12)
        if best:
            return go_to(my, best.pos, best.item.name)
    return head_down(my)
