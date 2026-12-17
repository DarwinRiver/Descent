# Lesson 1: Recharger
#
# @name Lesson 1: Recharger
# @description Visits the Station on every 5th level and charges up there,
#   so it can keep going down much further.
# @designer Descent lessons
# @version 1.0
# @colour teal
# @dungeon calm
#
# It plays in a calm dungeon (no monsters or traps), like Lessons 0-4.
#
# Every 5th level (5, 10, 15...) has a Station ◆. Standing on it, the robot
# charges its battery. my.station is where it is (None on other levels), and
# my.nextStation is the depth of the next Station the robot hasn't visited
# yet: when it equals my.depth, this level's Station is still to visit.
#
# TRY THIS
#   - Wait(100) waits 100 ticks. What happens with Wait(10), or Wait(500)?
#   - The deeper it goes, the faster its battery drains (depth pressure:
#     my.drain). Watch the Station levels: how much does it need to charge
#     each time?
#   - It doesn't pick anything up yet. Lesson 2 does.

from descent import *


def run(my):
    # 1. On a Station with the battery not full: wait there to charge.
    if on_station(my) and my.energy < my.maxEnergy:
        return Wait(100)

    # 2. Where to go: this level's Station if we still have to visit it,
    #    else the shaft.
    target = my.shaft
    if my.nextStation == my.depth:
        target = my.station

    # 3. On the shaft (and done with the Station): down we go.
    if here(my) == my.shaft and target == my.shaft:
        return Descend()

    # 4. One step towards the target.
    show(target, 'down' if target == my.shaft else 'Station')
    return Move(find_path(my, target)[0])
