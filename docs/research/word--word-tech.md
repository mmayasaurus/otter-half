# Word games for two — dictionaries and puzzle generation in the browser

Research domain: Word games for two. Angle: dictionaries and puzzle generation with no server logic.

Evidence legend used throughout:

- **[M]** measured in this session against the installed `word-list@4.1.0` package (Node 22-class V8 on a
  cloud VM; expect mid-range phones to be roughly 3-6x slower on CPU-bound numbers).
- **[S]** taken from web search results in this session (source in section 9).
- **[K]** prior knowledge that could not be re-verified here because `github.com` and `norvig.com` were not
  reachable from this session. Treat exact figures marked [K] as approximate until checked.

---

## 1. Headline findings (read this first)

1. **The installed dictionary is big, permissive and already usable, but it is a guess-validation list, not an
   answer list.** `word-list` = 274,137 words, 2.81 MB raw, 715 KB gzip, 578 KB brotli [M]. A random sample of
   its five-letter words is mostly unfamiliar to a normal adult [M], so every puzzle that *chooses* a word needs
   a second, much smaller "common words" list.
2. **Ship a trimmed core.** Words of 3-8 letters are 115,411 words = 895 KB raw, 286 KB gzip, 207 KB brotli [M].
   That covers every game in this domain. Lazy-load it once, cache it in the service worker.
3. **A plain `Set` is the right structure.** Full list as array + `Set` costs about 21 MB of heap; the 3-8 core
   costs about 7 MB; lookups are about 0.13 microseconds [M]. Tries, DAWGs and succinct tries save download
   bytes only marginally after brotli and cost real engineering time. Skip them.
4. **Prefix search needs no extra structure.** Keep the sorted word array and narrow a `[lo, hi)` range with
   binary search as the search path grows. A prefix `Set` would need 599,107 entries [M].
5. **The package's profanity filter is uneven.** Mild everyday words are missing (so players will hit "not a
   word" on things they consider normal), while a few ethnic slurs are still present [M]. A small deny list is
   needed for anything the app *generates*, and a couple-approved custom lexicon fixes the false rejections.
6. **The package cannot be imported in the browser as-is.** Its `index.js` uses `node:path`/`node:url` and its
   `exports` map exposes only `.` [M]. A build-time script must read `words.txt` and emit the kit's data files.
7. **Generated puzzles must be stored, not re-derived.** Two phones can run different cached PWA builds, so
   "same seed" does not guarantee "same puzzle". The first opener generates and writes the puzzle to a synced
   document with compare-and-set; the partner reads it.
8. **Crosswords have a clue problem, not a fill problem.** With no runtime AI and no clue bank, the realistic
   options are partner-written clues, clue-free fill-in puzzles, or mechanical clue types.
9. **Network note for builders:** this session could not reach `github.com` or `norvig.com`. Do not plan on
   downloading ENABLE, frequency tables or profanity lists at build time unless they arrive through npm.

---

## 2. Inventory: openly licensed English word lists

| List | Size | License | Character | Notes |
|---|---|---|---|---|
| `word-list` npm 4.1.0 (already installed) | 274,137 words, 2-28 letters, 2.81 MB [M] | MIT package; upstream is the list behind a well-known letter-tile game [S], upstream repo believed CC0 [K] | Very inclusive, tournament-style, includes archaic and dialect words | "Many common bad words filtered out" per readme [M]. Lowercase a-z only, one word per line, sorted. |
| ENABLE (`enable1.txt`) | about 172,800 words [S: "over 172,000"; K: 172,820] | Public domain, released by its compiler [S] | The classic free word-game list; American spellings; no proper nouns | ENABLE2K is a slightly larger revision; a 2025 exact-optimum letter-grid paper used it [S]. |
| 12dicts `2of12inf` | about 81,500 entries [S] | Public domain [S] | "Words most people know" plus inflections; American | Maintainer warns of a higher error rate than his other lists [S]. Best free "reasonable adult vocabulary" list. |
| 12dicts `3of6game` | not confirmed | Public domain [S] | International game list (US + UK spellings) | Described by its author as the list most likely to be used for coding word games [S]. |
| 12dicts `2of5core`, `6of12` | 6of12 = 32,153; 2of12 = 41,236 [S] | Public domain [S] | Core vocabulary tiers | Good raw material for an answer list. |
| SCOWL (sizes 10-95) | size 10 = 4,427 words; size 60 adds 14,551; size 95 adds 227,633 (2020 release) [S] | Permissive, BSD/MIT-style with attribution notices; built largely from public-domain inputs [S] | Tiered by commonness: 35 small, 50 medium, 60 spell-check default, 70 large, 80+ obscure [S] | The tiers are a ready-made commonness signal. npm `wordlist-english` exposes tiers 10-70 as JSON keys such as `english/10` [S]. |
| Wordnik open wordlist | not confirmed, roughly 198k [K] | Believed MIT [K]; a separate paid dataset adds frequency and offensive-term labels [S] | ENABLE-derived game list, modernised | Paid tier exists precisely because labels and frequency are the valuable part [S]. |
| npm `an-array-of-english-words`, `a-set-of-english-words` | about 275,000 [S] | permissive | Same upstream as `word-list` | No advantage over what is installed. |
| npm `@skedwards88/word_lists` | n/a | n/a | Game lists with a profanity list already subtracted [S] | Shows the standard pipeline: base list minus deny list, split by commonness. |
| Tournament lists (TWL, Collins) | 190k-280k | **Proprietary** [S] | Official competitive lists | Do not ship. |

Length distribution of the installed list [M]:

| Length | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16+ |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Words | 124 | 1,300 | 5,469 | 12,578 | 22,342 | 33,192 | 40,530 | 41,139 | 35,784 | 28,045 | 20,405 | 13,953 | 9,202 | 5,807 | 4,267 |

Quality probes on the installed list [M]:

- Both US and UK spellings are present (`color`/`colour`, `realise`). This removes a classic complaint.
- Some modern words are missing (`selfie`, `emoji`, `vape`, `zen`, `ok`, `ew`); `email` and `twerk` are present.
- Thirty random five-letter words included only about ten that a typical adult would recognise
  (familiar: forge, macho, going, begun, totem, folly, poked, books; unfamiliar: sposh, zoaea, steil, krang,
  wizes, sikas, temes, slive, potes, begem, dawts ...). **Never pick answers from this list directly.**
- The filter removed many mild words (several everyday mild swears, body words and the plural of "ass" are
  absent, while substrings like `cocktail`, `assess`, `hellish` survive, so the filter is exact-match).
  Words such as `kill`, `drunk`, `beer`, `naked`, `suicide`, `heroin` are present.
- Of eight ethnic slurs probed, three are still in the list. A deny list is mandatory for generated content.

---

## 3. Inventory: word-frequency data (for choosing common answers)

| Source | Size | License | Fit |
|---|---|---|---|
| SCOWL tiers via npm `wordlist-english` | tiers 10/20/35/40/50/55/60/70 [S] | SCOWL permissive terms; check the package's Copyright file [S] | Easiest: intersect tier <= 35 or <= 50 with our dictionary. No numeric frequency, just tiers. |
| 12dicts core lists | 32k-41k [S] | Public domain [S] | Cleanest license. Not on npm as far as found; needs a download. |
| SUBTLEX-US via npm `subtlex-word-frequencies` | 74,286 words with counts [S] | Package ISC; SUBTLEX authors allow any use with credit [S] | Film-subtitle frequency tracks "words people actually know" better than book corpora. |
| `wordfreq` (Python project data) | many languages | Code Apache; **data CC BY-SA 4.0** [S] | Share-alike on derived data. Fine for a public repo with attribution, but adds obligations. |
| OpenSubtitles frequency lists (`FrequencyWords`, `en_50k`) | 50k rows | Code MIT, **content CC BY-SA 4.0** [S] | Same share-alike caveat. |
| Google Books Ngrams 1-grams | huge | CC BY 3.0 per mirrors; attribution required [S] | Too big to process casually; book-biased. |
| Web-corpus unigram counts (`count_1w.txt`, 333k rows [K]) | about 5 MB [K] | Unclear for the data itself [S: not found] | Avoid unless the license is confirmed. |
| Five-letter list ordered by commonness from a classic graph-algorithms textbook dataset | 5,757 words; its ladder graph has 14,135 edges [K] | Redistribution terms restrict modification [K] | Useful as a reference point only. |

How the best-known five-letter guessing game handled it: 2,315 curated answers versus 12,972 accepted
guesses, with no overlap between the "answers" and "extra guesses" files; most accepted guesses are words that
would never be an answer [S]. One low-reliability source says the answer list was hand-picked by a person
close to the author, judging familiarity [S, unverified]. **Lesson: the answer list is editorial content.**

Recommendation for Otter Half (no new packages required for v1):

- **Answer lists are freshly authored content.** The word kit ships `common-4.txt` ... `common-8.txt`
  (target about 600 four-letter, 1,500 five-letter, 1,500 six-letter, 1,200 seven-letter, 800 eight-letter
  words) written by the builder, with a unit test asserting every entry is in the dictionary, is not in the
  deny list, has no trailing-`s` plural duplicates, and the file is sorted and unique. About 5.6k words is
  roughly 40 KB raw, 15 KB compressed.
- "Later": add a dev-only frequency package and regenerate tiers (`common`, `familiar`, `rare`) at build time.

---

## 4. Inventory: profanity and slur filtering

| Source | License | Shape | Notes |
|---|---|---|---|
| LDNOOBW ("List of Dirty, Naughty, Obscene and Otherwise Bad Words"), npm `naughty-words` | CC BY 4.0, attribution required [S] | Roughly 400 English entries including phrases [K] | The usual base list; used by `@skedwards88/word_lists` [S]. |
| npm `profane-words` | WTFPL [S] | "Semi-comprehensive" flat list [S] | Larger, noisier. |
| npm `@dsojevic/profanity-list` / `randolf/profanity-list` | not confirmed | Entries carry severity ratings, tags and exceptions [S] | Severity tiers map well onto our PG-13 default plus opt-in tier. |
| npm `cuss` | MIT [K] | Words with a 0-2 "sureness" rating [K] | Rating helps separate slurs from words that are only sometimes rude. |
| npm `obscenity` | MIT [K] | Pattern matcher for free text | For chat, not for dictionary work. |

Design consequences:

- Three separate needs, three separate rules:
  1. **Accepted guesses**: be generous. Two consenting adults in a private space; rejecting a mild word feels
     prudish and broken. Accept anything in the dictionary plus the couple's custom lexicon.
  2. **Generated content** (answers, ring letter sets, grid filler, crossword fill): strict. Subtract a
     hand-written deny list of about 150-300 entries covering slurs, sexual terms, and grim words (death,
     violence, illness, drugs) that would feel bad as a cheerful daily answer.
  3. **Accidental words in random letters** (word-search filler, letter grids): scan the finished grid in all
     directions for deny-list entries of 4+ letters and re-roll filler if found.
- Exact-match filtering only. Substring filtering produces the classic false-positive problem (innocent words
  containing a rude substring), which the installed list correctly avoids [M].
- The deny list is authored content in the repo; write it once in the word kit, never per game.

---

## 5. Compact dictionary structures on phones

Measured on the installed list [M]:

| Representation | Download raw | gzip -9 | brotli 11 | Heap after load | Lookup | Build |
|---|---|---|---|---|---|---|
| Full list, newline text (274k) | 2,805 KB | 715 KB | 578 KB | array 10.9 MB + Set 10.5 MB | 0.13 us (Set) | split 7 ms, Set 63 ms |
| 2-15 letters (270k) | 2,728 KB | 701 KB | 567 KB | about 20 MB | same | same |
| 3-9 letters (157k) | 1,306 KB | 394 KB | 297 KB | about 11 MB (est.) | same | about 40 ms |
| **3-8 letters (115k), recommended core** | **895 KB** | **286 KB** | **207 KB** | **about 7 MB** (Set part 2.6 MB) | same | about 30 ms |
| 4-7 letters (74k) | 525 KB | 177 KB | 123 KB | about 4.5 MB (est.) | same | about 20 ms |
| 3-6 letters (42k) | 264 KB | 97 KB | 62 KB | about 2.5 MB (est.) | same | about 10 ms |
| 5 letters only (12,578) | 75 KB | 33 KB | 17 KB | under 1 MB | same | 3 ms |
| Front-coded (shared-prefix length + suffix), full | 1,155 KB | 385 KB | 310 KB | same after decode | same | decode about 30 ms |
| Front-coded, 3-8 | 445 KB | 148 KB | 128 KB | same after decode | same | decode about 15 ms |
| Sorted array + binary search (no Set) | same as text | | | array only | 0.94 us | none |
| Object trie (one JS object per node) | n/a | | | 606,247 nodes, tens of MB | slow | 200 ms |
| DAWG (minimised trie) in a `Uint32Array` | about 740 KB at 4 bytes/edge | | | under 1 MB | about 1 us | 79,995 nodes, 189,287 edges; 150 ms to minimise offline |

Published reference points: a succinct trie squeezed 80,000 words from 611 KB to 216 KB, 132 KB gzipped,
usable without decoding [S]; a later analysis found the succinct trie best for memory but tries generally
expensive to parse at load [S]; a DAWG beats a trie as lists grow because it also merges common endings, but a
DAWG cannot be stored succinctly [S]; one trie library benchmarks a 178,692-word list at 1,584,476 raw bytes [S].

Conclusions:

- **Text + `Set` wins.** Brotli already removes most redundancy that a trie removes structurally: plain text
  at 207 KB versus front-coding at 128 KB is a saving of 80 KB once, at the cost of a custom decoder and tests.
  If the team wants a cheap win, front-coding is twenty lines and the only trick worth doing.
- **Memory is fine.** 7 MB for the core on a phone with 4-8 GB is nothing. Do not hold both the raw string and
  the array: drop the string after `split`.
- **Lazy loading plan.**
  - The word kit exposes `loadDictionary(): Promise<Dictionary>` that fetches a hashed static asset
    (emit it as a file and reference it with `new URL(..., import.meta.url)` so it is not inlined into JS;
    inlining a 900 KB string literal into a chunk slows parse and defeats streaming).
  - Service worker precaches it after first use so solo play works offline.
  - Split by need: `dict-5.txt` (17 KB brotli) lets the five-letter game start instantly; `dict-core.txt`
    (3-8) loads in the background for everything else; `dict-long.txt` (9-15) only if a game needs it.
  - Parse in a Web Worker only if profiling on a real phone shows a visible hitch (30 ms desktop is
    roughly 100-200 ms on a slow phone; a loading shimmer covers it).
- **Build step.** A Node script in the kit (`scripts/build-dict.mjs`) does
  `import path from 'word-list'` then `fs.readFileSync(path)`, filters by length, subtracts nothing (guesses
  stay generous), and writes the text assets. This is required because the package's browser import does not
  work and its `exports` map blocks `word-list/words.txt` deep imports [M].
- **Prefix queries without a trie** (letter-grid solvers, crossword fill):

```ts
// words: string[] sorted. Range [lo,hi) = all words starting with the current prefix (length d).
// Extend by char c: binary-search inside the range on the character at index d.
function narrow(words: string[], lo: number, hi: number, d: number, c: string): [number, number] {
  let a = lo, b = hi;
  while (a < b) { const m = (a + b) >> 1; (words[m].length <= d || words[m][d] < c) ? a = m + 1 : b = m; }
  const start = a; b = hi;
  while (a < b) { const m = (a + b) >> 1; (words[m].length > d && words[m][d] <= c) ? a = m + 1 : b = m; }
  return [start, a];           // empty range => dead prefix, prune
}
// A word is complete when words[lo].length === d (the shortest word sorts first in its range).
```

  Zero extra memory, and each step is two binary searches on a shrinking range.

- **Other cheap indexes** (build lazily per game, all [M]):
  - Letter-mask index for ring puzzles: 26-bit mask per word, `Map<mask, wordIds[]>`; 47,793 distinct masks
    among the 147,171 words with length >= 4 and at most 7 distinct letters.
  - Anagram index: `Map<sortedLetters, words[]>`; 91,462 classes for words up to 8 letters, largest class 13.
  - Ladder buckets: `Map<"c_ld", words[]>`, one entry per word per position.
  - Pattern index for cipher hints: 61,116 distinct letter patterns; 45,291 words have a unique pattern.

---

## 6. Puzzle generation algorithms

All generators take a seeded random function from the Game kit, use only integer and basic float arithmetic
(no `Math.sin`-style tricks, no reliance on object key order), and are pure functions with unit tests.

### 6.1 Letter grid with a guaranteed word count

Measurements with frequency-weighted random letters and the full dictionary [M]:

| Grid | Mean words (3+ letters) | Min | Max | Boards with 100+ words | Solve time |
|---|---|---|---|---|---|
| 4x4 | 126 | 10 | 453 | 63% | 0.86 ms |
| 5x5 | 258 | 59 | 615 | 96% | 2.0 ms |

Algorithm:

1. Draw letters. Either sample from a weighted bag (vowels about 40%) or roll a set of our own originally
   designed letter dice (16 dice, 6 faces each, each die mixing a vowel-heavy and consonant-heavy side so no
   roll is vowel-free). Treat `q` as a `qu` tile.
2. Optional planting: choose a 7-8 letter word from the common list, lay it along a random self-avoiding
   king-move path (depth-first walk with shuffled neighbour order), then fill the remaining cells from the
   bag. This guarantees a satisfying long word exists.
3. Solve: depth-first search from every cell over 8 neighbours, visited cells in a bitmask, pruning with
   `narrow()` above. Record each found word with one path (needed for hints and end-of-round reveal).
4. Score the board against the **common** list, not the full list: accept when common-word count is inside the
   difficulty band (suggested 4x4: 35-90; 5x5: 80-180), at least one common word has 6+ letters, and no
   deny-list word of 4+ letters appears.
5. Reject and redraw from the same random stream otherwise. Because solving costs about 1 ms, twenty retries
   are invisible. Cap at 200 tries, then fall back to planting.
6. Optional polish: hill-climb by changing one cell and keeping the change when the count moves toward the
   band. Published work uses hill climbing and simulated annealing to maximise score, notes local maxima as
   the main risk, and in 2025 the exact best 4x4 board for one public-domain list was proven (1,045 words) [S].
   We want "pleasant", not "maximal", so reject-and-redraw is enough.

Store in the puzzle document: grid letters, generator version, common count, total count. Never the word list
itself (both phones compute it).

### 6.2 Spelling-ring letter sets with pangrams

Facts from the installed list [M]:

- 20,454 distinct seven-letter sets have at least one pangram; 10,641 of them avoid the letter `s`
  (excluding `s` stops plural spam, a rule used by the best-known example of this genre).
- Each set gives 7 puzzles (one per centre letter); every one keeps its pangram [S].
- With the **full** dictionary, answer counts are far too high: of 7,455 sampled puzzles, 1.5% had under 20
  answers, 2.6% had 20-30, 8.9% had 31-50, 17.9% had 51-80, 36.3% had 81-150, and 32.8% had more than 150.
  Required answers must come from the common list; full-list words become optional bonus finds.
- Enumerating all 7,455 puzzles took 16 ms, so runtime generation is trivially cheap.

Algorithm:

```ts
// Precompute once: mask(word) = OR of 1 << (ch - 97). byMaskCommon / byMaskAll: Map<number, number[]>.
// Candidate sets = masks with popcount 7 that have a COMMON pangram and no 's'.
function answers(M: number, centreBit: number, byMask: Map<number, number[]>) {
  const out: number[] = [];
  for (let sub = M; sub; sub = (sub - 1) & M)          // all 127 non-empty submasks of M
    if (sub & centreBit) { const w = byMask.get(sub); if (w) out.push(...w); }
  return out;
}
```

1. Seeded pick of a candidate set, then try its seven centres in seeded order.
2. Accept when required (common) answers number 20-45, the longest non-pangram answer is 6+ letters, at least
   one pangram is common, no required answer is on the deny list, and bonus (full-list) answers are under 150.
3. Tiers are percentages of the maximum common-list score, so they scale to any puzzle.
4. Best practice: run this at build time, keep about 1,500-3,000 vetted puzzles as 7-character strings
   (centre first), 8 bytes each, about 20 KB. The daily puzzle is then an index into a seeded shuffle.
   This removes any chance of a rude or miserable set and makes the daily immune to dictionary changes.
5. A pangram-first variant is a strong couples feature: a partner types any word with exactly 7 distinct
   letters; the generator picks the centre that yields the best answer count and reports the stats.

### 6.3 Word ladders with breadth-first search

Graph facts [M]:

| Length | Words | Edges | Mean degree | Isolated words | Build time |
|---|---|---|---|---|---|
| 4 | 5,469 | 35,808 | 13.1 | 60 | 54 ms (brute force), faster with buckets |
| 5 | 12,578 | 43,905 | 7.0 | 799 | 111 ms |

A full search from one four-letter word reached 5,393 of 5,469 words (98.6%) in 11 ms, with a maximum distance
of 11 and most words 3-6 steps away (distance histogram: 1 -> 18, 2 -> 161, 3 -> 852, 4 -> 2,036, 5 -> 1,638,
6 -> 467, 7 -> 143, 8+ -> 77). The classic cold-to-warm example is 4 steps.

Algorithm:

1. Buckets: for each word and each position `i`, key = word with `_` at `i`; neighbours of a word are the
   union of its `L` buckets. Build is `O(N * L)`.
2. Build **two** graphs: the common graph (answer list only) and the full graph.
3. Generate: seeded start word from the common list; breadth-first search over the common graph; choose the
   target uniformly among words at exactly distance `d` (easy 3, medium 4-5, hard 6-7). The shown solution
   therefore uses only familiar words.
4. Par = shortest distance in the **full** graph (can be shorter than the common path); players may step
   through any dictionary word.
5. Hints: one search from the target gives a distance map; a hint is any neighbour whose distance is one less.
   "Warmer / colder" feedback after each move is the same map.
6. Reject puzzles where start and target share more than `L - 2` letters in place, or where either end has
   fewer than 3 common neighbours (dead-feeling starts).
7. Variants from the same machinery: add or remove one letter per step (buckets keyed by deletion),
   anagram-then-change steps, and two-ended co-op where partners build toward each other from opposite ends.

### 6.4 Cryptograms

1. Key: a seeded permutation of the alphabet with no fixed points. Use the single-cycle shuffle (for `i` from
   25 down to 1, swap with a random index strictly below `i`), which guarantees no letter maps to itself.
2. Text: freshly written lines or a note typed by the partner. Do not bundle quote collections.
3. Solvability gate (pure function, unit tested): at least 60 letters, at least 12 distinct letters, at least
   two words of 1-3 letters; otherwise reveal `ceil((80 - letters) / 15)` starter letters, choosing the most
   frequent cipher letters.
4. Check: compare the player's mapping only on letters that occur. Keep the plaintext in a **private**
   document of the author until solved so it cannot be read from the partner's local cache.
5. Helpers the dictionary enables: pattern index lookups ("words shaped like 1-2-2-3-4"), letter-frequency
   bar for the cipher text, conflict highlighting when two cipher letters map to one plain letter.
6. Variants: number code (1-26), symbol code drawn as sea-creature glyphs, keyword ciphers where the key is a
   word meaningful to the couple.

### 6.5 Word-search grid filling

Measured: 12 words of 4-8 letters placed in a 10x10 grid in 683 random attempts, 4.8 ms [M].

1. Sort words longest first. Reject words longer than the grid side.
2. For each word, enumerate every legal (cell, direction) placement; a placement is legal when each cell is
   empty or already holds the same letter. Score = number of overlapped cells. Choose by seeded weighted pick
   favouring overlap (denser, more interesting grids). Fall back to any legal placement.
3. Directions by difficulty: easy = right and down; medium adds the two forward diagonals; hard = all 8.
4. Fill blanks. Easy: weighted random letters. Hard: sample only from letters used by the hidden words, which
   creates near-misses.
5. Post-scan in all 8 directions: (a) every target word must occur exactly once, (b) no deny-list word of 4+
   letters. Re-roll filler cells involved in a hit; restart with the next seed after 20 failures.
6. Phone sizing: 8x8 to 10x10 only. At 360 px wide, 10 columns leaves 34 px cells, the floor for drag
   selection; 12 columns is too small.
7. User-supplied words (names, places, in-jokes) skip dictionary validation entirely; uppercase, strip
   spaces and punctuation, cap at grid side.

### 6.6 Mini-crossword filling

Measured reality check: naive row-by-row backtracking for a fully open 5x5 (ten interlocking five-letter
words) over all 12,578 five-letter words succeeded only 3 times in 20 within a 200,000-node budget (about
20 ms per attempt) [M]. With a common-only list it is harder still, and results from the full list are
unreadable. So:

1. Use templates with blocked cells. Author about 12 original 5x5 and 6x6 patterns with 2-6 blocks, rotational
   symmetry, no two-letter slots, every white cell in both an across and a down word. Slots are then mostly
   3-5 letters.
2. Index: `idx[len][pos][letter] -> sorted Uint16Array of word ids` over the common list plus a "familiar"
   tier for 3-letter glue words.
3. Search: pick the slot with the fewest remaining candidates (most-constrained first), try candidates in
   seeded order, forward-check every crossing slot (intersection of id arrays must be non-empty), no repeated
   words, backtrack. Budget 30,000 nodes, then next template or seed.
4. Strongly preferred: run this at build time and ship 300-600 finished grids (25-36 characters each, under
   20 KB), reviewed for tone. Runtime generation is the fallback, not the plan.
5. Clues, the real problem. Options, cheapest first:
   - **Partner-written clues**: the app fills a grid; partner A writes clues for the across words, partner B
     for the down words (each sees only their own answers via private documents), then they solve the other's
     half. Needs no clue bank and is inherently a two-player game.
   - **Fill-in puzzles**: show the grid and the list of answers; the task is fitting them. Fully automatic.
   - **Mechanical clues**: scrambled letters, vowels removed, first-and-last letter plus length, "one letter
     away from X". Fully automatic, lighter feel.
   - A hand-written clue bank for the common list is a large content task (thousands of clues); defer.
6. Published generators confirm the pattern: scored lexicons with a minimum-popularity threshold give the best
   fills; simple layout generators slow down sharply past about 100 words; tools expose an effort level and
   warn that some lists will not interlock [S].

### 6.7 Other generators the same kit supports

- **Five-letter guess scoring**: two passes. Pass 1 marks exact matches and decrements a per-letter count of
  the answer; pass 2 marks "present" only while that letter's count is positive. The single-pass shortcut gets
  repeated letters wrong and is the most common bug in this genre.
- **Rack and sub-word puzzles**: choose a 6-8 letter common word as the rack; answers = every sub-multiset
  found in the anagram index (128 subsets for 7 letters). Accept when common answers number 15-40.
- **Scramble**: seeded shuffle until the result differs from the answer, is not itself a word in the
  dictionary, and is not on the deny list.
- **Hidden-word rows, missing-letter pairs, word chains (last letter starts next)**: all reduce to dictionary
  membership plus the buckets above.

### 6.8 Daily puzzle seeding so both partners get the same puzzle

Common practice on backend-free daily games: seed a small generator (mulberry32 is the usual choice) from the
calendar date as `YYYYMMDD` or a string hash of it; some sites key on the UTC date so everyone shares a
puzzle, others moved to local midnight so the new puzzle arrives at a sensible hour; date-derived seeds are
predictable, so tomorrow's puzzle can be previewed by changing the clock [S].

For a two-person app the usual advice is not enough. Recommended scheme:

1. **Day key comes from the Raft, not the device.** Use the platform's local-day helper with one Raft-level
   time zone and rollover hour (suggest 04:00 so late-night play counts as "today"). Two partners in different
   zones must share one day key.
2. **Seed** = 32-bit string hash (FNV-1a or the Game kit's hasher) of
   `"<moduleId>|<puzzleKind>|<dayKey>|<raftId>"`. Including the Raft id makes each couple's puzzles their own
   and makes online spoilers impossible.
3. **Generate once, store, share.** The first partner to open the daily generates it and writes
   `word-<module>.daily/<dayKey>` with compare-and-set on "document does not exist". The other partner always
   reads the stored puzzle. Payload: letters or grid only, plus `genVersion` and `dictVersion`; solutions are
   recomputed locally. If a client's `dictVersion` differs, it still plays the stored puzzle and simply
   validates against its own dictionary.
4. **Why store**: service-worker caching means the two phones can run different builds for days; any change
   to a content file, the generator, or the dictionary would silently produce two different "same" puzzles.
5. **Vetted-list dailies** (ring sets, crossword grids, answer words): index =
   `permutation(seed-of-year)[dayOfYear]`, a seeded shuffle of the list so no repeats within a cycle; append
   only at the end of content files so existing indexes stay stable.
6. **Determinism hygiene**: integer-state generators only; never `Math.random`, `Date.now`, locale-dependent
   sorting, or `Array.prototype.sort` without an explicit comparator; add a golden-value unit test
   (`seed 12345 -> exact grid`) per generator.
7. **Archive and practice** seeds use the same function with a different `puzzleKind`, so unlimited play never
   spoils a future daily.

---

## 7. What people love / what people complain about

### What people love

- **One shared puzzle per day** that everyone (here: both partners) gets, enabling comparison afterwards. The
  whole backend-free daily genre is built on this [S].
- **Familiar answers, generous guesses**: the two-list design (small curated answers, large accepted list) is
  why the most popular guessing game feels fair [S].
- **Seeing what you missed** after the round, especially the long word that was hiding in plain sight.
- **Pangram moments**: every ring puzzle guaranteeing at least one all-letters word gives a reliable peak [S].
- **Instant, offline validation**: no network wait on each guess; a bundled dictionary makes this free.
- **Graded goals instead of all-or-nothing**: tiers as percentages of the maximum keep huge solution sets from
  feeling unfinishable.

### What people complain about

- **"That IS a word."** Ordinary words rejected because a curated list calls them obscure, hyphenated or
  regional; British spellings rejected are a recurring irritation [S].
- **"That is NOT a word."** Tournament-style lists accept strings most people have never seen, which feels
  like the opponent is cheating with nonsense; common words missing while rare ones are accepted [S].
- **Disputed list changes**: adding questionable entries to an official list angered its community [S].
- **No way to dispute**: games that silently block invalid plays remove the social "challenge" ritual [S].
- **Over-zealous or inconsistent profanity filtering** (confirmed in our own installed list [M]).
- **Day rollover confusion** across time zones; some services switched models because of it [S].
- **Predictable or mismatched dailies** when seeds come straight from the device clock [S].
- **Unreadable generated crosswords**: fills made from unscored lists are full of junk entries, hence the
  emphasis on scored lexicons in serious tools [S].
- **Bloat**: multi-megabyte dictionaries and slow first loads on phones motivated a whole literature on
  compressing word lists for the browser [S].

---

## 8. Ideas for Otter Half

All names are original working titles. Each idea follows from a finding above.

1. **Raft lexicon ("That's a word!" appeals).** When a guess is rejected, a button sends it to the partner:
   "Vouch for this word?". Approved words join a synced custom lexicon (`word-kit.lexicon/<word>`), accepted
   from then on in every free-play mode. Solves missing modern words, names and in-jokes, and turns the
   biggest complaint in the genre into a small ritual between two people.
2. **Deep-sea finds.** Any valid word that is in the dictionary but not on the common list is a "deep-sea
   word". The first time either partner plays one, it is added to a shared collection with who found it and
   in which game. Obscure words become collectibles instead of grievances.
3. **Tide Table (one daily seed for the whole arcade).** A single Raft day key and seed feeds every daily word
   puzzle; the first opener generates and stores, the partner reads. A "today's tide" card shows which dailies
   each partner has done, with results hidden until both finish.
4. **Kelp Ring co-op.** A seven-letter ring puzzle with one shared found-words list; each word carries its
   finder's colour. Tiers are a percentage of the common-list maximum; the final tier needs at least one word
   from each partner. Full-list extras count as bonus deep-sea finds.
5. **A ring from a word I chose for you.** A partner types any word with seven distinct letters; the
   generator picks the centre giving 20-45 common answers and shows the puzzle stats before sending. The
   chosen word is the hidden pangram.
6. **Half-ring.** Each partner sees only four of the seven letters (the centre is shared) and must talk or
   chat to work out the full set before the big words become findable. Uses private documents for each half.
7. **Ladder relay.** A generated ladder where partners alternate rungs as async turns. Par is the full-graph
   shortest path; finishing at par earns the couple a Pearl. The distance map powers a shared
   "warmer / colder" otter.
8. **Meet in the middle.** One partner climbs down from the start word, the other climbs up from the target;
   the ladder is complete when their latest words are one letter apart. Truly cooperative, works live or async.
9. **Secret word swap.** Each partner sets the other's five-letter answer (private document). A commonness
   meter warns "this is a deep-sea word, are you sure?" when the word is off the common list, keeping it fair
   without forbidding mischief.
10. **Same grid, separate timers.** A seeded letter grid with a guaranteed 35-90 common words. Each partner's
    two-minute clock starts when they open it; found lists are private until both finish; only words the
    other did not find score. The reveal animates overlaps cancelling out.
11. **Clear the tide pool.** Co-op letter grid: a tile dims once every common word through it has been found
    (the solver's stored paths make this cheap). The pair wins by dimming the whole grid.
12. **Sealed notes.** A partner writes a short note; the app enciphers it with a seeded no-fixed-point key and
    runs the solvability gate, adding starter letters for short notes. Solving reveals the note and saves it
    to memories. The plaintext stays private until solved.
13. **Our word search.** One tap builds a word search from the couple's own shared material (list items,
    place names from memories, pet names typed in). User words skip the dictionary; filler is deny-list
    scanned. Sent as a small gift with a custom title.
14. **Two Across.** The app fills a mini grid from the common list. One partner writes clues for the across
    answers, the other for the down answers, each seeing only their own; then they solve each other's half.
    No clue bank, endlessly personal, and the only crossword design that works without runtime AI.
15. **Fit the words.** A clue-free fill-in: the grid plus the answer list; partners place words together in
    realtime with visible cursors. Fully auto-generated from stored grids.
16. **Rack rally.** A 7-letter rack guaranteed to contain a common full-length word and 15-40 common
    sub-words. Live mode: both race on the same rack and each word can be claimed once. Async mode: compare
    lists afterwards.
17. **Yesterday's shoreline.** After rollover, each daily shows the full solution set coloured by finder,
    words nobody found, the nearest miss (a typed non-word one letter from an answer), and the day's best find.
18. **Fair-play handicaps.** Per-partner settings backed by the two-tier dictionary: minimum word length,
    extra time, or "common words score double for me". Lets a strong and a casual player enjoy versus modes.
19. **Hint otter.** Hints are computed from the solution set, never authored: letter count grid, first two
    letters, or one lit tile on a stored path. Asking is free; using hints simply shows a small otter badge on
    the result so comparison stays honest without shaming.
20. **Word of ours.** The partner who finishes a daily first may leave a one-line hint or tease for the other
    on the stored puzzle document, visible when they open it.

---

## 9. Suggested word-kit surface (input for the spec writers)

```ts
// src/kits/word-kit/
loadDictionary(scope?: 'five' | 'core' | 'long'): Promise<Dictionary>
interface Dictionary {
  has(word: string): boolean;                 // dictionary OR couple lexicon
  isCommon(word: string): boolean;            // on the authored answer list
  isDenied(word: string): boolean;            // never generate
  words(len: number): readonly string[];      // sorted
  common(len: number): readonly string[];
  narrow(lo: number, hi: number, depth: number, ch: string): [number, number];  // prefix descent
  byMask(mask: number, tier: 'common' | 'all'): readonly string[];
  anagrams(sortedLetters: string): readonly string[];
  neighbours(word: string, tier: 'common' | 'all'): readonly string[];          // ladder graph
  version: string;                             // content hash, stored in puzzle docs
}
dailySeed(moduleId: string, kind: string, dayKey: string, raftId: string): number
generateGrid / generateRing / generateLadder / makeCipher / fillWordSearch / fillTemplate / scoreGuess
```

Data files owned by the kit: `dict-5.txt`, `dict-core.txt`, optional `dict-long.txt` (generated by the build
script from the installed package), `common-4..8.txt`, `deny.txt`, `rings.txt`, `grids-5.txt` (authored or
build-generated then reviewed). Pure-logic units needing tests: every generator with golden seeds, guess
scoring with repeated letters, prefix descent, cipher key has no fixed points, word-search post-scan.

Open risks: answer-list quality depends on authored content; deep-import of the package's text file is blocked
by its `exports` map; phone parse time is unmeasured on real hardware; licenses marked [K] need a direct check
before any additional list is added.

---

## 10. Sources

Direct fetches of `github.com` and `norvig.com` failed in this session (hosts not allowed), so repository
facts come from search snippets or are marked [K].

Word lists and licenses
- https://npmjs.com/package/word-list
- https://github.com/pgblu/Words
- https://www.npmjs.com/package/an-array-of-english-words
- https://www.npmjs.com/package/a-set-of-english-words
- https://metacpan.org/pod/Games::Word::Wordlist::Enable
- https://sources.debian.org/src/scowl/5-4/r/enable/ENABLE.DOC
- https://puzzlecottage.pages.dev/data/
- https://sources.debian.org/src/scowl/2020.12.07-4/README
- https://sources.debian.org/src/scowl/7.1-1/Copyright/
- https://apache.googlesource.com/netbeans/+/refs/tags/18-rc3/nbbuild/licenses/BSD-SCOWL
- https://wordlist.aspell.net/12dicts-readme/
- https://wordlist.aspell.net/12dicts-readme-r5/
- https://wordlist.aspell.net/12dicts-readme-r4/
- https://www.npmjs.com/package/wordlist-english
- https://cdn.jsdelivr.net/npm/wordlist-english@1.2.1/README.md
- https://github-redirect.dependabot.com/wordnik/wordlist
- https://developer.wordnik.com/gameset
- https://developer.wordnik.com/games-license
- https://www.npmjs.com/package/@skedwards88/word_lists
- https://johnresig.com/blog/dictionaries-and-word-lists/

Frequency data
- https://pypi.org/project/wordfreq
- https://github.com/words/subtlex-word-frequencies
- https://github.com/hermitdave/FrequencyWords
- https://registry.opendata.aws/google-ngrams/
- https://books.google.com/ngrams/info
- https://arxiv.org/html/2408.11730v2
- https://web.ma.utexas.edu/users/rusin/wordle/wordlist.html
- https://gist.github.com/scholtes/94f3c0303ba6a7768b47583aff36654d

Profanity lists
- https://github.com/LDNOOBW
- https://raw.githubusercontent.com/LDNOOBW/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words/master/README.md
- https://libraries.io/npm/profane-words
- https://github.com/randolf/profanity-list
- https://www.npmjs.com/package/@dsojevic/profanity-list
- https://huggingface.co/datasets/PeterGraebner/LDNOOBW_V2

Data structures
- https://ejohn.org/blog/dictionary-lookups-in-javascript/
- https://johnresig.com/blog/javascript-trie-performance-analysis/
- https://stevehanov.ca/blog/succinct-data-structures-cramming-80000-words-into-a-javascript-file
- https://github.com/mckoss/dawg/
- https://www.github.com/jnu/tiny-trie

Puzzle generation
- https://en.wikipedia.org/wiki/The_New_York_Times_Spelling_Bee
- https://www.github.com/spswanz/spswanz.github.io/blob/master/spellingbee.md
- https://joshmaxsilverman.github.io/2020-01-06-fast-spelling-bee
- https://notes.billmill.org/blog/2024/03/What_are_the__worst__spelling_bee_pangrams_.html
- https://www.danvk.org/2025/04/23/boggle-solved.html
- https://www.arxiv.org/pdf/2507.02117
- https://cs.uwaterloo.ca/~csk/publications/Papers/kaplan_2001.pdf
- https://github.com/viresh-ratnakar/exet
- https://github.com/MichaelWehar/Crossword-Layout-Generator/blob/master/README.md
- https://printablesworld.pages.dev/en/tools/word-puzzles/mini-crossword/

Daily seeding
- https://dev.to/dilippanicker/picking-daily-words-without-a-server-2al0
- https://dev.to/solsticioapp/a-daily-logic-puzzle-with-no-backend-at-all-1ef6
- https://dev.to/sayajmori/deterministic-daily-draws-same-card-all-day-no-database-1ndc
- https://www.chess.com/announcements/view/daily-puzzles-just-got-more-exciting
- https://noita.wiki.gg/wiki/Daily_Run

User sentiment
- https://boards.straightdope.com/t/nyt-spelling-bee-drives-me-crazy/994739
- https://wordfinder.yourdictionary.com/blog/common-words-with-friends-complaints-and-what-to-do
- https://fivethirtyeight.com/features/new-scrabble-dictionary-disrepects-the-game
- https://forums.ea.com/discussions/pogo-general-discussion-en/scrabble-words-missing-that-are-in-dictionary/10303570
- https://everyday-puzzles-en.helpscoutdocs.com/article/2824-why-are-some-words-not-valid
- https://support.spryfox.com/hc/en-us/articles/218504788

Local measurements: scripts run against `/home/user/otter-half/node_modules/word-list/words.txt` (not saved in
the repository).
