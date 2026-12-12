# First Steps: the simplest robot that gets anywhere (Python).
#
# @name First Steps (Python)
# @description Equips its Scanner, walks to each Station and charges up,
#   and goes down every shaft. It never picks anything up.
# @designer Descent samples
# @version 1.0
# @colour gold
#
# The game calls run(my) every turn. my is everything the robot knows; run
# returns one action. The Landing's survey plate tells it where the shaft
# (my.shaft) and the Station (my.station) are.
#
# TRY THIS
#   - Make it pick up anything it walks over: return Take(name) when
#     items_here(my) isn't empty. Does carrying loot slow it down?
#   - Bank what it carries at each Station: Send(name) while on one.

from descent import *


def run(my):
    # 1. Equip the Scanner (the starting kit isn't equipped).
    scanner = item_named(my, 'Scanner')
    if not scanner.isEquipped:
        return Equip('Scanner')

    # 2. On a Station: wait there until the battery is full.
    if on_station(my) and my.energy < my.maxEnergy:
        return Wait(100)

    # 3. Where to: this level's Station, if it has one we haven't been to,
    #    else the shaft.
    target = my.shaft
    if my.nextStation == my.depth:
        target = my.station

    # 4. On the shaft: go down. Otherwise take the next step there.
    if here(my) == my.shaft and target == my.shaft:
        return Descend()
    route = find_path(my, target)
    return Move(route[0])
