# Lesson 3: Trader
#
# @name Lesson 3: Trader
# @description Lesson 2, and it trades: on a Shop level it collects loot,
#   sells it, and buys Battery Cells to get past the long gaps between
#   Stations.
# @designer Descent lessons
# @version 1.0
# @colour teal
#
# Past Depth 10 the Stations are too far apart for one battery. The first
# Shop is on Depth 9; after that, one level in each stretch of five
# (Depth 12-14, 17-19, ...) has one. Like the Station, the robot has to find it:
#   my.hasShop                   this level has a Shop
#   my.shop                      where it is, once seen (None until then)
#   my.stock                     its price list: name, price, count
#   my.credits                   what it has to spend
# On the Shop:
#   Sell('Ruby')                 sells a carried item for half its worth
#   Buy('Battery Cell')          buys from the price list
#   Use('Battery Cell')          later: adds energy, even beyond a Station
# Loot it still carries at a Station can be sent up to base: Send(name).
# Banked loot is the score's wealth; credits don't count.
#
# New helpers:
#   pick_up_here(my)                 the best item on this tile
#   best_item(my, max_steps=15)      the best loot it knows, close by
#   visit_shop(my, keep, wants, up_to)  sells loot (except keep), buys up to
#                                    up_to of each of wants
#   use_when_needed(my)              uses a Battery Cell when it's low
#   loot_items(my)                   carried items that aren't equipped
#
# TRY THIS
#   - Buy 1 Battery Cell, or 6, instead of 3: how deep does it get, and
#     how much does it bank?
#   - Collect on every level, not only Shop levels. Deeper, or flat sooner?
#   - It sells all its loot, so it banks nothing: its score is depth alone.
#     Set BANK_BEST = 1: it keeps its most valuable item instead of selling
#     it, and banks it at the next Station. Does the score go up, or does the
#     weight cost depth? (Adding a name to HANDY won't do it: HANDY items are
#     never sold, but never banked either.)

from descent import *

HANDY = ['Battery Cell']      # kept for the robot's own use: never sold or banked
BANK_BEST = 0                 # how many of its most valuable loot items to keep from the Shop, to bank at the next Station


def keep_list(my):
    """What not to sell: HANDY, and its BANK_BEST most valuable loot items."""
    loot = [i for i in loot_items(my) if i.name not in HANDY]
    loot.sort(key=lambda i: -i.stats.worth)
    return HANDY + [i.name for i in loot[:BANK_BEST]]


def bank_loot(my):
    """On a Station: sends its loot up to base, best first, keeping HANDY items."""
    if not on_station(my):
        return None
    loot = [i for i in loot_items(my) if i.name not in HANDY]
    loot.sort(key=lambda i: -i.stats.worth)
    return Send(loot[0].name) if loot else None


def run(my):
    # 1. Gear (Lesson 2), Battery Cells when low, banking at Stations.
    action = gear_up(my) or fetch_gear(my) or use_when_needed(my) or bank_loot(my)
    if action:
        return action

    # 2. Charge at Stations (Lesson 1).
    if on_station(my) and my.energy < my.maxEnergy and my.stationCharge > 0:
        return Wait(100)

    # 3. A Shop level: find the Shop, trade, and collect loot to sell.
    if my.hasShop:
        if my.shop is None:
            return explore(my)
        trade = visit_shop(my, keep_list(my), ['Battery Cell'], 3)
        if trade:
            return trade
        take = pick_up_here(my)
        if take:
            return take
        best = best_item(my, max_steps=15)
        if best:
            return go_to(my, best.pos, best.item.name)

    # 4. Down.
    return head_down(my)
