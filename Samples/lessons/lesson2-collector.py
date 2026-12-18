# Lesson 2: Collector
#
# @name Lesson 2: Collector
# @description Scans each level as it lands and picks up loot near its way
#   down, then charges at Stations as before.
# @designer Descent lessons
# @version 1.0
# @colour gold
# @dungeon calm
#
# It plays in a calm dungeon (no monsters or traps), like Lessons 0-4.
#
# Exploring charts each level's layout and shows its loot: the robot scans
# with its Scanner (Scan(), 5 extra energy) to see what's in range. What it has
# seen is in my.itemMap[x][y].
#
# Gear. The robot starts with only a Scanner. On Depth 2 a supply cache
# (Blaster, Armor, Kinetic Shield) lies in the Landing room. Getting gear
# takes three steps: find it (Scan), take it (Take(name) on its tile) and
# equip it (Equip(name)). Carried gear does nothing until it's equipped.
# Monsters arrive on Depth 3 in a normal dungeon, so a robot that skips the
# cache meets them unarmed.
#
# New helpers:
#   fetch_gear(my)         walks to the cache items it has seen and takes
#                          them (a turn each)
#   gear_up(my)            equips the gear it carries: Armor, Blaster,
#                          Railgun, Kinetic Shield (a turn each)
#   scan_when_useful(my)   scans if there's new ground in range
#   pick_up_here(my)       takes the best item on this tile
#   best_item(my, max_steps=12)  the best loot within 12 steps: it has
#                          pos, item, steps and value, or it's None
#   go_to(my, pos, note)   one step towards pos (and shows the plan)
#   head_down(my)          to the Station (if this level has one to visit)
#                          or the shaft, and down it
#
# But watch the "Carrying" number: loot only counts when it's banked at a
# Station (lesson 3), and every item makes each step slower and costlier.
#
# TRY THIS
#   - Switch the Dungeon to Normal (monsters arrive on Depth 3) and race it.
#     Then delete gear_up(my) so it carries its gear without equipping it:
#     what ends every run now, and where? Put it back, and add defend(my) or
#     in front of it (Lesson 5) so it shoots back: how deep now? (It also
#     picks up the cache as loot, so deleting only fetch_gear changes little
#     here: robots that don't collect need it.)
#   - Change max_steps. With 0 it only takes what it finds underfoot: does it
#     get deeper? (It only knows the loot it has scanned, so 30 changes
#     nothing: nothing it knows is more than about 12 steps away.)
#   - Compare its depth with Lesson 1's on the same seed (add both robots).

from descent import *


def run(my):
    action = gear_up(my) or fetch_gear(my)
    if action:
        return action

    if on_station(my) and my.energy < my.maxEnergy:
        return Wait(100)

    take = pick_up_here(my)
    if take:
        return take

    scan = scan_when_useful(my)
    if scan:
        return scan

    best = best_item(my, max_steps=12)
    if best:
        return go_to(my, best.pos, best.item.name)

    return head_down(my)
