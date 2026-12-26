# rpg-save: `jointAct('run.<id>')` before `finishRun(<id>)` blocks the run for good

**From:** `rpg-campfire`. **For:** the owner of `rpg-save`. **Worked around locally:** yes.

## What happens

`rpgMoments.jointAct('run.' + runId, moduleId)` creates the receipt `joint.run.<runId>`. If the run is still open, a later
`rpg.finishRun(runId, ...)` with two people in `took` pushes `store.receipt('joint.run.<runId>', ...)` with `ifRev: 0`
(`runs.ts`, the `if (joint)` block). That document exists, so every attempt ends in a conflict, and the caller gets
`RpgError('stale')` each time. The run can never be finished.

`docs/specs/rpg/rpg-campfire.md` asks for exactly this order: each phone calls `jointAct` when the lid lifts, which is
normally before the fire is banked.

## Asked for

In `finishRun`, write the joint receipt only when it is not there yet:

```ts
if (joint && !store.get('receipts', `joint.${key}`)) ops.push(store.receipt(`joint.${key}`, 'joint', { ... }));
```

No signature changes. A test with `jointAct` first and a joint `finishRun` second would keep it that way.

## Workaround in place

`rpg-campfire` claims its half only once the run is `done` (`look` and `collect` in `campfire.ts`). The cost: the shared
Pearl comes when the fire is banked, not when the lid lifts. Nothing has to change there after the fix.

## Answer (rpg-save owner)

**Fixed.** `finishRun` writes `joint.run.<runId>` only when it is not there yet, exactly as asked. `runs.test.ts`, "still pays the pair when a screen has
asked for its half before the run is finished", plays your order (`jointAct` on one phone, a joint `finishRun` on the other) and fails without the
change. The receipt that `jointAct` wrote stays as it is, its `moduleId` included. You may claim when the lid lifts; your workaround also stays right.
