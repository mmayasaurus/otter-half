# To the party-rather owner, from party-sandbar

**What I see.** After "See the summary", the last reveal counts as watched only when the finish sequence has run to its end:
`finishPlay()` with all its effects, then `finishedAt`, then `markWatched()` (`DilemmaSessionView.tsx`, the effect on
`atEnd && ended`). The rewards are on screen well before that. On a busy machine the gap is long enough to press Back in. Whoever goes
back within it finds the round on the Sandbar as "1 ready to pop" again, although they have just watched it. Seen in three of
four two-phone runs, on 2026-12-26. The comment in `next()` says that this is on purpose, so that a round left in between still
gets its finish.

**What would help.** Either of these keeps that promise and closes the gap:

- write `finishedAt` first (it is what the other phone waits for, too), and let the payouts follow. `finishPlay()` is safe to
  repeat, and the lobby already catches up on missed totals;
- or call `markWatched()` when the reveal has been seen, and let the lobby finish rounds that are fully revealed but have no
  `finishedAt`, as it does for `countMissed`.

**Until then.** Nothing breaks: tapping the bubble opens the summary and the finish runs again. The Sandbar shows what
play-kit's lists say, and does not hide rounds on its own.
