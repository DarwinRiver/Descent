# Delver: a sample robot that dives, survives, and searches each Station level (Python).
#
# @name Delver (Python)
# @description Dives through ordinary levels. On each Station level it
#   scans, collects the best loot it can afford, banks it at the Station,
#   recharges and repairs, and dives on. It fights the monsters it can beat
#   and keeps away from the rest.
# @designer Descent samples
# @version 2.0
# @colour teal
#
# Why collect only on Station levels? Every item it carries makes each step
# cost more energy, and makes it slower in a fight, on every level until
# it's banked. Loot picked up on a Station level is banked a few steps later.
#
# What it does, in order:
#   1. Equips what it has (a Railgun, if it finds one).
#   2. On a Station: banks its loot.
#   3. Fires at any monster it has seen lately that it would beat.
#   4. Gets away from monsters it wouldn't beat (but fights back against
#      ones too fast to outrun).
#   5. Scans when it hears something, or has just been hit.
#   6. On a Station: charges up to full (that repairs its armor too).
#   7. On a Station level, while it can afford to: collects loot.
#   8. Otherwise heads on: to the Station, or down the shaft.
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


def danger(my):
    for m in known_monsters(my, 40):
        t = threat(my, m)
        if not t.iWin and not t.harmless and t.reach < 40:
            return m
    return None


def run(my):
    action = gear_up(my) or bank(my) or defend(my)
    if action:
        return action

    bad = danger(my)
    if bad:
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

    if my.nextStation == my.depth and not should_move_on(my, MARGIN, SPARE):
        min_worth = MIN_WORTH * my.drain
        work = pick_up_here(my, min_worth) or scan_when_useful(my)
        if work:
            return work
        best = best_item(my, min_worth=min_worth, affordable=True)
        if best:
            return go_to(my, best.pos, best.item.name)
        edge = explore_target(my)
        if edge and can_afford(my, edge, 0, MARGIN, SPARE):
            return go_to(my, edge, 'explore')
    return head_down(my)
