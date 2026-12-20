# Lesson 4: Survivor
#
# @name Lesson 4: Survivor
# @description Lesson 3, and it deals with monsters: it takes the combat
#   cache on Depth 15, fights what it can beat, gets away from what it
#   can't, and listens for trouble.
# @designer Descent lessons
# @version 1.0
# @colour teal
#
# Monsters arrive on Depth 16. On Depth 15 a second supply cache lies in the
# Landing room: a Blaster, Armor and a Kinetic Shield. fetch_gear and gear_up
# (Lesson 2) already take and equip them.
#
# Monsters are programs too: read them in the Bestiary. Your robot only
# knows about a monster once it has seen it (by scanning, by being hit, or
# by bumping into it):
#   known_monsters(my, max_age)  monsters seen in the last max_age ticks,
#                                nearest first: kind, pos, stats, age...
#   threat(my, monster)          would you win a stand-up fight (iWin)?
#                                harmless: it has no weapon
#   defend(my)                   fires at a monster you'd beat, if any
#   flee(my, monster)            a step away from it
#   heard(my, ticks)             noises it heard: something is moving
#   look_around(my, every)       scans if it hasn't for a while
# go_to walks around monsters it has seen, and keeps out of reach of the
# ones it couldn't beat when it can.
#
# Armor only repairs on a Station (while charging), so every fight costs
# something until the next one.
#
# TRY THIS
#   - Take defend(my) out of step 1, so it only shoots at monsters too fast
#     to outrun. How much sooner does it stop, and what ends the runs now?
#   - Is running away worth it? Delete step 2 (fleeing) and race the two
#     versions on a few seeds. Which monsters end the runs in each?
#   - The Foreman guards the shaft on Depth 20. Read it in the Bestiary:
#     why does this robot so often stop there? Lesson 5 has a plan for it.

from descent import *

HANDY = ['Battery Cell']      # kept, not sold or banked


def bank_loot(my):
    """On a Station: sends its loot up to base, best first, keeping HANDY items."""
    if not on_station(my):
        return None
    loot = [i for i in loot_items(my) if i.name not in HANDY]
    loot.sort(key=lambda i: -i.stats.worth)
    return Send(loot[0].name) if loot else None


def danger(my):
    """The nearest armed monster it has seen lately that it wouldn't beat."""
    for m in known_monsters(my, 40):
        t = threat(my, m)
        if not t.iWin and not t.harmless and t.reach < 40:
            return m
    return None


def run(my):
    # 1. Gear, Battery Cells, banking (Lessons 2-3); shoot what it would beat.
    action = (gear_up(my) or fetch_gear(my) or use_when_needed(my)
              or bank_loot(my) or defend(my))
    if action:
        return action

    # 2. Something it can't beat: get away from it, unless it's too fast to
    #    outrun (then fight anyway: running only means being hit from behind).
    bad = danger(my)
    if bad and not bad.stationary:
        faster = bad.stats.bulk < me(my).stats.bulk
        if faster and can_hit(my, bad.pos):
            return Attack(bad.pos)
        away = flee(my, bad)
        if away and not faster:
            return away

    # 3. Heard something, or just hit: look around (once).
    hit = me(my).lastHit
    just_hit = hit is not None and hit.time - my.gameTime < 30
    if (len(heard(my, 40)) > 0 or just_hit) and my.lastScanTime != my.gameTime:
        look = look_around(my, 20)
        if look:
            return look

    # 4. Charge at Stations, trade at Shops (Lessons 1 and 3), then down.
    if on_station(my) and my.energy < my.maxEnergy and my.stationCharge > 0:
        return Wait(100)
    if my.hasShop:
        if my.shop is None:
            return explore(my)
        trade = visit_shop(my, HANDY, ['Battery Cell'], 3)
        if trade:
            return trade
        take = pick_up_here(my)
        if take:
            return take
        best = best_item(my, max_steps=15)
        if best:
            return go_to(my, best.pos, best.item.name)
    return head_down(my)
