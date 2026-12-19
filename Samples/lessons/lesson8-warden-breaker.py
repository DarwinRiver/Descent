# Lesson 8: Warden-breaker
#
# @name Lesson 8: Warden-breaker
# @description Lesson 7, with a plan for the Wardens that guard the Drop
#   Shaft on Station levels: get ready at the Station, then fight only a
#   Warden it would beat, and slip past the rest.
# @designer Descent lessons
# @version 1.0
# @colour gold
#
# Every Station level from Depth 10 (10, 15, 20, ...) has a Warden by its Drop Shaft:
# The Foreman, The Teller, Crucible, The Archivist; from Depth 30, two of
# them. Read their programs in the Bestiary first.
#   my.wardens                   who guards this level (names), [] elsewhere
#   monster.warden               true for a Warden you can see
#   threat(my, monster)          .iWin says if you'd win a straight fight
# A Warden you beat drops a Warden Core (worth a lot) and a rare device. A
# Warden you can't beat doesn't have to be fought: the robot only has to
# reach the shaft and Descend, and a Warden's hits can't follow it down.
#
# Each Warden hits with one kind of attack (the Bestiary lists it), and a
# shield of that kind blocks most of it:
#   The Foreman    kinetic 2 (next to it)    a Kinetic Shield blocks 4
#   The Teller     EM 2, x2 in Water         an EM Shield blocks 3
#                  (in volleys of 3, then a pause: see the Bestiary)
#   Crucible       thermal 5 (next to it)    a Thermal Shield blocks 4
#   The Archivist  EM 3                      an EM Shield blocks 3
# EM hits also slow a robot down, unless it wears an EM Shield.
# A robot can equip 4 items, so when it has found another shield it swaps:
#   Unequip('Kinetic Shield'), then Equip('EM Shield')
#
# The plan, on a level with Wardens:
#   1. Before the shaft: Station first (bank, charge to full, repair), and
#      wear the shield for this level's Warden.
#   2. A Warden it would beat: fight it, for the Core.
#   3. A Warden it wouldn't beat: no trading shots. Head for the shaft and
#      Descend; if the shaft isn't found yet, keep away from the Warden.
#
# TRY THIS
#   - Add the shields to HANDY (+ SHIELDS) so it fetches and keeps a spare of
#     each. More Wardens beaten, or more runs stranded?
#   - Never swap shields (empty SHIELD_FOR): which Warden ends the runs now?
#   - WIN_MARGIN = 1 trusts duel() exactly: does it win more Warden Cores,
#     or lose more robots? Which Wardens does it beat?
#   - Skip the Station on Warden levels: how often does it still get past?
#   - Never fight a Warden (take out step 2 in warden_plan): does slipping past
#     work as well? How many Warden Cores does it give up?

from descent import *

MARGIN = 1.3
SPARE = 300
WIN_MARGIN = 1.5    # fights a Warden only if it would win in 2/3 of the time
READY_ARMOR = 1     # repairs to full before facing a Warden
SHIELDS = ['Kinetic Shield', 'Thermal Shield', 'EM Shield']
# Kept, not banked. Shields aren't on it: a spare of each one is heavy, and
# carrying them all ran the battery flat between Stations.
HANDY = ['Repair Kit', 'Battery Cell', 'Keycard', 'EMP Charge']
GEAR = ['Scanner', 'Armor', 'Blaster', 'Railgun']

# The shield to wear against each Warden (from the Bestiary).
SHIELD_FOR = {
    'The Foreman': 'Kinetic Shield',
    'The Teller': 'EM Shield',
    'Crucible': 'Thermal Shield',
    'The Archivist': 'EM Shield',
}

# Shields by attack kind: attack[0] kinetic, [1] thermal, [2] EM.
KIND_SHIELD = ['Kinetic Shield', 'Thermal Shield', 'EM Shield']



def wanted_shield(my):
    """The shield it wants on: the one for this level's Warden; otherwise the
    one that blocks the most of what the monsters it has seen lately hit with."""
    for name in my.wardens:
        if name in SHIELD_FOR:
            return SHIELD_FOR[name]
    total = [0, 0, 0]
    for m in known_monsters(my, 200):
        for k in range(3):
            total[k] += m.stats.attack[k]
    k = total.index(max(total))
    return KIND_SHIELD[k] if total[k] > 0 else None


def has_shield(my, name):
    """Does it carry one of these already? (One of each kind is enough.)"""
    return any(i.name == name for i in me(my).items)


def swap_shield(my):
    """Swaps to the wanted shield, if it carries one."""
    want = wanted_shield(my)
    if want is None:
        return None
    items = me(my).items
    if not any(i.name == want for i in items):
        return None
    if any(i.name == want and i.isEquipped for i in items):
        return None
    for i in items:
        if i.isEquipped and i.name in SHIELDS:
            return Unequip(i.name)
    return Equip(want)


def danger(my):
    """The nearest armed monster it has seen lately that it wouldn't beat."""
    for m in known_monsters(my, 40):
        if m.warden:
            continue                    # warden_plan deals with Wardens
        t = threat(my, m)
        if not t.iWin and not t.harmless and t.reach < 40:
            return m
    return None


def bank_loot(my):
    """On a Station: banks its loot, but keeps the handy devices."""
    if not on_station(my):
        return None
    kept, loot = [], []
    for item in loot_items(my):
        spare_shield = item.name in SHIELDS and item.name in kept
        if item.name in HANDY and not spare_shield:
            kept.append(item.name)
        else:
            loot.append(item)
    loot.sort(key=lambda i: -i.stats.worth)
    return Send(loot[0].name) if loot else None


def fetch_handy(my):
    """Handy devices close by (on any level): it takes them."""
    robot = me(my)
    if len(robot.items) >= robot.stats.maxCarry:
        return None

    def wanted(name):
        return name in HANDY and not (name in SHIELDS and has_shield(my, name))

    for item in items_here(my):
        if wanted(item.name):
            return Take(item.name)
    for found in find_items(my, max_steps=10, affordable=True):
        if wanted(found.item.name):
            return go_to(my, found.pos, found.item.name)
    return None


def wardens_seen(my):
    """Wardens it has seen lately on this level."""
    return [m for m in known_monsters(my, 60) if m.warden]


def beats(my, warden):
    """Would it beat this Warden, with time to spare? duel() assumes both stand
    still and trade shots; Water, EM slowing and the Foreman's Rust Mites make
    the real fight harder, so it wants a margin."""
    t = threat(my, warden)
    return t.myTicks * WIN_MARGIN < t.theirTicks


def warden_plan(my):
    """The plan for a level with Wardens."""
    if len(my.wardens) == 0:
        return None
    robot = me(my)
    station_first = my.nextStation == my.depth

    # 1. Ready up: repair before the shaft, while there's a Repair Kit.
    if (item_named(my, 'Repair Kit') and robot.stats.maxArmor > 0
            and robot.stats.armor < READY_ARMOR * robot.stats.maxArmor and on_station(my)):
        return Use('Repair Kit')

    seen = wardens_seen(my)
    if len(seen) == 0:
        return None                     # nothing in sight: carry on
    easy = [w for w in seen if beats(my, w)]

    # 2. One it would beat (and none it wouldn't): fight it for the Core.
    if len(easy) == len(seen) and not station_first:
        w = easy[0]
        if can_hit(my, w.pos):
            return Attack(w.pos)
        return go_to(my, w.pos, w.name)

    # 3. Not ready yet: keep away from it and find the Station.
    if station_first:
        if my.station is not None:
            return go_to(my, my.station, 'Station')
        return flee(my, seen[0]) or explore(my)

    # Ready: dash for the shaft and Descend without stopping to shoot.
    if my.shaft is not None:
        if same_place(my.shaft, here(my)):
            return Descend()
        # A Warden in the way (often on the shaft itself): shoot it.
        path = find_path(my, my.shaft)
        step = path[0] if path else my.shaft
        for w in seen:
            if same_place(w.pos, step) and can_hit(my, w.pos):
                return Attack(w.pos)
        return go_to(my, my.shaft, 'slip past')

    # The shaft is close to the Warden, but not found yet: scan for it from
    # here, then keep out of the Warden's reach.
    if my.lastScanPos is None or not same_place(my.lastScanPos, here(my)):
        return Scan()
    return flee(my, seen[0]) or explore(my)


def run(my):
    action = gear_up(my, GEAR) or fetch_gear(my) or swap_shield(my) or bank_loot(my) or use_when_needed(my)
    if action:
        return action

    # Wardens first: on their level, charging at the Station comes first.
    if len(my.wardens) > 0:
        charge = recharge(my)
        if charge:
            return charge
    plan = warden_plan(my)
    if plan:
        return plan

    fight = defend(my)
    if fight:
        return fight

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
