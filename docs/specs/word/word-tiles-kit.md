# `word-tiles-kit` — Tile Engine

Kind: kit · Size: M (upper end) · Priority: 2 · Depends on: `word-kit` (types, `Dictionary`) · Used by: `word-raft-tiles`
Lives in `src/kits/word-tiles-kit/`, public entry `index.ts`. No React, no platform calls, no collections, no assets.
Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/word/_overview.md` (sections 3.3, 3.4, 4.5).

Conventions used below: the board is 11×11; a cell is `(row, col)`, both 0-based, top-left is `(0, 0)`;
`cell = row * 11 + col` (0..120). A rack letter is a lowercase `a`–`z` or `?` for a blank. Seat 0 always moves first.

---

## 1. Summary and fantasy

The Tile Engine is the rulebook and the brain behind **Raft Tiles**, the couple's slow tile-crossword: two otters
laying driftwood letters on a small raft, a word or two a day, for days. The engine knows the board (an 11×11
"whirlpool" of our own premium cells), the 82-tile bag, how every play scores, whether a play is legal, and what
the best play would have been. It also plays as a patient bot at three strengths and writes the post-game recap.

It matters for two because it makes the game **impossible to desync and impossible to argue about**: both phones
rebuild the whole game from one seed and one list of moves, an invalid word is simply declined with the word
named (no penalty, and the partner can vouch for it), and the recap separates luck from choices so a loss can be
"the bag hated me" rather than a verdict.

---

## 2. Modes and two-player model

The engine is pure logic. It supports three modes; the consumer (`word-raft-tiles`) owns storage and screens.

| Mode | Seats | Score | Racks | Notes |
|------|-------|-------|-------|-------|
| `versus` | partner vs partner | one per seat | own rack only (casual secrecy) | async turns, draw possible |
| `coop` | partner + partner | **one shared score** | **both racks open** to both | same turn order; chase a par |
| `solo` | one partner vs the bot | one per seat | own rack only | identical rules to `versus` |

**How two phones stay in step.** The only durable game data is `{ seed, mode, rulesVersion, log }` where `log` is
the ordered list of encoded moves. Everything else (board, both racks, the bag order, scores, whose turn, phase) is
recomputed with `replay(seed, mode, moves)` on each phone. Nothing hidden is stored, so there is nothing to leak,
merge, or reveal.

- **Taking a turn (the mover's phone):** the player arranges tiles locally; `validateMove` gives a live verdict
  and score preview with no network. On "Play", the consumer appends the encoded move with **compare-and-set**
  (through the Match kit, one write per move). Conflict means the log changed underneath (the same partner on a
  second device): re-read, `replay`, `reconcileDraft`, show the board again.
- **Receiving a turn (the other phone):** the match document updates within about a second when online, or on the
  next connection. The phone calls `replay` on the new log and animates `history[last]`.
- **Replay never consults the dictionary.** Words were checked once, on the mover's phone, at the time of the
  move. This is deliberate: two phones can run different dictionary builds, and a vouched word can later be
  removed from the Raft lexicon; neither may ever change a game already played.
- **Racks are casually secret** (overview 3.4): in `versus`, a curious partner could derive the other rack from
  the seed. `visibleRacks()` is the single place that decides what a screen may show. Acceptable for a couple.
- **Partner offline or away:** nothing in the engine waits for anyone. The player can still arrange tiles,
  preview scores, validate words, ask for a vouch, and read the recap. Only the append needs the server; if the
  phone is offline the consumer keeps the draft and sends when back. If it is the partner's turn, the consumer
  offers the other games in progress and a `solo` game (the bot never needs the partner).
- **Realtime channels and private documents:** none are used by the engine. (The consumer may keep an unsent
  draft in a private document so it survives a reload; shape suggested in section 5.)
- **Version skew:** the stored `rulesVersion` must equal `RULES_VERSION`; `isSupported()` lets an older build
  refuse politely ("Update the app to keep playing this game") instead of replaying with the wrong rules.

---

## 3. Screens and flows — for this kit, the public API

The kit has no screens. Everything below is exported from `@/kits/word-tiles-kit`. Names refine the sketch in overview 4.5; the one
structural change is that functions take a **`TileLexicon`** (built from the word-kit `Dictionary`) instead of the
raw `Dictionary`, because the board needs two things the `core` dictionary does not have: two-letter words (they exist
only in `word-kit`'s `long` scope, which loads later or not at all) and a
"common" judgement for two- and three-letter words. See 3.2.

### 3.1 Rules, constants, small helpers

```ts
import type { Dictionary, PrefixRange, Tier } from '@/kits/word-kit';

export type Seat = 0 | 1;
export type Rng = () => number;                         // [0, 1); pass () => gamekitRng.next()
export type Premium = 'none' | 'ripple' | 'swell' | 'current' | 'surge' | 'mooring';
export type TileMode = 'versus' | 'coop' | 'solo';

export interface TileRules {
  version: 1;
  size: 11;
  premiums: readonly Premium[];                         // 121 entries, row-major
  values: Readonly<Record<string, number>>;            // a-z; a blank is always 0
  distribution: Readonly<Record<string, number>>;      // a-z counts (80 letters)
  blanks: 2;
  rackSize: 7;
  fullRackBonus: 35;
  swapMinBag: 7;                                        // a swap needs at least this many tiles in the bag
  stallTurns: 4;                                        // consecutive scoreless turns that end the game
  coopClearBonus: 25;                                   // co-op only: both racks empty at the end
}
export const RULES_VERSION = 1;
export const RAFT_RULES: TileRules;
export function isSupported(rulesVersion: number): boolean;      // rulesVersion === RULES_VERSION

export const BOARD_SIZE = 11;  export const CELL_COUNT = 121;  export const MOORING_CELL = 60;
export function cellOf(row: number, col: number): number;
export function rowOf(cell: number): number;  export function colOf(cell: number): number;
export function tileValue(letter: string, blank?: boolean, rules?: TileRules): number;
export function cellName(cell: number): string;                  // 'row 6, column 3' (1-based, for labels)

export const PREMIUM_INFO: Readonly<Record<Premium, { name: string; effect: string; letter: 1|2|3; word: 1|2|3 }>>;
//  ripple  → { name: 'Ripple',  effect: 'Letter ×2', letter: 2, word: 1 }
//  swell   → { name: 'Swell',   effect: 'Letter ×3', letter: 3, word: 1 }
//  current → { name: 'Current', effect: 'Word ×2',   letter: 1, word: 2 }
//  surge   → { name: 'Surge',   effect: 'Word ×3',   letter: 1, word: 3 }
//  mooring → { name: 'Mooring', effect: 'Start here · Word ×2', letter: 1, word: 2 }
//  none    → { name: '',        effect: '',          letter: 1, word: 1 }
```

### 3.2 Lexicon adapter

```ts
export interface TileLexicon {
  readonly version: string;            // `${core.version}+tiles1` — store next to anything computed with it
  has(word: string): boolean;          // may this word stand on the board? (rules in 4.6)
  isCommon(word: string): boolean;     // would the app itself choose it? (bot level 1 and 2)
  root(): PrefixRange;                 // prefix descent over the core base words, 3 to 8 letters
  extend(range: PrefixRange, ch: string): PrefixRange;
  isEmpty(range: PrefixRange): boolean;
  isComplete(range: PrefixRange): boolean;
  isFamiliar?(word: string): boolean;  // tier 'familiar' of the search
  isDenied?(word: string): boolean;    // a person may play it, the app never suggests it
  readonly knowsLongWords?: boolean;   // words of 9+ letters can be looked up
}
export function createTileLexicon(core: Dictionary, long?: Dictionary | null): TileLexicon;   // memoised per `core`
export function createTestLexicon(words: readonly string[], common?: readonly string[]): TileLexicon;
//  ^ a tiny in-memory lexicon (sorted array + the same descent) for unit tests and fixtures; words of any length

export const TWO_LETTER_WORDS: readonly string[];      // 124 words, section 6.1
export const COMMON_TWOS: readonly string[];           // 39 words, section 6.2
export const COMMON_THREES: readonly string[];         // about 300 words, section 6.3
```

### 3.3 Game state and moves

```ts
export interface Placement { cell: number; letter: string; blank?: boolean }   // letter a-z = the letter shown
export type Move =
  | { kind: 'place'; tiles: Placement[] }
  | { kind: 'swap'; letters: string[] }                 // rack letters, '?' for a blank
  | { kind: 'pass' };

export interface BoardTile { letter: string; blank: boolean; seat: Seat; move: number /* index in history */ }

export interface ScoredWord {
  word: string; cells: number[];                        // in reading order
  base: number;                                         // letter values with letter premiums applied
  multiplier: number;                                   // product of word premiums newly covered (1, 2, 3 or 4 on this board)
  score: number;                                        // base * multiplier
}
export interface ScoredMove {
  move: Move; seat: Seat;
  words: ScoredWord[];                                  // main word first, then cross-words by placed cell, ascending
  premiumsHit: { cell: number; premium: Premium }[];    // newly covered premium cells, ascending (for animation)
  fullRack: boolean; bonus: number;                     // 35 or 0
  score: number;                                        // sum of word scores + bonus; 0 for swap and pass
}
export interface HistoryEntry extends ScoredMove {
  rackBefore: string[]; drawn: string[];                // derived; lets the recap run without re-deriving
  totalAfter: [number, number];
}

export interface TileState {
  rules: TileRules; seed: number; mode: TileMode;
  board: (BoardTile | null)[];                          // 121
  racks: [string[], string[]];                          // draw order, new tiles appended
  bag: string[];                                        // remaining tiles in draw order — derived, NEVER shown or stored
  bagCount: number;
  scores: [number, number];                             // running totals before end-of-game deductions
  turn: Seat;                                           // seat to move; unchanged once phase is 'over'
  phase: 'play' | 'final-turns' | 'over';
  endReason: null | 'rack-out' | 'stalled';
  scorelessStreak: number;
  turnsTaken: [number, number];
  moves: Move[]; history: HistoryEntry[];
}

export type MoveFailure =
  | 'game-over' | 'malformed' | 'cell-taken' | 'not-in-rack' | 'not-in-line' | 'gap' | 'too-short'
  | 'must-cover-mooring' | 'not-connected' | 'bag-too-small' | 'unknown-word';

export type StructureResult = { ok: true; scored: ScoredMove } | { ok: false; reason: Exclude<MoveFailure, 'unknown-word'> };
export type ValidateResult =
  | { ok: true; scored: ScoredMove }
  | { ok: false; reason: Exclude<MoveFailure, 'unknown-word'> }
  | { ok: false; reason: 'unknown-word'; word: string; unknown: string[]; beyondDictionary: boolean; scored: ScoredMove };

export function newGame(seed: number, mode: TileMode, rules?: TileRules): TileState;
export function checkStructure(state: TileState, move: Move): StructureResult;      // geometry, rack, bag; no dictionary
export function validateMove(state: TileState, move: Move, lex: TileLexicon): ValidateResult;
export function applyMove(state: TileState, scored: ScoredMove): TileState;          // pure; returns a new state
export function replay(seed: number, mode: TileMode, moves: readonly Move[], rules?: TileRules): TileState;
export class TileReplayError extends Error { index: number; reason: MoveFailure }

export interface FinalResult {
  scores: [number, number];                             // after deductions, floored at 0
  deductions: [number, number];
  shared: number | null;                                // co-op total (with clear bonus), null otherwise
  clearBonus: number;                                   // 25 or 0
  winner: Seat | 'draw' | null;                         // null in co-op
}
export function finalScores(state: TileState): FinalResult;                           // valid in any phase (resign)
export function visibleRacks(state: TileState, viewer: Seat):
  { mine: string[]; theirs: string[] | null; theirCount: number };                    // theirs: coop or phase 'over'
export function summarise(state: TileState): {
  turns: number; tilesPlaced: number;
  bestPlay: { seat: Seat; word: string; score: number; index: number } | null;       // highest-scoring move, main word
  longestWord: { seat: Seat; word: string } | null;
  fullRacks: [number, number];
};

// Compact log (what the consumer stores)
export function encodeMove(move: Move): string;       export function decodeMove(code: string): Move;
export function encodeMoves(moves: readonly Move[]): string[];   export function decodeMoves(codes: readonly string[]): Move[];

// Unsent arrangement on the board
export function reconcileDraft(state: TileState, seat: Seat, draft: readonly Placement[]): Placement[];
//  ^ drops draft tiles whose cell is now taken or whose tile is no longer in that seat's rack; order preserved

export function describeMove(entry: ScoredMove): string;   // 'played TIDE across from row 6, column 3 for 12'
export const REASON_COPY: Readonly<Record<MoveFailure, string>>;                       // section 6.4
```

### 3.4 Search, bot, analysis

```ts
export interface SearchOptions {
  tier?: Tier;                    // 'all' (default), 'familiar' or 'common'; for main and cross words alike
  includeDenied?: boolean;        // default false: plays that form a denied word are left out
  limit?: number;                 // keep only the best N (default: all)
  nodeBudget?: number;            // dictionary steps allowed (default SEARCH_NODE_BUDGET = 300_000)
  useBlanks?: boolean;            // default true
}
export interface SearchResult { moves: ScoredMove[]; complete: boolean; nodes: number }
export const SEARCH_NODE_BUDGET: number;
export function searchMoves(state: TileState, lex: TileLexicon, opts?: SearchOptions): SearchResult;
export function generateMoves(state: TileState, lex: TileLexicon, opts?: SearchOptions): ScoredMove[];  // = searchMoves().moves

export type BotLevel = 1 | 2 | 3;
export const BOT_LEVELS: readonly { level: BotLevel; id: 'paddler' | 'diver' | 'navigator'; name: string; blurb: string }[];
export function botMove(state: TileState, lex: TileLexicon, level: BotLevel, rng: Rng): Move;   // always legal
export function pickSwap(rack: readonly string[]): string[];                                    // tiles to throw back
export function rackQuality(rack: readonly string[]): number;                                   // 0..100, section 4.10

export interface MoveReview {
  index: number; seat: Seat; kind: Move['kind'];
  playedScore: number; bestScore: number; gap: number;        // gap = max(0, bestScore - playedScore)
  rackQuality: number; searchComplete: boolean;
}
export interface GameAnalysis {
  perMove: MoveReview[];
  bestMissed: { index: number; seat: Seat; played: ScoredMove; best: ScoredMove; gap: number } | null;
  bySeat: [SeatReview, SeatReview];
  coopPar: number | null;                                     // only when asked for, see below
}
export interface SeatReview { turns: number; played: number; possible: number; found: number /* 0..100 */; luck: number /* 0..100 */ }
export function analyseGame(seed: number, mode: TileMode, moves: readonly Move[], lex: TileLexicon,
  opts?: { includePar?: boolean }): GameAnalysis;                                    // synchronous; seconds on a phone
export function createAnalysis(seed: number, mode: TileMode, moves: readonly Move[], lex: TileLexicon):
  { total: number; done: number; step(): boolean /* true while work remains; one move per call */; result(): GameAnalysis };

export const PAR_FACTOR: number;                                                     // 1.1, section 4.11
export function coopPar(seed: number, lex: TileLexicon): number;                     // synchronous
export function createParRun(seed: number, lex: TileLexicon):
  { step(): boolean /* one bot turn per call */; turns: number; result(): number };
export type CoopRating = 'ebb' | 'flow' | 'high-tide' | 'spring-tide';
export function coopRating(shared: number, par: number): CoopRating;                 // < 0.7 par · ≥ 0.7 · ≥ 1.0 · ≥ 1.25
```

### 3.5 Usage examples

Live verdict while the player arranges tiles (mover's phone, works offline):

```ts
const { dict, lexiconRev } = useDictionary('core');   // put lexiconRev in the deps if you memoise a verdict
const lex = dict && createTileLexicon(dict);
const state = useMemo(() => replay(m.seed, m.mode, decodeMoves(m.log)), [m.seed, m.mode, m.log.length]);

const verdict = lex ? validateMove(state, { kind: 'place', tiles: draft }, lex) : null;
// ok            → show verdict.scored.score in the score bubble, enable Play
// unknown-word  → show verdict.scored.score greyed, "KELPY isn't in our dictionary" + <VouchPrompt word="kelpy" />
// gap, not-in-line, … → REASON_COPY[verdict.reason], Play disabled
```

Inside a Match kit game definition. Versus and co-op are **two definitions** that share these functions, because the
Match kit wants `'both'` or `'nobody'` as the winner of a `coop: true` game and a seat or `'draw'` otherwise (the reducer is dictionary-free; the screen validates words before `play`):

```ts
type Stored = { seed: number; mode: TileMode; rulesVersion: number; log: string[]; par?: number };

const rulesFor = (mode: 'versus' | 'coop') => ({
  setup: ({ rng }) => ({ seed: rng.int(0, 0xffffffff), mode, rulesVersion: RULES_VERSION, log: [] }),
  turn: (s) => { const st = replay(s.seed, s.mode, decodeMoves(s.log)); return st.phase === 'over' ? null : st.turn; },
  move: (s, code, seat) => {
    const st = replay(s.seed, s.mode, decodeMoves(s.log));
    if (st.turn !== seat) throw new IllegalMove('Not your turn');
    const r = checkStructure(st, decodeMove(code));
    if (!r.ok) throw new IllegalMove(REASON_COPY[r.reason]);
    return { ...s, log: [...s.log, code] };
  },
  result: (s) => { const st = replay(s.seed, s.mode, decodeMoves(s.log));
    if (st.phase !== 'over') return null; const f = finalScores(st);
    if (s.mode === 'coop') return { winner: s.par === undefined || f.shared! >= s.par ? 'both' : 'nobody', scores: f.scores };
    return { winner: f.winner!, scores: f.scores }; },            // a seat or 'draw'
  ai: (s, seat, level, rng) => encodeMove(botMove(replay(s.seed, s.mode, decodeMoves(s.log)), lexOrThrow(),
        level === 'easy' ? 1 : level === 'medium' ? 2 : 3, () => rng.next())),   // versus only, and optional
});
export const versusGame = defineGame({ id: 'word-raft-tiles', name: 'Raft Tiles', ...rulesFor('versus') });
export const buildGame = defineGame({ id: 'word-raft-tiles.coop', name: 'Raft Tiles Build', coop: true, ...rulesFor('coop') });
```

Recap without freezing the screen (one move per idle slice):

```ts
const job = createAnalysis(seed, mode, moves, lex);
const tick = () => { if (job.step()) { setProgress(job.done / job.total); setTimeout(tick, 0); } else setRecap(job.result()); };
tick();
```

---

## 4. Rules and mechanics

### 4.1 The board: "the whirlpool"

11×11, 121 cells. Premium cells form a **pinwheel**: the layout is unchanged by a quarter turn
(`(row, col) → (col, 10 − row)`) and is **not** mirror-symmetric in any of the four mirror lines. All four corners
are plain. This chirality, the size and the premium counts are what make the board ours.

Key: `.` plain · `r` ripple (letter ×2) · `w` swell (letter ×3) · `C` current (word ×2) · `G` surge (word ×3) ·
`M` mooring (start cell, word ×2). Lowercase multiplies a letter, uppercase multiplies the word.

```
        col  0 1 2 3 4 5 6 7 8 9 10
row  0       . . G . . . w . . r .
row  1       r . . . w . . C . . .
row  2       . . r . . r . . r . G
row  3       . C . . r . C . . . .
row  4       w . . C . . . r . w .
row  5       . . r . . M . . r . .
row  6       . w . r . . . C . . w
row  7       . . . . C . r . . C .
row  8       G . r . . r . . r . .
row  9       . . . C . . w . . . r
row 10       . r . . w . . . G . .
```

Source of truth in code: the 11 strings above without spaces (`'..G...w..r.'`, `'r...w..C...'`, …), parsed once into
`RAFT_RULES.premiums`. Counts: ripple 16, swell 8, current 8, surge 4, mooring 1, plain 84.
Generating orbits (each seed cell plus its three quarter turns): surge `(0,2)`; current `(1,7)`, `(3,6)`;
swell `(0,6)`, `(1,4)`; ripple `(2,2)`, `(0,9)`, `(3,4)`, `(5,2)`.

Design properties to preserve if the layout is ever tuned: no row or column holds a surge together with any other
word premium (so the largest word multiplier is ×4, from two currents in rows 3 and 7 and columns 3 and 7, which
needs a word of six or more letters); no two premium cells touch orthogonally; a first move through the mooring
can reach at most one ripple on each side.

### 4.2 The tiles

82 tiles: 80 letters and 2 blanks. Derived from the letter counts of our own 3-to-8-letter dictionary
(115,411 words, 779,302 letters; shares: e 11.6%, s 9.5%, a 8.2%, i 7.5%, r 7.0%, o 6.2%, n 5.8%, t 5.6%,
l 5.4%, d 4.0%, u 3.7%, c 3.5% …).

- **Count rule:** `max(1, round(80 × share))`, then two stated adjustments: `s` is capped at 4 (plurals inflate
  its share and it is the strongest hook on the board), and `o` gets +1 so vowels are 31 of 80.
- **Value rule:** `max(1, round(2 × log2(share(e) / share(letter)) − 1))`. `w` sits on a rounding edge (5.495) and
  is fixed at 5. The table below is authoritative; the rule is provenance.

| Value | Letters (count each) |
|-------|----------------------|
| 0 | blank ×2 |
| 1 | e ×9 · a ×7 · i ×6 · o ×6 · r ×6 · n ×5 · t ×5 · l ×4 · s ×4 |
| 2 | d ×3 · u ×3 · c ×3 |
| 3 | g ×2 · p ×2 · m ×2 · h ×2 |
| 4 | b ×2 · y ×1 |
| 5 | k ×1 · f ×1 · w ×1 |
| 6 | v ×1 |
| 8 | z ×1 |
| 9 | x ×1 |
| 10 | j ×1 |
| 11 | q ×1 |

Checks: 80 letters; total face value 165; vowels (a e i o u) 31.

A **blank** may stand for any letter `a`–`z`, chosen when it is placed and fixed for the rest of the game. It scores
0 everywhere, always (letter premiums multiply 0; word premiums under a blank still multiply the word).

### 4.3 The bag: seeded and frozen

The bag order is a pure function of the seed and must never change once shipped (old games replay forever).
The kit therefore owns its generator; it does **not** use the Game kit's `rng` for the bag.

```ts
function mulberry32(a: number): () => number {
  a >>>= 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function shuffleInPlace(a: string[], r: () => number) {          // Fisher–Yates, high index down
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
}
```

1. `seed` is an unsigned 32-bit integer (`seed >>> 0`).
2. Initial list: for each letter `a`…`z` in alphabetical order, that letter repeated `distribution[letter]` times;
   then `'?'`, `'?'`. Shuffle with `mulberry32(seed)`.
3. Seat 0 takes list items 0–6 (in that order), seat 1 takes items 7–13. The remaining 68 are the bag; draws take
   from the **front**.
4. After a **place** move of `n` tiles: remove those tiles from the rack (first matching occurrence each; a
   placement with `blank: true` removes a `?`), then draw `min(n, bagCount)` tiles, appended to the rack in order.
5. After a **swap** of `n` letters at move index `k` (0-based position in the log): remove them from the rack in
   the order listed (first matching occurrence each); draw `n` tiles from the front; then
   `pool = remainingBag.concat(swappedLetters)` and `shuffleInPlace(pool, mulberry32((seed ^ Math.imul(k + 1, 0x9E3779B1)) >>> 0))`;
   `pool` is the new bag. The swapped tiles can therefore not be drawn back in the same move.

Golden values (tests assert these exactly):

- seed 1 → `ran?retlsdmnozudae?regipefebqiibllaoswonsrdaruyoektlhjrtntsaceogatcehciiuipnevxmao`;
  racks `r a n ? r e t` and `l s d m n o z`; first three calls of `mulberry32(1)` ≈ 0.62707394, 0.00273572, 0.52744704.
- seed 2 → `lpehtzvnmcrsenioauueaoeendosilnitjihawret?yxksoapsefdrigoacbatarencluidqbr?lotmegr`
- seed 20261225 → `emicijllwhoolkncnemetleuenrviatsicdnyiaebszttnitdpeharsouaogoapu?rqf?rbxgeaeaodrsr`
- seed 1, move 0 is `swap ['r','n','r']` → seat 0 rack `a ? e t u d a`; bag (68) =
  `rhieiengojnnems?blyppqdwshtcrbtrootorcurnsiuaigfxelitaekroceaavaeeil`.

### 4.4 A turn

On their turn a seat does exactly one of:

- **Place** 1 to 7 tiles from their rack (4.5), scoring per 4.7.
- **Swap** 1 to 7 rack tiles for new ones. Allowed only when the bag holds **at least 7** tiles. Scores 0.
- **Pass.** Always allowed. Scores 0.

There is no clock and no challenge: an illegal or unknown play is simply not accepted and the turn has not been
used. Seats alternate strictly, in every mode, starting with seat 0.

### 4.5 Placement rules

A place move is legal when all of these hold. `checkStructure` tests them **in this order** and returns the first
failure, so both phones and all tests agree on the reason.

| # | Rule | Failure |
|---|------|---------|
| 1 | The game is not over | `game-over` |
| 2 | 1–7 placements; every `cell` is an integer 0..120; no cell repeated; every `letter` is one of a–z | `malformed` |
| 3 | Every target cell is empty | `cell-taken` |
| 4 | The tiles are in the mover's rack as a multiset (`blank: true` uses a `?`; otherwise the letter itself) | `not-in-rack` |
| 5 | All placed cells share one row or one column | `not-in-line` |
| 6 | Together with tiles already on the board they form one unbroken run along that line | `gap` |
| 7 | At least one word of two or more letters is formed (only fails for a lone tile on an empty board) | `too-short` |
| 8 | Empty board: one placed tile covers the mooring `(5,5)` | `must-cover-mooring` |
| 9 | Otherwise: at least one placed tile is orthogonally next to a tile already on the board | `not-connected` |

On an empty board rule 8 is tested before rule 7. Swap checks: 1–7 letters, each `a`–`z` or `?` (`malformed`);
multiset is in the rack (`not-in-rack`); `bagCount >= 7` (`bag-too-small`). Pass only checks `game-over`.

**Main axis.** With two or more tiles it is their common line. With a single tile it is *across* if the across
run through that cell (tile included) has length ≥ 2, otherwise *down*.

**Words formed.** The main word is the full run along the main axis through the placed tiles. For each placed tile,
the perpendicular run through it is a cross-word if its length is ≥ 2. Order in `ScoredMove.words`: main word
(if length ≥ 2), then cross-words by placed cell index ascending. A single tile that sits in runs of length ≥ 2 on
both axes produces two words, each scored once.

### 4.6 Word validity

`validateMove` = `checkStructure`, then every formed word must satisfy `lex.has(word)`:

| Word length | `has(word)` is true when |
|-------------|--------------------------|
| 2 | it is in `TWO_LETTER_WORDS`, or it is `ok` or `ew` (`word-kit`'s own additions, known here from the first move so they do not become valid halfway through a session), or `core.has(word)` (a vouched two-letter word) |
| 3–8 | `core.has(word)` — the base dictionary plus the Raft lexicon |
| 9–11 | `long?.has(word)` when the long dictionary was supplied, or `core.has(word)` (vouched) |

On failure the result is `unknown-word` with `word` = the first unknown word in `words` order, `unknown` = all of
them, `scored` = what the play would score, and `beyondDictionary = true` when the first unknown word has nine or
more letters and no long dictionary was supplied (copy: "Our dictionary stops at eight letters. Ask Robin to
vouch."). Nothing is charged; the player may rearrange or ask for a vouch and try again once vouched.

`isCommon(word)`: length 2 → in `COMMON_TWOS`; length 3 → in `COMMON_THREES`; length 4–8 → `core.isCommon(word)`;
otherwise false. Deep finds, vouch prompts and deny-list handling stay with `word-kit` and the consumer
(for each `ScoredWord` of an accepted play the consumer calls `recordFind` when `core.isDeepFind(word)`).

### 4.7 Scoring

For each word: `base` = sum over its cells of `value × L`, where `value` is the tile's face value (0 for a blank)
and `L` is 2 on a ripple or 3 on a swell **only if that cell was covered in this move**, else 1.
`multiplier` = product of 2 for each current or the mooring and 3 for each surge **covered in this move** within
that word. `score = base × multiplier`. A premium works once: on the move that covers it, for every word that
runs through it. Move score = sum of all word scores, plus **35** when the move places exactly 7 tiles
(`fullRack`; suggested display name "Full Haul").

Worked examples (all verified with a reference scorer; the first eight are required unit tests):

| # | Board before | Play | Words | Score |
|---|--------------|------|-------|-------|
| A | empty | `tide` across at `(5,2)`–`(5,5)` | TIDE: t on ripple 2 + 1 + 2 + 1 = 6, mooring ×2 | **12** |
| B | A | `n` `(6,3)`, `o` `(6,4)` | NO 2+1 = 3 (n on ripple) · IN 1+2 = 3 · DO 2+1 = 3 | **9** |
| C | B | `t` `(6,5)`, `e` `(6,6)`, `s` `(6,7)` | NOTES 5, current ×2 = 10 (the old ripple under N no longer counts) · ET 2 | **12** |
| D | C | `n` `(7,6)`, `v` `(8,6)`, `y` `(9,6)` | ENVY 1 + 2 (ripple) + 6 + 12 (swell) | **21** |
| E | `raft` down column 0, rows 4–7 | `s` `(8,0)`, `e` `(8,1)`, `a` `(8,2)` | SEA (1 + 1 + 2) ×3 = 12 · RAFTS (1+1+5+1+1) ×3 = 27 | **39** |
| F | same as E | same cells, the `s` is a blank | SEA (0 + 1 + 2) ×3 = 9 · RAFTS 8 ×3 = 24 | **33** |
| G | empty | `seaweed` across `(5,2)`–`(5,8)` | (2+1+1+5+1+1+4) ×2 = 30, + 35 full rack | **65** |
| H | `cod` down column 3, rows 3–5 | `a` `(3,1)`, `n` `(3,2)`, `h` `(3,4)`, `o` `(3,5)`, `r` `(3,6)` | ANCHOR (1+1+2+6+1+1) = 12, two currents ×4 | **48** |
| J | the board after B | lone `t` at `(6,5)` | NOT 3 · ET 2 (main axis across) | **5** |
| K | A | lone `s` at `(5,6)` | TIDES 6 (no premium reused) | **6** |

### 4.8 Ending the game

After every move, `applyMove` updates in this order:

1. `scores[seat] += score`; `turnsTaken[seat] += 1`; `scorelessStreak = score === 0 ? scorelessStreak + 1 : 0`
   (pass, swap, and the rare 0-point play all count as scoreless).
2. Draw tiles (4.3).
3. If `phase` was `final-turns` → `phase = 'over'`.
4. Else let `wentOut` = this was a place move and the mover's rack is now empty (which implies the bag is empty),
   and `stalled` = `scorelessStreak >= 4`. If either is true: `endReason = wentOut ? 'rack-out' : 'stalled'`; then
   if the mover was **seat 1** → `phase = 'over'`; if the mover was **seat 0** → `phase = 'final-turns'`,
   `turn = 1`: seat 1 gets exactly one more turn (any move), after which the game is over whatever happened.
5. Else `turn = other seat`.

Consequences: both seats always finish with the same number of turns; whoever goes out first gains no tile
transfer; a locked position ends after four scoreless turns (two each) even with tiles left in the bag.

**Final scores** (`finalScores`):

- `deductions[i]` = face value of the tiles left on rack `i` (blanks 0).
- `versus` / `solo`: `scores[i] = max(0, running[i] − deductions[i])`. Higher wins; equal is a `'draw'`
  (no tie-break — a draw is a good outcome here).
- `coop`: `clearBonus = 25` if both racks are empty, else 0;
  `shared = max(0, running[0] + running[1] − deductions[0] − deductions[1] + clearBonus)`; `winner = null`;
  `scores` still reports each seat's contribution after its own deduction.
- Resignation is the Match kit's concern; `finalScores` on an unfinished state reports "as if it ended now".

### 4.9 Move search

`searchMoves` finds every legal place move whose **main word** is a base-dictionary word of 2 to 8 letters and
whose cross-words all pass the chosen tier. It is an anchor-based search over the dictionary's prefix descent:

1. **Cross-checks.** For every empty cell and each axis, compute a 26-bit mask of letters that would make the
   perpendicular run valid (`lex.has` for tier `all`, `lex.isFamiliar` for `familiar`, `lex.isCommon` for `common`; all 26 if the cell has no
   perpendicular neighbour) and the face-value sum of that perpendicular run. One pass per state.
2. **Anchors.** Empty cells orthogonally next to a tile; on an empty board, only the mooring.
3. For each axis and each anchor, highest possible score first (the order depends on the position alone; with a `limit`,
   anchors that cannot reach the top are skipped):
   - if the cell before the anchor is occupied, the left part is the existing run: descend it letter by letter
     (stop if the range dies) and extend right from the anchor;
   - otherwise build left parts from the rack, up to `min(tilesOnRack − 1, emptyNonAnchorCellsBefore)` letters, each
     step `lex.extend`, then extend right from the anchor.
   - *Extend right:* on an empty cell, try each distinct rack letter allowed by the cell's mask; a blank tries
     every letter in the mask. On an occupied cell, follow its letter. A word is recorded when at least one tile
     was placed, the anchor is covered, the next cell along is empty or off the board, and the word is complete.
4. **Two-letter main words** are not in the descent: at word length 2 test `TWO_LETTER_WORDS` directly (and
   `COMMON_TWOS` for tier `common`) **before** discarding a dead range (`xu`, `qi`).
5. The narrower tiers additionally require the main word to be in the tier when recording. Unless `includeDenied` is
   set, a play whose main or cross word is denied (`core.isDeniedForm`, so plurals and tenses count) is not recorded in any tier: the app never suggests one (so no
   bot plays it and no recap shows it), though a person may play it. A play that spends a blank on a letter still on
   the rack is never recorded either: it is legal but never better (the 80 plays of BM2 are counted this way).
6. Score each recorded play with the same code path as `checkStructure`. De-duplicate by the sorted set of
   `(cell, letter, blank)`; a lone tile is found on both axes.
7. **Budget.** Every `lex.extend` call counts one node. The search runs in two stages: stage 1 ignores blanks;
   stage 2 (only if the rack has a blank, `useBlanks` is true and budget remains) allows them. When `nodes`
   reaches `nodeBudget` the search stops and returns what it has with `complete: false`. The budget is counted in
   steps, not milliseconds, so the same position gives the same answer on every phone.
8. **Order** (total, deterministic): score descending; more tiles placed first; lower first placed cell; across
   before down; then the placed letters as a string ascending (blank letters uppercased). Apply `limit` last.

Performance contract: on a mid-range phone, a blank-free search completes within about **150 ms** and a rack
with one blank usually completes; `SEARCH_NODE_BUDGET = 300_000` is the starting value and is tuned with the
benchmark in section 11. Not generated (but still playable by a person): main words of nine or more letters,
and main words that exist only in the Raft lexicon.

Calibration data from a throwaway brute-force reference (desktop, the unfiltered installed list, so treat as
indicative): a position has roughly 100–900 legal plays; greedy self-play lasts 24–30 turns, totals 640–725
points for both seats together, averages 24–29 points a move and places 77–81 of the 82 tiles.

### 4.10 Bot and rack quality

`botMove(state, lex, level, rng)` returns a move for `state.turn` that always passes `validateMove`.

| Level | Name | Search tier | Choice |
|-------|------|-------------|--------|
| 1 | Paddler | `common` | Rank plays by score, keep the **lower half** (indices `ceil(n/2)`…`n−1`; all of them if `n = 1`). Within it prefer plays that place ≥ 3 tiles, else ≥ 2, else any; pick uniformly with `rng`. |
| 2 | Diver | `common` | Keep plays scoring ≥ 60% of the best (at most the best 10); pick uniformly. |
| 3 | Navigator | `all` | With probability 0.7 the best play; otherwise uniformly among the other plays scoring ≥ 90% of the best (the best again if there are none). |

No play found: if `bagCount ≥ 7`, swap `pickSwap(rack)`; otherwise pass. Levels 2 and 3 also swap instead of
playing when the best score is below 5, `bagCount ≥ 7` and `rackQuality(rack) < 30`.
The lower-half rule alone makes level 1 place about 1.5 tiles a turn and stretch a game to 50 turns; the
tile-count preference keeps the board growing while scores stay gentle.

`pickSwap(rack)`: keep every `?` and every `s`; then walk the priority string `eratinold` and keep one copy of each
letter present until four tiles are kept; throw everything else. If that would throw nothing, throw the single
highest-valued tile.

`rackQuality(rack)` — a small, explainable luck measure, clamped to 0..100 (`n` = non-blank tiles,
`v` = vowels among them, `d = |v − round(0.43 × n)|`):

- start at 40
- balance: `d = 0` → +10 · `d = 1` → 0 · `d = 2` → −12 · `d ≥ 3` → −24 (0 when `n = 0`)
- +4 for each **distinct** letter from `a e i l n o r s t d`; a further +5 if the rack holds an `s`
- +15 per blank
- −6 for every tile that repeats a letter already on the rack
- `q`: −12, or −4 if the rack also holds a `u` · each `v`: −4 · each `w`: −2

Test values: `e a r t s i n` → 83 · `v v u u q i i` → 14 · `? ? z o o e d` → 76 · `r a n ? r e t` → 69 ·
`l s d m n o z` → 53.

### 4.11 Analysis and co-op par

`analyseGame` replays the log; before each move it searches that position for the seat to move
(tier `all`, `limit: 1`, default budget).

- `perMove[i]`: `playedScore` (0 for swap or pass), `bestScore` (0 if no play exists), `gap`, the mover's
  `rackQuality`, and whether the search completed. If the play made outscores the search (a long or vouched
  word), `bestScore = playedScore`.
- `bestMissed`: the move with the largest `gap`, earliest on ties, or `null` when no gap reaches 8. In co-op this
  is "the one you both missed"; in versus the consumer may also filter `perMove` by seat.
- `bySeat[s]`: `played` = sum of played scores, `possible` = sum of best scores, `found` =
  `round(100 × played / possible)` (100 when `possible = 0`), `luck` = mean `rackQuality` over that seat's turns.
- `coopPar` is filled only with `includePar: true` (it costs a whole extra game); otherwise `null`.

**Co-op par.** `T` = the co-op `shared` score of a self-play game on the same seed in which both seats are played
by the level 2 bot with `rng = mulberry32((seed ^ 0x0774E12A) >>> 0)`. `coopPar = max(100, 5 × floor(PAR_FACTOR × T / 5))`
with `PAR_FACTOR = 1.1` (measured: level 2 self-play averages 364, so pars average about 398). The par belongs to this bag: a kind bag has a high par. Because it depends on the
dictionary build, the consumer computes it once per game (sliced with `createParRun`, about 30 searches) and
stores the number; phones never compare independently computed pars. `coopRating` bands: below 70% of par `ebb`,
from 70% `flow`, from 100% `high-tide`, from 125% `spring-tide`.

---

## 5. Data model

The kit owns **no collections, no private documents and no channels.** What follows is the contract it expects
its consumer to keep, so the two specs line up.

```ts
// Inside the Match kit match document of `word-raft-tiles` (one document per game)
interface StoredTileGame {
  seed: number;              // uint32, chosen once at setup from the Match kit rng
  mode: TileMode;
  rulesVersion: number;      // RULES_VERSION at creation
  log: string[];             // encodeMoves(...) — appended one entry per turn
  par?: number;              // co-op only; written once when first computed, with lexVersion
  lexVersion?: string;
}
```

- **Compare-and-set:** every append to `log` (the Match kit does this per move). A game is at most about 60
  moves and well under 2 KB encoded, so one document per match is correct here; do not split moves into documents.
- **`par`** is written with a compare-and-set that only succeeds while `par` is absent (first phone wins).
- **Never stored:** the bag, either rack, the board, scores. They are derived.
- **Suggested, consumer-owned:** an unsent arrangement as a private document
  `word-raft-tiles.drafts/<matchId>-<memberId>` = `{ tiles: Placement[], rackOrder: string[], atMove: number }`,
  cleaned with `reconcileDraft` whenever `log.length` changes.
- **Ephemeral channel traffic:** none.

Move encoding (`encodeMove`): place → `p` followed by one 3-character group per tile, ordered by cell:
cell index in base 36, zero-padded to 2 characters, then the letter (uppercase when the tile is a blank).
Example A above (`tide` at cells 57–60) → `p1lt1mi1nd1oe`. Swap → `s` + the letters (`srn?`). Pass → `-`.
`decodeMove` throws on anything else. `decodeMove(encodeMove(m))` deep-equals `m` after normalising tile order.

---

## 6. Content needed

All lists are plain lowercase arrays in `data/`, inlined in JS (they total under 3 KB).

### 6.1 `TWO_LETTER_WORDS` (124, derived, not authored)

`ok` and `ew` are not in this list; 4.6 accepts them beside it. Exactly the two-letter entries of the installed `word-list` package (the same MIT-packaged source `word-kit`
builds from). Produce `data/twos.ts` once with a throwaway node script that filters
`node_modules/word-list/words.txt` to length 2, and commit the result (124 words, sorted). A node-environment
unit test reads the package file and asserts set equality, so the list can never drift.
It runs from `aa`, `ab`, `ad` … to `za`, `zo`, and includes the ones the fixtures rely on: `at ax do ed en et ex id
in it no on ox qi re ti xi`.

### 6.2 `COMMON_TWOS` (39, complete; the builder may trim, never add words outside 6.1)

`ad ah am an as at ax be by do eh ex go ha he hi if in is it ma me my no of oh on or ow ox pa so to uh um up us we yo`

### 6.3 `COMMON_THREES` (authored, about 300)

Everyday three-letter words the level 1 and 2 bots may play. Rules: every entry is in the base dictionary and not
on the deny list (unit-tested against the real dictionary); words most adults use in speech; no slurs, no sexual
terms, nothing grim as a bot's choice (no `die`, `gun`, `war`, `rip`); no abbreviations or interjections that
only word-game players know; aim for all 26 starting letters where natural. Examples:

`cat · sun · tea · hug · map · owl · jam · sky · bed · row · fox · zip · key · ivy · wax`

### 6.4 `REASON_COPY` (complete; warm, short, never scolding)

Placeholders: none in the kit strings (the consumer appends the word and the vouch prompt for `unknown-word`).

| Reason | Copy |
|--------|------|
| `game-over` | "This game has washed ashore. Start a new one?" |
| `malformed` | "Something slipped. Pick the tiles up and try again." |
| `cell-taken` | "There's already a tile on that plank." |
| `not-in-rack` | "That tile isn't on your rack any more." |
| `not-in-line` | "Tiles go in one straight line, across or down." |
| `gap` | "There's a gap in the middle. Close it up." |
| `too-short` | "One tile on its own isn't a word yet." |
| `must-cover-mooring` | "The first word has to cross the mooring in the middle." |
| `not-connected` | "New tiles need to touch a word that's already on the raft." |
| `bag-too-small` | "Fewer than seven tiles left in the bag, so no more swaps." |
| `unknown-word` | "Not in our dictionary." |

### 6.5 Bot names (`BOT_LEVELS`)

| Level | id | name | blurb |
|-------|----|------|-------|
| 1 | `paddler` | Paddler | "Plays small, friendly words. Good company." |
| 2 | `diver` | Diver | "Knows the everyday words and uses the board." |
| 3 | `navigator` | Navigator | "Reads every current. Bring your best." |

### 6.6 Test fixtures (shipped in `fixtures.ts`, used only by tests)

Boards are written as 11-line diagrams (`.` empty, lowercase a tile, uppercase a blank standing for that letter)
and loaded with an internal `stateFromDiagram(rows, { racks, bagCount, turn })` helper.

- **Lexicon L1:** `tide tides at ax xi ox do ex on no in en et axe nose snore`
- **Fixture BM1:** board A (`tide` at `(5,2)`–`(5,5)`), rack `s a n o e r x`, lexicon L1 → exactly **21** legal plays.
  The best scores **42** and there are two of them, which also tests the ordering rule:
  `a (4,2)`, `x (4,3)` → AX (1 + 9) ×2 = 20 · AT 2 · XI (9 + 1) ×2 = 20; then the same cells with `e`, `x` (EX, ET, XI).
  `ax` sorts first. Third is `o (6,4)`, `x (6,5)` → OX 10 · DO 3 · EX 10 = **23**; fourth the lone `x (4,3)` = 20.
- **Lexicon L2:** `tide quit quite quiet qi it ti te re er tier rite inert trine de ed id`
- **Fixture BM2 (blank):** board A, rack `q ? i e t r n`, lexicon L2 → exactly **80** legal plays; best **81**:
  `q (4,0)`, blank-as-`u` `(4,1)`, `i (4,2)`, `t (4,3)`, `e (4,4)` → QUITE (33 swell + 0 + 1 + 1 + 1) ×2 current = 72 ·
  IT 2 · TI (1 + 1) ×2 = 4 · ED 3. Second **76** (`quit`, same start); third **51**: `q (4,3)`, `i (4,4)` → QI 24 across
  + QI 24 down + ID 3. With `useBlanks: false` the best is that 51.
- **Fixture BM3 (stuck):** board A, rack `v v c`, lexicon L1, `bagCount` 0 → no plays; every bot level passes.
  Same with `bagCount` 20 → every level swaps.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

The kit grants, posts and records **nothing**; it supplies the facts. The consumer reports through
`wordMoment` (overview 6.2) and the Match kit.

| Fact from the kit | Intended use in `word-raft-tiles` |
|-------------------|-----------------------------------|
| `phase === 'over'`, `finalScores()` | the Match kit's `result` (3.5): it records, pays and posts, so **no** `finished` moment for matches. Solo games, which are not matches, call `finished` with `win` / `loss` / `draw` and `vsBot: true` |
| `finalScores().winner === 'draw'` in a match | `together` with `ref: matchId` + the "In sync" feed moment |
| co-op `shared >= par` (`coopRating` of `high-tide` or better) | winner `'both'`; the Match kit pays the Pearl. No `together` on top |
| `summarise().bestPlay`, final scores | the one feed post per finished game: "finished Raft Tiles 212–198 · best word ANCHOR for 48" |
| `ScoredMove.fullRack` | `best`-style stat `fullRacks`; an in-game celebration, not a feed post |
| `perMove`, `bySeat.found`, `bySeat.luck` | the recap screen only; never posted, never compared in the feed |
| `state.turn` | "your turn" notification (Match kit sends and clears it) |

Stats worth tracking by the consumer (all derivable): games, wins, draws, best single play, best game total,
full racks, co-op best `shared / par`, deep finds played on the board.
Tone rule for the recap: `found` and `luck` are shown as a pair ("The bag was kind to Robin: luck 71 vs 48"),
never as a grade.

---

## 8. Juice and delight

No sound, haptics or animation in the kit, but its output is shaped so the consumer can make a play feel good:

- `ScoredMove.words` come in reveal order with `base` and `multiplier`, so the screen can count each word up,
  flash the multiplier, then sum ("TIDE 6 … ×2 … 12").
- `premiumsHit` lists which cells to ripple, swell, pull or surge (four distinct water animations, one per kind).
- `fullRack` and `bonus` drive the "Full Haul +35" moment; `clearBonus` the co-op "clear deck" one.
- `history[i].drawn` lets new tiles drop onto the rack in draw order.
- `bestMissed` is the recap's centrepiece: show the board at that move, ghost the better play in, let them groan.
- `BOT_LEVELS` names give the solo opponent a little character; the consumer draws them as visiting otters.
- `coopRating` names map to the tide illustration on the co-op result card.

---

## 9. Accessibility and settings

- `cellName(cell)` and `describeMove(entry)` give screen-reader text ("Robin played NOTES across from row 7,
  column 4 for 12") so a turn can be followed without seeing the board.
- `PREMIUM_INFO` carries a name and an effect for every premium so a cell is never identified by colour alone;
  the consumer draws each kind with its own shape (one wave, three waves, arrow, double arrow, ring).
- Blanks are distinguishable in data (`blank: true`) so they can be drawn outlined and announced as "blank as U".
- `REASON_COPY` is plain language; `unknown-word` always names the word.
- `validateMove` never needs a drag: any tap-to-place UI can call it with a list of placements.
- No timers anywhere in the engine. Search and analysis are steppable so a slow phone stays responsive.
- Settings: none stored by the kit. Parameters the consumer may expose: bot level (1–3), mode, and whether the
  live word check runs while arranging (always available on Play).

---

## 10. Acceptance checklist

1. `node scripts/check.mjs word-tiles-kit` is clean: no type errors, all unit tests pass, no imports outside
   `@/kits/word-kit` (types and `Dictionary` only) and the kit's own folder.
2. `RAFT_RULES.premiums` matches the diagram in 4.1: counts 16 / 8 / 8 / 4 / 1, all four corners plain, unchanged
   by a quarter turn, and different from each of its four mirror images.
3. Distribution sums to 80 letters plus 2 blanks; face values total 165; the tables in 4.2 match the constants.
4. The four bag goldens in 4.3 (three seeds and the swap) pass byte for byte.
5. Worked examples A–H, J and K in 4.7 produce exactly the listed words and scores.
6. A blank scores 0 on a swell and under a surge still triples the word (example F); the 35-point bonus is added
   only when exactly seven tiles are placed (example G).
7. Every row of the failure table in 4.5 has a test that produces that reason, including the order
   (a play that is both off-line and unconnected reports `not-in-line`).
8. `unknown-word` names the first offending word, lists all of them, still returns the would-be score, and a word
   that the lexicon later accepts (vouched) validates without any other change.
9. Swap is refused with `bag-too-small` at 6 tiles in the bag and accepted at 7; tiles are conserved (board +
   racks + bag is always the original 82-tile multiset) after every move of a 200-game random playout.
10. Equal turns: when seat 0 goes out, seat 1 gets exactly one more turn; when seat 1 goes out the game ends at
    once; four scoreless turns end the game with the same equal-turn rule; `turnsTaken[0] === turnsTaken[1]` in
    every finished game of the playout.
11. Final scores: deductions equal leftover face values, never below 0, equal totals give `'draw'`; co-op returns
    one `shared` number, `winner: null`, and +25 only when both racks are empty.
12. `replay(seed, mode, moves)` deep-equals the state reached by applying the same moves one by one, needs no
    lexicon, and throws `TileReplayError` with the index for a corrupt log.
13. Fixtures BM1, BM2 and BM3 return the stated counts, top plays, scores and ordering.
14. On 40 random mid-game positions, using a test lexicon made from a seeded 4,000-word sample of the real
    dictionary plus the two-letter list, `searchMoves` (tier `all`, unlimited budget, `includeDenied: true`) returns exactly the set of
    plays found by a brute-force reference in the test (every 2–8 letter word at every position, filtered by
    `validateMove`, leaving out plays that spend a blank on a letter still on the rack). One slower run repeats this on 3 positions with the full dictionary.
15. For 300 random positions and each level, `botMove` returns a move for which `validateMove` is `ok`; level 1
    never plays a main word or cross-word that is not `isCommon`.
16. The benchmark test prints nodes and milliseconds for 30 positions; a blank-free search finishes within the
    default budget, and the README records the numbers and the device they were taken on.
17. `analyseGame` on a recorded 12-move fixture game returns the expected `perMove` scores, a non-null
    `bestMissed`, `found` between 0 and 100, and identical output when run twice.
18. **Two-phone scenario (simulated in a unit test):** "phone A" and "phone B" each hold only
    `{ seed, mode, log }`. For 30 turns the phone whose seat is to move picks a move (bot level 2, including at
    least one swap and the final turn), validates, applies and appends `encodeMove`; the other phone calls
    `replay(decodeMoves(log))`. After every turn the two states are deep-equal, `visibleRacks` shows each phone its
    own rack only in `versus` and both racks in `coop`, and both report the same `finalScores` at the end.
19. **Two-phone scenario (real phones, once `word-raft-tiles` exists):** A plays a word; within a second B's board
    shows it with the same score; B's rack is unchanged by A's draw; B switches to flight mode, arranges a play
    and still sees a live score; Play is refused while offline (a match move needs the server, it is not queued), the
    arrangement survives, and Play works once B is back online.
20. The kit `README.md` documents the API with the three usage examples, lists the measured search timings, and
    states the v1 limits (no generated words over eight letters, no generated lexicon-only words).

---

## 11. Build notes

**Size:** M, upper end — about 1,400 lines of logic plus about 700 of tests. No UI, so no `e2e.play.mjs`.

**Suggested files** (`src/kits/word-tiles-kit/`):

| File | Contents | ~Lines |
|------|----------|--------|
| `index.ts` | public exports only | 40 |
| `rules.ts` | `RAFT_RULES`, layout strings, values, distribution, `PREMIUM_INFO`, cell helpers | 130 |
| `bag.ts` | `mulberry32`, shuffle, initial bag, draw, swap reshuffle | 70 |
| `score.ts` | runs, main axis, words formed, scoring | 150 |
| `validate.ts` | `checkStructure`, `validateMove` | 150 |
| `state.ts` | `newGame`, `applyMove`, `replay`, `finalScores`, `visibleRacks`, `summarise`, `reconcileDraft` | 220 |
| `codec.ts` | encode / decode | 60 |
| `lexicon.ts` | `createTileLexicon`, `createTestLexicon` | 120 |
| `search.ts` | cross-checks, anchors, descent, budget, ordering | 320 |
| `bot.ts` | `botMove`, `pickSwap`, `rackQuality` | 120 |
| `analyse.ts` | `analyseGame`, `createAnalysis`, `coopPar`, `createParRun`, `coopRating` | 170 |
| `copy.ts`, `data/twos.ts`, `data/common-short.ts` | strings and lists | 80 |
| `fixtures.ts` + `*.test.ts` | diagrams, lexicons, brute-force reference, tests | 700 |
| `README.md` | API, examples, timings, deviations | — |

**Build order:** rules → bag (goldens) → score + validate (examples A–K) → state + codec (replay, endings) →
lexicon → search (fixtures, then brute-force equivalence) → bot → analysis. Versus play in `word-raft-tiles` needs
only the first five, so hand those over early.

**Pure-logic units that need tests:** all of them; the list in section 10 is the test plan. Keep the brute-force
reference inside the test file, written independently of `search.ts` (iterate words, not anchors).

**Assumptions about `word-kit` to confirm against its code** (isolate every one of them in `lexicon.ts`):

- `dict.prefix('')` returns the whole range and `extend` / `isComplete` descend the base 3–8 letter words in one
  sorted array. If the dictionary is stored per length, build the kit's own merged sorted array once (about
  115k strings, a few tens of milliseconds) rather than changing the search.
- `dict.has` includes vouched words of any length; `dict.isCommon` covers 4–8 letters. If `word-kit` gains a
  three-letter common list, delete the kit's copy and delegate. Its two-letter words exist only in scope `long`,
  so `TWO_LETTER_WORDS` stays.
- `loadDictionary('long')` exists, but it is a second download of about 380 KB and may fail or arrive mid-game: the
  kit must work with `long` absent. Once it is loaded, asking `word-kit` for `core` may return the wider dictionary, so
  the descent must still cover 3 to 8 letters only.

**Risks**

- *Search speed on real phones.* Binary-search descent is slower than a pointer trie. Mitigations already in the
  design: node budget, blank-free stage first, cross-check masks, `limit`. If the benchmark misses the target,
  build a private flat trie in `lexicon.ts` on first search (same `TileLexicon` interface) before touching rules.
- *Budget and determinism.* A budget cut makes results depend on anchor order; keep the order fixed (section 4.9)
  and never switch to a time-based cut, or co-op pars and tests stop being reproducible.
- *Frozen numbers.* Board, values, distribution, shuffle and swap reshuffle define every stored game. Any change
  needs `RULES_VERSION = 2` with version 1 kept alongside. Bot policy, `rackQuality`, `PAR_FACTOR` and the node
  budget may be tuned freely (pars are stored, analysis is recomputed).
- *Par level.* `PAR_FACTOR = 1.1` was set from self-play (README). Measure again if the answer lists change a lot.
- *Casual secrecy.* A determined partner can compute the other rack. Accepted by the domain (overview 3.4); do not
  add obfuscation.

**v1 (must-have):** rules, bag, scoring, validation with typed failures, replay and codec, endings and final
scores for all three modes, lexicon adapter with the short-word lists, move search with budget, three bot levels,
`rackQuality`, analysis (stepper and synchronous), co-op par and rating, fixtures and the full test plan.

**Later:** equity-based evaluation (rack leave values, defensive play) for level 3 and for `bestMissed`;
generation of 9–11 letter and lexicon-only words; a private trie or Web Worker for search; alternate board sizes
and layouts through `TileRules` (the code already reads sizes from `rules`); position generation for a daily
best-move puzzle ("Low tide"); free-order co-op turns; a handicap option (bonus tiles or a head start) for
mismatched players.

## Changes

Corrections after review. The kit's code already follows them; the Match kit and reward points are for `word-raft-tiles`.

- The Match kit example uses two definitions and returns `'both'` / `'nobody'` for co-op; `winner ?? 'draw'` would have
  recorded every co-op game as a draw (3.5).
- Matches are recorded, paid and posted by the Match kit alone; only Solo calls `finished`, and a co-op win gets no second
  Pearl (7).
- `ok` and `ew` are playable from the first move (4.6). `long` exists but stays optional (11).
- The search accepts tier `familiar` and never suggests a denied word unless `includeDenied` is set (3.4, 4.9).
- `PAR_FACTOR` is 1.1 (4.11). Offline moves are refused, not queued (checklist 19).
