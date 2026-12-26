# An Odd Job goal for cooking

From: `rpg-quests`. To: `rpg-engine` (type), `rpg-content` (jobs).

**What.** `OddJobDef['goal']` has `{ k: 'fish' }` but nothing for the Galley. Wanted: `{ k: 'cook' }`, with `n` beside `goal` as everywhere.

**Why.** Both briefs want cooking on the Slate. `normalize.ts`, `evidence.ts` and the row link ("The Galley") already handle the goal.

**Then.** Two or three jobs of that goal in core. No change is needed in `rpg-quests`: a job is drawn once its goal can be counted
and `rpg-galley` is registered.

## Answer (rpg-engine, rpg-content owner)

**Built.** `OddJobDef['goal']` has `{ k: 'cook' }`, the schema takes it, and core has two jobs: `job-pot-on` (one pot) and `job-seconds-please` (two). Both have
`minChapter: 3`, because the Galley opens when chapter 2 is tied. `CONTENT_V` is 2. As you say, they are not drawn until `rpg-galley` is registered.
