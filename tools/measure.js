// Measures what crossing a level costs, to set rules.typicalCrossing:
//   node tools/measure.js [count]
// A robot that only heads for the shaft; energy per level, in steps of its bulk.
const { loadGame, runExpedition } = require('./run.js');
const SEEKER = `function run(myData) { return gearUp(myData) || bank(myData) || recharge(myData) || headDown(myData); }`;
(async () => {
    const game = loadGame();
    game.get('DescentRules').duration = 40000;
    const count = Number(process.argv[2] || 20);
    const steps = [];
    for (let i = 0; i < count; i++) {
        const e = await runExpedition(game, SEEKER, `measure-${i}`);
        for (let k = 0; k + 1 < e.levels.length; k++) {
            const a = e.levels[k], b = e.levels[k + 1];
            if (a.depth % 5 === 0) continue;
            steps.push((a.energyIn - b.energyIn) / 11);   // bulk 11: the starting kit
        }
    }
    steps.sort((a, b) => a - b);
    const avg = steps.reduce((s, v) => s + v, 0) / steps.length;
    const at = (q) => steps[Math.floor(steps.length * q)].toFixed(0);
    console.log(`${steps.length} levels: steps per crossing (descending included) avg ${avg.toFixed(1)}, 10th ${at(0.1)}, median ${at(0.5)}, 90th ${at(0.9)}`);
})();
