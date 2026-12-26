# table-four-in-a-row — Four in a Row

A driftwood rack, seven columns by six, and two piles of sea-glass discs. Drop one a turn; four in a line wins. Spec:
`docs/specs/table/table-four-in-a-row.md`. This is the reference module for the other table games: copy its file layout.

## What is built (all of v1)

- **Rules** (`rules.ts`): one pure `TableGame`. Classic 7 × 6, every line direction, lines longer than four, two lines with one
  disc, the full-rack draw, a Head Start that always drops first, why-not sentences, log lines, move codes, feats.
- **Two people**: apart (ghost, then Play; free take-back until it is seen; Catch-up of the other's drop) and both present (a tap
  counts, three seconds to undo). Loser starts the rematch; after a draw the other one starts. All of it is the shell's and core's.
- **Alone**: practice against the Tide at three levels, without a connection, with hint and undo.
- **The rack** (`View.tsx`, `rack.tsx`): aim row of seven real buttons, tap anywhere in a column, slide to aim, ghost disc, fall with
  a bounce behind the wooden face, win marks and stroke, full-rack shimmer, discs that rise on undo, learner dots, Tide warnings.
  The Tide's discs carry a small wave.
- **Rules sheet**: five pages with small racks that play the real rules (`demos.tsx`).

## Files

| File | What it holds |
|---|---|
| `feature.ts`, `App.tsx` | manifest; `<TableGameScreen def={def} />` |
| `def.ts` | the wiring, and the only file that knows all others |
| `rules.ts` | the rules, `rackGeometry`, `winsNow`, `windowsOf`, `featsOf`. No React; runs in the Tide's worker |
| `coach.ts` | which learner line fits a position; where the Tide threatens |
| `content.ts` | every word, as data |
| `View.tsx` | the match: aiming, playback, marks |
| `rack.tsx`, `rack.css` | drawing only: face, feet, stroke, aim disc |
| `demos.tsx` | racks of the rules sheet |
| `bot.ts`, `bot.worker.ts` | how the Tide judges a rack; its worker |
| `*.test.ts(x)` | vectors, laws, fuzz runs, the Tide, the View in a simulated DOM |
| `e2e.play.mjs` | two phones: preview, take-back, Catch-up, a win, reload, rematch, shelf, practice offline, rules. `--unpaired`: practice offline at all three levels |
| `e2e.draw.play.mjs` | two phones, 42 discs, a draw. Run with `--file` |

## Things to know before you copy it

- Tokens come straight from `p.view`. There is no second copy of the cells; `until: p.playing` holds the last frame.
- Playback checks after every pause that its batch is still the current one. Without that a skipped or abandoned move goes on
  making sounds.
- Anything drawn above `<Board>` (our wooden face) must be `pointer-events: none`, and strokes that should lie on top of it have to
  be drawn there too: the board's own strokes are underneath.
- A slide ends with a `click` in some browsers. `View.tsx` swallows it, or the move would be proposed twice, which means "Play".
- Never remove what is under the finger on `pointerdown` (our chevrons only turn invisible): a mouse press whose target is gone
  gives no click.
- `ruleSpecs: []` means the shell hands `setup` an empty rules object. `setup` must fill in the defaults itself.

## Where it differs from the spec

- **Extra files**: `coach.ts`, `rack.tsx`, `demos.tsx` keep `View.tsx` readable and the engine free of learner text.
- **The win fanfare and its buzz** are left to the shell's result card, which plays both 700 ms later. At the line the winner hears
  `match` instead, the other side the soft `pop`.
- **Events** `line` and `draw` carry `need`, so that the log can say "four" or "five".
- **Pop on an empty column** says "Nothing to pop in column 1 yet." (table in 4.8). Vector V14 expected the "own disc" sentence for
  `p0`; the two contradict each other, and the table is the kinder answer. Not reachable in Classic.
- **Two threats at once** get a line of their own; the spec's line names one column that stops it, which would be untrue.
- **The landing spot** is also shown while a finger is still sliding, not only for a proposal.
- **Pop Out and Five in a Row** are complete in the engine and tested (V11 to V15, fuzz runs), but have no preset, so nobody can
  reach them.

## Known gaps

- Sound and haptics are wired through `@/core/fx` and tested as calls; nobody has listened to them on a phone yet.
- The screen reader part is checked by role, name and keyboard, not with a real screen reader.
- The Tide's time limit is 1.2 s at Surge. It was measured on a shared computer, not on a mid-range phone.
- With both here, a disc took 1.4 to 2.1 s to be seen on the other phone (tap to drawn, on a busy machine); the spec hopes for about 1 s.
- Not walked through in a browser here: the Oops request, calling a match off (the resting rack is unit tested), the Shell for a
  finished practice game, and text at 200 %.

## Later

Five in a Row (`five-wide`) and Pop Out (`pop-out`) as presets, with pop buttons, pop animation and a Twists page; Us vs the Tide;
one phone; an 8 × 7 rack; a step-through of finished matches; a threat count on the result card.
