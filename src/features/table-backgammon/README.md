# Backgammon (`table-backgammon`)

Spec: `docs/specs/table/table-backgammon.md`. Built on `table-core-kit`, `table-shell-kit`, `table-bot-kit`, `table-board-kit` and
`table-dice-kit`. The module stores nothing itself: matches, notices, rewards and the record are all core's.

## What is built

Everything in the spec's v1: Classic (15 checkers) and Hyper (3), with a partner (apart or together) and against the Tide at three
levels, offline too. Tap to move with a leading die, step back on a used die, Undo and an explicit End turn; forced plays; a reason for
every refusal; Catch-up and live playback; the score lines, the luck report, five feats, ten learner lines and five rules pages.

| File | What it does |
|---|---|
| `moves.ts` | How checkers move, which steps may be played ("use as much as you can"), every distinct play. Pure. |
| `rules.ts` | The `TableGame`: opening, rolls, turns, result, move codes, why-not lines, feats. Pure. |
| `turn.ts` | The turn being lined up: what a tap does, the leading die, stepping back, the play that matches. Pure. |
| `bot.ts`, `bot.worker.ts` | Counting shots, scoring a position, the three levels. |
| `content.ts` | Every sentence, the rules pages and their positions, as data. |
| `result.ts` | Score lines and luck report. |
| `board.ts` | Places on the board kit's cells, tokens, one step as animation, last-move marks. |
| `playback.ts` | One step with its sound, buzz and beats; a whole commit from its events. |
| `View.tsx`, `DiceRow.tsx`, `Shelves.tsx`, `Demos.tsx` | The match screen, the dice row, what is drawn on the board itself, the rules pictures. |
| `dev/demo.html` | Bench without the shell: `node scripts/shot.mjs "/src/features/table-backgammon/dev/demo.html?only=middle"`; also `?pages=1`, `?time=1`. |

`moves`, `rules`, `turn`, `bot` and `content` import no React and no board or dice kit: they also run in the Tide's worker. That is
why `rules.ts` draws dice with core's `nextInts` and words its roll line itself; tests hold both equal to the dice kit's versions.

## Different from the spec, and why

- **Acceptance 7, position G1.** The spec expects the 5 from the 13 to say "That would strand your 6". In G1 that 5 lands on a
  point the other side holds, and the spec's own table (4.8, first match wins) puts that reason first: "Robin holds the 8, so this
  one's stuck for now." The table is followed. The strand line is tested on another position.
- **The strand line for doubles** cannot come up while tapping: with four equal dice every playable step can be completed. It is kept for
  `explainIllegal`, where an incomplete double can arrive as a whole move.
- **The opening line stands beside the opening dice,** not between board and dice, so the board keeps its size at 360 px and does not
  jump after the first turn. The four sealed words come through the shell's caption line, once.
- **Dice at rest are single `Die`s, not a `DiceTray`** (the spec's fallback A4): the tray has no room for "6, unused, plays first".
- **Movable checkers get this module's own dots.** The kit's `legal` mark means "you can go here" and says so to a screen reader. For the
  same reason, points a line is talking about get a ring that also shows with reduced motion.
- **The strip shows the word "pips"** in the middle until somebody bears off. For learners it opens the rules, as a sheet of its own.
- **Undo needs no ref** (3.3): a complete turn without a proposal always means "start over", an incomplete one never does.
- **Lines about each level of the Tide** are facts on the level card, which is where the bot kit puts them.

## Measured

- Levels, 200 seeded Classic games each: Swell beat Ripple in 148, Surge beat Swell in 115.
- `canonicalPlays` for 1-1, 2-2 and 3-3 on 1,400 random positions with nothing in the way (up to 1,886 plays): median 7 ms, slowest
  43 ms, in Node on a busy build machine. Not measured on a phone. The first call in a cold browser tab took up to 67 ms on that machine.

## Known gaps

- When the other side's roll fits nowhere during live play, the line is shown as a caption as well as written to the log, so a screen
  reader hears it twice.
- While the other side's turn is played back, the pip counts and dice change at the end of the turn, not with each step. The shelves
  do fill one by one.

- Checked by unit test only, not on two phones: calling a match off or putting it away in the middle of a turn, and the Tide's Ripple and
  Surge levels (the scenario plays Swell). By keyboard the scenario plays three practice turns, not a whole match. Nobody has listened
  to it with a real screen reader.

## Tests

`node scripts/check.mjs table-backgammon` (engine against a brute-force generator, 600 random whole games, the Tide's levels, taps on the
real kits). `node scripts/play.mjs table-backgammon` plays a whole Hyper match on two phones, then a Classic one apart, the rules pages and
practice offline; the dice are random, so it compares the phones with each other instead of expecting particular rolls.

## Later (spec 11.6)

Match play to 3, 5 or 7 points; the doubling cube, scoring only; ghost rings of the partner's steps; "Bring them all off"; a second ply
for Surge; other traditional starts and a Head Start.
