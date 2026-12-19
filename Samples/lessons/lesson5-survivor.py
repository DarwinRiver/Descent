# Lesson 5: Survivor
#
# @name Lesson 5: Survivor
# @description Budgets its energy like Lesson 4, and now deals with
#   monsters: it fights what it can beat, gets away from what it can't, and
#   listens for trouble.
# @designer Descent lessons
# @version 1.0
# @colour teal
#
# From this lesson on, robots play in a normal dungeon, with monsters and
# traps (loading it switches the Dungeon setting back to Normal).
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
#   - Sentry Turrets never move (monster.stationary): out of range, they
#     can't touch you. Watch one: why does the robot keep walking back into
#     its range?
#   - Scans are loud, and Rust Hounds (from Depth 13) hunt by sound. What
#     if it scanned less often?
#   - It only picks up loot on Station levels, so it rarely has a Railgun.
#     Make it fetch any Railgun it has seen (find_items, then go_to and
#     Take): gear_up equips it, and it hits much harder.

from descent import *

MARGIN = 1.3
SPARE = 300


def danger(my):
    """The nearest armed monster it has seen lately that it wouldn't beat."""
    for m in known_monsters(my, 40):
        t = threat(my, m)
        if not t.iWin and not t.harmless and t.reach < 40:
            return m
    return None


def run(my):
    action = gear_up(my) or fetch_gear(my) or bank(my) or defend(my)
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

    # Collect on Station levels while it can afford to (Lesson 4).
    if my.nextStation == my.depth and not should_move_on(my, MARGIN, SPARE):
        min_worth = 10 * my.drain
        work = pick_up_here(my, min_worth) or scan_when_useful(my)
        if work:
            return work
        best = best_item(my, min_worth=min_worth, affordable=True)
        if best:
            return go_to(my, best.pos, best.item.name)
        edge = explore_target(my)
        if edge and can_afford(my, edge, 0, MARGIN, SPARE):
            return go_to(my, edge, 'explore')
    return head_down(my)
