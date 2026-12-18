# Rubric: the robot project

For the project at the end of the unit (periods 12–14 in the [guide](README.md)): each student starts from a lesson (usually Lesson 8) or a sample, improves it, and hands in the robot (file or card) with their [worksheets](worksheet.md).

The tournament place is **not** part of the grade. One dungeon is mostly luck, and even a 25-seed tournament can only separate robots that differ a lot. Grade what the student controls: how they tested, what they concluded, and their code.

| Criterion | 4: Excellent | 3: Good | 2: Developing | 1: Beginning |
|---|---|---|---|---|
| **Testing** (30%) | At least 4 changes, each tested with **Run trials** before and after on the same trial seeds; uses **50 trials** when 10 say "no clear difference yet". | 3 changes tested before and after. | Some changes tested, or only once. | No testing, or only watching single runs. |
| **Reasoning** (25%) | Each worksheet row has a prediction, the result in numbers (better on / worse on, average), and an explanation that uses what the robot did (the feed, the recap, how runs ended). Undoes changes that didn't help. | Predictions and results recorded; explanations mostly sound. | Results recorded without predictions or explanations. | Little or no record. |
| **Code** (25%) | The robot runs with no program errors; changes are clear, follow the robot's style (small functions that return an action or `None`, joined with `or` or checked in order), and use helpers sensibly (checks for `None` before using a helper's result). | Runs with no errors; changes work. | Runs, but with errors on some seeds, or changes that don't do what was intended. | Doesn't run. |
| **Documentation** (10%) | `@name`, `@designer`, `@version` and `@description` set; a comment on each change says what it does and why. | Header set; most changes commented. | Some header fields or comments. | None. |
| **Debugging** (10%) | Fixed every error shown under the code; can explain one bug they found and how (for example by slowing the arena down, reading the feed, or watching one trial). | Fixed the errors shown. | Some errors left, but the robot runs. | Errors left that stop the robot. |

## Notes for marking
- **What counts as an improvement.** "A clear improvement" over 50 trials is strong evidence. "No clear difference" is a fine, honest result: the student should say so rather than claim a win.
- **Depth and wealth.** The score is banked wealth + 4 × depth², so depth and banked loot both count: a deep run with nothing banked and a shallower one that banks well can score about the same. A student who trades depth for wealth (or the other way) and explains the trade with numbers is reasoning well, even if the score barely moves.
- **Quick check of a robot.** Load it in a workshop slot and press **Run trials** with 50 trials. The results list how each run ended (destroyed by what, stranded where), which shows at a glance what the robot gets wrong.
- **Comparing robots fairly.** Use the class tournament with 25 or 50 seeds. Two robots whose averages are closer than about twice their ± values are about equally good.
- **Copied code.** The file or card shows the code, and the card keeps the `@designer` field. Robots that are exact copies get exactly the same results on the same seeds (the tournament skips exact duplicates).
- **JavaScript robots** are graded the same way; the header lines are `// @name` and so on.
