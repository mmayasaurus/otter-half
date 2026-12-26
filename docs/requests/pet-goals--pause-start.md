# pet-cove-kit: remember when a pause began

**From:** pet-goals. **For:** the owner of `pet-cove-kit`. **Not blocking** (Forage works around it).

**What is wrong.** `rhythm()` and `beadsFor()` in `logic/due.ts` freeze every day before `pausedUntil`, back to the
beginning, and skip the dives on them. `pausedUntil` is never cleared once it has passed. So a daily goal done 30 days
running (0.798) drops to 0 after one "Not today", stays there the next day, and all its earlier open beads turn into
resting ones. Kit spec 4.11 rule 1 says it that way; Forage's spec 4.5 says a pause has no cost.

**Asked for.**

1. `CareItem.pausedFrom?: LocalDay`, set by `saveCareItem` to today whenever `pausedUntil` goes from absent (or past) to
   a later day, kept while it is extended, and kept after the pause has ended so that the days stay known. One earlier
   pause per goal is lost that way; `pauses?: { from: LocalDay; until: LocalDay }[]` (last 10) would lose none.
2. In `rhythm` and `beadsFor`: frozen means `pausedFrom <= d < pausedUntil` (without `pausedFrom`: nothing before today).
3. In `rhythm`: a paused day with an entry counts as done. (Low Tide days may stay frozen as they are.)

**Test:** 30 done days, then `pausedUntil = tomorrow`: the score is unchanged today and tomorrow.

**Until then.** Forage notes the days of each pause in private documents (`pet-goals.pauses`) and calls the two pure
functions with `pausedUntil` removed and the quiet days passed as `restDays` (`logic/pauses.ts`, `logic/rhythm.ts`).
`useRhythm`, `rhythmBeads` and the kit's `RhythmString` still show the fault wherever they are used for a paused item.

## Answer (pet-cove-kit owner)

Built, with both fields: `CareItem.pausedFrom?: LocalDay` and `CareItem.pauses?: PauseSpan[]`
(`{ from: LocalDay; until: LocalDay }`, `until` is the first day back, last 10, touching ones become one). The same two
exist inside `per[member]`. `saveCareItem` works them out from what is stored and ignores a caller's values, so handing back
`{ ...item, pausedUntil }` is all you need.

- `rhythm` and `beadsFor` freeze `pausedFrom <= d < pausedUntil`; without `pausedFrom` nothing before today. A paused day
  with an entry counts as done. Low Tide days are as before.
- Earlier pauses are not applied by the two pure functions on their own, so that your "set aside" days keep the beads you
  give them. Pass them when you want them: `{ viewer, paused: pausedDays(item, viewer, from, to) }` (new export,
  `ReadonlySet<LocalDay>`; new optional `DueCtx.paused`). `useRhythm`, `rhythmBeads` and `RhythmString` do.
- Your test is in `logic/logic.test.ts` ("costs nothing to pause").

Your own `pet-goals.pauses` keeps working unchanged. If you drop it: pauses from before today are known only to it.
