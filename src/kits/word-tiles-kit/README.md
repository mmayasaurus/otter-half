# word-tiles-kit: Tile Engine

The rulebook and the brain behind Raft Tiles: an 11×11 board, an 82-tile seeded bag, scoring, validation, replay,
move search, three bots, the recap and the co-op par. Pure logic: no React, no platform calls, no collections, no
assets. Its only import from outside is the *types* of `@/kits/word-kit`.

The whole game is a function of `{ seed, mode, log }`. Store those (plus `rulesVersion`) and call `replay`; never store
the bag, a rack, the board or a score.

## Use it

Live verdict while the player arranges tiles (works offline):

```ts
const { dict, lexiconRev } = useDictionary('core');
const lex = dict && createTileLexicon(dict);                       // memoised, free to call in a render
const state = useMemo(() => replay(m.seed, m.mode, decodeMoves(m.log)), [m.seed, m.mode, m.log.length]);
const verdict = lex ? validateMove(state, { kind: 'place', tiles: draft }, lex) : null;   // depends on lexiconRev too
// ok            → verdict.scored.score, enable Play
// unknown-word  → verdict.word, verdict.unknown, verdict.beyondDictionary, verdict.scored (what it would score)
// anything else → REASON_COPY[verdict.reason]
```

In a Match kit game definition the reducer needs no dictionary; the screen validates words before it calls `play`:

```ts
turn: (s) => { const st = replay(s.seed, s.mode, decodeMoves(s.log)); return st.phase === 'over' ? null : st.turn; },
move: (s, code, seat) => {
  const st = replay(s.seed, s.mode, decodeMoves(s.log));
  if (st.turn !== seat) throw new IllegalMove('Not your turn');
  const r = checkStructure(st, decodeMove(code));
  if (!r.ok) throw new IllegalMove(REASON_COPY[r.reason]);
  return { ...s, log: [...s.log, code] };
},
```

The recap, one move per slice so the screen stays alive (`createParRun` works the same way):

```ts
const job = createAnalysis(seed, mode, moves, lex);
const tick = () => {
  if (job.step()) { setProgress(job.done / job.total); setTimeout(tick, 0); } else setRecap(job.result());
};
tick();
```

`phones.test.ts` runs the store → decode → replay → validate → append loop for whole games in versus and co-op.
The Match kit wrapping above was run once through that kit's own `testGame` (versus with all three bot levels, and co-op);
it is not a permanent test, because this kit imports nothing outside word-kit. The React lines are illustrative.

## API

Full types are in `types.ts`; everything below is exported from `@/kits/word-tiles-kit`.

| Area | Exports |
|------|---------|
| Rules | `RULES_VERSION` `isSupported(v)` `RAFT_RULES` `PREMIUM_INFO` `BOARD_SIZE` `CELL_COUNT` `MOORING_CELL` |
| Cells | `cellOf(row, col)` `rowOf(cell)` `colOf(cell)` `cellName(cell)` → `'row 6, column 3'` · `tileValue(letter, blank?, rules?)` |
| Lexicon | `createTileLexicon(core, long?)` `createTestLexicon(words, common?)` `TWO_LETTER_WORDS` `COMMON_TWOS` `COMMON_THREES` |
| Game | `newGame(seed, mode, rules?)` `checkStructure(state, move)` `validateMove(state, move, lex)` `applyMove(state, scored)` `replay(seed, mode, moves, rules?)` `TileReplayError { index, reason }` |
| Views | `finalScores(state)` `visibleRacks(state, viewer)` `summarise(state)` `reconcileDraft(state, seat, draft)` |
| Log | `encodeMove` `decodeMove` `encodeMoves` `decodeMoves` |
| Copy | `REASON_COPY` `BOT_LEVELS` `describeMove(scored)` → `'played TIDE across from row 6, column 3 for 12'` |
| Search | `searchMoves(state, lex, { tier?, limit?, nodeBudget?, useBlanks?, includeDenied? })` → `{ moves, complete, nodes }` · `generateMoves(…)` → the moves · `SEARCH_NODE_BUDGET` |
| Bot | `botMove(state, lex, level, rng)` `pickSwap(rack)` `rackQuality(rack)` 0..100 |
| Recap | `createAnalysis(seed, mode, moves, lex)` → `{ total, done, step(), result() }` · `analyseGame(…, { includePar? })` |
| Par | `createParRun(seed, lex)` → `{ step(), turns, result() }` · `coopPar(seed, lex)` `coopRating(shared, par)` `PAR_FACTOR` |

Stored log codes: place `p1lt1mi1nd1oe` (cell in base 36, two characters, then the letter, uppercase for a blank),
swap `ssrn?` (`s` then the letters), pass `-`.

## Do and don't

- Do check `isSupported(rulesVersion)` before replaying a stored game.
- Do validate words on the mover's phone only. `replay` never asks a dictionary, on purpose.
- Do go through `visibleRacks`. Don't read `state.bag` or the other rack in a screen.
- Do compute a par once and store it. It depends on the dictionary build, so two phones may not agree.
- Do put `lexiconRev` in the memo dependencies of a verdict: the lexicon is a live view of vouched words.
- Do pass `limit` to `searchMoves` when you only need the top few: it answers the same and takes about half the steps.
- Don't call `searchMoves`, `botMove`, `step()` or `coopPar` inside a render or a pointer handler.
- Don't change anything in `rules.ts` or `bag.ts`: those numbers define every stored game. A change means
  `RULES_VERSION = 2` with version 1 kept. Bot policy, `rackQuality`, `PAR_FACTOR` and the budget are free to tune.

## Measured

Taken on the shared 4-core cloud build machine (Node 22, load average around 45), so CPU time is given rather than wall
time. **Not measured on a real phone.**

| What | Result |
|------|--------|
| Best play (`limit: 1`), no blank, 968 positions of 40 greedy games | at most 22,955 steps, 1.5 ms CPU on average, 32 ms at worst; none cut |
| Same games, one blank, 78 positions | at most 142,164 steps, 10 ms on average, 58 ms at worst; none cut |
| Same games, two blanks, 6 positions | at most 166,480 steps, 37 ms at worst; none cut |
| Two blanks put on 60 mid-game racks on purpose | 5 cut by the budget; 1 of those missed the best play, by 6 points |
| Every play (no `limit`), two blanks | up to 832,000 steps, so the 300,000 budget cuts some of these |
| Level 1 self-play, 20 seeds | mean total 167, 40 turns |
| Level 2 self-play, 60 seeds | mean total 372 (299–487), 32 turns, about 65 ms CPU a game |
| Level 3 self-play, 20 seeds | mean total 705, 27 turns |

In Chromium at 4x CPU throttling, wall time on this machine says more about its load than about the kit: two runs of the
same positions gave a median of 34 ms (worst 214 ms) and, with the load above 50, 100 ms (worst 427 ms) without a blank;
one blank took up to 0.5 s and 1.2 s, and an opening rack with two blanks about 4 s in the busier run. So the 150 ms target
holds for most blank-free racks and not for racks with a blank. Show a thinking state before `botMove`.

**Par level.** `coopPar` over seeds 1 to 60 averages 398 (250–495), against the 400 the spec asks for. Re-measure
`PAR_FACTOR` if word-kit's answer lists change a lot.

`bench.test.ts` prints steps and milliseconds for 30 positions:
`./node_modules/.bin/vitest run src/kits/word-tiles-kit/bench.test.ts --disable-console-intercept --silent=false`.

## Differences from the spec

- **Forms of denied words are not suggested either.** word-kit's deny list holds base forms and matches exactly, so
  plurals and tenses of slurs passed the spec's test and level 3 could play them. `lexicon.ts` also denies the usual
  endings (-s, -ed, -ing, -er, -est, -ly …) of every denied word, except for words on an authored list. A few harmless
  words (`hives`) are lost as suggestions. People may play all of them.
- **Search order.** The spec visits anchors left to right. The kit visits them by the most each could score, and with a
  `limit` it skips those that cannot reach the top. The order depends on the position alone, so results still match on every
  phone, but a search cut by its budget has now looked in the best places first. Complete results are the same as before.
- **Two-letter main words** are tested with `lex.has`, so a two-letter word you two vouched for can be suggested.
- **Additions.** `reconcileDraft` is generic and keeps extra fields such as `rackIndex`; `result()` of an analysis or par run
  finishes any work left; `applyMove` throws when the game is over or the seat is wrong.
- Placed tiles in a `ScoredMove` are always sorted by cell with `blank` present only when true, so a state built by
  applying moves equals one replayed from the encoded log.

## Limits of version 1

- The search never builds main words over eight letters, nor main words of three or more letters that exist only in the
  Raft lexicon. People can play both.
- With two blanks the search may be cut by its budget. The answer is the same on every phone, but it may not be the true
  best; `complete` and `searchComplete` say so.
- The deny check is only as good as word-kit's list. A few base forms are missing there (`docs/requests/word-tiles-kit--deny-gaps.md`),
  so until they are added level 3 and the recap can still suggest those words.
- Later, not built: leave-aware evaluation, a trie or worker, other board sizes, daily best-move positions, free-order
  co-op, handicaps.

`fixtures.ts` is for tests only: it imports word-kit's `testing` entry, which must never ship.
