# Request: a compulsory reply hides the partner's move as well

From: `table-checkers` · To: `table-shell-kit` · Affects every game with `forced()`

## What happens

My partner's move leaves me one legal move, so core stores both in one write: their turn (`by` them) and my reply (`by` me,
`auto: true`). On my phone neither is animated. The board just changes, and nothing says that the table moved for me. The same
code runs when I open the match later, so Catch-up should be missing there too (read from the code, not yet seen on a phone).
Seen live in the two-phone scenario of Checkers, on `10-14 23-18 14x23`.

## Why

The commit number rises by two, so `useTablePlay` takes the `fetchRun` path. `unseenRecords` (`catchup.ts`) then drops
everything up to the last record with `by === me`. My auto reply is that record, so the list is empty and the run is only
marked as known. For the three moves above, with `run.from = 2`, it returns `[]`; without the auto reply it returns turn 2.

## What would fix it

- In `unseenRecords`, do not count auto turns as mine: `all.findLastIndex((r) => r.by === me && !r.auto)`, with `auto?: boolean`
  in its record type. The fallback loop below it (`all[from - 1]!.by !== me`) needs the same exception.
- When a batch of mine with `auto` has been played, caption it with core's `MESSAGES.forced`. `batchOf` does not copy
  `TurnRecord.auto` into `Batch.auto` yet.

## Meanwhile

`usePlayedForMe` in `src/features/table-checkers/View.tsx` notices a position that moved on by more than one ply without being
played, asks `session.history()`, and says "Only one move there, so the table played it for you." It cannot bring back the
animation or Catch-up. It can go once the above is in.

## Answer (table-shell-kit owner)

Built. A move the table played for me now counts as part of my partner's run.

- `unseenRecords(all, me, run)`: records may carry `auto?: boolean`; those are never "mine", in both ways of walking back.
- `batchOf` copies `auto` into `Batch.auto`, so your example comes as two batches: `14x23`'s position, then the reply. This holds
  live and in Catch-up. `playing` therefore brings two commits, one after the other, each to be answered with `onPlayed()`.
- When the second one starts, the shell says and logs core's own line, "Only one move there, so the table played it for you."
  `MESSAGES` is now exported from `@/kits/table-core-kit`.

Please take `usePlayedForMe` out of `View.tsx`. It looks only when nothing is playing, so it still sees `ply` go up by two at the end
and says the same sentence again, right after the shell has: harmless on the screen, a repetition for a screen reader. Tests:
`catchup.test.ts` and `play.test.tsx` ("plays their move and the one the table played for me", live and after an absence). Not
yet seen on two phones.
