# Word Kit

The lexicon behind every word game on the Word Shore: one shared dictionary, word checking, letter marks, sealed
words and notes, the words the two of you vouch for, and the deep finds you collect. It has no screens.

```ts
import { checkWord, useDictionary } from '@/kits/word-kit';                 // app code: only ever this path
import { loadTestDictionary, makeTestDictionary } from '@/kits/word-kit/testing';   // unit tests only (node)
```

## Contents

1. [Dictionary](#1-dictionary) · 2. [Checking a word](#2-checking-a-played-word) · 3. [Marks, stems, seeds, scores](#3-marks-stems-seeds-scores)
4. [Sealed words and notes](#4-sealed-words-and-notes) · 5. [Raft lexicon](#5-raft-lexicon-vouching) · 6. [Deep finds](#6-deep-finds)
7. [States to handle](#7-states-to-handle) · 8. [Tests](#8-tests) · 9. [Data shapes](#9-data-shapes) · 10. [Do and don't](#10-do-and-dont)
11. [Authoring the lists](#11-authoring-the-lists) · 12. [Differences from the spec](#12-differences-from-the-spec) · 13. [Working on this kit](#13-working-on-this-kit)

A `Word` is a string of `a-z` that has been through `normalizeWord`. All functions take normalised words, except
those that take `raw` or `text`.

`normalizeWord(raw: string): Word | null` trims, drops accents and lowercases; anything else than 1 to 32 letters
is `null` (`' Café '` → `'cafe'`, `'ti-de'` → `null`).

## 1. Dictionary

```ts
useDictionary(scope?: 'five' | 'core' | 'long'): {
  dict: Dictionary | null; status: 'loading' | 'ready' | 'error'; error: DictionaryLoadError | null;
  retry(): void;
  lexiconRev: number;      // goes up when the vouched words change: use it as a memo dependency
}
loadDictionary(scope?): Promise<Dictionary>      // outside React; one load per scope, shared by the whole app
createDictionary(sources: DictSources): Dictionary   // pure; the loader and tests use it
```

| Scope | Word lengths | First download (brotli) | For |
|---|---|---|---|
| `five` | 5 | about 35 KB | a five-letter game that should start at once; `core` follows when the phone is idle |
| `core` (default) | 3 to 8 | about 235 KB | everything else |
| `long` | 2 to 15 | about 615 KB | the tile board only |

A wider dictionary that is already in memory answers a narrower request. So **`useDictionary('five')` may hand you
the `core` dictionary, and may switch to it while a game is open**: always pass explicit lengths to `checkWord` and
ask for `words(5)`, never for "all words". After the first load everything works offline.

Base words are in three nested tiers, with the couple's own words beside them:

| Tier | Meaning | Use it for |
|---|---|---|
| `common` | answer lists, 4 to 8 letters | whatever the app **chooses**: secrets, daily words, planted words |
| `familiar` | common plus well-known words, 3 to 8 letters | whatever the app **expects a player to find** |
| `all` | every base word | whatever a player **may play** |
| `lexicon` | vouched by the couple, 2 to 15 letters | may be played in every game; never generated |

```ts
interface Dictionary {
  version; scope; minLength; maxLength; size;
  has(word): boolean;                  // base word in this scope, or vouched
  inBase(word); inLexicon(word); isCommon(word); isFamiliar(word); isDenied(word); isDeepFind(word): boolean;
  isDeniedForm(word): boolean;         // denied, or a plural, tense, -er, -est or -ly form of a denied word
  tierOf(word): 'common' | 'familiar' | 'all' | 'lexicon' | null;

  words(len); common(len); familiar(len): readonly Word[];        // sorted; common and familiar are never denied

  root: PrefixRange;  prefix(text): PrefixRange;  extend(range, ch): PrefixRange;
  isEmpty(range): boolean;             // dead prefix
  isComplete(range): boolean;          // the prefix itself is a word
  wordsIn(range, limit = 1000): readonly Word[];

  byMask(mask, tier?);                 // exactly this set of different letters
  anagrams(letters, tier?);            // exactly these letters, same counts; includes the word itself
  subWords(letters, { min?, tier? }?); // each letter used at most as often as it is there
  neighbours(word, tier?);             // same length, one letter different
  byPattern(pattern, tier?);           // same pattern of repeated letters: 'abbcd' → otter, abbey …
}
letterMask(word): number               // 26 bits, bit 0 = a
letterPattern(word): string            // 'otter' → 'abbcd'
```

`isDenied` matches exactly, `isDeniedForm` also catches `goys` and `murders`. A familiar word is never a denied form,
and the nearest known base decides (`hives` belongs to `hive`). Use it whenever the app picks from tier `all`.

`tier` defaults to `'all'`. Returned arrays are shared and frozen: copy before you sort or shuffle. The indexes
behind the last five are built on first use; do that behind a loading state, not in the middle of an animation.
Lexicon words appear in `has`, `inLexicon`, `tierOf` and `checkWord` only.

Search a letter grid, cutting off dead prefixes:

```ts
function walk(cell: number, range: PrefixRange, used: number, path: number[]) {
  for (const ch of cells[cell]) range = dict.extend(range, ch);        // a 'qu' cell extends twice
  if (dict.isEmpty(range)) return;
  if (range.depth >= 3 && dict.isComplete(range)) record(path);
  for (const next of near(cell)) if (!(used & (1 << next))) walk(next, range, used | (1 << next), [...path, next]);
}
for (let c = 0; c < cells.length; c++) walk(c, dict.root, 1 << c, [c]);
```

All answers of a seven-letter ring:

```ts
const full = letterMask(heart + petals.join('')), heartBit = letterMask(heart);
for (let sub = full; sub; sub = (sub - 1) & full)
  if (sub & heartBit) for (const w of dict.byMask(sub, 'familiar')) if (w.length >= 4) required.push(w);
```

Store `dict.version` with a generated puzzle. A phone with another version still plays it and checks words
against its own dictionary.

## 2. Checking a played word

```ts
checkWord(dict: Dictionary, raw: string, rules?: {
  minLength?; maxLength?: number;     // default: the dictionary's
  mustInclude?: string;               // one letter that must be there
  allowedLetters?: string;            // any number of times each
  multiset?: string;                  // a rack: each letter as often as it is there
  seen?: ReadonlySet<Word>;           // played already
  allowLexicon?: boolean;             // default true
}): CheckResult

type CheckResult =
  | { ok: true; word; tier; deepFind: boolean }
  | { ok: false; word: Word | null; reason; rule?; canVouch: boolean; vouch?: 'asked' | 'declined' }
```

`reason` is the first that applies: `not-letters`, `too-short`, `too-long`, `rule` (`rule` says which:
`mustInclude`, `allowedLetters`, `multiset`), `repeat`, `unknown`. The deny list plays no part: guesses are
generous, only generation is strict.

```tsx
const { dict } = useDictionary();
function submit(raw: string) {
  if (!dict) return;
  const letters = ring.heart + ring.petals.join('');
  const r = checkWord(dict, raw, { minLength: 4, mustInclude: ring.heart, allowedLetters: letters, seen });
  if (r.ok) {
    addWord(r.word, RING_SCORE(r.word, letterMask(r.word) === letterMask(letters)));
    if (r.deepFind && !isKnownFind(r.word)) void recordFind(r.word, 'word-anemone');
  } else if (r.word && r.reason === 'unknown' && r.canVouch) offerVouch(r.word);
}
```

## 3. Marks, stems, seeds, scores

```ts
type Mark = 'anchored' | 'adrift' | 'gone';
scoreGuess(answer: Word, guess: Word): Mark[]        // repeated letters handled; RangeError if lengths differ
isSolved(marks: readonly Mark[]): boolean
MARK_RANK: Record<Mark, number>                      // 2, 1, 0: the best mark wins on a keyboard key
MARK_LABEL: Record<Mark, string>                     // for screen readers
sharedLetterCount(a: Word, b: Word): number          // positions ignored: otter/total → 3

stems(word: Word): Word[]                            // candidates, not checked: 'boxes' → ['boxe', 'box']
sharesStem(a: Word, b: Word): boolean                // tide/tides, stop/stopped; a word with itself → false

hashSeed(...parts: string[]): number                 // the same unsigned 32-bit number on every phone
TRACE_SCORE(length: number): number                  // 3→1 4→2 5→4 6→6 7→9 8+→13
RING_SCORE(word: Word, usesAllLetters: boolean): number   // 4→1 5→3 6→5 7→7, plus 8 for all seven letters
LETTER_WEIGHTS: Record<string, number>               // per thousand, sums to 1000
VOWELS: 'aeiou'
letterAt(u: number): string                          // u in [0, 1) → a letter, by weight
```

`sharesStem` is a spelling rule and errs on the side of "alike": `car/caring` and `doe/does` count as related.
Irregular forms (`sing/sang`) do not. Use it to keep look-alikes off one board, not as grammar.

## 4. Sealed words and notes

For a secret one partner sets and the other guesses, inside your own shared document. The solver's phone can mark
guesses without holding the word. This is **a curtain, not a lock**: anyone who opens developer tools can work the
word out. For real secrecy use the SDK's sealed documents.

```ts
sealWord(word: Word, salt: string): SealedWord                    // salt: newId(), a fresh one per secret; no '|'
scoreSealed(sealed, guess: Word): Mark[]                          // equals scoreGuess(secret, guess)
matchesSealed(sealed, candidate: Word): boolean
sealedLetterAt(sealed, index: number, letter: string): boolean
unsealWord(sealed): Word                                          // only when the round is over

normalizePhrase(text: string): { shape: string; letters: string }
sealPhrase(text: string, salt: string): SealedPhrase              // at most 400 characters, at least one letter
positionsIn(sealed, letter: string): number[]                     // indexes into sealed.shape
revealLetters(sealed, letters: Iterable<string>): string
matchesPhrase(sealed, candidateText: string): boolean             // letters only: case, spaces, marks ignored
unsealPhrase(sealed): string                                      // only at the end; lowercase, without accents
```

```ts
const sealed = sealWord('otter', newId());               // setter's phone, goes into your document
if (isSolved(scoreSealed(sealed, guess))) finish();      // solver's phone

const note = sealPhrase('Meet me at the cove, 7pm!', newId());
note.shape;                          // '____ __ __ ___ ____, 7__!'
positionsIn(note, 'e');              // [1, 2, 6, 13, 18]
revealLetters(note, ['e', 't']);     // '_eet _e _t t_e ___e, 7__!'
```

Digits, punctuation and emoji of a note stay visible. A typed `_` becomes `-`. Errors are
`SealError` with `code: 'invalid' | 'too-long' | 'empty' | 'malformed'`; `malformed` means a damaged value.

## 5. Raft lexicon (vouching)

One partner asks, the other vouches or declines. A vouched word counts in every game, on both phones, at once.

```ts
useLexicon(): {
  entries: LexiconEntry[];         // newest ask first
  vouched: LexiconEntry[];         // alphabetical
  pendingForMe: LexiconEntry[];    // my partner asked, oldest first
  pendingMine: LexiconEntry[];
  stateOf(word): LexiconEntry | undefined;
  ask(word, moduleId): Promise<'asked' | 'already-asked' | 'already-vouched'>;
  decide(word, 'vouched' | 'declined'): Promise<void>;
  remove(word): Promise<void>;
}
onLexiconEvent(listener: (event: { type: 'asked' | 'vouched' | 'declined' | 'removed'; entry; byMe }) => void): () => void
LEXICON_LIMITS      // 2 to 15 letters, 20 pending per member, 2,000 entries, ask again after a day
```

| Call | Allowed | Otherwise `LexiconError.code` |
|---|---|---|
| `ask` | new word, or declined at least 24 hours ago, by either partner | `invalid`, `in-dictionary`, `cooling-off`, `too-many-pending`, `full` |
| `decide` | the partner who did not ask; the decliner may still vouch later | `own-ask`, `not-found`, `invalid` (declining a vouched word: use `remove`) |
| `remove` | a vouched or declined word: either partner; a pending ask: the asker | `invalid` (decline the partner's ask instead); a missing word is fine |

```tsx
const { pendingForMe, ask, decide } = useLexicon();
await ask('yeet', 'word-tidepool');                  // one phone
await decide('yeet', 'vouched');                     // the other phone
useEffect(() => onLexiconEvent((e) => { if (e.type === 'vouched' && !e.byMe) toastVouched(e.entry.word); }), []);
```

The usual way to ask is `VouchPrompt` of `word-play-kit`, which is stricter than these hard limits. The kit sends
the notification, pays the vouching phone (2 Shells, 2 XP) and writes the feed line. Do not add your own. Events are
live only: what happened while the app was closed is in the lists, not in an event.

**The notification.** Every ask offers one and the service lets one an hour through, so a row of asks buzzes once. It is
cleared as soon as none of that partner's asks is waiting: decided, or withdrawn. A withdrawal made while the other
phone was closed clears it there on the next start, after a fresh answer from the server. An ask made within the hour
after a withdrawal appears in the lists without a new notification.

## 6. Deep finds

A real but obscure word: 4 letters or more, base form, not familiar, not denied nor a form of a denied word. The Raft keeps each one once,
with the name of whoever found it first.

```ts
recordFind(word: Word, moduleId: string): Promise<{ first: boolean; confirmed: boolean }>   // never rejects
isKnownFind(word: Word): boolean           // recorded, or waiting on this phone
useFinds(): DeepFind[]                     // newest first
useFindStats(): { count; mine; theirs; queued }     // queued is not part of count
FIND_MILESTONES                            // 25, 50, 100, 250, 500, 1000
```

Celebrate when `result.deepFind && !isKnownFind(word)`, then call `recordFind` without awaiting it.

| Result | Meaning |
|---|---|
| `first: true, confirmed: true` | ours, and paid (2 Shells, 1 XP) |
| `first: false, confirmed: true` | the partner has it: "Robin pocketed that one first." |
| `first: true, confirmed: false` | offline; kept on this phone (up to 200) and delivered later |
| `first: false, confirmed: false` | not a deep find, no `core`/`long` dictionary loaded, or signed out |

Whoever reaches the server first keeps the credit. Queued finds are sent when the connection returns, on the next
load of a dictionary, or when a screen with `useFinds`/`useFindStats` opens. Milestones pay Pearls once both
partners have found something (Shells before that) and write one feed line; single finds do not.

## 7. States to handle

| State | What you see | Suggested words |
|---|---|---|
| Loading | `status: 'loading'`, `dict: null` | skeleton tiles, input off |
| Offline, never loaded | `error.code: 'offline'` | "The dictionary has not washed ashore on this phone yet. Connect once and it stays for good." and Retry |
| Network trouble | `'network'` | "Could not fetch the dictionary. Try again?" and Retry |
| The app was updated | `'stale'` or `'corrupt'` | "Otter Half has been updated. Reload to continue." and Reload |
| Unknown word | `reason: 'unknown'` | "Not in our dictionary. Think it should be? Ask Sam to vouch.", or with `vouch: 'asked'`: "Already asked. Waiting on Sam." |
| Not paired yet | `usePartner()` is `null` | asking works: "We will ask your partner as soon as they join." |

## 8. Tests

`loadTestDictionary(scope?)` gives the real dictionary, synchronously (about half a second for `core`, once per
test file). `makeTestDictionary({ words, common?, familiar?, deny?, extra?, vouched?, scope? })` builds a tiny one.
Never import `testing` from app code: it reads files with `node:fs`.

## 9. Data shapes

| Collection | Document | Writes |
|---|---|---|
| `word-kit.lexicon/<word>` | `{ word, status, askedBy, askedIn, askedAt, decidedBy?, decidedAt?, asks }` | plain, last write wins |
| `word-kit.finds/<word>` | `{ word, foundBy, foundIn, foundAt }` | created once with `{ ifRev: 0 }`, never updated |

Both are shared, and only this kit writes them. Other modules may use the same ids for their own documents
(`word-pocket.notes/<word>`). On the phone: `idb-keyval` key `word-kit:pending-finds:<spaceId>:<memberId>`.

Values you store in your own documents: `SealedWord` `{ v: 1, n, salt, slots }`, `SealedPhrase`
`{ v: 1, shape, salt, slots, check }`, and `Dictionary.version` (`wk1-xxxxxxxx-xxxxxxxx`).

## 10. Do and don't

- Do choose answers from `common(len)`, and base "found 12 of 20" on `familiar`.
- Do check random letters with `isDenied` before you leave them on a board; it also knows strings that are no words.
- Do put `lexiconRev` in the dependencies of anything you memoise from `dict.has` or `checkWord`.
- Don't generate from `words(len)`: it holds obscure and unkind words.
- Don't mutate returned arrays, read files under `data/`, or import anything but the two entries.
- Don't unseal before the end, and don't put the plain secret next to its sealed value.
- Don't pay, post or notify for vouches, deep finds or find milestones: this kit does, exactly once.
- Don't block play on `ask`, `decide` or `recordFind`.

## 11. Authoring the lists

The files are in `data/`: one lowercase word per line, sorted, newline at the end.

| File | Now | Holds |
|---|---|---|
| `common-4` … `common-8` | 786, 1,514, 1,621, 1,296, 1,000 | answers: words a twelve-year-old knows and a tired adult is glad to see. Base forms. No plurals, no word with a US/UK twin, no brands, no interjections |
| `familiar` | 10,410 | well-known words that are no answers: function words, irregular forms, twins, informal words, wrong tone. Base forms, 3 to 8 letters |
| `deny` | 347 | never generated, never left in random letters. Exact matches only |
| `extra` | 99 | everyday words the package lacks (2 to 8 letters). Playable; never answers, never deep finds |
| `quiet` | 344 | well-known words nobody should be asked for: product and character names, words that put people down. Playable; never expected, never deep finds |

The deny list has four groups, kept in one sorted file without headings: slurs of every kind, including ones the
dictionary does not hold; explicit sexual terms; death and violence; and serious illness, self-harm and hard
drugs. New entries are base forms: `isDeniedForm` and `isDeepFind` cover the endings. A form is listed as well where a
puzzle must not leave it in random letters, because `isDenied` is exact. The limit is 400 entries.
Everyday negatives (sad, hurt, lost) are not denied, just not answers. Mild swears are not denied either.

To change a list:

```bash
# edit data/<list>.txt, any order, then
node src/kits/word-kit/scripts/lint-lists.mjs --fix     # sorts; moves rule breakers to .tmp/word-kit/rejected.txt
node src/kits/word-kit/scripts/build-dict.mjs           # only after a change to extra.txt or the word-list package
node scripts/check.mjs word-kit
```

`dict-*.txt` and both manifests are generated and committed; a test fails when one is out of date. Changing any
list changes `Dictionary.version`, and `word-puzzle-kit` then has to rebuild its ring pack (its README says how): a ring that can
spell a newly denied word fails its tests. **An ordinary word is celebrated as a deep find?** Add its base form to
`familiar.txt`, or to `quiet.txt` if it is unkind or a brand. `lists.test.ts` holds 330 ordinary words that must never
be one. It will still happen now and then with words of 6 to 8 letters, where the list is a best effort.

## 12. Differences from the spec

- **Reward reasons** are readable ("Vouched for a word", "Found a rare word", "25 deep finds"), because the services
  show them to people. The spec's slugs are not used.
- **Identity** comes from the SDK's `session.get()`, not from hooks, so `recordFind` works before any hook is mounted.
- **Queued finds** are also sent on the browser's `online` event and every 20 seconds while something is waiting.
- **A lost answer.** If our own create reached the server but its answer did not, the retry recognises the find as
  ours and still pays for it.
- **The milestone feed line** is written only by the phone whose grant was not a duplicate.
- **Denied words** are also filtered out of `common(len)` and `familiar(len)` when a dictionary is built, not only by the lint.
- **The deny list** may hold 400 entries, not 300. The missing slurs did not fit, and the inflected entries had to stay:
  the puzzle kits look words up with the exact `isDenied`.
- **`isDeniedForm`** is an addition, asked for by `word-tiles-kit`.
- **Asks** offer their notification every time. The spec (4.12) has the kit keep a 30-minute window of its own; together
  with the service's hour that left later asks unannounced. Withdrawing the last ask also clears the notification.
- **Forms of a denied word** (plural, tense, -er, -est, -ly) are never deep finds either. The spec only excludes the denied word itself.
- **`quiet.txt`** is an extra authored file, asked for by `word-puzzle-kit`: words that are too well known to be deep finds and too
  unkind (or too much of a brand) to be expected. The loader hands them to `createDictionary` as part of `extra`.
- **File names** differ from the suggestion: `lexicon-store.ts`, `finds-store.ts`, `runtime.ts`, `hooks.ts`.
- **Known limits.** `sharesStem` has the false positives listed in section 3. A vouched word is not in prefix ranges,
  so a grid search does not find it; `checkWord` does accept it.

## 13. Working on this kit

| Where | What |
|---|---|
| `normalize` `hash` `marks` `scoring` `stems` `seal` `dictionary` `check` | pure logic |
| `lexicon-core` `finds-core` | the rules of vouching and finding, pure |
| `lexicon-store` `finds-store` | the same on top of `platform.ts` (SDK, services, storage) |
| `assets` `loader` `loaded` `version` `runtime` `hooks` | loading and the app-wide instances |
| `testing.ts` | the public test entry; `test-platform.ts` is a fake server for this kit's own tests |
| `dev/demo.html` | a page to try words, vouch and collect finds: `http://127.0.0.1:5173/src/kits/word-kit/dev/demo.html` (`?word=otter`, `?theme=dark`) |
| `e2e.play.mjs` | two phones on that page: `node scripts/play.mjs word-kit`, and once more with `--unpaired` |
