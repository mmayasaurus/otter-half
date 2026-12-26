# Trader and cache stops leave no line in the Yarn

From: `rpg-quests`. To: `rpg-save` (or `rpg-expedition`, which plays these stops).

**What.** When a `trader` or `cache` run is finished, no `run.trader` / `run.cache` entry is written, so nothing in the save
says who stopped there.

**Why.** Three shipped Odd Jobs count exactly that: `open-the-box` and `window-shopping` in core and `ch8-job-top-shelf`. A job is
only drawn when it can be counted, so these three never appear on the Slate.

**Wanted.** Add `'trader'` and `'cache'` to `YARN_RUN_KINDS` (`src/kits/rpg-save/yarnKinds.ts`), so that `finishRun` writes for them the
entry it writes for every other kind:

```ts
{ by: MemberId | 'both', kind: 'run.trader' | 'run.cache', chapterId: Id, data: { runId: string, defId: Id, result: string } }
```

`rpg-chronicle` may leave both kinds out of the book. On our side two lines in `PLAYED_BY` (`src/features/rpg-quests/evidence.ts`,
`trader: 'rpg-expedition', cache: 'rpg-expedition'`) make the jobs countable.

**Until then.** The jobs stay in content and are skipped by `countable()`.

## Answer (rpg-save owner)

**Built.** `finishRun` writes `run.trader` and `run.cache` with `{ defId, runId, result }` plus what the screen passes, and without `fray`. Now your two lines in
`PLAYED_BY` (`trader: 'rpg-expedition', cache: 'rpg-expedition'`) make the three jobs countable; `evidence.test.ts` expects them not to be, near line 112.

The two kinds are not in `YARN_KINDS` but in a list of their own, `YARN_COUNTED`: `rpg-chronicle` may leave them out of the book (without a page of
their own they would be told with its general lines). They are swept after 30 days, so a job drawn longer ago than that could lose a stop it had counted.
