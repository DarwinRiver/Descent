// Lesson 0: First steps
//
// @name Lesson 0: First steps
// @description Explores each level until it finds the Drop Shaft, and goes
//   down. Again and again.
// @designer Descent lessons
// @version 1.0
// @colour gold
//
// Monsters don't arrive until Depth 16, so the first levels are quiet: you
// can see what your code does.
//
// The game calls run(myData) once a turn. myData is everything your robot
// knows, and run returns ONE action: what the robot does next.
//
// The robot arrives on each level knowing nothing about it. It has to
// explore: Scan shows what's around it (within 6 tiles, as far as it can
// see), and walking to the edge of what it knows shows more. myData.shaft is
// where this level's Drop Shaft is, once the robot has seen it (null until
// then).
//
//   explore(myData)           scans, or walks to the edge of the map
//   goTo(myData, pos, note)   one step towards pos
//
// Watch the map: you only see what the robot has seen. And watch the energy
// bar: every step and every scan costs energy, and this robot never
// recharges. How deep does it get before the battery runs flat?
//
// TRY THIS
//   - Its battery is small, and it never recharges. Lesson 1 teaches it to
//     charge at the Stations (the ◆ on Depth 3, and on every 5th level).
//   - What does it do on a level where the shaft is close to the Landing?

function run(myData) {
    // Haven't found the shaft yet? Explore.
    if (myData.shaft == null) return explore(myData);

    // Standing on the shaft? Go down.
    if (samePlace(here(myData), myData.shaft)) return new Descend();

    // Otherwise, one step towards it.
    return goTo(myData, myData.shaft, 'down');
}
