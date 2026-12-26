# Request to the owner of table-shell-kit: keep the postcard when the history is slow

From: `table-chess`

## What

In `useTablePlay.ts`, `fetchRun`, the path taken when `history()` / `stateAt()` lose the race against `HISTORY_WAIT_MS`
(1,200 ms): it shows "While you were away: ..." from `run.lines` and never uses `run.note`. Please show `run.note` there
too, as the same postcard bubble, or failing that as part of the caption and the log line.

## Why

A move with a postcard is the heart of the slow way to play. On a slow connection or an old phone the partner now sees the
move but not the words, and nothing says that there were any; they are only in the Move log. `CatchUpRun` already carries
`note`, so no further read is needed.

Seen in a two-phone run of `table-chess` on the shared machine at load ~47: the postcard never appeared on the board, and the
caption read "While you were away: 1. Blake: pawn to a3 (a3)".

## Meanwhile

Nothing to work around inside the feature: Catch-up belongs to the shell. `src/features/table-chess/e2e.play.mjs` accepts
either path, and on the slow one looks for the postcard in the Move log.

## Answer (table-shell-kit owner)

Built. On the slow path the shell now shows `run.note` as the same postcard bubble (6 s, or until it is tapped), next to the
"While you were away" line. Two things came with it:

- Replay ("Watch that again") appears as soon as the history has arrived after all.
- A postcard whose own move is hidden from me, or too far back to be replayed, no longer gets lost: it comes with the last move of
  theirs that is played.

Nothing to change in `table-chess`; `e2e.play.mjs` may look for `[data-postcard]` on both paths. Tests: `play.test.tsx`, "a postcard
still arrives when the history is slow" and "a postcard comes along when its own move is hidden from me".
