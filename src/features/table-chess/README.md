# Chess (`table-chess`)

The whole game for two phones, at the pace of letters: one move a day with a postcard, or a quick match when both of you are
at the table. Practice against the Tide works without a connection. Spec: `docs/specs/table/table-chess.md`.

## Where things are

| File | What it holds |
|---|---|
| `engine.ts` | The only file that touches the inside of `chess.js`; cells, seats and colours; a small cache of legal moves |
| `rules.ts` | `ChessState`, moves, draws and claims, position keys, Head Start, move text |
| `explain.ts` | Why a move is not possible, and the line for the log |
| `feats.ts` | Feats, the result-card line, the learner's hints |
| `content.ts` | Every word, as data |
| `bot.ts`, `bot.worker.ts` | The Tide: evaluation, search, levels |
| `View.tsx`, `Promotion.tsx`, `pieces.tsx`, `playback.ts` | Trays, board, input, promotion, the falling king, moves as animation steps |
| `demos.tsx` | The six little boards of the rules pages |
| `def.ts`, `App.tsx`, `feature.ts` | Wiring and manifest |

The module writes no documents: matches, turns, practice games, results, rewards, notifications and undo belong to the table kits.
Light is whoever moves first, never "seat 0". `seatOf` and `colourOf` in `engine.ts` are the only two places that convert.

Changing `ChessState`, the move text or a rule means raising `version` in `rules.ts`, which strands matches in progress. Prefer
additions. When `chess.js` is upgraded, `engine.test.ts` fails first if one of its internal members has moved.

## Checking it

```bash
node scripts/check.mjs table-chess
node scripts/play.mjs table-chess
node scripts/play.mjs table-chess --theme dark --w 360 --h 640
```

## Where it differs from the spec

- **Castling out of check** says "No castling out of check." The table in 4.9 would answer with the general check line first, which would
  make that castling line impossible to reach.
- **Feats, hints and the score line** are in `feats.ts`, not in `def.ts`, so that they can be tested without React.
- **The Tide and repetition.** A position it has already seen twice counts as at most 0, not as exactly 0. Otherwise a losing Tide would
  shuffle for ever instead of calling the draw. It also stops early when more than half its time is used, like the kit's own search.
- **Mate in one is seen at every depth**: a check right after the Tide's own move is always looked into, so a slow phone that only finishes
  the first look still finds it.
- **The pause after a mate** is 100 ms here, because the shell waits another 600 ms before its result card: 700 ms together.
- **Postcards** survive a change of move: the shell keeps the text now, so the limit in 3.5 of the spec is gone.
- **Reason line.** It appears when the shell says the match has ended, not as soon as the result is known, so it cannot give away a mate
  that is still being played back.
- **A captured piece under a ghost** is drawn faintly, so that a proposed capture can be read at a glance.
- **After a mate** the tray says "Checkmate" instead of "Check".
- **`minViewPx` is 0, not 432.** Just below its threshold the shell's floating caption never settles and the board would change size
  without end (`docs/requests/table-chess--caption-float-loop.md`). At 360 × 640 the squares are 44 px, and smaller while
  something takes some of the height: 38 px in offline practice (level chip and a two-line "Offline" strip). Below 40 px, tapping
  works and dragging is off.

## Known gaps

- When the history takes over 1.2 s to read, the shell lists the partner's moves as text instead of replaying them, and the postcard is
  then only in the Move log (`docs/requests/table-chess--postcard-on-slow-history.md`).
- Positions that are dead for a reason other than missing material (a locked pawn wall, say) are not ended by the table. Agree, call it, or
  wait for the seventy-five-move rule.
- One two-phone run out of the many made here saw a tap on a piece select nothing, on a very busy machine. The cause was not found; a
  recorded run of 42 moves afterwards lost none. If it is ever reported, start with `useSelectMove` and the shell's `interactive`.
- Surge usually answers in about a second, but once took 5 s on the overloaded build machine. The 2.5 s goal has not been measured on a phone.
- The strength of the three levels has only been measured between bots, not against people, and not on a real phone.

## Later

The whole letter as a keepsake (step through a finished match with its postcards) · Us vs the Tide and one-phone mode once the kits
switch them on · postcard ideas of its own · a shuffled back rank and a small quick board · one conditional reply · a kind look back at key
moments · an optional sand timer. Never: ratings, streaks, accuracy scores or copy that scolds.
