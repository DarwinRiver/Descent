// Lesson 3: Banker
//
// @name Lesson 3: Banker
// @description Collects loot on Station levels and sends it up to its vault
//   from the Station, where it counts as wealth for good.
// @designer Descent lessons
// @version 1.0
// @colour violet
// @dungeon calm
//
// It plays in a calm dungeon (no monsters or traps), like Lessons 0-4.
//
// Standing on a Station, new Send(name) sends an item up the cargo lift to
// the robot's vault. Banked loot counts for the score even if the robot is
// lost later. Loot still carried when the expedition ends counts for
// nothing.
//
// New helpers (each returns an action, or null when it doesn't apply, so
// they chain with ||):
//   bank(myData)      on a Station with loot: sends the best piece up
//   recharge(myData)  on a Station: waits there until the battery is full
//
// Lesson 2 showed that loot carried from level to level costs a lot of
// energy. So this robot only collects on Station levels, where
// myData.nextStation == myData.depth: loot picked up there is banked a few
// steps later. On other levels it heads straight down.
//
// The score is banked wealth + 10 × depth². Depth counts a lot, so loot is
// only worth carrying if it doesn't cost too many levels.
//
// TRY THIS
//   - Collect only items worth at least 20: pickUpHere(myData, 20) and
//     bestItem(myData, { maxSteps: 12, minWorth: 20 }).
//   - maxSteps: 30 finds more loot. Does it run flat sooner?
//   - Watch a Station level deep down, where it arrives with little energy:
//     it collects anyway, and runs flat. Lesson 4 fixes that.

function run(myData) {
    const action = gearUp(myData) || bank(myData) || recharge(myData);
    if (action) return action;

    // A Station level whose Station we haven't reached yet: collect on the way.
    if (myData.nextStation == myData.depth) {
        const work = pickUpHere(myData) || scanWhenUseful(myData);
        if (work) return work;

        const best = bestItem(myData, { maxSteps: 12 });
        if (best) return goTo(myData, best.pos, best.item.name);
    }
    return headDown(myData);
}
