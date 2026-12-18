# Diver: a sample robot that goes for depth (Python).
#
# @name Diver (Python)
# @description Heads straight for each shaft. On Station levels it scans
#   once where it lands and grabs any loot it can afford on the way to the
#   Station, where it banks it.
# @designer Descent samples
# @version 2.0
# @colour vermilion
#
# What it does, in order:
#   1. Equips its Scanner, Armor and Blaster.
#   2. On a Station: banks its loot, then charges up to full.
#   3. Fires at monsters it would beat; runs from slower ones it wouldn't.
#   4. On a Station level, before banking: scans once where it lands, picks
#      up anything here, and fetches loot it can afford.
#   5. Otherwise heads for the Station or the shaft.
#
# TRY THIS
#   - Make it grab loot on every level. Does it bank more, or run flat
#     sooner?
#   - It never scans on ordinary levels, so it only learns of a monster when
#     it's hit. Would look_around(my, 100) keep it alive longer?

from descent import *


def run(my):
    action = gear_up(my) or fetch_gear(my) or bank(my) or defend(my)
    if action:
        return action
    for m in known_monsters(my, 30):
        t = threat(my, m)
        slower = m.stationary or m.stats.bulk >= me(my).stats.bulk
        if not t.iWin and not t.harmless and slower and t.reach < 30:
            away = flee(my, m)
            if away:
                return away
    charge = recharge(my)
    if charge:
        return charge

    if my.nextStation == my.depth:
        take = pick_up_here(my)
        if take:
            return take
        if here(my) == my.landing:
            scan = scan_when_useful(my)
            if scan:
                return scan
        best = best_item(my, affordable=True)
        if best:
            return go_to(my, best.pos, best.item.name)
    return head_down(my)
