# Puzzle Forge (`word-puzzle-kit`)

Makes and solves every letter pool, ring, rack, tangle, ladder, cipher and word search on the Word Shore. Pure
functions: no UI, no storage, no platform calls. Spec: `docs/specs/word/word-puzzle-kit.md`.

```ts
import { generateGrid, solveGrid, wordFromPath } from '@/kits/word-puzzle-kit';
```

## The contract in four lines

1. **Generate once, store, share.** The first phone generates and stores the payload; the other one reads it. Never
   generate the same shared puzzle on both phones.
2. **Store letters, never solutions.** Each phone solves the payload with its own dictionary. Payloads are small JSON.
3. **Read stored payloads through `parse*`.** `null` means "made by a newer build": offer practice instead.
4. **Same seed and same dictionary, same puzzle.** Every generator draws exactly one number from your `rng`, so give
   each puzzle its own fork and unrelated draws never shift each other.

`Rng` is `(() => number) | { next(): number }`: pass the Game kit's `rng(seed)` as it is.

Two word lists are at work, both from `word-kit`:

| | Tier | Used for |
| --- | --- | --- |
| **Chosen by the app** | `common`, never denied | answers, rack words, planted words, ring full blooms, both ends of a ladder |
| **Expected of a player** | `familiar` (common plus plain speech), never denied | every `common` and `required` list, "of N" totals, bands, the rungs of `commonPath` |

To count a found word toward an "of N", ask **`isExpected(dict, word)`** or look it up in the solution list.
`dict.isCommon(word)` is the narrower list and would undercount. Brands and put-downs (`google`, `moron`) are on neither: word-kit
keeps them on `quiet.txt`, so typing one is a bonus and nobody has to.

## API

### Answers

```ts
answerPool(dict, length): readonly Word[]                                  // 4 to 8 letters
pickAnswer(dict, rng, { length, avoid? }): Word
seededIndex(listLength, cycleSeed, position): number                       // no repeats within a cycle
pickAnswerAt(dict, { length, cycleSeed, position }): Word
isExpected(dict, word): boolean
```

```ts
const word = pickAnswer(dict, r.fork('code'), { length: 5, avoid: new Set(recentAnswers) });
const today = pickAnswerAt(dict, { length: 6, cycleSeed: hashSeed('my-game', space.id), position: dayNumber });
```

When a list changes length its permutation changes too, so an earlier item can come round again. If that matters,
pass recent answers to `pickAnswer` through `avoid`. With the `'five'` dictionary only `length: 5` works; everything
else in this kit needs `'core'`.

### Letter pool

```ts
generateGrid(dict, rng, { size: 4 | 5, minLength: 3 | 4, band?, plantLongWord? }): LetterGrid
solveGrid(dict, grid, minLength): GridSolution   // paths, all, common, maxScore, maxCommonScore, longestCommon, denied
wordFromPath(grid, path): string | null          // null = illegal trace
gridNeighbours(size, cell): readonly number[]    // N, NE, E, SE, S, SW, W, NW
parseGrid(value): LetterGrid | null
GRID_BANDS, GRID_DICE
```

```ts
// usePuzzle and useRaftDay (day) come from word-duo-kit, rng from @/core/gamekit, checkWord from word-kit
const { puzzle } = usePuzzle<LetterGrid>('word-tidepool', `pool.${day.dayKey}`,
  (seed) => generateGrid(dict!, rng(seed), { size: 4, minLength: 3 }),
  { genVersion: GEN_VERSION, dictVersion: dict?.version ?? '', enabled: dict !== null && day.ready });
const solution = useMemo(() => dict && puzzle && solveGrid(dict, puzzle.payload, 3), [dict, puzzle]);
const word = wordFromPath(puzzle.payload, path);
if (word) submit(checkWord(dict, word, { minLength: 3, seen }));
```

- A `'qu'` cell is one cell and two letters. Draw it "Qu", announce it "Q U".
- `paths` holds one path per word and also the rude words a player might still type; the lists leave those out, with their
  plurals and tenses (`dict.isDeniedForm`). So do `solveRing`, `solveRack` and the counts beside a puzzle: you may show any of
  their words. The generators reject a puzzle for `dict.isDenied` alone, so a seed keeps making the same one.
- Generate behind a loading state, never during render: an unlucky 5×5 can take about a second on a slow phone, and the
  first pool also builds an index (see "First use").

### Ring

```ts
ringFromPack(index): RingPuzzle                  // reviewed rings; any integer, wraps
ringIndexAt(cycleSeed, position): number         // which pack ring a day gets
generateRing(dict, rng): RingPuzzle              // endless practice
ringFromWord(dict, word): RingFromWord           // "make a ring from OUR word"
solveRing(dict, puzzle): RingSolution            // required, bonus, fullBlooms, maxScore
fitsRing(puzzle, word): boolean
parseRing(value): RingPuzzle | null
RING_PACK, RING_PACK_MIN, RING_RULES
```

```ts
const ring = ringFromPack(ringIndexAt(cycleSeed, dayNumber));       // the daily ring
const made = ringFromWord(dict, 'holiday');
if (made.ok) preview(`${made.requiredCount} words hide in this ring`);
else if (made.reason === 'need-seven-distinct') say('Pick a word with exactly seven different letters.');
```

**Pick daily rings with `ringIndexAt`, not with `seededIndex(RING_PACK.length, …)`.** Rings that share their seven letters
share their full bloom, and the pack has up to seven hearts per letter set. `ringIndexAt` visits every letter set before
any returns, always in the same order, so the same letters are 389 days apart from any starting day. A set that returns
has another heart when the pack holds one (96 sets have a single ring, which then comes back itself).

`ringFromWord` takes names and private words too. When `seedIsWord` is false, accept the seed word yourself as an
honorary full bloom. Read `RING_PACK.length`; never assume a size.

### Rack and tangle

```ts
generateRack(dict, rng, { length: 6 | 7, band? }): RackPuzzle
solveRack(dict, rack, minLength): RackSolution   // all, common, fullLength, maxScore, maxCommonScore
scramble(dict, word, rng): string                // never a word, never hides a rude one
parseRack(value): RackPuzzle | null
RACK_BANDS
```

```ts
const rack = generateRack(dict, r.fork('rack'), { length: 7 });
const { common, fullLength } = solveRack(dict, rack, 3);
const tangle = scramble(dict, answer, r.fork('tangle'));
const solved = dict.anagrams(tangle).includes(typed);      // accept every anagram, not just your answer
```

### Ladder

```ts
generateLadder(dict, rng, { length: 4 | 5, distance: 2..8 }): LadderPuzzle   // start, target, par, commonPath
checkLadder(dict, start, target): LadderCheck    // for authored ladders; ends may be vouched words
ladderDistances(dict, target): ReadonlyMap<Word, number>
ladderHint(dict, distances, current): Word | null        // an answer word if one is as near, else a familiar one
ladderWarmth(dict, distances, from, to): 'warmer' | 'colder' | 'same' | 'lost'
isLadderStep(a, b): boolean
parseLadder(value): LadderPuzzle | null
```

```ts
// Once per target, and only after warmUp(dict, 'ladder4') has run (see "First use").
const distances = useMemo(() => ladderDistances(dict, ladder.target), [dict, ladder.target]);
const legal = isLadderStep(previous, next) && dict.has(next);
const feel = ladderWarmth(dict, distances, previous, next);
```

`commonPath` includes both ends. `par` counts any non-denied base word, so it can be one shorter than `commonPath`.
A player who steps through a vouched word can beat par: celebrate it. Seal `commonPath` when you store it; storing
`[]` still parses, and `checkLadder` finds a path again later.

### Cipher

```ts
makeCipherPuzzle(text, rng): { puzzle: CipherPuzzle, key: string, gate: CipherGate }
cipherGate(text): CipherGate                     // ok, sendable, letters, distinct, shortWords, starters, unhidden
applyCipherGuess(cipherText, guess): string      // '_' where nothing is guessed
cipherConflicts(guess): string[]                 // plain letters used twice
isCipherSolved(puzzle, guess): boolean
makeCipherKey(rng), invertKey(key), encipher(text, key), pickStarters(text, key, count), cipherDigest(text)
parseCipher(value): CipherPuzzle | null
```

```ts
const { puzzle, key, gate } = makeCipherPuzzle(noteText, rng(seed));
if (gate.sendable) mail.send({ kind: 'cipher', pub: puzzle, secret: { text: noteText, key } });
const guess = { ...puzzle.starters, ...myGuesses };        // cipher letter -> plain letter, lowercase
if (isCipherSolved(puzzle, guess)) finish();
```

The solver's phone confirms a solve against a digest and never holds the note. Put the starters into `guess`
yourself. This is casual secrecy, not cryptography.

Accents are dropped and special Latin letters are spelled out first (`é` to `e`, `ß` to `ss`, `Æ` to `Ae`, `ø` to `o`, `ł` to
`l`, `þ` to `th`). Letters of other alphabets pass through and stay readable: `gate.unhidden` counts them. When it is not
0, tell the author before sending, for example "Letters like я stay readable in a cipher."

### Word search

```ts
fillWordSearch(words, rng, { size: 8 | 9 | 10, directions: 'easy' | 'medium' | 'hard', hiddenMessage?, isDenied }):
  { ok: true, grid: SearchGrid } | { ok: false, reason: SearchFail, words?: string[] }
normalizeSearchWord(raw): string
placementCells(grid, index): number[]
findPlacement(grid, path): number                // -1 when it is not a hidden word; either direction
parseSearchGrid(value): SearchGrid | null
SEARCH_DIRS                                      // E, S, SE, NE, W, N, NW, SW
```

```ts
const made = fillWordSearch(['Ice cream!', 'picnic', 'kayak'], rng(seed), {
  size: 9, directions: 'medium', hiddenMessage: 'same time next year', isDenied: (w) => dict.isDenied(w),
});
if (!made.ok) explain(made.reason, made.words);            // the words exactly as they were typed
```

| Reason | Meaning |
| --- | --- |
| `too-short` / `too-long` | under 3 letters (or no words) / longer than the grid |
| `too-many` | over 12 words, or over 60% of the cells |
| `nested` | one word hides in another, forwards or backwards: `sun` in `sunset`, `nap` in `pancake` |
| `message-does-not-fit` | too few cells left over for the message |
| `no-fit` | twenty layouts failed: ask for a bigger grid or fewer words |

### First use

```ts
warmUp(dict, ...kinds: ('pool' | 'ring' | 'ladder4' | 'ladder5')[]): void
```

Indexes are built once per dictionary, the first time something needs them. In Chromium slowed down four times, on a busy
machine, the first call took: 5-letter ladder 694 ms, 4×4 pool 254 ms, ring 245 ms. (The pool index
has since become about twice as fast to build; the others have not changed.) Later calls take a few milliseconds. Reopening a stored puzzle pays this too, because it solves the
puzzle. So call `warmUp` in an effect while the loading state is still up, then render:

```ts
useEffect(() => {
  if (!dict) return;
  const id = setTimeout(() => { warmUp(dict, 'ladder5'); setReady(true); });   // lets the shimmer paint first
  return () => clearTimeout(id);
}, [dict]);
```

### Versions, seeds, errors

`GEN_VERSION` is stamped on every payload as `gen`. `forgeRng(seed)` is a small seeded source for tests and scripts.
`ForgeError` (code `'exhausted'`) means a generator found nothing at all, which the real lists make practically
impossible; wrong arguments throw `RangeError`. `relaxed: true` on a payload means a fallback made it: play it as
normal and do not mention it.

## Payloads

| Payload | Shape | Size |
| --- | --- | --- |
| `LetterGrid` | `{ gen, size, cells, stats?, relaxed? }` | < 300 B |
| `RingPuzzle` | `{ gen, heart, petals, relaxed? }` | < 100 B |
| `RackPuzzle` | `{ gen, letters, stats?, relaxed? }` | < 150 B |
| `LadderPuzzle` | `{ gen, start, target, par, commonPath, relaxed? }` | < 200 B |
| `CipherPuzzle` | `{ gen, cipherText, digest, starters }` | text + 60 B |
| `SearchGrid` | `{ gen, size, cells, placements, messageCells }` | < 1.2 KB |

`stats` are labels for lobby rows. Never validate against them: the other phone may run another dictionary.

## Do and don't

- **Do** tie stored progress to the payload it was played on (its key and `createdAt`).
- **Do** validate your own phone's words with `checkWord`, and never reject a word the partner's phone accepted.
- **Don't** store solution lists, paths, the planted word or distance maps.
- **Don't** edit `data/ringPack.ts` by hand or change `tuning.ts` without bumping `GEN_VERSION`.

## Calibration

Measured by `real.test.ts` over 300 seeds with word-kit's real lists. All limits from the spec hold with the spec's own
bands, so nothing had to be lowered. Counts read lowest / median / highest.

| Generator | Band | Fallback | Relaxed | Expected words | Tries |
| --- | --- | --- | --- | --- | --- |
| Pool 4×4 | 35 to 90 | 0% | 0% | 35 / 44 / 89 | 1 / 5 / 38 |
| Pool 5×5 | 80 to 180 | 0% | 0% | 80 / 93 / 170 | 1 / 8 / 74 |
| Rack 6 | 10 to 30 | | 0% | 10 / 14 / 30 | |
| Rack 7 | 15 to 40 | | 0% | 15 / 24 / 40 | |
| Ladders, 4 letters, distance 3 to 6 | | | 0% | | |
| Ladders, 5 letters, distance 3 and 4 | | | 0% | | |
| `generateRing` | 16 to 45 | | 0% | | |

`ringFromWord` accepts 877 of the 878 answers that have seven different letters; the other one hides too few words. It takes up
to 140 expected words (`customRequired`): friendly letters such as A E I N R S T hide more than 100, and a long ring is kinder
than refusing a name that means something to two people. `requiredCount` tells the author before sending.
Pools took 21 ms (4×4) and 26 to 46 ms (5×5) each on a heavily loaded development machine, against a budget of 40 ms.
No real phone has been timed. The numbers print with `./node_modules/.bin/vitest run --reporter=verbose
src/kits/word-puzzle-kit/real.test.ts`.

## Ring pack

`node src/kits/word-puzzle-kit/scripts/build-rings.mjs` reads word-kit's lists, applies the gates of `ringCore.ts` and
writes `data/ringPack.ts` and `data/ring-review.tsv` (every ring with its full blooms and sample answers, for a human to
read). Words or ring strings listed in `data/ring-veto.txt` never get in. A normal run keeps every ring at its index and
only swaps out rings that stopped passing (for a new ring, or for the last one in the pack when there is no new one); `--check` tells whether the committed pack is current. Run it again when
word-kit's lists change: `real.test.ts` fails if a ring no longer passes.

**1,324 rings** on 389 letter sets, 16 to 45 required words each (median 30); before word-kit doubled its familiar words
there were 1,567. Reaching the target of 1,500 took four steps of
the spec's yield ladder, so the shipped limits are `required: [16, 45]`, `bonusMax: 220` (planned: 20 and 150) and a letter
set may appear with several hearts. The limits are written into the pack file, and normal runs keep them, because
`generateRing` uses them too. No heart letter leads more than 15% of the pack. Every full bloom in the pack was read, again after
the last rebuild, and six words are vetoed; the sample answers were only spot-checked.

## Two phones

`node scripts/play.mjs word-puzzle-kit` checks two browsers with the real dictionary: same seed, same puzzle from every
generator; one stored puzzle when both open it, one after the other or at the same moment; solving and hints offline.

## Changing a generator

`GEN_VERSION` is 2: version 1 went out with the first live release, and the pack, its order of days and the list of expected
words changed after it. Puzzles stamped 1 play on as they are.

Bump `GEN_VERSION` when any generator would return something else for the same seed and dictionary, then update
`GOLDEN_FOR_GEN` and the golden values in `golden.test.ts`. New helpers, faster solvers and new optional payload fields
need no bump. Payloads only ever grow by optional fields.

## Differences from the spec

- **Bands and "of N" lists use the `familiar` tier**, not `common`. word-kit defines `familiar` for exactly this
  (its spec, 4.3 and 11.4). With `common` alone, 92% of 5×5 pools fell back to planting and 64% missed the band (100
  seeds), so the floors would have had to drop, and "of N" would leave out words like `went`. Answers still come from
  `common`. `isExpected` is exported so that features count the same way.
- **Additions:** `ringIndexAt`, `warmUp` and `CipherGate.unhidden`. `seededIndex` over the pack, as first specified, repeats letter
  sets.
- **Custom rings** may expect up to 140 words, not 60 (asked for by word-anemone).
- **More folding than the spec's NFD** in ciphers and word searches (`ß`, `æ`, `ø`, `ł` …), and accents are dropped from Latin
  letters only, so `й` no longer turns into `и`. All golden values are unchanged.
- **Hints have a middle step:** answer word, then familiar word, then any word.
- **Authors' own words are never "accidental".** The word-search scan skips a denied string that lies wholly inside a
  word or the message the author typed. As written, the spec would refuse any list containing `skillet` (it holds `kill`).
- `parseCipher` is an addition; the spec lists validators for the other five payloads only.
- `fillWordSearch` reports offending words as typed, not normalised, so a form can point at them.
- The spec's sample list "Sunday" (`pancake … nap`) breaks the spec's own `nested` rule (`nap` is `pan` backwards), so
  the tests use `bath`.
- No `testing/arrayDictionary.ts`: tests use word-kit's `makeTestDictionary` and `loadTestDictionary` from its `testing.ts`.
- The fixture dictionary has about 2,300 words instead of 1,200, for denser ladders and pools.
- Letters for `easy` and `medium` word-search filler come from word-kit's `LETTER_WEIGHTS`, which move if its base list
  does. The word-search golden value therefore uses `hard`.

## Later

Hill-climb polish for pools · ladder steps that add or remove a letter · bridged ladders · eight-letter racks · a 6×6
pool · keyword and glyph ciphers · decoy filler in word searches · generating in a Web Worker if phones need it.
