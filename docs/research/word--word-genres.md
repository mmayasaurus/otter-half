# Word games for two — genres and two-player adaptations

Research domain: Word games for two. Angle: word-game genres and how each adapts to exactly two players.
Scope: mechanics, scoring models, variants, session length, two-player models, what is free to use versus
protected, and original concepts for Otter Half. Product names appear below only as research references;
none of them may be used in the app (see section 4).

Evidence labels used in this file:

- **[S]** = confirmed by a source found in this research session (see Sources).
- **[B]** = background knowledge, not re-verified in this session. Treat numbers as approximate.
- **[conflict]** = sources disagreed; the disagreement is stated.

---

## 1. The six two-player models (the lens for everything below)

Every word genre can be re-cut into one or more of these. The brief's "never blocked by an absent partner"
law makes models B, C and F the most valuable.

| # | Model | How it works | Needs both online? | Platform primitive |
|---|-------|--------------|--------------------|--------------------|
| A | Async turn duel | Alternate moves on shared state, hours apart | No | Match kit + compare-and-set |
| B | Same puzzle, sealed compare | Both get the identical seeded puzzle; each result is hidden until both finish, then a side-by-side reveal | No | Seeded RNG + private docs |
| C | Made-for-you puzzle | One partner authors a secret (word, phrase, clue set); the other solves | No | Private doc revealed on solve |
| D | Realtime race | Same board, same clock, live opponent progress | Yes | Live kit (ready check, countdown) |
| E | Co-op shared state | One shared found-list / grid / mistake budget, both contribute any time | No | Synced docs, many small docs |
| F | Ghost race | Play the same seeded board against a recording of the partner's earlier run | No | Seeded RNG + stored timeline |
| G | Hidden-then-reveal | Both answer secretly, then compare (match or clash scoring) | No | Private docs |
| H | Asymmetric co-op | Each partner holds information the other lacks and must communicate through constrained clues | No | Private docs per member |

Model F is the under-used one: almost every "realtime race" genre (grid hunt, anagram sprint, word search)
becomes async-safe if the first player's found-word timestamps are stored and replayed as a live-feeling ghost.

---

## 2. Genre inventory

### 2.1 Letter-feedback word guessing

- **Core rules:** a hidden word of fixed length; each guess must be a valid word; per-letter feedback says
  "right letter, right place", "right letter, wrong place", or "not in word"; limited guesses (commonly six
  guesses for a five-letter word). [B]
- **Lineage (matters for originality):** the feedback idea is old and generic. Bulls and Cows is a
  pencil-and-paper code-breaking game played for a century or more, with position-sensitive feedback. [S]
  Jotto (1955, two players, each writes a secret five-letter word) reports only the *count* of shared letters,
  with no positions. [S] A coloured-peg code-breaking board game used the same family of feedback. [S]
- **Scoring models:** fewer guesses is better (golf scoring); time-based (fastest wins); points per round over
  a best-of-N; "first to crack" in mutual-secret duels. [S]
- **Variants:** word length 4–8; hard mode (revealed hints must be reused); several boards at once; count-only
  feedback (pure deduction, Jotto style); chooser mode where a player *enters* the secret word; shared board
  with a ticking clock where players alternate guesses. [S]
- **Session length:** 2–5 minutes per puzzle. [B]
- **Two-player adaptations seen:** random word per match scored by fewest guesses; one shared board with a
  clock; chooser rotates each round and sits out; blitz race to solve first; set-a-word-for-your-friend links. [S]
- **Why it is fun:** tiny rule set, visible progress on every guess, a satisfying deduction arc, a result that
  compresses into a spoiler-free picture.
- **Couple angle:** the best-known modern version was built by its author as a gift for a partner who loved
  word games, and it spread because of a spoiler-free result grid people posted in group chats, plus the
  one-puzzle-per-day scarcity. [S]

### 2.2 Letter-grid word hunts

- **Core rules:** a grid of random letters (4×4 classic, 5×5 "big"); trace words through adjacent cells
  (including diagonals) without reusing a cell; timed round of 3 minutes (some variants 4). [S]
- **Classic scoring:** 3–4 letters = 1, 5 = 2, 6 = 3, 7 = 5, 8+ = 11; minimum 3 letters; a double-letter
  tile such as "Qu" counts as two letters; **any word found by more than one player is cancelled for
  everyone.** [S] Tie-break in one ruleset: the player with the longer words. [S]
- **Variants:** 5×5 board that disallows 3-letter words [S]; non-adjacent "pick any letters" boards with a
  1/2/3/4/7 table for 3–7 letters [S]; bonus cells (double/triple letter or word) in mobile versions [B];
  swipe-to-trace input on phones [B]; 80–120 second rounds in mobile duels [B].
- **Session length:** 1.5–4 minutes per round; commonly best of three. [B]
- **Two-player adaptations:** realtime same-board race; asynchronous rounds where each plays the same board
  when free and scores are compared; cancellation scoring (rewards obscure words) versus sum-of-all scoring
  (rewards speed). [B]
- **Design note:** random boards vary wildly in quality. Generate with weighted letter dice, then reject boards
  below a minimum word count / minimum long-word count. Showing "all words you missed" afterwards is a big
  part of the fun and the learning.

### 2.3 Tile-crossword board games

- **Core rules:** players hold a private rack of letter tiles drawn from a bag, take turns laying a word that
  connects crossword-style to tiles on the board, score letter values times premium squares, and refill. [B]
- **Classic numbers:** 15×15 board, 100 tiles, 7-tile rack, 50-point bonus for using the whole rack. [B]
  A 2026 entrant from a newspaper publisher is reported to use a rebalanced board and tile values, 100 tiles
  with 3 blanks, a 40-point full-rack bonus, and an end-game rule where both players get an equal number of
  final turns; those specific figures come from one blog and are unverified. [S, unverified numbers]
- **Scoring model:** additive letter values, letter and word multipliers, cross-words score too, full-rack
  bonus, end-game penalty for unplayed tiles. [B]
- **Variants:** smaller "fast" boards (11×11 with fewer tiles) [B]; challenge rules (lose a turn for an invalid
  word) versus free validation (the app simply rejects invalid words); swap / pass; blank tiles; solo versus a
  bot; team play.
- **Session length:** 20–50 minutes total, but usually spread over one to several days at 30–90 seconds a
  turn — the archetypal async couple game. [B][S]
- **Two-player adaptations:** this genre is already two-player async. Notable additions in newer apps:
  post-game analysis that grades each move, separates luck from strategy, and shows best plays missed. [S]
- **Phone note:** a 15×15 board on a 360 px screen gives 24 px cells and forces pinch-zoom. An 11×11 board
  gives about 32 px cells with no zoom. A compact board is both more original and better on a phone.

### 2.4 Anagram and scramble races

- **Sub-genre A, personal-grid race:** each player builds their *own* crossword grid from their own tiles,
  simultaneously, no turns. Reference numbers: 144 tiles; when someone has used all their tiles everyone draws
  one more; a stuck player may swap one tile for three; the round ends when the pool has fewer tiles than
  players; a no-pool variant splits every tile evenly up front for a calmer game. [S]
- **Sub-genre B, steal-the-word (traditional "Anagrams"):** tiles are flipped one at a time into a shared
  pool; anyone may claim a word from the pool, or *steal* an existing word by adding at least one letter and
  rearranging it into a new word. Most words at the end wins. Traditional, long in the public domain. [B]
- **Sub-genre C, letter-set sprint:** given 6–7 letters, find every sub-word before the clock ends; longer
  words score more; finding the full-length word unlocks the next round. [B]
- **Sub-genre D, single scramble:** unscramble one word as fast as possible; rounds of 10. [B]
- **Session length:** 1–3 minutes for C/D; 5–10 minutes for A/B. [B]
- **Two-player adaptations:** realtime race is native to A and B; C and D work as ghost races or sealed
  compare. Stealing (B) is the most interactive mechanic in the whole word-game space and works with two.

### 2.5 Spelling-ring puzzles (small letter set, one required letter)

- **Core rules:** seven letters, one marked as required; make words of at least four letters that include the
  required letter; letters may be reused any number of times; each puzzle guarantees at least one word using
  all seven letters. [S]
- **Scoring:** four-letter word = 1 point; longer words = 1 point per letter; a word using every letter earns
  a +7 bonus. [S]
- **Ranks:** thresholds are percentages of the day's maximum score. One source lists 15 / 25 / 40 / 50 / 70 /
  100 percent for the top six tiers, with the highest named-before-perfect tier at about 70 percent. [S]
  [conflict: another source says 70–80 percent.]
- **Variants:** ordered-letter-pair ("rebus") tiles that must be used in sequence; hint tools showing total
  word count; hint grids of word-count by first letter and length, and two-letter-prefix lists. [S]
- **Session length:** a slow burn — 5 minutes to reach a middle rank, then dipping back in all day. [B]
- **Two-player adaptations:** officially solo, but players already treat it as co-op: forum posters describe
  comparing found-word lists with a friend and filling in what the other missed. [S] A shared found-list is
  the obvious native two-player form and nobody mainstream ships it.

### 2.6 Word ladders and word chains

- **Word ladder:** change one word into another, one letter per step, every step a real word; the shortest
  chain is the best solution. Invented by Lewis Carroll at Christmas 1877 and published in 1879, so fully
  public domain. The original rules allowed changing letters only; looser modern versions also allow adding or
  removing a letter. Carroll also defined two-player scoring rules (not retrieved here). [S]
- **Word chain / last-letter chain:** each word must begin with the last letter (or last sound unit) of the
  previous word; no repeats; optional category restriction; optional minimum length; in the Japanese form a
  word ending in the one sound that cannot start a word loses instantly. [S] [conflict: sources differ on
  whether a repeated word ends the game or just loses the turn — it is a house rule.]
- **Fragment-building ("Ghost"):** players alternately add a letter to a growing fragment; you lose the round
  if you complete a word of at least the minimum length (commonly four) or if the fragment cannot start any
  word and you are challenged; losers collect penalty letters and are out after five. The "super" variant
  allows adding to the front or the back. [S]
- **Session length:** ladders 1–5 minutes; chains open-ended; fragment rounds 30–90 seconds each. [B]
- **Two-player adaptations:** ladders: same ladder, fewest steps wins, or a co-op relay where partners
  alternate rungs. Chains and fragment games are natively two-player, turn-based and need almost no UI.

### 2.7 Hangman-style guessing

- **Core rules:** one player sets a word or phrase; the other guesses letters; each miss advances a failure
  track; a fixed number of misses (commonly 6–10) loses. Traditional, public domain. [B]
- **Variants:** category hints; phrases; "wheel" style with consonant values and bought vowels; mutual duel
  where both set a word and race; evil mode where the setter may switch words consistent with prior answers.
- **Session length:** 1–3 minutes. [B]
- **Two-player adaptations:** natively setter-versus-guesser (model C). The gallows image is off-tone for a
  cozy app; the mechanic is free to re-theme (rising tide, drifting raft, melting snowman).

### 2.8 Cryptograms

- **Core rules:** a quotation or sentence encrypted with a one-to-one letter substitution; solve by frequency
  and pattern reasoning; filling one cipher letter fills every instance. Traditional. [B]
- **Scoring:** time, hints used, mistakes. **Variants:** number ciphers, keyed themes, "no hints" streaks.
- **Session length:** 3–10 minutes. [B]
- **Two-player adaptations:** rare commercially. Natural fits: co-op live solve with two cursors, or model C —
  encode a private note for the partner. Content risk: quotations must be public domain or freshly written.

### 2.9 Word search

- **Core rules:** find listed words hidden in a letter grid in straight lines (up to eight directions).
  Traditional. [B]
- **Variants:** no word list shown (theme only); leftover letters spell a hidden message; timed; shaped grids.
- **Session length:** 2–8 minutes. [B]
- **Two-player adaptations:** realtime claim race (each found word is coloured by its finder) or relaxed
  co-op. Trivially generated from any list, which makes custom couple lists (trip names, in-jokes) cheap.

### 2.10 Categories-style quick thinking

- **Core rules:** a random letter and a list of categories; write one answer per category starting with that
  letter before a timer ends. Boxed reference version: 20-sided letter die, 12 categories, about 3 minutes
  (2–2.5 for a faster game), three rounds. [S]
- **Scoring:** 1 point per valid answer nobody else wrote; identical answers score zero for all; disputed
  answers are settled by majority vote, with the challenged player voting too; ties get a sudden-death round. [S]
- **Pen-and-paper folk version scoring (public domain):** commonly 10 points for an answer nobody else has, 5
  when another player has the same answer or (in some rule sheets) a different one, and a house-rule 20 when
  you are the only player with any answer for that category. [S] [conflict: the 5/10/20 tiers are not
  standardised; agree before playing.]
- **Session length:** 3–5 minutes per round. [B]
- **Two-player adaptations:** no official two-player rules were found. [S] With two there is no majority, so
  validity needs an accept / playful-challenge step. For a couple, *matching* answers can be the reward
  instead of the penalty (model G with match scoring).

### 2.11 Mini crosswords

- **Core rules:** a small grid (commonly 5×5 to 7×7) with clues; solve time is the score. [B]
- **Two-player adaptations seen:** collaboration rooms where both solvers type into one grid and each
  person's letters appear in a different colour; a compete mode where both solve the same grid and a live
  letter count shows who is ahead; partner modes with live typing; invite-by-link with built-in chat;
  head-to-head ranked solving. [S] Reviewers describe solo solving as lonely and partner mode as addictive. [S]
- **Session length:** 1–5 minutes for a mini. [B]
- **Content cost:** highest of any genre here. Every grid and clue must be freshly written (brief section 2).
  Cheaper alternative: partner-authored crisscross puzzles with automatic layout.

### 2.12 Word association and clue games

- **Co-op key-card clue game (two-player reference design):** a 5×5 grid of 25 words; each partner sees a
  different side of a key showing 9 target words to clue and 3 instant-loss words; 15 distinct targets in
  total because 3 overlap; a clue is one word plus a number; the guesser keeps guessing while correct; a
  neutral guess ends the turn; an instant-loss word ends the game; a bank of 9 turn tokens is the clock, then
  sudden death. Includes a campaign map for replay. [S] [conflict: one source says 9–11 turns; the box holds
  11 tokens, 9 used in the standard game.]
- **Crossing-clues co-op:** give a one-word clue that links a row label and a column label on a coordinate
  grid; partners hold two clue cards at a time in the two-player variant. [S]
- **Spectrum guessing:** give a clue that places a hidden target on a scale between two opposites; partner
  guesses the position; closeness scores, so there is no single right answer; playable co-op by two. [S]
- **Free-association chains:** each player adds whatever word the previous one suggests; a reviewer notes it
  doubles as a compatibility test for couples. [S]
- **Group-sorting puzzles:** 16 words, four hidden groups of four, four mistakes allowed; solved groups are
  revealed with their category name and removed; groups are colour-ranked by difficulty and the hardest
  usually hinges on wordplay or double meanings. [S] The underlying "connecting wall" idea is older than the
  best-known daily version. [B]
- **Semantic-distance guessing:** guess any word and receive a rank or score for how close in *meaning* it is
  to the secret; relies on word-embedding vectors and cosine similarity over a large vocabulary. [S] Not a fit
  for Otter Half as-is: no runtime AI and embedding tables are megabytes.
- **Folk "mind meld" convergence:** both say a word at once, then both try to say the word "between" the two,
  repeating until they say the same word. No equipment, no dictionary. [B]
- **Why these work for couples:** reviewers describe the co-op clue game as "more like a structured
  conversation" than a contest, with wins that feel shared and losses that do not sting. [S]

### 2.13 Typical session length at a glance (approximate) [B]

| Genre | One sitting | Natural rhythm for a couple |
|-------|-------------|-----------------------------|
| Letter-feedback guess | 2–5 min | Daily ritual, sealed compare |
| Grid word hunt | 1.5–4 min | Best-of-three, live or ghost |
| Tile crossword | 30–90 s per turn | One game over 1–4 days |
| Anagram sprint | 1–3 min | Quick challenge in chat |
| Steal-the-word | 5–10 min | Same-room live |
| Spelling ring | 5 min, revisited all day | Shared daily co-op |
| Word ladder | 1–5 min | Relay or compare |
| Word chain / fragment | 10 s per turn | Endless async thread |
| Hangman-style | 1–3 min | Made-for-you |
| Cryptogram | 3–10 min | Secret note |
| Word search | 2–8 min | Relaxed co-op |
| Categories | 3–5 min per round | Hidden then reveal |
| Mini crossword | 1–5 min | Live co-op or made-for-you |
| Co-op clue grid | 15–25 min, or 6–10 async turns | Clue now, guess tonight |

---

## 3. What people love / what people complain about

### What people love

- **Playing someone they actually know, asynchronously.** In positive reviews of tile-crossword apps, the draw
  is still the back-and-forth with real friends and family over several days. [S]
- **Calm and no clutter.** A newer tile game is praised specifically because days of back-and-forth involved
  no loud ads. [S] Otter Half gets this for free (no ads, no monetisation).
- **One small daily puzzle that everyone shares.** Scarcity creates anticipation and prevents burnout. [S]
- **Spoiler-free result sharing.** A compact picture of *how* you solved it, without the answer, invites
  conversation; the original share feature copied what players were already typing by hand. [S]
- **Shared wins.** Co-op clue games are praised because victory feels joint and difficulty is high enough
  that losing is not embarrassing. [S]
- **Post-game insight.** Move grading, luck-versus-skill breakdowns and "best play you missed" are called the
  single biggest differentiator of a new tile game. [S]
- **Helping each other.** Spelling-ring players swap missed words and lean on graded hints (counts by first
  letter and length, two-letter prefixes) to push from the high rank to a perfect score. [S]
- **Seeing each other type.** Live partner modes in crosswords are described as addictive. [S]
- **Progression structure on top of a party game** (campaign map in the co-op clue game). [S]

### What people complain about

- **Ads everywhere** — banners, between-turn interstitials and stacked video ads make play feel like waiting. [S]
- **Power-ups and pushed rewards** that act as a crutch or pay-to-win, and reward pop-ups nobody asked for. [S]
- **Cheating and "plug-in" play.** Free validation lets players try unknown words with no penalty; obscure
  words suggest solver use; some apps leak the opponent's rack at the end. [S]
- **Dictionary inconsistency.** Common, legitimate words rejected while obscure ones are accepted is the
  loudest recurring complaint about spelling-ring puzzles and grid games; maintainers of one free grid game
  acknowledged scoring and word-list bugs they never fixed. [S]
- **Random-board unfairness** in grid hunts and tile draws (luck swamps skill in a short match). [B]
- **Being stuck waiting** for a slow opponent, with nothing else to do in the game. [B]
- **Streak pressure** and guilt mechanics in daily games. [B] (Explicitly banned by the brief.)
- **Difficulty by obscurity.** Group-sorting and crossword puzzles draw fire when the hard part is trivia or
  regional knowledge rather than cleverness. [B]

### Design consequences for Otter Half

1. One dictionary policy across all word games, with a **two-tier list**: a broad "accepted guesses" list and
   a curated common-word "answers" list, so puzzles never hinge on obscure words but rare valid words are
   not rejected.
2. A **"my partner says it counts"** override: either partner can propose a word; the other approves; it joins
   the Raft's personal dictionary. Turns the top complaint into a couple feature.
3. No power-ups that change who wins. Hints are **gifts from the partner**, not purchases.
4. Never show "waiting for partner" as a dead end: offer a ghost race, a solo daily, or a turn in another match.
5. Results are **sealed until both have played**, then revealed together — the sharing moment is the feature.
6. No streak-shaming: count "days we both played" as a gentle tally, never as something that can be lost loudly.

---

## 4. Free mechanics versus protected expression

General information gathered for design purposes, not legal advice; the sources are mainly about US law.

| Element | Status | What it means for us |
|---------|--------|----------------------|
| Rules, mechanics, scoring systems, the idea of a game | **Not copyrightable** — functional elements and ideas are excluded from copyright [S] | Free to use: letter feedback, tracing words in a grid, racks and premium squares, required-letter rings, clue plus number, cancelled duplicates |
| The name or title | Not protected by copyright, but **protectable as a trademark**, and rights arise from use even without registration [S] | Never use or echo existing game names, including look-alike or sound-alike names |
| Written rule text, clue text, puzzle content, word-category lists, card text | **Copyrightable expression** [S] | Write every rule explanation, clue, category and prompt ourselves |
| Artwork, characters, visual design, especially fanciful or abstract design choices | **Copyrightable**; courts separate copying rules from copying visual expression (the falling-block case and a card-game re-skin case are the standard examples) [S] | Own colours, shapes, iconography, animation and layout |
| Distinctive board designs, card layouts, tokens | Publishers have claimed **trade dress** in these [S] | Do not reproduce a recognisable board: no 15×15 grid with the familiar premium-square pattern, no recognisable hex honeycomb, no 5×6 grid with the familiar green / yellow / grey tile language |
| Novel mechanics | Occasionally **patented**, but the bar is high and it is rare for common mechanics [S] | Low risk for century-old word mechanics |
| Curated word lists (tournament lexicons, a puzzle's answer list) | Compilations can carry copyright or licence terms [B] | Ship a public-domain or permissively licensed base list plus our own curated answer lists; record the licence in the repo |
| Traditional games (hangman, ladders, chains, fragment game, steal-the-word anagrams, cryptograms, word search, categories on paper) | Public domain mechanics under generic names [S][B] | Use freely with our own names and theming |

Observed practice [B, not re-verified here]: tile-crossword competitors that changed the board size or layout,
tile distribution, tile values and bonus amounts have coexisted with the original for years, while a
near-identical copy with a sound-alike name was forced to rebrand and redesign. The owner of the best-known
letter-feedback game has sent takedown notices to clones that used its name and its grid-and-colour look.
Both cases point the same way: **mechanics are safe; names and recognisable looks are not.**

### Originality checklist for every `word-` module

- Own name with no echo of an existing title (avoid "-le" suffix names, "… With Friends", "Bee", "Scramble").
- Own geometry: board size, grid shape, tile count, rack size, ring shape.
- Own numbers: letter values and distribution derived from *our* dictionary's letter frequencies; own bonus
  values; own rank thresholds and rank names.
- Own feedback language: shape-plus-colour glyphs from the Otter Half palette (also better for colour-blind
  players) instead of the green / yellow / grey convention.
- Own content: answer lists, categories, clue words, puzzles and help text freshly written.
- At least one mechanic twist that exists because the game is for a couple (sealed reveal, gifts, co-op mode,
  partner-authored content).

---

## 5. Ideas for Otter Half — original two-player word game concepts

All names, numbers and themes below are original proposals. Module ids follow the `word-` prefix rule.
Sizes use the brief's S / M / L scale. "Away" = what happens when the partner is offline.

### 5.0 Foundation: `word-kit` (domain kit, build first)

- Bundled dictionary (public-domain base list) in a compact structure with `isWord`, `hasPrefix`,
  `wordsFromLetters`, `neighbours` (one-letter changes, for ladders) and a board solver for grid hunts.
- Two tiers: `accepted` (broad) and `common` (curated answers, roughly 3–5 thousand words, lengths 4–7).
- The Raft's **personal dictionary** (partner-approved words) as a small synced collection.
- Seeded daily-puzzle helper: same seed for both partners from the local day and Raft id.
- Shared components: on-screen letter keyboard with per-key state, letter tile, rack, swipe-trace grid,
  sealed-result reveal card, "found by" colour chips in each partner's colour.
- A mild-language filter list so generated boards and answers stay PG-13.
- Unit-test targets: validators, scorers, generators with fixed seeds.

### 5.1 Concepts

1. **Kelp Code** (`word-kelp-code`, M) — mutual secret-word duel. Each partner privately sets a word
   (4, 5 or 6 letters, chosen per match) for the other to crack. Turns alternate; feedback uses three shell
   glyphs (in place / elsewhere / not present). Fewest guesses wins; cracking on the same turn is a draw and
   pays Pearls. Optional "count only" expert mode (number of shared letters, no positions).
   *Model:* A + C. *Away:* fully async; a solo practice word is always available.

2. **Tide Table** (`word-tide-table`, M) — the daily trio. Three tiny seeded puzzles each local day (one
   letter-feedback word, one seven-letter anagram, one ladder). Each partner's results are sealed; when both
   finish, a single reveal card replays both solving paths side by side and awards Pearls for both-played days.
   *Model:* B. *Away:* play alone; the reveal waits. No streak counter, only a "days we both played" tally.

3. **Raft Tiles** (`word-raft-tiles`, L) — async tile-crossword on an **11×11** board with our own premium
   layout ("currents" multiply a letter, "tide pools" multiply a word), a roughly 80-tile bag derived from our
   dictionary's letter frequencies, 7-tile racks, our own values and full-rack bonus, and equal final turns.
   Two modes: *Versus*, and *Co-op Build* where the couple chases a shared par score with open racks.
   After the game, a locally computed "best play you both missed" recap (move generator, no AI service).
   *Model:* A, E. *Away:* async by nature; a simple bot is available for solo practice.

4. **Tidepool** (`word-tidepool`, M) — swipe-trace word hunt on a 4×4 or 5×5 pool, 120-second rounds, boards
   rejected by the generator unless they contain enough words. Three scoring styles chosen at start:
   *Clash* (shared finds cancel), *Echo* (shared finds pay a bonus — rewards thinking alike), *Co-op* (one
   shared found-list toward a percentage target). Live race when both are online, otherwise a **ghost race**
   against the partner's recorded run on the same seed.
   *Model:* D, E, F. *Away:* play first and leave a ghost; or race the ghost they left.

5. **Pearl Ring** (`word-pearl-ring`, M) — co-op spelling ring. Seven letters drawn as shells around one
   required "pearl" letter; minimum four letters; letters reusable. **One shared found-list** all day, each
   word tagged with its finder's colour; ranks are named after tide heights and based on the couple's combined
   percentage. A partner who found a word can **gift a hint** for it (first two letters and length). End-of-day
   card: who found what, the full-set words, and the words both missed.
   *Model:* E. *Away:* each adds words whenever they like; notifications only for rank-ups.

6. **Flotsam** (`word-flotsam`, M) — live steal-the-word. Letters wash into a shared pool one at a time.
   Claim a word from the pool, or **steal** your partner's word by adding at least one pool letter and
   rearranging it into a different word (no simple plurals). Most letters held when the tide runs out wins.
   *Model:* D. *Away:* a bot stand-in that claims on a delay; best as a same-room game.

7. **Shell Shuffle** (`word-shell-shuffle`, S) — 90-second letter-set sprint: seven letters, find every
   sub-word; the full-length word is worth a Pearl if *both* find it. Sent as a challenge inside chat.
   *Model:* F, B. *Away:* play now, partner races your ghost later.

8. **Stepping Stones** (`word-stepping-stones`, M) — word ladder for two. *Relay:* partners alternate rungs
   from a start word to an end word and are scored together against the shortest possible path (computed by
   search over the dictionary). *Versus:* same ladder, fewer rungs wins, sealed compare. Partner-authored
   ladders ("from COLD to WARM") are checked for solvability before sending.
   *Model:* A, B, C. *Away:* relay turns are async; versus is sealed.

9. **Paw Chain** (`word-paw-chain`, S) — the endless chain. One persistent chain the couple grows for months:
   each word starts with the last letter of the previous one, no repeats ever, optional weekly theme
   ("foods", "things at the beach") judged by the partner. Milestones at 50 / 100 / 250 / 500 links post to
   the feed. A timed live mode (10 seconds a turn) exists for same-room play.
   *Model:* A, E. *Away:* add your link whenever; never blocks anything else.

10. **Undertow** (`word-undertow`, S) — fragment-building bluff. Alternate adding one letter to the front or
    back of a fragment; completing a word of four or more letters loses the round; if you think no word
    contains the fragment, challenge. Round losers collect the letters O-T-T-E-R; five letters ends the match.
    *Model:* A. *Away:* async turns; solo versus a dictionary bot with adjustable vocabulary.

11. **Beachcomber** (`word-beachcomber`, M) — categories for two. A letter and six categories, 75 seconds,
    answers written privately, then a reveal. Two scoring styles: *Clash* (different valid answers score, same
    answer scores nothing) or *Mind Meld* (matching answers score double). Validity is a tap-to-accept by the
    partner with a playful "really?" challenge. Categories come from freshly written packs plus the couple's
    own ("things in our fridge", "places we have been").
    *Model:* G. *Away:* each plays their 75 seconds when free; reveal when both are done.

12. **Lantern Signals** (`word-lantern-signals`, L) — asymmetric co-op clue grid. A 4×5 grid of 20 words.
    Each partner sees a different private key marking which words they must lead the other to and which are
    whirlpools (instant loss). A clue is one word plus a number. A shared supply of lantern oil is the turn
    limit. Our own counts and key layouts are generated and balance-checked; a voyage map of escalating
    scenarios gives long-term progression.
    *Model:* H, A. *Away:* ideal async — leave a clue now, partner guesses tonight.

13. **Drift Together** (`word-drift-together`, S) — convergence game. Both secretly submit any word; both
    are revealed; then both try to submit the word that sits "between" them; repeat until they submit the
    same word. Score is rounds-to-meet; every game's word trail is saved as a keepsake. Needs no dictionary.
    *Model:* G. *Away:* each submits when free; reveal when both are in.

14. **Bottle Cipher** (`word-bottle-cipher`, M) — a cryptogram you write for each other. Type a private note;
    the app encrypts it with a random substitution; the partner decodes it with pattern and frequency helpers,
    and can spend gifted hints. Also ships freshly written short passages for solo or two-cursor co-op solving.
    *Model:* C, E. *Away:* notes wait in the inbox; solo packs always available.

15. **Cross Currents** (`word-cross-currents`, L) — made-for-you crisscross puzzles plus live co-op minis.
    Enter five to eight answer-and-clue pairs (in-jokes welcome); the app auto-arranges them into an
    interlocking grid and sends it. A small library of freshly written 5×5 minis supports live co-op solving
    with two coloured cursors and a shared timer.
    *Model:* C, E, D. *Away:* authored puzzles are async; minis are solvable solo with times compared.

16. **Shell Seek** (`word-shell-seek`, S) — generated word search. Lists come from themed packs or the
    couple's own words. The author may type a **hidden message** that the unused cells spell out once every
    word is found. Live claim race (words light up in the finder's colour) or relaxed co-op.
    *Model:* C, D, E. *Away:* solve the one made for you; live mode has a ghost fallback.

17. **Tide Sort** (`word-tide-sort`, M) — group-sorting on a 3×4 board of twelve words in four groups of
    three, with one shared pool of mistakes. Freshly written packs plus partner-authored boards ("four groups
    about us"), where the author also writes the reveal line for each group.
    *Model:* E, C. *Away:* solvable alone; authored boards wait for the partner.

18. **High Tide** (`word-high-tide`, S) — letter-guessing re-themed without a gallows: each wrong letter
    raises the tide toward a sandcastle. Partner-authored words or phrases with an optional category hint;
    a duel mode has both partners set a phrase and compares misses.
    *Model:* C, A. *Away:* authored puzzles are async; solo packs always available.

19. **Whisper** (`word-whisper`, S) — one-word clues. You receive five target words and write a single-word
    clue for each (the app blocks clues sharing a root with the target). Your partner gets two guesses per
    clue. Scored together; the best and funniest clues can be starred into the couple's memories.
    *Model:* H, A. *Away:* write clues now; guesses arrive later.

### 5.2 Cross-cutting mechanics worth adopting everywhere

- **Sealed reveal:** results hidden as private documents until both have played, then one shared reveal.
- **Ghost runs:** store a compact timeline (found word plus milliseconds) so any race works across time zones.
- **Hint gifts:** hints are sent by the partner, never bought.
- **Partner-authored content** in every genre that allows it (secret words, ladders, ciphers, searches, sorts).
- **Echo scoring option:** wherever the classic rule punishes identical answers, offer a mode that rewards them.
- **Keepsakes:** notable boards, clue trails and convergence chains are saved and can be pinned to memories.
- **Post-game learning:** "words you both missed", shortest ladder, best missed play.
- **Head-to-head records** per game through the platform stats service, plus a combined "word league" card.
- **Pearls only for togetherness:** both-played days, co-op wins, simultaneous cracks.

### 5.3 Suggested build order

| Wave | Modules | Why |
|------|---------|-----|
| 0 | `word-kit` | Everything depends on the dictionary, validators and shared components |
| 1 | Tide Table, Kelp Code, Tidepool, Pearl Ring | Highest daily-ritual value, small, each exercises a different two-player model |
| 2 | Raft Tiles, Lantern Signals, Beachcomber, Drift Together | Deep async duel, deep co-op, two conversation games |
| 3 | Stepping Stones, Paw Chain, Undertow, Shell Shuffle, Whisper | Small modules that reuse the kit almost entirely |
| 4 | Bottle Cipher, Shell Seek, High Tide, Tide Sort, Cross Currents, Flotsam | Authored-content and live-only games |

### 5.4 Risks to carry into specs

- **Dictionary size and licence.** A full English list is large for a PWA; ship it compressed, lazy-load it
  with the word domain, and record its licence. Curate the common-answer tier by hand.
- **Offensive words** in generated boards and answers need a filter list.
- **Raft Tiles move generator** (for bot and recap) is the single most complex algorithm; scope it as "later"
  if needed and ship validation plus scoring first.
- **Lantern Signals balance:** key layouts and turn budget must be simulated before the numbers are fixed.
- **Private-document correctness:** secrets (set words, keys, sealed results) must never reach the partner's
  cache before reveal.
- **Clock fairness** in live races: use server time and the Live kit countdown, never device clocks.
- **Semantic-distance games are out of scope** (no runtime AI, embedding data too large); Drift Together and
  Whisper cover the "meaning" space with zero data.

---

## 6. Confidence notes

- Search results conflicted on: the turn budget of the co-op clue game (9 versus 9–11), the upper rank
  threshold of the spelling ring (70 versus 70–80 percent), the scoring tiers of the pen-and-paper categories
  game, the 5×5 grid-hunt scoring table, and whether the newest tile game shows heavy ads to free users.
- Not found in this session: official two-player rules for the boxed categories game; Lewis Carroll's
  original ladder scoring; detailed criticism of group-sorting puzzles; Reddit threads specifically.
- Everything marked [B] (classic tile-game numbers, session lengths, enforcement history, steal-the-word
  rules) is background knowledge and should be re-checked if a spec depends on an exact figure.
- Section 4 is design guidance, not legal advice.

---

## 7. Sources

Intellectual property:

- https://www.americanbar.org/groups/intellectual_property_law/publications/landslide/2014-15/march-april/not-playing-around-board-games-intellectual-property-law/
- https://www.americanbar.org/groups/intellectual_property_law/resources/landslide/archive/why-videogame-rules-are-not-expression-protected-copyright-law/
- https://blog.lboro.ac.uk/rdm/2026/05/pass-go-collect-copyright-the-legal-side-of-board-games/
- https://www.gamedeveloper.com/business/spry-fox-attacks-the-clones
- https://fkks.com/news/how-courts-view-copyright-protection-for-video-games
- https://en.wikipedia.com/wiki/Clone_game

Letter-feedback guessing and its lineage:

- https://www.pcgamer.com/new-wordle-game-lets-you-compete-with-your-friends-and-family-head-to-head
- https://wordfinder.yourdictionary.com/blog/word-fight-a-two-player-wordle-game-that-ups-the-ante
- https://github.com/TarVK/waddles
- https://geekvibesnation.com/wordle-1v1-worduel/
- https://gamerant.com/wordle-multiplayer/
- https://en.wikipedia.org/wiki/Jotto
- https://en.wikipedia.org/wiki/Bulls_and_cows
- https://www.meeplemountain.com/articles/wordles-board-game-origins/
- https://www.smithsonianmag.com/smart-news/heres-why-the-word-game-wordle-went-viral-180979439/
- https://www.buzzfeednews.com/article/stefficao/how-wordle-went-viral-strategy
- https://webflow.com/blog/wordle-design
- https://pressbooks.cuny.edu/inspire/part/the-wordle-effect-how-five-letters-changed-the-internet/

Grid word hunts:

- https://en.wikipedia.org/wiki/Boggle
- https://wordfinder.yourdictionary.com/blog/boggle-rules-made-easy-scoring-tips
- https://officialgamerules.org/game-rules/boggle/
- https://learnenglish.britishcouncil.org/vocabulary/vocabulary-games/wordshake

Tile-crossword games and sentiment:

- https://techcrunch.com/2026/01/21/nyt-games-scrabble-like-game-crossplay-is-a-dream-come-true/
- https://www.tapsmart.com/games/nyt-crossplay-review/
- https://www.whistleout.com/CellPhones/Apps/nyt-crossplay-app
- https://unstar.app/blog/wordscapes-words-with-friends-nyt-games-sudoku-word-cookies-word-games-ranked-2026
- https://www.commonsensemedia.org/app-reviews/words-with-friends
- https://www.commonsensemedia.org/app-reviews/scrabble-go
- https://justuseapp.com/en/app/804379658/words-with-friends-word-game/reviews

Anagram races:

- https://officialgamerules.org/game-rules/bananagrams/
- https://wordfinder.yourdictionary.com/blog/bananagrams-rules-made-simple-everything-you-need-to-know
- https://gamerules.com/rules/bananagrams/
- https://www.asmodee.co.uk/blogs/news/bananagrams-rules

Spelling-ring puzzles:

- https://nifty.stanford.edu/2022/eroberts-spelling-bee-wordle/demos/SpellingBee.html
- https://apps.apple.com/us/app/-/id1591639792
- https://beebom.com/puzzle/spelling-bee-ranks-explained/
- https://www.sportskeeda.com/mobile-games/nyt-spelling-bee-scoring-queen-bee-genius
- https://boards.straightdope.com/t/nyt-spelling-bee-drives-me-crazy/994739?page=89
- https://metafilter.com/200647/NANA-NAAN-NOON

Ladders, chains, fragment game:

- https://en.wikipedia.org/wiki/Word_ladder
- https://lewiscarrollresources.net/doublets/index.html
- https://resolve.cambridge.org/core/journals/mathematical-gazette/article/abs/word-ladders-lewis-carrolls-doublets/17B28B143DE096BF9BF3FF92E632FA5B
- https://en.wikipedia.org/wiki/Shiritori
- https://en.wikipedia.org/wiki/Word_chain
- https://www.tofugu.com/japanese/shiritori
- https://en.wikipedia.org/wiki/Ghost_(game)
- https://gamescrafters.berkeley.edu/games.php?game=ghost

Categories:

- https://en.wikipedia.org/wiki/Scattergories
- https://officialgamerules.org/game-rules/scattergories/
- https://wordfinder.yourdictionary.com/blog/scattergories-rules-traditional-and-over-video-chat
- https://www.rulespal.com/stadt-land-fluss/rulebook
- https://www.makro-excel.de/makro/stadt_land_fluss_vorlage.pdf

Crosswords together:

- https://www.xwordinfo.com/InterActFAQ
- https://www.aarp.org/games/lets-crossword-game-instructions/
- https://thenextweb.com/apps/2020/04/21/the-new-yorkers-crossword-now-has-a-co-op-mode-and-its-bloody-addictive/
- https://apps.apple.com/us/app/crossly/id871860021

Association, clue and sorting games:

- https://codenamesgame.com/boardgames/codenames-duet
- https://officialgamerules.org/game-rules/codenames-duet/
- https://gamerules.com/rules/codenames-duet-rules/
- https://geekdad.com/2017/08/codenames-duet
- https://casualgamerevolution.com/node/2517
- https://www.jackboxgames.com/impressing-your-lovers-with-words-and-jackbox-games/
- https://paired.com/articles/best-online-games-for-couples
- https://www.techradar.com/how-to/how-to-play-nyt-connections
- https://officialgamerules.org/game-rules/nyt-connections/
- https://en.wikipedia.org/wiki/Semantle
