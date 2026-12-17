// Lesson 0: First steps
//
// @name Lesson 0: First steps
// @description Walks to the Drop Shaft and goes down. Again and again.
// @designer Descent lessons
// @version 1.0
// @colour gold
// @dungeon calm
//
// This lesson plays in a calm dungeon: no monsters and no traps, so you can
// see what your code does. Loading it switches the Dungeon setting to Calm.
//
// The game calls run(myData) once a turn. myData is everything your robot
// knows, and run returns ONE action: what the robot does next.
//
// Each level's Landing has a survey plate: myData.shaft is where this
// level's Drop Shaft is. findPath(myData, target) is the list of steps from
// here to there, and route[0] is the next one.
//
// Watch the energy bar: every step costs energy, and this robot never
// recharges. How deep does it get before the battery runs flat?
//
// TRY THIS
//   - Show the plan: add show(myData.shaft, 'down') before the Move.
//   - Lesson 1 teaches it to recharge at the Stations (the ◆ on every 5th level).

function run(myData) {
    // Standing on the shaft? Go down.
    if (samePlace(here(myData), myData.shaft)) return new Descend();

    // Otherwise, one step towards it.
    const route = findPath(myData, myData.shaft);
    return new Move(route[0]);
}
