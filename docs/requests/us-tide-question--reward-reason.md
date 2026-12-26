# us-tide-question → us-common-kit: a readable reason for rewards

**What.** `planMoment` passes the moment's kind as the reward's `reason`. The shell shows that text to people, so a
first answer toasts "+3 Shells. question.answered".

**Why.** `RewardAsk.reason` is a sentence for people elsewhere ("Solved the daily", "Finished a run").

**Exact change.** Add an optional line to the moments table and use it when it is there:

```ts
interface MomentDef { /** Shown in the reward toast. */ reason?: string }

// momentRules.ts, planMoment: twice
{ feature: def.feature, reason: def.reason ?? '', ...amounts(def.actor) }

'question.answered': { feature: 'us-tide-question', actor: { shells: 3, xp: 2 }, perDay: 1, reason: 'Tucked an answer in' },
'question.pair': { …, reason: 'Same-day answers' },
```

**Workaround in place.** None: this module never calls `rewards` itself.

## Status: done

The moments table carries a readable `reason`. Nothing is left to do.
