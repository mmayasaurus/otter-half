# Reversi — `table-reversi`

Two-sided river pebbles on wet sand: trap a line, turn a line, most pebbles wins. Partner matches (apart or together) and
practice against the Tide, both through `TableGameScreen`. Spec: `docs/specs/table/table-reversi.md`.

| File | What is in it |
| --- | --- |
| `rules.ts` | the engine: lines, moves, passes, ends, scores, feats. Pure, also runs in the bot's worker |
| `board.ts` | from cells to the board kit's tokens, marks and animation steps. Pure |
| `View.tsx`, `parts.tsx` | the board, the strip above it, the preview rings, the note about a skipped turn |
| `Demo.tsx` | the small beaches on the rules pages, drawn from the pictures in `content.ts` |
| `content.ts`, `coach.ts` | every sentence; which learner line fits a position |
| `bot.ts`, `bot.worker.ts` | how the Tide judges a beach, at three levels |
| `def.ts` | the wiring |

## Good to know

- **Dark starts, and dark changes.** Seats belong to people for good; `dark` is per match. Only `tonesOf` turns it into a drawing.
- **A pass is part of the move that caused it.** There is no pass move, and nobody is told about a turn they cannot take.
- **Move codes are cell numbers** (`"43"`), because `d3` is a different cell on another board size. `cellName` is for people.
- **The state is ready for the later presets**: 6 × 6, open centre and corner head starts are built and tested in the engine,
  and are not offered yet.

## Differences from the spec

- `board.ts`, `parts.tsx`, `Demo.tsx` and `coach.ts` are extra files, to keep `View.tsx` short and the pure parts testable.
- The balance bar moves along with the turning pebbles instead of jumping afterwards. Marks of the previous move are hidden while
  the next one is playing.
- The holds for a pass (700 ms) and the end (250 ms) follow the animation speed, as the shell's time limit does.
- A head start counts as the lead at the start of a game, for "the lead changed hands".
- Golden game R10 also earns `last-pebble`: by the spec's own definition the winner was behind before the final move.
- Rules page 1 shows its row on a small 4 × 3 beach, because the board kit has no single-row grid. Page 4 is the final position of R10.

## Known gaps

- After a match too short to earn a reward (a wipe-out, mostly), the result card names the loser as the next starter, but
  core flips a coin. Asked for in `docs/requests/table-reversi--rematch-starter.md`. Whoever starts is dark either way.

## Later

Small board and Open centre (add the presets), Head Start (add `def.headStarts`), Us vs the Tide and one phone (when core and shell
switch them on; the strip already has the words), stepping through a finished game.

## Checking it

`node scripts/check.mjs table-reversi`, `node scripts/play.mjs table-reversi`. The bot tests ignore the clock, so they give the same
answers on every machine.
