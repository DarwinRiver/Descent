# First Steps: the simplest robot that gets anywhere (Python).
#
# @name First Steps (Python)
# @description Walks to each Station and charges up,
#   and goes down every shaft. It never picks anything up.
# @designer Descent samples
# @version 1.0
# @colour gold
#
# The game calls run(my) every turn. my is everything the robot knows; run
# returns one action. It explores each level until it has seen the shaft
# (my.shaft) and, on every 5th level, the Station (my.station).
#
# TRY THIS
#   - Make it pick up anything it walks over: return Take(name) when
#     items_here(my) isn't empty. Does carrying loot slow it down?
#   - Bank what it carries at each Station: Send(name) while on one.

from descent import *


def run(my):
    # 0. Pick up and equip the supply cache on Depth 6 (Blaster, Armor, Kinetic Shield),
    #    and shoot back at monsters it would beat (they don't step aside).
    gear = gear_up(my) or fetch_gear(my) or defend(my)
    if gear:
        return gear

    # 1. On a Station with the battery not full, and charge left in the Station: wait there to charge.
    if on_station(my) and my.energy < my.maxEnergy and my.stationCharge > 0:
        return Wait(100)

    # 2. This level has a Station we haven't visited: find it and go there.
    if my.nextStation == my.depth:
        if my.station is None:
            return explore(my)
        return go_to(my, my.station, 'Station')

    # 3. Otherwise: find the shaft, go there, and down.
    if my.shaft is None:
        return explore(my)
    if here(my) == my.shaft:
        return Descend()
    return go_to(my, my.shaft, 'down')
