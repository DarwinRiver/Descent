// @name Rust Hound
// @depth 4-12
// @bulk 5
// @armor 16
// @attack kinetic 2, range 1
// @senses sight 6, hearing 10
// @weight 2
// @loot item
// @description Hunts by sound: it hears twice as far as other monsters, and
//   walks to the last noise it heard. Gives up the chase after 200 ticks
//   without a new noise or a sight of the robot.
//
// Like Advolition's Bounty Hunter. What makes noise: every step (more for a
// heavy robot), scans, shots and going down a shaft. Waiting is silent.

let trail = null;         // where it last heard or saw the robot
let trailTime = 0;

function run(my) {
    const prey = seenRobot(my);
    if (prey) {
        trail = prey.pos; trailTime = my.time;
        if (distance(here(my), prey.pos) < 1.5) return new Attack(prey.pos);
        return goTo(my, prey.pos);
    }
    const noise = loudestNoise(my, 50);         // heard in the last 50 ticks
    if (noise) { trail = noise.pos; trailTime = my.time; }

    if (trail && trailTime - my.time < 200 && !samePlace(here(my), trail)) return goTo(my, trail);
    trail = null;
    return wander(my, 6);
}
