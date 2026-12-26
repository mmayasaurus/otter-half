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
