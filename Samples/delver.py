# Delver: a sample robot that dives, survives, and searches each Station level (Python).
#
# @name Delver (Python)
# @description Dives through ordinary levels. On each Station level it
#   scans, collects the best loot it can afford, banks it at the Station,
#   recharges and repairs, and dives on. It fights the monsters it can beat
#   and keeps away from the rest. It keeps Repair Kits and Battery Cells
#   for the way down, and opens vaults on Station levels.
# @designer Descent samples
# @version 3.0
# @colour teal
#
# Why collect only on Station levels? Every item it carries makes each step
# cost more energy, and makes it slower in a fight, on every level until
# it's banked. Loot picked up on a Station level is banked a few steps later.
#
# What it does, in order:
#   1. Equips what it has (a Railgun, if it finds one).
#   2. On a Station: banks its loot (but keeps its Repair Kits and such).
#   3. Uses a Repair Kit at half armor, a Battery Cell when it's short of
#      energy for the next Station, an EMP Charge when monsters crowd it.
#   4. Fires at any monster it has seen lately that it would beat.
#   5. Gets away from monsters it wouldn't beat (but fights back against
#      ones too fast to outrun).
#   6. Scans when it hears something, or has just been hit.
#   7. On a Station: charges up to full (that repairs its armor too).
#   8. Picks up handy devices close by, on any level.
#   9. On a Station level, while it can afford to: collects loot, and
#      opens the vault if it has a Keycard.
#  10. Otherwise heads on: to the Station, or down the shaft.
#
# TRY THIS
#   - MARGIN and SPARE decide how careful it is with energy.
#   - LISTEN: how recent a noise must be to make it scan. Scans make noise
#     too, and Rust Hounds hunt by sound.
#   - Equip a Thermal Shield against Sentry Turrets: which item would you
#     give up for it? (4 can be equipped.)

from descent import *

MARGIN = 1.3         # plan for this many times the energy it expects to need
SPARE = 300          # and keep this much on top
MIN_WORTH = 10       # skip loot worth less than this (times the depth's drain)
LISTEN = 40          # scan when it has heard a noise in the last this many ticks
HANDY = ['Repair Kit', 'Battery Cell', 'Keycard', 'EMP Charge']   # kept, not banked


def danger(my):
    for m in known_monsters(my, 40):
        t = threat(my, m)
        if not t.iWin and not t.harmless and t.reach < 40:
            return m
    return None


def bank_loot(my):
    if not on_station(my):
        return None
    loot = sorted([i for i in loot_items(my) if i.name not in HANDY], key=lambda i: -i.stats.worth)
    return Send(loot[0].name) if loot else None


def fetch_handy(my):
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

    hit = me(my).lastHit
    just_hit = hit is not None and hit.time - my.gameTime < 30
    if (len(heard(my, LISTEN)) > 0 or just_hit) and my.lastScanTime != my.gameTime:
        look = look_around(my, 20)
        if look:
            return look

    charge = recharge(my)
    if charge:
        return charge

    if not should_move_on(my, MARGIN, SPARE):
        handy = fetch_handy(my)
        if handy:
            return handy

    if my.nextStation == my.depth and not should_move_on(my, MARGIN, SPARE):
        min_worth = MIN_WORTH * my.drain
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
