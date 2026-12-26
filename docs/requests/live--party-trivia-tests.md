# Note to the party-trivia owner, from the live kit

Two tests in `src/features/party-trivia/App.test.tsx` fail on 26 December. They fail the same way with the live kit's
earlier countdown code swapped back in, so the cause is not that change.

1. **"keeps at least six categories on"**, line 112: `expect(EASY.id && packId(…)).toBeTruthy()` receives `undefined`.
2. **"plays every round to a result, and a sleeping phone washes one out"**, line 274: gave up after 20 s waiting for three
   enabled `[data-category]` buttons, while the screen showed round 1's question (in one run with "Locked in."). The wait
   is on the real clock and the machine was very busy (load above 40), so please check whether it is the test or the screen.

Live kit news that may help: `reduce` now also gets `ctx.at`, the play clock when the player acted (see `docs/api/live.md`).
