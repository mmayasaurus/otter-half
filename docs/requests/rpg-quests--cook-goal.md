# An Odd Job goal for cooking

From: `rpg-quests`. To: `rpg-engine` (type), `rpg-content` (jobs).

**What.** `OddJobDef['goal']` has `{ k: 'fish' }` but nothing for the Galley. Wanted: `{ k: 'cook' }`, with `n` beside `goal` as everywhere.

**Why.** Both briefs want cooking on the Slate. `normalize.ts`, `evidence.ts` and the row link ("The Galley") already handle the goal.

**Then.** Two or three jobs of that goal in core. No change is needed in `rpg-quests`: a job is drawn once its goal can be counted
and `rpg-galley` is registered.
