# Lesson 4: Budgeter
#
# @name Lesson 4: Budgeter
# @description Explores Station levels for loot, but only as far as its
#   battery allows: it always keeps enough to reach the next Station.
# @designer Descent lessons
# @version 1.0
# @colour vermilion
# @dungeon calm
#
# It plays in a calm dungeon (no monsters or traps), like Lessons 0-4.
#
# The robot can estimate its energy before it spends it:
#   energy_to_station(my)  about how much it takes to reach the next Station
#                          from here (through every level on the way)
#   can_afford(my, pos, extra_bulk, margin, spare)
#                          True if it can go to pos (picking up extra_bulk
#                          there) and still reach the next Station, with
#                          margin times the estimate plus spare to be safe
#   should_move_on(my, margin, spare)
#                          True when it's time to stop exploring
#   best_item(my, affordable=True)  only loot it can afford to fetch
#
# Loot gathered on a Station level is banked a few steps later, so it costs
# almost nothing to carry. That's where this robot collects; on other levels
# it heads straight down.
#
# TRY THIS
#   - MARGIN = 1.5 or 2.5: braver, or more careful? Run trials for each and
#     compare.
#   - COLLECT_BEFORE = 1 also collects on the level above each Station.
#   - Switch the Dungeon to Normal and race it again: monsters end most
#     of its expeditions within a few levels. Add fetch_gear(my) after
#     gear_up(my) (Lesson 2) so it arms itself on Depth 2, and defend(my) or
#     in front so it shoots back: how much deeper now? (Armed but never
#     shooting, it walks into the first monster in its way until its
#     program is stopped.) Lesson 5 deals with monsters properly. (In a calm dungeon the
#     gear is just weight, so this lesson leaves it.)

from descent import *

MARGIN = 2.0         # plan for this many times the energy it expects to need
SPARE = 300          # and keep this much on top
COLLECT_BEFORE = 0   # also collect this many levels above a Station


def run(my):
    action = gear_up(my) or bank(my) or recharge(my)
    if action:
        return action

    collecting = my.nextStation - my.depth <= COLLECT_BEFORE
    if collecting and not should_move_on(my, MARGIN, SPARE):
        min_worth = 10 * my.drain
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
