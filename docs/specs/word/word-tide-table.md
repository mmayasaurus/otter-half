# Tide Table (`word-tide-table`)

Feature · size M · priority 1 · route `/f/word-tide-table`
Depends on: `word-kit`, `word-puzzle-kit`, `word-play-kit`, `word-duo-kit` (plus `@/core/*`).
Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/word/_overview.md` (sections 3, 4, 6 and 8).

The four kits are built. Kit calls below follow their real `index.ts` and `README.md` (checked after they were
coded); section 11 lists the facts this module leans on, and "Changes" at the end says what moved.

Vocabulary used throughout:

| Term | Meaning |
|------|---------|
| table | One Raft day's set of three puzzles |
| bite | One of the three puzzles: **Code**, **Tangle**, **Stones** |
| drops | The score of a bite, 0 to 3. A score glyph only. Not a currency, never spent, never stored in the wallet |
| tide | The name given to a day from the couple's combined drops (0 to 18) |
| sealed | A partner's finished results that the other cannot see yet |
| shoreline | The open record of a past day: answers plus whatever each partner did |

---

## 1. Summary and fantasy

Every Raft day the tide leaves three tiny puzzles on the beach: crack a hidden word from letter feedback,
untangle a knot of seven letters, and cross a stream on a four-letter word ladder. Each takes under two
minutes. You both get the same three, you each play them whenever you like, and your results stay sealed
until you have both finished. Then one card replays the two solves side by side and names the day's tide,
from Low Tide to King Tide.

The puzzles are the excuse. The reveal is the point: seeing that you both opened with the same word, that one
of you took the scenic route across the stones, that your partner untangled it in nineteen seconds and left a
smug one-line tease about it.

---

## 2. Modes and two-player model

Model B from the domain overview: **same puzzle, sealed compare**. There is no versus winner and no turn order.

| Situation | What happens |
|-----------|--------------|
| Both play on the same day | The second finisher sees the reveal immediately. The first finisher gets one "reveal is ready" inbox item. Both-played tally grows by one and the together reward (Pearl, platform cap) is requested once |
| I finish first | My results seal. I may leave a one-line tease. I get a waiting panel with three things to do. I never see whether my partner is part-way through, only whether they have finished |
| My partner finished first | Today shows "Robin has finished today's table" and their tease if they left one. Nothing else about their results |
| My partner never plays today | Nothing is said. At rollover the day becomes yesterday's shoreline: answers open, my results shown, their column simply absent |
| I never play today | Nothing is said. Yesterday's shoreline is still there, with "Play it unscored" before the answers are shown |
| Partner offline | No difference. Everything is documents. Results sync when a phone is next online |
| I am offline | A table already fetched plays fully offline; progress and the sealed submit queue and send later. A table that was never fetched needs one moment online (see 4.2). Practice and already-cached archive days work offline |
| Not paired yet (`usePartner() === null`) | The table is playable alone. Sealing, tease, tally and reveal are hidden. Results are kept and appear in the archive |

Modes of play:

- **Scored** (today's table): each bite can be played once. Results count for drops, the tide and rewards.
- **Replay** (archive): any past day that has a stored table can be replayed, unscored, as often as you like.
- **Practice**: an endless supply of fresh unscored trios generated on the device. Nothing is stored or shared.

There is no realtime play and no channel traffic. Tide Table sends no nudges: the tease is the only pull, and
it is shown in-app only.

---

## 3. Screens and flows

Routes inside the feature (all restorable from the URL):

| Route | Screen |
|-------|--------|
| `/` | Today |
| `/bite/:dayKey/:bite` | A scored bite (`bite` is `code`, `tangle` or `stones`) |
| `/reveal/:dayKey` | The reveal ceremony |
| `/shore/:dayKey` | Shoreline: the open record of one day |
| `/archive` | Archive list and tide log |
| `/replay/:dayKey/:bite` | Unscored replay of a stored bite |
| `/practice/:n/:bite` | Unscored practice bite from local trio number `n` |

All screens use `Screen` from the UI kit. Controls sit in the lower two thirds. Nothing needs a drag.

### 3.1 Today (`/`)

Purpose: the daily hub. Shows today's three bites, my progress, my partner's sealed status, the reveal, the
tally, yesterday's shoreline and ways out to other word games.

Layout, top to bottom:

1. **Header.** Title "Tide Table", subtitle the day ("Tuesday 14 January"). Actions: archive icon, "?" (how to
   play), settings (sheet, see section 9).
2. **Partner line** (only when paired, only when there is something to say):
   - Partner finished, I have not: `Avatar` plus "Robin has finished today's table."
   - With a tease: a speech bubble under it in the partner's colour: "Stones nearly sank me. Good luck."
   - Otherwise this row is not rendered. Nothing is ever shown about a partner who has not finished.
3. **Three bite cards**, in fixed order Code, Tangle, Stones. Each card shows a small original SVG motif
   (a strand of kelp with a keyhole; a knot of rope; three stepping stones), the bite name, and one line of
   detail. Card states:

   | State | Detail line | Action |
   |-------|-------------|--------|
   | Not started | Code: "5 letters · 7 guesses". Tangle: "7 letters · against the clock" (calm mode: "7 letters · no clock"). Stones: "4 letters · par 4" | "Play" |
   | In progress | Code: "3 of 7 guesses used". Tangle: "Clock is running" (calm: "Picked up where you left it"). Stones: "2 stones laid" | "Continue" |
   | Finished | Three drop glyphs (filled or hollow), plus my own spoiler-free summary: Code shows `ResultGlyphs`, Tangle shows the time, Stones shows the number laid against par | none; tapping opens that bite read-only |

   Bites may be played in any order. The primary button under the cards is "Play Code" / "Continue Tangle" /
   and so on for the first unfinished bite.
4. **Day status panel**, one of:
   - *Some bites left*: nothing.
   - *I finished, partner has not* (state "sealed"): `SealedWaiting` with the copy "Sealed until Robin plays.
     Meanwhile:" and exactly three actions (see 4.9). Above it, the tease composer (3.6) until a tease is
     saved or skipped; afterwards my tease, read-only.
   - *Both finished, I have not watched the reveal*: a large accent button "Open the reveal" with both otters
     peeking over it. This state replaces the bite cards' primary button.
   - *Both finished, reveal watched*: a summary card: tide name, "Robin 7 · Sam 6 · together 13 of 18",
     buttons "Replay the reveal" and "Today's shoreline".
   - *Not paired*: after my third bite, a card "9 drops possible, 6 caught. When your partner joins the Raft,
     your tables will seal until you have both played."
5. **Tally line** (paired, tally of 1 or more): "Days we've both played: 13". No streak, no gaps, no dates.
6. **Yesterday's shoreline card** (only if a table is stored for the previous Raft day): "Yesterday's
   shoreline", plus the tide name when both finished that day. Opens `/shore/<yesterday>`.
7. **More on the Word Shore today**: a horizontally wrapping strip of `Chip` deep links (4.9). Hidden if no
   target module is installed.
8. **Footer links**: "Practice tide" and "Archive".
9. `VouchInbox` from `word-play-kit`, rendered only when I have pending vouch requests.

States:

- **Loading the dictionary** (first visit, or cache cleared): three `Skeleton` cards and the line "Fetching the
  dictionary. First time only." Yesterday's card, archive and footer still render from cached documents.
- **Dictionary failed**: `EmptyState` with "The dictionary didn't arrive. Check your signal and try again."
  and a "Try again" button calling `retry()`.
- **Table not fetched and offline**: `EmptyState` "Today's table needs a moment online to wash in." with
  "Practice tide" as the action. It resolves by itself when the connection returns.
- **Table from a newer build** (`payload.v` greater than this build supports): "Your partner's phone has a
  newer Tide Table. Close and reopen Otter Half to catch up." Practice stays available.
- **Day rolls over while the screen is open**: `useRaftDay().dayKey` (word-duo-kit) changes by itself at the
  rollover and after a wake-up; Today re-renders for the new day and the old day is closed (4.8). No polling here.

### 3.2 Bite frame (shared by scored, replay and practice)

Header: bite name, the day ("Tuesday" or "Practice" or "Replay · 3 Jan"), and for unscored modes a `Badge`
"Unscored". Overflow menu: "How to play", "Show me" (give up, with a confirm), "Settings".

When a bite ends, a result panel slides up over the lower half:

- the drop glyphs fill one by one,
- one line from the bite-result lines (section 6),
- for an unsolved bite, the answer,
- buttons: "Next: Tangle" (the next unfinished bite in order) or, after the third, "Back to the table".
  In unscored modes the buttons are "Next bite" and "Done".

If the third scored bite just ended and my partner had already finished, the button reads "Open the reveal".

A scored bite that is already finished opens read-only: the final board and the result panel, no input.

### 3.3 Code screen

Purpose: find the hidden word of today's length using letter feedback.

- Rows: `length + 2` `WordRow`s of `length` tiles. Tile size `md`; `sm` when there are 8 rows or the
  viewport is under 700 px tall.
- `MarkLegend` on first play and from "How to play".
- `LetterKeyboard` with `keyMarks` built from all guesses so far; layout from settings.
- Type letters, backspace, Enter to submit. Enter with a short row shakes the row ("Needs 5 letters").
- Unknown word: toast "Not in our dictionary. Think it should be? Ask Robin to vouch." with `VouchPrompt`.
  The row is not consumed. Repeat of an earlier guess: "Already tried that one." Not consumed.
- A valid guess flips its tiles to marks left to right (90 ms apart), then updates the keyboard.
- End: solved, or all rows used. Unsolved shows "It was MARSH."

### 3.4 Tangle screen

Purpose: rearrange seven scrambled letters into the word.

- **Before start**: the rack is face down (seven blank tiles). A "Start" button. Text: "The clock starts when
  you do. It stops counting at 3:00, and you can keep going after that." In calm mode: "No clock. Take your time."
- **Playing**:
  - A row of seven answer slots (`LetterTile`, `state` `locked` for nudged letters).
  - `LetterRack` with the scrambled letters. Tap a rack letter: it goes to the first empty slot. Tap a filled
    slot: the letter returns to the rack. "Shuffle" reorders the rack. "Clear" returns all unlocked letters.
  - `TideClock` (own component): a count-up `m:ss` beside a small wave gauge that fills over three minutes.
    Hidden in calm mode, replaced by a leaf badge "Calm".
  - Two nudge buttons, each usable once: "First letter" and "Lock one". Each shows its cost in clock mode
    ("+20 s") or in calm mode ("−1 drop").
  - When the seventh slot fills, the arrangement is checked after 250 ms. Wrong: the slot row shakes, letters
    stay where they are, tries + 1. Right: tiles hop in a wave, clock stops.
- **After 3:00** (clock mode): the clock stops at 3:00 and a line appears: "The clock has given up. You
  haven't." Play continues; "Show me" becomes a visible secondary button.

### 3.5 Stones screen

Purpose: change the start word into the target word one letter at a time.

- Top: the start word (tiles, `sm`). Bottom, pinned above the keyboard: the target word, with "Par 4" beside it.
- Between them: the chain of stones laid so far, newest at the bottom, scrolling when long.
- **Entry row**: a copy of the current word (the last stone, or the start word). Tap a tile to select that
  position (it lifts and gets a cursor ring). Type a letter: it replaces the selected letter. Enter submits.
  Typing with no tile selected: toast "Tap the letter you want to change."
- Counter: "Stones laid: 3" (never goes down).
- "Lift" button: removes the last stone from the path. Disabled when the path is empty.
- "Otter's stone" button, once per ladder: the otter drops in the next word on a shortest route. Tooltip
  line: "Counts as a stone. Leaves a paw print on your result."
- Errors as toasts: "Change exactly one letter." · "Not in our dictionary…" with `VouchPrompt` · "Already a
  stone in your path."
- End: the target is laid, or 14 stones have been laid without reaching it, or "Show me a path".
  Unsolved shows the common path as a finished chain.

### 3.6 Tease composer (inline on Today, sealed state)

- `TextField` label "Leave Robin a one-line tease", max 60 characters, single line.
- Three suggestion chips drawn from the tease lines (section 6), seeded by day so they are stable; tapping
  one fills the field.
- Helper text: "No spoilers. Unless you're feeling generous."
- Buttons "Leave it" and "Skip". A small line under the field says "Once it's left, it's left."
- Saving shows the bubble as my partner will see it. One tease per table, first writer wins, never edited
  (`usePuzzle().setTease`). If my partner's got there first, the composer is replaced by theirs.

### 3.7 Reveal (`/reveal/:dayKey`)

Purpose: the payoff. Requires both partners' complete results; otherwise redirects to `/` (today) or
`/shore/:dayKey` (past days).

One `SealedRevealCard` with `title` "Tuesday's tide", my column as `left`, my partner's as `right`. Each
column is headed by `OtterAvatar`, the name in the member colour and the otter's initial. If a tease exists it
is shown as a caption under the title ("Robin's tease: …").

The card plays four acts. Each act auto-advances after it settles (1.2 s pause) and can be skipped with a tap
or the "Next" button. A "Show letters" toggle swaps glyph-only rows for rows with letters.

1. **Code.** Both `ResultGlyphs` grids fill row by row together (350 ms per row). The shorter solve waits
   with a small bobbing checkmark. Then each column's drops pop in.
2. **Tangle.** Two clocks count up together, scaled so 3:00 takes 2.4 s; each stops at its own time. Badges
   under each: nudges used (paw prints), "Calm" leaf, a different word found ("found PIRATES"), "left tangled".
3. **Stones.** Stones drop into each column one at a time (250 ms). Under each: "5 laid · par 4", lifts
   ("↺ 2"), otter paw print if used.
4. **Tide** (passed as `verdict`). Both totals pour into one gauge marked 0 to 18. The tide name stamps in
   with its blurb. Up to two in-sync callouts (4.7). The tally ticks up ("Days we've both played: 12 → 13").
   If the together reward paid a Pearl, a small pearl burst and `Currency`.

`onDone`: records that I watched it, clears the "reveal is ready" inbox item, and goes to `/shore/:dayKey`.
With reduced motion all four acts render at once as a static, scrollable comparison.

### 3.8 Shoreline (`/shore/:dayKey`)

Purpose: the open record of a day. For today it is available only once both have finished (otherwise it
redirects to `/`). For past days it is always available if a table is stored.

- Header: the date and, when both finished that day, the tide name and combined drops. When only one partner
  finished: that partner's drops and the label "Solo paddle". Otherwise no label.
- Three sections, one per bite. Each shows:
  - **The answer**: the Code word; the Tangle word with its scramble; the ladder's start, target, par and
    common path.
  - **My path** and **my partner's path** side by side, using the same renderers as the reveal, with letters.
    A partner who did nothing in that bite has no column. No "did not play" text anywhere.
- For a past day where I did not finish a bite, that section starts folded: "Play it unscored" (primary) and
  "Show the answer" (ghost). Bites I finished are open.
- Buttons: "Watch the reveal" (when both finished), "Replay unscored" (first bite of that day).
- On mount for a past day the screen closes the day for me (4.8) so my partner's sealed results can open.
- Empty state (no stored table for that key): "No table washed up that day." with a link to the archive.

### 3.9 Archive (`/archive`)

- **Tide log** at the top: six small tiles, one per tide name, each with a count of days ("Flood Tide × 9").
  Hidden until the first both-played day.
- **Day list**, newest first, grouped by month: one `ListRow` per stored past table: date, Code length
  ("5 letters"), then either the tide name, or my drops ("6 of 9"), or nothing. Tapping opens `/shore/:dayKey`.
  The first 60 rows render; "Show older" adds 60 more.
- Empty state: "Nothing in the archive yet. Yesterday's table lands here tomorrow."

### 3.10 Practice (`/practice/:n/:bite`) and replay (`/replay/:dayKey/:bite`)

Same three bite screens with the "Unscored" badge. State lives in React state only: leaving or reloading
restarts the bite. Drops are shown for fun; nothing is written, no reward is requested.

- Practice: "Practice tide" opens `/practice/<n>/code` with `n` from my settings; finishing or leaving a trio
  and tapping "New practice tide" increments `n`.
- Replay end panel: "Done" returns to `/shore/:dayKey`.

### 3.11 Home widget (`Widget.tsx`)

A small card for the home screen: "Tide Table" and one line: "3 bites waiting" · "2 of 3 played" · "Sealed
until Robin plays" · "Reveal ready" (accent) · the tide name once watched. Tapping opens `/`. It reads only
today's progress document and sealed round. It must not load the dictionary.

---

## 4. Rules and mechanics

### 4.1 The Raft day

- Day key: `raftDayKey()` from `word-duo-kit` (one key for the whole Raft, rollover 04:00 Raft time).
- A day key is **past** when `dayKey < raftDayKey()` (string comparison).
- Weekday of a day key: `new Date(dayKey + 'T00:00:00Z').getUTCDay()` (pure; never the device time zone).

| Weekday | Code length | Code guesses |
|---------|-------------|--------------|
| Monday | 4 | 6 |
| Tuesday | 5 | 7 |
| Wednesday | 6 | 8 |
| Thursday | 4 | 6 |
| Friday | 5 | 7 |
| Saturday | 6 | 8 |
| Sunday | 5 | 7 |

Practice trio `n` uses length `[4, 5, 6][n % 3]`.

### 4.2 Generating and storing the table

The first phone to open a day generates the table and stores it through
`usePuzzle<TidePayload>('word-tide-table', dayKey, generate, { kind: 'daily', genVersion, dictVersion, enabled })`
(create if absent). Every other open reads it. Generation needs the `core` dictionary and the Raft's own day, so
`enabled` is true once the table is already stored, or once `useDictionary('core')` is `ready` and
`useRaftDay().ready` is true. The hook's status `'offline'` is the "needs a moment online" state of 3.1 and
`'error'` the retry state. The stored table, not the seed, is the truth.

`generateDay(dict, seed, opts: { codeLength, avoid })` is pure. `seed` is
`dailySeed('word-tide-table', 'daily', dayKey)`; practice uses kind `'practice'` and key `String(n)`.
The Game kit generator is forked per bite and adapted to the puzzle kit's `Rng`:
`const r = rng(seed).fork('stones'); const next = () => r.next();`

Order and rules:

1. **Stones** (fork `'stones'`). Up to 40 attempts:
   - `distance = [3, 4, 4, 5][floor(next() * 4)]`
   - `generateLadder(dict, next, { length: 4, distance })`
   - accept when `3 ≤ par ≤ 5`, the common path has at most 6 steps, and `sharesStem(start, target)` is false.
   - If no attempt is accepted, use `FALLBACK_LADDERS[floor(next() * FALLBACK_LADDERS.length)]` (section 6).
   - Stored common path excludes the start word and includes the target.
2. **Tangle** (fork `'tangle'`). Up to 30 picks with `pickAnswer(dict, next, { length: 7, avoid })`:
   - accept when the word has at least 5 distinct letters and `dict.anagrams(word, 'all')` has exactly one
     entry (the word itself); otherwise add it to `avoid` and pick again. After 30 picks, take the last
     candidate that had at least 5 distinct letters.
   - `scramble(dict, word, next)`, up to 12 tries, accepting when at most one letter sits in its solved
     position and the first letter differs from the word's first letter; otherwise keep the last try.
   - `lockIndex = 2 + floor(next() * 5)` (a position from 2 to 6, zero-based).
3. **Code** (fork `'code'`). `pickAnswer(dict, next, { length: codeLength, avoid })`, where `avoid` also
   contains the ladder's start, target and common-path words.

`avoid` passed in by the caller: the Code and Tangle answers of the 60 most recent stored tables found in the
local cache (unveiled). It only reduces repeats; it does not need to be identical on both phones because the
table is generated once.

Answers are stored **casually veiled** (overview 3.4), so they are not readable at a glance in the document:
`veil(text, key)` shifts each letter `a–z` at index `i` forward by `(hashSeed(key, String(i)) % 25) + 1`
places, wrapping, and leaves other characters alone; `unveil` reverses it. The key is the day key (or
`'practice-' + n`). This is not cryptography.

Offline: creating the table is a compare-and-set and needs the server. If the table is not in the local
cache and the phone is offline, Today shows the "needs a moment online" state. A table already in the cache
is fully playable offline.

Version skew: if the stored answer is not in this phone's dictionary, play continues unchanged; feedback is
computed from the stored answer, guesses are validated against the local dictionary.

### 4.3 Code

- Hidden word `A` of length `L`; `L + 2` guesses.
- A guess is accepted when `checkWord(dict, raw, { minLength: L, maxLength: L, seen })` is `ok`. That is:
  exactly `L` letters and in the base dictionary or the Raft lexicon. Denied and rude words are valid guesses.
- Rejected input never uses a guess. `seen` is the set of earlier guesses.
- Feedback: `scoreGuess(A, guess)` (two-pass; correct for repeated letters) gives `anchored`, `adrift` or `gone`
  per tile, shown with the domain's shape-plus-colour glyphs.
- No hard mode, no hints. Vouching is allowed mid-bite; a word vouched later is accepted from then on.
- The bite ends when a guess equals `A` (solved) or after guess `L + 2` (unsolved).

Drops, where `g` is the number of guesses used:

| Result | Drops | L = 4 | L = 5 | L = 6 |
|--------|-------|-------|-------|-------|
| Solved with `g ≤ L − 1` | 3 | 1 to 3 | 1 to 4 | 1 to 5 |
| Solved with `g ≤ L + 1` | 2 | 4 or 5 | 5 or 6 | 6 or 7 |
| Solved with `g = L + 2` | 1 | 6 | 7 | 8 |
| Unsolved | 0 | | | |

### 4.4 Tangle

- Answer `W` (7 letters), scramble `S`, `lockIndex`.
- The clock starts on the "Start" tap (`startedAt = now()`), is stored, and does not pause when the app is
  backgrounded or closed. Elapsed time is `now() − startedAt`, read from the document after a reload.
- **Cap:** the recorded time is `min(elapsed, 180000)` ms. Reaching the cap does not end the bite.
- **Calm mode** is read once at Start and stored on the run; changing the setting later does not affect a
  running bite. In calm mode no time is shown and time does not affect drops.
- **Solved** when all seven slots are filled and the arrangement `X` equals `W`, or `dict.has(X)` (any other
  real word made of the same seven letters counts; it is recorded as `found`). Wrong arrangements cost nothing
  except `tries + 1`.
- **Nudges**, each once, in either order:
  - *First letter*: puts `W[0]` into slot 0 and locks it.
  - *Lock one*: puts `W[lockIndex]` into slot `lockIndex` and locks it.
  - Placing a nudge letter: take a rack tile with that letter if one is free, otherwise move that letter from
    whichever unlocked slot holds it. A different letter sitting in the target slot returns to the rack.
    A locked slot cannot be tapped out or cleared. If the slot already held the right letter it is locked in
    place; the nudge still counts as used.
- **Give up** ("Show me", confirm "Show the word? This bite will score 0 drops."): ends the bite unsolved.
- The current arrangement is local UI state. After a reload the rack is back in scrambled order with nudge
  letters locked in place.

Drops:

| Mode | Rule |
|------|------|
| Clock | `effective = recordedSeconds + 20 × nudgesUsed`. Solved with `effective ≤ 40` → 3. Solved with `effective ≤ 90` → 2. Solved otherwise → 1. Gave up → 0 |
| Calm | Solved → `3 − nudgesUsed` (3, 2 or 1). Gave up → 0 |

`recordedSeconds` is the recorded time in whole seconds, rounded down.

### 4.5 Stones

- Start word `S`, target `T` (4 letters each), `par` (shortest route through the full dictionary, as
  returned by the puzzle kit), and a common path.
- The **path** is the list of stones currently standing between `S` and the end of the chain. The **laid**
  list is every stone ever accepted, in order; it only grows.
- A new word `N` is accepted when all hold, with `P` the last stone on the path (or `S` if the path is empty):
  1. `isLadderStep(P, N)` (same length, exactly one position differs),
  2. `checkWord(dict, N, { minLength: 4, maxLength: 4 })` is `ok`,
  3. `N` is not `S` and is not already on the path.
  Accepting appends `N` to both the path and the laid list.
- **Lift** removes the last stone from the path and adds 1 to `lifts`. The laid list is unchanged, so
  backtracking costs stones.
- **Otter's stone** (once): with `D = ladderDistances(dict, T)` and current word `P`, the candidates are the
  `dict.neighbours(P, 'all')` whose distance is `D(P) − 1` and which are not on the path. Choose the first
  candidate that `isCommon`, in alphabetical order; if none is common, the first alphabetically. It is laid
  like any stone and sets `otter: true`. If there is no candidate, the button shows "The otter is stumped
  too. Try lifting a stone." and is not used up.
- The bite ends when:
  - a stone equal to `T` is laid → solved (checked before the cap),
  - the laid list reaches 14 stones without `T` → unsolved,
  - "Show me a path" is confirmed → unsolved.

Drops, where `n` is the length of the laid list at the moment of solving:

| Result | Drops |
|--------|-------|
| Solved with `n ≤ par` | 3 |
| Solved with `n ≤ par + 2` | 2 |
| Solved with more | 1 |
| Unsolved | 0 |

`n < par` can happen when a vouched Raft word creates a shortcut. It scores 3 and the result line reads
"Under par. Your Raft's own words made a shortcut."

### 4.6 The day's score and the tide

- A partner's day: the sum of their three bites, 0 to 9.
- A result is **complete** when all three bites ended (solved or not) before that partner's phone closed the
  day (4.8).
- **Both played** means both partners have a complete result for the day.
- Combined drops, 0 to 18, exist only for a both-played day and name its tide:

| Combined | Tide | Id |
|----------|------|----|
| 0 to 2 | Low Tide | `low` |
| 3 to 6 | Slack Water | `slack` |
| 7 to 10 | Turning Tide | `turning` |
| 11 to 14 | Flood Tide | `flood` |
| 15 to 17 | Spring Tide | `spring` |
| 18 | King Tide | `king` |

- If exactly one partner has a complete result once the day is past, the shoreline shows their drops with the
  label "Solo paddle". No tide is named.
- There is no winner. Individual totals are shown side by side without ranking words.

### 4.7 In-sync callouts

`syncMoments(mine, theirs)` returns at most two, in this priority order:

1. `same-opener`: both made the same first Code guess.
2. `same-path`: both solved Stones with identical paths.
3. `close-clock`: both solved Tangle in clock mode with recorded times within 3 seconds of each other.
4. `same-count`: both solved Code in the same number of guesses.
5. `level`: equal day totals.

### 4.8 Sealing, the reveal and closing a day

The sealed round for a day is `useSealedRound<DayResult>('word-tide-table', dayKey)`.

**Finishing (scored play).** When my third bite ends, immediately and without a button:

1. Build a `DayResult` from my progress with `complete: true`.
2. `round.submit(result)`; merge `submittedAt: now()` into my progress document.
3. Send the `finished` word moment once (section 7).
4. If `round.theirDone` was already true at step 2, send the "reveal is ready" notification to my partner.

A day's result is submitted at most once: skip all four steps if my progress has `submittedAt` or `round.mine`
is already set (if `round.mine` exists and `submittedAt` is missing, just merge `submittedAt`).

**Reveal.** When `round.revealed` is true and both results are complete, the day is both-played. Any screen
that shows the day (Today, Reveal, Shoreline) runs `useDayOutcome(dayKey)`, which settles the day once
(section 7): together moment, tally, day record, milestones.

The round is `useSealedRound<DayResult>('word-tide-table', dayKey, { closesAt: raftDayClose(dayKey), notify })`.
`raftDayClose` is the next rollover plus the kit's 30-minute grace. From that instant the kit shows both phones
whatever was sealed, with no write, and refuses any further `submit` with `DuoError 'closed'`. A result that comes
after it therefore goes into the open day record instead, as `late` (section 5).

**Whose result to show.** Every reader uses one helper: `resultFor(member) = sealed result ?? days/<dayKey>
.members[member].late ?? null`. `late` is written and read only after `raftDayClose(dayKey)`.

**Closing a past day.** Results must unseal at rollover even if a partner never finished. A `DayCloser`
component (renders nothing; one instance per day so the sealed-round hook can be used) runs for:
- every past day with a stored table and no day-record entry for me, newest first, at most 10 per mount of
  Today or Archive,
- the day shown by Shoreline.

Steps, in order:

1. Wait for `db.load('word-tide-table.progress')` and `db.load('word-tide-table.sealed')`.
2. If `round.mine` is null and my progress has no `submittedAt`: build a closing `DayResult` from my progress
   with `closingResult(progress, payload)` (nothing at all if I played no bite: skip to step 4):
   - a bite that ended keeps its result;
   - a bite that was started but not ended is recorded as unsolved with what was done (Code: the guesses
     made; Tangle: time at the cap, nudges and tries as recorded; Stones: the path and laid count) and 0 drops;
   - a bite never started is `null`;
   - `complete` is true only if all three bites had ended (this covers a crash between the third bite and
     the submit).
3. If the grace is still running (`now() < raftDayClose(dayKey)`): a `complete` result is submitted as usual; a
   partial one waits, and this step runs again when the grace is over (or on the next visit). After the grace, or
   when `submit` throws `'closed'`: it is a late result. `'already-submitted'` means another device of mine was
   first: keep that one.
4. Merge my part of the day record (section 5), with `late` when step 3 found a late result. Then merge
   `submittedAt`. Never call `forceReveal()`: it would shut out a partner who is still inside the grace.

A late result that is `complete` still counts: when both `resultFor` values are complete the day is both-played,
whichever way each arrived, and `useDayOutcome` settles it.

After closing, that day's scored bites are no longer playable by me. **Grace:** a scored bite screen for a
past day stays usable only until `raftDayClose(dayKey)`, and only while `round.mine` is null and that bite was started and not ended (I was
mid-bite at rollover). A bite that was not started redirects to `/shore/:dayKey`.

What a partner sees of the other's unfinished day: nothing until the other phone has closed that day, which
happens the next time it opens Today, Archive or that Shoreline. Answers and my own results are never blocked
by my partner's phone.

### 4.9 Never a dead end: waiting actions and the deep-link strip

`SealedWaiting` always gets exactly three actions (`DuoAction[]`; the kit wants solo practice first). The first is
always "Practice tide" → `link('word-tide-table', '/practice/<n>/code')`. The other two are the first two available
from this ordered list:

1. My oldest unread inbox item with `kind: 'turn'` from a `word-` feature → its title and link
2. "Today's Anemone" → `link('word-anemone', '/')`
3. "Crack a Kelp Code" → `link('word-kelp-code', '/')`
4. "Yesterday's shoreline" → `/shore/<yesterday>` (if a table is stored)
5. "Browse the archive" → `/archive`

The "More on the Word Shore today" strip lists, in order: `word-anemone` ("Anemone"), `word-kelp-code`
("Kelp Code"), `word-tidepool` ("Tidepool"), `word-flotsam` ("Flotsam"), `word-raft-tiles` ("Raft Tiles"),
`word-squid-ink` ("Squid Ink"). An entry is shown only if that feature id is registered and not `hidden`
(lookup from `@/core/registry`). The Anemone and Kelp Code entries of the waiting list follow the same rule.

### 4.10 Tease rules

- Only a partner whose result is submitted while the other's is not may write the tease.
- Text is trimmed, inner whitespace collapsed, line breaks removed, cut to 60 characters. Empty text cannot be left.
- Stored on the day's table document (`tease: { by, text, at }`) by the kit's `setTease(text)`, which is
  compare-and-set: one per table, the first writer wins and it cannot be changed or removed. Needs a connection;
  offline, keep the text in the field and say "Your tease needs a connection."
- Shown to the other partner on Today until they finish, then as a caption on the reveal and the shoreline.

---

## 5. Data model

All collections are in this module's namespace. Collections marked "kit" are read and written through
`word-duo-kit`; the others are written directly with `db`.

| Collection | Doc id | Written by | Privacy | Write kind |
|------------|--------|-----------|---------|------------|
| `word-tide-table.daily` (kit) | `<dayKey>` | first opener (create); tease author | shared, answers veiled | create: compare-and-set "must not exist" (kit). Tease: kit `setTease`, once |
| `word-tide-table.sealed` (kit) | kit-defined | each partner once, before the close | casually sealed (scrambled, not server-locked) until both exist or `closesAt` passes | kit `submit` |
| `word-tide-table.progress` | `<dayKey>.<memberId>` | its member only | **private** (`{ private: true }` on create) | plain `db.set` on create, `db.merge` after |
| `word-tide-table.days` | `<dayKey>` | both partners | shared | plain `db.merge` (each writes only keys it owns, see below) |
| `word-tide-table.tally` (kit) | kit-defined | kit | shared | kit |

No realtime channels. No blobs.

```ts
type Bite = 'code' | 'tangle' | 'stones';
type Drops = 0 | 1 | 2 | 3;
type TideId = 'low' | 'slack' | 'turning' | 'flood' | 'spring' | 'king';

// Payload of StoredPuzzle<TidePayload> in word-tide-table.daily/<dayKey>
interface TidePayload {
  v: 1;
  code:   { len: 4 | 5 | 6; veiled: string };
  tangle: { letters: string;            // the scramble, 7 lowercase letters
            veiled: string;             // the answer
            lockIndex: number };        // 2..6
  stones: { start: Word; target: Word; par: number;
            veiledPath: string };       // common path, comma-joined, excludes start, includes target
}
// StoredPuzzle also carries: genVersion, dictVersion, createdBy, createdAt, tease?: { by, text, at }

// word-tide-table.progress/<dayKey>.<memberId>   (private to its author; ids allow no colon)
interface DayProgress {
  dayKey: string;
  code?:   { guesses: Word[]; startedAt: number; endedAt?: number; solved?: boolean };
  tangle?: { startedAt: number; calm: boolean; nudges: ('first' | 'lock')[]; tries: number;
             endedAt?: number; ms?: number; solved?: boolean; found?: Word };
  stones?: { startedAt: number; path: Word[]; laid: Word[]; lifts: number; otter: boolean;
             otterWord?: Word;          // the stone the otter laid, for its paw print
             endedAt?: number; solved?: boolean };
  submittedAt?: number;                 // my sealed result has been submitted
  teaseSkipped?: boolean;
  revealSeenAt?: number;
  sent?: { finished?: true; bestTangle?: true; bestDay?: true };
}

// The sealed result, one per partner per day (R of useSealedRound<DayResult>)
interface DayResult {
  v: 1; dayKey: string; member: MemberId;
  complete: boolean;                    // all three bites ended before I closed the day
  finishedAt: number;
  code:   { guesses: Word[]; solved: boolean; drops: Drops } | null;
  tangle: { ms: number; calm: boolean; nudges: number; tries: number; solved: boolean;
            found?: Word; drops: Drops } | null;
  stones: { path: Word[]; laid: number; lifts: number; otter: boolean; otterWord?: Word;
            solved: boolean; drops: Drops } | null;
  total: number;                        // 0..9
}

// word-tide-table.days/<dayKey>   (the archive index; open information only)
interface DayRecord {
  dayKey: string;
  members?: { [memberId: string]: { drops: (Drops | null)[]; total: number; complete: boolean;
              late?: DayResult } };     // only when the result came after the round had closed (4.8)
  bothPlayed?: true; combined?: number; tide?: TideId;
  settled?: true;                       // once-only effects for a both-played day have been fired
}
```

Rules for these documents:

- **Progress** is merged after every accepted action (a guess, Start, a nudge, a wrong try, a stone, a lift,
  an end). Arrays are replaced whole by merge patches; they are small. Before each write the reducer reads the
  latest document from `db.get`, so a second device of the same member does not clobber more than one action.
  Feedback marks are never stored; they are recomputed from the answer.
- **Sealed results** are about 0.5 KB (the kit's limit is 2,000 bytes). Marks are not stored.
- **Day records** hold only information that is already open. A phone writes `members[myId]` when it closes
  a day or when the round is revealed, and may also write `members[partnerId]` from the revealed result (the
  values are identical, so the merge is idempotent). `bothPlayed`, `combined`, `tide` and `settled` are
  written by `useDayOutcome`. Nested member keys merge without overwriting each other.
- **Growth:** about four small documents per day (table, two results, record) plus up to two progress
  documents: roughly 2,000 documents and well under 2 MB per year. No sharding in v1.

Settings (platform `useMySetting`, synced across my devices):

| Key | Type | Default |
|-----|------|---------|
| `word-tide-table.revealLetters` | boolean | `false` |
| `word-tide-table.practiceN` | number | `0` |

Calm mode and keyboard layout are domain-wide preferences of `word-play-kit`: read them with `useCalmMode()` and
`useWordPrefs()`, and put `<WordPrefsSection />` in the settings sheet. The first-visit how-to is
`useHowTo('word-tide-table')`. This module stores none of the three itself.

---

## 6. Content needed

Answer words come from `word-kit`'s authored common lists (4, 5, 6 and 7 letters) through `pickAnswer`.
This module writes no word lists of its own except the fallback ladders. Everything below lives in
`content.ts` (well under 50 KB; no lazy import needed). Tone: warm, brief, a little dry; on the couple's side.

**6.1 Tides** — 6 entries: `{ id, name, min, max, blurbs: string[3] }`. Blurbs are one short sentence, never
a judgement of the players. Examples (one per tide):

| Tide | Example blurb |
|------|---------------|
| Low Tide | "Plenty of beach to walk on." |
| Slack Water | "The sea took a breather. So did you two." |
| Turning Tide | "Something's stirring out there." |
| Flood Tide | "Coming in nicely. Mind the picnic." |
| Spring Tide | "Right up to the dune grass." |
| King Tide | "Over the sea wall. Somebody fetch a towel." |

**6.2 Tease suggestions** — 30 lines, each 60 characters or fewer, spoiler-free, playful, gender-neutral.
Three are offered per day (seeded). Examples:

- "Stones nearly sank me. Good luck."
- "I'd like it noted that I was fast today."
- "No hints. Only smugness."
- "You're going to love the Code. Or the opposite."
- "I used a nudge and I regret nothing."
- "Bring snacks for the ladder."
- "Beat my Tangle time. I dare you."
- "Today's table and I are no longer on speaking terms."

**6.3 Bite result lines** — 3 bites × 4 drop levels × 3 variants = 36 lines, plus 3 special lines (under par,
a different word found in Tangle, the 14-stone cap). `{answer}` is filled in for unsolved bites. Examples:

| Bite | Drops | Example |
|------|-------|---------|
| Code | 3 | "Cracked it with room to spare." |
| Code | 1 | "On the very last guess. Dramatic." |
| Code | 0 | "It slipped the net. It was {answer}." |
| Tangle | 3 | "Untangled before the kettle boiled." |
| Tangle | 0 | "Still knotted. It was {answer}." |
| Tangle | special | "We had {answer}, you found {found}. Yours counts." |
| Stones | 3 | "Dry feet. Right on par." |
| Stones | 2 | "A scenic route, but you crossed." |
| Stones | 1 | "Soggy socks, safe arrival." |
| Stones | 0 | "The stream wins this one. Here's a way across." |

**6.4 In-sync lines** — 5 kinds × 2 variants = 10. Examples: "Same opening word. You two share a brain." ·
"Stone for stone, the same path." · "Three seconds apart on the Tangle." · "Both cracked it in four." ·
"Dead level on drops."

**6.5 Waiting and empty-state lines** — about 12 short lines used in section 3 (they are quoted there).

**6.6 How-to sheets** (`HowToSheet`) — one general sheet (4 steps) and one per bite (3 steps each), each step a
single sentence plus a small code-drawn illustration. Example steps:

- General: "Three small puzzles a day. Same ones for both of you."
- General: "Your results stay sealed until you've both played. Then you watch them together."
- Code: "A notched solid tile is anchored: right letter, right place."
- Tangle: "The clock stops counting at three minutes. You don't have to."
- Stones: "Change one letter at a time. Every step must be a word."

**6.7 Fallback ladders** — 16 hand-checked entries `{ start, target, par, path }` used only when generation
fails. All words must be on the common list, nothing grim, and `par` must equal the breadth-first distance in
the base dictionary (a unit test checks this). Examples (verified against the installed word list):

| Start | Target | Par | Common path |
|-------|--------|-----|-------------|
| salt | mist | 3 | malt, mast, mist |
| hill | dale | 3 | hall, hale, dale |
| dune | cove | 3 | done, cone, cove |
| cold | warm | 4 | cord, card, ward, warm |
| sand | reef | 4 | send, seed, reed, reef |
| camp | fire | 4 | carp, care, fare, fire |
| gold | coin | 4 | cold, cord, corn, coin |
| wind | calm | 5 | bind, band, bald, balm, calm |
| tide | pool | 5 | tile, pile, pole, poll, pool |
| drip | pool | 5 | drop, crop, coop, cool, pool |

**6.8 Illustration of the kind of table the generators should produce** (not content to ship):
Code `marsh` (5) · Tangle `lantern` shown as `NTRALEN` · Stones `sand → reef`, par 4.

---

## 7. Rewards, notifications, activity-feed moments, stats

All rewards go through `wordMoment('word-tide-table', event)`; this module names events, never amounts.

| When | Call | Fired by | Once-only guard |
|------|------|----------|-----------------|
| I finish all three scored bites | `{ type: 'finished', ref: dayKey, mode: 'solo', outcome: allThreeSolved ? 'clear' : 'miss' }` | my phone | `progress.sent.finished` (merge the flag first, then call) |
| Day becomes both-played | `{ type: 'together', ref: dayKey, reason: 'tide-table' }` | whichever phone runs `useDayOutcome` first | `days/<dayKey>.settled` (merge first, then call); `ref` is the kit's idempotency key, so a second phone pays nothing |
| Day becomes both-played | nothing to call: `together` marks today's tally itself. A day settled after its rollover marks the day it was settled on; accepted, the tally only grows | — | — |
| Combined drops = 18 | `{ type: 'milestone', key: 'king-tide:' + dayKey, feedText: 'rode a King Tide: a perfect Tide Table for both', link: link('word-tide-table', '/shore/' + dayKey) }` | same | same |
| Tally reaches 10, 25, 50, 100, 200, 365, 500 | `{ type: 'milestone', key: 'tally:' + n, feedText: 'read the Tide Table together for the ' + n + 'th time', link }` | same | same |
| I solve Tangle in clock mode with no nudges | `{ type: 'best', key: 'tangle-ms', value: ms, higherIsBetter: false }` | my phone | `progress.sent.bestTangle` |
| I finish a day | `{ type: 'best', key: 'day-drops', value: total, higherIsBetter: true }` | my phone | `progress.sent.bestDay` |

Nothing is requested for replay, practice, closing results or single bites. A closing result (incomplete day)
earns nothing and says nothing.

Notifications (inbox). Exactly one kind:

| Trigger | To | Call |
|---------|----|------|
| I submit my complete result and my partner's was already in | my partner (the first finisher) | Sent by the kit from inside `submit`. This module only supplies the text through `useSealedRound`'s option `notify: { title: "Today's tide is in", body: 'Your reveal is ready.', link: link('word-tide-table', '/reveal/' + dayKey) }`. Do not send a second one |

Call `round`'s `markSeen()` when the recipient opens the reveal or the day's shoreline: it clears the item. Never sent:
"you haven't played", anything about a tease, anything about a partner's progress.

Activity feed: only the two `milestone` events above. A routine both-played day is not posted.

Stats:

- Platform stats through `wordMoment`: plays, clears, personal bests (`tangle-ms`, `day-drops`).
- Feature-owned, derived from `word-tide-table.days`: the tide log (count of days per tide).
- The both-played tally from `useBothPlayedTally('word-tide-table')`.
- No head-to-head record: Tide Table has no winner.

---

## 8. Juice and delight

- **Bite cards** bob gently like things left at the waterline; a finished card settles and shows its drops.
- **Code:** tiles flip to their marks one by one (`sfx.play('flip')`, rising pitch); a solve makes the row hop
  in a wave (`'success'`, `haptics.success()`); an invalid row shakes (`'error'`, `haptics.error()`).
- **Tangle:** letters snap into slots (`'place'`, `haptics.light()`); shuffle is a little splash (`'slide'`);
  the wave gauge fills with the clock; a nudge letter is carried in by a tiny paw; solving unknots the row in
  a left-to-right wave.
- **Stones:** each accepted stone drops in with a plop (`'splash'` at low volume, `haptics.tap()`); lifting
  one makes a soft `'pop'`; reaching the target sends a ripple up the whole chain.
- **Drops** fill one at a time with three rising blips from `sfx.tone`. Do not use the `'coin'` or `'pearl'`
  sounds for drops: a score must never sound like currency.
- **Sealing:** when my third bite ends the three cards stack and a wax-seal stamp in my member colour presses
  onto them (`'place'`, `haptics.medium()`).
- **Reveal:** both otters peek over the card (kit cameo). Acts are paced so the two columns breathe together.
  In-sync callouts pop with `celebrate('hearts')` (small). The tide name stamps in; King Tide gets
  `celebrate('stars')` and the two otters holding paws in the gauge water. A Pearl payout uses
  `celebrate('pearls')` and `sfx.play('pearl')`.
- **Otter's stone:** my otter swims in, sets the stone down and leaves a paw print on it.
- **Tease bubble:** wobbles once when Today opens.
- All motion honours `useReducedMotion()`: flips become fades, the reveal becomes static, no bobbing.

---

## 9. Accessibility and settings

Settings sheet (from Today and every bite's overflow menu):

| Setting | Effect |
|---------|--------|
| Calm mode | Tangle has no clock and scores by nudges only. Results carry a "Calm" leaf so comparisons stay honest |
| Keyboard layout | QWERTY or ABC for Code and Stones |
| Show letters in the reveal | Start the reveal with letters visible rather than glyphs only |

Accessibility requirements:

- Feedback marks are shape plus colour (kit glyphs); drop glyphs are filled versus hollow; member identity is
  colour plus otter initial. Colour is never the only signal.
- Every tile, key, slot, stone and button is a real button with a label: "letter A, anchored", "slot 3,
  empty", "stone 2, CORD", "First letter nudge, adds 20 seconds".
- After each Code guess a polite live region reads the row: "M anchored, A adrift, R gone, S gone, H gone."
- The Tangle clock is not announced every second. It is announced at Start, at each minute, and at the solve.
- No drag anywhere. Tangle is tap-to-place; Stones is tap-then-type.
- The reveal can be stepped with "Next" and is static under reduced motion.
- Layout holds at 360 px wide and with text scaled to 200%: tile rows shrink to `sm`, the Stones chain scrolls,
  the keyboard keeps 44 px targets.
- Works in both themes with semantic tokens only.
- Copy is gender-neutral and never comments on absence, speed relative to the partner, or missed days.

---

## 10. Acceptance checklist

1. On a new Raft day both phones show the same three bites; the Code length and guess count follow the
   weekday table in 4.1.
2. Two phones opening the day at the same moment end up with one stored table (create if absent), and both
   play identical puzzles.
3. Code: marks are correct for repeated letters (for example answer `marsh`, guess `sassy`); unknown and
   repeated guesses do not use a row; drops match the table in 4.3 for lengths 4, 5 and 6.
4. Tangle: the clock starts on Start, survives a reload and backgrounding, stops at 3:00 without ending the
   bite; each nudge works once and locks the right slot; drops match 4.4 in clock and calm modes.
5. Tangle accepts a different real word made from the same seven letters and records it as `found`.
6. Stones: only one-letter changes to real words are accepted; lifting does not reduce the laid count; the
   Otter's stone lays a word one step closer; the bite ends at the target, at 14 stones, or on give-up; drops
   match 4.5.
7. Leaving a scored bite half-way and returning (including on reload) resumes it exactly; a finished bite
   cannot be replayed for score.
8. **Two-phone scenario.** A finishes all three: A's Today shows the sealed panel with three actions and the
   tease composer; A leaves a tease. B's Today shows "A has finished today's table" and the tease, and nothing
   else about A's results. B finishes: B is offered the reveal at once; A receives one inbox item and, if
   Today is open, sees "Open the reveal" appear without reloading. Both watch the four acts; totals, combined
   drops and the tide name are identical on both phones.
9. After that scenario the tally reads 1 on both phones, the together moment was requested once (not twice),
   and A's inbox item is cleared when A opens the reveal.
10. If both partners score 9, exactly one King Tide post appears in the activity feed.
11. Before both have finished, no screen on either phone shows the other partner's guesses, times, stones or
    drops, and the partner's progress document is not readable from the other phone. (The sealed result itself is
    scrambled in a shared document, not locked by the server: honour system, as in the overview.)
12. Rollover with only A finished: on the next day both phones show a "Yesterday's shoreline" card; it shows
    the answers and A's results with the label "Solo paddle"; B is offered "Play it unscored" before the
    answers; no text anywhere mentions that B did not play.
13. Rollover with B part-way (one bite done): after B's phone next opens Today, A's shoreline shows B's one
    bite and no columns for the others; no tide is named and the tally does not change. The same holds when B opens
    Today days later: B's part arrives through the day record (`late`), never through a refused `submit`.
14. The archive lists every past day that has a stored table, newest first; any of them can be replayed
    unscored; replay and practice write no documents and request no rewards.
15. Practice works offline once the dictionary is cached; an already-fetched table can be played offline and
    its result is submitted when the phone reconnects.
16. Not yet paired: all three bites are playable, no sealing or tease UI appears, nothing errors.
17. The "More on the Word Shore today" strip and the waiting actions only show modules that are installed, and
    the waiting panel always offers three actions with "Practice tide" first.
18. No streak counter, countdown to loss, or missed-day message exists anywhere in the module.
19. With reduced motion the reveal is static; with a screen reader every Code row is read with its marks;
    everything fits at 360 px with no horizontal scroll, in both themes.
20. `node scripts/check.mjs word-tide-table` is clean and `node scripts/play.mjs word-tide-table` passes the
    scenario in item 8.

---

## 11. Build notes

**Size:** M, at the upper end: about 1,400 lines of code without tests and content.

**Suggested files** (`src/features/word-tide-table/`):

| File | Contents | Approx. lines |
|------|----------|---------------|
| `feature.ts` | Manifest: id, title "Tide Table", tagline "Three tiny puzzles a day, sealed until you've both played", icon 🌊, `order: 10`, `needsPartner: false`, `load`, `widget` | 15 |
| `App.tsx` | Route switch, dictionary gate | 70 |
| `rules.ts` | Weekday table, drops functions, `tideFor`, `veil` / `unveil`, `syncMoments`, `closingResult`, `buildResult`, constants | 220 |
| `generate.ts` | `generateDay`, fallback ladder use | 110 |
| `reducers.ts` | Pure `codeStep`, `tangleStep`, `stonesStep` (state + action → state) | 180 |
| `store.ts` | Progress read and merge helpers, `finishDay`, `useDayOutcome`, `DayCloser`, day-record merges, settings hooks | 200 |
| `content.ts` | Section 6 content | data |
| `Today.tsx` | Hub, bite cards, status panel, tease composer, strip | 220 |
| `BiteFrame.tsx`, `CodeBite.tsx`, `TangleBite.tsx`, `StonesBite.tsx`, `TideClock.tsx` | The bite screens for all three modes (`mode: 'scored' \| 'replay' \| 'practice'`) | 420 |
| `Paths.tsx` | `CodePath`, `TanglePath`, `StonesPath`, `DropGlyphs`: renderers shared by reveal and shoreline | 140 |
| `Reveal.tsx`, `Shoreline.tsx`, `Archive.tsx` | Sections 3.7 to 3.9 | 300 |
| `Widget.tsx` | Home card | 50 |
| `*.test.ts`, `e2e.play.mjs`, `README.md` | Tests, two-phone run, notes | — |

**Pure-logic units that need unit tests:**

- `weekdayOf`, Code length and guess count for each weekday, including a day key at a month boundary.
- `codeDrops` for every `(length, guesses)` pair; `tangleDrops` at 40, 41, 90 and 91 effective seconds, with
  0, 1 and 2 nudges, in clock and calm modes, and at the cap; `stonesDrops` at par, par + 2, par + 3, under par.
- `tideFor` at every boundary (0, 2, 3, 6, 7, 10, 11, 14, 15, 17, 18).
- `veil` / `unveil` round trip; veiled text differs from the plain text; non-letters unchanged.
- `generateDay`: golden-value test for a fixed seed against a small fixture dictionary; par always 3 to 5;
  the scramble is never the answer; `lockIndex` in range; fallback path taken when the ladder generator is
  stubbed to fail.
- Fallback ladders: every step is a one-letter change and `par` equals breadth-first distance.
- `codeStep`: accept, reject short, reject repeat, end on solve, end on last guess.
- `tangleStep`: both nudges in both orders, nudge onto a slot holding a wrong letter, nudge when the letter
  sits in another slot, duplicate letters, alternative-word solve, give up.
- `stonesStep`: one-letter rule, repeat on path, lift, laid count after lifts, cap at 14, solve on the 14th.
- `closingResult`: nothing played, one bite done, one bite mid-way, all three done but not submitted.
- `syncMoments`: each kind, the priority order, the limit of two.

**`e2e.play.mjs`:** run the scenario in checklist item 8. Puzzles are different on every new Raft, so the
script must not depend on answers. Phone B can reach a complete result without knowing any answer: six or
more fixed valid guesses in Code, "Show me" in Tangle, "Show me a path" in Stones. For phone A to show a real
solve, a development-only aid is allowed: under `import.meta.env.DEV` the bite frame sets
`data-tide-answer` on its root element. It must not exist in production builds.

**Kit and platform facts this module relies on (confirmed in the code):**

| Fact | Consequence here |
|------|------------------|
| `usePuzzle(moduleId, key, generate, opts)` creates with compare-and-set; status is `idle`, `loading`, `ready`, `offline` or `error` | No own offline detection for the table |
| `setTease` writes once per puzzle | 3.6 and 4.10: no "Change", no remove |
| `useSealedRound` closes at `closesAt`; `submit` then throws `DuoError 'closed'` | Late results travel in `days/<dayKey>.members[me].late` (4.8) |
| `round.loading` is true and `mine` is null while the collection loads | Closing waits for `db.load`, for `loading === false` and for the `submittedAt` check |
| The kit sends and clears the "reveal is ready" item | No `notify` call in this module |
| `wordMoment` needs `ref`; `together` marks the tally and pays the pair once per `ref` | Keep `settled` and `sent` too: they stop repeated calls from one phone |
| `best` is stored per member and the first value only sets a baseline | No "new best" on the first day |
| `LadderPuzzle` ends and the kit's `Rng` | Normalised in `generate.ts` (exists) |
| `checkId`: ids and collection names are at most 80 characters of `[A-Za-z0-9._-]` | `<dayKey>.<memberId>` |

**Risks:**

- **Closing days by mistake.** Submitting a closing result while a real one is still loading would destroy a
  day. The guards in 4.8 (load first, check `submittedAt`, check `round.mine`) are mandatory and tested.
- **Answer quality** depends on `word-kit`'s common lists, especially the seven-letter list for Tangle.
- **Ladder generation** may reject often with a thin four-letter common list; the 40-attempt loop plus the
  fallback list bounds it. Measure generation time on a phone; it runs once per day on one phone.
- **Time-based drops** are sensitive to the Start tap. The clock must be read from `startedAt` in the
  document, never from a local counter.
- **Scope pressure.** If time runs short, cut in this order: home widget, tide log, practice mode (the archive
  replay then stands in for practice in the waiting actions from day two), the "Show letters" toggle.

**v1 (must ship):** three bites with the rules above; stored table; private progress; sealed submit; the
four-act reveal; tease; closing at rollover and yesterday's shoreline; archive with unscored replay; practice;
both-played tally; together reward and the two milestones; calm mode for Tangle; waiting panel and deep-link
strip; settings; how-to sheets; home widget; unit tests and the two-phone run.

**Later:**

- Rotating extra bites: a 60-second mini pool (letter-grid hunt) and missing-letters, swapped in on set weekdays.
- A weekly recap card (the week's seven tides, in-sync moments, best bites) posted to the feed on the Raft's
  chosen day.
- Themed weeks (answers drawn from a tagged subset of the common lists).
- Personal bests row in the archive (fastest untangle, fewest guesses per length).
- A hint gift for Code: a partner who has finished may send one anchored letter (`useHintGifts`).
- Warmer or colder feedback for Stones as a calm-mode aid.
- Sharding `word-tide-table.days` and `.daily` by year if the archive grows past a few thousand documents.
- A shareable picture of the reveal for the couple's memories.

---

## Changes (critic pass, after the kits were built)

- **Behaviour:** the tease is written once and never edited (3.6, 4.10). A result that comes after the round closed
  goes to `DayRecord.members[me].late`; readers use `resultFor` (4.8, section 5). `forceReveal()` is no longer used.
- **Types to touch if coded:** `DayMember` gains `late?: DayResult`. Already right in `types.ts`: the
  `<dayKey>.<memberId>` id, `otterWord`, no `sent.notified`.
- **Kit alignment:** `usePuzzle` options and `offline` status; `useRaftDay()` replaces the 30-second poll; the reveal
  notice comes from the kit; every `wordMoment` has a `ref`; no separate `markToday()`; calm mode, keyboard and
  how-to flags come from `word-play-kit`.
- **Order:** "Practice tide" is now the first waiting action (4.9).
