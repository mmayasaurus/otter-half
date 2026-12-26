# Tug of Tides (`arcade-seaglass-duel`)

A sea-glass swap game for two. The deal gives each partner three of the six colours; whoever clears a piece, it pays its
owner. Two swaps each, then the board is passed on. Spec: `docs/specs/arcade/arcade-seaglass-duel.md`.

## What is built

| Mode | Where | Notes |
| --- | --- | --- |
| Pass the Board | `/pass/m/:id` | Match kit game `arcade-seaglass-duel.pass`: colour deal, ownership scoring, two swaps a turn, head start, alternating opener, drift each round, end rules and ties, turn replay, live watching, result card, weekly rope |
| Practice with the otter | `/pass/m/:id` | the same screen with the AI seat, three comfort levels, no rope |
| Same Tide | `/` | 20 swaps on a seeded board; free runs (offline too), blind and chase challenges through arcade-kit, biggest-splash replays |
| All matches | `/pass` | the Match kit's lobby; new boards go through our start sheet so the opener rule holds |

## How it is put together

- `rules/` is pure and tested. `duel.ts` is the game (`createDuelRules(engine)` takes the swap engine as a parameter, so
  exact numbers can be tested), `recap.ts` plans what a phone has to play back, `tideLog.ts` packs the swaps of a dip.
- `ui/stage.ts` is the class behind a passed board: it knows what the phone **shows**, as opposed to what the document
  says. It plays my swap at once, acts out the partner's, lets the meters trail the cascades and always ends on the
  stored board. No React inside; `useSharedBoard` binds it.
- `screens/status.ts` holds every banner line of the match screen, in one pure function.
- `data.ts` holds the device preferences, the rope and the move logs.
- Documents: matches live in the Match kit's collection. Our own is `arcade-seaglass-duel.tides`
  (`<challengeId>.<memberId>` → seed, rules version, score, encoded swaps), written only once a dip belongs to a challenge.
- `RULES_VERSION` goes up with any change to the engine, the deal or the scoring. Boards from another version show a
  card and cannot be continued.
- `window.__tot` (development builds) lets the two-phone scenario swap on the canvas board.

## Tuning

The constants of the spec passed the gate as they were. 1,000 bot matches on the real engine
(`TOT_FULL=1 ./node_modules/.bin/vitest run src/features/arcade-seaglass-duel/rules/balance.test.ts`):

| Measure | Result | Gate |
| --- | --- | --- |
| Opener wins, of decided matches | 46.1% | 45 to 55% |
| Rounds (p10 / median / p90) | 3 / 5 / 6 | median 4 to 8 |
| Ties | 15 | |
| Stopped by the round cap | 0 | |

The normal suite plays 300 matches.

## Deviations from the spec

- The status line sits in the frame's banner, which is a live region and always on the screen, instead of a second line in
  the turn strip. Gift lines, milestones and the turn summary show under it for four seconds.
- "Replay Jo's turn" and "Skip" sit in the turn strip, not in a footer, so the board keeps its size when the turn passes.
  "Replay" stays available for the whole turn.
- The result line is the banner's title; the result card below holds the figures, the rope and the Shells line.
- While the finishing swaps still play, the frame is told that the match goes on, so neither "Rematch" nor the result
  gives the ending away.
- The Same Tide HUD shows score and best; the swaps left are in the kit's pill below it, not in both places.
- "Let it drift" says that the kit records the board for the other partner. It is offered from the fourth swap on;
  before that the kit simply puts the board away.
- After the kit's reveal, both splashes appear about four seconds after the shells open and play once they are in view.
  The spec waits for the reveal's own button, but that one reads "Back to shore", so it goes back.
- "Jo is here" follows the "Being here" level in Privacy: somebody who hides where they are is not shown on the board.
- "Wave at Jo" stays away while the other partner has the board open.

## Known gaps

- A Same Tide dip cannot be resumed after closing the app. Nothing is submitted and no attempt is spent.
- A biggest splash can only be replayed if the dip was played on a device that still has its log (the last 12 runs) when
  the challenge is made.
- Boards of an old rules version stay in "All matches" until the kit's stale rule clears them.

## Later

- Next tier: Race the Tide (`/race`), resumable sealed dips through the kit's run drafts, "what would this pay" on tap.
- Ideas: co-op boards where one partner makes only row Waves and the other only column Waves; drafting colours; best of
  three with a carried head start; calling off an old board; records for the biggest single swap; a "partner's finger" peek.
