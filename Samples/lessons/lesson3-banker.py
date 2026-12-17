# Lesson 3: Banker
#
# @name Lesson 3: Banker
# @description Collects loot on Station levels and sends it up to its vault
#   from the Station, where it counts as wealth for good.
# @designer Descent lessons
# @version 1.0
# @colour violet
# @dungeon calm
#
# It plays in a calm dungeon (no monsters or traps), like Lessons 0-4.
#
# Standing on a Station, Send(name) sends an item up the cargo lift to the
# robot's vault. Banked loot counts for the score even if the robot is lost
# later. Loot still carried when the expedition ends counts for nothing.
#
# New helpers (each returns an action, or None when it doesn't apply, so
# they chain with or):
#   bank(my)      on a Station with loot: sends the best piece up
#   recharge(my)  on a Station: waits there until the battery is full
#
# Lesson 2 showed that loot carried from level to level costs a lot of
# energy. So this robot only collects on Station levels, where
# my.nextStation == my.depth: loot picked up there is banked a few steps
# later. On other levels it heads straight down.
#
# The score is banked wealth + 10 × depth². Depth counts a lot, so loot is
# only worth carrying if it doesn't cost too many levels.
#
# TRY THIS
#   - Collect only items worth at least 20: pick_up_here(my, 20) and
#     best_item(my, max_steps=12, min_worth=20).
#   - max_steps=30 finds more loot. Does it run flat sooner?
#   - Watch a Station level deep down, where it arrives with little energy:
#     it collects anyway, and runs flat. Lesson 4 fixes that.

from descent import *


def run(my):
    action = gear_up(my) or bank(my) or recharge(my)
    if action:
        return action

    # A Station level whose Station we haven't reached yet: collect on the way.
    if my.nextStation == my.depth:
        work = pick_up_here(my) or scan_when_useful(my)
        if work:
            return work

        best = best_item(my, max_steps=12)
        if best:
            return go_to(my, best.pos, best.item.name)

    return head_down(my)
