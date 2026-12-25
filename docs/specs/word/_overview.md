# Word games for two — domain overview

Domain prefix: `word-`. Owner of: every dictionary-based game in Otter Half, plus the word kits they share.
Binding inputs: `docs/BRIEF.md`, `docs/research/word--word-genres.md`, `docs/research/word--word-tech.md`.
Exact platform call names live in `docs/PLATFORM.md` (not written when this overview was produced); every
platform call named below is illustrative and must be aligned with that file by the spec writer.

Contents: 1 Vision · 2 Lineup · 3 Domain-wide rules · 4 Kits and public APIs · 5 Shared state map ·
6 Connections (modules and platform services) · 7 Build order · 8 Naming and tone · 9 Deferred ·
10 Open questions and risks · 11 Evidence caveats

---

## 1. Vision

**The Word Shore** is the part of Play where the two otters comb the beach for words. It should feel like a
shared crossword habit that lasts for years: a small ritual every day, a slow board game that is always
somewhere in the middle, a note your partner hid inside a puzzle, and a growing collection of the odd words
you have found together.

Four promises shape every module:

1. **Two people, any rhythm.** Each game has a real two-player model and a first-class async path. A live
   race always has a ghost-race twin; a duel never makes you wait for the other phone; a co-op list is open
   all day. No screen ends in "waiting for partner" without three things to do instead.
2. **One fair dictionary.** The same policy everywhere: generous about what you may *play*, strict about what
   the app *chooses*. When the app says "not a word", your partner can overrule it, and the word is then a
   word on your Raft for good.
3. **Words as keepsakes.** Unusual words become collectibles, authored puzzles become saved notes, the long
   chain keeps growing. The domain accumulates a history that belongs to this couple only.
4. **Original through and through.** Mechanics come from a century of public-domain word games; names,
   board geometry, numbers, feedback glyphs and every list, clue and phrase are ours.

What success looks like after a year: both partners open Tide Table most days because the reveal is fun,
there is usually one Raft Tiles game in progress, the Pocket holds a few hundred deep finds with silly
home-made definitions, and neither partner has ever felt nagged, shamed for a missed day, or stuck.

---

## 2. Lineup

18 modules: 5 kits and 13 features. That is above the 9 to 12 guideline on purpose. The scope lists twelve
genres plus a kit, and the brief's "split anything XL" rule turns the shared code into several small kits
that can be built in parallel. Priorities are meaningful: priority 1 alone is a complete, shippable domain.

| id | Title | Kind | One-line pitch | Size | Pri | Deps |
|----|-------|------|----------------|------|-----|------|
| `word-kit` | Word Kit (the lexicon) | kit | Dictionary, common-word and deny lists, the Raft's own lexicon, deep finds, validation and scoring primitives | L | 1 | — |
| `word-puzzle-kit` | Puzzle Forge | kit | Seeded, pure generators and solvers: letter grids, rings, racks, ladders, ciphers, word searches, vetted packs | L | 1 | `word-kit` |
| `word-play-kit` | Play Surface | kit | Shared input and display components: tiles, keyboard, rack, trace grid, found lists, timer, "That's a word!" vouching | L | 1 | `word-kit` |
| `word-duo-kit` | Duo Patterns | kit | Two-player plumbing: Raft day and stored dailies, sealed compare, ghost runs, hint gifts, puzzle mail, reward and feed wrapper | M | 1 | — |
| `word-tiles-kit` | Tile Engine | kit | Pure rules engine for the tile-crossword board: bag, scoring, validation, move generator, bot, post-game analysis | M | 2 | `word-kit` |
| `word-tide-table` | Tide Table | feature | Three bite-size daily puzzles; results stay sealed until both have played, then one side-by-side reveal | M | 1 | kit, puzzle, play, duo |
| `word-kelp-code` | Kelp Code | feature | Set a secret word for each other and crack it from letter feedback, each at your own pace | M | 1 | kit, puzzle, play, duo |
| `word-tidepool` | Tidepool | feature | Swipe-trace word hunt on a letter pool: live race, ghost race, or co-op clear, with clash or echo scoring | L | 1 | kit, puzzle, play, duo |
| `word-anemone` | Anemone | feature | A daily seven-letter ring with one shared found-list the couple fills together all day | M | 1 | kit, puzzle, play, duo |
| `word-raft-tiles` | Raft Tiles | feature | Slow async tile-crossword on an 11×11 board: versus, co-op build, or solo against a bot | L | 2 | kit, tiles, play, duo |
| `word-flotsam` | Flotsam | feature | Seven letters wash ashore; 90 seconds to comb every word from them, live or against a ghost | M | 2 | kit, puzzle, play, duo |
| `word-stepping-stones` | Stepping Stones | feature | Word ladders for two: relay, meet in the middle, sealed versus, and ladders you write for each other | M | 2 | kit, puzzle, play, duo |
| `word-quick-catch` | Quick Catch | feature | One letter, six categories, 75 seconds, secret answers, then a reveal that rewards clashing or matching | M | 2 | kit, play, duo |
| `word-squid-ink` | Squid Ink | feature | Write a note in squid ink; your partner develops it by guessing letters before the tide comes in or by cracking a cipher | L | 2 | kit, puzzle, play, duo |
| `word-pocket` | The Pocket | feature | The couple's kept words: vouched lexicon, deep-find album with home-made definitions, and the word league | M | 2 | kit, play, duo |
| `word-sea-glass` | Sea Glass | feature | Word searches built from your own words, with a hidden message in the leftover letters; co-op or claim race | M | 3 | kit, puzzle, play, duo |
| `word-cross-currents` | Cross Currents | feature | Mini crosswords without a clue bank: write the clues for each other, crisscross gifts, co-op fill-ins | L | 3 | kit, puzzle, play, duo |
| `word-paw-chain` | Paw Chain | feature | One endless word chain the couple grows link by link for months | S | 3 | kit, play |

"kit / puzzle / play / duo / tiles" in the Deps column abbreviate the five kit ids.

Scope coverage: letter-feedback duel → Kelp Code · letter-grid hunt → Tidepool · tile-crossword → Raft Tiles
· anagram and scramble races → Flotsam · spelling ring → Anemone · ladders and chains → Stepping Stones,
Paw Chain · hangman-style with custom phrases and cryptograms → Squid Ink · co-op word search → Sea Glass ·
categories → Quick Catch · mini crosswords → Cross Currents · daily compare → Tide Table.

Two-player models at a glance (letters from the genre research: A async turns, B sealed compare, C made for
you, D realtime race, E co-op shared state, F ghost race, G hidden then reveal, H asymmetric co-op):

| Feature | Models | When the partner is away |
|---------|--------|--------------------------|
| Tide Table | B | Play alone; reveal waits; yesterday's reveal opens regardless; archive practice |
| Kelp Code | C + B | Crack their word any time; set new ones; solo practice words |
| Tidepool | D, F, E | Leave a ghost or race theirs; co-op list stays open; solo practice |
| Anemone | E, C | Add words all day; computed hints; gift a custom ring |
| Raft Tiles | A, E | Async by nature; up to 3 games; solo versus the bot |
| Flotsam | D, F, B | Ghost race, solo endless run |
| Stepping Stones | A, B, C, E | Async rungs; sealed versus; solo practice ladders |
| Quick Catch | G | Play your 75 seconds now; judging and reveal happen whenever |
| Squid Ink | C | Notes wait in the inbox; solo packs always available |
| The Pocket | E | Everything browsable alone; vouch requests queue |
| Sea Glass | C, D, E | Solve the one made for you; co-op state persists; solo packs |
| Cross Currents | C, E | Write clues now, solve later; solo fill-ins |
| Paw Chain | A/E | Add your link whenever; self-link after a wait so it never hard-blocks |

---

## 3. Domain-wide rules (every `word-` spec inherits these)

### 3.1 Dictionary policy: generous guesses, strict generation

- **Accepted** = the bundled base dictionary (3 to 8 letters by default) **plus** the Raft lexicon.
  Never reject a mild or rude word a player types; two adults in a private space.
- **Chosen by the app** (answers, ring sets, planted words, crossword fill) = the authored **common** list
  minus the **deny** list. Puzzles never hinge on an obscure word.
- **Accidental words** in random letters (grids, word-search filler) are scanned against the deny list
  (4+ letters) and re-rolled.
- **"That's a word!"** When a typed word is unknown, the player can ask the partner to vouch for it. Once
  vouched it is accepted in every word game from then on (never retroactively inside a finished round).
- **Deep finds.** A valid word that is not on the common list is a collectible. The first time either
  partner plays one in any word game it is recorded once for the Raft, with finder and game.
- Words typed as *content* (secret notes, custom word-search lists, crossword answers, categories answers)
  skip dictionary validation entirely.

### 3.2 Our own feedback language

Letter feedback uses three marks, always **shape plus colour**, never the familiar three-colour tile look:

| Mark | Meaning | Glyph direction |
|------|---------|-----------------|
| `anchored` | right letter, right place | solid tile with a small anchor notch |
| `adrift` | in the word, wrong place | outlined tile with a wave under the letter |
| `gone` | not in the word | faded tile with a dot |

Finder attribution everywhere uses each partner's member colour plus their otter's initial, never colour alone.

### 3.3 Numbers are ours

Starting values; spec writers may tune them but must not swap in a classic table.

- Trace and rack scoring (`TRACE_SCORE`, Tidepool and Flotsam): 3 letters 1 · 4 → 2 · 5 → 4 · 6 → 6 ·
  7 → 9 · 8 or more → 13.
- Ring scoring (`RING_SCORE`, Anemone): 4 letters 1 point, +2 per extra letter (5 → 3, 6 → 5, 7 → 7 …);
  a word using all seven letters ("full bloom") adds 8.
- Tile values, distribution, premium layout and bonuses: defined by `word-tiles-kit` from our own
  dictionary's letter frequencies (11×11 board, 82 tiles, 7-tile rack, 35-point full-rack bonus).
- Letter-feedback guess limit: word length + 2 in dailies; 10 in duels.

### 3.4 Secrecy levels

There is no server logic, so "hidden until both are done" needs a deliberate choice:

- **Casual sealing (default for game results and game answers).** The data is stored in a shared document
  in a lightly obfuscated form and the app simply does not show it until the condition is met. The reveal
  is instant for whoever finishes second, even if the first finisher's phone is off. Not cryptography; good
  enough for a couple, and the right trade for the reveal moment.
- **Sealed words** (`sealWord` in `word-kit`): a secret word or phrase is stored as salted per-position
  hashes, so the solver's phone can compute feedback and letter positions without holding the plaintext.
- **Strict privacy (platform private documents).** Used for things that would hurt to leak: the plaintext of
  a note until it is solved, Quick Catch answers before the round ends, clue drafts. Reveal completes when the
  author's phone is next online, so strict privacy is never on the path of a reveal the *other* partner is
  waiting for, except where a spec accepts that explicitly.

If `docs/PLATFORM.md` offers a server-side "reveal when both have submitted" primitive, `word-duo-kit`
switches to it and nothing else changes.

### 3.5 Generate once, store, share

Two phones can run different cached builds. Any generated puzzle both partners play is generated by the
first opener and written with compare-and-set "create if absent"; the other phone reads the stored puzzle.
Stored payloads hold letters or grids plus `genVersion` and `dictVersion`, never solution lists (each phone
recomputes them). Generators are pure, integer-state, seeded from the Game kit RNG, with golden-value tests.

### 3.6 One Raft day

Daily puzzles key on `raftDayKey()`: one day key for the whole Raft from the platform's local-day helper
(one Raft time zone, rollover recommended at 04:00). Seeds include the Raft id so each couple's puzzles are
their own. Practice and archive seeds use a different `kind` so they never spoil a future daily.

### 3.7 Hints are gifts, never purchases

- **Computed hints** (count grids, first letters, warmer or colder) are free, never cost Shells, never
  reduce rewards, and add a small otter badge to the result so comparisons stay honest.
- **Gifted hints** come from the partner: someone who knows an answer can send a hint for it.
- No power-ups, no boosters, no item that changes who wins.

### 3.8 Never a dead end, never a nag

- Every waiting state offers: solo practice in the same game, the next pending word turn (deep link), and
  today's Tide Table.
- No streak counters that can be lost. The only tally is "days we both played", which only ever grows.
- Timed solo and co-op play has a per-device **calm mode** (no clock). Versus timers use server time; a timed
  async round starts on an explicit "Start" tap and does not pause when backgrounded (3-second grace).
- Losing a versus game pays the same finish reward as winning apart from the platform's tiny win bonus.
  Pearls are requested only for togetherness: both played, co-op clear, a draw.

### 3.9 Phone rules

Portrait 360 to 430 px; no pinch-zoom anywhere (11×11 tiles board at about 31 px cells, word search at most
10×10, letter pool at most 5×5); every drag or swipe gesture has a tap alternative; all controls in the
lower two thirds; solo modes work offline once the dictionary has been cached.

---

## 4. Kits and public APIs

Signatures are sketches for spec writers; names may be refined in each kit's spec, but the division of
ownership is fixed. Kits live in `src/kits/<id>/` and import only from `@/core/*` and the kits listed.

### 4.1 `word-kit` — the lexicon (root dependency, no UI)

Owns: dictionary assets and the build script that emits them, the authored common lists and deny list, the
loader and query API, word checking, sealed words, scoring primitives, the Raft lexicon, deep finds.

Data files (in `src/kits/word-kit/data/`, emitted as hashed static assets, never inlined into JS):
`dict-5.txt` (5-letter words, starts instantly), `dict-core.txt` (3 to 8 letters, about 115k words,
about 207 KB brotli), optional `dict-long.txt` (9 to 15), `common-4.txt` … `common-8.txt` (authored,
about 5.6k words in total), `deny.txt` (authored, 150 to 300 entries). The base lists are produced by
`scripts/build-dict.mjs` from the already installed `word-list` package (its text file cannot be imported
in the browser) and are committed so the app build needs no extra step.

```ts
export type Word = string;                 // lowercase a-z only
export type MemberId = string;
export type Tier = 'common' | 'all';
export type DictScope = 'five' | 'core' | 'long';
export type Mark = 'anchored' | 'adrift' | 'gone';

export function normalizeWord(raw: string): Word | null;        // trim, lowercase, strip accents; null if not a-z
export function loadDictionary(scope?: DictScope): Promise<Dictionary>;   // cached promise; default 'core'
export function useDictionary(scope?: DictScope):
  { dict: Dictionary | null; status: 'loading' | 'ready' | 'error'; retry(): void };

export interface Dictionary {
  readonly version: string;                              // content hash, stored in puzzle documents
  has(word: Word): boolean;                              // base list OR vouched Raft lexicon
  inBase(word: Word): boolean;
  isCommon(word: Word): boolean;
  isDenied(word: Word): boolean;                         // never generate; still accepted as a guess
  isDeepFind(word: Word): boolean;                       // in base, not common, 4+ letters
  words(len: number): readonly Word[];                   // sorted
  common(len: number): readonly Word[];
  prefix(prefix: string): PrefixRange;                   // binary-search range over the sorted array
  extend(range: PrefixRange, ch: string): PrefixRange;   // empty range means dead prefix
  isComplete(range: PrefixRange): boolean;
  byMask(mask: number, tier: Tier): readonly Word[];     // words whose letter set equals the mask
  anagrams(letters: string, tier?: Tier): readonly Word[];
  subWords(letters: string, opts?: { min?: number; tier?: Tier }): readonly Word[];
  neighbours(word: Word, tier: Tier): readonly Word[];   // one-letter changes, same length
  byPattern(pattern: string): readonly Word[];           // letter pattern such as 'abbcd' (cipher helper)
}
export interface PrefixRange { lo: number; hi: number; depth: number }

export interface CheckRules {
  minLength?: number; maxLength?: number;
  mustInclude?: string;                 // ring heart letter
  allowedLetters?: string;              // ring letters (reuse allowed)
  multiset?: string;                    // rack letters (each used at most once)
  seen?: ReadonlySet<Word>;             // already played in this round
  allowLexicon?: boolean;               // default true
}
export type CheckResult =
  | { ok: true; word: Word; tier: 'common' | 'all' | 'lexicon'; deepFind: boolean }
  | { ok: false; word: Word | null; canVouch: boolean;
      reason: 'not-letters' | 'too-short' | 'too-long' | 'rule' | 'repeat' | 'unknown' };
export function checkWord(dict: Dictionary, raw: string, rules?: CheckRules): CheckResult;

// Letter feedback (two-pass, correct for repeated letters) and helpers
export function scoreGuess(answer: Word, guess: Word): Mark[];
export function sharedLetterCount(a: Word, b: Word): number;      // count-only expert feedback
export function letterMask(word: Word): number;
export function sharesStem(a: Word, b: Word): boolean;            // plural / tense look-alikes
export function hashSeed(...parts: string[]): number;            // 32-bit FNV-1a
export const TRACE_SCORE: (length: number) => number;
export const RING_SCORE: (word: Word, usesAllLetters: boolean) => number;
export const LETTER_WEIGHTS: Readonly<Record<string, number>>;    // from our dictionary

// Sealed words: casual secrecy, not cryptography (see 3.4)
export interface SealedWord { n: number; salt: string; slots: number[] }
export interface SealedPhrase { shape: string; salt: string; slots: number[]; check: number }  // '_' marks a letter
export function sealWord(word: Word, salt: string): SealedWord;
export function scoreSealed(sealed: SealedWord, guess: Word): Mark[];
export function matchesSealed(sealed: SealedWord, candidate: Word): boolean;
export function sealPhrase(text: string, salt: string): SealedPhrase;
export function positionsIn(sealed: SealedPhrase, letter: string): number[];
export function matchesPhrase(sealed: SealedPhrase, candidateText: string): boolean;

// Raft lexicon — collection `word-kit.lexicon`, one document per word
export interface LexiconEntry {
  word: Word; status: 'asked' | 'vouched' | 'declined';
  askedBy: MemberId; askedIn: string /* module id */; askedAt: number; decidedAt?: number;
}
export function useLexicon(): {
  entries: LexiconEntry[]; pendingForMe: LexiconEntry[];
  ask(word: Word, moduleId: string): Promise<void>;
  decide(word: Word, status: 'vouched' | 'declined'): Promise<void>;
  remove(word: Word): Promise<void>;
};

// Deep finds — collection `word-kit.finds`, one document per word, create-if-absent
export interface DeepFind { word: Word; foundBy: MemberId; foundIn: string; foundAt: number }
export function recordFind(word: Word, moduleId: string): Promise<{ first: boolean }>;
export function useFinds(): DeepFind[];
```

Unit-test targets: list hygiene (every common word is in the dictionary, not denied, sorted, unique),
`scoreGuess` with repeated letters, prefix descent, mask and anagram indexes, sealed-word feedback equals
plain feedback, `checkWord` rule matrix, lexicon merge into `has`.

### 4.2 `word-puzzle-kit` — Puzzle Forge (pure functions, no UI, no platform calls)

Owns every generator and solver that feeds a daily or is used by more than one module, plus the build-time
vetted packs. All functions take `rng` (a seeded generator from the Game kit) and are deterministic.
Exception by design: crossword template fill and crisscross layout live inside `word-cross-currents`
(single consumer, priority 3, content-heavy).

```ts
export type Rng = () => number;            // seeded, from the Game kit
export const GEN_VERSION: number;

// Answers
export function pickAnswer(dict: Dictionary, rng: Rng, opts: { length: number; avoid?: ReadonlySet<Word> }): Word;
export function seededIndex(listLength: number, cycleSeed: number, position: number): number; // no repeats per cycle

// Letter grid (Tidepool)
export interface LetterGrid { size: 4 | 5; cells: string[] }                 // 'qu' is one cell
export interface GridSolution { paths: ReadonlyMap<Word, number[]>; common: Word[]; maxCommonScore: number }
export function generateGrid(dict: Dictionary, rng: Rng,
  opts: { size: 4 | 5; minLength: 3 | 4; band?: [number, number]; plantLongWord?: boolean }): LetterGrid;
export function solveGrid(dict: Dictionary, grid: LetterGrid, minLength: number): GridSolution;
export function wordFromPath(grid: LetterGrid, path: number[]): string | null;   // null if not a legal trace

// Ring (Anemone)
export interface RingPuzzle { heart: string; petals: string[] }              // 1 + 6 letters
export interface RingSolution { required: Word[]; bonus: Word[]; fullBlooms: Word[]; maxScore: number }
export const RING_PACK: readonly string[];                                   // vetted 7-char strings, heart first
export function ringFromPack(index: number): RingPuzzle;
export function ringFromWord(dict: Dictionary, word: Word):
  | { ok: true; puzzle: RingPuzzle; requiredCount: number }
  | { ok: false; reason: 'need-seven-distinct' | 'too-few-answers' | 'too-many-answers' };
export function solveRing(dict: Dictionary, puzzle: RingPuzzle): RingSolution;

// Rack and scramble (Flotsam, Tide Table)
export interface RackPuzzle { letters: string[] }
export function generateRack(dict: Dictionary, rng: Rng, opts: { length: 6 | 7 | 8 }): RackPuzzle;
export function solveRack(dict: Dictionary, rack: RackPuzzle, minLength: number):
  { all: Word[]; common: Word[]; fullLength: Word[] };
export function scramble(dict: Dictionary, word: Word, rng: Rng): string;    // never a word, never denied

// Ladder (Stepping Stones, Tide Table)
export interface LadderPuzzle { start: Word; target: Word; par: number; commonPath: Word[] }
export function generateLadder(dict: Dictionary, rng: Rng, opts: { length: 4 | 5; distance: number }): LadderPuzzle;
export function checkLadder(dict: Dictionary, start: Word, target: Word): { solvable: boolean; par: number };
export function ladderDistances(dict: Dictionary, target: Word): ReadonlyMap<Word, number>; // hints, warmer/colder
export function isLadderStep(a: Word, b: Word): boolean;

// Cipher (Squid Ink)
export function makeCipherKey(rng: Rng): string;                             // 26 letters, no fixed points
export function encipher(text: string, key: string): string;
export function cipherGate(text: string): { ok: boolean; letters: number; distinct: number; starters: number };
export function pickStarters(text: string, key: string, count: number): Record<string, string>;

// Word search (Sea Glass)
export interface SearchGrid { size: number; cells: string[];
  placements: { word: string; start: number; dir: number }[]; messageCells: number[] }
export function fillWordSearch(words: string[], rng: Rng, opts: {
  size: 8 | 9 | 10; directions: 'easy' | 'medium' | 'hard'; hiddenMessage?: string;
  isDenied(word: string): boolean;
}): { ok: true; grid: SearchGrid } | { ok: false; reason: 'too-long' | 'no-fit' | 'message-does-not-fit' };
```

Build-time script `scripts/build-rings.mjs` enumerates candidate rings (common full bloom, no letter `s`,
20 to 45 required answers, nothing denied) and writes the reviewed `RING_PACK` (target 1,500 or more).

Unit-test targets: one golden-seed test per generator, grid band acceptance, ring answer counts, ladder
par equals breadth-first distance, cipher key has no fixed points, word-search post-scan (each word once,
no denied word), scramble is never a word.

### 4.3 `word-play-kit` — Play Surface (React components and input hooks)

Owns the look and feel of letters across the domain. Depends on `word-kit` for types, checking and vouching.

```tsx
<LetterTile letter="a" size="sm|md|lg" mark?: Mark state?: 'idle'|'picked'|'locked'|'ghost'
            owner?: MemberId value?: number onPress?: () => void />
<WordRow length={5} letters={string[]} marks?: Mark[] active?: boolean shake?: boolean />
<MarkGlyph mark={Mark} />  <MarkLegend />
<ResultGlyphs rows={Mark[][]} />                     // spoiler-free picture of a solve

<LetterKeyboard onKey={(ch) => void} onEnter={() => void} onBackspace={() => void}
                keyMarks?: Record<string, Mark> dimmed?: string[] layout?: 'qwerty' | 'abc' />
<LetterRack letters={string[]} picked={number[]} onPick={(i) => void} onUnpick={(i) => void}
            onShuffle={() => void} onSubmit={() => void} />
<TraceGrid size={4|5|8|9|10} cells={string[]} mode="adjacent" | "line"
           onCommit={(path: number[]) => void}        // swipe, or tap-by-tap with a confirm tap
           highlights?: { path: number[]; owner: MemberId }[] dimmed?: number[] disabled?: boolean />
<FoundWordList items={{ word: Word; by: MemberId; score?: number; deep?: boolean; shared?: boolean }[]}
               layout="chips" | "columns" />
<RoundTimer endsAt={serverMs} warnAt?: number onExpire={() => void} calm?: boolean />
<WordToastHost />   useWordToast(): { say(kind: 'unknown'|'repeat'|'short'|'rule'|'deep-find'|'nice', text?: string): void }

<VouchPrompt word={Word} moduleId={string} />          // "That's a word!" ask, shown from an 'unknown' toast
<VouchInbox />                                         // pending asks for me: Vouch / Not this time
<HowToSheet title={string} steps={{ art?: ReactNode; text: string }[]} />

export function useWordEntry(dict: Dictionary | null, rules: CheckRules): {
  value: string; type(ch: string): void; backspace(): void; clear(): void;
  submit(): CheckResult;                                // also fires toast, haptic, recordFind on deep finds
};
```

Every component is touch-first, has screen-reader labels ("letter A, anchored"), respects reduced motion,
and plays sound and haptics through the Game kit. Unit-test targets: `useWordEntry` rule handling, trace
path legality in both modes, keyboard mark precedence (anchored beats adrift beats gone).

### 4.4 `word-duo-kit` — Duo Patterns (hooks plus the few components that belong to them)

Owns the two-player patterns that are not word-specific. Stateless about namespaces: each feature passes
its own module id and the kit reads and writes `<moduleId>.daily`, `.sealed`, `.ghosts`, `.hints`, `.mail`.
Depends only on the platform.

```ts
// Raft day and stored puzzles (3.5, 3.6)
export function raftDayKey(atServerMs?: number): string;                     // 'YYYY-MM-DD'
export function dailySeed(moduleId: string, kind: string, dayKey: string): number;   // mixes in the Raft id
export interface StoredPuzzle<T> { key: string; payload: T; genVersion: number; dictVersion: string;
  createdBy: MemberId; createdAt: number; tease?: { by: MemberId; text: string } }
export function usePuzzle<T>(moduleId: string, key: string, generate: (seed: number) => T):
  { puzzle: StoredPuzzle<T> | null; status: 'loading' | 'ready' | 'error' };   // create-if-absent, else read

// Sealed compare (models B and G)
export type Sealing = 'casual' | 'strict';
export interface SealedRound<R> { id: string; mine: R | null; theirs: R | null /* null until revealed */;
  theirDone: boolean; revealed: boolean }
export function useSealedRound<R>(moduleId: string, roundId: string, opts?: { sealing?: Sealing }):
  { round: SealedRound<R>; submit(result: R): Promise<void>; forceReveal(): Promise<void> /* day rollover */ };
<SealedRevealCard title={string} left={ReactNode} right={ReactNode} verdict?: ReactNode
                  onDone={() => void} />             // curtain, countdown, side-by-side, otter cameo
<SealedWaiting round={...} actions={{ label: string; href: string }[]} />    // the "never a dead end" panel

// Ghost runs (model F)
export interface GhostEvent { t: number; k: string; v?: string | number }     // ms since start
export interface GhostRun { by: MemberId; events: GhostEvent[]; durationMs: number; finalScore: number }
export function useGhostRecorder(): { start(): void; mark(k: string, v?: string | number): void; finish(score: number): GhostRun };
export function saveGhost(moduleId: string, roundId: string, run: GhostRun): Promise<void>;
export function useGhost(moduleId: string, roundId: string): GhostRun | null;      // the partner's run, if any
export function ghostAt(run: GhostRun, elapsedMs: number): { events: GhostEvent[]; score: number };
<GhostBar run={GhostRun} elapsedMs={number} label?: string />

// Hint gifts (3.7)
export interface HintGift { id: string; from: MemberId; puzzleKey: string; kind: string; payload: unknown;
  sentAt: number; openedAt?: number }
export function useHintGifts(moduleId: string, puzzleKey: string):
  { incoming: HintGift[]; sent: HintGift[]; send(kind: string, payload: unknown): Promise<void>; open(id: string): Promise<void> };
<HintGiftSheet gifts={HintGift[]} render={(gift) => ReactNode} onOpen={(id) => void} />

// Puzzle mail (model C: made for you)
export interface PuzzleMail<Pub> { id: string; from: MemberId; to: MemberId; kind: string; title?: string;
  pub: Pub; status: 'sent' | 'opened' | 'solved' | 'gave-up'; sentAt: number; solvedAt?: number; result?: unknown }
export function usePuzzleMail<Pub, Secret = never>(moduleId: string): {
  inbox: PuzzleMail<Pub>[]; sent: PuzzleMail<Pub>[];
  send(mail: { kind: string; title?: string; pub: Pub; secret?: Secret }): Promise<string>;  // secret = strict private doc
  markOpened(id: string): Promise<void>;
  finish(id: string, status: 'solved' | 'gave-up', result?: unknown): Promise<void>;
  revealSecret(id: string): Promise<void>;                 // author side, runs automatically once solved
  secretOf(id: string): Secret | null;                     // null until revealed (always visible to the author)
};
<MailList items={PuzzleMail<unknown>[]} onOpen={(id) => void} empty={ReactNode} />

// Rewards, feed, stats: one call so every word game reports the same way (section 6.2)
export type WordEvent =
  | { type: 'finished'; mode: 'solo' | 'versus' | 'coop'; outcome?: 'win' | 'loss' | 'draw' | 'clear' | 'miss' }
  | { type: 'together'; reason: string }                   // both partners completed the same thing
  | { type: 'best'; key: string; value: number; higherIsBetter: boolean }
  | { type: 'milestone'; key: string; feedText: string; link?: string };
export function wordMoment(moduleId: string, event: WordEvent): Promise<void>;
export function useBothPlayedTally(moduleId: string): { days: number; markToday(): Promise<void> };  // only grows
```

Unit-test targets: day key at rollover and across time zones, create-if-absent race (two openers, one
puzzle), sealed round state machine, `ghostAt` interpolation, mail status transitions, `wordMoment` mapping.

### 4.5 `word-tiles-kit` — Tile Engine (pure logic, no UI)

Owns the rules of the tile-crossword board so `word-raft-tiles` is only screens and match flow. Game state
is always `replay(seed, moves)`: racks and bag are derived, never stored, which keeps async turns free of
desync (racks are therefore casually secret, see 3.4).

```ts
export type Premium = 'none' | 'ripple' /* letter x2 */ | 'swell' /* letter x3 */
                    | 'current' /* word x2 */ | 'surge' /* word x3 */ | 'mooring' /* start, word x2 */;
export interface TileRules { size: 11; premiums: Premium[]; values: Record<string, number>;
  distribution: Record<string, number> /* 82 tiles incl. 2 blanks */; rackSize: 7; fullRackBonus: 35 }
export const RAFT_RULES: TileRules;

export type TileMode = 'versus' | 'coop' | 'solo';
export interface Placement { cell: number; letter: string; blank?: boolean }
export type Move = { kind: 'place'; tiles: Placement[] } | { kind: 'swap'; letters: string[] } | { kind: 'pass' };
export interface ScoredWord { word: string; cells: number[]; score: number }
export interface ScoredMove { move: Move; words: ScoredWord[]; score: number }
export interface TileState { board: (Placement | null)[]; racks: [string[], string[]]; bagCount: number;
  scores: [number, number]; turn: 0 | 1; phase: 'play' | 'final-turns' | 'over'; history: ScoredMove[] }

export function newGame(seed: number, mode: TileMode, rules?: TileRules): TileState;
export function replay(seed: number, mode: TileMode, moves: Move[], rules?: TileRules): TileState;
export function validateMove(state: TileState, move: Move, dict: Dictionary):
  | { ok: true; scored: ScoredMove }
  | { ok: false; reason: 'not-in-line' | 'gap' | 'not-connected' | 'must-cover-mooring' | 'not-in-rack'
        | 'bag-too-small' | 'unknown-word'; word?: string };
export function applyMove(state: TileState, scored: ScoredMove): TileState;
export function generateMoves(state: TileState, dict: Dictionary, opts?: { tier?: Tier; limit?: number }): ScoredMove[];
export function botMove(state: TileState, dict: Dictionary, level: 1 | 2 | 3, rng: Rng): Move;
export function finalScores(state: TileState): { scores: [number, number]; winner: 0 | 1 | 'draw' };
export function analyseGame(seed: number, mode: TileMode, moves: Move[], dict: Dictionary): {
  perMove: { playedScore: number; bestScore: number; rackQuality: number }[];
  bestMissed: ScoredMove | null; coopPar: number };
```

Unit-test targets: scoring with every premium and cross-words, full-rack bonus, blank tiles score zero,
first move covers the mooring, equal final turns, end-of-game deductions, `replay` determinism, the move
generator finds a hand-checked best move on fixture boards, bot never plays an invalid move.

---

## 5. Shared state map

| Concept | Owner | Where it lives | Notes |
|---------|-------|----------------|-------|
| Base dictionary, common lists, deny list | `word-kit` | Static assets, service-worker cached | `Dictionary.version` recorded in stored puzzles |
| Raft lexicon (vouched words) | `word-kit` | `word-kit.lexicon/<word>` | Asked from any game; decided in any `VouchInbox` or in The Pocket |
| Deep finds | `word-kit` | `word-kit.finds/<word>` | Create-if-absent; first finder keeps credit |
| Home-made definitions, starred words | `word-pocket` | `word-pocket.notes/<word>` | Only The Pocket writes these |
| Stored puzzles and dailies | each feature via `word-duo-kit` | `<module>.daily/<key>` | Create-if-absent; letters or grid only |
| Sealed results | each feature via `word-duo-kit` | `<module>.sealed/<round>:<member>` | Casual by default, strict on request |
| Ghost runs | each feature via `word-duo-kit` | `<module>.ghosts/<round>:<member>` | Compact event list, under 4 KB |
| Hint gifts | each feature via `word-duo-kit` | `<module>.hints/<id>` | One small document per gift |
| Made-for-you puzzles | each feature via `word-duo-kit` | `<module>.mail/<id>` plus a strict-private secret document | Squid Ink, Sea Glass, Stepping Stones, Anemone, Cross Currents |
| Turn-based matches | platform Match kit | Match kit collections | Raft Tiles and Stepping Stones relay use compare-and-set turns; Kelp Code uses the lifecycle only |
| The long chain | `word-paw-chain` | `word-paw-chain.links/<n>` plus a head document | One document per link, appended with compare-and-set on the head; not a Match kit match |
| Live sessions | platform Live kit | Ephemeral channels | Tidepool, Flotsam, Sea Glass, Quick Catch live rounds |
| "Days we both played" tally | each feature via `word-duo-kit` | `<module>.tally` | Only grows; no streak |
| Records and head-to-head | platform stats | Per module id | The Pocket reads them for the word league |

Model long things as many small documents: one document per found word, per chain link, per mail item,
per lexicon word. Never one growing array.

---

## 6. Connections

### 6.1 Between modules

Features never import each other. They connect in three ways only:

1. **Shared kits and shared collections** owned by `word-kit` (lexicon and deep finds flow into every game).
2. **Deep links** (`/f/<module-id>?...`): Tide Table's "more to do today" strip and The Pocket's "today"
   strip link to Anemone, pending Raft Tiles turns and unopened Squid Ink notes; every waiting panel links
   out the same way. Links degrade gracefully when the target module is not installed.
3. **Platform services**: the activity feed and inbox are the cross-module noticeboard.

Tide Table contains its own bite-size versions of a letter-feedback word, an untangle and a ladder built
from kit components and generators; it does not embed Kelp Code, Flotsam or Stepping Stones.

### 6.2 Platform services (through `wordMoment` unless stated)

Features request reward **keys**, never amounts; the platform's caps decide. Suggested mapping:

| Word event | Reward request | Feed | Stats |
|------------|----------------|------|-------|
| `finished` (any mode, any outcome) | games bucket "game finished" (Shells) | no | plays +1 |
| `finished` with `win` or `clear` | games bucket "win or co-op clear" bonus | no | wins or clears +1; head-to-head for versus |
| `finished` with `draw` | as a win for both, plus `together` | "In sync" moment | draws +1 |
| `together` (both played the daily, co-op cleared, both solved) | "game completed together" (Pearl, platform cap) | sometimes (see below) | tally +1 |
| `best` | personal-best bonus inside the games bucket | no | best value |
| `milestone` | none unless listed in the feature spec | yes | — |

Feed moments worth posting (each at most once per event, never for routine plays): a perfect Tide Table day
for both; King Tide reached in Anemone; the first full bloom of a day; a simultaneous crack in Kelp Code; a
Raft Tiles game finished (final score, best word); a new word vouched ("'yeet' is now a word on this
Raft"); deep-find milestones (25, 50, 100, 250, 500); Paw Chain milestones; a Squid Ink note developed.

Notifications (inbox now, web push later). The whole domain sends only these, all actionable, none nagging:

| Trigger | Who | Coalescing |
|---------|-----|------------|
| Your turn (Raft Tiles, Stepping Stones relay through the Match kit; Paw Chain through the platform inbox) | the player to move | one per match or chain |
| A reveal is ready (sealed compare complete) | the first finisher | one per round |
| A puzzle arrived (Squid Ink, Sea Glass, ladder, ring, crisscross) | recipient | one per item |
| A hint gift arrived | recipient | one per puzzle |
| "Vouch for this word?" | partner | one per 30 minutes, batched |
| Anemone rank reached by partner | partner | at most one per day (highest rank) |
| A ghost is waiting to be raced | partner | one per round |

Never: "you have not played today", streak warnings, partner activity reports.

### 6.3 Platform capability matrix

| Feature | Match kit | Live kit | Game kit | Compare-and-set | Strict private docs | Presence |
|---------|-----------|----------|----------|-----------------|---------------------|----------|
| Tide Table | — | — | RNG, sfx, haptics | daily create | — | — |
| Kelp Code | lifecycle, rematch, history | — | RNG, sfx, haptics | match create | setter's plaintext | — |
| Tidepool | — | ready check, countdown, live scores | RNG, sfx, haptics, particles | board create, co-op word claim | — | invite to live |
| Anemone | — | — | sfx, haptics | daily create, word claim | custom-ring word | "partner is here" |
| Raft Tiles | turns, notifications, resign, rematch | — | RNG, sfx, haptics | every move | — | — |
| Flotsam | — | ready check, countdown | RNG, sfx, haptics | rack create | — | invite to live |
| Stepping Stones | relay turns | — | RNG, sfx | rungs, puzzle create | authored note | — |
| Quick Catch | — | optional live countdown | RNG, sfx | round create, verdicts | answers until round ends | — |
| Squid Ink | — | — | RNG, sfx, haptics | mail status | note plaintext | — |
| The Pocket | — | — | sfx | vouch decision | — | — |
| Sea Glass | — | claim race | RNG, sfx | word claim | hidden message | cursors (later) |
| Cross Currents | — | co-op cursors | RNG, sfx | cell writes (per cell docs) | clue drafts, answers | cursors |
| Paw Chain | — | quick mode (later) | sfx | every link (chain head) | — | — |

---

## 7. Recommended build order

| Wave | Modules | Notes |
|------|---------|-------|
| 0a | `word-kit`, `word-duo-kit` | No domain dependencies. `word-kit` is the root: its API in 4.1 is the contract others code against. Start the authored common lists first; they gate answer quality everywhere |
| 0b (parallel with 0a, coded against 4.1) | `word-puzzle-kit`, `word-play-kit` | Different engineers; no shared files |
| 1 | `word-tide-table`, `word-kelp-code`, `word-tidepool`, `word-anemone` | One per two-player model: sealed daily, made-for-you duel, live and ghost race, co-op shared list. Together they prove every kit |
| 2 | `word-tiles-kit` then `word-raft-tiles`; in parallel `word-flotsam`, `word-stepping-stones`, `word-quick-catch`, `word-squid-ink`, `word-pocket` | Raft Tiles is the deepest async game and the highest-risk algorithm; the others reuse wave 0 almost entirely |
| 3 | `word-sea-glass`, `word-cross-currents`, `word-paw-chain` | Authored-content and long-tail modules |

Cut line if time is short: stop after wave 1 (a complete domain), then add Raft Tiles and The Pocket first.
`VouchInbox` from `word-play-kit` is shown in every game lobby, so vouching works before The Pocket exists.

---

## 8. Naming and tone

- **Vocabulary:** shore, tide, kelp, driftwood, sea glass, paws, pockets. The domain is "the Word Shore".
- **Do not use currency words in game names or mechanics.** Shells and Pearls are money here; no "Shell
  Shuffle", no "Pearl Ring", no pearl letters. Ring letters are a *heart* and *petals*; a word using all
  seven is a *full bloom*; tile premiums are *ripple, swell, current, surge*.
- **No echoes of existing titles.** Avoid the "-le" suffix, "bee", "scramble", "jumble", "with friends",
  "boggle"-like coinages, and any sound-alike. Traditional games appear under our names with generic
  descriptions ("a word ladder", "a word search", "a letter-substitution cipher").
- **No gallows.** The letter-guessing seal is a tide rising toward a sandcastle; the otter rescues the flag.
- **Voice:** warm, brief, a little dry. The app is on the couple's side, never the referee.
  - Unknown word: "Not in our dictionary. Think it should be? Ask Sam to vouch."
  - Duplicate: "Already in the net."
  - Deep find: "Deep find! SPOSH goes in the Pocket."
  - Loss: "Robin by two guesses. Rematch?"
  - Waiting: "Sealed until Robin plays. Meanwhile:" followed by three things to do.
  - Missed day: nothing at all.
- **Inclusive content:** category packs, phrases and themed lists assume nothing about gender, marriage,
  kids, religion, drinking, income or living together. Generated answers avoid grim words (the deny list
  covers slurs, sexual terms, and death, illness, violence and drugs as *answers*).
- **PG-13:** generation is strict; what the two of them type to each other is theirs. Any spicier themed
  pack is deferred and would be double opt-in.
- **Otter cameos:** both otters peek over the reveal card; an otter tucks a deep find into its pocket; the
  otters hold paws on a draw.

Originality checklist for each feature spec: own name · own geometry · own numbers · own glyph language ·
freshly written content · at least one twist that exists because the game is for a couple.

---

## 9. Explicitly deferred

| Deferred item | Why | Where it would land |
|---------------|-----|---------------------|
| Co-op clue grid (asymmetric keys, one-word clues with a number) | Outside this domain's written scope; the Party research hands it to `word-`. Recommended as the first addition after launch unless Party builds it | new `word-lantern-signals` (L) |
| One-word clue swap, group-sorting boards, convergence ("say the same word") | Meaning games sit with Party (their lineup has a convergence and a spectrum game) | Party, or later `word-` modules |
| Live steal-the-word | Best in the same room, needs a bot to be fair when away | "Jetsam" mode inside `word-flotsam` |
| Fragment-building bluff | Small, but needs a careful dictionary bot | mode inside `word-paw-chain` |
| Personal-grid tile race | Free-form board UI is a large separate build | new feature on `word-tiles-kit` |
| Daily best-move tile puzzle | Needs self-play position generation | "Low tide" mode in `word-raft-tiles` or a small feature |
| Hand-written crossword clue bank | Thousands of clues; fact and tone review | content pack for `word-cross-currents` |
| Semantic-distance guessing | Needs embeddings or runtime AI; banned by the brief | — |
| Frequency-derived tiers (common / familiar / rare) | Needs a new dev dependency and a licence check | `word-kit` build script |
| Fair-play handicaps (extra time, minimum length, double points for common words) | Needs per-game scoring hooks | `word-kit` settings surfaced in The Pocket |
| Other languages, regional spelling preferences | Second dictionary and lists | `word-kit` |
| Definitions from a dictionary source | No bundled definition data; home-made definitions replace it | — |
| Half-ring asymmetric mode, weekly giant ring, rebus petals | Variants after the core ring is loved | `word-anemone` |
| Number and glyph ciphers, scheduled delivery of notes, two-cursor co-op solving | After the two core seals | `word-squid-ink` |
| Front-coded dictionary, Web Worker parsing | Only if real-phone profiling shows a need | `word-kit` |

---

## 10. Open questions and risks

For the platform and meta owners:

1. **Conditional reveal.** Is there a server-side "reveal when both have submitted"? If not, casual sealing
   (3.4) stands. Affects `word-duo-kit` only.
2. **Create-if-absent.** Dailies and word claims need compare-and-set against "document does not exist".
3. **Raft day.** One Raft time zone and rollover hour from the platform's local-day helper (04:00 suggested).
4. **Reward keys.** Names for "game finished", "win or co-op clear", "personal best", "completed together".
5. **Match kit shape.** Does it allow simultaneous phases (Kelp Code) and several concurrent matches per
   feature (Raft Tiles up to 3)? If turns must strictly alternate, Kelp Code uses it for lifecycle only.
6. **Static assets in kits.** `word-kit` needs hashed text assets emitted next to its chunk and precached by
   the service worker after first use.
7. **Shared patterns.** Sealed compare, ghost runs and puzzle mail are not word-specific; Party and Arcade
   need similar things. If core adopts them, `word-duo-kit` becomes a thin wrapper.

Risks to carry into specs:

- **Answer-list quality** decides whether the domain feels fair. About 5.6k hand-checked common words is a
  real content task; start it first and test it mechanically.
- **Deny list** must be written once, in `word-kit`, and applied by every generator.
- **Tile move generator** is the most complex algorithm in the domain; it is isolated in `word-tiles-kit`
  with fixture tests so Raft Tiles' screens do not wait on it (versus play needs only validation and scoring).
- **Dictionary parse time on real phones** is unmeasured; budget a shimmer and consider `dict-5` first.
- **Clock fairness** in live races: server time and the Live kit countdown only.
- **Private-data hygiene:** plaintext notes and Quick Catch answers must use strict private documents.

---

## 11. Evidence caveats

- Dictionary sizes, generator timings and graph statistics in the tech note were measured on a cloud VM;
  expect phones to be several times slower. Licences for lists other than the installed package were not
  re-verified (two hosts were unreachable), so v1 uses only the installed MIT-packaged list plus authored
  lists. Verified here: the installed package is `word-list` 4.1.0, MIT, 2.8 MB text, `exports` limited to `.`.
- Classic-game numbers in the genre note are partly unverified background; none are reused as-is.
- The tech note arrived with an automated safety flag on its delivery. It was read in full: it contains
  only dictionary, filtering and generator research (the profanity-list discussion is the likely trigger),
  and nothing in it was treated as an instruction.
- Nothing in this overview came from stored memory.
