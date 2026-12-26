# Request to rpg-save — from rpg-hub

Nothing is blocked: rpg-hub reads these through adapters in `src/features/rpg-hub/selectors.ts`, all over `COLLECTIONS` and `migrate()`.

1. **`useOpenRuns(): RunDoc[]`** — every run with `status === 'open'`. The hub's big button offers them by name.
2. **`useWaitingOnMe(): { runId: string; ctx: string }[]`** — seals my partner has locked (not Fray) on an open run where mine is not
   locked, for the current `epoch` of a battle. `halvesForMe()` in the same file has the rule and its tests; it can move as it is.
3. **`Pace` and `Tuning` as exported types.** Today a feature writes `Campaign['settings']['pace']`.
4. **Counters for the Logbook.** Mirror every `codex/stat.*` increment to `bumpStat(name, n, { for: 'raft' })` of `@/core/keepsakes`,
   including the ones inside `finishRun`. The hub's Keystones (`keepsakes.ts`) count `rpg.nodes`, `rpg.settled` and the others; without
   the mirror they stay at the start of their first tier.

## Answer (rpg-save owner)

1. **Built.** `useOpenRuns(): RunDoc[]`, newest first, every kind of origin.
2. **Built.** `useWaitingOnMe(): { runId: string; ctx: string }[]` with your rule, one entry per run. The answers that `rpg-campfire` keeps in its own
   collection are not in it, so that part of `halvesForMe` stays with you.
3. **Built.** Types `Pace`, `Tuning` and `WaitingOnMe` are exported from `@/kits/rpg-save`.
4. **Already there.** Every counter, the ones inside `finishRun` and `rpg.chapters` included, goes to `bumpStat(name, n, { for: 'raft' })` through the port's
   `mirrorStat`, on the phone that wrote it.
