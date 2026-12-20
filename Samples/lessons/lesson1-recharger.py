# Lesson 1: Recharger
#
# @name Lesson 1: Recharger
# @description Visits the Station on Depth 3 and every 5th level, and
#   charges up there, so it can keep going down much further.
# @designer Descent lessons
# @version 1.0
# @colour teal
#
# Depth 3 and every 5th level (5, 10, 15...) have a Station ◆. Standing on it, the robot
# charges its battery. my.station is where it is, once it has found it
# (None until then, and on other levels), and
# my.nextStation is the depth of the next Station the robot hasn't visited
# yet: when it equals my.depth, this level's Station is still to visit.
#
# A Station holds one full battery for your robot on each level
# (my.stationCharge): one full charge, not coming back again and again.
#
# TRY THIS
#   - Delete step 1 (the Wait) so it never charges. Where does it run flat now?
#     Compare with Lesson 0.
#   - Charge only to half: my.energy < my.maxEnergy / 2. On which seeds does
#     that cost it a level, and why only on some?
#   - Its battery holds 4500, and the Stations on Depth 5 and 10 are five
#     levels apart: where does it run flat? (my.maxEnergy)
#   - It walks past the Capacitor lying on Depth 5. Lesson 2 takes it.

from descent import *


def run(my):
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
