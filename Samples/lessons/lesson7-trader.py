# Lesson 7: Trader
#
# @name Lesson 7: Trader
# @description Lesson 6, and it trades at Shops: on a Shop level it collects
#   loot like on a Station level, sells it at the Shop, and buys Repair Kits
#   and Battery Cells to keep going deeper.
# @designer Descent lessons
# @version 1.0
# @colour teal
#
# The first Shop is on Depth 9; after that, one level in each stretch of five
# (Depth 12-14, 17-19, ...) has a Shop.
# Like the Station, the robot has to find it. Once it has seen it:
#   my.shop                      where it is (None until then, and on other levels)
#   my.stock                     its price list: [{ name, price, count }]
#   my.credits                   what it has to spend
# On the Shop:
#   Sell('Ruby')             sells a carried item for half its worth
#   Buy('Repair Kit')        buys from the price list
# Shops pay half of what an item is worth and charge more than it's worth,
# and credits don't count in the score. A Shop is for loot that would never
# reach a Station: turn it into what keeps the robot going.
# Helpers:
#   visit_shop(my, keep, wants)      goes to the Shop if it's worth it, sells
#                                    loot (except keep), buys from wants
#   sell_loot(my, keep), shop_pick(my, wants), offer(my, name),
#   sell_price(my, item), on_shop(my)
#
# TRY THIS
#   - Buy a Railgun when the Shop has one and there's credit to spare: does
#     it get past the Sentry Turrets more often?
#   - Collect on the levels just before a Shop too, and sell it all there.
#   - Should it keep its credits for a later Shop, where kits cost more but
#     it needs them more?

from descent import *

MARGIN = 1.3
SPARE = 300
HANDY = ['Repair Kit', 'Battery Cell', 'Keycard', 'EMP Charge']   # kept, not banked


def danger(my):
    """The nearest armed monster it has seen lately that it wouldn't beat."""
    for m in known_monsters(my, 40):
        t = threat(my, m)
        if not t.iWin and not t.harmless and t.reach < 40:
            return m
    return None


def bank_loot(my):
    """On a Station: banks its loot, but keeps the handy devices."""
    if not on_station(my):
        return None
    loot = sorted([i for i in loot_items(my) if i.name not in HANDY], key=lambda i: -i.stats.worth)
    return Send(loot[0].name) if loot else None


def fetch_handy(my):
    """Handy devices close by (on any level): it takes them."""
    robot = me(my)
    if len(robot.items) >= robot.stats.maxCarry:
        return None
    for item in items_here(my):
        if item.name in HANDY:
            return Take(item.name)
    for found in find_items(my, max_steps=10, affordable=True):
        if found.item.name in HANDY:
            return go_to(my, found.pos, found.item.name)
    return None


def run(my):
    action = gear_up(my) or fetch_gear(my) or bank_loot(my) or use_when_needed(my) or defend(my)
    if action:
        return action

    # Something it can't beat: get away from it, unless it's too fast to
    # outrun (then fight anyway: running only means being hit from behind).
    # A Sentry Turret never moves: fleeing it only walks back into its range
    # later. Keep moving instead (go_to keeps out of its reach where it can).
    bad = danger(my)
    if bad and not bad.stationary:
        faster = not bad.stationary and bad.stats.bulk < me(my).stats.bulk
        if faster and can_hit(my, bad.pos):
            return Attack(bad.pos)
        away = flee(my, bad)
        if away and not faster:
            return away

    # Heard something, or just hit: look around (once).
    hit = me(my).lastHit
    just_hit = hit is not None and hit.time - my.gameTime < 30
    if (len(heard(my, 40)) > 0 or just_hit) and my.lastScanTime != my.gameTime:
        look = look_around(my, 20)
        if look:
            return look

    charge = recharge(my)
    if charge:
        return charge

    # Handy devices close by, on any level, while it can afford them.
    if not should_move_on(my, MARGIN, SPARE):
        handy = fetch_handy(my)
        if handy:
            return handy

    # Trade at the Shop: sell loot, buy Repair Kits and Battery Cells.
    trade = visit_shop(my, HANDY, ['Repair Kit', 'Battery Cell'], 2)
    if trade:
        return trade

    # Collect on Station and Shop levels while it can afford to (Lesson 4):
    # loot found here is banked or sold a few steps later.
    trade_level = my.nextStation == my.depth or my.shop is not None
    if trade_level and not should_move_on(my, MARGIN, SPARE):
        min_worth = 10 * my.drain
        work = pick_up_here(my, min_worth) or scan_when_useful(my) or open_vault(my)
        if work:
            return work
        best = best_item(my, min_worth=min_worth, affordable=True)
        if best:
            return go_to(my, best.pos, best.item.name)
        edge = explore_target(my)
        if edge and can_afford(my, edge, 0, MARGIN, SPARE):
            return go_to(my, edge, 'explore')
    return head_down(my)
