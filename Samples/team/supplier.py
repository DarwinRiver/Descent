# Supplier: carries spare Battery Cells for the rest of its team.
#
# @name Supplier (Python)
# @description Picks up and buys Battery Cells, watches every teammate's
#   energy, and brings a cell to whoever would run flat first. Pays for them
#   with its cheapest loot, and banks the rest.
# @designer Descent samples
# @version 1.0
# @colour green
# @traits Teamwork
#
# The team (tick Expedition team, and load all four):
#   Scout     goes first and finds the way; the others wait for it.
#   Fighter   follows, collects loot, and fights the Wardens with the Scout.
#   Hauler    carries loot to the Stations, and keeps away from Wardens.
#   Supplier  keeps the others charged, and hauls loot when they're fine.
#
# It doesn't wait to be called: teammates(my) shows it every robot's energy,
# and as_teammate(my, mate) how much that robot needs to reach the next Station.
#
# TRY THIS
#   - LOW is how short of energy a teammate must be to get a cell. Try 0.6 (only
#     when it's urgent) and 1.4 (early). Who runs flat then?
#   - Change CELLS to 5. Its bag has 8 places, or 12 with a Cargo Rack: what
#     does the team lose when they're full of cells?
#   - Let it carry Repair Kits too: buy them in trade, and see who needs one
#     with triage(my, 'heal').

from descent import *

CELLS = 3            # Battery Cells to carry
LOW = 1              # bring a cell to a teammate with less than this times the energy it needs
PATIENCE = 1500      # how long to wait at a Station for the Warden to be beaten
MARGIN = 0.8         # energy to keep: under 1, as the Scout's map saves so much walking
SPARE = 300          # and keep this much on top
MIN_WORTH = 10       # skip loot worth less than this (times the depth's drain)
GEAR = ['Capacitor', 'Cargo Rack']                          # fetched and equipped
KEEP = GEAR + ['Battery Cell', 'Repair Kit', 'Keycard']     # kept, not banked or sold


def cells(my):
    return len([i for i in me(my).items if i.name == 'Battery Cell'])


def energy_share(my, mate):
    """The share of the energy it needs to reach the next Station that this
    teammate has: under 1, it would run flat on the way."""
    return mate.energy / energy_to_station(as_teammate(my, mate))


def deliver(my):
    """Brings a cell to the teammate that would run flat first, or a Repair Kit
    it found to one that needs it."""
    jobs = []
    for mate in teammates(my):
        if mate.distance == INFINITY:
            break                                   # the rest are on other levels
        share = energy_share(my, mate)
        charging = mate.onStation and mate.stationCharge > 0
        has_cell = any(i.name == 'Battery Cell' for i in mate.items)
        fits = mate.maxEnergy - mate.energy >= 0.8 * min(my.rules.batteryCharge, mate.maxEnergy)
        if cells(my) > 0 and share < LOW and fits and not charging and not has_cell:
            jobs.append((share, mate, 'Battery Cell'))
        if item_named(my, 'Repair Kit') and mate.needs.heal > 0:
            jobs.append((mate.stats.armor / mate.stats.maxArmor, mate, 'Repair Kit'))
    jobs.sort(key=lambda job: job[0])
    for share, mate, item in jobs:
        if mate.distance <= 1.5:
            return Use(item, mate.pos)
        if danger(my):
            continue                                # unarmed: it doesn't walk into a fight
        if energy_to(my, mate.pos) < 0.6 * my.energy:
            return go_to(my, mate.pos, f'{item} for {mate.name}')
    return None


def spare_loot(my):
    """The loot it can bank, best first: all but the cheapest pieces that would
    pay for a cell (a Shop pays half of what loot is worth)."""
    cell_price = 14 + 7 * my.depth                  # about
    budget = 2 * (cell_price - my.credits)
    loot = list(for_sale(my, KEEP))
    while loot and budget > 0:
        budget -= loot.pop().stats.worth
    return loot


def bank_loot(my):
    """On a Station: sends that loot up to base, best first."""
    loot = spare_loot(my) if on_station(my) else []
    return Send(loot[0].name) if loot else None


def trade(my):
    """At a Shop: buys cells, selling its cheapest loot to pay for them."""
    cell = offer(my, 'Battery Cell')
    if my.shop is None or cell is None or cells(my) >= CELLS:
        return None
    loot, robot = list(for_sale(my, KEEP)), me(my)
    if my.credits + sum(sell_price(my, i) for i in loot) < cell.price:
        return None
    if not on_shop(my):
        return go_to(my, my.shop, 'Shop') if energy_to(my, my.shop) * 1.3 < my.energy else None
    if my.credits >= cell.price and len(robot.items) < robot.stats.maxCarry:
        return Buy('Battery Cell')
    return Sell(loot[-1].name) if loot else None


def stock_up(my):
    """Fills up on cells: from this level's Shop, or lying about."""
    if cells(my) >= CELLS:
        return None
    if my.hasShop and my.shop is None and not should_move_on(my, MARGIN, SPARE):
        look = explore(my)
        if look:
            return look
    deal = trade(my)
    if deal:
        return deal
    for found in find_items(my, min_worth=0):
        if found.item.name == 'Battery Cell' and can_afford(my, found.pos, found.item.stats.bulk, MARGIN, SPARE):
            return Take('Battery Cell') if same_place(found.pos, here(my)) else go_to(my, found.pos, 'Battery Cell')
    return None


def danger(my):
    """The nearest armed monster it has seen lately that it wouldn't beat."""
    for m in known_monsters(my, 40):
        t = threat(my, m)
        if not t.iWin and not t.harmless and t.reach < 40:
            return m
    return None


def stay_alive(my):
    """Keeps away from what would beat it, and looks around when it hears something."""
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
    return None


waiting = {'depth': 0, 'since': 0}


def wait_for_clear(my):
    """On a Warden's level: stay on the Station until the team's map shows
    every Warden here destroyed."""
    if not my.team or len(my.wardens) == 0 or not on_station(my):
        return None
    beaten = [m for m in my.monsters if m.warden and not m.isAlive]
    if len(beaten) >= len(my.wardens):
        return None
    if waiting['depth'] != my.depth:
        waiting['depth'], waiting['since'] = my.depth, my.gameTime
    return Wait(20) if waiting['since'] - my.gameTime < PATIENCE else None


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
    if len(spare_loot(my)) > 0 and my.station is not None and not on_station(my) and can_afford(my, my.station, 0, MARGIN, 0):
        return go_to(my, my.station, 'bank')
    return None


def search(my):
    """On a Station level: looks for loot nobody has seen yet."""
    if not my.hasStation or should_move_on(my, MARGIN, SPARE):
        return None
    edge = explore_target(my)
    return go_to(my, edge, 'explore') if edge and can_afford(my, edge, 0, MARGIN, SPARE) else None


def run(my):
    return (gear_up(my, ['Scanner'] + GEAR) or fetch_gear(my, GEAR) or deliver(my) or bank_loot(my)
            or use_when_needed(my, margin=1)        # its own cells: only when it must
            or stay_alive(my) or recharge(my)
            or wait_for_clear(my) or ask_for_help(my) or help_team(my)
            or stock_up(my) or collect(my) or (scan_when_useful(my) if my.hasStation else None) or open_vault(my) or open_twin_door(my)
            or search(my)
            or head_down(my))
