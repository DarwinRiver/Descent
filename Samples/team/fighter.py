# Fighter: follows the Scout, and fights the Wardens with it (Python).
#
# @name Fighter (Python)
# @description Lets the Scout find the way, collects loot on Station
#   levels, and attacks each Warden together with the Scout. It answers
#   any teammate's call for help.
# @designer Descent samples
# @version 1.0
# @colour red
# @traits Teamwork
#
# The team (tick Expedition team, and load all four):
#   Scout     goes first and finds the way; the others wait for it.
#   Fighter   follows, collects loot, and fights the Wardens with the Scout.
#   Hauler    carries loot to the Stations, and keeps away from Wardens.
#   Supplier  keeps the others charged, and hauls loot when they're fine.
#
# They work together through the calls every robot understands, so any other
# robot that uses ask_for_help and help_team can join them:
#   scout(pos)             I'm finding the way here: wait for my map
#   attack(pos, priority)  come and attack with me
#   heal(pos, priority), charge(pos, priority)  I need repairs, or energy
#   unlock(pos)            come to the Twin Door with me: it takes two
#
# It is Lesson 5, plus the calls and a job: collecting. On its own it finds
# its own way and fights only the Wardens it would beat alone.
#
# TRY THIS
#   - WIN_MARGIN: with two robots shooting, can the team take bigger risks?
#   - help_team answers every call. Try help_team(my, 3): it then comes only
#     when it's urgent. Better or worse for the team?

from descent import *

MARGIN = 0.8         # energy to keep: under 1, as the Scout's map saves so much walking
SPARE = 300          # and keep this much on top
MIN_WORTH = 10       # skip loot worth less than this (times the depth's drain)
WIN_MARGIN = 1.5    # fights a Warden only if it would win in 2/3 of the time
READY_ARMOR = 1     # repairs to full before facing a Warden
SHIELDS = ['Kinetic Shield', 'Thermal Shield', 'EM Shield']   # against attack[0], [1], [2]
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
    return SHIELDS[k] if total[k] > 0 else None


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
    """Would it beat this Warden, with time to spare? Every teammate that has
    called attack here is shooting it too, so the Warden falls that much sooner."""
    t = threat(my, warden)
    shooters = 1 + len(triage(my, 'attack'))
    return t.myTicks / shooters * WIN_MARGIN < t.theirTicks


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
        call = attack(w.pos, 3)         # every teammate with a weapon can join in
        if call:
            return call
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


def collect(my):
    """Fetches the loot it can afford to, and banks it. None when it's time to move on."""
    if should_move_on(my, MARGIN, SPARE):
        return None
    min_worth = MIN_WORTH * my.drain
    take = pick_up_here(my, min_worth)
    if take:
        return take
    for found in find_items(my, min_worth=min_worth):
        if can_afford(my, found.pos, found.item.stats.bulk, MARGIN, SPARE):
            return go_to(my, found.pos, found.item.name)
    # Nothing more to fetch, or the bag is full: back to this level's Station with it.
    loot = any(i.name not in handy(my) for i in loot_items(my))
    if loot and my.station is not None and not on_station(my) and can_afford(my, my.station, 0, MARGIN, 0):
        return go_to(my, my.station, 'bank')
    return None


def survive(my):
    """Everything Lesson 5 does to stay alive and charged, and attacking a
    Warden together. None when there's nothing to do but the robot's own job."""
    # 1. Gear and shields, devices when needed, banking at Stations.
    action = (gear_up(my) or bank_loot(my) or fetch_gear(my)
              or swap_shield(my) or use_when_needed(my))
    if action:
        return action

    # 2. Wardens: charge at the Station, gather for the attack, then the plan.
    if len(my.wardens) > 0:
        together = recharge(my) or attack_together(my)
        if together:
            return together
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
        trade = visit_shop(my, handy(my), ['Battery Cell'], 2 if monsters else 3)
        if not trade and monsters:
            trade = visit_shop(my, handy(my), ['Repair Kit'], 2)
        if trade:
            return trade
        take = pick_up_here(my)
        if take:
            return take
        best = best_item(my, max_steps=15)
        if best:
            return go_to(my, best.pos, best.item.name)
    return None


def run(my):
    return (survive(my) or ask_for_help(my) or help_team(my)
            or (collect(my) if my.hasStation else None) or head_down(my))
