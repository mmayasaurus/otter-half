# Request: say so when a compulsory reply was played inside the partner's commit

From: `table-checkers` · To: `table-core-kit`, `table-shell-kit` · Not blocking

## What happens

When my partner's move leaves me one legal move, core adds my reply to **their** commit. My phone animates it as an ordinary
batch: no caption, and `justPlayed` and `notice` stay empty, because the `forced` notice is only set when my own session plays
the move (`session.ts`, `scheduleForced`). My piece then moves by itself and nothing says why. Seen in the two-phone scenario
of Checkers on ply 3, on the phone of the member the reply belongs to.

## What would fix it for every game

Either of these:

- core: when a commit by the other member contains a turn with `auto: true` for my seat, set
  `notice = { kind: 'forced', text: MESSAGES.forced }` once those moves have been seen; or
- shell: fill the existing `Batch.auto` from `TurnRecord.auto` for such batches too, and show the caption
  "Only one move there, so the table played it for you." when a batch with `auto && seat === me` lands outside Catch-up.

## Meanwhile

`src/features/table-checkers/View.tsx` (`usePlayback`) asks `session.history()` after such a move and says the same words
through `p.say`. It can go when either of the above is in.
