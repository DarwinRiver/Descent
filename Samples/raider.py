# Raider
#
# @name Raider
# @description Lesson 7's trader, for shared dungeons: it watches for the other
#   robots, and with rivals on it shoots one carrying loot when it would win
#   the fight. What a destroyed robot carried stays where it fell, for the
#   taking.
# @designer Descent samples
# @version 1.0
# @colour red
#
# In a shared dungeon (my.shared), every robot plays the same levels at
# once. other_robots(...) lists the ones you've seen on this level, nearest
# first, with their stats and how much loot they carry. With rivals on
# (my.rivals), Attack hits robots as it hits monsters.
#
# TRY THIS: race it against Lesson 7 in a shared dungeon with rivals on, then
# with rivals off. Which does better, and why?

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


def raid(my):
    if not my.rivals:
        return None
    for r in other_robots(my, 20):
        if r.loot == 0:
            continue
        if duel(my, r).iWin and can_hit(my, r.pos):
            return Attack(r.pos)
    return None


def run(my):
    action = gear_up(my) or bank_loot(my) or use_when_needed(my) or defend(my) or raid(my)
    if action:
        return action

    # Something it can't beat: get away from it, unless it's too fast to
    # outrun (then fight anyway: running only means being hit from behind).
    bad = danger(my)
    if bad:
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
