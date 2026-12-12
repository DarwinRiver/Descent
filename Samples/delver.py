# Delver: a sample robot that dives, and searches each Station level (Python).
#
# @name Delver (Python)
# @description Dives through ordinary levels. On each Station level it
#   scans, collects the best loot it can afford, banks it at the Station,
#   recharges, and dives on.
# @designer Descent samples
# @version 1.1
# @colour teal
#
# Why only on Station levels? Every item it carries makes each step cost
# more energy, on every level until it's banked, and deeper levels drain
# more (depth pressure). Loot picked up on a Station level is banked a few
# steps later, so it costs almost nothing to carry.
#
# What it does, in order:
#   1. Equips its Scanner, Armor and Blaster.
#   2. On a Station: banks its loot, then charges up to full.
#   3. On a Station level it hasn't banked on yet, while it can afford to:
#      picks up loot here, scans new ground, fetches the best loot it knows
#      of, and explores.
#   4. Otherwise heads on: to the Station, or down the shaft.
#
# TRY THIS
#   - COLLECT_BEFORE = 1 also collects on the level above each Station.
#     Does the extra loot pay for carrying it one level further?
#   - MARGIN and SPARE decide how careful it is with energy.
#   - MIN_WORTH skips cheap loot (it's multiplied by the depth's drain, so
#     it rises as loot gets more valuable deeper down).
#   - There are no monsters yet, but it carries its Blaster and Armor
#     everywhere (bulk 4 on every step). What if it dropped them?

from descent import *

COLLECT_BEFORE = 0   # collect on levels this many above a Station, and on the Station level
MARGIN = 1.3         # plan for this many times the energy it expects to need
SPARE = 300          # and keep this much on top
MIN_WORTH = 10


def run(my):
    action = gear_up(my) or bank(my) or recharge(my)
    if action:
        return action

    collecting = my.nextStation - my.depth <= COLLECT_BEFORE
    if collecting:
        min_worth = MIN_WORTH * my.drain
        take = pick_up_here(my, min_worth)
        if take:
            return take
        if not should_move_on(my, MARGIN, SPARE):
            scan = scan_when_useful(my)
            if scan:
                return scan
            best = best_item(my, min_worth=min_worth, affordable=True)
            if best:
                return go_to(my, best.pos, best.item.name)
            edge = explore_target(my)
            if edge and can_afford(my, edge, 0, MARGIN, SPARE):
                return go_to(my, edge, 'explore')
    return head_down(my)
