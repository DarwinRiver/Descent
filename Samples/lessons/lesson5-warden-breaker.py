# Lesson 5: Warden-breaker
#
# @name Lesson 5: Warden-breaker
# @description Lesson 4, with a plan for the Wardens that guard the Drop
#   Shaft from Depth 20: get ready at the Station, wear the right shield,
#   fight only a Warden it would beat, and slip past the rest.
# @designer Descent lessons
# @version 1.0
# @colour gold
#
# Every Station level from Depth 20 (20, 25, 30, ...) has a Warden by its
# Drop Shaft: The Foreman, The Teller, Crucible, The Archivist; from Depth
# 40, two of them. Read their programs in the Bestiary first.
#   my.wardens               who guards this level (names), [] elsewhere
#   monster.warden               True for a Warden you can see
#   threat(my, monster)          .iWin says if you'd win a straight fight
# A Warden you beat drops a Warden Core (500 on Depth 20, more deeper down)
# and a rare device. A Warden you can't beat doesn't have to be fought: the
# robot only has to reach the shaft and Descend, and a Warden's hits can't
# follow it down. Getting past a Warden adds 2,000 to the score, once the
# robot reaches the Station below it (on Depth 21 for The Foreman).
#
# Each Warden hits with one kind of attack (the Bestiary lists it), and a
# shield of that kind blocks most of it: Kinetic for The Foreman, EM for
# The Teller and The Archivist, Thermal for Crucible. A robot that finds
# another shield swaps: Unequip('Kinetic Shield'), then
# Equip('EM Shield').
#
# Devices: once monsters are about it also buys Repair Kits at Shops, and
# uses one (use_when_needed) when its Armor is low.
#
# The plan, on a level with Wardens:
#   1. Station first: bank, charge to full, repair; wear the right shield.
#   2. A Warden it would beat: fight it, for the Core (and pick the Core up:
#      the next Station banks it).
#   3. A Warden it wouldn't beat: no trading shots. Head for the shaft and
#      Descend; if the shaft isn't found yet, keep away from the Warden.
#
# TRY THIS
#   - Take the plan out (plan = None): it then treats The Foreman like any
#     other monster. How often does The Foreman end the run now?
#   - Buy 4 Battery Cells on every Shop level instead of 2 once monsters are
#     about. Deeper, or slower and easier to catch?
#   - It sells its loot at Shops, so all it banks is a Warden Core it picks
#     up. Set BANK_BEST = 1 (as in Lesson 3) to keep its most valuable item
#     and bank it at the next Station. Try at least 3 dungeons: it often
#     banks several hundred points more, and when it's short of credits it
#     sells the kept item for a Battery Cell after all. But in some dungeons
#     the extra weight slows it, so it ends shallower or misses the Station
#     past The Foreman, and loses more than it gained. Worth it?
#   - Past The Foreman, many of its runs end with a flat battery on
#     Depth 22-27. Watch one: where does the energy go? (The results show it.)

from descent import *

WIN_MARGIN = 1.5    # fights a Warden only if it would win in 2/3 of the time
READY_ARMOR = 1     # repairs to full before facing a Warden
SHIELDS = ['Kinetic Shield', 'Thermal Shield', 'EM Shield']
KIND_SHIELD = ['Kinetic Shield', 'Thermal Shield', 'EM Shield']   # attack[0], [1], [2]
SHIELD_FOR = {
    'The Foreman': 'Kinetic Shield',
    'The Teller': 'EM Shield',
    'Crucible': 'Thermal Shield',
    'The Archivist': 'EM Shield',
}


def handy(my):
    """Kept, not sold or banked: Battery Cells, and Repair Kits once monsters are about."""
    if my.depth >= my.rules.monstersFrom:
        return ['Battery Cell', 'Repair Kit']
    return ['Battery Cell']


BANK_BEST = 0       # how many of its most valuable loot items to keep from the Shop, to bank at the next Station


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


def bank_loot(my):
    """On a Station: sends its loot up to base, best first, keeping handy items."""
    if not on_station(my):
        return None
    loot = [i for i in loot_items(my) if i.name not in handy(my)]
    loot.sort(key=lambda i: -i.stats.worth)
    return Send(loot[0].name) if loot else None


def danger(my):
    """The nearest armed monster (not a Warden) it has seen lately that it wouldn't beat."""
    for m in known_monsters(my, 40):
        if m.warden:
            continue                    # warden_plan deals with Wardens
        t = threat(my, m)
        if not t.iWin and not t.harmless and t.reach < 40:
            return m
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
    # A Warden it beat dropped its Core: pick it up, if it's close.
    core = next((f for f in find_items(my, max_steps=10) if f.item.name == 'Warden Core'), None)
    if core and len(seen) == 0:
        return Take('Warden Core') if same_place(core.pos, here(my)) else go_to(my, core.pos, 'Warden Core')
    if len(seen) == 0:
        return None                     # nothing in sight: carry on
    easy = [w for w in seen if beats(my, w)]

    # 2. One it would beat (and none it wouldn't): fight it for the Core.
    if len(easy) == len(seen) and not station_first:
        w = easy[0]
        if can_hit(my, w.pos):
            return Attack(w.pos)
        return go_to(my, w.pos, w.name)

    # 3. Not ready yet: find the Station first (a Warden in the way: shoot it).
    if station_first:
        way = go_to(my, my.station, 'Station') if my.station is not None else explore(my)
        if way is not None and way.target is not None:
            for w in seen:
                if same_place(w.pos, way.target) and can_hit(my, w.pos):
                    return Attack(w.pos)
        return way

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
    # 1. Gear and shields, devices when needed, banking at Stations.
    action = (gear_up(my) or bank_loot(my) or fetch_gear(my)
              or swap_shield(my) or use_when_needed(my))
    if action:
        return action

    # 2. Wardens: on their level, the Station comes first; then the plan.
    if len(my.wardens) > 0:
        charge = recharge(my)
        if charge:
            return charge
    plan = warden_plan(my)
    if plan:
        return plan

    # 3. Other monsters (Lesson 4).
    fight = defend(my)
    if fight:
        return fight
    bad = danger(my)
    if bad and not bad.stationary:
        faster = bad.stats.bulk < me(my).stats.bulk
        if faster and can_hit(my, bad.pos):
            return Attack(bad.pos)
        away = flee(my, bad)
        if away and not faster:
            return away
    hit = me(my).lastHit
    just_hit = hit is not None and hit.time - my.gameTime < 30
    if (len(heard(my, 40)) > 0 or just_hit) and my.lastScanTime != my.gameTime:
        look = look_around(my, 20)
        if look:
            return look

    # 4. Charge, trade, down (Lessons 1-3).
    if on_station(my) and my.energy < my.maxEnergy and my.stationCharge > 0:
        return Wait(100)
    if my.hasShop:
        if my.shop is None:
            return explore(my)
        # Battery Cells (fewer once monsters are about: weight slows it),
        # then Repair Kits.
        monsters = my.depth >= my.rules.monstersFrom
        trade = visit_shop(my, handy(my), ['Battery Cell'], 2 if monsters else 3, BANK_BEST)
        if not trade and monsters:
            trade = visit_shop(my, handy(my), ['Repair Kit'], 2, BANK_BEST)
        if trade:
            return trade
        take = pick_up_here(my)
        if take:
            return take
        best = best_item(my, max_steps=15)
        if best:
            return go_to(my, best.pos, best.item.name)
    return head_down(my)
