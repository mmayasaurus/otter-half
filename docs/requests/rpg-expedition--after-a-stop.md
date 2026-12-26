# rpg-expedition: what follows a stop, in one write

**From:** `rpg-expedition` · **For:** `rpg-save` · Nothing is blocked. `src/features/rpg-expedition/data.ts` does all of this today with a claim in
`rpg-expedition.trips` and a second write; these would make each one atomic.

## 1. `finishRun` settles buffs and the tide

**What.** In the batch that closes a run of an expedition: remove every buff with `charges === 1` whose `scope` matches the run (`untangling` for
untangle, knotty and snarl; `check` for a scene or tie-up whose outcome carries a `band`), unless the result is `regroup` or `withdrew`.

**Why.** Today a phone claims `buff.<runId>` and patches the expedition afterwards. If it closes in between, a spent buff stays.

**Wanted.** No new signature. The supplies lost after a regroup should stay with `rpg-expedition`: only walking back to the map costs them, "Once more" does not.

## 2. `openNode` pays for two agreeing picks

**What.** With `decidedBy: 'agreed'`, in the same batch: `tether + 1` (at most 5), counter `rpg.insync`, and the joint act `route.<expId>.<row>`.

**Wanted.** The same result shape plus `inSync?: true`. Until then: `settleFork`.

## 3. `rpg.pack(expeditionId: string, counts: Record<Id, number>): Promise<boolean>`

**What.** Takes my materials and adds them to `supplies` in one batch, once per member and expedition. `false` when I cannot afford it.

**Why.** Two transactions now. A phone that closes exactly between the second one and its note loads the same pockets twice.

## 4. `openRun` for the second half of a stop

**What.** `origin: { expeditionId, nodeId, then: true }`, which neither moves `at` nor closes the expedition's open run.

**Why.** Follow-ups have a `free` origin, so the hub counts them as side runs, they start with Tether 0, and a solo one counts toward the day's
off-path XP limit.

## 5. The item on a `break` receipt

**What.** `ReceiptDoc.item` exists for `break`, and no hook shows it. `ReceiptRow` could carry `item?: ItemSeed`.

**Why.** Barnaby's "Brought back" slot. Until then every phone keeps a slim copy of its own Kitbag in `rpg-expedition.kitlog`.

## 6. Yarn details lost on a regroup

**What.** `finishRun` drops `outcome.yarn` and the round count when the result is `regroup`. Keeping `rounds` would let a summary say something about the sit-down.
