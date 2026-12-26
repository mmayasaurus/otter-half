# Checkers (`table-checkers`)

The classic public-domain game by the English rules: slide diagonally, jump to take, jump again if you can, get a crown at the
far side. If you can jump, you must. Spec: `docs/specs/table/table-checkers.md`.

## What is built

- Classic, with a partner (apart or together) and in practice against the Tide at three levels, offline too.
- Routes: tap a piece, tap a landing. The route runs on by itself while there is no choice, stops at a fork, and shows its line,
  the pieces it takes and "Takes 2 pieces" before anything is sent. **Start over** lets go. Drag works as well.
- Double rings on the pieces that must jump, and a plain sentence for every tap that does nothing.
- All four endings, the countdown to a level game, rows of taken pieces with crowned ones counted apart.
- A single compulsory reply is played by the table for whoever has that comfort setting on; never a chain, never a last move.
- Moves are animated hop by hop, each landing a little higher in pitch; three or more in a row get a chime and a line.
- Six rules pages with little boards that play their move, seven learner lines, five moments ("A triple jump").
- In the engine only, with tests: Relaxed jumps, Giveaway and Head Start.

## Files

| File | |
| --- | --- |
| `rules.ts` | the whole engine, square tables, route helpers, why-not lines, move log, moments. Pure; also runs in the bot's worker |
| `bot.ts`, `bot.worker.ts` | evaluation, move order and levels for the Tide |
| `content.ts` | words around the board, preset, learner lines, rules pages and their positions as data |
| `playback.ts`, `pieces.ts` | engine events to animation steps; a position to board tokens |
| `View.tsx`, `Demos.tsx` | the board screen; the pictures of the rules pages |
| `def.ts` | the wiring for `<TableGameScreen>` |
| `dev/demo.html` | development only: faces of the board without the shell (`?only=fork,late`, `?pages=1`) |

The module stores nothing itself. A move is written as `11-15` or `16x23x30`; squares are 1 to 32 from seat 0's home row, and
people only ever see names like `c3`.

## Where it differs from the spec, and why

- **`setup` fills in missing rules with Classic.** The shell hands a preset's rules to the engine only as far as `ruleSpecs`
  declares them, and Classic declares none, so the engine is given `{}`. Without this, jumps were silently optional.
- **`TakenRow` draws its own pieces** with the kit's `Checker`, because the kit's `PieceRow` has no crowned checker.
- **While a move is previewed, a tap on another square the same piece can reach aims it there.** The spec had no row for it.
- **When only rings answer a tap, the ringed pieces also give a small bounce.** The rings are already there, so the kit's pulse
  alone would not be seen.
- The why-not lines and the move log live in `rules.ts`, not `content.ts`: the engine throws them, also in the worker.
- `playback.ts`, `pieces.ts` and `Demos.tsx` are split from `View.tsx`, because the rules pages share them.

## Known gaps

- **After a compulsory reply played by the table, the other phone does not animate the partner's move, and Catch-up should be
  missing too.** The cause is in the shell (`unseenRecords`); see `docs/requests/table-checkers--auto-reply-caption.md`. Until
  that is fixed, `usePlayedForMe` in `View.tsx` at least says that the table played the reply.
- **On a 360 x 640 phone that is offline with a move waiting,** two notices leave so little room that the "Add a postcard" strip
  covers the row below the board. The board and the buttons stay in view.
- **The Relaxed twist has no strength numbers.** That run never finished on the build machine.

### How strong the Tide is, as measured

| Classic | Games | Won | Drawn | Lost |
| --- | --- | --- | --- | --- |
| Surge against Swell, 900 ms a move | 12 | 7 | 4 | 1 |

The run was meant to have 20 games and was stopped after 12. The machine was busy: Surge mostly ran out of time at depth 5 to 8.
Phones were not measured. Swell against Ripple (at least 9 of 10) is a test in `bot.test.ts`.

## Not built

- Later, as in the spec: the Relaxed jumps and Giveaway presets, Head Start options, Us vs the Tide, one phone for two.
  To ship a twist: ask for its `later` mark in `src/kits/table-core-kit/catalog.ts` to go, add the preset, and **declare
  `capture` and `goal` in `ruleSpecs`** (see the first point above). `def.headStarts` needs only the two options.

## Checks

- `node scripts/check.mjs table-checkers`: types and unit tests, with move trees to depth 6, four endings and random games.
- `node scripts/play.mjs table-checkers`: nine steps on two phones. Passed in light at 390 x 844, and in dark at 360 x 640 with
  reduced motion. It covers a match apart, a fork, a whole game with replies played by the table, the card, a rematch, a move
  made offline, and practice offline at Swell.
- Not tried in the running app: speed Off, "Play forced moves for me" switched off, 200 % text, the other piece styles, Ripple
  and Surge without a connection, and closing the app with an unsent move.
