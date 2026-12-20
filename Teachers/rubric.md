# Rubric: the robot project

For the project at the end of the unit (periods 9–11 in the [guide](README.md)): each student starts from a lesson (usually Lesson 5) or a sample, improves it, and hands in the robot as a robot card (**Save card**) with their [worksheets](worksheet.md).

The competition place is **not** part of the grade. One seed is only one dungeon, and even several seeds can only separate robots that differ a lot. Grade what the student controls: how they tested, what they concluded, and their code.

| Criterion | 4: Excellent | 3: Good | 2: Developing | 1: Beginning |
|---|---|---|---|---|
| **Testing** (30%) | At least 4 changes, each tested old against new (a saved card of the old version in a second slot) on the same seeds; tries more seeds when the results are split. | 3 changes tested old against new. | Some changes tested, or only on one seed. | No testing, or only watching single runs of the new version. |
| **Reasoning** (25%) | Each worksheet row has a prediction, the result in numbers (depth and score per seed, better on / worse on), and an explanation that uses what the robot did (the feed, the recap, how runs ended). Undoes changes that didn't help. | Predictions and results recorded; explanations mostly sound. | Results recorded without predictions or explanations. | Little or no record. |
| **Code** (25%) | The robot runs with no program errors; changes are clear, follow the robot's style (small functions that return an action or `None`, joined with `or` or checked in order), and use helpers sensibly (checks for `None` before using a helper's result). | Runs with no errors; changes work. | Runs, but with errors on some seeds, or changes that don't do what was intended. | Doesn't run. |
| **Documentation** (10%) | `@name`, `@designer`, `@version` and `@description` set; a comment on each change says what it does and why. | Header set; most changes commented. | Some header fields or comments. | None. |
| **Debugging** (10%) | Fixed every error shown under the code; can explain one bug they found and how (for example by slowing the arena down, reading the feed, or watching one seed again). | Fixed the errors shown. | Some errors left, but the robot runs. | Errors left that stop the robot. |

## Notes for marking
- **What counts as an improvement.** Better on most of several seeds, with a reason the student can point to in the arena, is strong evidence. "Better on some seeds, worse on others" is a fine, honest result: the student should say so rather than claim a win.
- **Depth and wealth.** The score is banked wealth + 10 × depth², plus 2,000 for each Warden the robot gets past (Depth 21 counts The Foreman), so depth and banked loot both count: a deep run with nothing banked and a shallower one that banks well can score about the same. The lessons bank nothing (Lesson 3 and the lessons after it sell all their loot at Shops), so their scores come from depth alone (with the Warden bonus once they get past The Foreman): a student who keeps and banks loot is trading depth for wealth. One who explains that trade with numbers is reasoning well, even if the score barely moves.
- **Quick check of a robot.** Load its card in a workshop slot and launch it on a few seeds. The recap says how each expedition ended (destroyed by what, stranded where) and gives a tip, which shows at a glance what the robot gets wrong.
- **Comparing robots fairly.** Put up to four robots in the workshop (**Load card**) and launch them side by side on several seeds the students haven't seen, adding up the scores. Robots that swap places from seed to seed are about equally good.
- **Stuck and Stopped.** "Stuck" (a monster blocked its way for 100 turns in a row) is a strategy problem, not a program error: Lesson 3 ends that way at the first monsters on Depth 16. "Stopped: its program failed 100 turns in a row" means the robot kept trying something that can't work, such as waiting on a Station that has no charge left for it (`my.stationCharge` is 0); count that under Debugging.
- **Copied code.** The card shows the code and keeps the `@designer` field. Robots that are exact copies get exactly the same result when each is launched alone on the same seed.
- **JavaScript robots** are graded the same way; the header lines are `// @name` and so on.
