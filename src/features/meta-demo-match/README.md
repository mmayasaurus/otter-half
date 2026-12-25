# Three in a Row (`meta-demo-match`)

The canonical example of the match kit (`docs/api/match.md`). Hidden: reachable at `/f/meta-demo-match` only.

| File | |
| --- | --- |
| `rules.ts` | the pure game: setup, moves, result, and a hard otter that never loses (full negamax, memoised) |
| `rules.test.ts` | the rules, `testGame` over random games, and proof that "hard" never loses |
| `Board.tsx` | nine real buttons, the marks, highlights for the latest move and the winning line |
| `App.tsx` | `createMatchFeature(game, Board, …)` |
| `e2e.play.mjs` | partner game, lobby badge, result, rematch, resign, head-to-head, a game against the otter, reload |

Run it with `node scripts/play.mjs meta-demo-match` (also `--theme dark`, `--w 360`, `--unpaired`).

Known gaps: none. Later: nothing planned; this module stays small on purpose.
