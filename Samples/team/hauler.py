# Hauler: carries loot to the Stations while its team clears the way (Python).
#
# @name Hauler (Python)
# @description Carries no weapon, so it has room for more loot. Waits
#   for the Scout to find the way, collects what it can afford on every
#   level, banks it at the Stations, and stays by the Station on a Warden's
#   level until it hears that the Warden is gone.
# @designer Descent samples
# @version 1.0
# @colour gold
# @traits Teamwork, Radio
#
# The team (tick Expedition team, and load all three):
#   Scout     goes first and finds the way; the others wait for it.
#   Fighter   follows, collects loot, and fights the Wardens with the Scout.
#   Hauler    carries loot to the Stations, and keeps away from Wardens.
#
# What they say by radio, one word at a time:
#   scouting  the Scout is at work here: wait, its map will show the way
#   ready     charged and repaired on a guarded level: let's attack
#   clear     the Warden is destroyed: the Hauler can come
#
# TRY THIS
#   - Take out wait_for_clear. What does The Foreman do to a robot with a full
#     bag and no weapon?
#   - Give it the Blaster and Armor from Depth 15 (the usual fetch_gear
#     and gear_up). It lives longer, but how much less can it carry?

from descent import *

FOLLOW_TO = 19       # the deepest level where it lets the Scout find the way
QUIET = 1500         # not heard from the Scout for this long: go on without it
PATIENCE = 3000      # how long to wait at a Station for the Warden to be beaten
MARGIN = 0.8         # energy to keep: under 1, as the Scout's map saves so much walking
SPARE = 300          # and keep this much on top
MIN_WORTH = 10       # skip loot worth less than this (times the depth's drain)
KEEP = ['Capacitor', 'Battery Cell', 'Keycard']   # kept, not banked


def bank_loot(my):
    """On a Station: sends its loot up to base, best first."""
    if not on_station(my):
        return None
    loot = [i for i in loot_items(my) if i.name not in KEEP]
    loot.sort(key=lambda i: -i.stats.worth)
    return Send(loot[0].name) if loot else None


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


# ---------------------------------------------------------------- the radio

def who_said(my, word):
    """The messages from teammates that said this word on this level."""
    return [m for m in radio(my) if m.text == word and m.depth == my.depth]


def follow(my):
    """Wait at the Landing while the Scout finds the way: once it has, the way is
    on this robot's map too. If the Scout goes quiet, or is on a deeper level
    already, don't wait."""
    if not my.team or my.depth > FOLLOW_TO:
        return None
    way = my.station if my.nextStation == my.depth else my.shaft
    if way is not None:
        return None
    last = next((m for m in radio(my, QUIET) if m.text == 'scouting'), None)
    if last is None:
        # Not heard from: only wait at the very start, for its first call.
        return Wait(20) if my.rules.duration - my.gameTime <= 50 else None
    return Wait(20) if last.depth <= my.depth else None


waiting = {'depth': 0, 'since': 0}


def wait_for_clear(my):
    """On a Warden's level: stay on the Station until the team says 'clear'."""
    if not my.team or len(my.wardens) == 0 or not on_station(my):
        return None
    if len(who_said(my, 'clear')) > 0:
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
    loot = any(i.name not in KEEP for i in loot_items(my))
    if loot and my.station is not None and not on_station(my) and can_afford(my, my.station, 0, MARGIN, 0):
        return go_to(my, my.station, 'bank')
    return None


def search(my):
    """On a Station level: looks for loot nobody has seen yet."""
    if not my.hasStation or should_move_on(my, MARGIN, SPARE):
        return None
    edge = explore_target(my)
    return go_to(my, edge, 'explore') if edge and can_afford(my, edge, 0, MARGIN, SPARE) else None


def run(my):
    return (gear_up(my) or fetch_gear(my, ['Capacitor']) or bank_loot(my) or use_when_needed(my)
            or stay_alive(my) or recharge(my)
            or wait_for_clear(my) or follow(my)
            or collect(my) or (scan_when_useful(my) if my.hasStation else None) or open_vault(my) or search(my)
            or head_down(my))
