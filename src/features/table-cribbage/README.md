# Cribbage (`table-cribbage`)

Six cards each, two into the crib, a race of pegs to 121 or 61. Spec: `docs/specs/table/table-cribbage.md`.

## What is built

All of the spec's v1 list (11.7):

- Complete rules at 121 and 61, parallel sealed discards, automatic go and last card, wins on the exact point.
- Solo against the Tide at three levels, also without a connection.
- The show: both hands and the crib on one screen, every point a chip that lifts its cards.
- Count it yourself, with claims kept on the phone until they are sent.
- Head Start (15, or 8 in the short game), five rules pages with small moving tables, feats, luck and score lines.
- Sound, haptics and motion of spec section 8, through `@/core/fx` and the cards kit.

| File | Holds |
| --- | --- |
| `score.ts` | pegging points, the show, claims, average value of a hand (pure) |
| `rules.ts` | the `TableGame`: deals, moves, masking, events, codes (pure) |
| `playback.ts` | the position after each event of a commit, and how much to hurry (pure) |
| `recap.ts`, `coach.ts`, `bot.ts` | result lines, learner lines, the Tide (pure) |
| `content.ts` | every word |
| `View.tsx`, `usePlayback.ts`, `ShowPanel.tsx`, `CountPanel.tsx`, `art.tsx`, `demos.tsx` | the table |
| `def.ts` | the only wiring point |
| `dev/` | the View without the shell: `node scripts/shot.mjs /src/features/table-cribbage/dev/demo.html --w 360 --full` |

This module stores nothing in the couple's documents by itself; the core kit does. On the phone only:
`table-cribbage.seen.{matchId}` (last show dismissed) and `table-cribbage.count.{matchId}` (claims).

## Checks

- `node scripts/check.mjs table-cribbage`. For each of the four rule sets 1,000 random matches end inside the move limits of the spec, and
  60 more are played with the kit checking every law at every position.
- `CRIB_FULL=1 ./node_modules/.bin/vitest run src/features/table-cribbage/rules.test.ts` raises those 60 to 1,000, as the spec asks. It needs
  more than ten minutes of processor time and **has not been run to its end yet**: the shared machine was too busy.
- `node scripts/play.mjs table-cribbage`: two phones; `--unpaired`: whole matches against each level without a connection.
- `node scripts/play.mjs table-cribbage --file src/features/table-cribbage/e2e.match.play.mjs`: a whole match to 61.

## Where it differs from the spec, and why

- **Test hooks.** The cards kit marks visible faces with `data-tc-card` (a number), so there is no second `data-card` or `data-playable`.
- **A card over 31** is announced by the kit as "not playable"; the words "would pass 31" come when it is tapped.
- **Quiet scores** in Count it yourself are dropped by `eventFor`: the kit does not allow an empty line from `describe`.
- **Feat lines carry no names.** `feats` receives none; the card shows them next to who won.
- **`Show.pegged` and `CribState.pegged`** were added, for the "Pegging this deal" row.
- **The sort button and arranging by drag** appear from 480 px of height. Below that their 44 px row would squeeze the table.
- **On short phones the show panel** has both scores in its heading instead of the peg track, so all three sets fit.
- **Prompts for the discard** stand beside the cut card, where there is room for two lines, not in the caption line.
- **`table-cribbage.seen`** is not cleared at the end of a match: that would open the last show again.
- **While a panel is open** the table under it cannot be reached; the turn bar and header still can.

## Later (spec 11.7)

Second look at the discard, double games, one phone for two, claiming what the other missed, lowest score wins, the five-card game,
cutting for the first deal.
