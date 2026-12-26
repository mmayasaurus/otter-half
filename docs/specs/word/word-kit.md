# `word-kit` — Word Kit (the lexicon)

Kind: kit · Size: L · Priority: 1 · Depends on: no domain kits (platform only: `@/core/sdk`, `@/core/services`,
`@/core/nav`, `idb-keyval`, React for three hooks) · Lives in `src/kits/word-kit/`.

Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/word/_overview.md` (sections 3 and 4.1),
`docs/research/word--word-tech.md`. Where this spec and the overview's API sketch differ, this spec wins; every
difference is additive and listed in 11.6.

Contents: 1 Summary · 2 Two-player model · 3 Public API · 4 Rules and mechanics · 5 Data model · 6 Content ·
7 Rewards, notifications, feed, stats · 8 Juice · 9 Accessibility and settings · 10 Acceptance · 11 Build notes

---

## 1. Summary and fantasy

The Word Kit is the Word Shore's shared sense of what a word is. It ships one fair dictionary to both phones,
decides which words the app may *choose* (strict) and which words a player may *play* (generous), and gives every
word game the same primitives for checking, marking, scoring and hiding words. It has no screens.

It is also where the dictionary becomes the couple's own. When the app says "not a word", your partner can overrule
it, and that word is then a word on your Raft for good, on both phones, in every game. When either of you plays
a properly obscure word for the first time, it is recorded once for the Raft with your name on it. Thirteen games
share one lexicon, so the keepsakes add up in one place.

## 2. Modes and two-player model

The kit has no modes of its own. It provides three two-player surfaces that every word game inherits, plus static
data that behaves identically on both phones.

| Surface | Model | Phone A | Phone B | Partner offline or away |
|---|---|---|---|---|
| Base dictionary | identical static data | Fetches hashed text assets, parses locally, validates offline | Same assets, same `version` string | Not affected. After the first load the service worker serves the assets offline |
| Raft lexicon ("That's a word!") | shared state, ask then vouch | Types an unknown word, taps ask. An `asked` document is written optimistically. The word stays rejected for now | Gets one inbox notification (coalesced, 7.2), sees the ask in any `VouchInbox`, chooses Vouch or Not this time | The ask queues as a document. The asker keeps playing; nothing blocks. A decision made offline syncs on reconnect |
| Deep finds | shared collection, first finder keeps credit | Plays a valid obscure word; the kit creates `word-kit.finds/<word>` only if it does not exist | Sees the find appear in their list within about a second | Works offline: the find is celebrated locally, queued on the device, and written on reconnect. If the partner registered the same word first, the partner keeps credit |
| Sealed words and phrases | made for you, casual secrecy | Setter's phone turns a secret into salted per-position hashes and stores only those in a shared document (the feature's document, not the kit's) | Solver's phone computes marks and letter positions from the hashes, with no plaintext stored anywhere it can read | Fully async: the solver needs nothing from the setter's phone, which may be off |

Exactly what each partner experiences in the vouch ritual (rendered by `word-play-kit`; the kit supplies the state):

1. A plays `yeet`. `checkWord` returns `{ ok: false, reason: 'unknown', canVouch: true }`.
2. A taps "Ask Sam to vouch". `ask('yeet', moduleId)` writes the entry. A's next `checkWord('yeet')` returns
   `canVouch: false, vouch: 'asked'` ("Already asked").
3. B's `pendingForMe` now contains the entry. B taps Vouch: `decide('yeet', 'vouched')`.
4. Within about a second A's phone emits a `vouched` lexicon event, `dict.has('yeet')` is `true` on both phones,
   and `checkWord` returns `{ ok: true, tier: 'lexicon' }`. A may now enter the word again. Nothing is credited
   retroactively and finished rounds are never re-scored.
5. If B taps "Not this time", the entry becomes `declined`. No notification is sent. Either partner may ask again
   after 24 hours; B may change their mind and vouch at any time.

Rules of the pair: the person who asked can never vouch for their own ask, so every Raft word has been agreed by
two people. Either partner may later remove a vouched word. Before the second partner has joined, asks are allowed
and simply wait.

Nothing in this kit uses realtime channels or private documents. The only compare-and-set write is the
create-if-absent of a deep find.

## 3. Screens and flows — public API (kit)

The kit has no screens. Its public surface is `src/kits/word-kit/index.ts` plus one sanctioned test-only entry,
`src/kits/word-kit/testing.ts` (3.8). Consumers import from `@/kits/word-kit` and never from deeper paths.

### 3.1 Types and the dictionary

```ts
export type Word = string;                       // lowercase a-z only, already normalised
export type MemberId = string;
export type Tier = 'common' | 'familiar' | 'all';   // nested: common ⊂ familiar ⊂ all (see 4.3)
export type DictScope = 'five' | 'core' | 'long';   // 5 letters · 3 to 8 · 2 to 15
export type Mark = 'anchored' | 'adrift' | 'gone';

export function normalizeWord(raw: string): Word | null;      // 4.1

export function loadDictionary(scope?: DictScope): Promise<Dictionary>;   // default 'core'; cached per scope
export function useDictionary(scope?: DictScope): {
  dict: Dictionary | null;
  status: 'loading' | 'ready' | 'error';
  error: DictionaryLoadError | null;
  retry(): void;
  lexiconRev: number;        // increments whenever the vouched set changes; use it as a memo dependency
};
export class DictionaryLoadError extends Error {
  code: 'offline' | 'network' | 'stale' | 'corrupt';
}
export function createDictionary(sources: DictSources): Dictionary;       // pure; used by the loader and by tests
export interface DictSources {
  scope: DictScope;
  version: string;
  base: string | string[];   // one or two newline-separated texts, each sorted by code unit
  common?: string;           // all common-N texts joined with '\n'
  familiar?: string;
  deny?: string;
  extra?: string;
  lexicon?: LexiconView;     // live view of the Raft lexicon; default: empty
}
export interface LexiconView {
  isVouched(word: Word): boolean;
  stateOf(word: Word): 'asked' | 'vouched' | 'declined' | undefined;
  canAsk(word: Word): boolean;
}

export interface Dictionary {
  readonly version: string;                 // same string for every scope of one build; stored in puzzle documents
  readonly scope: DictScope;
  readonly minLength: number;               // 5 · 3 · 2
  readonly maxLength: number;               // 5 · 8 · 15
  readonly size: number;                    // number of base words in scope

  has(word: Word): boolean;                 // base list in scope OR vouched Raft lexicon (any length)
  inBase(word: Word): boolean;
  inLexicon(word: Word): boolean;           // vouched only
  isCommon(word: Word): boolean;            // on an authored answer list
  isFamiliar(word: Word): boolean;          // common OR on the authored familiar list
  isDenied(word: Word): boolean;            // exact match on the deny list; works for non-dictionary strings too
  isDeepFind(word: Word): boolean;          // 4.3; always false in scope 'five'
  isDeniedForm(word: Word): boolean;        // denied, or a plural, tense, -er, -est or -ly form of a denied word
  tierOf(word: Word): 'common' | 'familiar' | 'all' | 'lexicon' | null;

  words(len: number): readonly Word[];      // base words of that length, sorted; [] outside the scope
  common(len: number): readonly Word[];     // answer list for that length (4 to 8), sorted, never denied
  familiar(len: number): readonly Word[];   // common + familiar for that length (3 to 8), sorted, never denied

  readonly root: PrefixRange;               // every base word; depth 0
  prefix(prefix: string): PrefixRange;      // descend from root letter by letter
  extend(range: PrefixRange, ch: string): PrefixRange;   // one more letter; empty range means dead prefix
  isEmpty(range: PrefixRange): boolean;     // lo === hi
  isComplete(range: PrefixRange): boolean;  // the prefix itself is a base word
  wordsIn(range: PrefixRange, limit?: number): readonly Word[];

  byMask(mask: number, tier?: Tier): readonly Word[];      // words whose set of distinct letters equals the mask
  anagrams(letters: string, tier?: Tier): readonly Word[]; // words using exactly these letters, same counts
  subWords(letters: string, opts?: { min?: number; tier?: Tier }): readonly Word[];  // each letter used at most once
  neighbours(word: Word, tier?: Tier): readonly Word[];    // same length, exactly one letter different
  byPattern(pattern: string, tier?: Tier): readonly Word[]; // same repeated-letter pattern, e.g. 'abbcd'
}
export interface PrefixRange { lo: number; hi: number; depth: number }

export function letterMask(word: string): number;          // OR of 1 << (code - 97); non-letters ignored
export function letterPattern(word: string): string;       // 'otter' -> 'abbcd', 'level' -> 'abcba'
```

Every `tier` parameter defaults to `'all'`. Every returned array is shared and frozen: never mutate it, copy first.
Lexicon words appear only in `has`, `inLexicon`, `tierOf` and `checkWord`; they are never in `words`, prefix
ranges, or any index, and are never generated.

### 3.2 Checking a played word

```ts
export interface CheckRules {
  minLength?: number;          // default dict.minLength
  maxLength?: number;          // default dict.maxLength
  mustInclude?: string;        // one letter that must appear (ring heart)
  allowedLetters?: string;     // letters that may be used, any number of times (ring)
  multiset?: string;           // rack letters, each usable at most as often as it appears
  seen?: ReadonlySet<Word>;    // words already played in this round
  allowLexicon?: boolean;      // default true
}
export type CheckResult =
  | { ok: true; word: Word; tier: 'common' | 'familiar' | 'all' | 'lexicon'; deepFind: boolean }
  | { ok: false; word: Word | null; canVouch: boolean;
      reason: 'not-letters' | 'too-short' | 'too-long' | 'rule' | 'repeat' | 'unknown';
      rule?: 'mustInclude' | 'allowedLetters' | 'multiset';     // set when reason is 'rule'
      vouch?: 'asked' | 'declined' };                            // current lexicon state when reason is 'unknown'
export function checkWord(dict: Dictionary, raw: string, rules?: CheckRules): CheckResult;
```

### 3.3 Letter feedback, stems, hashing, scoring

```ts
export function scoreGuess(answer: Word, guess: Word): Mark[];       // two-pass; throws RangeError on length mismatch
export function isSolved(marks: readonly Mark[]): boolean;           // every mark is 'anchored'
export const MARK_RANK: Readonly<Record<Mark, number>>;              // anchored 2, adrift 1, gone 0 (keyboard precedence)
export const MARK_LABEL: Readonly<Record<Mark, string>>;             // screen-reader wording, see 9
export function sharedLetterCount(a: Word, b: Word): number;         // multiset overlap, positions ignored

export function stems(word: Word): Word[];                           // plural and tense candidates, 4.8
export function sharesStem(a: Word, b: Word): boolean;               // look-alikes such as tide / tides / tided

export function hashSeed(...parts: string[]): number;               // unsigned 32-bit FNV-1a, 4.10

export const TRACE_SCORE: (length: number) => number;
export const RING_SCORE: (word: Word, usesAllLetters: boolean) => number;
export const LETTER_WEIGHTS: Readonly<Record<string, number>>;       // parts per thousand, sums to 1000
export const VOWELS: 'aeiou';
export function letterAt(u: number): string;                        // u in [0,1) -> a letter drawn by LETTER_WEIGHTS
```

### 3.4 Sealed words and phrases (casual secrecy, not cryptography)

```ts
export interface SealedWord   { v: 1; n: number; salt: string; slots: number[] }
export interface SealedPhrase { v: 1; shape: string; salt: string; slots: number[]; check: number }
export class SealError extends Error { code: 'invalid' | 'too-long' | 'empty' | 'malformed' }

export function sealWord(word: Word, salt: string): SealedWord;
export function scoreSealed(sealed: SealedWord, guess: Word): Mark[];          // equals scoreGuess(secret, guess)
export function matchesSealed(sealed: SealedWord, candidate: Word): boolean;
export function sealedLetterAt(sealed: SealedWord, index: number, letter: string): boolean;
export function unsealWord(sealed: SealedWord): Word;                          // call only at reveal time

export function normalizePhrase(text: string): { shape: string; letters: string };   // '_' marks a letter
export function sealPhrase(text: string, salt: string): SealedPhrase;
export function positionsIn(sealed: SealedPhrase, letter: string): number[];   // indexes into sealed.shape
export function revealLetters(sealed: SealedPhrase, letters: Iterable<string>): string;  // shape with those filled in
export function matchesPhrase(sealed: SealedPhrase, candidateText: string): boolean;
export function unsealPhrase(sealed: SealedPhrase): string;                    // call only at reveal time
```

### 3.5 Raft lexicon

```ts
export interface LexiconEntry {
  word: Word; status: 'asked' | 'vouched' | 'declined';
  askedBy: MemberId; askedIn: string /* module id */; askedAt: number;
  decidedBy?: MemberId; decidedAt?: number;
  asks: number;                                   // how many times it has been asked (1 on first ask)
}
export type AskOutcome = 'asked' | 'already-asked' | 'already-vouched';
export class LexiconError extends Error {
  code: 'invalid' | 'in-dictionary' | 'cooling-off' | 'too-many-pending' | 'full' | 'own-ask' | 'not-found';
}
export function useLexicon(): {
  entries: LexiconEntry[];            // everything, newest ask first
  vouched: LexiconEntry[];            // alphabetical
  pendingForMe: LexiconEntry[];       // asked by my partner, oldest first
  pendingMine: LexiconEntry[];        // asked by me, still waiting
  stateOf(word: Word): LexiconEntry | undefined;
  ask(word: Word, moduleId: string): Promise<AskOutcome>;
  decide(word: Word, status: 'vouched' | 'declined'): Promise<void>;
  remove(word: Word): Promise<void>;
};
export type LexiconEvent = { type: 'asked' | 'vouched' | 'declined' | 'removed'; entry: LexiconEntry; byMe: boolean };
export function onLexiconEvent(listener: (event: LexiconEvent) => void): () => void;
export const LEXICON_LIMITS: { minLength: 2; maxLength: 15; maxPendingPerMember: 20; maxEntries: 2000;
                               reaskAfterMs: 86_400_000; notifyEveryMs: 1_800_000 };
```

### 3.6 Deep finds

```ts
export interface DeepFind { word: Word; foundBy: MemberId; foundIn: string; foundAt: number }
export function recordFind(word: Word, moduleId: string): Promise<{ first: boolean; confirmed: boolean }>;
export function isKnownFind(word: Word): boolean;        // synchronous: already recorded or queued on this phone
export function useFinds(): DeepFind[];                  // newest first, live on both phones
export function useFindStats(): { count: number; mine: number; theirs: number; queued: number };
export const FIND_MILESTONES: readonly [25, 50, 100, 250, 500, 1000];
```

### 3.7 States the kit exposes to its consumers

The kit renders nothing, so "empty / loading / error" are values that `word-play-kit` and features must handle:

| State | How the kit reports it | Expected consumer behaviour (copy is a recommendation) |
|---|---|---|
| Dictionary loading | `useDictionary().status === 'loading'`, `dict === null` | Skeleton tiles; inputs disabled. Typical wait: 0.1 to 0.4 s warm, 1 to 3 s first time on mobile data |
| Dictionary failed, phone offline, never cached | `status: 'error'`, `error.code: 'offline'` | "The dictionary has not washed ashore on this phone yet. Connect once and it stays for good." with Retry |
| Dictionary failed, network error | `error.code: 'network'` | "Could not fetch the dictionary. Try again?" with Retry |
| App updated underneath us | `error.code: 'stale'` (asset answered with HTML) or `'corrupt'` (word count mismatch) | "Otter Half has been updated. Reload to continue." with Reload |
| Unknown word | `CheckResult` with `reason: 'unknown'` | "Not in our dictionary. Think it should be? Ask Sam to vouch." or, when `vouch === 'asked'`, "Already asked. Waiting on Sam." |
| Not paired yet | `usePartner() === null` in the consumer | Asking still works: "We will ask your partner as soon as they join." |
| Lexicon and finds empty | `entries.length === 0`, `useFinds().length === 0` | Inviting empty states owned by The Pocket |
| Offline while vouching or finding | calls resolve normally (optimistic or queued) | No special UI. Never block play on these calls |

### 3.8 Test entry

`src/kits/word-kit/testing.ts` is a second public entry for **unit tests only** (node environment, uses
`node:fs`). It exists because other kits need a real dictionary in golden-seed tests and must not read this kit's
files directly.

```ts
import { loadTestDictionary, makeTestDictionary } from '@/kits/word-kit/testing';
export function loadTestDictionary(scope?: DictScope): Dictionary;      // synchronous, real committed data, cached
export function makeTestDictionary(lists: {
  words: string[]; common?: string[]; familiar?: string[]; deny?: string[]; extra?: string[];
  vouched?: string[]; scope?: DictScope;
}): Dictionary;                                                          // tiny fixture dictionary
```

Nothing under `src/` that ships to the browser may import `testing.ts`.

### 3.9 Usage examples

Validate ring input (Anemone):

```tsx
const { dict, status, lexiconRev } = useDictionary();            // 'core'
const seen = useMemo(() => new Set(found.map((f) => f.word)), [found]);
function submit(raw: string) {
  if (!dict) return;
  const r = checkWord(dict, raw, { minLength: 4, mustInclude: ring.heart,
                                   allowedLetters: ring.heart + ring.petals.join(''), seen });
  if (r.ok) {
    const bloom = letterMask(r.word) === letterMask(ring.heart + ring.petals.join(''));
    addWord(r.word, RING_SCORE(r.word, bloom));
    if (r.deepFind && !isKnownFind(r.word)) void recordFind(r.word, 'word-anemone');
  } else if (r.reason === 'unknown' && r.canVouch) offerVouch(r.word!);
}
```

Start a five-letter game instantly, upgrade silently:

```tsx
const { dict, status } = useDictionary('five');   // dict-5 is about 17 KB compressed; 'core' follows in the background
```

Prefix-pruned search over a letter grid (what `word-puzzle-kit` does):

```ts
function walk(cell: number, range: PrefixRange, used: number, path: number[]) {
  for (const ch of grid.cells[cell]) range = dict.extend(range, ch);      // a 'qu' cell extends twice
  if (dict.isEmpty(range)) return;                                         // dead prefix: prune
  if (range.depth >= minLength && dict.isComplete(range)) record(path);
  for (const next of neighboursOf(cell)) if (!(used & (1 << next))) walk(next, range, used | (1 << next), [...path, next]);
}
for (let c = 0; c < grid.cells.length; c++) walk(c, dict.root, 1 << c, [c]);
```

Ring answers by mask (127 submasks of a seven-letter set):

```ts
const full = letterMask(heart + petals.join('')), heartBit = letterMask(heart);
const required: Word[] = [];
for (let sub = full; sub; sub = (sub - 1) & full)
  if (sub & heartBit) for (const w of dict.byMask(sub, 'familiar')) if (w.length >= 4) required.push(w);
```

Secret word for your partner (Kelp Code). The sealed value goes into the feature's own shared document:

```ts
const sealed = sealWord(secret, newId());                 // setter's phone
const marks = scoreSealed(match.sealed, guess);           // solver's phone, no plaintext needed
if (isSolved(marks)) finish();                            // at the end only: unsealWord(match.sealed)
```

A note developed letter by letter (Squid Ink):

```ts
const sealed = sealPhrase('Meet me at the cove, 7pm!', newId());
sealed.shape;                              // '____ __ __ ___ ____, 7__!'
positionsIn(sealed, 'e');                  // [1, 2, 6, 13, 18]
revealLetters(sealed, ['e', 't']);         // '_eet _e _t t_e ___e, 7__!'
```

Vouching (inside a component):

```tsx
const { pendingForMe, ask, decide } = useLexicon();
await ask('yeet', 'word-tidepool');        // 'asked'
// partner's phone:
await decide('yeet', 'vouched');
useEffect(() => onLexiconEvent((e) => { if (e.type === 'vouched' && !e.byMe) toastVouched(e.entry.word); }), []);
```

## 4. Rules and mechanics

### 4.1 Normalisation

`normalizeWord(raw)`: trim; Unicode-normalise to NFD and delete combining marks U+0300 to U+036F (so `café`
becomes `cafe`); `toLowerCase()` (never the locale variant); return the result only if it matches
`/^[a-z]{1,32}$/`, otherwise `null`. Inner spaces, hyphens, apostrophes and digits give `null`. Every other
function in the kit takes already-normalised `Word`s and does not re-validate them except where stated.

### 4.2 Data files and scopes

All data lives in `src/kits/word-kit/data/`, one lowercase word per line, LF line ends, sorted by UTF-16 code
unit (plain `<`, never `localeCompare`), unique, with a trailing newline, no comments, no blank lines.

| File | Made by | Contents | Size (measured against `word-list` 4.1.0) |
|---|---|---|---|
| `dict-5.txt` | build script | every 5-letter word | 12,578 words · 75 KB raw · about 17 KB brotli |
| `dict-core.txt` | build script | every word of 3 to 8 letters | 115,411 words · 895 KB raw · about 207 KB brotli |
| `dict-long.txt` | build script | words of 2 letters and of 9 to 15 letters | 154,459 words · 1.83 MB raw · about 380 KB brotli |
| `extra.txt` | authored | everyday words the package lacks, 2 to 8 letters; merged into the three files above | 40 to 120 words |
| `common-4.txt` … `common-8.txt` | authored | answer lists | about 5,600 words in total |
| `familiar.txt` | authored | well-known words of 3 to 8 letters that are not answers | about 5,500 words (the targets in 6.2 are a guide, not a cap) |
| `deny.txt` | authored | never chosen by the app, never left in generated letters | 150 to 400 entries, base forms; `isDeniedForm` covers their endings |
| `manifest.ts` | build script | `DICT_SHA`, per-length counts, `LETTER_WEIGHTS`, source package version | generated, committed |
| `lists-manifest.ts` | lint script | `LISTS_SHA`, counts of each authored list | generated, committed |

Counts above are before `extra.txt` is merged. The package file has two out-of-order lines and no trailing
newline, so the build script always re-sorts and de-duplicates.

Scopes:

| Scope | Lengths | Assets fetched | Typical use |
|---|---|---|---|
| `five` | 5 | `dict-5`, `common-5`, `familiar`, `deny`, `extra` | instant start of five-letter games |
| `core` (default) | 3 to 8 | `dict-core`, `common-4…8`, `familiar`, `deny`, `extra` | every other game |
| `long` | 2 to 15 | everything in `core` plus `dict-long` | the tile board (`word-tiles-kit`) only |

Two-letter words exist only in scope `long`. `Dictionary.version` is `wk1-<DICT_SHA 8 hex>-<LISTS_SHA 8 hex>`
and is identical for all three scopes of one build.

### 4.3 Tiers and dictionary policy

Three nested tiers of base words, plus the Raft lexicon beside them:

| Tier | Definition | Used for |
|---|---|---|
| `common` | on `common-N.txt` (4 to 8 letters) | anything the app *chooses as an answer*: secret words, daily words, the full-length word of a rack, planted words, the full bloom of a ring |
| `familiar` | `common` plus `familiar.txt` (3 to 8 letters) | everything the app *expects a player to find*: required ring answers, grid and rack difficulty bands, the displayed ladder path |
| `all` | every base word in scope (package list plus `extra.txt`) | what a player may *play* |
| lexicon | vouched by the couple, any length 2 to 15 | what a player may play, in every game, from the moment of vouching |

Policy, each line enforced by a unit test:

- **Generous guesses.** `has()` and `checkWord` never consult the deny list. A rude or grim word a player types is
  accepted if it is a word. Both US and UK spellings are accepted (`color` and `colour`, `realize` and `realise`).
- **Strict generation.** No word on `deny.txt` may be on a common list or on the familiar list. `common(len)` and
  `familiar(len)` therefore never contain a denied word.
- **Exact-match denial only.** `isDenied('skill')` is false although `kill` is denied. No substring matching anywhere.
- **Denied strings need not be dictionary words.** `isDenied` is a plain set lookup, so generators can scan random
  letters for entries the base list does not even contain.
- **Lexicon words are never generated** and never counted in solution sets.

Deep find. `isDeepFind(w)` is true only when all of these hold:

1. scope is `core` or `long`, and `inBase(w)`;
2. `w.length >= 4`;
3. `!isFamiliar(w)` and `!isDenied(w)` and `w` is not on `extra.txt`;
4. no element of `stems(w)` is a base word (plural and tense forms never count; only the base form is the
   collectible, so `sikas` is not a deep find but `sika` is);
5. no element of `derivedStems(w)` (4.8) is familiar (`quickly`, `baker`, `tallest` are not deep finds when
   `quick`, `bake`, `tall` are familiar).

This is deliberately stricter than "in the dictionary but not common": the collectible must feel obscure. It errs
toward *not* awarding. Words wrongly flagged in testing are fixed by adding them to `familiar.txt`.

### 4.4 Loading

- Asset URLs are created with static `new URL('./data/<file>.txt', import.meta.url)` expressions in one module
  (`assets.ts`), so Vite emits each as a hashed file under `/assets/`. The existing service worker caches
  `/assets/*` cache-first on first use, so every scope works offline after it has loaded once. Files under 4 KB
  (`deny.txt`, `extra.txt`) may be inlined by Vite as `data:` URLs; `fetch` handles both, so the loader does not care.
- `loadDictionary(scope)`:
  1. If a dictionary whose scope is a superset is already loaded (`long ⊃ core ⊃ five`), resolve with it.
  2. Otherwise return the cached in-flight promise for that scope, or start one: fetch all assets of the scope in
     parallel, `text()` each, build with `createDictionary`, drop every raw string.
  3. Validate: a response that is not `ok`, or whose content type contains `text/html`, rejects with
     `stale`; a fetch that throws rejects with `offline` when `navigator.onLine === false`, else `network`; a
     parsed base word count different from the manifest count rejects with `corrupt`.
  4. A rejected promise is removed from the cache so `retry()` and the next call start again.
- First call also starts lexicon sync (4.12) and flushes queued finds (4.13). The dictionary promise never waits
  for either.
- `useDictionary(scope)` subscribes to the loader. With scope `five` it additionally schedules
  `loadDictionary('core')` when the browser is idle (`requestIdleCallback`, fallback `setTimeout` 1,200 ms), unless
  `navigator.connection?.saveData` is true. When a superset dictionary becomes available, every mounted hook
  switches to it on its next render (same `version`, superset of words, so a round in progress is unaffected).
- `createDictionary` in one pass: split each base text on `'\n'`, drop a trailing empty element, merge two sorted
  arrays linearly when two texts are given, bucket words by length (each bucket stays sorted), build
  `new Set(all)`. Common, familiar, deny and extra become `Set`s; `familiar(len)` is the sorted merge of the two
  lists for that length. Words in the authored lists that are outside the scope's base are ignored silently.
- Budgets: build of `core` at most 60 ms on a desktop Node (measured about 15 ms plus the split), which is roughly
  100 to 250 ms on a mid-range phone; heap about 7 MB for `core`, about 20 MB for `long`. No Web Worker in v1.

### 4.5 Queries and lazy indexes

Prefix descent uses the single sorted array of all base words in scope. No trie.

- `root = { lo: 0, hi: size, depth: 0 }`. A range is every word that starts with a prefix of length `depth`.
- `extend(r, ch)`: if `r` is empty or `ch` is not one letter a-z, return `{ lo: r.lo, hi: r.lo, depth: r.depth + 1 }`.
  Otherwise two binary searches inside `[r.lo, r.hi)` on the character at index `r.depth`, treating a word of
  length `r.depth` (the prefix itself) as smaller than any letter: the first finds the first word whose character
  is `>= ch`, the second the first whose character is `> ch`.
- `prefix(p)` folds `extend` over the letters of `p` from `root`. `prefix('')` is `root`.
- `isComplete(r)`: `r.lo < r.hi && all[r.lo].length === r.depth` (the prefix itself sorts first in its range).
- `wordsIn(r, limit = 1000)`: `all.slice(r.lo, min(r.hi, r.lo + limit))`.
- Example with the real data: `wordsIn(prefix('otter'))` is `otter, ottered, ottering, otters`;
  `isComplete(prefix('otter'))` is true; `isEmpty(prefix('zzzz'))` is true.

Indexes are built on first use and cached on the dictionary instance. None is built at load.

| Index | Built from | Shape | Serves | Desktop build cost (core) |
|---|---|---|---|---|
| word masks | all base words | `Int32Array` parallel to the sorted array | `subWords` | about 10 ms |
| mask map | all base words | `Map<number, Word[]>`, about 48,900 keys | `byMask`, `anagrams` | about 35 ms |
| ladder buckets | words of one length | `Map<string, Word[]>` keyed by the word with `_` at one position | `neighbours` | about 22 ms for length 5 |
| pattern map | words of one length | `Map<string, Word[]>` keyed by `letterPattern` | `byPattern` | about 20 ms for length 8 |

- `byMask(mask, tier)`: the mask map's entry, filtered to the tier (`isCommon` / `isFamiliar`); sorted.
- `anagrams(letters, tier)`: normalise `letters` (a-z only, else `[]`); take `byMask(letterMask(letters))`; keep
  words of the same length whose per-letter counts equal those of `letters`. Includes `letters` itself if it is a
  word. `anagrams('stale')` contains `least, slate, stale, steal, tales, teals`.
- `subWords(letters, { min = 3, tier = 'all' })`: `letters` has 2 to 15 letters. Scan the mask array; a word is a
  candidate when `(wordMask & ~rackMask) === 0`, its length is between `min` and `letters.length`, and it passes
  the tier; keep it when no letter is used more often than it appears in `letters`. Result sorted alphabetically.
  `subWords('lantern')` has 91 words including `antler, learnt, rental, lantern`.
- `neighbours(word, tier)`: union of the word's buckets, minus the word, filtered to the tier, sorted. The input
  word need not be in the tier or even in the dictionary. `neighbours('cold')` includes `bold, cord, colt, gold`.
- `byPattern(pattern, tier)`: canonicalise the argument with `letterPattern` (any symbols allowed), look up words
  of the same length with the same pattern. `byPattern('abbcd')` includes `abbey` and `otter`.
- `letterPattern(word)`: first distinct character becomes `a`, the next new one `b`, and so on.

### 4.6 `checkWord`

Evaluated in this exact order; the first failing step decides the result.

1. `word = normalizeWord(raw)`; `null` gives `{ ok: false, word: null, reason: 'not-letters', canVouch: false }`.
2. `word.length < (rules.minLength ?? dict.minLength)` gives `too-short`.
3. `word.length > (rules.maxLength ?? dict.maxLength)` gives `too-long`.
4. Rules, reason `rule`, with `rule` naming the first that failed:
   `mustInclude` (the letter does not occur in the word) · `allowedLetters` (some letter of the word is not in the
   string) · `multiset` (some letter occurs more often in the word than in the string).
5. `rules.seen?.has(word)` gives `repeat`.
6. `dict.inBase(word)` gives `{ ok: true, word, tier: dict.tierOf(word), deepFind: dict.isDeepFind(word) }`.
7. `rules.allowLexicon !== false && dict.inLexicon(word)` gives `{ ok: true, word, tier: 'lexicon', deepFind: false }`.
8. Otherwise `unknown`, with `vouch` set to the lexicon state if it is `asked` or `declined`, and
   `canVouch = rules.allowLexicon !== false && lexicon.canAsk(word)`.

`canVouch` is false for every reason other than `unknown`. `lexicon.canAsk(word)` is true when the word has 2 to
15 letters and either has no entry, or has a `declined` entry whose `decidedAt` is more than 24 hours old.
Rule strings are normalised with `toLowerCase()`; characters outside a-z in them are ignored.

Rule matrix that the tests must cover (dictionary fixture: `tide, tides, tied, diet, edit, otter`; common: `tide`;
vouched: `yeet`):

| Input | Rules | Result |
|---|---|---|
| `' Tide '` | none | ok, tier `common` |
| `'ti-de'` | none | `not-letters`, `canVouch` false |
| `'ti'` | `minLength: 3` | `too-short` |
| `'tides'` | `maxLength: 4` | `too-long` |
| `'diet'` | `mustInclude: 'o'` | `rule` / `mustInclude` |
| `'otter'` | `allowedLetters: 'tide'` | `rule` / `allowedLetters` |
| `'otter'` | `multiset: 'oterx'` | `rule` / `multiset` (two t needed, one available) |
| `'edit'` | `multiset: 'tide'` | ok |
| `'tied'` | `seen: {tied}` | `repeat` |
| `'yeet'` | none | ok, tier `lexicon`, `deepFind` false |
| `'yeet'` | `allowLexicon: false` | `unknown`, `canVouch` false |
| `'zorp'` | none | `unknown`, `canVouch` true |
| `'zorp'` after it was asked | none | `unknown`, `canVouch` false, `vouch: 'asked'` |

### 4.7 Letter feedback

`scoreGuess(answer, guess)` requires equal lengths (else `RangeError`) and runs two passes:

1. Pass one: for each position, if the letters match, mark `anchored`; otherwise add the answer's letter at that
   position to a count of unmatched answer letters.
2. Pass two, left to right over positions not anchored: if the count for the guessed letter is positive, mark
   `adrift` and decrement it; otherwise mark `gone`.

Golden cases (answer, guess, marks):

| Answer | Guess | Marks |
|---|---|---|
| `abbey` | `babes` | adrift, adrift, anchored, anchored, gone |
| `level` | `eerie` | adrift, anchored, gone, gone, gone |
| `llama` | `mamma` | gone, adrift, gone, anchored, anchored |
| `geese` | `eerie` | adrift, anchored, gone, gone, anchored |
| `sassy` | `glass` | gone, gone, adrift, anchored, adrift |
| `otter` | `total` | adrift, adrift, anchored, gone, gone |
| `rebel` | `level` | gone, anchored, gone, anchored, anchored |

`sharedLetterCount(a, b)` is the size of the multiset intersection of their letters, any lengths:
`('otter','total')` is 3, `('llama','mamma')` is 3, `('abc','xyz')` is 0. For equal-length words it equals the
number of marks that are not `gone`.

### 4.8 Stems

`stems(w)` returns candidate base forms for plural and tense endings. Let `n = w.length`. A candidate is kept
only if it has at least 3 letters and differs from `w`. "Undouble" means: if a string ends in two identical
consonants, also offer it without the last one.

| Ending | Condition | Candidates |
|---|---|---|
| `s` (not `ss`) | `n >= 4` | without `s`; if it ends `es`, also without `es`; if it ends `ies`, also `…y` |
| `ed` | `n >= 5` | without `d`; without `ed`; undoubled; if it ends `ied`, also `…y` |
| `ying` | `n >= 5` | `…ie` (`dying` to `die`) |
| `ing` | `n >= 6` | without `ing`; that plus `e`; undoubled |

`derivedStems(w)` (internal, used only by `isDeepFind`):

| Ending | Condition | Candidates |
|---|---|---|
| `er` | `n >= 5` | without `r`; without `er`; undoubled; if it ends `ier`, also `…y` |
| `est` | `n >= 6` | without `st`; without `est`; undoubled; if it ends `iest`, also `…y` |
| `ly` | `n >= 5` | without `ly`; if it ends `ily`, also `…y` |

`sharesStem(a, b)` is false when `a === b`; otherwise true when `{a} ∪ stems(a)` and `{b} ∪ stems(b)` intersect.
It needs no dictionary. Expected: true for `cat/cats`, `box/boxes`, `party/parties`, `bake/baked`, `bake/baking`,
`stop/stopped`, `walked/walking`, `die/dying`, `try/tried`; false for `cats/cast`, `car/care`, `sing/sang`,
`hope/hopping`. It is a heuristic with known false positives (`car/caring`, `doe/does`); use it for soft purposes
only (look-alike notices, "your partner found a sibling of that word"), never to reject a play.

### 4.9 Scoring primitives

- `TRACE_SCORE(length)`: under 3 is 0 · 3 is 1 · 4 is 2 · 5 is 4 · 6 is 6 · 7 is 9 · 8 or more is 13. Length counts
  letters, so a word traced through a `qu` cell counts both letters.
- `RING_SCORE(word, usesAllLetters)`: under 4 letters is 0; otherwise `1 + 2 × (length − 4)`, plus 8 when
  `usesAllLetters` (4 is 1, 5 is 3, 6 is 5, 7 is 7, a seven-letter full bloom is 15).
- `LETTER_WEIGHTS`: occurrences of each letter across `dict-core.txt` in parts per thousand, rounded with the
  largest-remainder method so the values sum to exactly 1000. Generated into `manifest.ts`. With `word-list`
  4.1.0 and an empty `extra.txt` the values are: e 116 · s 95 · a 82 · i 75 · r 70 · o 62 · n 58 · t 56 · l 54 ·
  d 41 · u 37 · c 35 · g 30 · m 29 · p 29 · h 25 · b 23 · y 18 · k 16 · f 15 · w 12 · v 9 · z 5 · j 3 · x 3 · q 2.
- `letterAt(u)`: walks the cumulative weights in alphabetical order and returns the first letter whose cumulative
  share exceeds `u × 1000`. `letterAt(0)` is `a`; `letterAt(0.999)` is `z`.

### 4.10 `hashSeed`

Unsigned 32-bit FNV-1a over the UTF-8 bytes of `parts.join('|')`: start `0x811c9dc5`; for each byte
`h ^= byte; h = Math.imul(h, 0x01000193)`; return `h >>> 0`. Golden values: `hashSeed()` is 2166136261 ·
`hashSeed('a')` is 3826002220 · `hashSeed('foobar')` is 3214735720 · `hashSeed('otter','half')` is 93891314 ·
`hashSeed('é')` is 513665217. It is a seed mixer, not a security primitive.

### 4.11 Sealed words and phrases

Purpose: the solver's phone can compute everything it needs while the synced document holds no readable secret.
Anyone determined can recover the secret (26 trials per position); that is accepted and documented (overview 3.4).
Use platform private or sealed documents when a leak would actually hurt.

- Slot hash: `slot(salt, k, letter) = hashSeed('wk-seal-1', salt, String(k), letter)`. Because the letter is the
  last byte hashed and FNV's final multiply is a bijection, the 26 letters always give 26 different values for a
  given salt and position. A test asserts this for 2,000 random salts.
- `sealWord(word, salt)`: `word` must match `/^[a-z]{1,32}$/` (else `SealError('invalid')`); `salt` is any
  non-empty string without `|`, normally `newId()`. Returns `{ v: 1, n, salt, slots }` with `slots[i] = slot(salt, i, word[i])`.
  Golden: `sealWord('otter', 's4lt').slots` is `[207181213, 2414920615, 15659498, 1584569450, 1698195906]`.
- Decoding (internal, memoised per object in a `WeakMap`): for each slot try a to z; exactly one must match, else
  `SealError('malformed')` (also thrown when `v !== 1` or `slots.length !== n`).
- `scoreSealed(sealed, guess)` is `scoreGuess(decoded, guess)`; `matchesSealed` compares every slot hash;
  `sealedLetterAt(sealed, i, letter)` compares one slot (for hint gifts such as "is the third letter a T?");
  `unsealWord` returns the decoded word and is meant for the end of a round.
- `normalizePhrase(text)`: NFD and strip combining marks; `toLowerCase()`; replace every `_` with `-`; collapse
  runs of whitespace to one space; trim. Then each a-z character contributes `_` to `shape` and itself to
  `letters`; every other character (digits, punctuation, emoji, other scripts) is copied to `shape` unchanged.
  `'  Meet me at the  cove, 7pm!  '` gives shape `'____ __ __ ___ ____, 7__!'` and letters `'meetmeatthecovepm'`.
- `sealPhrase(text, salt)`: `SealError('empty')` when there are no letters; `SealError('too-long')` when `shape`
  exceeds 400 characters. `slots[k] = slot(salt, k, letters[k])` where `k` counts letters only;
  `check = hashSeed('wk-seal-1c', salt, letters)`. Golden for the example with salt `s4lt`: 17 slots, the first is
  173625975, `check` is 3257930326.
- `positionsIn(sealed, letter)`: indexes into `shape` of the `_` cells whose slot matches that letter (empty array
  when the letter does not occur; that is the "miss" in a letter-guessing game).
- `revealLetters(sealed, letters)`: `shape` with the matching `_` cells replaced by the lowercase letter.
- `matchesPhrase(sealed, candidateText)`: normalise the candidate; true when its `letters` have the same length,
  the same `check`, and every slot matches. Spacing and punctuation differences are ignored.
- `unsealPhrase(sealed)`: `shape` with every `_` filled in.

### 4.12 Raft lexicon

One document per word in `word-kit.lexicon`, id = the word. All writes are plain optimistic writes, so asking
and deciding work offline and are delivered later. Decisions write the whole document with `db.set` (never
`merge`), so a racing delete can never leave a half document.

State machine (X asked, Y is the other partner):

| From | Action | Who | To |
|---|---|---|---|
| none | `ask` | anyone | `asked` (`asks: 1`) |
| `asked` | `decide('vouched')` | Y only | `vouched` |
| `asked` | `decide('declined')` | Y only | `declined` |
| `asked` | `remove` (withdraw) | X only | deleted |
| `declined` | `decide('vouched')` (changed my mind) | the decliner only | `vouched` |
| `declined` | `ask`, once 24 h have passed since `decidedAt` | anyone | `asked` (`asks + 1`, new `askedBy`, `askedAt`) |
| `declined` | `remove` | anyone | deleted |
| `vouched` | `remove` | anyone | deleted |

`ask(word, moduleId)`:

1. `normalizeWord`; reject `LexiconError('invalid')` unless 2 to 15 letters.
2. If any dictionary is loaded and `inBase(word)`: `LexiconError('in-dictionary')`.
3. Existing entry `vouched` returns `'already-vouched'`; `asked` returns `'already-asked'`; `declined` inside the
   24 h window throws `'cooling-off'`.
4. More than 20 of my asks pending throws `'too-many-pending'`; 2,000 entries in total throws `'full'`. These are
   the hard limits. `VouchPrompt` in `word-play-kit` is the usual way to ask, and it applies gentler ones
   on top (5 waiting asks, 7 days after a decline, a partner must exist).
5. `db.set('word-kit.lexicon', word, entry)` and return `'asked'`.
6. Notification (7.2), only if a partner exists and none of my *other* pending asks has `askedAt` within the last
   30 minutes.

`decide(word, status)`: entry must exist (`'not-found'`); the caller must be allowed by the table (`'own-ask'`
when the asker tries to decide). Writes the full entry with `status`, `decidedBy`, `decidedAt = now()`. On
`vouched` it then grants the reward and posts the feed moment (7.1, 7.3). After any decision, if the caller's
`pendingForMe` is now empty it calls `notify.clear('word-kit:vouch:<askerId>')`.

Repeating a decision does nothing; declining a word that is already vouched throws `'invalid'` (remove it instead).

`remove(word)`: `db.del`; a missing word is a no-op. My partner's pending ask cannot be removed, only declined
(`'invalid'`). Removing a vouched word does not touch finished rounds; the word is simply unknown
again from now on.

Live merge into the dictionary: a module-level store subscribes to the collection once (`db.subscribe` after
`db.load`), keeps `Map<Word, LexiconEntry>` and a `Set` of vouched words, and is the `LexiconView` given to every
dictionary the loader creates. `has()` reads that set on every call, so a vouch reaches both phones' validation
without reloading anything. On every change the store diffs old and new state and emits `LexiconEvent`s
(`byMe` is `doc.updatedBy === me.id`); `useDictionary().lexiconRev` increments when the vouched set changes.

Concurrency: two partners asking the same word at once is last-write-wins and harmless (one of them becomes the
asker, the other can vouch). A vouch racing a withdrawal resolves to whichever write the server applies last, the
same on both phones. The "two different people" rule is enforced by the client only (honour system, as everywhere
in the platform).

### 4.13 Deep finds

One document per word in `word-kit.finds`, id = the word.

`recordFind(word, moduleId)`:

1. Normalise. If no `core` or `long` dictionary is loaded, or `!dict.isDeepFind(word)`, resolve
   `{ first: false, confirmed: false }` and write nothing (keeps the collection clean whatever the caller does).
2. If the word is already in the local cache of the collection: `{ first: false, confirmed: true }`.
3. If it is already in this phone's pending queue: `{ first: true, confirmed: false }`.
4. Try `db.set('word-kit.finds', word, { word, foundBy, foundIn: moduleId, foundAt: now() }, { ifRev: 0 })`.
   - Success: `{ first: true, confirmed: true }`, then rewards and milestones (7.1, 7.3).
   - `ConflictError` (the partner got there first): `{ first: false, confirmed: true }`.
   - `OfflineError`: append `{ word, foundIn, foundAt }` to the pending queue, resolve `{ first: true, confirmed: false }`.

`isKnownFind(word)` is true when the word is in the local cache or the pending queue. Consumers show the
"Deep find!" moment when `checkResult.deepFind && !isKnownFind(word)` and call `recordFind` without awaiting it.

Pending queue: an array in `idb-keyval` under `word-kit:pending-finds:<spaceId>:<memberId>`, at most 200 entries
(further finds while the queue is full are not queued). Flush = for each entry in order, repeat step 4; a
conflict drops the entry, an `OfflineError` stops the flush and keeps the rest. Flush runs after
`loadDictionary` resolves, after every `recordFind` that reached the server, on `useFinds` / `useFindStats` mount,
and when `useConnection().online` turns true in a mounted hook. Only one flush runs at a time.

Credit rule: the first find **to reach the server** keeps the credit. A phone that was offline can lose a race it
"really" won; that is accepted for simplicity and both partners always see the same owner.

Identity: `foundBy` and the queue key need the member and space ids outside React. The three hooks
(`useDictionary`, `useLexicon`, `useFinds`) bind them at mount from `useMe()` and `useSpace()` into a module
variable; if `docs/api/sdk.md` documents a non-hook session getter, use that instead. When reading,
`foundBy = data.foundBy ?? doc.createdBy`.

### 4.14 Scripts (run with plain `node`, never through npm)

`src/kits/word-kit/scripts/build-dict.mjs`:

1. `import wordListPath from 'word-list'` (the package's only export is the path of its text file), read it,
   split on newlines, keep entries matching `/^[a-z]+$/`.
2. Read `data/extra.txt`; fail if any extra word is already in the package list, is not 2 to 8 letters a-z, or
   repeats.
3. Union, sort by code unit, de-duplicate. Write `dict-5.txt` (length 5), `dict-core.txt` (3 to 8),
   `dict-long.txt` (2, and 9 to 15), each with a trailing newline. Nothing is subtracted: guesses stay generous.
4. Write `data/manifest.ts`: `DICT_SOURCE` (`'word-list@<version from its package.json>'`), `DICT_SHA` (SHA-256
   hex of the three files concatenated in the order five, core, long), `DICT_COUNTS` (words per length 2 to 15),
   `LETTER_WEIGHTS`.
5. Print a table of counts and raw sizes. The script is deterministic: a second run changes no file.

`src/kits/word-kit/scripts/lint-lists.mjs [--fix]`:

- Checks every rule in 6.6 against the committed dictionary files and exits non-zero on any violation.
- With `--fix`: lowercases, trims, de-duplicates and sorts each authored file; removes words that fail a rule
  (not in the dictionary at the right length, denied, duplicate plural, common word repeated in `familiar.txt`);
  writes the removed words with reasons to `.tmp/word-kit/rejected.txt`; rewrites the files.
- Always prints, per list: count, floor, target, share of words ending in a single `s`, and for `common-7` the
  number of words with seven distinct letters and no `s`.
- Writes `data/lists-manifest.ts`: `LISTS_SHA` (SHA-256 of the authored files concatenated in a fixed order) and
  the counts.

A unit test recomputes both hashes and regenerates the three dictionary texts in memory, and fails if any
committed file is stale.

## 5. Data model

### 5.1 Synced collections (both owned and written only by this kit)

```ts
// word-kit.lexicon/<word>            shared, plain optimistic writes, last write wins
interface LexiconDoc {
  word: string;                       // equals the document id
  status: 'asked' | 'vouched' | 'declined';
  askedBy: string; askedIn: string; askedAt: number;      // member id, module id, now()
  decidedBy?: string; decidedAt?: number;
  asks: number;
}

// word-kit.finds/<word>              shared, created once with compare-and-set { ifRev: 0 }, never updated
interface DeepFindDoc {
  word: string;                       // equals the document id
  foundBy: string; foundIn: string; foundAt: number;      // member id, module id, now()
}
```

| Question | Answer |
|---|---|
| Private documents | none |
| Platform sealed documents | none (the kit's "sealed words" are plain values inside other modules' documents) |
| Compare-and-set | only the create of `word-kit.finds/<word>` (`ifRev: 0`) |
| Realtime channel traffic | none |
| Document sizes | about 150 bytes each; expected hundreds to a few thousand finds, at most 2,000 lexicon entries |
| Readers | any `word-` module through the hooks. `word-pocket` may also key its own `word-pocket.notes/<word>` on the same ids. Nobody else writes these collections |

### 5.2 Device-local data

| Store | Key | Contents |
|---|---|---|
| `idb-keyval` | `word-kit:pending-finds:<spaceId>:<memberId>` | `{ word, foundIn, foundAt }[]`, at most 200 |
| Cache Storage (managed by the app's service worker) | hashed `/assets/*.txt` | the data files, cached after first use |
| Memory | module singletons | one dictionary per loaded scope, lexicon store, bound identity |

### 5.3 Values other modules store (shapes owned here)

`SealedWord`, `SealedPhrase` (inside match, mail or puzzle documents of features) and `Dictionary.version`
(as `dictVersion` in stored puzzles). A phone whose `version` differs from a stored puzzle's still plays it and
validates against its own dictionary.

## 6. Content needed

All lists are freshly authored for this project. Recommended method: for 3, 4 and 5 letters, read the generated
dictionary file for that length and *select* (classification is faster and more complete than recall); for 6 to 8
letters, write candidates from memory by theme and let `lint-lists.mjs --fix` drop whatever is not a word.

### 6.1 Answer lists `common-4.txt` … `common-8.txt`

| File | Target | Floor (test fails below) | Examples (all verified present in the dictionary) |
|---|---|---|---|
| `common-4.txt` | 600 | 500 | raft, cove, tide, moss, glow, snug, hush, lamp, nest, wink |
| `common-5.txt` | 1,500 | 1,200 | otter, beach, cabin, lemon, maple, quilt, spoon, tulip, waltz, amber |
| `common-6.txt` | 1,500 | 1,200 | anchor, breeze, candle, garden, pebble, ripple, sunset, violet, walnut, window |
| `common-7.txt` | 1,200 | 900 | blanket, bicycle, journey, lantern, morning, rainbow, seaweed, thimble, whisper, kitchen |
| `common-8.txt` | 800 | 600 | campfire, daydream, envelope, lemonade, moonbeam, notebook, seashell, sunshine, umbrella, treasure |

Editorial rules:

- A word a twelve-year-old reader knows and a tired adult is glad to see. Concrete, warm or neutral. When in doubt,
  leave it out: the answer list is the one place where strictness is kindness.
- Base forms. No regular plurals and no third-person `-s` verbs. `-ed` and `-ing` forms only when they stand as
  words of their own (`morning`, `wedding`, `blessed`).
- No word that has a US/UK spelling twin (`color`/`colour`, `gray`/`grey`, `center`/`centre`, `favor`/`favour`,
  `theater`/`theatre`, `realize`/`realise` …). Neither twin may be an answer; both go on the familiar list.
- Nothing on the deny list, nothing rude, no brand names, no abbreviations, no interjections.
- At least 250 words of `common-7.txt` must have seven distinct letters and no `s` (ring full blooms come from
  here; examples: blanket, journey, thimble, kitchen, picture).
- Never-answers, for calibration (all are valid plays, none belongs here): sposh, zoaea, steil, krang, abaci,
  cwtch, syzygy.

### 6.2 Familiar list `familiar.txt`

Words nearly every adult knows that are not on an answer list: the vocabulary the app may *expect* a player to
find. One file, 3 to 8 letters mixed.

| Length | Target | Floor | Notes |
|---|---|---|---|
| 3 | 500 | 350 | every plainly familiar three-letter word; answers start at 4, so all of them live here |
| 4 | 900 | 600 | selected by reading all 5,469 four-letter words |
| 5 | 1,200 | 600 | selected by reading the five-letter list |
| 6 to 8 | 1,300 | 300 | best effort in v1 |

What belongs here: short function words (the, and, you, why, who, their, which, would, could); irregular forms
(went, came, feet, mice, teeth); nouns normally met in the plural (pants, jeans, news); both spellings of twin
words (color, colour, gray, grey); informal words (okay, yeah, wow, oops, yum); everyday words with the wrong
tone for an answer but not grim enough to deny (ugly, toilet, sweat); well-known food and borrowed words (sushi,
tofu, kebab). Base forms only; regular plurals and tense forms are handled by the stem rule and should not be listed.

### 6.3 Deny list `deny.txt`

150 to 300 entries, 3 to 8 letters, in four groups (kept in one sorted file; the groups are an authoring aid and
are described in the README, not in the file):

| Group | Share | Guidance | Illustrative entries |
|---|---|---|---|
| Slurs | about 25% | ethnic, religious, homophobic, transphobic, ableist and sexist slurs, including ones the package did not filter (three of eight probed were still present) and ones absent from the dictionary, since random letters can still spell them | not reproduced in this spec; the builder enumerates them and a second pass reviews the list |
| Sexual terms | about 25% | explicit anatomy and acts, pornography words | porn, orgy, erotic, fetish |
| Death and violence | about 30% | words that would feel bad as a cheerful answer | death, corpse, morgue, murder, coffin, torture, massacre, genocide |
| Illness, self-harm, hard drugs | about 20% | serious disease, self-harm, addiction | cancer, tumor, tumour, suicide, plague, famine, heroin, opium, cocaine |

Keep the grim groups to clearly heavy words. Everyday negatives (sad, hurt, sick, lost, cry) stay off the deny
list; they may still be kept off the answer lists by editorial choice. Entries need not be dictionary words.
Mild swears are **not** denied (two adults, private space); they simply are not answers.

### 6.4 Extras `extra.txt`

40 to 120 everyday words missing from the package, merged into the base dictionary so the first "not a word" a
couple meets is not something obviously ordinary. Verified absent today: zen, selfie, emoji, vape, wifi, bestie,
hangry, aww, pjs, ok, ew, hell, damn, butt, crap, sexy, nude. No slurs, no explicit terms, nothing on the deny
list, no proper nouns. Extras are playable, never answers, never familiar, never deep finds. Leave `yeet` out:
the lexicon needs something to do.

### 6.5 Tone summary

Answers read like a beachcomber's pocket: small pleasant things. Familiar is plain speech. Deny is written once,
calmly, without euphemism, and reviewed. Nothing in any list assumes anything about the couple.

### 6.6 List hygiene (unit tests and `lint-lists.mjs` enforce all of it)

1. Every file: lowercase a-z only, sorted by code unit, unique, LF, trailing newline.
2. Every word of `common-N.txt` has length N and is in `dict-core.txt`.
3. Every word of `familiar.txt` has 3 to 8 letters and is in `dict-core.txt`.
4. `common ∩ deny = ∅`, `familiar ∩ deny = ∅`, `common ∩ familiar = ∅`, `extra ∩ deny = ∅`,
   `extra ∩ (common ∪ familiar) = ∅`.
5. No trailing-`s` plural duplicates across the common lists: for a common word `w`, fail when `w` ends in a
   single `s` (not `ss`) and `w` without `s` is common; or `w` ends in `es` and `w` without `es` is common and ends
   in `s`, `x`, `z`, `ch` or `sh`; or `w` ends in `ies` and `…y` is common.
6. At most 4% of each common list ends in a single `s` that is not part of `ss`, `us` or `is`.
7. None of these appears on a common list: color, colour, favor, favour, honor, honour, humor, humour, labor,
   labour, gray, grey, center, centre, theater, theatre, meter, metre, fiber, fibre, realize, realise, organize,
   organise, traveled, travelled, jewelry, defense, defence, license, licence.
8. Floors of 6.1 and 6.2 are met; `deny.txt` has 150 to 400 entries; `extra.txt` has 40 to 120.
9. `common-7.txt` has at least 250 words with seven distinct letters and no `s`.
10. Sanity anchors: `otter`, `tide`, `blanket` are common; `the`, `went` are familiar; `sposh` is in the base,
    not familiar, and `isDeepFind('sposh')` is true; `isDeepFind('sikas')` is false.

## 7. Rewards, notifications, activity-feed moments, stats

The kit reports only what it alone can know. Every call uses the `feature` id of the module where it happened and
an idempotency key, so the two phones can never double-pay.

### 7.1 Rewards (`rewards.grant`)

| Event | Granted by | Amount | Key |
|---|---|---|---|
| A word is vouched | the vouching phone | 2 Shells, 2 XP, reason `word-vouched` | `word-kit:vouched:<word>` |
| A deep find is confirmed as the Raft's first | the finder's phone | 2 Shells, 1 XP, reason `deep-find` | `word-kit:find:<word>` |
| Deep-find milestone 25, 50 | the phone whose find reached it | 1 Pearl if both partners have at least one find, otherwise 10 Shells; reason `deep-find-milestone` | `word-kit:finds:<n>` |
| Milestone 100, 250 | same | 3 Pearls (or 10 Shells) | `word-kit:finds:<n>` |
| Milestone 500, 1000 | same | 5 Pearls (or 10 Shells) | `word-kit:finds:<n>` |

Milestone check: after a confirmed create, let `count` be the number of documents in the local finds cache; for
every milestone `m <= count` not yet handled in this session, grant and post with the key for `m` (the service
drops repeats). The platform's daily caps apply; the kit never spends.

### 7.2 Notifications

Exactly one, the overview's "Vouch for this word?":

```ts
notify.partner({ feature: moduleId, kind: 'nudge', key: `word-kit:vouch:${me.id}`,
  title: 'Vouch for a word?', body: `${me.name} thinks “${word}” should count.`, link: link(moduleId, '/') });
```

Offered on `ask` at most once per 30 minutes per asker (rule in 4.12). The notification service itself lets a nudge
key through once an hour, so in effect it is at most one an hour. Later asks in the window ride along silently
and appear in the same `VouchInbox`. Cleared by the partner's phone when their pending list is empty. Never sent:
anything on decline, anything about deep finds, any reminder.

### 7.3 Activity feed (`activity.post`)

| Moment | Text (predicate after the member's name) | Icon | Key |
|---|---|---|---|
| Word vouched | `vouched for “yeet”. It is a word on this Raft now.` | 🤝 | `word-kit:vouched:<word>` |
| Deep-find milestone | `tucked deep find number 100 into the Pocket: “sposh”.` (`together: true`) | 🫧 | `word-kit:finds:<n>` |

Links go to `link('word-pocket', '/')`. Individual deep finds are not feed posts. Because these two moments are
owned here, `word-pocket` and the features must not post them again.

### 7.4 Stats

No `stats.record` calls. The kit's tallies are derived from its collections: `useFindStats()` (total, mine,
theirs, queued) and `useLexicon().vouched.length`. The Pocket builds its album and word league from these and from
platform stats.

## 8. Juice and delight

No UI here; the kit's job is to make the delightful moments detectable, cheaply and identically everywhere.
Recommended presentation by `word-play-kit` (FX names from `@/core/fx`):

| Signal from the kit | Moment | Suggested presentation |
|---|---|---|
| `CheckResult.ok` with tier `common` or `familiar` | a normal accepted word | `sfx.play('pop')`, `haptics.light()` |
| `deepFind && !isKnownFind(word)` | "Deep find! SPOSH goes in the Pocket." | `wordFx.deepFind()` of `word-play-kit` (a rising chime, not the Pearl sound: a find pays Shells), an otter tucks the word into its pocket |
| `recordFind` resolves `{ first: false, confirmed: true }` right after a celebration | the partner had it already | quiet follow-up line: "Robin pocketed that one first." No sound |
| reason `unknown`, `canVouch` | the dispute ritual | soft `sfx.play('error')` at low volume, shake, vouch button slides in |
| `LexiconEvent` `vouched`, `byMe: false`, I was the asker | "Sam vouched. YEET is a word now." | `sfx.play('success')`, `celebrate('stars')` small; the tile flips from faded to solid |
| `LexiconEvent` `asked`, `byMe: false` | a word is waiting for my verdict | badge on the vouch inbox, `sfx.play('notify')` only if the inbox is on screen |
| `isSolved(marks)` | a crack | owned by the feature |
| milestone feed post | 25, 50, 100 … finds | `celebrate('pearls')` or `celebrate('shells')` to match what was granted |

Otter cameos stay in the consuming kits. The kit's own contribution to delight is speed: `has` in well under a
microsecond, no network on any guess, and a five-letter dictionary that is ready before the first keystroke.

## 9. Accessibility and settings

- `MARK_LABEL`: anchored is "right letter, right place"; adrift is "in the word, wrong place"; gone is "not in the
  word". Every consumer uses these strings for screen-reader labels and legends so the three marks are named the
  same way in all thirteen games. Marks are never conveyed by colour alone (overview 3.2); the kit exports names,
  not colours.
- `revealLetters` and `SealedPhrase.shape` keep spaces and punctuation exactly, so a screen reader can read a
  half-revealed phrase as words with blanks.
- `normalizeWord` accepts accented and mixed-case input, so system keyboards, dictation and autocapitalisation all
  work without special handling.
- Error objects carry machine codes, never user-facing text; copy lives in the consuming UI so it can be
  translated later.
- Settings: none in v1. There is deliberately no switch for spelling region (both are always accepted), none to
  "allow rude words" (always allowed as plays, never generated), and none for vouching (asking is free and never
  required). Handicaps and language choices are in "later" (11.5).
- Data saver: when `navigator.connection.saveData` is on, the background upgrade from `five` to `core` is skipped
  until a game asks for `core`.

## 10. Acceptance checklist

1. `node src/kits/word-kit/scripts/build-dict.mjs` regenerates `dict-5.txt`, `dict-core.txt`, `dict-long.txt` and
   `manifest.ts` byte-identically on a second run; counts match 4.2 plus the extras.
2. A production build emits the data files as separate hashed `.txt` assets (or `data:` URLs for files under
   4 KB); no JavaScript chunk contains the dictionary text. `dict-core` is at most 230 KB brotli.
3. List hygiene tests (6.6, all ten points) pass against the committed files, and the staleness test proves the
   committed dictionaries and both manifests match the scripts' output.
4. `loadTestDictionary('core')` builds in under 500 ms in the test runner; `has('color')`, `has('colour')`,
   `has('realise')`, `has('realize')` are all true; `has('zzzzq')` is false.
5. Policy tests: no common or familiar word is denied; `isDenied('skill')` is false while `isDenied('kill')` is
   true; a denied dictionary word is still accepted by `checkWord`.
6. `scoreGuess` returns the seven golden rows of 4.7, throws on unequal lengths, and for 1,000 random
   answer/guess pairs `scoreSealed(sealWord(answer, salt), guess)` deep-equals `scoreGuess(answer, guess)`.
7. Prefix descent: for 500 random prefixes of 1 to 6 letters, `wordsIn(prefix(p), Infinity)` equals a brute-force
   `filter(startsWith)`; `isComplete` equals `inBase(p)`; dead prefixes give empty ranges; `extend` on an empty
   range stays empty.
8. Index tests: `byMask`, `anagrams`, `subWords`, `neighbours`, `byPattern` each agree with a brute-force
   implementation on at least 50 sampled inputs per tier, and return the examples quoted in 4.5.
9. `checkWord` returns every row of the rule matrix in 4.6, in the stated priority order when several rules fail.
10. `hashSeed` golden values of 4.10 pass; `sealWord` and `sealPhrase` golden values of 4.11 pass; the 26 slot
    values are distinct for 2,000 random salts; a tampered slot throws `SealError('malformed')`.
11. Phrase sealing: `positionsIn`, `revealLetters`, `matchesPhrase` (ignoring spacing, case, accents and
    punctuation) and `unsealPhrase` behave as in 4.11 for the example and for a phrase with digits and emoji.
12. `stems` / `sharesStem` return the expected values listed in 4.8; `isDeepFind` satisfies the anchors of 6.6.10
    and is false for every word in scope `five`.
13. Lexicon logic (pure reducer tests): every transition of the table in 4.12 is allowed for the right member and
    rejected with the right `LexiconError` code otherwise; the 24-hour re-ask rule and the 30-minute notification
    rule hold at their boundaries.
14. Deep-find logic (with a fake `db`): create succeeds once; a conflict resolves `first: false`; an offline
    error queues, a later flush writes it, and a queued word is not queued twice; milestones fire once.
15. **Two phones, vouch.** With both phones on the core dictionary (equal `version`): A's `checkWord('yeet')` is
    `unknown` with `canVouch: true`; A asks; within 2 s B's `pendingForMe` contains `yeet` and B's inbox has one
    notification; A asks a second word and B still has one notification; B vouches `yeet`; within 2 s, without
    reload, A's `dict.has('yeet')` is true, A received a `vouched` event with `byMe: false`, `checkWord` returns
    tier `lexicon`, and the activity feed has exactly one post for it.
16. **Two phones, deep find race.** A and B call `recordFind('sposh', …)` at the same moment: exactly one resolves
    `{ first: true, confirmed: true }`, the other `{ first: false, confirmed: true }`; both phones' `useFinds()`
    show one entry with the same `foundBy`; exactly one Shell grant was made.
17. **Two phones, offline.** A goes offline and records `zoaea`: the call resolves `{ first: true, confirmed: false }`
    immediately and `isKnownFind('zoaea')` is true; A comes back online; within 5 s the find is visible on B
    with `foundBy` A. Then A, offline again with assets cached, reloads the page and `loadDictionary()` still resolves.
18. **Two phones, sealed.** A seals `otter`; the sealed value handed to B contains no letters of the secret; B's
    `scoreSealed(sealed, 'total')` equals `scoreGuess('otter', 'total')`, and `matchesSealed(sealed, 'otter')` is true.
19. Unpaired Raft: `ask` succeeds and sends no notification; `pendingForMe` is empty; nothing throws.
20. `node scripts/check.mjs word-kit` is clean; the kit imports only `@/core/*`, `idb-keyval`, `react`, and its own
    files; `testing.ts` is imported by no shipped module; `README.md` documents the API with the examples of 3.9.

## 11. Build notes

### 11.1 Size and order of work

L: about 2,000 lines of code plus about 900 lines of tests, plus roughly 8,000 to 10,000 authored words. Order:

1. `build-dict.mjs` and the three dictionary files (30 minutes; unblocks everything, including sibling kits).
2. Pure modules with tests: normalise, hash, marks, scoring, stems, dictionary, check, seal.
3. Start the authored lists early and in parallel with the code; run `lint-lists.mjs --fix` often.
4. Loader and `useDictionary`; `testing.ts`.
5. Lexicon and finds (pure cores first, then the thin `db` wrappers and hooks).
6. Two-phone scenario, README.

### 11.2 Suggested files

| File | Contents | About |
|---|---|---|
| `index.ts` | re-exports only | 60 lines |
| `types.ts` | every exported type and error class | 130 |
| `normalize.ts`, `hash.ts` | `normalizeWord`, `normalizePhrase`, `hashSeed` | 70 |
| `marks.ts` | `scoreGuess`, `isSolved`, `sharedLetterCount`, `letterMask`, `letterPattern`, mark constants | 90 |
| `scoring.ts` | `TRACE_SCORE`, `RING_SCORE`, `letterAt`, re-export of `LETTER_WEIGHTS` | 50 |
| `stems.ts` | `stems`, `derivedStems`, `sharesStem` | 90 |
| `dictionary.ts` | `createDictionary`: arrays, sets, tiers, prefix ranges, lazy indexes | 420 |
| `check.ts` | `checkWord` | 110 |
| `seal.ts` | sealed words and phrases | 170 |
| `assets.ts`, `loader.ts` | asset URLs, `loadDictionary`, `useDictionary`, scope upgrade, injectable asset reader | 220 |
| `lexicon-core.ts`, `lexicon.ts` | pure state machine and rules; store, `useLexicon`, events, notify, reward, feed | 300 |
| `finds-core.ts`, `finds.ts` | pure queue and milestone logic; `recordFind`, hooks, flush | 250 |
| `testing.ts` | node-only test entry | 50 |
| `scripts/build-dict.mjs`, `scripts/lint-lists.mjs` | 4.14 | 300 |
| `data/*` | generated and authored files | — |
| `*.test.ts` | next to each module, plus `lists.test.ts`, `data-fresh.test.ts` | 900 |
| `e2e.play.mjs` | the two-phone scenario of items 15 to 19 | 120 |
| `README.md` | API with examples, authoring guide for the lists, deviations, known gaps | — |

### 11.3 Pure-logic units that need unit tests

`normalizeWord` and `normalizePhrase` (accents, case, underscores, whitespace) · `hashSeed` goldens ·
`scoreGuess` with repeated letters · `sharedLetterCount` · `stems`, `sharesStem`, deep-find rule · dictionary
tiers and policy · prefix descent against brute force · the four indexes against brute force · `checkWord` rule
matrix and priority · sealed equals plain feedback, slot uniqueness, malformed input, phrase helpers ·
`TRACE_SCORE`, `RING_SCORE`, `letterAt`, weights sum to 1000 · lexicon state machine and limits · finds queue,
conflict handling and milestones · list hygiene · data freshness.

Testing notes: unit tests run in node, where `fetch` of a file URL does not work, so the loader takes its text
through an injectable reader (`fetch` by default) and tests use `testing.ts` or `createDictionary` directly.
Lexicon and finds keep all rules in the `*-core.ts` files so they are testable without the SDK; the wrappers take
`db`, `now`, `rewards`, `notify`, `activity` as a small dependency object with the real modules as default.

Two-phone scenario: the kit has no route, so `e2e.play.mjs` drives the kit inside both signed-in pages with
`page.evaluate(() => import('/src/kits/word-kit/index.ts'))` (the dev server serves the same module instances
the app uses), calling the non-hook functions and reading `db` for assertions; hooks are covered through a tiny
component in a `happy-dom` test. If `scripts/play.mjs` cannot open a kit id, run the same file with its `--file`
option against any installed `word-` feature, and say so in the README.

### 11.4 Risks

- **Answer and familiar list quality is the fairness of the whole domain**, and it is the largest task here.
  Floors are enforced by tests; targets are the goal. If time runs out, ship at the floors and list the gap in the
  README rather than padding with doubtful words.
- **Tier mismatch with sibling specs.** The overview's bands ("35 to 90 common words in a grid", "20 to 45 required
  ring answers", the "common" ladder graph) cannot be met by a 5,600-word answer list: it covers only about 11%
  of four-letter and 12% of five-letter dictionary words and has no three-letter words. Those bands must be
  computed against tier `'familiar'`, and re-tuned when the real lists exist. Answers still come from `'common'`.
- **Phone parse time is unmeasured.** Budget 100 to 250 ms for `core`; consumers show a skeleton. `long` (about
  20 MB heap) is loaded only by the tile board.
- **Compare-and-set offline.** `ifRev: 0` needs the server, hence the device queue. If the SDK's create-if-absent
  semantics differ from `docs/PLATFORM.md`, only `finds.ts` changes.
- **Vite asset handling.** `new URL(..., import.meta.url)` must be a static literal per file. Verify in a
  production build that nothing is inlined into JS (checklist item 2).
- **Stem heuristics** are English-only and imperfect by design; they only ever make deep finds rarer.
- **Honour system.** Sealed words and the two-person vouch rule are client-side conventions.

### 11.5 v1 versus later

v1 (must-have): everything in sections 3 to 7; the three dictionary assets and both scripts; authored lists at or
above their floors; all unit tests of 11.3; the two-phone scenario.

Later:

- Frequency-derived tiers from a dev-only frequency package (replaces hand-kept `familiar.txt`, after a licence check).
- Front-coded dictionary assets (about 80 KB saved once) and Web Worker parsing, only if phone profiling asks for it.
- Fair-play handicap settings (minimum length, extra time, familiar words score double) surfaced in The Pocket.
- Other languages and a regional spelling preference for *answers*.
- A second deny severity so grim words may appear incidentally in random letters while slurs never do.
- Marking lexicon entries that a later dictionary update made redundant.
- Trimming `dict-long` to 9 to 11 letters if the tile board's memory needs it.
- A build-time report of likely false deep finds to speed up familiar-list upkeep.

### 11.6 Differences from the overview's API sketch (all additive)

| Change | Why |
|---|---|
| `Tier` gains `'familiar'`; `CheckResult.tier` may be `'familiar'`; `isFamiliar`, `familiar(len)`, `tierOf` added | generation bands need a broader tier than the answer lists (11.4) |
| `isDeepFind` is stricter than "in base, not common, 4+ letters" | collectibles must feel obscure; plural and tense forms and extras never count |
| New authored files `familiar.txt` and `extra.txt` | the same reason, and to fix the package's most ordinary gaps |
| Scope `long` includes two-letter words | the tile board cannot work without them |
| `CheckResult` failure gains `rule` and `vouch`; `recordFind` also returns `confirmed`; `ask` returns an outcome | lets the UI say the precise, friendly thing |
| Added `root`, `isEmpty`, `wordsIn`, `inLexicon`, `letterPattern`, `isSolved`, `MARK_RANK`, `MARK_LABEL`, `stems`, `letterAt`, `VOWELS`, `sealedLetterAt`, `unsealWord`, `unsealPhrase`, `revealLetters`, `normalizePhrase`, `onLexiconEvent`, `isKnownFind`, `useFindStats`, `createDictionary`, the `testing` entry | small helpers every consumer would otherwise rewrite |
| `SealedWord` and `SealedPhrase` carry `v: 1` | format versioning across cached builds |
| Scripts live in `src/kits/word-kit/scripts/`, not the root `scripts/` | root `scripts/` belongs to the tooling owner |
| The kit itself grants the vouch and deep-find rewards and posts their feed moments | it is the only place that can do so exactly once |

## Changes

Corrections after review. No name, shape or rule of the kit's code changes.

- 4.12: says which limits are hard (here) and which are the gentler ones of `VouchPrompt`.
- 4.12: the edge cases of `decide` and `remove` are written down as built.
- 7.2: the notification service's own limit makes it at most one vouch notification an hour.
- 4.2: the size of `familiar.txt` follows the committed list.
- 8: the suggested deep-find sound is the play kit's `wordFx.deepFind()`.
- Reminder for every consumer: this kit alone pays, posts and notifies for vouches, deep finds and find milestones.
