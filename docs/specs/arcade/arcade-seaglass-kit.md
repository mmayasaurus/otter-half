# arcade-seaglass-kit — Sea Glass Engine

Kind: kit · Size: L (top of the band) · Priority: 1 · Depends on: `arcade-board-kit` · Folder: `src/kits/arcade-seaglass-kit/`
Consumers: `arcade-seaglass-voyage` (campaign), `arcade-seaglass-duel` (Tug of Tides), and the Daily Dip through
Voyage's `tide15` variant.

Binding references: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/arcade/_overview.md` (sections 3, 4.3, 7).
This spec finalises the sketch in `_overview.md` section 4.3. Every name in that sketch is kept; everything added
here is additive (section 3.9 lists the differences so feature authors can check their assumptions).

Originality: this is our own swap-match game. The swap-and-match rule is generic; the board size (7×8), the
glass tokens, the three specials and their names, the blockers, the gravity rule under barnacles, the current,
the scoring table, the level generator and every level are ours. No other product is named in code, comments,
copy or tests.

---

## 1. Summary and fantasy

Sea glass washes into a tide pool, seven pieces wide and eight deep. You slide two neighbouring pieces to line
up three or more of a kind; they chime, the pieces above settle, new glass drifts in, and chains ring up a
rising scale. Every few swaps **the current** nudges one marked row a step sideways, so the board is never
quite the one you left, and a good player plans for the drift instead of fighting it.

For two people this kit is the shared rulebook under two games: a voyage the couple sails together where
either partner can clear the next level or hand over a stuck board, and a tug of war on one board passed back
and forth. The kit guarantees that the same level, seed and moves always produce the same board on both
phones, so a hand-off, a duel and a daily comparison are all exactly fair.

The kit itself has no screens, no collections and no network code. It is a pure engine, a level generator with
a calibrating bot, and a canvas renderer with three small HUD components.

---

## 2. Modes and two-player model

The kit does not own a mode. It provides the mechanics that make four two-player patterns possible, and it
fixes what each phone must see so the features stay consistent.

| Pattern | Used by | What the kit provides | What each partner sees | Partner away |
|---|---|---|---|---|
| **Solo level on a shared map** | Voyage | `VOYAGE_LEVELS`, `createState`, `applyMove`, `starsFor` | The player sees their own board. The partner sees only the result the feature stores (stars, score) | Fully local and offline; nothing waits on the partner |
| **Rescue hand-off** | Voyage | `serializeState` / `deserializeState` (under 1 KB), `withExtraMoves` | The stuck partner sends the exact board. The helper opens the same cells, sand, barnacles, moves left and refill stream, plays, and sends the board back | The request sits in a document until the helper opens it; the requester can keep retrying the level from scratch meanwhile |
| **One board, alternating turns** | Tug of Tides | `applyMove`, `MoveTally.pointsByGlass`, `serializeState`, `botMove`, `SwapBoard.tintFor` | Both see the same board. The mover sees their swap animate at once; the other phone receives `{move, packed}` and replays the identical step list, then verifies it reached the same packed board | The turn waits in a compare-and-set document. `botMove` is the stand-in opponent for practice |
| **Same tide, two shores** (same-seed score run) | Voyage `tide15`, Tug of Tides `same-tide`, Daily Dip | `freePlayLevel(seed, moves)`, deterministic `createState` | Each plays alone on an identical starting board with the same refill stream; scores are compared by `arcade-kit` | Play your half now; the kit challenge or daily seals the result |

Rules for consumers (the two-phone contract):

1. **State lives in the feature's documents, never in the kit.** A shared board is one small document holding
   `packed` (from `serializeState`), a move counter and the last move. It is written with compare-and-set
   (`db.set(coll, id, data, { ifRev })`). Never one document per cell.
2. **The receiving phone re-derives the animation.** It holds the previous state, applies the received move
   with `applyMove`, animates the returned steps, and checks `serializeState(result.state) === packed`. On a
   mismatch (rules version drift, a missed update) it adopts `deserializeState(packed)` without animation.
   Section 5.4 gives the exact document shape and procedure.
3. **Determinism is absolute.** `createState(level, seed)` followed by the same list of moves gives the same
   `SgState`, the same steps and the same score on every device. The engine uses integers only and its own
   serialisable generator; it never reads the clock, `Math.random`, or platform RNG.
4. **Honest fairness.** Two players on the same seed start from the same board and draw from the same refill
   stream in the same order, but once their moves differ their boards differ. Copy must say "same starting
   tide", not "same pieces".
5. **Offline.** Everything in the kit works offline. Only the feature's compare-and-set writes need the server;
   for a shared board the feature shows the board with `disabled` and a kind note while offline.
6. **Live play** needs nothing extra from the kit: each phone runs its own board (`useVersusLink` in
   `arcade-kit`); the mini-view can be `serializeState` rendered by a second small `SwapBoard` with `disabled`.

---

## 3. Public API

Everything below is exported from `src/kits/arcade-seaglass-kit/index.ts`. Nothing else may be imported by
consumers.

### 3.1 Constants

```ts
import type { GridSize, SeaTokenId } from '@/kits/arcade-board-kit';

export const SG_SIZE: GridSize;                    // { cols: 7, rows: 8 }; 56 cells
export const SG_CELLS = 56;
export const SG_RULES_VERSION = 1;                 // bump when a seed + moves would produce a different result
export const SG_LEVELS_VERSION = 1;                // bump when VOYAGE_LEVELS is regenerated
export const NO_GLASS = -1;                        // glass value of anchors and moonstones

/** Glass index -> sea token. A level with `glasses: 4` uses indices 0 to 3. Order is fixed forever. */
export const SG_GLASS: readonly SeaTokenId[];      // ['teal', 'amber', 'coral', 'violet', 'moss', 'pearl']

export const SG_POINTS: {
  tile: 10;            // per glass tile removed, times the chain multiplier
  chainCap: 6;         // multiplier = min(chain, 6)
  wave: 30; whirlpool: 50; moonstone: 100;         // creating a special (flat)
  combo: 100;          // activating a two-special combo (flat)
  sandLayer: 20; barnacleHit: 20; barnacleGone: 30; untangle: 20; anchor: 150;   // flat
  leftoverMove: 50;    // per unused move on a win
};
```

Cell index convention (used by every function and step): `index = row * 7 + col`, row 0 is the top, col 0 is
the left. "Down" means a higher row. Use `cellIndex` / `cellCoord` from `arcade-board-kit`.

### 3.2 Types

```ts
export type Special = 'wave-h' | 'wave-v' | 'whirlpool' | 'moonstone';

export interface Tile {
  glass: number;            // 0..5, or NO_GLASS for an anchor or a moonstone
  special?: Special;
  tangled?: boolean;        // held in kelp: fixed in place until freed
  anchor?: boolean;         // colourless, never matches, sinks when it reaches the seabed cell of its column
}

export interface SgCell {
  tile: Tile | null;        // null only for holes and barnacle cells (at rest)
  sand: 0 | 1 | 2;          // layers of sand on the floor of this cell
  barnacle: 0 | 1 | 2 | 3;  // hits left; a barnacle cell holds no tile
  hole: boolean;            // not part of the board
}

export type Objective =
  | { kind: 'score'; target: number }
  | { kind: 'collect'; glass: number; count: number }
  | { kind: 'clear-sand' }
  | { kind: 'sink-anchors'; count: number }
  | { kind: 'crack-barnacles'; count: number };

export interface CurrentSpec { row: number; dir: -1 | 1; every: number; }   // dir +1 = toward higher columns

export type Band = 'calm' | 'rolling' | 'choppy';

export interface LevelDef {
  id: string;                       // 'v-001' voyage, 'g-<index>-<seed36>' generated, 'f-<seed36>-<moves>' free play
  index: number;                    // 0-based position on the voyage; 0 for free play
  glasses: number;                  // 4, 5 or 6
  mask: string;                     // packCells(holes, 1); '' means no holes
  presets?: string;                 // packCells(presetCodes, 6); see 5.2
  moves: number;
  objectives: Objective[];          // empty = score run: ends (as 'won') when the moves run out
  current?: CurrentSpec;
  specials?: 0 | 1 | 2 | 3;         // which specials can be made: 0 none, 1 Wave, 2 + Whirlpool, 3 + Moonstone (default 3)
  stars: [number, number, number];  // ascending score thresholds
  band: Band;                       // bot-calibrated pass-rate band
}

export interface SgState {
  level: LevelDef;
  cells: SgCell[];                  // length 56
  movesLeft: number;
  movesMade: number;                // valid moves applied so far
  score: number;
  progress: number[];               // one entry per objective, counting up (see 4.11)
  currentIn: number;                // valid moves until the current shifts; 0 when the level has no current
  rng: number;                      // uint32 state of the refill stream
  status: 'playing' | 'won' | 'lost';
}

/** a = the cell the gesture started on, b = the neighbouring cell it moved to. */
export interface Move { a: number; b: number; }

export type InvalidReason = 'not-playing' | 'not-adjacent' | 'fixed' | 'no-match';
export type ComboKind = 'cross' | 'tidal-cross' | 'maelstrom' | 'wave-tide' | 'whirl-tide' | 'full-moon';

export type Step =
  | { t: 'swap'; a: number; b: number }
  | { t: 'invalid'; a: number; b: number; why: InvalidReason }
  | { t: 'activate'; at: number; special: Special; cells: number[]; combo?: ComboKind }
  | { t: 'clear'; chain: number; points: number;
      cells: number[];                                   // cells whose tile was removed
      groups: Array<{ glass: number; cells: number[] }>; // match groups of this pass (empty if only specials fired)
      sand: number[];                                    // cells that lost one sand layer
      barnacleHits: number[];                            // barnacle cells hit (one hit each)
      barnaclesGone: number[];                           // subset of barnacleHits that reached 0
      untangled: number[] }                              // tangled tiles freed (tile stays)
  | { t: 'special'; at: number; special: Special; glass: number; from: number[] }   // created; `from` = its group
  | { t: 'fall'; falls: Array<{ from: number; to: number }> }
  | { t: 'refill'; cells: number[]; glasses: number[] }  // new tiles, parallel arrays, in draw order
  | { t: 'sink'; cells: number[]; points: number }       // anchors leaving through the seabed
  | { t: 'current'; row: number; dir: -1 | 1; moves: Array<{ from: number; to: number }> }
  | { t: 'reshuffle'; reason: 'no-moves'; moves: Array<{ from: number; to: number }>; washedIn?: number }
  | { t: 'finale'; cells: number[]; specials: Special[]; points: number }   // leftover moves become specials
  | { t: 'end'; status: 'won' | 'lost' };

export interface MoveTally {
  valid: boolean;
  points: number;                   // score gained by this move, everything included
  cleared: number[];                // every cell whose tile was removed, in order (a cell can repeat)
  byGlass: number[];                // length 6: tiles removed per glass
  pointsByGlass: number[];          // length 6: tile points (with chain multiplier) per glass, bonuses excluded
  chains: number;                   // highest chain number reached in this move
  specialsMade: Special[];
  specialsUsed: Special[];
  sand: number; barnacles: number; untangled: number; anchors: number;
  currentShifted: boolean;
  reshuffled: boolean;
}

export interface ObjectiveStatus { objective: Objective; done: number; goal: number; met: boolean; }
```

### 3.3 Engine functions (pure, no side effects, never mutate their arguments)

```ts
export function createState(level: LevelDef, seed: number): SgState;
export function applyMove(state: SgState, move: Move): { state: SgState; steps: Step[]; tally: MoveTally };
export function isLegalMove(state: SgState, move: Move): boolean;
export function legalMoves(state: SgState): Move[];            // each unordered pair once, a < b, sorted by a then b
export function hintMove(state: SgState): Move | null;         // best move by the bot's evaluation; deterministic
export function objectiveStatus(state: SgState): ObjectiveStatus[];
export function starsFor(level: LevelDef, score: number): 0 | 1 | 2 | 3;   // count of thresholds <= score
export function replay(level: LevelDef, seed: number, moves: readonly Move[]): SgState;  // throws on an invalid move
export function withExtraMoves(state: SgState, extra: number): SgState;    // rescue gift; revives a 'lost' state

export function serializeState(state: SgState): string;        // < 1,000 characters, see 5.3
export function deserializeState(packed: string, level?: LevelDef): SgState;   // throws SgCodecError on bad input
export class SgCodecError extends Error { reason: 'format' | 'rules-version' | 'level'; }

/** Stable 32-bit hash of the parts (FNV-1a). For deriving seeds without depending on arcade-kit. */
export function sgSeed(...parts: Array<string | number>): number;
```

`applyMove` on an invalid move returns the **same state object** (`result.state === state`), one `invalid`
step and a tally with `valid: false`. No move is consumed.

### 3.4 Levels, generator, bot

```ts
export const VOYAGE_LEVELS: readonly LevelDef[];               // 120 bundled, calibrated at build time
export function generateLevel(index: number, seed: number): LevelDef;      // uncalibrated moves and stars
export function freePlayLevel(seed: number, moves: number): LevelDef;      // open board for duels and the daily
export function validateLevel(level: LevelDef): string[];      // empty = valid; see 4.14

export interface Calibration {
  passRate: number;                 // 0..1
  avgMovesLeft: number;             // over winning runs
  needed: number[];                 // per run: movesMade when the objectives were met, 99 if never; sorted
  winScores: number[];              // final scores of winning runs, sorted
}
export function calibrateLevel(level: LevelDef, runs?: number,
  opts?: { skill?: number; seedBase?: number; moveCap?: number }): Calibration;    // runs default 200

/** Minimal random source the bot needs; the platform Rng satisfies it. */
export interface BotRng { next(): number; }                   // float in [0, 1)
export function sgRng(seed: number): BotRng;                   // the kit's own generator, for tests and build scripts
export function botMove(state: SgState, rng: BotRng, skill: number,
  opts?: { glassWeight?: readonly number[] }): Move;           // skill 0..1; throws if the state is not 'playing'
export function comfortMoves(level: LevelDef, comfort: 'calm' | 'rolling' | 'choppy'): number;   // see 9.3

/** Authoring and test helpers. */
export function parseLevelArt(rows: readonly string[], rest: Omit<LevelDef, 'mask' | 'presets'>): LevelDef;
export function stateFromArt(rows: readonly string[], opts?: {
  level?: Partial<LevelDef>; floor?: readonly string[]; movesLeft?: number; rng?: number }): SgState;
```

### 3.5 Components and hooks

```tsx
export interface SwapBoardProps {
  state: SgState;                        // the logical, already resolved board
  steps?: Step[];                        // steps that led to `state`; played once per `stepsKey`
  stepsKey?: string | number;            // defaults to state.movesMade; a new list starting with 'invalid' also plays
  onMove: (move: Move) => void;          // a committed gesture; the parent calls applyMove
  disabled?: boolean;                    // not my turn, paused, offline: gestures ignored
  hintAfterMs?: number | null;           // idle hint pulse; default 7000; null turns it off
  tintFor?: (glass: number) => 'mine' | 'theirs' | null;      // Tug of Tides ownership rim
  tintColors?: { mine: string; theirs: string };              // member colours for the rims
  onStepsDone?: () => void;              // the queued animation has finished
  onBeat?: (beat: BoardBeat) => void;    // moments the HUD otter can react to
  hintMove?: Move | null;                // show this move as the hint instead of the kit's own pick
  className?: string;
}
export type BoardBeat = 'chain3' | 'chain5' | 'special' | 'combo' | 'current' | 'reshuffle' | 'won' | 'lost';

export function SwapBoard(props: SwapBoardProps): JSX.Element;
export function ObjectiveBar(props: { state: SgState; compact?: boolean }): JSX.Element;
export function MovesPill(props: { movesLeft: number; label?: string }): JSX.Element;
export function CurrentMarker(props: { spec: CurrentSpec; movesUntil: number }): JSX.Element;
export function SgSettingsRows(): JSX.Element;      // 'Show hints', 'Bigger glyphs' rows for the pause sheet
export function useSgPrefs(): { hints: boolean; bigGlyphs: boolean };

export interface RunTotals { bestChain: number; tiles: number; specialsMade: number; reshuffles: number; }
export interface SwapGame {
  state: SgState;
  moves: Move[];                         // valid moves so far (a replay log)
  lastTally?: MoveTally;
  totals: RunTotals;
  animating: boolean;
  play(move: Move): MoveTally;           // applyMove + bookkeeping; returns the tally
  load(next: SgState | string, steps?: Step[]): void;    // adopt a remote or stored board; clears moves, keeps totals
  restart(seed?: number): void;                          // clears moves and totals
  boardProps: Pick<SwapBoardProps, 'state' | 'steps' | 'stepsKey' | 'onMove' | 'onStepsDone'>;
}
export interface SwapGameOptions {
  initial?: SgState | string;
  onResolved?: (r: { move: Move; state: SgState; steps: Step[]; tally: MoveTally }) => void;
}
export function useSwapGame(level: LevelDef, seed: number, opts?: SwapGameOptions): SwapGame;

/** Bundled copy: how-to steps for ArcadeShell and the lines the board shows itself. */
export const SG_HOWTO: ReadonlyArray<{ title: string; body: string }>;
export function objectiveLabel(o: Objective): string;          // 'Collect 24 coral'
export function describeCell(state: SgState, index: number): string;   // 'Row 3, column 2: coral wave, on sand'
```

### 3.6 Usage: a solo level (Voyage)

```tsx
import { VOYAGE_LEVELS, useSwapGame, SwapBoard, ObjectiveBar, MovesPill, CurrentMarker, starsFor, sgSeed,
         serializeState } from '@/kits/arcade-seaglass-kit';

// Render as <LevelScreen key={`${index}:${attempt}`} …/> so a new level or attempt starts a new game.
function LevelScreen({ index, attempt }: { index: number; attempt: number }) {
  const level = VOYAGE_LEVELS[index];                    // memoise it if you change `moves` for comfort (9.3)
  const game = useSwapGame(level, sgSeed(level.id, attempt), {
    onResolved: ({ state }) => saveResumePoint(serializeState(state)),     // feature-owned storage
  });
  const { state } = game;
  const over = state.status !== 'playing' && !game.animating;              // the last animation has finished
  useEffect(() => {
    if (over) showResults(state.status === 'won' ? Math.max(1, starsFor(level, state.score)) : 0);
  }, [over]);
  return (
    <>
      <ObjectiveBar state={state} />
      <MovesPill movesLeft={state.movesLeft} />
      {level.current && <CurrentMarker spec={level.current} movesUntil={state.currentIn} />}
      <SwapBoard {...game.boardProps} />
    </>
  );
}
```

Do not pass your own `onStepsDone` after spreading `boardProps`: it replaces the hook's, and `game.animating` then
stays `true` for ever. If you need the moment, watch `game.animating`.

### 3.7 Usage: a shared board (Tug of Tides)

```ts
// Mover's phone
const { state: next, tally } = applyMove(state, move);
if (tally.valid) {
  await db.set('arcade-seaglass-duel.boards', boardId,
    { packed: serializeState(next), rulesVersion: SG_RULES_VERSION, seq: doc.data.seq + 1, last: { a: move.a, b: move.b, by: me.id } },
    { ifRev: doc.rev });                              // ConflictError -> re-read, the partner moved first
}

// Other phone, when the document changes
const { last, packed, seq } = doc.data;
if (seq === localSeq + 1 && last) {
  const r = applyMove(localState, last);
  if (r.tally.valid && serializeState(r.state) === packed) game.load(r.state, r.steps);   // animated
  else game.load(packed);                                                                  // adopt silently
} else if (seq !== localSeq) game.load(packed);
```

### 3.8 Usage: bot, score run, calibration

```ts
const level = freePlayLevel(seed, 15);                          // the 'tide15' and 'same-tide' board
let s = createState(level, seed);
const rng = sgRng(sgSeed('bot', seed));
while (s.status === 'playing') s = applyMove(s, botMove(s, rng, 0.6)).state;

const { passRate } = calibrateLevel(VOYAGE_LEVELS[30], 200);    // about 0.6 to 0.8 for a 'rolling' level
```

### 3.9 Differences from the `_overview.md` sketch (all additive)

- `Tile.glass` is `NO_GLASS` (−1) for anchors and moonstones. `SgState.rng` is a `number`.
- `LevelDef` gains optional `specials`. `mask` may be `''`.
- `Step` gains fields (`why`, `groups`, `sand`, `barnacleHits`, `barnaclesGone`, `untangled`, `glass`, `from`,
  `glasses`, `moves`, `washedIn`, `specials`, `points`, `combo`) and two kinds: `sink` and `end`.
- `MoveTally` gains `valid`, `pointsByGlass`, `specialsMade`, `specialsUsed`, the blocker counts,
  `currentShifted`, `reshuffled`. `cleared` stays `number[]` (cell indices).
- New functions: `isLegalMove`, `objectiveStatus`, `starsFor`, `replay`, `withExtraMoves`, `validateLevel`,
  `sgSeed`, `sgRng`, `comfortMoves`, `parseLevelArt`, `stateFromArt`, `useSwapGame`, `useSgPrefs`,
  `SgSettingsRows`, `objectiveLabel`, `describeCell`, `SG_HOWTO`.
- `botMove` takes the structural `BotRng` (the platform `Rng` fits) and an optional `glassWeight`.
- `SwapBoard` gains `stepsKey`, `tintColors`, `onBeat`, `hintMove`, `className`.

---

## 4. Rules and mechanics

### 4.1 Board and pieces

- 7 columns × 8 rows. A cell is a **hole** (not part of the board), a **barnacle** (a fixed blocker with 1 to 3
  hits left, holding no tile), or an ordinary cell holding exactly one tile when the board is at rest.
- A cell may carry **sand** (0, 1 or 2 layers) on its floor, independent of what sits on it.
- A tile is a piece of **glass** in one of the level's 4 to 6 colours, optionally a **special** (Wave,
  Whirlpool), optionally **tangled**; or a colourless **Moonstone** (`{ glass: NO_GLASS, special:
  'moonstone' }`); or a colourless **anchor** (`{ glass: NO_GLASS, anchor: true }`).
- **Fixed** things never move: holes, barnacles, tangled tiles. Everything else is **free**.
- **Matchable** tiles: any tile with `glass >= 0`, including tangled tiles and Waves and Whirlpools. Anchors
  and Moonstones never match.

### 4.2 The settled-board invariant

After `createState` and after every `applyMove`, the board is **settled**: every non-hole, non-barnacle cell
holds a tile; no line of three or more exists; and if `status === 'playing'` at least one legal move exists.
Unit tests assert this after every move in randomised play.

### 4.3 Legal moves

A move `{a, b}` is legal when all of these hold:

1. `status === 'playing'` (else `not-playing`).
2. `a` and `b` are orthogonally adjacent cells on the board (else `not-adjacent`).
3. Both cells hold a free tile: not a hole, not a barnacle, not tangled (else `fixed`).
4. One of:
   - **Match swap:** after exchanging the two tiles, a line of three or more matchable tiles of one glass
     passes through `a` or `b`. An anchor may be one of the two tiles; the other tile must make the match.
   - **Moonstone swap:** exactly one tile is a Moonstone and the other has `glass >= 0`.
   - **Special pair:** both tiles are specials (any of Wave, Whirlpool, Moonstone).

   Otherwise `no-match`. Swapping two tiles of the same glass is never a match swap (nothing changes).

`legalMoves` scans each cell against its right and lower neighbour (97 pairs on a full board) and tests only
the two rows and two columns touched. `isLegalMove` accepts either order of `a` and `b`.

### 4.4 Resolving a move

`applyMove(state, move)` runs this sequence to completion and records a step for everything that happens:

```
1. validate                         -> invalid: return the same state
2. movesLeft -= 1; movesMade += 1; exchange the two tiles            step: swap
3. first pass (chain = 1):
     moonstone swap or special pair -> seed the clear set as in 4.7 / 4.8
     otherwise                      -> find match groups (4.5)
   then run the pass (4.6)
4. loop: find groups; if none, stop; chain += 1; run the pass
5. the current (4.10), only on levels that have one: currentIn -= 1; when it reaches 0: shift, then loop as
   in step 4 with chain restarting at 1; set currentIn = every
6. win / lose check (4.11)                                            step: end (only when the status changes)
7. still playing: guarantee a legal move (4.12)                       step: reshuffle (only when needed)
8. won with moves left and at least one objective: finale (4.13)      steps: finale, then passes
```

A **pass** always emits its steps in this order: zero or more `activate`, one `clear`, zero or more `special`,
one `fall` (omitted when nothing falls), one `refill` (omitted when nothing is drawn), then, if an anchor
reached the seabed, one `sink` followed by another `fall` and `refill`.

Safety valve: from pass 30 of a single move onward, refills avoid any colour that would complete a line on
entry (the banned-colour rule of 4.9), so a cascade always ends.

### 4.5 Finding matches

- A **run** is a maximal horizontal or vertical sequence of at least three adjacent matchable tiles of the same
  glass. Holes, barnacles, anchors and Moonstones break a run.
- Runs that share a cell are merged into one **group** (union-find; shared cells imply the same glass). A group
  is described by its glass, its cells, its runs, its longest run, and whether it has horizontal and vertical
  runs.
- Each group may create **one** special. Its shape decides which, highest first, limited by the level's
  `specials` tier (if the tier forbids a result, fall through to the next rule the shape also satisfies):

| Priority | Shape | Result | Tier needed |
|---|---|---|---|
| 1 | contains a straight run of 5 or more | **Moonstone** (colourless) | 3 |
| 2 | has both a horizontal and a vertical run, and 5 or more cells in total (L, T, plus) | **Whirlpool** in the group's glass | 2 |
| 3 | contains a straight run of 4 or more | **Wave** in the group's glass | 1 |
| 4 | anything else | nothing | — |

- **Where the special appears (the pivot):**
  1. In the first pass, if the group contains `a` or `b`, the pivot is that cell.
  2. Otherwise, for a Whirlpool: the cell that lies in both a horizontal and a vertical run; with several such
     cells take the one in the lowest row, then the leftmost.
  3. Otherwise: in the group's longest run (ties: horizontal first, then lowest starting index), the cell at
     position `floor((length − 1) / 2)` counted from the lowest index.
  4. If the pivot holds a tangled tile, use the lowest-index cell of the group whose tile is not tangled; if
     none, the group creates nothing.
- **Wave orientation:** in the first pass, for a group containing `a` or `b`, the Wave runs **along the swap
  direction** (a horizontal swap makes `wave-h`, a vertical swap `wave-v`). In every other case it takes the
  orientation of the group's longest run. This is the one place the player chooses a special's direction.

### 4.6 Running a pass

Given an initial clear set (the union of the group cells, or the seeds from 4.7 / 4.8):

1. **Activation.** Every special in the clear set activates, in ascending cell order; cells it adds may hold
   further specials, which are appended to the queue (first in, first out). Effects are computed on the board
   as it stood before this pass's clearing. Each activation emits an `activate` step with its effect cells.
2. **Apply**, for every cell in the final clear set:
   - hole: ignored.
   - barnacle: marked for one hit.
   - anchor: nothing happens (anchors are immune).
   - tangled tile: the tangle is removed and the tile **stays** (it is not counted as cleared).
   - any other tile: removed. If it is glass, count it for `byGlass`. If the cell has sand, remove one layer.
3. **Barnacle splash.** Every barnacle orthogonally adjacent to a cell whose tile was removed in this pass is
   marked for one hit. A barnacle takes **at most one hit per pass** however it was marked. A barnacle at 0
   becomes an ordinary empty cell (sand beneath it is untouched and now exposed).
4. **Create** the group specials on their pivots (the pivot's old tile was removed and counted; the new special
   is placed afterwards and is not affected by this pass). Emit `special` steps.
5. **Score** the pass (4.14) and emit `clear`.
6. **Gravity and refill** (4.9). Emit `fall` and `refill`.
7. **Anchors.** Any anchor resting on the seabed cell of its column (the lowest non-hole cell of that column)
   sinks: it is removed, scores, and gravity and refill run again. Emit `sink`.

### 4.7 The specials

| Special | Made by | Looks like | Effect when activated at cell p |
|---|---|---|---|
| **Wave** (`wave-h`, `wave-v`) | a line of four | the glass piece with three ripple lines along its direction | every non-hole cell in p's row (`wave-h`) or column (`wave-v`) |
| **Whirlpool** | an L, T or plus of five or more | the glass piece with a spiral | the 3×3 block centred on p, clipped to the board |
| **Moonstone** | a line of five or more | a pale colourless disc with a crescent | every cell holding a tile of the **target glass** |

- A Wave or Whirlpool keeps its glass colour and matches like any tile. It **activates when it is cleared**:
  as part of a match, or when another special's effect reaches it.
- A **Moonstone swap** (4.3) seeds the clear set with the Moonstone's cell plus every cell holding a tile of
  the partner tile's glass; that glass is the target. Chain is 1.
- A Moonstone reached by another special's effect activates with the target = the most numerous glass among
  tiles on the board that are not already in the clear set (ties: the lowest glass index). If no glass tiles
  remain, it is simply removed.
- Removing a Moonstone scores no tile points.

### 4.8 Two-special combos (build priority: next)

A **special pair** swap consumes both tiles and fires one combined effect centred on **`b`** (the cell the
gesture moved to). Each emits a single `activate` step with `combo` set, at `b`, and adds `SG_POINTS.combo`.

| Pair | Combo | Effect |
|---|---|---|
| Wave + Wave | `cross` | b's whole row and whole column |
| Wave + Whirlpool | `tidal-cross` | three rows and three columns centred on b, clipped to the board |
| Whirlpool + Whirlpool | `maelstrom` | the 5×5 block centred on b, clipped |
| Moonstone + Wave | `wave-tide` | every tile of the Wave's glass becomes a Wave (`wave-h` on even cell indices, `wave-v` on odd), then all of them activate |
| Moonstone + Whirlpool | `whirl-tide` | every tile of the Whirlpool's glass becomes a Whirlpool, then all of them activate |
| Moonstone + Moonstone | `full-moon` | every tile on the board is in the clear set |

Tangled tiles converted by a tide combo are freed instead of converted. Anchors are immune as always.

Combos are built and are part of `SG_RULES_VERSION` 1.

### 4.9 Gravity and refill

Tiles fall straight down within **runs**. For each column, walk the cells from the bottom up: a hole is
skipped (tiles pass through it and it does not end a run); a **fixed** cell (barnacle or tangled tile) ends the
current run; every other cell joins the current run. So a column with a barnacle in the middle has two runs:
one below it and one above it.

- **Compaction:** within each run, tiles slide to the bottom of the run keeping their order. Each tile whose
  cell changes is one entry in the `fall` step.
- **Refill:** the empty cells at the top of each run receive new glass. The top run of a column is fed from
  above the board. A run beneath a barnacle or a tangle is fed from its own top: glass wells up from behind
  the blocker. This is deliberate: nothing ever starves, and there are no diagonal slides.
- **Draw order** (it defines determinism): columns 0 to 6; within a column, cells from the bottom row up;
  every empty, non-hole, non-barnacle cell draws one tile. Each draw is `glass = randInt(level.glasses)` from
  the state's refill stream: uniform, plain glass, never a special.
- When a barnacle is destroyed or a tangle is freed, the two runs it separated merge on the next gravity step.

**The refill stream.** One uint32 of state. `next(s)`: `s = (s + 0x6D2B79F5) >>> 0`, then the usual
mulberry-style integer mix with `Math.imul`, giving a uint32 `u`; `randInt(n) = Math.floor((u * n) /
4294967296)`. This is exact in doubles for `n < 2^21`. No other randomness exists in the engine. The initial
value is `sgSeed('sg', seed, level.id)`.

**Initial fill** (`createState`): decode holes and presets; then for each cell in ascending index that needs
glass (not a hole, not a barnacle, not a preset anchor), pick uniformly among the level's colours **except**
any colour that would complete a line with the two tiles to its left or the two tiles above it. Tangled
presets get glass like any other cell. Then check for a legal move; if none, repeat the whole fill with the
continuing stream, up to 50 times; if it still fails, apply the wash-in of 4.12. `movesLeft = level.moves`,
`currentIn = level.current?.every ?? 0`, `progress` all zero, `status = 'playing'`.

### 4.10 The current (signature twist)

A level may name one row as the current: `{ row, dir, every }`.

- `currentIn` starts at `every` and drops by one after each **valid** move. `CurrentMarker` shows it; the board
  marks the row at all times and pulses it when `currentIn === 1` ("drifts after your next swap").
- When it reaches 0, after the move's own cascades have fully settled, the row shifts: take the row's
  **movable** cells in column order (not a hole, not a barnacle, not holding a tangled tile). The tile in
  movable cell k moves to movable cell k + dir, wrapping from the last to the first (or first to last). Sand,
  holes and barnacles stay where they are; anchors, specials and Moonstones ride along. With fewer than two
  movable cells nothing moves and no step is emitted.
- Matches created by the shift resolve as a **free cascade**: no move is spent, chain numbering restarts at 1,
  scoring is normal, objectives count. The anchor check runs after the shift as well.
- `currentIn` resets to `every`. The legal-move guarantee runs after the shift, never between.
- The hint and the bot do not look ahead across a shift. Reading the drift is the player's edge.

### 4.11 Objectives, winning, stars

`progress[i]` counts up for objective i:

| Objective | Progress | Met when | Goal shown |
|---|---|---|---|
| `score` | the score | `score >= target` | `target` |
| `collect` | glass tiles of that colour removed, by any means | `progress >= count` | `count` |
| `clear-sand` | sand layers removed | no sand is left anywhere on the board | removed + remaining layers |
| `sink-anchors` | anchors sunk | `progress >= count` | `count` |
| `crack-barnacles` | barnacles destroyed (reached 0) | `progress >= count` | `count` |

- The check runs once per move, at step 6 of 4.4, after all cascades and the current.
- **Won:** the level has objectives and all are met. **Lost:** not won and `movesLeft === 0`. The kit's status
  word is `lost`; UI copy says "tide's out" (see `_overview.md` section 8), never "lose" or "fail".
- **Score run** (`objectives` empty, used by `freePlayLevel`): never lost; the status becomes `won` when
  `movesLeft` reaches 0. No finale.
- **Stars:** `starsFor(level, score)` is the number of thresholds at or below the score. A win always shows at
  least one star; the feature applies `Math.max(1, starsFor(...))` on a win.

### 4.12 Guaranteed move and the reshuffle

After every settle while `playing`, if `legalMoves` is empty:

1. Collect the cells holding **plain free glass** (no special, not tangled, not an anchor, not a Moonstone).
   Permute their tiles among those same cells with a Fisher-Yates shuffle driven by the refill stream.
2. Accept the arrangement if the board has no line of three and has at least one legal move. Otherwise try
   again, up to 50 attempts.
3. If all 50 fail: re-colour those same cells with the banned-colour fill of 4.9 (up to 20 attempts, same
   acceptance test).
4. If that fails too: **wash-in.** Choose uniformly among plain free glass tiles that have at least one free
   orthogonal neighbour holding a tile with `glass >= 0`, and turn it into a Moonstone (always swappable).
   The step carries `washedIn`.

One `reshuffle` step is emitted with the `from -> to` of every tile that changed cell. The same tiles stay on
the board (steps 1 and 2), so objectives and difficulty are unchanged. The board explains itself: a banner
reads "No swaps left. The tide stirs the glass." for 1.6 seconds while the tiles swirl to their new places.
A reshuffle costs nothing and is never the player's fault.

### 4.13 Finale (build priority: next)

When a level with objectives is won with `m = movesLeft > 0`:

1. Score `m × SG_POINTS.leftoverMove`.
2. Up to `min(m, 12)` plain free glass tiles, chosen without replacement by the refill stream, become Waves,
   alternating `wave-h`, `wave-v` in the order chosen. Emit `finale` with those cells.
3. All of them go into one clear set (chain 1) and resolve with normal passes and cascades. No current shift,
   no reshuffle, and objective progress is frozen. `movesLeft` becomes 0.

The finale is built and is part of `SG_RULES_VERSION` 1.

### 4.14 Scoring

All integer.

- Each glass tile removed: `SG_POINTS.tile × min(chain, SG_POINTS.chainCap)`. A Wave or Whirlpool tile that is
  removed scores as one tile of its glass.
- Flat additions inside a pass: special created (30 / 50 / 100), combo (100), sand layer (20), barnacle hit
  (20), barnacle destroyed (30 more), tangle freed (20).
- Anchor sunk: 150 (on the `sink` step). Leftover move: 50 (on the `finale` step).
- `clear.points` is the pass total; `tally.points` is the sum over all steps and equals the score change.
- `pointsByGlass[g]` holds only the tile points of glass g. Tug of Tides builds its two meters from it.

### 4.15 The bot and the hint

`evaluateMove(state, move)` (internal, no randomness, no cascade simulation): exchange the tiles on a scratch
board, run **one** pass up to and including the barnacle splash, and score:

```
value = 2 × tilesRemoved × weight(glass)       // weight defaults to 1; Tug of Tides passes glassWeight
      + 20 × objectiveGain                     // collect tiles still needed, sand layers (if clear-sand),
                                               // barnacle hits (if crack-barnacles), cells cleared in a
                                               // column below an anchor (if sink-anchors)
      + 12 / 16 / 24 for creating a Wave / Whirlpool / Moonstone
      + 10 per special activated
      + rowOfLowestRemovedCell                 // 0..7: prefer matches low on the board
```

- `hintMove`: the legal move with the highest value; ties go to the lowest `a`, then the lowest `b`.
- `botMove(state, rng, skill)`: if `rng.next() >= skill`, a uniformly random legal move; otherwise the
  highest-valued move, ties broken with `rng`. Skill 0 is a random player, 1 is always greedy.
- Reference skills: calibration 0.75 (`CALIBRATION_SKILL`); stand-in opponent calm 0.35, rolling 0.6,
  choppy 0.9. The bot never sees the refill stream and never looks ahead, so a thoughtful person beats it.

### 4.16 Level validation

`validateLevel` returns a problem list. A level is valid when:

- `glasses` is 4 to 6; `moves` 5 to 60; `specials` 0 to 3 or absent; `id` matches `^[a-z0-9-]{1,24}$`.
- At most 10 holes; every column keeps at least 4 non-hole cells; at least 44 non-hole cells in total.
- At most 12 barnacles, 8 tangles, 4 anchors. At least 30 free glass cells.
- Presets do not stack illegally: a hole has no presets; a barnacle cell has no tangle or anchor (sand under a
  barnacle is allowed); an anchor is not tangled.
- Anchors start in rows 0 to 3 and never on the seabed cell of their column.
- At most 3 objectives; at most one of each kind except `collect` (distinct glass indices, each below
  `glasses`, counts 1 to 99); `clear-sand` needs sand; `sink-anchors.count` equals the number of preset
  anchors; `crack-barnacles.count` is 1 to the number of barnacles; `score.target` is positive.
- A current has `row` 0 to 7, `every` 2 to 9, and its row has no hole and at least 5 movable cells at the start.
- `stars` are non-decreasing and not negative (`[0, 0, 0]` is the uncalibrated placeholder).
- `createState(level, 1)` succeeds without needing the wash-in.

### 4.17 Level generation and calibration

**`generateLevel(index, seed)`** is deterministic and uses its own generator (`sgRng(sgSeed('gen', index,
seed))`). It builds a symmetric layout from templates (section 6.2) using the ramp row for `index`
(section 6.1), picks objectives that fit what is on the board, sets a first-guess `moves`, validates, and
re-rolls internally (seed + 1, up to 20 times) until `validateLevel` passes. `band` is the ramp's target band;
`stars` are placeholders `[0, 0, 0]` until calibration.

**`freePlayLevel(seed, moves)`**: id `f-<seed base 36>-<moves>`, 5 glasses, no holes, no presets, no
objectives, `specials: 3`, `band: 'rolling'`, `stars: [moves × 60, moves × 90, moves × 130]`, and a current
with `row = 2 + (seed % 4)`, `dir = seed & 4 ? 1 : -1`, `every = 4`. The `stars` only complete the shape: random
play passes all three, so **never show stars for a score run**; compare scores instead. Do not retune them, the
codec and stored boards depend on the level being rebuilt exactly.

**`calibrateLevel(level, runs = 200, opts)`**: for run i, `seed_i = sgSeed(level.id, opts.seedBase ?? 0, i)`;
create the state, and play `botMove` at `opts.skill ?? 0.75` (bot generator `sgRng(sgSeed('bot', seed_i))`)
until the status leaves `playing`. When `opts.moveCap` is given the level is played with that many moves
instead of `level.moves`. Record per run the `movesMade` at which the level was won (99 if it was not) and the
final score of winning runs.

**The build script** (section 11.3) produces `VOYAGE_LEVELS`:

| Band | Bot pass rate accepted | Fit target |
|---|---|---|
| calm | 0.85 and above | 0.90 |
| rolling | 0.60 to 0.80 | 0.70 |
| choppy | 0.40 to 0.55 | 0.48 |

For each index 0 to 119, with `layoutSeed = sgSeed('voyage', SG_LEVELS_VERSION, index)`:

1. `level = generateLevel(index, layoutSeed + attempt)`.
2. **Fit:** `calibrateLevel(level, 200, { moveCap: 45, seedBase: 1 })`. Choose `moves` = the smallest m in
   8 to 40 for which the share of runs with `needed <= m` reaches the band's fit target. None in range: next
   attempt.
3. **Verify** on fresh seeds: `calibrateLevel({ ...level, moves }, 200, { seedBase: 2 })`. If the pass rate is
   outside the accepted range, adjust `moves` by one in the helpful direction and verify again, up to three
   times. Still outside: next attempt (up to 8 attempts; then the script fails loudly with the index, so the
   ramp row can be fixed rather than shipping a mislabelled level).
4. **Stars** from the verify batch's winning scores, each rounded down to a multiple of 50: the 15th, 55th and
   85th percentiles.
5. Set `id = 'v-' + three-digit (index + 1)` and emit.

The script also asserts, for every emitted level, that `createState` never needed the wash-in across all
verify seeds, and prints a table (index, band, moves, pass rate, average moves left, stars).

---

## 5. Data model

### 5.1 Collections, privacy, channels

The kit owns **no collections, no private documents and no channel traffic**. It stores two per-member display
preferences through the platform (`useMySetting('arcade-seaglass-kit.hints', true)`,
`useMySetting('arcade-seaglass-kit.bigGlyphs', false)`). All game data belongs to the consuming feature, in
the shapes recommended in 5.4.

### 5.2 Level encoding

- `mask`: `packCells(holes, 1)` over the 56 cells in index order (1 = hole); `''` when there are none.
- `presets`: `packCells(codes, 6)` with one code per cell: bits 0-1 sand layers (0 to 2), bits 2-3 barnacle
  hits (0 to 3), bit 4 tangled, bit 5 anchor. Omitted when every code is 0.
- **Authoring art** (`parseLevelArt`): 8 strings of 7 characters. `.` open, `#` hole, `s` sand ×1, `S` sand ×2,
  `1` `2` `3` barnacle with that many hits, `k` tangle, `A` anchor, `x` barnacle ×1 on sand ×1.
- **Test art** (`stateFromArt`): 8 strings of 7 cells separated by spaces, two characters per cell. First
  character: `a` to `f` glass 0 to 5, `M` Moonstone, `A` anchor, `1` `2` `3` barnacle, `#` hole. Second
  character: `.` plain, `-` `wave-h`, `|` `wave-v`, `@` Whirlpool, `k` tangled. The optional `floor` uses the
  level art characters for sand. The state is used exactly as drawn (no fill, no settle check), so tests can
  set up any position.

### 5.3 Serialised state (`serializeState`)

A dot-separated ASCII string, always shorter than 1,000 characters (tests assert it; typical length is 110 to
130, about 450 with an inlined level):

```
sg1.<rulesVersion>.<levelRef>.<cells>.<movesLeft>.<movesMade>.<score>.<currentIn>.<rng>.<status>.<progress>
```

- Numbers are base 36. `status` is `p`, `w` or `l`. `progress` is the entries joined by `,` (empty string for
  none).
- `levelRef`: `v<index>` for `VOYAGE_LEVELS[index]`; `g<index>-<seed>` for `generateLevel`; `f<seed>-<moves>`
  for `freePlayLevel`; otherwise `x` followed by the base64url of the level's JSON. A reference form is used
  only when the id has that form **and** the re-derived level deep-equals the state's level; otherwise the
  level is inlined. If a state carries a level whose `moves` differ from the bundled one (comfort adjustment,
  rescue gift), it is inlined.
- `cells`: `packCells(bytes, 8)`, one byte per cell in index order:

| Bits | Meaning |
|---|---|
| 0-2 | kind: 0 no tile, 1 to 6 glass index + 1, 7 colourless tile |
| 3-4 | aux. Kind 1-6: special (0 none, 1 `wave-h`, 2 `wave-v`, 3 Whirlpool). Kind 7: 0 anchor, 1 Moonstone. Kind 0: barnacle hits |
| 5 | flag. Kind 1-6: tangled. Kind 0: hole |
| 6-7 | sand layers |

`deserializeState(packed, level?)`: when `level` is supplied it is used and must match the reference id.
Throws `SgCodecError('rules-version')` when the stored version differs from `SG_RULES_VERSION` (the feature
closes that board kindly), `'level'` when a reference cannot be resolved, `'format'` otherwise. Round trip:
`deserializeState(serializeState(s))` deep-equals `s`.

The engine may use this byte board (`Uint8Array(56)`) as its internal representation for speed; the public
`SgState.cells` is the decoded view.

### 5.4 Recommended consumer documents

These live in the features' own collections. They are listed here so both features and the kit's replay logic
agree.

```ts
// A shared board (Tug of Tides). Written only with compare-and-set: db.set(coll, id, data, { ifRev }).
interface SgBoardDoc {
  packed: string;                       // serializeState after the last move
  seq: number;                          // total valid moves applied to this board
  last?: { a: number; b: number; by: string };   // the move that produced `packed`
  rulesVersion: number;                 // SG_RULES_VERSION when the board was created
}

// A rescue hand-off (Voyage). The requester creates it; the helper answers with compare-and-set.
interface SgRescueDoc {
  levelIndex: number;
  packed: string;                       // the stuck board, exactly as the requester left it
  returned?: string;                    // the board after the helper's moves
  rulesVersion: number;
}

// A resume point for an unfinished solo level: one document per member, last write wins.
interface SgResumeDoc { levelId: string; seed: number; packed: string; }
```

- Compare-and-set: every write to `SgBoardDoc`, and the helper's answer on `SgRescueDoc`.
- Plain optimistic writes: resume points, results, stars.
- Private documents: none are needed. A sealed score comparison is `arcade-kit`'s job.
- Channel traffic: none in v1. (Later: a "partner's finger" peek on a shared board.)

---

## 6. Content needed

### 6.1 The ramp (drives `generateLevel`)

Level number n = index + 1. Chapters are 12 levels. The builder encodes this as a table in `levels/ramp.ts`.

| Levels | Glasses | Specials tier | Board | Sand | Barnacles | Current | Other | Objectives |
|---|---|---|---|---|---|---|---|---|
| 1 | 4 | 0 | open | — | — | — | — | score |
| 2-3 | 4 | 1 (Wave) | open | — | — | — | — | score; collect from 3 |
| 4-5 | 4 | 2 (+ Whirlpool) | open | — | — | — | — | score or collect |
| 6-8 | 4 | 2; 3 from level 7 (+ Moonstone) | open | ×1, 8 to 14 cells | — | — | — | clear-sand |
| 9 | 5 | 3 | open | optional | — | — | — | collect |
| 10-11 | 5 | 3 | open | optional | — | every 5 | — | any one |
| 12 | 5 | 3 | first hole template | ×1 | — | — | — | clear-sand |
| 13-24 | 5 | 3 | holes on half | ×1, up to 22 cells; ×2 from level 20 on up to a quarter of sand cells | 2 to 4, one hit (from level 14) | a third of levels, every 5 | — | one or two |
| 25-36 | 5 | 3 | holes on half | as above | 2 to 6, one hit; two hits from level 30 | a third, every 5 | tangles 2 to 4 (from 25); anchors 1 to 2 (from 35) | one or two |
| 37-48 | 5; 6 on a third | 3 | holes on two thirds | up to 26 cells | 3 to 8, up to two hits | half, every 4 or 5 | tangles 2 to 6; anchors 1 to 2 | one or two |
| 49-72 | 5; 6 on a third | 3 | any | up to 30 cells | 4 to 10; three hits from level 55 | half, every 4 | tangles up to 8; anchors up to 3 | one or two; up to three from 61 |
| 73-120 | 5; 6 on half | 3 | any | up to 30 cells | 4 to 12, up to three hits | two thirds, every 3 or 4 | tangles up to 8; anchors up to 4 | up to three |

Target band by position in the chapter (index mod 12): `calm, calm, rolling, calm, rolling, choppy, calm,
rolling, rolling, choppy, rolling, calm`. Chapter 1 (levels 1 to 12) is gentler: every level is `calm` except
the two `choppy` positions (levels 6 and 10), which are `rolling`. Totals: 55 calm, 47 rolling, 18 choppy.
Every chapter ends on a calm "harbour" level.

Tangles and anchors appear only when the generator's feature flags `GEN_FEATURES.tangles` and
`GEN_FEATURES.anchors` are on (see 11.5).

First-guess numbers before calibration: `moves = 16 + 2 × objectives + floor(blockerCells / 6)`, capped at 32;
`score.target = round50(moves × perMove)` with `perMove` 90, 70, 55 for 4, 5, 6 glasses;
`collect.count = round5(moves × rate)` with `rate` 1.5, 1.2, 1.0. Calibration then sets the real `moves`.

### 6.2 Layout templates (original; all mirror left to right)

The builder writes these as small functions returning cell lists. Quantity: 10 hole templates, 6 sand patterns,
4 barnacle patterns. Names are internal.

Hole templates (cells as `col,row`):

| Name | Holes |
|---|---|
| `open` | none |
| `corners` | 0,0 · 6,0 · 0,7 · 6,7 |
| `shoulders` | 0,0 · 1,0 · 5,0 · 6,0 · 0,1 · 6,1 |
| `waist` | 0,3 · 0,4 · 6,3 · 6,4 |
| `islet` | 3,3 · 3,4 |
| `twin-islets` | 1,3 · 5,3 · 1,4 · 5,4 |
| `keel` | 0,7 · 1,7 · 5,7 · 6,7 · 0,6 · 6,6 |
| `chimney` | 3,0 · 3,1 |
| `crown` | 1,0 · 3,0 · 5,0 |
| `lantern` | 0,0 · 6,0 · 0,7 · 6,7 · 3,3 · 3,4 |

Sand patterns: `floor(k)` (the bottom k rows, k 1 to 3), `frame` (the outer ring), `pool` (a centred 3×4
block), `stripes` (columns 1, 3, 5), `checker`, `scatter(n)` (n mirrored pairs). Two-layer sand is applied to
the pattern's innermost cells first.

Barnacle patterns: `wall(row, gap)` (a row of barnacles with a one or two cell gap), `pairs(n)` (mirrored
pairs, never in a current row), `cap` (a row directly above a sand pool), `posts` (two short vertical stacks at
columns 1 and 5).

The current's row is chosen among rows with no hole, barnacle or tangle preset. Anchors go in rows 0 to 2,
tangles in rows 2 to 6.

### 6.3 Bundled levels

`VOYAGE_LEVELS`: 120 levels emitted by the build script into `levels/levels.generated.ts` (about 25 KB of
source). They are data, generated once and committed; no level is hand-copied from anywhere.

Seven example levels in authoring art, to show range and tone (moves and stars shown are first guesses; the
script calibrates them):

```ts
// 1. v-001 'first swaps': learn the rule. calm.
parseLevelArt(['.......', '.......', '.......', '.......', '.......', '.......', '.......', '.......'],
  { id: 'v-001', index: 0, glasses: 4, specials: 0, moves: 14, band: 'calm',
    objectives: [{ kind: 'score', target: 600 }], stars: [600, 900, 1300] });

// 2. v-006 'sandy floor': first sand, cleared by matching on top of it. rolling.
parseLevelArt(['.......', '.......', '.......', '.......', '.......', '.......', 'sssssss', 'sssssss'],
  { id: 'v-006', index: 5, glasses: 4, specials: 2, moves: 18, band: 'rolling',
    objectives: [{ kind: 'clear-sand' }], stars: [900, 1400, 2000] });

// 3. v-010 'the drift': first current, on row 4, every 5 swaps. rolling.
parseLevelArt(['.......', '.......', '.......', '.......', '.......', '.......', '.......', '.......'],
  { id: 'v-010', index: 9, glasses: 5, moves: 20, band: 'rolling',
    current: { row: 4, dir: 1, every: 5 },
    objectives: [{ kind: 'collect', glass: 2, count: 22 }], stars: [1000, 1500, 2200] });

// 4. v-014 'barnacle rock': first barnacles guarding a sand pool. calm.
parseLevelArt(['.......', '.......', '..111..', '..sss..', '..sss..', '..sss..', '.......', '.......'],
  { id: 'v-014', index: 13, glasses: 5, moves: 22, band: 'calm',
    objectives: [{ kind: 'clear-sand' }, { kind: 'crack-barnacles', count: 3 }], stars: [1200, 1800, 2600] });

// 5. v-041 'narrow strait': waist holes, deep sand, two-hit barnacles, a faster current. rolling.
parseLevelArt(['.......', '..2.2..', '.sSSSs.', '#sSSSs#', '#sssss#', '.......', '.......', '.......'],
  { id: 'v-041', index: 40, glasses: 5, moves: 26, band: 'rolling',
    current: { row: 6, dir: -1, every: 4 },
    objectives: [{ kind: 'clear-sand' }, { kind: 'collect', glass: 0, count: 25 }], stars: [2000, 2900, 4000] });

// 6. v-059 'anchors aweigh': two anchors above a barnacle wall, kelp in the way. rolling.
parseLevelArt(['.A...A.', '.......', '..k.k..', '.......', '22...22', '.......', '.sssss.', '.......'],
  { id: 'v-059', index: 58, glasses: 5, moves: 28, band: 'rolling',
    objectives: [{ kind: 'sink-anchors', count: 2 }, { kind: 'clear-sand' }], stars: [2400, 3400, 4800] });

// 7. v-106 'spring tide': six colours, crown holes, three-hit posts, a quick current. choppy.
parseLevelArt(['.#.#.#.', '.......', '.3...3.', '.3.k.3.', 'SsssssS', '.......', '..k.k..', '.......'],
  { id: 'v-106', index: 105, glasses: 6, moves: 30, band: 'choppy',
    current: { row: 5, dir: 1, every: 3 },
    objectives: [{ kind: 'clear-sand' }, { kind: 'crack-barnacles', count: 4 },
                 { kind: 'collect', glass: 5, count: 18 }], stars: [3200, 4500, 6200] });
```

Chapter names, map art and level titles belong to `arcade-seaglass-voyage`, not to this kit.

### 6.4 Copy the kit ships

Tone: warm, short, sea vocabulary, never blaming. The builder writes the full set in `content.ts`.

- **How-to steps** (`SG_HOWTO`, 7 entries, one per mechanic; ArcadeShell shows those relevant to the level).
  Examples:
  1. "Swap two neighbours" / "Slide a piece of glass onto the one beside it. Line up three of a kind and they
     chime away."
  2. "Wave" / "Four in a line leaves a Wave. Set it off and it sweeps a whole row or column, the way you swiped
     to make it."
  3. "Whirlpool" / "An L or a T of five spins up a Whirlpool. It clears everything around it."
  4. "Moonstone" / "Five in a line polish up a Moonstone. Swap it with any glass to gather every piece of that
     colour."
  5. "The current" / "The marked row drifts one step every few swaps. The pips count down, so you can plan
     around it."
  6. "Sand and barnacles" / "Clear glass on top of sand to brush it away. Clear glass beside a barnacle to
     crack it."
  7. "Kelp and anchors" / "Match a tangled piece to free it. Clear the way beneath an anchor and it sinks."
- **Reshuffle banner** (4 variants, chosen by a cosmetic random pick): "No swaps left. The tide stirs the
  glass.", "Out of swaps. A fresh swirl coming up.", "Nothing lines up. The pool gets a stir.", "Stuck? The
  sea lends a paw."
- **Current callouts** (toast above the row on a shift, 3 variants): "The current drifts.", "Drift!", "There
  goes the row."
- **Objective labels** (`objectiveLabel`): "Reach 2,400", "Collect 24 coral", "Brush away all the sand",
  "Sink 2 anchors", "Crack 4 barnacles".
- **Moves pill:** "12 swaps"; at 3 or fewer "3 swaps left"; at 0 "last swap made".
- **Screen-reader lines** (`describeCell` and the live region), examples: "Row 3, column 2: coral, Wave, on
  sand.", "Barnacle, 2 hits left.", "Matched 4 teal. A Wave appears. Chain of 2. 110 points.",
  "The current moved row 5 one step right.", "Not a match. Nothing spent."

---

## 7. Rewards, notifications, activity-feed moments, stats

The kit grants nothing, notifies nobody and posts nothing: it has no feature id. It supplies the facts the
features need to do so.

| Fact | Where it comes from | Typical use by a feature |
|---|---|---|
| Level won, stars | `state.status`, `starsFor` | Voyage: Shells on first clear (idempotent key `arcade-seaglass-voyage:clear:<levelId>`), map progress |
| Unused moves, score | `state.movesLeft` before the finale, `state.score` | result card detail |
| Best chain, tiles cleared, specials made, reshuffles | `SwapGame.totals` | `RunResult.detail` (`{ chain: 5 }`), personal records |
| Points per glass for a move | `MoveTally.pointsByGlass` | Tug of Tides meters |
| Move legality and stand-in moves | `isLegalMove`, `botMove` | turn validation, practice opponent |

Suggested stats for the features to record through platform stats: plays, levels cleared, total stars, best
chain, best `tide15` score. The kit records none itself. Nothing about time spent or attempt counts is exposed
to the partner.

---

## 8. Juice and delight

All motion is produced by the renderer from the step list; the engine has already finished. The player can
always act (4.4 is instant; see "input during animation" below).

### 8.1 Timeline (milliseconds; calm effects in brackets)

| Step | Motion | Duration |
|---|---|---|
| `swap` | the two tiles trade places, slight overshoot | 120 [120, no overshoot] |
| `invalid` | out, back, a two-pixel shake; a tangled tile's kelp wobbles instead | 240 |
| `activate` | Wave: a foam line sweeps the row or column, 30 per cell. Whirlpool: a spiral ring expands over the 3×3. Moonstone: thin light threads reach each target, 20 apart | 180 to 260 [cross-fade 120] |
| `clear` | tiles swell to 1.15, then shrink and fade with 6 to 10 glass flecks each; groups start 60 apart; sand puffs; barnacles flash and gain a crack | 160 [fade 120, no flecks] |
| `special` | the group's tiles slide into the pivot, which pulses and gains its mark | 220 [120] |
| `fall` + `refill` | gravity ease-in, `90 + 45 × rows fallen`, columns start 15 apart, a 60 squash on landing; glass under a blocker bubbles up with a scale-in | up to about 450 |
| pause between chain passes | lets the eye read the cascade | 90 |
| `sink` | the anchor drops through the floor with a small splash ring | 300 |
| `current` | the row slides one cell; the wrapping tile leaves one edge and enters the other, clipped at the frame; a wavy arrow runs along the row | 320 [200] |
| `reshuffle` | tiles lift, swirl once and settle in their new cells; banner for 1,600 | 600 [cross-fade 250] |
| `finale` | chosen tiles turn into Waves 120 apart, then fire | 120 each |
| `end` | won: a ripple of light from the centre; tide's out: the board dims slightly and the water rises 4 px | 400 |

**Input during animation.** A touch that lands while steps are playing fast-forwards the rest of the queue
(6× speed, at most 150 ms in total, per-step sounds dropped except the last chain pop) so the board the finger
is on is the settled, logical one by the time the swipe crosses its threshold. Moves are never queued blind
and never rejected for "still animating".

### 8.2 Sound, haptics, visual twins

- **Pitch ladder:** each `clear` calls `playChainPop(chain)` from `arcade-board-kit`: the same pop one
  pentatonic step higher per chain, reset on the next move. Visual twin: a "×2", "×3" badge beside the score
  pop (`<ScorePop chain>`), and the board frame glows one step warmer per chain.
- Specials: Wave `sfx.play('whoosh')`, Whirlpool `'splash'`, Moonstone `'combo'`; creation `'success'` at low
  volume. Current `'slide'`. Reshuffle `'flip'`. Invalid `'error'` at low volume. Sink `'splash'`. Win `'win'`.
- Haptics: `haptics.light()` on a committed swap, `medium()` when a special fires, `success()` on a win. Never
  the only signal for anything.
- Screen shake: `shakeSpec('small')` on a Whirlpool, `'medium'` on a combo or a chain of 5; none under calm
  effects (`shakeSpec` returns null).
- Particles through the platform game kit, capped at 150 on screen; zero under calm effects.

### 8.3 Look

- Glass pieces are `tokenSprite(SG_GLASS[g], cellPx, 'glass')`: frosted, rounded, each with its glyph.
- Wave: three pale ripple lines across the piece along its direction, with small arrowheads at both ends.
  Whirlpool: a two-turn spiral. Moonstone: a pearly disc with a crescent and a slow two-frame shimmer.
  Anchor: a small dark-iron anchor on a rope ring. Barnacle: a pale cone cluster with one, two or three
  plates; each hit removes a plate and adds a crack. Tangle: two kelp ribbons crossing the piece with a knot.
  Sand: one layer is pale speckled sand; two layers are deeper with ripple lines and a tiny shell.
- Holes show the water behind the board (`drawWater`), so shaped boards look like rock pools.
- **The current's row** carries small chevrons at both ends pointing in `dir` and a faint lighter band. At
  `currentIn === 1` the chevrons pulse and the row's tiles lean 2 px in the drift direction.
- **Owner-tint rims** (`tintFor`): a 2 px ring around the piece in the member's colour; `mine` is a solid ring
  with a small notch at the bottom, `theirs` is a dashed ring, so ownership never depends on colour alone.
- Hint: the two tiles of `hintMove` lean toward each other by 6 px, twice, repeating every 5 seconds of
  further idleness.
- Otter cameos are the feature's job (the HUD otter). The board reports `onBeat` moments: `chain3` and
  `chain5` (cheer), `special`, `combo`, `current` (a little "whoa"), `reshuffle`, `won`, `lost`.

---

## 9. Accessibility and settings

### 9.1 Seeing and hearing

- Every glass colour has a distinct glyph (from `SEA_TOKENS`); specials, blockers and ownership rims differ by
  shape. **Bigger glyphs** (`useSgPrefs().bigGlyphs`) draws glyphs at 70% of the piece instead of 45% with a
  dark outline.
- Every sound has a visual twin (8.2). The game is fully playable muted.
- Calm effects (`useCalmEffects()`: reduced motion or the arcade's calm toggle) removes shake, particles,
  overshoot and the lean, and shortens steps as bracketed in 8.1. Nothing informative is removed.
- Works in both themes: the board draws on its own water surface using fixed sea colours, with HUD components
  built from semantic tokens.

### 9.2 Input

- **Swipe:** press a piece and move toward a neighbour. The swap commits as soon as the finger has travelled
  `max(14 px, 0.3 × cell)` along one axis with that axis at least 1.5 times the other; no need to lift.
  Before the threshold the piece follows the finger by up to half a cell and springs back on release.
- **Tap, tap:** tap a piece to select it (a ring appears), tap a neighbour to swap; tap elsewhere to move the
  selection; tap it again to cancel. Nothing in the kit requires a drag.
- **Keyboard / switch:** the board is focusable; arrow keys move a cursor ring, Enter or Space selects, an
  arrow then swaps in that direction, Escape cancels.
- **Screen reader:** the canvas has `role="application"` with a label ("Sea glass board, 7 by 8. 12 swaps
  left."); moving the cursor announces `describeCell`; a polite live region announces each move's outcome
  (6.4). `ObjectiveBar`, `MovesPill` and `CurrentMarker` are real DOM with text.
- Cells are at least 44 px at a 360 px wide screen when the board spans the full width (see 11.4).
- No timers anywhere. The idle hint can be switched off (`useSgPrefs().hints`, row in `SgSettingsRows`).

### 9.3 Comfort levels

The kit exposes the levers; each feature maps and describes them in its `ComfortPicker`.

- `comfortMoves(level, comfort)`: calm `moves + ceil(moves × 0.15)`, rolling `moves`, choppy
  `moves − floor(moves × 0.1)`. Features apply it by playing `{ ...level, moves: comfortMoves(...) }`.
- Hint delay: calm 5,000 ms, rolling 7,000 ms, choppy off.
- **Score runs are never adjusted** (`freePlayLevel` boards for duels and the daily are identical for both
  partners whatever their comfort level; only the hint delay differs).

---

## 10. Acceptance checklist

Engine and levels:

- [ ] `createState(level, seed)` is settled (4.2) for every bundled level across 50 seeds, and identical for
      the same inputs.
- [ ] The match finder returns the right groups for: a line of 3, 4, 5 and 6; an L, a T and a plus of five; a
      T whose bar is 4 long; two separate groups in one pass; runs broken by a hole, a barnacle, an anchor and
      a Moonstone.
- [ ] A line of four made by a horizontal swap leaves a `wave-h` on the swapped cell; by a vertical swap a
      `wave-v`; a line of five leaves a Moonstone; an L leaves a Whirlpool at the corner; with
      `specials: 1` the L leaves nothing and the line of five leaves a Wave.
- [ ] Activating a Wave clears its whole row or column, a Whirlpool its 3×3, a Moonstone swap every tile of
      the partner colour; a special caught in another's effect fires too; anchors survive; tangled tiles are
      freed and stay.
- [ ] Sand loses exactly one layer per pass under a removed tile; a barnacle loses at most one hit per pass
      from adjacent removals or a direct effect; a destroyed barnacle's cell fills on the next fall.
- [ ] Gravity follows 4.9: tiles pass through holes, stop above barnacles and tangles, and the run beneath a
      barnacle refills from its own top. Refill draw order matches the spec (golden test).
- [ ] The current shifts after exactly `every` valid moves, wraps correctly in both directions, skips fixed
      cells, resolves the matches it creates without spending a move, and resets its countdown. An invalid
      move does not advance it.
- [ ] `legalMoves` equals a brute-force oracle (try every adjacent pair with a full `applyMove`) on 500 random
      boards; `hintMove` always returns a legal move while playing.
- [ ] A board built with no legal move produces a `reshuffle` step, keeps the same multiset of tiles, has no
      line of three and at least one legal move afterwards; the wash-in path is covered by a constructed case.
- [ ] Determinism: `replay(level, seed, moves)` equals the state reached by live play for 100 bot games, and
      the step lists are deep-equal when the same game is run twice.
- [ ] `serializeState` round-trips for every bundled level mid-game, for free play, generated and inline
      levels; every string is under 1,000 characters; a wrong rules version throws `SgCodecError`.
- [ ] Each objective kind completes and flips the status to `won`; running out of moves gives `lost`; a score
      run ends as `won` at zero moves; `tally.points` always equals the score change.
- [ ] `VOYAGE_LEVELS` has 120 valid levels; a spot check of 12 (one per band per chapter group) with
      `calibrateLevel(level, 100)` lands within 0.07 of its band; levels 1 to 8 have `specials` tiers as in 6.1.
- [ ] `botMove` at skill 1 beats skill 0 on average score over 100 free-play games; `calibrateLevel` on one
      level with 200 runs finishes in under 5 seconds on the dev machine.

Renderer and components (checked in the kit sandbox at 390×844 and 360×740, both themes, and by screenshot):

- [ ] The board fits with no horizontal scroll; pieces, glyphs, specials, sand, barnacles, tangles, anchors
      and the current's row are each recognisable at a glance and in greyscale.
- [ ] Swipe, tap-tap and keyboard each perform a swap; an invalid swap wiggles and costs nothing; a swipe
      started during a cascade fast-forwards the animation and is accepted.
- [ ] A five-chain plays five rising pops with "×2 … ×5" badges; with calm effects on there is no shake and no
      particles; with sound off nothing is lost.
- [ ] `ObjectiveBar` counts down and ticks each objective; `MovesPill` changes wording at 3 swaps;
      `CurrentMarker` shows the countdown and pulses at 1.
- [ ] The board idles at zero animation frames when nothing is moving (render on demand), and a long cascade
      holds 60 fps on a mid-range phone profile (4× CPU throttle in the browser tools).

Two phones (`dev/two-phones.play.mjs`, two browser pages standing in for the two partners, passing
`{move, packed}` between them exactly as a shared document would):

- [ ] Phone A swaps on a shared board; phone B receives the move, animates the same cascade, and both show the
      same score and the same `serializeState` string. B then moves and A follows. After ten alternating moves
      including at least one current shift the two strings are still identical.
- [ ] Phone A serialises a mid-level board (sand, barnacles, 3 swaps left) as a rescue; phone B loads the
      string, sees the identical board and counts, plays two swaps, serialises; phone A loads the result and
      sees B's board exactly.
- [ ] Both phones start `freePlayLevel(seed, 15)` from the same seed and show identical starting boards; after
      different moves their boards differ and each is internally consistent.
- [ ] With phone B "offline" (no messages delivered), phone A keeps playing a solo level without any error.

---

## 11. Build notes

### 11.1 Size and files

About 3,000 lines excluding tests and the dev harness: the top of L. The engine is roughly 1,400, levels 650,
renderer and components 950.

```
src/kits/arcade-seaglass-kit/
  index.ts                  public exports only (commit this first with final types and stubs)
  README.md                 API with examples, what is built, deviations, later list
  types.ts  constants.ts  prng.ts
  board.ts                  cell predicates, byte codec, clone helpers
  matches.ts                runs, groups, classification, pivot, wave orientation
  effects.ts                special effect cells, moonstone target, combos
  gravity.ts                runs, compaction, refill draw order
  current.ts                the row shift
  moves.ts                  legality, legalMoves, reshuffle, wash-in
  engine.ts                 createState, applyMove, pass runner, objectives, finale, replay
  codec.ts                  serializeState, deserializeState, level references
  bot.ts                    evaluateMove, botMove, hintMove
  content.ts                SG_HOWTO, labels, banners, describeCell
  levels/art.ts             parseLevelArt, stateFromArt
  levels/templates.ts       hole, sand and barnacle templates
  levels/ramp.ts            the ramp table
  levels/generate.ts        generateLevel, freePlayLevel, validateLevel
  levels/calibrate.ts       calibrateLevel, fitMoves
  levels/levels.generated.ts   VOYAGE_LEVELS (generated, committed)
  levels/build-levels.test.ts  the gated build script plus a cheap sync test
  ui/sprites.ts             cached piece, special, blocker and floor sprites
  ui/timeline.ts            steps -> tracks (pure), fast-forward
  ui/input.ts               pointer gestures and keyboard -> Move
  ui/SwapBoard.tsx          canvas, animation queue, hint, a11y layer
  ui/ObjectiveBar.tsx  ui/MovesPill.tsx  ui/CurrentMarker.tsx  ui/SgSettingsRows.tsx
  ui/useSwapGame.ts
  dev/sandbox.html  dev/sandbox.tsx  dev/two-phones.play.mjs     (never imported by index.ts)
  *.test.ts next to each pure file
```

Imports: `@/kits/arcade-board-kit` (grid math, `packCells`, `fitBoard`, `cellAtPoint`, `tokenSprite`,
`drawWater`, `drawBoardFrame`, `playChainPop`, `shakeSpec`, `useCalmEffects`, `ScorePop`, `SeaTokenIcon`),
`@/core/gamekit` (`GameCanvas`, `createInput`, `createParticles`, easing), `@/core/fx` (`sfx`, `haptics`),
`@/core/ui` (chips, badges, switch rows), `@/core/services` (`useMySetting`). The engine, bot, codec and
level files import **nothing from `@/core`** and only pure helpers from the board kit, so they run in plain
node tests. Read `docs/api/gamekit.md`, `docs/api/fx.md` and `docs/api/ui.md` before binding; if the board
kit is not built yet, build the engine first (it needs only `packCells` / `unpackCells`, which can be reached
through one thin local wrapper file to swap later) and re-check.

### 11.2 Unit tests (pure logic; all required for v1)

| File | Must cover |
|---|---|
| `matches.test.ts` | every shape in the checklist, including L and T merges, a T with a 4-bar, double groups, breakers; tier fall-through; pivot and orientation rules |
| `engine.test.ts` | cascade resolver on hand-built boards with a fixed refill stream (golden step lists); special creation and activation; chained activations; sand, barnacle, tangle and anchor rules; scoring table; objective completion; invalid moves return the same state |
| `gravity.test.ts` | holes, barnacle runs, tangle runs, merge after a barnacle goes; draw order |
| `current.test.ts` | both directions, wrap, fixed cells skipped, free cascade, countdown, no advance on invalid |
| `moves.test.ts` | legal-move scan against the brute-force oracle; Moonstone and special-pair legality; reshuffle keeps the multiset; wash-in |
| `determinism.test.ts` | seed plus moves gives identical state and steps; `replay`; the settled invariant after every move of 200 bot games |
| `codec.test.ts` | round trip for all level reference kinds; length limit; version and format errors |
| `bot.test.ts` | skill ordering; hint legality; `glassWeight` shifts preference |
| `levels.test.ts` | `validateLevel` accepts all bundled levels and rejects one broken case per rule; `generateLevel` is deterministic; `freePlayLevel` shape |
| `timeline.test.ts` | step order to track order, total durations, fast-forward bound of 150 ms |
| `twoPhones.test.ts` | two engine instances exchanging `{move, packed}` for 40 moves stay identical; forced divergence is detected and healed by adopting `packed` |

### 11.3 The level build script

There is no script runner for TypeScript with the `@/` alias outside vitest, and `scripts/` belongs to the
tooling owner, so the builder lives in the kit as a gated test:

```
SG_BUILD=1 ./node_modules/.bin/vitest run src/kits/arcade-seaglass-kit/levels/build-levels.test.ts
SG_BUILD=1 SG_QUICK=1 ...        # 60 runs per batch, for iterating on the ramp
```

- `describe.runIf(process.env.SG_BUILD === '1')`: runs 4.17, writes `levels.generated.ts` (a header comment
  with `SG_LEVELS_VERSION`, `SG_RULES_VERSION` and the calibration table, then the array), with a 20-minute
  timeout. Expected run time: 3 to 8 minutes.
- Always on: `VOYAGE_LEVELS.length === 120`, every level validates, ids are `v-001` to `v-120`, band counts are
  55 / 47 / 18, and the header's rules version equals `SG_RULES_VERSION`.

### 11.4 Renderer notes

- One `GameCanvas`; `fitBoard(SG_SIZE, area, { pad: 6 })`. Consumers should give the board the full screen
  width (a `Screen` with `padded={false}` around it): 49 px cells at 360 px, 59 px at 430 px.
- Two layers: a cached floor layer (water, frame, cell floors, sand, the current's band), redrawn only when
  sand, barnacles or size change; and the piece layer, redrawn per frame only while something is moving.
  When idle, no animation frame is requested.
- The renderer keeps a display copy of the board and applies each step's deltas as its animation completes;
  when the queue empties it snaps to the `state` prop, so any drift self-corrects.
- `timeline.ts` is pure (steps in, timed tracks out) and unit-tested; `SwapBoard` only interpolates tracks.
- Canvas: `touch-action: none`, pointer capture, no scroll or zoom (ArcadeShell's game surface also guards
  this). Sprite caches are keyed by cell size × device pixel ratio and cleared on resize.
- `dev/sandbox.html` mounts a board with a seed field, a level picker, a "bot plays" button and the HUD
  components, without any SDK session. Open it through the shared Vite server
  (`http://127.0.0.1:5173/src/kits/arcade-seaglass-kit/dev/sandbox.html`) and screenshot it with Playwright
  into `.shots/arcade-seaglass-kit/`. The sandbox exposes `window.__sg = { packed(), play(move), load(packed),
  legal() }` for `dev/two-phones.play.mjs`. Nothing in `dev/` is imported by `index.ts`, so none of it ships.

### 11.5 v1 scope and order

**Must have (v1):** engine with Wave, Whirlpool and Moonstone; sand and barnacles; score, collect and
clear-sand objectives (crack-barnacles is three lines more and should come with them); the current; legal-move
guarantee with reshuffle; serialise and deserialise; `freePlayLevel`; generator, bot, calibration, the build
script and the 120 levels; `SwapBoard` with swipe and tap-tap, staggered cascades, pitch ladder and tint rims;
`ObjectiveBar`, `MovesPill`, `CurrentMarker`; `useSwapGame`; all unit tests in 11.2.

**Also built, no longer optional:** tangles; anchors and `sink-anchors`; two-special combos (4.8); the finale
(4.13); the keyboard and screen-reader layer.

**Later:** new blockers (a spreading kelp, a drifting ice floe), timed levels, per-level colour weights,
a bot that reads the current one shift ahead, a "partner's finger" peek on shared boards, a level editor,
hand-authored chapters beyond the bundled set.

Build order: `index.ts` with final types and stubs (unblocks Voyage and Tug of Tides) → engine with tests →
codec → bot → generator and calibration → renderer and components → build the levels → sandbox checks.

**Level set and versions.** Generate `VOYAGE_LEVELS` once, after every "next" item that will ship in this
build is in, with `GEN_FEATURES` set to match. If tangles or anchors are not built, their flags stay off and
the ramp simply omits them. After release the bundled file is frozen: new mechanics appear only in levels
appended after index 119, and any change that alters what a seed plus moves produces bumps
`SG_RULES_VERSION` (stored boards from the old version are closed kindly by the features).

### 11.6 Risks

- **Scope.** This is the largest kit in the domain. Cut order if time runs short: keyboard layer, finale,
  combos, anchors, tangles. Never cut the tests, the reshuffle or the codec; two features depend on them.
- **Calibration time and stability.** The fit uses one 200-run batch for the whole pass-rate curve instead of
  searching move counts, and the bot evaluates one pass only. If the script still runs long, lower runs to
  150; do not lower the verification step.
- **Bot versus people.** The bot is greedy and blind to the current, so real pass rates will be higher than
  the bands. That is the intended direction: friendly levels, with "choppy" a real but fair step up.
- **Animation drift.** A renderer that tracks its own board can disagree with the engine. The snap-to-state
  rule in 11.4 and the golden step tests keep that harmless.
- **Rules drift between phones.** A phone on an older build may resolve a move differently. `rulesVersion` in
  the serialised string and the packed-board comparison in 3.7 detect it; the feature then adopts the stored
  board or closes it.
- **Dependencies not built yet.** `arcade-board-kit` sprites and the platform game kit may land late. The
  engine, levels and tests do not need them; the renderer does.

## 12. Changes

Made in the review, after the kit was built. The kit's code needs no change.

- **For features that copied the old example in 3.6:** remove your own `onStepsDone` after `{...game.boardProps}`
  and use `!game.animating`; apply `Math.max(1, …)` to stars on a win; give the screen a `key` per level and
  attempt.
- 3.5 lists `hintMove`, `SwapGameOptions` and what `load` and `restart` clear. 3.7's sample writes the
  `rulesVersion` that 5.4 requires.
- 4.8, 4.13 and 11.5: combos, finale, tangles, anchors and the keyboard layer are built, not optional.
- Score runs show no stars. Measured range of a `tide15` run (300 seeds, the kit's bot): random play 1,000 to
  4,100, median 2,050; careful play median 3,730, best 9,140. `arcade-kit`'s `par` for it is now 1500 → 6000.
- Small choices the build made, accepted: in the last move before the current shifts, the end tabs pulse twice
  and stay lit; the Moonstone shimmers only while something else moves; under calm effects a hint is a ring
  instead of a lean; a blocker is guaranteed only on the level that introduces it; the board draws on demand.
