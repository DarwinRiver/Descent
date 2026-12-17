// @name Brood Mother
// @depth 21+
// @bulk 8
// @armor 40
// @senses sight 6, hearing 8
// @where nest
// @moves never
// @loot item, item
// @description Sits in the middle of its nest room and spawns a Rust Mite
//   every 300 ticks while the robot is on the level, up to 6 alive at once.
//   It has no weapon. Destroy it and the swarm stops growing.
//
// Its first mite comes straight away, so a nest is never quite empty.

let lastSpawn = null;

function run(my) {
    if (lastSpawn === null || lastSpawn - my.time >= 300) {
        lastSpawn = my.time;
        return new Ability('spawn');
    }
    return new Wait(20);
}
