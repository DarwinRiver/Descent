# Sneak: a sample robot that avoids fights.
#
# @name Sneak
# @description Never starts a fight. It keeps quiet near monsters, throws
#   Decoys to draw them off, and slips down each shaft. It banks on Station
#   levels and charges up, like the others.
# @designer Descent samples
# @version 1.0
# @colour indigo
#
# What it does, in order:
#   1. Equips its Scanner, Armor, a Muffler (moves make half the noise) and
#      the best shield it has.
#   2. On a Station: banks its loot, then charges up to full.
#   3. A monster close by that could hurt it: throws a Decoy past it if it
#      has one, otherwise backs off. It only shoots a monster too fast to
#      outrun that it would beat, or when it's cornered, or when a monster
#      blocks its way (a Warden on the shaft, a turret in a corridor).
#   4. It scans only when it has heard nothing lately: a scan is loud.
#   5. Otherwise heads for the Station or the shaft, picking up Decoys,
#      Mufflers, Repair Kits and shields on the way.
#
# TRY THIS
#   - Race it against Delver on the same seed: which one goes deeper, and
#     which banks more?
#   - Let it fight monsters it would beat (defend(my)): does it get
#     deeper, or does the noise bring more monsters?
#   - Throw Decoys behind itself instead of past the monster.

import math
from descent import *

WANTED = ['Decoy', 'Muffler', 'Repair Kit', 'Battery Cell', 'Kinetic Shield', 'Thermal Shield', 'EM Shield']
SHIELDS = ['Kinetic Shield', 'Thermal Shield', 'EM Shield']


def closest(my):
    """The armed monster closest to it that it has seen lately."""
    for m in known_monsters(my, 30):
        if not threat(my, m).harmless and m.distance <= 7:
            return m
    return None


def decoy_spot(my, m):
    """A spot to throw a Decoy to: within reach, on the far side of the monster."""
    at = here(my)
    dx, dy = m.pos.x - at.x, m.pos.y - at.y
    length = max(1, math.hypot(dx, dy))
    for r in range(my.rules.decoyRange, 2, -1):
        x = math.floor(at.x + dx / length * r + 0.5)
        y = math.floor(at.y + dy / length * r + 0.5)
        if can_walk(my, x, y):
            return Pos(x, y)
    return None


def clear_the_way(my, action):
    """A move into a monster's tile can't happen: the way is blocked, so it
    shoots its way through."""
    if not action or action.command != 'move':
        return action
    for m in known_monsters(my, 3):
        if same_place(m.pos, action.target) and can_hit(my, m.pos):
            return Attack(m.pos)
    return action


def run(my):
    return clear_the_way(my, plan(my))


def plan(my):
    action = gear_up(my, ['Scanner', 'Capacitor', 'Armor', 'Blaster', 'Muffler'] + SHIELDS) or fetch_gear(my) or bank(my) or use_when_needed(my)
    if action:
        return action

    m = closest(my)
    if m:
        # Faster than it and weak: running is no use, so it shoots.
        t = threat(my, m)
        faster = not m.stationary and m.stats.bulk < me(my).stats.bulk
        if faster and t.iWin and can_hit(my, m.pos):
            return Attack(m.pos)
        if item_named(my, 'Decoy') and m.distance >= 3 and not m.stationary:
            spot = decoy_spot(my, m)
            if spot:
                return Use('Decoy', spot)
        away = flee(my, m)
        # Cornered: shoot.
        if not away and can_hit(my, m.pos):
            return Attack(m.pos)
        if away and not m.stationary:
            return away

    charge = recharge(my)
    if charge:
        return charge

    # Useful things lying close by.
    robot = me(my)
    if len(robot.items) < robot.stats.maxCarry:
        for item in items_here(my):
            if item.name in WANTED:
                return Take(item.name)
        for found in find_items(my, max_steps=8, affordable=True):
            if found.item.name in WANTED:
                return go_to(my, found.pos, found.item.name)

    # On a Station level, bank what it finds on the way.
    if my.nextStation == my.depth:
        take = pick_up_here(my)
        if take:
            return take
        best = best_item(my, affordable=True, max_steps=12)
        if best:
            return go_to(my, best.pos, best.item.name)

    # Quiet: no scanning while it can hear monsters.
    # (head_down would scan to look for the way.)
    goal = my.station if my.nextStation == my.depth else my.shaft
    if goal is None and len(heard(my, 60)) > 0:
        edge = explore_target(my)
        if edge:
            return go_to(my, edge, 'quietly')
    return head_down(my)
