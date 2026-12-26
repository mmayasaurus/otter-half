# `word-puzzle-kit` — Puzzle Forge

Kind: kit · Size: L · Priority: 1 · Depends on: `word-kit` (types, `Dictionary`, `TRACE_SCORE`, `RING_SCORE`,
`LETTER_WEIGHTS`) · Lives in `src/kits/word-puzzle-kit/` · Public entry: `index.ts`

Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/word/_overview.md` (sections 3.1, 3.5, 3.6, 4.2),
`docs/research/word--word-tech.md` (section 6). Where this spec refines a signature sketched in overview 4.2,
the refinement is additive (extra fields, extra helpers) so features written against the sketch still compile.

Contents: 1 Summary · 2 Two-player model · 3 Public API · 4 Rules and mechanics · 5 Data model ·
6 Content needed · 7 Rewards and stats · 8 Juice · 9 Accessibility · 10 Acceptance · 11 Build notes

---

## 1. Summary and fantasy

Puzzle Forge is the quiet workshop behind the Word Shore: every letter pool, ring, rack, tangle, ladder,
cipher and word search either partner ever sees is made here. It has no screens. Its promise to the couple is
fairness they never have to think about: the app only ever *chooses* familiar words, a pool always has
enough to find and one long word worth hunting, a ring is never miserable, and nothing rude is ever spelled
by accident. Its promise to engineers is determinism: the same seed gives the same puzzle, and one stored
puzzle plays identically on two phones running different builds.

## 2. Modes and two-player model

The kit is pure functions with no platform calls, so it has no modes of its own. It exists to make the
domain's two-player models safe. The contract every consumer follows:

### 2.1 Generate once, store, share (overview 3.5)

| Puzzle | Who generates | What is stored (shared synced document) | What each phone recomputes |
|--------|---------------|------------------------------------------|----------------------------|
| Daily answer word | first opener, `pickAnswerAt` | the word, casually sealed by the feature | feedback marks |
| Letter pool | first opener or live host, `generateGrid` | `LetterGrid` (16 or 25 cells) | `solveGrid` word list and paths |
| Daily ring | first opener, `ringFromPack(ringIndexAt(...))` | `RingPuzzle` (7 letters) | `solveRing` lists and max score |
| Custom ring | the author, `ringFromWord` | `RingPuzzle` in puzzle mail; the seed word in the author's private document | `solveRing` |
| Rack | first opener or live host, `generateRack` | `RackPuzzle` (6 or 7 letters) | `solveRack` |
| Tangle (scrambled word) | first opener, `pickAnswerAt` + `scramble` | scrambled string, plus the answer casually sealed | accepts any dictionary anagram |
| Ladder | first opener, `generateLadder`; or the author, `checkLadder` | `LadderPuzzle` (start, target, par, shown path casually sealed by the feature) | `ladderDistances` for hints |
| Cipher note | the author, `makeCipherPuzzle` | `CipherPuzzle` (cipher text, digest, starters); plaintext and key in the author's private document | solved-check against the digest |
| Word search | the author, `fillWordSearch` | `SearchGrid`; `messageCells` may go in the private document | found-word matching |

What each partner sees and does:

- **Partner A opens today's puzzle first.** A's phone runs the generator inside `usePuzzle` from
  `word-duo-kit` (compare-and-set "create if absent"), shows a short shimmer (the worst-case pool takes about
  a second on a slow phone, usually under 50 ms), then the puzzle.
- **Partner B opens it later, on any build.** B's phone never generates: it reads A's stored payload, runs the
  solver against its own copy of the dictionary, and sees exactly the same letters. If both open in the same
  second, compare-and-set keeps one payload and the loser discards its own and reads the winner's.
- **Both online (live race).** The host generates and publishes the payload through the Live kit state (or a
  stored round document for ghost races); the guest plays the published payload. Found words travel as
  channel messages or claim documents owned by the feature; each phone validates its *own* finds with
  `wordFromPath` and `checkWord`. A phone never rejects a word its partner's phone accepted.
- **Partner offline or away.** Nothing in this kit needs the network or the partner. Once the dictionary is
  cached, generation, solving, hints and solved-checks all run offline. The first opening of a *shared* puzzle
  needs the server once, because `usePuzzle` creates it with compare-and-set: offline its status is `offline` and
  the feature offers practice (`scope: 'local'`), which never touches the network. A stored puzzle that this
  phone has already seen plays offline.
- **Made for you.** The author's phone generates and validates (ring from a word, authored ladder, cipher,
  word search) before sending, so the recipient can never receive an unsolvable gift. The recipient's phone
  only solves.

### 2.2 Different builds, different dictionaries

Stored payloads are letters, never solution lists, and carry `gen` (the `GEN_VERSION` that made them). Rules:

1. A phone plays any payload that passes its `parse*` validator, whatever its `gen`.
2. If the two phones hold different dictionary versions, each validates against its own; totals shown as
   "of N" come from the local solve and may differ by a word or two. Stored `stats` counts are labels for
   lobby rows only and are never used for validation or win conditions.
3. The kit never consults the Raft lexicon. Solvers enumerate the **base** dictionary only (`inBase`, the
   prefix ranges, `byMask`, `subWords`), so solution lists do not shift when a word is vouched mid-round.
   Vouched words are accepted at play time by the feature through `checkWord` and scored as extras.

---

## 3. Public API

Everything below is exported from `src/kits/word-puzzle-kit/index.ts`. Nothing else is importable.

### 3.1 Versions, randomness, errors

```ts
import type { Dictionary, Word } from '@/kits/word-kit';

export const GEN_VERSION: number;                       // 1 at first ship; see 4.1 for the bump policy

/** A seeded source of floats in [0, 1). The Game kit's `rng(seed)` object and a bare function both fit. */
export type Rng = (() => number) | { next(): number };

/** Kit-local seeded source (mulberry32). For tests, scripts, and callers that have no Game kit rng. */
export function forgeRng(seed: number): { next(): number };

/** Thrown only when a generator cannot produce anything at all (practically unreachable, see 4.3 to 4.7). */
export class ForgeError extends Error { readonly code: 'exhausted' }
// Programmer errors (bad size, empty list, unsupported length) throw RangeError.
```

Each generator call draws **exactly one** float from the caller's `rng` and derives a private integer
stream from it (4.1). Pass a fork per puzzle so unrelated draws never shift each other:

```ts
import { rng } from '@/core/gamekit';
import { dailySeed } from '@/kits/word-duo-kit';               // in the feature; this kit never imports it
const r = rng(dailySeed('word-tide-table', 'trio', dayKey));
const tangle = scramble(dict, answer, r.fork('tangle'));
const ladder = generateLadder(dict, r.fork('ladder'), { length: 4, distance: 4 });
```

### 3.2 Answers

```ts
/** Common words of this length that are not denied, in dictionary order. Cached per dictionary. */
export function answerPool(dict: Dictionary, length: number): readonly Word[];

/** Uniform pick from the pool, skipping `avoid`. If `avoid` covers the whole pool it is ignored. */
export function pickAnswer(dict: Dictionary, rng: Rng,
  opts: { length: number; avoid?: ReadonlySet<Word> }): Word;

/** Index into a list of `listLength` items that never repeats within a cycle of `listLength` positions. */
export function seededIndex(listLength: number, cycleSeed: number, position: number): number;

/** `answerPool(dict, length)[seededIndex(pool.length, cycleSeed, position)]`: the no-repeat daily answer. */
export function pickAnswerAt(dict: Dictionary,
  opts: { length: number; cycleSeed: number; position: number }): Word;

/** Counted in every `common` and `required` list of this kit: `isFamiliar`, and never denied (4.2). */
export function isExpected(dict: Dictionary, word: Word): boolean;
```

### 3.3 Letter grid (Tidepool)

```ts
export interface LetterGrid {
  gen: number;
  size: 4 | 5;
  cells: string[];                                  // row-major, size*size entries; each 'a'..'z' or 'qu'
  stats?: { common: number; all: number };          // generation-time counts, display only
  relaxed?: true;                                   // produced by the fallback (4.3 step 6)
}
export interface GridSolution {
  paths: ReadonlyMap<Word, number[]>;               // every traceable base word of minLength+, one path each
  all: Word[];                                      // keys of paths minus denied words, sorted a-z
  common: Word[];                                   // expected of a player (4.2), 4+ letters, sorted a-z
  maxScore: number;                                 // sum of TRACE_SCORE over `all`
  maxCommonScore: number;                           // sum of TRACE_SCORE over `common`
  longestCommon: Word | null;
  denied: Word[];                                   // traceable denied words of 4+ letters (generation gate)
}
export const GRID_BANDS: Readonly<Record<4 | 5, readonly [number, number]>>;   // { 4: [35, 90], 5: [80, 180] }
export const GRID_DICE: Readonly<Record<4 | 5, readonly (readonly string[])[]>>;

export function generateGrid(dict: Dictionary, rng: Rng, opts: {
  size: 4 | 5; minLength: 3 | 4; band?: readonly [number, number]; plantLongWord?: boolean;
}): LetterGrid;
export function solveGrid(dict: Dictionary, grid: LetterGrid, minLength: number): GridSolution;
export function wordFromPath(grid: LetterGrid, path: readonly number[]): string | null;  // null = illegal trace
export function gridNeighbours(size: number, cell: number): readonly number[];           // fixed order, 4.3
export function parseGrid(value: unknown): LetterGrid | null;
```

### 3.4 Ring (Anemone)

```ts
export interface RingPuzzle { gen: number; heart: string; petals: string[]; relaxed?: true }  // 6 petals, a-z order
export interface RingSolution {
  required: Word[];                                 // expected of a player (4.2); sorted a-z
  bonus: Word[];                                    // other base words that fit, not denied; sorted a-z
  fullBlooms: Word[];                               // required or bonus words using all seven letters
  maxScore: number;                                 // sum of RING_SCORE over `required`
}
export const RING_PACK: readonly string[];          // reviewed 7-character strings, heart first
export const RING_RULES: Readonly<{ required: readonly [number, number]; bonusMax: number;
  customRequired: readonly [number, number]; customTarget: number }>;

export function ringFromPack(index: number): RingPuzzle;                    // index wraps modulo pack length
export function ringIndexAt(cycleSeed: number, position: number): number;    // which pack ring a day gets
export function generateRing(dict: Dictionary, rng: Rng): RingPuzzle;       // runtime, for practice rings
export function ringFromWord(dict: Dictionary, word: Word):
  | { ok: true; puzzle: RingPuzzle; requiredCount: number; bonusCount: number;
      fullBloomCount: number; seedIsWord: boolean }
  | { ok: false; reason: 'need-seven-distinct' | 'too-few-answers' | 'too-many-answers' };
export function solveRing(dict: Dictionary, puzzle: RingPuzzle): RingSolution;
export function fitsRing(puzzle: RingPuzzle, word: string): boolean;        // 4+ letters, ring letters only, has heart
export function parseRing(value: unknown): RingPuzzle | null;
```

### 3.5 Rack and tangle (Flotsam, Tide Table)

```ts
export interface RackPuzzle { gen: number; letters: string[];                // display order, never spells a word
  stats?: { common: number; all: number }; relaxed?: true }
export interface RackSolution { all: Word[]; common: Word[]; fullLength: Word[];
  maxScore: number; maxCommonScore: number }
export const RACK_BANDS: Readonly<Record<6 | 7, readonly [number, number]>>;   // { 6: [10, 30], 7: [15, 40] }

export function generateRack(dict: Dictionary, rng: Rng,
  opts: { length: 6 | 7; band?: readonly [number, number] }): RackPuzzle;
export function solveRack(dict: Dictionary, rack: RackPuzzle, minLength: number): RackSolution;
export function scramble(dict: Dictionary, word: Word, rng: Rng): string;    // never a word, never denied
export function parseRack(value: unknown): RackPuzzle | null;
```

### 3.6 Ladder (Stepping Stones, Tide Table)

```ts
export interface LadderPuzzle { gen: number; start: Word; target: Word;
  par: number;                                      // fewest steps through any base word
  commonPath: Word[];                               // a solution through expected words (4.2), start..target
  relaxed?: true }
export type LadderCheck =
  | { solvable: true; par: number; path: Word[] }
  | { solvable: false; par: null; reason: 'length-mismatch' | 'same-word' | 'not-connected' };

export function generateLadder(dict: Dictionary, rng: Rng,
  opts: { length: 4 | 5; distance: number }): LadderPuzzle;                  // distance 2..8
export function checkLadder(dict: Dictionary, start: Word, target: Word): LadderCheck;
export function ladderDistances(dict: Dictionary, target: Word): ReadonlyMap<Word, number>;
export function ladderHint(dict: Dictionary, distances: ReadonlyMap<Word, number>, current: Word): Word | null;
export function ladderWarmth(dict: Dictionary, distances: ReadonlyMap<Word, number>, from: Word, to: Word):
  'warmer' | 'colder' | 'same' | 'lost';
export function isLadderStep(a: Word, b: Word): boolean;                     // same length, one position differs
export function parseLadder(value: unknown): LadderPuzzle | null;
```

### 3.7 Cipher (Squid Ink)

```ts
export interface CipherGate { ok: boolean; sendable: boolean; letters: number; distinct: number;
  shortWords: number; starters: number }
export interface CipherPuzzle { gen: number; cipherText: string; digest: number;
  starters: Record<string, string> }               // cipher letter -> plain letter, revealed from the start

export function makeCipherKey(rng: Rng): string;                    // 26 letters; key[i] enciphers 'a'+i; no fixed point
export function invertKey(key: string): string;
export function encipher(text: string, key: string): string;       // case kept, non-letters untouched
export function cipherGate(text: string): CipherGate;
export function pickStarters(text: string, key: string, count: number): Record<string, string>;
export function cipherDigest(plainText: string): number;           // 32-bit, over a-z letters only
export function makeCipherPuzzle(text: string, rng: Rng): { puzzle: CipherPuzzle; key: string; gate: CipherGate };
export function applyCipherGuess(cipherText: string, guess: Readonly<Record<string, string>>): string; // unmapped -> '_'
export function cipherConflicts(guess: Readonly<Record<string, string>>): string[];  // plain letters used twice
export function isCipherSolved(puzzle: CipherPuzzle, guess: Readonly<Record<string, string>>): boolean;
```

### 3.8 Word search (Sea Glass)

```ts
export const SEARCH_DIRS: readonly (readonly [number, number])[];   // [dRow, dCol] x 8, index = `dir`, see 4.9
export interface SearchGrid { gen: number; size: 8 | 9 | 10; cells: string[];          // one a-z letter per cell
  placements: { word: string; start: number; dir: number }[];                          // caller's word order
  messageCells: number[] }                                                              // reading order; [] if none
export type SearchFail = 'too-short' | 'too-long' | 'too-many' | 'nested' | 'no-fit' | 'message-does-not-fit';

export function fillWordSearch(words: string[], rng: Rng, opts: {
  size: 8 | 9 | 10; directions: 'easy' | 'medium' | 'hard'; hiddenMessage?: string;
  isDenied(word: string): boolean;
}): { ok: true; grid: SearchGrid } | { ok: false; reason: SearchFail; words?: string[] };
export function normalizeSearchWord(raw: string): string;           // lowercase a-z only, accents folded
export function placementCells(grid: SearchGrid, index: number): number[];
export function findPlacement(grid: SearchGrid, path: readonly number[]): number;      // index or -1; either direction
export function parseSearchGrid(value: unknown): SearchGrid | null;
```

### 3.9 Usage examples

```ts
// Tidepool: today's pool, generated once for the Raft, solved on each phone.
// `dict` may still be null while loading: `enabled` keeps the generator from running before it is there.
const day = useRaftDay();
const { puzzle, status } = usePuzzle<LetterGrid>('word-tidepool', `pool.${day.dayKey}`,      // no ':' in an id
  (seed) => generateGrid(dict!, rng(seed), { size: 4, minLength: 3 }),
  { genVersion: GEN_VERSION, dictVersion: dict?.version ?? '', enabled: dict !== null && day.ready });
const solution = useMemo(() => (dict && puzzle ? solveGrid(dict, puzzle.payload, 3) : null), [puzzle, dict]);
function onCommit(path: number[]) {
  if (!dict || !puzzle) return;
  const text = wordFromPath(puzzle.payload, path);            // null when the trace is illegal
  if (text) submit(checkWord(dict, text, { minLength: 3, seen }));
}

// Anemone: the same seven letters stay more than a year apart.
const index = ringIndexAt(dailySeed('word-anemone', 'cycle', 'all'), dayNumber);   // walks the letter sets, not the rings
const ring = ringFromPack(index);
const { required, maxScore } = solveRing(dict, ring);

// Anemone gift: "make a ring from OUR word".
const made = ringFromWord(dict, 'holiday');
if (made.ok) send({ kind: 'ring', pub: made.puzzle, secret: { word: 'holiday' } });
else say(made.reason === 'need-seven-distinct' ? 'Pick a word with exactly seven different letters.' : '...');

// Squid Ink: the author's phone builds the cipher; the solver's phone never holds the plaintext.
const { puzzle, key, gate } = makeCipherPuzzle(noteText, rng(seedFromId(mailId)));
if (gate.sendable) mail.send({ kind: 'cipher', pub: puzzle, secret: { text: noteText, key } });
// solver side
if (isCipherSolved(mail.pub, guess)) mail.finish(mail.id, 'solved');

// Stepping Stones: warmer or colder after each rung.
const distances = useMemo(() => ladderDistances(dict, ladder.target), [ladder.target]);
const feel = ladderWarmth(dict, distances, previousRung, newRung);
```

Consumers: Tide Table (answers, scramble, ladder) · Kelp Code (`pickAnswer` for practice words) · Tidepool
(grid) · Anemone (ring) · Flotsam (rack) · Stepping Stones (ladder) · Squid Ink (cipher) · Sea Glass (word
search). Out of scope by design: crossword template fill and crisscross layout (`word-cross-currents`), tile
board logic (`word-tiles-kit`), letter-feedback scoring and sealed words (`word-kit`).

---

## 4. Rules and mechanics

### 4.1 Determinism contract

Banned anywhere in this kit: `Math.random`, `Date`, `performance.now`, `Intl`, `localeCompare`,
`Array.prototype.sort` without an explicit comparator, iteration over object keys for anything that affects
output, floating-point trigonometry. String order is always the code-unit comparator
`(a, b) => (a < b ? -1 : a > b ? 1 : 0)`.

The private stream (file `stream.ts`), bit-exact:

```ts
function mulberry32(seed: number): () => number {              // returns unsigned 32-bit integers
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  };
}
export function forgeRng(seed: number) { const u = mulberry32(seed); return { next: () => u() / 4294967296 }; }

function openStream(rng: Rng) {
  const f = typeof rng === 'function' ? rng() : rng.next();     // the ONLY draw from the caller's rng
  const u32 = mulberry32(Math.floor(f * 4294967296) >>> 0);
  const below = (n: number) => Math.floor((u32() * n) / 4294967296);   // exact for n < 2^21
  return { u32, below,
    pick: <T>(list: readonly T[]) => list[below(list.length)],
    shuffle<T>(list: T[]): T[] {                               // Fisher-Yates, in place, high index first
      for (let i = list.length - 1; i >= 1; i--) { const j = below(i + 1); [list[i], list[j]] = [list[j], list[i]]; }
      return list; },
    weighted(cumulative: readonly number[]): number {          // integer cumulative weights; returns an index
      const x = below(cumulative[cumulative.length - 1]);
      let i = 0; while (cumulative[i] <= x) i++; return i; } };
}
```

Dictionary-free golden values (must hold exactly; computed for this spec):

| Call | Result |
|------|--------|
| first three `mulberry32(12345)()` | `4207900869`, `1317490944`, `2079646450` |
| `makeCipherKey(forgeRng(12345))` | `'brnetvximphzjakdusyclqgofw'` |
| `encipher('Meet me by the tide pools at seven.', thatKey)` | `'Jttc jt rf cit cmet dkkzy bc ytqta.'` |
| `seededIndex(10, 12345, p)` for p = 0..9 | `4,0,9,7,2,3,8,6,5,1` |
| `seededIndex(10, 12345, p)` for p = 10..19 | `4,1,0,7,3,5,2,6,8,9` |
| `seededIndex(5, 7, p)` for p = 0..9 (boundary swap case) | `4,2,3,1,0,3,0,4,1,2` |
| first dice roll inside `generateGrid(dict, forgeRng(12345), { size: 4, … })` | `p t n o / b m n d / x e r w / l t e o` |
| first dice roll for `size: 5`, same seed | `e n d m t / o u t r u / b n u s a / p g l j r / t e h n h` |

`GEN_VERSION` bump policy: bump whenever any generator would return a different payload for the same seed and
dictionary (algorithm, constants, dice, pack order). Do not bump for new helpers, solver speed-ups or new
optional payload fields. Payload shapes only ever grow by optional fields. Golden tests live in
`golden.test.ts` beside a constant `GOLDEN_FOR_GEN`; a test asserts `GOLDEN_FOR_GEN === GEN_VERSION`, so
changing a golden value without a bump fails loudly.

Internal caches (answer pools, ladder buckets, ring set lists, the last two `seededIndex` permutations) are
keyed by the `Dictionary` object in a `WeakMap` or by arguments. They are invisible optimisations.

### 4.2 Answers and expected words

**Two tiers are at work** (`word-kit`'s spec, 4.3). What the app *chooses* (answers, rack words, planted words, one
full bloom per ring, both ends of a ladder) comes from tier `common`. What it *expects a player to find* (every
`common` and `required` list, `maxCommonScore`, `stats.common`, the bands, the rungs of `commonPath`) is tier
`familiar`: common words plus plain speech such as `went` and `their`. Below, a word is **expected** when
`isExpected(dict, word)` = `dict.isFamiliar(word) && !dict.isDenied(word)`. The field names keep the word
"common" because features already use them. A feature that counts "7 of 24" uses `isExpected` or the solution list,
never `dict.isCommon`, which is narrower and would undercount.

- `answerPool(dict, length)`: `dict.common(length).filter(w => !dict.isDenied(w))`. Lengths 4 to 8; length 5
  works with the `'five'` dictionary scope, every other function in this kit needs `'core'`. An empty pool
  throws `RangeError`.
- `pickAnswer`: open a stream; up to 50 times draw `pool[below(pool.length)]` and return the first not in
  `avoid`; then scan forward (wrapping) from a drawn index for the first word not in `avoid`; if every word is
  avoided, return the drawn word.
- `seededIndex(n, cycleSeed, position)`: `n >= 1`, `position` any integer.
  1. `cycle = Math.floor(position / n)`, `slot = ((position % n) + n) % n`. If `n === 1` return 0.
  2. `perm(c)` = `[0..n-1]` shuffled by the stream's Fisher-Yates driven by `mulberry32(mix(cycleSeed, c))`,
     where `mix(a, b)`: `h = (a ^ Math.imul(b + 0x7F4A7C15, 0x9E3779B1)) >>> 0; h = Math.imul(h ^ (h >>> 16),
     0x85EBCA6B); h = Math.imul(h ^ (h >>> 13), 0xC2B2AE35); return (h ^ (h >>> 16)) >>> 0`.
  3. Boundary rule for `n >= 3`: if `perm(cycle)[0] === perm(cycle - 1)[n - 1]` (raw permutations), swap
     entries 0 and 1 of `perm(cycle)`. The last item of one cycle is therefore never the first of the next.
  4. Return `perm(cycle)[slot]`.
- Guarantee: for a fixed `n` and `cycleSeed`, positions `k*n .. k*n + n - 1` visit every index exactly once.
- Limit to document for consumers: when the list length changes (content appended), the permutation changes,
  so an item used earlier in the cycle can come round again. Stored dailies keep both phones consistent
  regardless; features that care pass recent answers to `pickAnswer` through `avoid` instead.

### 4.3 Letter grid

**Geometry.** Cell index `i = row * size + col`. `gridNeighbours` returns the in-bounds king-move neighbours
in the fixed order N, NE, E, SE, S, SW, W, NW. A trace is legal when it has at least one cell, every index is
in range, no index repeats and each consecutive pair are neighbours. `wordFromPath` returns the cells joined
(a `'qu'` cell contributes two letters to the word, its length and its score) or `null`.

**Solver** (`solveGrid`). Depth-first search from every cell in index order, neighbours in the fixed order,
visited cells in a bitmask, pruning with the dictionary's prefix descent:

```
visit(cell, range, letters, path):
  for ch of cells[cell]: range = dict.extend(range, ch); if range is empty: return
  if letters >= minLength and dict.isComplete(range) and word not yet in paths: paths.set(word, copy of path)
  for n of gridNeighbours(cell) not in visited: visit(n, range, letters + cells[n].length, path + n)
for each cell in index order: visit(cell, dict.prefix(''), cells[cell].length, [cell])
                                                // if word-kit's prefix('') is not the full range, start from
                                                // dict.prefix(cells[cell]) and skip the first extend
```

The first path found in this order is the recorded one (deterministic). Classification afterwards:
`denied` = found words with `isDenied` and 4+ letters; `all` = found words minus every denied word and its plurals and tenses
(`isDeniedForm`; they do not reject a pool);
`common` = expected found words (4.2) of 4+ letters, so the count is the same for `minLength` 3 and 4.
`paths` keeps every found word, including denied ones,
because a rude word typed by a player is still accepted (overview 3.1) and needs a highlight.

**Dice.** `GRID_DICE[4]` is the 16 tide dice in section 6.1; `GRID_DICE[5]` is those 16 plus 9 swell dice. A
roll shuffles the dice indices with the stream, then for cell `k = 0..n-1` in order takes face `below(6)` of
die `order[k]`. Two all-vowel dice guarantee at least two vowels; one "odd" die holds `j qu x z k v`, so a
pool has exactly one of those and never two awkward letters at once.

**Generator** (`generateGrid`), constants `GRID_TRIES = 200`, `GRID_FALLBACK_TRIES = 200`:

1. Open the stream. `band = opts.band ?? GRID_BANDS[size]`.
2. Candidate: a dice roll, or a planted candidate (below) when `plantLongWord` is true.
3. Letter sanity (cheap, before solving; a failure still uses up a try): vowel cells (`a e i o u`) number
   4 to 8 on 4×4 and 7 to 12 on 5×5; no cell value appears more than 3 times (4×4) or 4 times (5×5).
4. Solve. Reject if `denied` is not empty.
5. Accept when `band[0] <= common.length <= band[1]` **and** `longestCommon` has 6 or more letters. Return
   `{ gen: GEN_VERSION, size, cells, stats: { common: common.length, all: all.length } }`.
6. Otherwise remember the best denied-free candidate so far, ordered by: band distance
   `max(band[0] - count, count - band[1], 0)` ascending, then "has a 6+ common word" first, then earliest.
   After `GRID_TRIES` failures run up to `GRID_FALLBACK_TRIES` planted candidates with the same checks,
   returning the first accepted one. If none is accepted return the best remembered candidate with
   `relaxed: true`. If all 400 candidates contained a denied word, throw `ForgeError('exhausted')`.

**Planted candidate.**

1. Length `L`: on 4×4 `7 + below(2)`, on 5×5 always 8. Word = stream pick from `answerPool(dict, L)` limited
   to words in which every `q` is followed by `u`. Tokens = the word's letters with each `qu` merged.
2. Path: start cell `below(n)`; depth-first walk where the unvisited neighbours of the current cell are
   shuffled by the stream; backtrack at dead ends; give up after 2,000 nodes and draw a new start cell.
3. Write the tokens along the path. Shuffle the dice indices; the free cells in ascending index order take
   dice `order[0]`, `order[1]`, … with face `below(6)` each.

Planting therefore guarantees the 6+ letter condition. Nothing about the planted word is stored: it is just
one of the words the solver finds.

Expected cost (measured for this spec on a cloud VM against the full 3 to 8 letter list, phones are 3 to 6
times slower): one 4×4 solve 0.3 ms, one 5×5 solve 0.8 ms; dice give a mean of 139 traceable words on 4×4
(72% of rolls have 100 or more) and 319 on 5×5. With the real lists and the `familiar` tier every seed of 300
landed inside its band without the fallback (README, "Calibration").

### 4.4 Ring

A word **fits** a ring when it has 4 or more letters, uses only the seven ring letters (reuse allowed) and
contains the heart. A **full bloom** uses all seven.

**Solver** (`solveRing`): `M` = 26-bit mask of the seven letters, `c` = heart bit. Enumerate the 127
non-empty submasks with `for (sub = M; sub; sub = (sub - 1) & M)`; for each with `sub & c`, take
`dict.byMask(sub, 'all')`, keep words of 4+ letters. `required` = the expected ones (4.2);
`bonus` = the rest without denied words and their forms (`isDeniedForm`; only `isDenied` counts for gate G3);
`fullBlooms` = the words of both lists whose mask equals `M`;
`maxScore` = Σ `RING_SCORE(word, mask === M)` over `required`. All lists sorted a-z.

**Shared gates** (file `ringCore.ts`, used by the build script, `generateRing` and the pack hygiene test).
A ring `(M, heart)` qualifies when all hold:

| # | Gate | Value |
|---|------|-------|
| G1 | exactly seven distinct letters, none of them `s` | hard |
| G2 | at least one **common**, non-denied full bloom | hard |
| G3 | no denied word of 4+ letters fits the ring (any tier) | hard |
| G4 | heart is not `j`, `q`, `x` or `z` | hard |
| G5 | the longest required answer that is not a full bloom has 6+ letters | hard |
| G6 | at most 70% of required answers have exactly 4 letters | hard |
| G7 | required count inside `RING_RULES.required` | started at `[20, 45]`, shipped `[16, 45]` |
| G8 | bonus count below `RING_RULES.bonusMax` | started at `150`, shipped `220` |

**Build-time pack** (`scripts/build-rings.mjs` inside the kit folder; run with plain `node`, which on the
installed Node 22 imports `ringCore.ts` directly because that file has no imports and only erasable syntax):

1. Read `src/kits/word-kit/data/dict-core.txt`, `common-4.txt` … `common-8.txt`, `familiar.txt`, `deny.txt` from disk.
2. Candidate sets = masks of common non-denied words (7 or 8 letters) with seven distinct letters and no `s`.
3. For every set and each of its seven hearts compute required and bonus counts and apply G1 to G8.
4. Variety: keep at most 3 hearts per set (those with required count closest to 30, ties to the
   alphabetically earlier heart); no single heart letter may exceed 15% of the pack (drop the candidates
   furthest from 30 first).
5. Yield ladder. Target 1,500 rings. If fewer qualify, relax in this order and stop at the first step that
   reaches 1,500: (a) allow all seven hearts per set; (b) G7 floor 16; (c) G8 ceiling 220; (d) G7 floor 12.
   After (d) accept whatever qualifies. Write the final values into `RING_RULES` (`tuning.ts`) so runtime
   and tests use the same gates.
6. Review. Write `data/ring-review.tsv` (ring string, required count, bonus count, full blooms, five sample
   required words). The reviewer reads the distinct **full-bloom words** (a few hundred) and the samples and
   adds any ring or word that feels grim, awkward or too obscure to `data/ring-veto.txt` (one per line; a
   word vetoes every ring whose only common full bloom it is). Re-run until the veto file is stable.
7. Order and stability. First write: sort by `fnv1a(ringString)` ascending (ties a-z) so neighbours are
   unrelated. Later runs keep every existing entry at its index, replace in place any entry that now fails a
   hard gate (G1 to G6) or is vetoed with the next unused candidate, and append new candidates at the end.
8. Emit `data/ringPack.ts`: `export const RING_PACK: readonly string[] = '<strings joined by spaces>'.split(' ')`
   (about 8 bytes per ring; 1,500 rings is about 12 KB).

Yield: 1,324 rings on 389 letter sets with today's lists (step (c) limits; 1,576 on 425 before `familiar.txt` doubled). `RING_PACK_MIN = 366` (a full year
without a repeat) stays the floor. Features read `RING_PACK.length` and never assume a size.

**Ring string format.** Seven lowercase letters: heart first, then the six petals in a-z order.
`ringFromPack(i)` reads `RING_PACK[((i % n) + n) % n]`; an empty pack throws `RangeError`.

**Runtime rings** (`generateRing`, for unlimited practice so practice never spoils a future daily): candidate
sets as in step 2, sorted by mask value; up to 300 times pick a set with the stream, shuffle its seven hearts
and return the first heart passing G1 to G8 with the final `RING_RULES`; then up to 300 more with the G7
floor at 12 and no G8; then the candidate with required count closest to 30 among those passing G1 to G4,
with `relaxed: true`; `ForgeError('exhausted')` only if no set exists at all.

**Partner-chosen rings** (`ringFromWord`):

1. The word must contain exactly seven distinct letters (any length of 7 or more, repeats allowed, `s`
   allowed, need not be in the dictionary: a name is a lovely seed). Otherwise `need-seven-distinct`.
2. For each of the seven possible hearts compute the required count `R` (expected words that fit).
3. Eligible hearts have `R` inside `RING_RULES.customRequired` (`[12, 140]`: a long ring is kinder than refusing a word that matters to them). Choose the one minimising
   `|R - 30|`; ties go to the larger `R`, then to the alphabetically earlier heart.
4. If no heart is eligible: `too-few-answers` when the largest `R` is below 12, otherwise `too-many-answers`.
5. Report `requiredCount`, `bonusCount`, `fullBloomCount` (non-denied dictionary words using all seven
   letters) and `seedIsWord` (`dict.inBase(word)`). When `seedIsWord` is false the feature should accept the
   seed word itself as an honorary full bloom; that rule belongs to Anemone.

Rank tiers are percentages of `maxScore` and belong to Anemone.

### 4.5 Rack

A rack is the letters of one common word in a display order that spells nothing.

`generateRack`, constant `RACK_TRIES = 300`:

1. Word = stream pick from `answerPool(dict, length)`.
2. Reject unless: 2 to `length - 2` of its letters are vowels (`a e i o u`); no letter appears 3+ times.
3. `subs = dict.subWords(word, { min: 3, tier: 'all' })`. Reject if any sub-word of 4+ letters is denied.
4. `count` = expected sub-words (4.2) of 4+ letters (the full-length word included). Accept when
   `count` is inside `opts.band ?? RACK_BANDS[length]`.
5. Display order: the tangle rules of 4.6 applied to the word, with the extra hard rule that the result is
   not any base word.
6. After `RACK_TRIES` failures return the candidate that passed steps 2 and 3 with `count` closest to the
   band, `relaxed: true`. `ForgeError('exhausted')` only if no candidate ever passed steps 2 and 3.

`solveRack(dict, rack, minLength)`: `all` = `subWords` of `minLength`+ minus denied words and their forms (`isDeniedForm`), sorted by length
descending then a-z; `common` = expected ones (4.2) of 4+; `fullLength` = members of `all` using every letter;
scores use `TRACE_SCORE`. Eight-letter racks are a "later" item (type widens to `6 | 7 | 8`, band `[20, 60]`).

### 4.6 Tangle (`scramble`)

Input: any lowercase word of 3+ letters. Output: the same letters in another order.

Hard rules (never relaxed): the result differs from the word; `dict.inBase(result)` is false (so it is not
the word, not an anagram that is itself a word); no contiguous substring of 4+ letters is denied.
Quality rules: at least `ceil(n / 2)` positions hold a different letter than in the word, and the first
letter differs.

Procedure: open the stream; up to 60 Fisher-Yates shuffles accepting the first that meets hard and quality
rules; up to 60 more accepting hard rules only; then the deterministic candidates rotation by 1, 2, …,
`n - 1`, then the reversed word, accepting the first that meets the hard rules; finally rotation by 1
regardless (unreachable for pool words; documented so the function is total).

Consumer rule: several words can share a tangle (`least`, `slate`, `stale`, `steal`, `tales`). A feature must
accept **any** `dict.anagrams(tangle)` word of full length as correct, and show the app's own answer only as
"ours was…".

### 4.7 Ladder

**Graphs.** For a word length `L`, buckets map each pattern (the word with `_` at position `i`) to its
words; the neighbours of a word are the union of its `L` buckets minus itself, sorted a-z. Two graphs per
length, built lazily and cached: the **common graph** (nodes = the expected words, `dict.familiar(L)`) and the **full graph**
(nodes = `dict.words(L)` minus denied words). Any string of the right length can ask for its neighbours, so
endpoints need not be nodes.

**Generator** (`generateLadder`), constants `LADDER_STARTS = 60`, minimum common degree 3 for length 4 and 2
for length 5:

1. `d = opts.distance` (2 to 8, else `RangeError`).
2. Start = stream pick from `answerPool(dict, L)`, among words whose common-graph degree meets the minimum.
3. Breadth-first search over the common graph from the start. Candidates = answer-pool words at common distance exactly
   `d` that meet the minimum degree, differ from the start in at least 2 positions (at least 3 when
   `d >= 4`), and for which `sharesStem(start, candidate)` is false.
4. For candidates in stream-shuffled order compute `par` = full-graph distance (one full-graph search from
   the start, reused). Take the first with `par >= max(2, d - 1)`: a ladder whose obscure-word shortcut is
   two or more steps shorter than the shown path would make par feel unfair, so it is skipped.
   (Example of a skipped pair: `boat → bolt → bold → cold → cord → core → cove` is six common steps, but four
   steps exist through other words.)
5. `commonPath` = the start-to-target path through the search parents, where each word's parent is the
   alphabetically first neighbour one step nearer the start. Return
   `{ gen, start, target, par, commonPath }`.
6. No target: draw a new start. After every 20 failed starts lower `d` by one (not below 2) and mark the
   result `relaxed`. After `LADDER_STARTS` failures scan the eligible starts in shuffled order for any
   distance-2 pair and return it relaxed; `ForgeError('exhausted')` if the common graph has none.

**Play rules the kit supports.** A step is legal when `isLadderStep(prev, next)` and the feature's
`dict.has(next)`. `par` is the app's best through non-denied base words; a player who steps through a
vouched or rude word can finish under par, which features celebrate rather than correct.

**`checkLadder(dict, start, target)`** for authored ladders: `length-mismatch`, `same-word`, else a
full-graph search from `start` (endpoints may be any a-z strings, including vouched words; interior rungs are
non-denied base words); `not-connected` when the target is never reached; otherwise `par` and one shortest
`path` (alphabetically first parents). Works for any length the dictionary holds.

**`ladderDistances(dict, target)`**: full-graph search from the target; a map from every reachable word to
its distance (`target → 0`). `ladderHint` returns the neighbour of `current` whose distance is one less,
preferring a common word, then a-z; when `current` is not in the map (a vouched or denied rung) its distance
is `1 + min` over its neighbours; `null` when nothing is reachable or `current` is the target.
`ladderWarmth` compares those two distances: smaller is `warmer`, larger `colder`, equal `same`, and `lost`
when either is unreachable.

### 4.8 Cipher

- **Key** (`makeCipherKey`): letters `a..z` in an array; for `i` from 25 down to 1 swap entry `i` with entry
  `below(i)` (strictly lower index). This is the single-cycle shuffle, so no letter enciphers to itself.
  `key[i]` is the cipher letter for plain letter `'a' + i`. `invertKey` returns the decoding string.
- **Encipher**: first fold the text with Unicode NFD and remove combining marks (U+0300 to U+036F); then map
  `a-z` through the key and `A-Z` through the key in upper case; every other character passes through.
- **Gate** (`cipherGate`), on the folded text: `letters` = count of a-z letters; `distinct` = distinct
  letters; `shortWords` = words of 1 to 3 letters, where words are maximal runs of letters and apostrophes
  with the apostrophes removed. `ok = letters >= 60 && distinct >= 12 && shortWords >= 2`.
  `starters = ok ? 0 : clamp(ceil((80 - letters) / 15), 1, min(5, distinct - 4))` (never below 0).
  `sendable = letters >= 12 && distinct >= 6`; below that a cipher is a guessing game, and Squid Ink should
  offer its letter-guessing seal instead.
- **Starters** (`pickStarters(text, key, count)`): the `count` most frequent plain letters of the text (ties
  a-z), returned as cipher letter → plain letter.
- **Digest**: 32-bit FNV-1a (offset `0x811C9DC5`, prime `0x01000193`, `Math.imul`, result `>>> 0`) over the
  folded text reduced to lowercase a-z letters only.
- **`makeCipherPuzzle(text, rng)`**: key from the stream; `gate = cipherGate(text)`;
  `puzzle = { gen, cipherText: encipher(text, key), digest: cipherDigest(text),
  starters: pickStarters(text, key, gate.starters) }`. It returns a puzzle even when `sendable` is false; the
  caller decides.
- **Solving without the plaintext.** `applyCipherGuess` replaces each cipher letter by the guessed plain
  letter (case kept) and unmapped letters by `_`. `isCipherSolved` is true when every cipher letter that
  occurs is mapped, `cipherConflicts(guess)` is empty and the digest of the applied text equals
  `puzzle.digest`. The solver's phone therefore confirms a solve while the plaintext and key stay in the
  author's private document. This is casual secrecy (overview 3.4), not cryptography.

Worked examples (letters / distinct / short words → result): "Meet me by the tide pools at seven." 27 / 15 / 4
→ not ok, 4 starters (`e t m o`, sent as `{ t: 'e', c: 't', j: 'm', k: 'o' }` under the golden key) ·
"The kettle is on and the good blanket is warm. Come home whenever you like." 59 / 20 / 7 → not ok, 2
starters · "Our raft, our rules: whoever finds the last sock does not have to fold the laundry this week."
73 / 18 / 6 → ok, 0 starters · "I love you." 8 / 7 / 2 → not sendable.

### 4.9 Word-search fill

**Input.** Each word is normalised with `normalizeSearchWord` (NFD fold, lowercase, keep a-z only: "Ice
cream!" → `icecream`). Words are content, never dictionary-checked. Duplicates after normalising are dropped
(first occurrence wins). Failures, checked in this order, each listing the offending words:

| Reason | Rule |
|--------|------|
| `too-short` | no words at all, or a word under 3 letters |
| `too-long` | a word longer than `size` |
| `too-many` | more than 12 words, or total letters above `floor(size * size * 0.6)` (38 / 48 / 60) |
| `nested` | a word contains another word, or another word reversed (`sun` in `sunset`, `live` and `evil`): it could never occur "exactly once" |
| `message-does-not-fit` | the message has more letters than `size * size - longestWord`, or no layout leaves enough free cells |
| `no-fit` | 20 layout attempts failed |

**Directions.** `SEARCH_DIRS` index: 0 E `[0, 1]`, 1 S `[1, 0]`, 2 SE `[1, 1]`, 3 NE `[-1, 1]`, 4 W `[0, -1]`,
5 N `[-1, 0]`, 6 NW `[-1, -1]`, 7 SW `[1, -1]`. Levels: `easy` = {0, 1}; `medium` = {0, 1, 2, 3};
`hard` = all eight.

**Layout attempt** (up to 20, all from one stream):

1. Order words longest first, ties a-z.
2. For each word list every legal `(start, dir)`: all cells in bounds and each cell empty or already holding
   the same letter. Weight = `1 + 3 * overlappedCells`. Choose with the stream's weighted pick. No legal
   placement: the attempt fails.
3. Free cells `F` in reading order, `K = F.length`. With a hidden message of `m` letters (normalised like a
   word; empty means none): if `K < m` the attempt fails; else `messageCells[j] = F[floor(j * K / m)]` and
   those cells receive the message letters in order.
4. Filler for the remaining free cells: `easy` and `medium` draw from `LETTER_WEIGHTS`; `hard` draws
   uniformly from the multiset of letters of the placed words (near-misses).
5. Post-scan, always in all eight directions regardless of level: (a) each word must occur exactly once,
   counting occurrences as distinct line segments so a palindrome is not counted twice; (b) no substring of 4
   to 8 letters on any line in any direction satisfies `opts.isDenied`, except one lying wholly inside a word or the
   message the author chose (`skillet` holds `kill`; no filler could cure that). For each violation re-roll the filler
   cells it touches and scan again, up to 30 passes; a violation touching no filler cell fails the attempt.

Result: `placements` in the caller's (normalised, de-duplicated) word order. `placementCells(grid, i)` lists a
word's cells from its start; `findPlacement(grid, path)` returns the placement whose cells equal the path or
its reverse, else -1.

### 4.10 Validators

Each `parse*` returns the value typed, or `null` when it is not a well-formed payload: correct array
lengths, every letter matching `/^[a-z]$/` (or `qu` for grid cells), sizes in range, indices in range,
`gen` a positive integer, ladder words of equal length. Validators never throw and never consult the
dictionary. Features treat `null` as "this puzzle came from a newer build; update to play" and offer
practice instead.

---

## 5. Data model

The kit owns **no collections**, writes nothing, and sends no channel traffic. It defines payload shapes that
features store through `word-duo-kit`.

### 5.1 Payloads (all small JSON, safe in shared synced documents)

| Payload | Example | Size | Stored where (by the feature) |
|---------|---------|------|-------------------------------|
| `LetterGrid` | `{ gen: 1, size: 4, cells: ['p','t','n','o', …], stats: { common: 48, all: 131 } }` | < 300 B | `<module>.daily/<key>`, create-if-absent; or Live kit state |
| `RingPuzzle` | `{ gen: 1, heart: 'e', petals: ['a','i','n','p','r','t'] }` | < 100 B | `<module>.daily/<key>` or mail `pub` |
| `RackPuzzle` | `{ gen: 1, letters: ['t','r','p','e','i','a','n'], stats: { common: 31, all: 112 } }` | < 150 B | `<module>.daily/<key>` or Live kit state |
| `LadderPuzzle` | `{ gen: 1, start: 'kelp', target: 'gold', par: 4, commonPath: ['kelp','help','held','hold','gold'] }` | < 200 B | `<module>.daily/<key>` or mail `pub` |
| `CipherPuzzle` | `{ gen: 1, cipherText: 'Jttc jt …', digest: 2893741034, starters: { t: 'e' } }` | text length + 60 B | mail `pub` |
| `SearchGrid` | `{ gen: 1, size: 9, cells: [...81], placements: [...], messageCells: [...] }` | < 1.2 KB | mail `pub` |

(Example numbers are illustrative, not golden values.)

### 5.2 Secrecy guidance for consumers

- **Never stored:** solution lists, word paths, the planted word, ring answers, distance maps. Each phone
  recomputes them.
- **Casually sealed by the feature:** a daily answer word, `LadderPuzzle.commonPath` (store it obfuscated or
  recompute it with `checkLadder` when the player gives up).
- **Strict private documents (the author's):** cipher plaintext and key; the seed word of a custom ring until
  the ring is finished; optionally `SearchGrid.messageCells` (the letters are in the grid either way; only
  *which* cells carry the message is secret).
- **Compare-and-set:** only the create-if-absent write of a generated payload, performed by `usePuzzle`. The
  kit itself never writes.
- **Ephemeral channel traffic:** none from the kit. Live features send found words and scores themselves.

### 5.3 Rule for features that store progress

Progress documents (found words, guesses) must reference the payload they were played on (the stored
puzzle's key plus its `createdAt`). `usePuzzle` never shows a payload before the server has accepted it, so a
shared puzzle cannot be swapped under a player; the reference protects against a replayed or re-created document.
Practice progress (`scope: 'local'`) stays on the phone and never counts toward a shared puzzle.

---

## 6. Content needed

### 6.1 Letter dice (complete; ship exactly this)

Original design for this app: built from our dictionary's letter frequencies (37 vowel faces of 96), with two
all-vowel dice and one odd-letter die. Do not substitute any published dice set.

Tide dice (16, used by 4×4 and 5×5):

```
 1  a e i o u e      5  e o t r l d      9  e o t d b f     13  a u n l p g
 2  a a e e i o      6  e i t n s c     10  e i r n y w     14  o i t n s d
 3  j qu x z k v     7  e a r l m p     11  a o t s l c     15  o i r l c h
 4  e a t r n s      8  e u n s h g     12  a i r d m h     16  u m p b f y
```

Swell dice (9 more, 5×5 only):

```
17  e a t r s l     20  e a r s p w     23  a o t c h g
18  e i n d c g     21  e u t l d y     24  a i n l m p
19  e o t n m h     22  e i r n s b     25  i o u r s d
```

### 6.2 Ring pack

Structure: 7-character strings, heart first, petals a-z. Quantity: target 1,500, floor 366 (4.4). Tone: every
ring has a full bloom most adults know at a glance; no grim, medical or crude seed words.
Format examples (illustrative seeds; the script decides which hearts actually pass the gates):

| Seed full bloom | Ring string | Heart |
|-----------------|-------------|-------|
| painter | `eainprt` | e |
| blanket | `abeklnt` | a |
| thunder | `ndehrtu` | n |
| holiday | `ladhioy` | l |
| picture | `tceipru` | t |
| country | `ocnrtuy` | o |
| kitchen | `icehknt` | i |
| umbrella | `rabelmu` | r |
| dolphin | `odhilnp` | o |

`data/ring-veto.txt` starts empty and is filled during review. Typical veto reasons: the only full bloom is a
word like `warfare` or `funeral`; the required list leans on one prefix; the ring reads as crude.

### 6.3 Test fixture dictionary (`testing/fixtureWords.ts`, authored by the builder)

Purpose: golden and invariant tests must not change when `word-kit` edits its lists. Structure: about 1,200
everyday base words of 3 to 8 letters; about 500 of the 4+ letter ones flagged common; six harmless stand-ins
flagged denied so no real slur appears in a test file. It must contain:

- at least 40 common 7 and 8 letter words with seven distinct letters and no `s`, including `painter`,
  `blanket`, `thunder`, `holiday`, `picture`, `country`, `kitchen`, `umbrella`;
- rich four-letter neighbourhoods for ladders, including these verified chains (shortest in the full list):
  `sand → band → bend → bead → beam` (4) · `tide → ride → rode → rope` (3) · `kelp → help → held → hold →
  gold` (4) · `wave → cave → cove → code` (3) · `moon → moan → loan → lean → leaf` (4) ·
  `shore → share → shale → whale` (3);
- an anagram family (`least slate stale steal tales`) and two words with few distinct arrangements (`mama`,
  `noon`) to exercise the tangle fallbacks;
- denied stand-ins: `yuck`, `blah`, `nope`, `drat`, `phooey`, `argh` (flagged denied **in the fixture only**).

### 6.4 Sample texts and word lists for tests (freshly written; extend to about 10 of each)

Cipher gate sentences: the four in 4.8, plus "You left your scarf on the ferry again, so I am keeping it as a
ransom until you bring me a cinnamon bun." (81 / 19 / 13 → ok) and "Zzz." (3 / 1 / 1 → not sendable).

Word-search lists (theme: words; hidden message):

1. Beach day: `kayak, lantern, picnic, thermos, blanket, sunrise, pebble` · "same time next year"
2. Sunday: `pancake, crossword, slippers, coffee, laundry, bath` · "five more minutes"
3. Road trip: `playlist, snacks, detour, postcard, tunnel, map` · "you pick the next turn"
4. Garden: `tomato, basil, trowel, compost, ladybird, hose` · no message
5. Rejection cases: `sun, sunset` (nested) · `live, evil` (nested by reversal) · `ok, kayak` (too short) ·
   thirteen words (too many) · an eleven-letter word on a 10 grid (too long)

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

The kit grants nothing, notifies nobody, posts nothing and records no stats. It supplies the facts features
need to do those things through `wordMoment`:

| Fact from the kit | Used by features for |
|-------------------|----------------------|
| `GridSolution.maxCommonScore`, `common.length` | "pool cleared" co-op condition; percent-found stat |
| `RingSolution.maxScore`, `fullBlooms` | rank thresholds; "first full bloom of the day" feed moment |
| `LadderPuzzle.par` | "under par" and "at par" results; personal bests |
| `RackSolution.fullLength` | "found the long one" flourish and stat |
| `relaxed` on a payload | nothing user-facing; logged in dev builds only |
| `ringFromWord(...).requiredCount` | the author's preview line ("Robin will have 27 words to find") |

No Shells or Pearls are ever tied to generator output directly; hints computed from kit data (`ladderHint`,
first letters from solution lists) are free, per overview 3.7.

## 8. Juice and delight

No rendering, sound or haptics live here. The kit makes delight possible:

- `GridSolution.paths` lets a feature replay any word as a traced path at round end ("the long one was
  hiding here"), and lets hints pulse a first cell.
- Planting gives a pool a showpiece word; the odd die gives every pool one letter with character.
- `RingSolution.fullBlooms` drives the bloom animation; `ladderWarmth` drives warmer and colder water tint.
- `SearchGrid.messageCells` lets Sea Glass light the hidden message one cell at a time, in reading order.
- `applyCipherGuess` gives Squid Ink the half-developed note to show as ink appearing.
- Otter cameos belong to the features; nothing here blocks them.

## 9. Accessibility and settings

The kit has no settings and stores no preferences. It supports the domain's accessibility rules by design:

- `wordFromPath` validates tap-by-tap traces exactly like swipes, so every gesture has a tap alternative.
- Word search `easy` uses only left-to-right and top-to-bottom words, the natural reading directions.
- Nothing depends on time, so calm mode (no clock) needs no special puzzles.
- Payloads are plain letters; features build screen-reader labels from them ("row 2, column 3, Q U").
  A `'qu'` cell must be announced as "Q U" and drawn as "Qu".
- The strict generation rules (common answers, deny scan) are themselves an inclusion feature: nobody is
  handed a slur or a grim word by the app.
- Hints are computed from solver output and never cost anything, so a player who needs more help is never
  charged for it.

---

## 10. Acceptance checklist

Fixture tests pass explicit bands sized for the small fixture dictionary (grid `band: [6, 60]`, rack
`band: [3, 30]`); tests in `real.test.ts` use the shipped constants and the real `word-kit` lists.

1. `node scripts/check.mjs word-puzzle-kit` is clean: no type errors in the kit's files, all unit tests pass.
2. The kit folder contains no `Math.random`, `Date`, `performance`, `Intl`, `localeCompare` or comparator-less
   `.sort()` (a source-scanning unit test enforces this), and imports nothing from `@/core/*` at runtime.
3. Every dictionary-free golden value in 4.1 holds exactly.
4. Each generator (`pickAnswer`, `generateGrid` for 4×4 and 5×5, `generateRing`, `generateRack`, `scramble`,
   `generateLadder`, `makeCipherKey`, `fillWordSearch`) has a golden-seed test against the fixture
   dictionary, and `GOLDEN_FOR_GEN === GEN_VERSION`.
5. Each generator draws exactly one value from the caller's `rng` (asserted with a counting rng).
6. `seededIndex`: for `n` in {1, 2, 3, 7, 366} and three seeds, every cycle is a permutation, and for
   `n >= 3` the last index of a cycle never equals the first of the next.
7. Grids: over 300 seeds, every accepted (non-relaxed) grid has an expected-word count inside the band, a 6+ letter
   expected word and no denied word of 4+ letters; `wordFromPath(grid, path) === word` for every entry of
   `paths`; illegal traces (repeat, jump, out of range, empty) return `null`; a `'qu'` cell counts as two letters.
8. Rings (real lists): for every pack entry, `solveRing` meets gates G1 to G8 with the shipped `RING_RULES`;
   `RING_PACK.length >= RING_PACK_MIN`; no duplicates; `ringFromWord` returns the documented heart and
   reasons on fixture cases (including a seed that is not a dictionary word).
9. Racks: letters are a permutation of a common word, the display order is not a base word, the common
   sub-word count is inside the band for non-relaxed results, and no denied sub-word of 4+ letters exists.
10. Tangles: over the whole fixture answer pool, the result is a permutation, differs from the word, is not a
    base word and contains no denied substring.
11. Ladders: `par` equals an independent brute-force breadth-first distance on the fixture; `commonPath` is
    made of single-letter steps between expected words, and both ends are in the answer pool; the six chains in 6.3 report the listed pars;
    `ladderHint` always moves one step closer; `checkLadder` returns each failure reason on a fixture case.
12. Cipher: 1,000 seeds give keys that are permutations with no fixed point; `encipher` then decoding with
    `invertKey` restores the folded text; the gate table in 4.8 and 6.4 holds; `isCipherSolved` is true for
    the correct mapping, false with one letter missing or two swapped.
13. Word search: over 200 seeds per level, each word occurs exactly once in an eight-direction scan, no
    denied stand-in appears, `messageCells` spell the normalised message in increasing order, and every
    failure reason in 4.9 is produced by its fixture case.
14. Every `parse*` accepts every payload its generator produces and rejects a table of malformed values
    without throwing.
15. Calibration with the real `word-kit` lists (11.4): fallback and relaxed rates are inside their limits,
    and the measured rates plus the final band and ring constants are written in the kit `README.md`.
16. Budget guard: `generateGrid` never solves more than 400 candidates; a 5×5 generation on the dev machine
    averages under 40 ms over 100 seeds (logged, with a generous 400 ms assertion so the test cannot flake).
17. **Two-phone scenario (unit level).** Two separately constructed dictionary objects ("phone A" and
    "phone B") and the same seed give deep-equal payloads from every generator; payloads round-trip through
    `JSON.parse(JSON.stringify(...))` and `parse*`; phone B solving phone A's stored grid, ring and rack gets
    identical solution lists; a payload stamped `gen: GEN_VERSION + 1` still parses and plays.
18. **Two-phone scenario (in the app, verified with the first consumer that lands, for example Tidepool's
    `e2e.play.mjs`).** Partner A opens today's pool first and sees letters; partner B opens it afterwards and
    sees the identical letters in the identical order; both phones show the same "of N" total; B, switched
    offline after loading, can still trace and validate words; a word found on A appears on B through the
    feature's own sync. The kit owner checks the screenshots show matching grids.
19. The kit `README.md` documents every export with an example, lists the measured calibration numbers,
    deviations from this spec and the "later" list.

---

## 11. Build notes

### 11.1 Size and file breakdown

L: about 1,900 lines of source plus about 900 lines of tests.

```
src/kits/word-puzzle-kit/
  index.ts                 public exports only
  version.ts               GEN_VERSION, ForgeError
  tuning.ts                GRID_BANDS, RACK_BANDS, RING_RULES, RING_PACK_MIN, try counts
  stream.ts                mulberry32, forgeRng, openStream, mix, fnv1a
  answers.ts               answerPool, pickAnswer, seededIndex, pickAnswerAt
  dice.ts                  GRID_DICE, rollDice
  grid.ts                  gridNeighbours, wordFromPath, solveGrid, generateGrid, planting
  ringCore.ts              NO imports, erasable syntax only: masks, submask enumeration, gates
  ring.ts                  solveRing, ringFromPack, ringFromWord, generateRing, fitsRing
  rack.ts                  generateRack, solveRack
  scramble.ts              scramble and the shared tangle rules
  ladderGraph.ts           buckets, neighbours, breadth-first search with parents
  ladder.ts                generateLadder, checkLadder, ladderDistances, ladderHint, ladderWarmth
  cipher.ts                key, encipher, gate, starters, digest, puzzle, guess helpers
  wordSearch.ts            normalise, pre-checks, layout, filler, post-scan, helpers
  parse.ts                 parse* validators
  data/ringPack.ts         generated, committed
  data/ring-veto.txt       review output, committed
  scripts/build-rings.mjs  build-time pack writer (plain node)
  testing/fixtureWords.ts      the fixture lists of 6.3
  *.test.ts, golden.test.ts, real.test.ts, README.md
```

Test dictionaries come from `word-kit`'s sanctioned test entry: `makeTestDictionary({ words, common, familiar, deny })`
for the fixture and `loadTestDictionary()` for `real.test.ts`, both from `@/kits/word-kit/testing`. The kit has no
dictionary of its own.

### 11.2 Pure-logic units that need unit tests

Everything is pure logic. Test files mirror the source files; the checklist in section 10 is the test plan.
Two extra tests worth their cost: a source scan for the banned APIs of 4.1, and a counting-rng test proving
the one-draw rule.

### 11.3 Build order (so priority-1 features are never blocked)

1. `stream`, `answers`, `scramble` (Tide Table and Kelp Code can start).
2. `grid` with dice (Tidepool).
3. `ringCore`, `ring` solver and `ringFromWord` (Anemone can build against `generateRing` meanwhile).
4. `rack`, then `ladder` (Tide Table's third puzzle, Flotsam, Stepping Stones).
5. `cipher`, `wordSearch`, `parse` (same module, needed by priority 2 and 3 features).
6. Once `word-kit`'s common and deny lists exist: run `build-rings.mjs`, review, commit the pack, then run the
   calibration in `real.test.ts` and record the numbers. If the lists have not landed, build 1 to 5, re-check
   as `docs/PLATFORM.md` rule 10 describes, and report the pack and calibration as unverified.

### 11.4 Calibration rules (decisions the builder makes from measurements, not guesses)

All measured in `real.test.ts` over 300 seeds with the real lists, then asserted with the final constants.

| Generator | Measure | Limit | If over the limit |
|-----------|---------|-------|-------------------|
| Grid 4×4 and 5×5 | share of seeds that reach the planted fallback | under 5% | lower the band floor by 5 (4×4, not below 20) or 10 (5×5, not below 50) and re-measure; never change the ceiling |
| Grid | share of results marked `relaxed` | under 1% | as above |
| Rack 6 and 7 | share marked `relaxed` | under 2% | lower the band floor by 2 (not below 8 and 10) |
| Ladder length 4, distances 3 to 6 | share marked `relaxed` | under 10% | none; record it |
| Ladder length 5, distances 3 and 4 | share marked `relaxed` | under 25% | none; record it and note it for Stepping Stones |
| Ring pack | pack size after the yield ladder | at least 366 | lower `RING_PACK_MIN` to the real size, document, request more common 7 and 8 letter words |

Calibrate before recording the golden values. After first ship, changing any of these constants requires a
`GEN_VERSION` bump.

### 11.5 Risks

- **Ring pack yield.** Settled: 1,576 rings (4.4). Anemone must still read `RING_PACK.length`.
- **Grid bands.** Settled by counting `familiar` words. With `common` alone most 5×5 pools missed their band, so do
  not go back to `isCommon` without new bands and a `GEN_VERSION` bump.
- **Sparse five-letter common graph (medium).** With about a quarter of four-letter words common the
  four-letter graph is well connected; the five-letter common graph may be thin, so long five-letter ladders
  will often relax to shorter ones. Bridged ladders (below) are the fix if Stepping Stones needs them.
- **Dictionary API assumptions.** This spec assumes `prefix`, `extend`, `isComplete`, `byMask`, `subWords`,
  `words` and `common` cover the base lists only and return sorted, lowercase data. Check against
  `word-kit`'s spec and README before coding; adapt inside the kit, never by changing a signature here.
- **Game kit rng shape.** `docs/PLATFORM.md` shows `rng(seed).next()`; the `Rng` union accepts that object
  and a bare function, and the kit's own stream makes results independent of the Game kit's algorithm.
- **Worst-case generation time** on a slow phone is about a second for a 5×5 that needs the fallback.
  Features must generate behind a loading state (which `usePuzzle` already has), never during render.
- **Review workload.** Reviewing the pack means reading a few hundred full-bloom words and samples; budget
  twenty minutes.

### 11.6 v1 versus later

**v1, must-have for priority-1 features:** answers (`answerPool`, `pickAnswer`, `seededIndex`,
`pickAnswerAt`), grid (dice, solver, generator with planting and fallback), ring (solver, gates, pack and
script, `ringFromWord`, `generateRing`), rack, tangle, ladder (generate, check, distances, hint, warmth),
validators for those payloads, fixture dictionary, golden tests.

**v1, same module, needed by later features:** cipher (all of 3.7), word-search fill (all of 3.8), their
validators and tests.

**Later:**

- Hill-climb polish for grids (change one cell, keep it when the common count moves toward the band).
- Add-or-remove-a-letter ladder steps (buckets keyed by deletion) and anagram steps.
- Bridged ladders: allow one non-common interior rung when the common graph is too sparse (search over
  `(word, bridgesUsed)` states).
- Eight-letter racks (`length: 8`, band `[20, 60]`).
- A weighted-bag letter mode and a 6×6 pool.
- Keyword ciphers and number or glyph ciphers.
- Word-search themes that bias filler toward decoy fragments of the hidden words.
- Moving generation to a Web Worker if real-phone profiling shows a visible hitch.

## Changes

Corrections after review; the kit's code already follows them.

- Everything a player is *expected* to find is counted on tier `familiar` through the exported `isExpected`; only what
  the app *chooses* is tier `common` (3.3 to 3.6, 4.2 to 4.7, checklist). Field names are unchanged.
- The `usePuzzle` example passes the required `opts` and a legal id (`.` instead of `:`).
- A shared puzzle needs the server for its first opening; there is no optimistic daily that can be replaced (2.1, 5.3).
- Shipped ring limits and pack size (4.4). Test dictionaries come from `@/kits/word-kit/testing` (11.1).
- The "Sunday" word list no longer breaks the `nested` rule (`nap` is `pan` backwards).
