# Cross Currents (`word-cross-currents`)

Kind: feature · Size: L · Priority: 3 · Domain: Word Shore (`word-`)
Depends on: `word-kit`, `word-puzzle-kit`, `word-play-kit`, `word-duo-kit`, platform (`@/core/sdk`,
`@/core/services`, `@/core/ui`, `@/core/fx`, `@/core/gamekit`, `@/core/nav`, `@/core/registry`). No Match kit.
Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/word/_overview.md` (sections 3, 4, 6, 8).

Platform alignment: names below were checked against the code of `src/kits/word-kit`, `word-puzzle-kit`,
`word-play-kit` and `word-duo-kit`. Section 11.4 lists every assumption and what to do if one is wrong.

Build tiers used throughout this spec:

- **v1 core** (must ship): the solving board, **Crisscross** (made for your partner), **Fit the Words** (solo and
  together).
- **v1 second wave** (fully specified here; build in this order): **Clue Swap**, then **Quick Minis**.
- **Later**: section 11.6.

A mode that is not built is not shown anywhere (no placeholder tiles, no "coming soon").

`M` below stands for `word-cross-currents`. "Sam" and "Robin" are placeholder partners in example copy.

---

## 1. Summary and fantasy

Two currents meet, and where they cross they have to agree on a letter. This is the crossword corner of the Word
Shore, with one big difference: **nobody else wrote the clues**. Either the two of you did, or the clue is a small
mechanical trick (the letters tangled, the vowels washed out), or there is no clue at all, only a list of words and
a grid they must fit.

The heart of it is Crisscross: type five to eight answers, each with a clue only your partner would get ("What you
called the tent at 3 am"), and the tide knots them into a real little crossword. It arrives as a gift. The answers
can be anything: a place, a pet name, a burnt dinner. There is no dictionary and nobody to say it is not a word.

**First thirty seconds.** Open "Crisscross for Robin". Two pairs are enough to see words start crossing in a small
preview; at five the whole grid settles with a splash. Or, with no partner about, open Fit the Words: one word is
already moored, tap another, tap where it goes, and three more fall into place by themselves.

**After a month.** Crisscrosses never run out because you two are the content, and the sent list turns into a
scrapbook of clues with starred favourites. Clue Swap makes you write about ten ordinary words you did not choose,
which is where the odd, funny clues come from. Fit the Words and Quick Minis are the two-minute tide in between.

| Term | Meaning |
|------|---------|
| **Entry** | One answer slot in a grid, across or down, 3 or more letters |
| **Moored** | A locked cell: known to be right. It cannot be typed over |
| **Crisscross** | A loose grid laid out from answers the author typed |
| **Mini** | A dense 5×5 or 6×6 grid from the reviewed pack |
| **Cove / Bay** | The small and the wide size of Fit the Words |
| **Adrift** | In Fit the Words: a full slot whose letters are not a word on the list (only after a race or an overwrite) |

Never used in player-facing text: "scramble", "jumble", "shell", "pearl", "bee", any other product's name.

---

## 2. Modes and two-player model

| Mode | Tier | Model | Hidden from whom | Playable alone, offline |
|------|------|-------|------------------|-------------------------|
| Crisscross | core | made for you (mail) | answers casually sealed; the draft is strict-private | writing: yes. Solving: yes once received |
| Fit the Words, solo | core | solo | progress is private | yes |
| Fit the Words, together | core | shared state | nothing | either partner can work alone in it, offline too once the grid has loaded |
| Clue Swap | wave 2 | made for you, both ways | clue drafts strict-private; answers casually sealed | writing: yes. Solving: yes once received |
| Quick Minis | wave 2 | sealed compare | results sealed until both are in | yes; past 5 ahead, practice minis |

There is no turn order anywhere in this module and no mode in which one partner's absence stops the other.

### 2.1 Crisscross, phone by phone (core)

1. **Sam** opens `/make`, types 5 to 8 answer-and-clue pairs. Only Sam's phone can read the draft. The layout is
   computed on Sam's phone and previewed. Sam taps **Send to Robin**.
2. **Robin** gets one notice, "Sam laid you a crisscross", and a card at the top of the lobby. Robin opens it and
   solves on the shared solving board. Robin's progress is private; Sam's phone shows only "Robin has it. No
   peeking." (mail status `opened`), never letters, times or checks.
3. While it is open, Sam can toss a letter or a second clue from the same screen (2.6). Robin can ask for one.
4. **Solved:** Robin sees the filled grid, Sam's optional note, and can star one clue and write a line back. Sam is
   notified only if Robin sends that reply. Without it Sam simply sees "Solved" the next time the lobby is open.
5. **Let it go** (Robin gives up): the missing letters wash in, styled differently, and the note opens too. Sam
   sees "Robin let this one go" on the card; no notice.

### 2.2 Fit the Words together, phone by phone (core)

1. Either partner taps **Start a grid together**, picks Cove or Bay. The other gets one `turn` notice.
2. Both phones show the same grid and the same word list. Either can place or lift any word at any time. Each letter
   carries the tint, pattern and initial of whoever put it there. A word appears on the other phone within a second
   when both are online.
3. If both are on the screen a pill says "Robin is here" (`usePresence().at`). There are no live cursors in v1.
4. The grid finishes when every slot holds a listed word. Both phones celebrate; a phone that was away sees the
   finished card on its next visit.
5. Partner away: carry on alone. Words placed offline are queued and arrive later. If two offline phones disagree,
   the last write to reach the server wins cell by cell, the broken slot shows as adrift, and one tap clears it.

### 2.3 Clue Swap, phone by phone (wave 2)

1. Either partner taps **Deal us in**. Each phone deals its own mini from its own half of the pack, so the two are
   never the same grid. Robin gets one `turn` notice ("Sam dealt a clue swap").
2. Each sees only their own grid with its answers filled in, and writes clues. Drafts are strict-private.
   **Deal me another** replaces the grid up to 3 times, only before the first clue is typed.
3. Each sends when ready. Sending is a mail: the other solves it whenever they like. **Order does not matter**: you can
   solve before you have written, or write now and solve next week.
4. When both grids are finished (solved or let go) the swap card shows both grids side by side with every clue and
   the shared reward is given once.

### 2.4 Quick Minis, phone by phone (wave 2)

1. Minis are numbered: Mini 1, Mini 2, and so on, the same grid for both of you. Each plays them in order at their own
   pace. Whoever opens a number first generates and stores it.
2. **Start** begins the clock (server time, does not pause). Finish, and the result is sealed.
3. First to finish sees "Sealed until Robin has had a go" with three actions (next mini, Fit the Words, write a
   crisscross). When the second result lands, the second finisher sees the reveal at once and the first is told "The
   reveal is ready".
4. A partner who never catches up blocks nothing: after 5 sealed minis ahead, the button reads **Practice mini** and
   deals from a local list that does not count.

### 2.5 When the partner is away

| Situation | What I can do |
|-----------|---------------|
| Partner offline for a week | Write and send crisscrosses (up to 3 unfinished ones waiting for them), solo fill-ins without limit, work on the shared grid, up to 5 minis ahead, then practice minis |
| I am offline | Everything above except starting a new shared grid or opening a mini number nobody has stored yet; each says "Needs a connection" inline and offers the solo version |
| Partner sent me something, then went away | Solve it now. Checks are local and need nobody. "Ask Sam for a letter" is queued as a notice |
| Stuck on an in-joke and the author is asleep | Check letter, check word, leave it (no clock, no expiry), or let it go |

### 2.6 Hints

Hints are free, cost nothing and change no reward. Each leaves a small badge on the finished grid.

| Hint | Where | Who | Badge |
|------|-------|-----|-------|
| **Check letter / Check word** | made-for-you puzzles, minis | solver, unlimited | "checked" with a count |
| **Tossed letter** | made-for-you puzzles | author picks any cell; it lands moored | "a letter from Sam" |
| **Second clue** | made-for-you puzzles | author writes up to 80 characters for one entry | "a second clue" |
| **Ask for a letter** | made-for-you puzzles | solver; at most once an hour and 2 per puzzle | none |
| **Another angle** | minis | solver; shows a second mechanical clue for the entry | "angles" with a count |
| **Check the currents** | Fit the Words | either | "checked" |
| **Tow one in** | Fit the Words | either; places one right word | "towed" with a count |

An author may toss at most 3 hints (letters and second clues together) per puzzle. The author picks blind: their
screen never shows which cells are already filled, and says so ("You can't see what Robin has. Pick a good one.").

### 2.7 Not paired yet

Solo Fit the Words, writing a crisscross draft, and practice minis work in full. Sending, Fit the Words together, Clue
Swap and Quick Minis show `PartnerGate` in place of their action button, not in place of the whole screen. A finished
draft stays on the bench and can be sent the moment a partner joins.

---

## 3. Screens and flows

Routes below `/f/word-cross-currents`:

| Path | Screen | Tier |
|------|--------|------|
| `/` | Lobby | core |
| `/make` | Write a crisscross | core |
| `/mail/:id` | A made-for-you puzzle: recipient solves; author sees the status view | core |
| `/fit` | Fit the Words, solo | core |
| `/fit/:n` | Fit the Words, together, grid `n` | core |
| `/sent` | Everything the two of you wrote (sent and received) | core |
| `/swap/:n` | Clue Swap `n`: write, wait, or compare | wave 2 |
| `/quick` · `/quick/:n` | Next mini · a given mini or its reveal | wave 2 |

Every screen uses `Screen` with a title and back button. Unknown ids show an `EmptyState` "This one drifted off" with a
button to the lobby. `WordToastHost` is mounted once in `App.tsx`.

### 3.1 Lobby (`/`)

Top to bottom:

1. **Waiting for you** (only if non-empty, at most 3 cards then "and 2 more"): an unopened or half-solved puzzle from the
   partner, a swap grid to write, an unwatched reveal, a finished shared grid not yet seen. One line and one button each.
2. **Crisscross card** (largest): "Crisscross for Robin", subtitle rotates (6.3), button **Lay one out** or
   **Back to your draft · 4 of 5**. Unpaired: "Crisscross", "Start one now. It keeps."
3. **Fit the Words card**: solo row (**Cove** · **Bay**, or **Carry on** when a grid is in progress) and together row
   (**Start a grid together** or **Carry on with Robin · 6 of 14 placed**).
4. Clue Swap card, Quick Minis card (when built).
5. **Written so far** row to `/sent`: "11 between you · 4 starred".
6. `VouchInbox` (the kit renders nothing when empty). A gear opens Settings (3.9); a "?" opens How to play.

Loading: three `Skeleton` cards. The lobby never blocks on the dictionary: only new minis need it.

### 3.2 The solving board (`Board.tsx`, shared by made-for-you puzzles and minis)

Layout on a 360 × 640 px phone, top to bottom: header (44 px, title and overflow menu), grid, clue bar (56 px),
action row (40 px), `LetterKeyboard` (180 px for qwerty). Side gutter 8 px. The grid area scrolls vertically only if it
does not fit; it never scrolls sideways and never needs pinch-zoom.

**Cell size:** `floor((width − 16 − gap × (w − 1)) / w)`, gap 2 px (1 px above 8 columns), at most 52 px, and at most what the free height allows
down to a floor of 30 px. An 11-wide grid at 360 px gives 30 px cells with a letter of 17 px; a 5-wide mini gives 52 px.

**Cells** (`CrossCell.tsx`): open cells are pebbles (asymmetric radius, `surface`, soft inner shadow) lying in water
(`primary-soft` with a slow ripple); blocks are open water with nothing drawn, never black squares. Letters in Fraunces
capitals. The entry number sits top left at 9 px (10 px from 36 px cells up). States, each with a non-colour sign:

| State | Look |
|-------|------|
| Cursor | 2.5 px `primary` ring |
| In the current entry | tinted fill |
| Moored | small ring glyph bottom right, fill slightly darker, not editable |
| Checked wrong | diagonal strike through the letter until it changes |
| Let go | italic letter with a dotted outline |

**Clue bar:** `‹` and `›` (44 px targets) at the ends; between them "4 across · What you called the tent at 3 am
(5, 3)". Two lines at most; a longer clue shrinks one step, then ellipsis, and tapping the text opens the **All clues** sheet
(both directions, filled entries ticked, tap to jump). A second clue from the author shows under the first with a small
otter mark.

**Interactions:**

- Tap an open cell: select it. The direction is kept if that cell has an entry in it, else switches. Tap the selected cell
  again: toggle across and down when the cell has both.
- `›` and `‹` move through entries in canonical order (all across by number, then all down), wrapping, and land on the
  entry's first empty cell, or its first cell when full.
- Typing a letter fills the cursor cell and moves on (4.4). Moored cells are skipped. Backspace clears the cell, or steps
  back one and clears that. Long-press backspace clears the entry's unmoored letters.
- The keyboard's Enter key is labelled **Next** and does the same as `›`.
- Hardware: letters, Backspace, Enter, arrows (an arrow along the current direction moves; across it, turns), Space
  toggles direction, Tab and Shift+Tab as `›` `‹`.
- Action row: **Check letter**, **Check word**, and one contextual button: "Ask Sam" (made for you) or "Another angle"
  (mini). Overflow menu: All clues, How to play, Let it go.

**Full but wrong:** when the last cell fills and the grid is not right, one line appears in the clue bar, once per
puzzle: "Nearly. Something's swimming the wrong way." No automatic marking.

**Solved:** detected the moment the last letter is right, no submit button. See section 8.

### 3.3 Write a crisscross (`/make`)

One scrolling screen, two parts.

**Pairs.** Eight numbered rows; five are open, "Add another" opens the rest. Each row: Answer `TextField` (placeholder
"Anything. Really."), Clue `TextField` (placeholder rotates, 6.2), and a small helper line. The helper shows what the grid
will hold when it differs from what was typed: "BURNTRICE · 9 letters (5, 4)". Errors are inline, never blocking other
rows (4.2). A lightbulb button per row opens the **Ideas** sheet: 60 prompts in 6 groups (6.1); tapping one puts it in
the clue placeholder, not the clue, so the words stay yours.

**Preview.** Sticky card above the keyboard-free part: a tiny grid (letters visible, it is your own). It updates 400 ms after
an edit whenever at least 2 rows are valid. Under it: "7 of 7 are holding on", or "ELBOW won't catch on to anything. Try
**Shake it up**, change a word, or send without it." **Shake it up** lays the same words out again another way.

**Finish.** Title (optional, 40 characters, placeholder "Things you burned"), "A note for the far side" (optional, 140
characters, "Robin sees this when it's solved"), then **Send to Robin**. The button is disabled with a reason under it until
at least 5 valid pairs exist and at least 4 interlock. If some are left out, a confirm dialog names them. After sending: a
short launch animation, then the author view of the mail.

The draft saves itself (600 ms after an edit, and on hide). There is one draft at a time. **Start over** sits in the
overflow menu behind `confirmDialog`.

At 3 unfinished crisscrosses waiting for the partner the send button reads "Robin has three waiting" with the line "This
one keeps. Send it when they've caught up." The draft stays.

### 3.4 A made-for-you puzzle (`/mail/:id`)

**Recipient, not finished:** an unopened puzzle starts folded: title, "from Sam", "8 clues · no clock", button **Unfold**
(calls `markOpened`). Then the board of 3.2. Incoming hint gifts show as a pill "Sam tossed you something" that opens
`HintGiftSheet`; opening a letter moors it on the grid.

**Recipient, finished:** the full grid, badges, all clues with their answers, the note as a folded paper that opens,
and the reply box: tap a star on one clue, optional line (120 characters), **Send it back**. One reply per puzzle.

**Author:** the grid with answers, the clues, status ("On its way" / "Robin has it. No peeking." / "Solved" / "Robin let
this one go"), the reply when there is one. While unfinished: **Toss a letter** (tap a cell, confirm) and **A second clue**
(pick an entry, 80 characters), with "2 of 3 left". While still unopened: **Take it back** (`recall`), which returns it to
the bench as a draft if the bench is empty, or else is offered as "Delete".

### 3.5 Fit the Words, solo (`/fit`) and together (`/fit/:n`)

Top: grid as in 3.2 without numbers. Bottom half: the **word list**, grouped by length ("Three", "Four", …), each word
a 36 px tall chip; placed words are struck through and slide to the end of their group. No letter keyboard.

- **Tap a word, then a slot:** slots of that length glow; a slot is chosen by tapping any of its cells. A cell with two
  candidate slots picks the across one, a second tap picks the down one.
- **Tap a slot, then a word:** the chips that fit the letters already there stay bright, others of that length dim but
  still work with an explanation.
- A slot that would clash refuses with a wobble and the clashing cell flashes: "TIDE wants an E there."
- With a filled slot selected the action row shows **Lift it out**. An adrift slot shows **Clear the drift**.
- Action row otherwise: **Check the currents**, **Tow one in**. Overflow: How to play, Start another (solo) or Put it away
  (together, confirm).
- Header of the together screen: "Grid 4 with Robin", a presence pill, and the legend "S solid · R dashed" using
  `OwnerBadge`.
- Finished: list folds away, the grid takes the space, and the finish card shows badges plus, together, "Sam 34 letters ·
  Robin 27". Buttons: **Another**, **Back to the shore**.

Cove or Bay is picked in a two-option sheet with a tiny picture of each. Solo keeps one grid in progress per size.

States: the pack chunk loading shows a grid-shaped `Skeleton`; together, `usePuzzle` status `offline` shows "This grid
needs a connection the first time" with **Play one on your own**; `error` shows **Try again**.

### 3.6 Clue Swap (`/swap/:n`, wave 2)

- **Write:** the dealt grid with answers on top; below it a list of 10 rows ("1 across · BUS" and a clue field). Tapping a
  grid cell scrolls to its row. Helper lines: "4 more to go", the leak warning (4.3), and on up to 2 empty rows after the
  other 8 are done: "Leave it blank and it gets a plain bookend clue." Buttons: **Deal me another · 3 left**, **Send to
  Robin**.
- **After sending:** my grid read-only with the author tools of 3.4, and a card for the partner's half: "Robin is still
  writing" (with **Fit the Words**, **Lay out a crisscross**, **Give a nudge**) or **Solve Robin's**, which opens `/mail/:id`.
- **Compare:** when both are finished: two grids stacked, each clue with its answer and its star, one line from the otter.

### 3.7 Quick Minis (`/quick`, wave 2)

Pre-start card: "Mini 12 · 5 by 5 · 10 clues", what the clue marks mean, a clock switch (off by default with calm mode),
**Start**. The grid and clues are hidden until Start. Then the board with a small elapsed time in the header (tap to hide it).
Finish shows my result and `SealedWaiting`, or `SealedRevealCard` with both columns: time, badges, first word finished,
last word finished. Unwatched reveals queue on the lobby, one card each.

### 3.8 Written so far (`/sent`)

`Tabs`: From me, From Robin, Starred. The first two use `MailList`. Starred is the couple's best clues: clue, answer
(only for finished puzzles), who wrote it, the line that came back. Empty: "Nothing written yet. The first one's always
about food."

### 3.9 Sheets

- **How to play** (`HowToSheet`, opens by itself on the first visit): four steps: tap and tap again to turn; Next; checks
  are free; clues come from each other.
- **Settings:** `WordPrefsSection` (keyboard layout, calm mode), "Clock on minis", "Skip filled cells while typing" (on),
  and `DuoSettings`.
- **Ideas**, **All clues**, **Pick a size**, **Hint gifts**.

### 3.10 Home widget (`Widget.tsx`)

One line and one button, first match wins: a puzzle from Robin waiting ("Robin laid you a crisscross") · my half of a swap
unwritten · a reveal to watch · the shared grid ("Grid 4: 6 of 14 placed") · otherwise "Two minutes of water?" to solo
Fit the Words. Loads no pack and no dictionary.

---

## 4. Rules and mechanics

### 4.1 Constants (`config.ts`)

| Name | Value | |
|------|-------|---|
| `CROSS_GEN_VERSION` | 1 | bump when templates, layout or pack semantics change |
| `PAIRS_MIN` / `PAIRS_MAX` | 5 / 8 | valid pairs needed / allowed |
| `PLACED_MIN` | 4 | interlocking answers needed to send |
| `ANSWER_MIN` / `ANSWER_MAX` | 3 / 11 | letters after cleaning |
| `ANSWER_RAW_MAX` | 24 | characters typed |
| `CLUE_MAX` | 80 | characters |
| `TITLE_MAX`, `NOTE_MAX`, `REPLY_MAX` | 40, 140, 120 | characters |
| `SIDE_MAX` | 11 | widest and tallest crisscross |
| `LAYOUT_TRIES` | 60, then up to 240 | attempts per layout (4.5) |
| `CROSS_OPEN_MAX` | 3 | unfinished crisscrosses to the partner |
| `HINTS_MAX` | 3 | author hints per puzzle |
| `ASKS_MAX` | 2 | "Ask for a letter" per puzzle |
| `SWAP_REDEALS` | 3 | |
| `SWAP_BLANKS_MAX` | 2 | clues that may be left blank |
| `SWAP_OPEN_MAX` | 2 | swaps where the partner has not sent |
| `QUICK_AHEAD_MAX` | 5 | unrevealed minis ahead of the partner |
| `QUICK_TIE_MS` | 10,000 | |
| `SAVE_MS` | 800 | debounce for progress |

### 4.2 Cleaning answers

`cleanAnswer(raw)` returns `{ letters, enumeration, problem? }`:

1. Unicode NFD, drop combining marks, lower-case, map `ß → ss`, `æ → ae`, `ø → o`, `ł → l`.
2. Split into parts on spaces, hyphens and slashes; in each part drop everything except `a` to `z` (apostrophes, digits,
   emoji and punctuation vanish without splitting). Drop empty parts.
3. `letters` = parts joined. `enumeration` = part lengths, e.g. `(5, 4)`; hyphens also show as commas.
4. `problem`: `empty`, `short` (< 3 letters), `long` (> 11). Also at list level `repeat` (same letters as another row).

Examples: `Burnt rice` → `burntrice (5, 4)`; `Zoë's café` → `zoescafe (4, 4)`; `Room 12` → `room (4)` with the
visible preview showing that the digits went; `ok` → short; `Our little cottage` → 16 letters, long: "16 letters. 11 is the
most the water holds." A row needs a clue of at least 1 visible character; emoji-only clues are welcome.

Partner-typed content is **not** checked against the dictionary or the deny list (overview rule: chosen by you, for you).

### 4.3 Clues that give it away

`clueLeaks(clue, answer): boolean`. Tokens = clue lower-cased, marks stripped, split on non-letters. True when any token
equals the answer, or `sharesStem(token, answer)` (note `sharesStem` is false for equal words, so test equality first), or
the answer has 5 or more letters and appears inside the clue with everything but letters removed.

- **Clue Swap:** blocks sending. "BASIN is hiding in its own clue."
- **Crisscross:** a mild warning under the row, never a block. It might be the joke.

### 4.4 Entries, cursor and typing

**`deriveEntries(mask, w, h)`** is the only source of numbering: runs of 2 or more open cells across, then down, are entries;
cells that start an entry are numbered from 1 in reading order; canonical order is across by number, then down by number.
Payload clue arrays use canonical order. Layout and templates guarantee no run of exactly 2; a test asserts it.

**Typing `ch` at the cursor** (cell `c`, entry `e`, position `p`):

1. Moored: move as if typed, without writing.
2. Write `ch`; clear the cell's wrong mark.
3. If the cell was **empty**: go to the next empty cell after `p` in `e`; if none, the first empty cell of `e`; if none, the
   next entry in canonical order that has an empty cell (its first empty cell); if none, stay.
4. If the cell held a letter (**overwriting**): move one cell along `e`, or stay at the end.
   With "Skip filled cells" off, step 3 also just moves one cell.

**Backspace:** letter present and not moored → clear, stay. Else move back to the previous unmoored cell of the entry and
clear it. At the start: nothing, soft bump.

**Correctness** uses the sealed grid (5.2): cell `k` holding `ch` is right when `positionsIn(sealed, ch)` includes `k`.
Cache the 26 position lists per puzzle in a `Map` on first use. Solved when every cell is filled and
`matchesPhrase(sealed, letters)`; run it only when the grid is full.

**Check letter / word:** right letters become moored, wrong ones are struck, empty ones ignored; `checks` goes up by 1
per press; a check with nothing to check does nothing and costs no badge.

**Let it go:** `confirmDialog`; `unsealPhrase(sealed)` fills what is missing or wrong, marked as let go.

### 4.5 Crisscross layout (`layout.ts`, pure)

`layOut(words: string[], seed: number, opts): Layout` where
`Layout = { w, h, mask, letters, placed: { word: number; dir: 'a' | 'd'; cell: number }[], left: number[], crossings }`.
Deterministic for the same words, order and seed. Each attempt:

1. Order: by `length + random × 3`, longest first. The first word goes down in a random direction.
2. For the next word, try every placed letter it shares, in both directions. A position is **legal** when: every overlapped
   cell has the same letter and is not already used in this direction; at least one cell overlaps; the cells just before and
   just after the word are empty; every newly filled cell has no filled neighbour on its two sides across the word's
   direction (so no accidental words ever form); the bounding box stays within 11 × 11.
3. Score: `10 × crossings − 2 × max(w, h) − 0.5 × (w + h) + random × 4`. Take the best.
4. No legal position: postpone the word; stop after a full pass without a placement.

Keep the attempt with the highest `1000 × placed + 12 × crossings − 10 × max(w, h) − 0.3 × w × h`. Run 60 attempts at once;
while words are still left out, run 30 more per animation frame up to 240, so typing never stutters. The seed is
`hashSeed('cross', ...sorted words) + shake`, where `shake` counts taps on **Shake it up** and is saved in the draft.

Measured with a prototype of exactly this on 300 random sets of 3 to 11 letter words (server-class CPU):

| Answers | All placed (200 tries) | At least 4 placed (120 tries) | Average time, 200 tries |
|---|---|---|---|
| 5 | 294 of 300 | 300 of 300 | 15 ms |
| 6 | 296 of 300 | — | 22 ms |
| 7 | 286 of 300 | — | 33 ms |
| 8 | 250 of 300 | 300 of 300 | 49 ms |

So "one word won't catch on" is an ordinary event at 8 answers and needs the friendly copy of 3.3. Short words of rare
letters are the hard case: JAZZ, FJORD, GYM, MUG, LYNX places only 2 and must show the "at least 4" reason.

A worked result (karaoke, napping and socks run down):

```
P A N C A K E S . .
. . . . . A . . . N
. . U M B R E L L A
. . . . . A . . . P
. L I S B O N . . P
. . . O . K . . . I
. . . C . E . . . N
. . . K . . . . . G
. B I S C U I T . .
```

Numbering: 1 across PANCAKES, 4 across UMBRELLA, 5 across LISBON, 7 across BISCUIT, 2 down KARAOKE, 3 down NAPPING,
6 down SOCKS. This is a good unit fixture for `deriveEntries` (10 wide, 9 tall, 7 entries, 6 crossings).

### 4.6 Mini templates and the filler (build time only)

Twelve templates, `#` is water. All have 180° rotational symmetry, every open cell is in an across and a down entry, no
entry is shorter than 3, and the open cells are connected. By enumeration there are only 12 such 5×5 patterns and 48
such 6×6 patterns, and **every** 5×5 one has exactly 10 entries and every 6×6 one exactly 12.

| Id | Rows | Fills on the real lists | Average nodes |
|----|------|------|------|
| 5A | `...## / ....# / ..... / #.... / ##...` | 20 of 20 | 403 |
| 5B | `##... / #.... / ..... / ....# / ...##` | 20 of 20 | 255 |
| 5C | `#...# / ..... / ..... / ..... / #...#` | 20 of 20 | 3,771 |
| 5D | `....# / ....# / ..... / #.... / #....` | 20 of 20 | 7,317 |
| 5E | `#.... / #.... / ..... / ....# / ....#` | 20 of 20 | 2,978 |
| 6A | `...### / ....## / .....# / #..... / ##.... / ###...` | 20 of 20 | 1,055 |
| 6B | `###... / ##.... / #..... / .....# / ....## / ...###` | 20 of 20 | 211 |
| 6C | `....## / ....## / ....## / ##.... / ##.... / ##....` | 20 of 20 | 917 |
| 6D | `##.... / ##.... / ##.... / ....## / ....## / ....##` | 20 of 20 | 691 |
| 6E | `...### / .....# / .....# / #..... / #..... / ###...` | 19 of 20 | 10,841 |
| 6F | `...### / ...### / ...... / ...... / ###... / ###...` | 20 of 20 | 906 |
| 6G | `....## / ....## / .....# / #..... / ##.... / ##....` | 10 of 20 | 20,231 |

Measured with `word-kit`'s committed lists (570 familiar 3-letter words; 788, 1,517 and 1,625 common words of 4, 5 and 6
letters; deny list removed) and a 30,000-node budget. More open patterns are not worth it: two corner blocks on a 5×5
filled 4 of 20.

**Filler** (`scripts/lib/fill.mjs`): bitset index `length → position → letter → words`. Loop: pick the unfilled entry with the
fewest candidates (most constrained first); if any entry has none, back up (forward checking); try candidates in seeded
random order; never repeat a word; reject a grid in which any two words satisfy `sharesStem`. Over 30,000 nodes: next seed.
Word sources: 3 letters from `familiar`, 4 to 6 from `common`; everything passes `isDenied` and the pack's own avoid list
(6.4). The filler is never imported by browser code.

**Bay grids** (Fit the Words, wide) are laid out by 4.5 from 14 words (two 3s, three 4s, four 5s, three 6s, two 7s). In the
prototype a random set of 14 fitted 11 × 11 in 19 of 80 draws with 600 tries, about 0.2 s each, so the script redraws until
it has enough.

**The pack** (`data/pack.ts`): 250 reviewed grids, append-only, never reordered:

| Use | Count | Shapes |
|-----|-------|--------|
| `swap` | 96 | 5×5 only (10 entries) |
| `cove` | 36 | 12 of 5×5, 24 of 6×6 |
| `bay` | 36 | crisscross, 14 words, up to 11 × 11 |
| `quick` | 82 | 50 of 5×5, 32 of 6×6 |

`PackGrid = { id: string; w: number; h: number; rows: string; anchor?: number }`, `rows` being the solution row by row with `#`
for water (`'rip##oral#wiser#stay##ape'`). Under 25 KB raw. No two pack grids may share the same word set: note
that templates 5A to 5E can produce the same grid twice, once flipped along its diagonal.

**Picking** uses `seededIndex` with `cycleSeed = raftSeed(M, '<use>-cycle', 'v1')`. On every second pass through a list the grid
is flipped along its diagonal (across becomes down), which doubles the content. `gridAt(use, position)` returns the grid
and applies the flip; the flip is part of the pure function and is baked into any stored payload.

### 4.7 Fit the Words

**Anchor.** One word is moored from the start: a foothold, and what makes the puzzle have one answer (without it, a
diagonally symmetric grid always has a flipped twin). The build script tries anchors longest first and keeps the first
that leaves exactly one arrangement. In the prototype such an anchor existed for every
sample fill of 4.6 except 3 of the 19 from template 6E, and for 18 of 19 Bay layouts. Grids without one are dropped, so
**every shipped fill-in has exactly one arrangement**, and the pack test proves it.

State is only letters per cell; everything else is derived (`fitView(puzzle, cells)`):

- A slot is **placed** when it is full and spells a word on the list. Cross letters count: laying three across words can
  complete a down word by itself.
- A slot is **adrift** when it is full and does not spell a listed word, or spells a word that a lower-numbered slot
  already holds.
- **Placing `word` in `slot`** is refused only if a cell differs from a letter **held** by another placed slot or the
  anchor. Letters nobody holds are overwritten. Cells that already have the right letter are not rewritten (their
  first owner keeps them).
- **Lifting a slot** clears its cells except those held by another placed slot or the anchor.
- Tapping a word that is already placed selects its slot.
- **Complete** when every slot is placed and every word is used once. The solution is not needed for this.

**Check the currents** and **Tow one in** use `solveFit(puzzle)` (backtracking, most-constrained slot first; a few ms).
Check: placed slots that differ from the arrangement wobble and are struck, "Two of these belong elsewhere." or "All good so
far."; nothing is removed. Tow: fills the unplaced slot with the fewest empty cells, first lifting whatever wrongly blocks
it. Both set flags.

Typical length from the design intent, to be confirmed in playtests: Cove 1 to 3 minutes, Bay 4 to 8.

### 4.8 Clue Swap (wave 2)

The 96 swap grids are split by a seeded permutation into two halves of 48. For swap `n` (from 0), member letter `a` or `b`
and redeal `r` (0 to 3):

```
cycle = floor(n / 12)
half  = ((letter === 'a' ? 0 : 1) + cycle) % 2
pos   = (n % 12) * 4 + r                         // 0..47
flip  = floor(cycle / 2) % 2 === 1
grid  = halves[half][seededIndex(48, cycleSeed + half, pos)]
```

Two partners can therefore never hold the same grid in the same swap, no private bookkeeping is needed, and nobody
clues the same words twice within 24 swaps. From the 13th swap a grid may be one you solved months ago; from the 25th the
grids come back flipped.

- 10 entries; at least 8 need a clue of 1 to 80 characters. Up to 2 blanks become a bookend clue.
- The next swap can be dealt once I have sent my half of the current one, up to 2 swaps whose other half is missing.
- Partner letters use `memberLetter(members, id)`: `a` for the earlier `joinedAt`, ties by id.

### 4.9 Quick Minis (wave 2)

**Mechanical clues** (`mech.ts`, needs the dictionary, run by whoever stores the mini):

| Kind | Mark | Shown | Allowed when |
|------|------|-------|--------------|
| `tangle` | knot | the letters in another order (`scramble`) | 4+ letters, no other **common or familiar** word has the same letters |
| `vowels` | wave | the consonants in order plus the length: `RPD (5)` | 2+ consonants and 1+ vowel (a, e, i, o, u; y counts as a consonant) |
| `ends` | bookends | first and last letter and the length: `D _ N (3)` | always |

Assignment, seeded by the mini: shuffle the entries; walk them choosing each entry's kind by weight tangle 4, vowels 3, ends 3
among those allowed and not yet used on more than half of the entries. `ends` is the fallback. **Another angle** shows a
different allowed kind for the current entry (order tangle, vowels, ends, skipping the one shown), generated on the spot
from the seed `hashSeed(miniKey, entry)`, so it is the same on both phones. It needs the word: the solver's phone uses
`unsealPhrase` internally and never shows it.

**Solved** when the letters equal the sealed solution, **or** every entry is `inBase` and satisfies its own clue. A legal
other filling must never be called wrong. The second test runs only on a full grid.

**Outcome** (`quickOutcome(mine, theirs)`, symmetric):

| Case | Result |
|------|--------|
| both solved, both timed, difference ≤ 10,000 ms | draw, "Dead level" |
| both solved, both timed, otherwise | the faster wins: "Robin by 14 seconds. Rematch?" |
| both solved, at least one without a clock | together, "Both across." No winner |
| one solved | the solver wins |
| neither | nobody, "The mini kept its secrets." |

Checks and angles never change the outcome; the reveal shows the badges and lets you two argue. Time = `now()` at solving
minus `startedAt`; it keeps running if the app is closed; displayed up to 59:59, then "ages".

**Sequence.** Each member's next number is `quickNext` in their own state document. Ahead count =
`mine.quickNext − theirs.quickNext`; at 5 the button deals practice minis (`usePuzzle(…, { scope: 'local' })`, own cycle seed).

### 4.10 Edge cases

| Case | Behaviour |
|------|-----------|
| Draft on two of my devices | last write wins per save (whole draft); no merge |
| Send tapped twice | button disabled while sending; the draft is cleared in the same handler after `send` resolves; draft holds `sendingId` guard so a reload mid-send does not send again without asking |
| Send offline | allowed: mail and draft clearing are plain writes; the card says "Goes out when you're back in range" |
| Recall while the partner opens it | `recall` fails with the kit's error: "Too late. Robin has it." |
| Solver finishes offline | `finish` is a plain merge; reply and rewards queue |
| Hint arrives after solving | shown on the finished card as a thought that came late; not applied |
| Hint for a cell already right | it simply becomes moored: "You had that one." |
| Hint letter for a cell holding a wrong letter | replaces it, moored |
| Both phones finish the shared grid at once | both write the same done document (idempotent) |
| A queued cell write arrives for a finished grid | ignored: `fits/<n>.doneAt` freezes the view; the owner map was saved with it |
| Two phones start shared grid `n` with different sizes | the first stored payload wins; both adopt it and read the size from it |
| Partner leaves the Raft or a second partner joins later | mail addressed to a departed member stays readable, no send; letters `a` and `b` follow `joinedAt` |
| Payload version unknown (`v` ≠ 1) or malformed | "This one needs a newer tide. Update the app." with a reload button; never a crash (`parsePub` returns null) |
| Dictionary fails | only new minis are affected: `Try again` and the other modes; stored minis open, using sealed comparison alone |
| Storage full or `ValidationError` on save | toast "Couldn't save that. Your letters are still here."; retried on the next edit |

---

## 5. Data model

Collections (all prefixed `word-cross-currents.`). "Plain" = optimistic and offline-safe. No write in this module needs
compare-and-set of its own; the kits use it for creating stored puzzles and for `recall`.

| Collection | Id | Visibility | Writer | Writes | Tier |
|------------|----|------------|--------|--------|------|
| `drafts` | `cross.<a\|b>` · `swap.<n>.<a\|b>` | **private** (strict) | that member | plain set; delete after sending | core / wave 2 |
| `runs` | `m.<mailId>.<a\|b>` · `cove.<a\|b>` · `bay.<a\|b>` · `q.<n>.<a\|b>` | **private** (strict) | that member | plain set; delete 7 days after finishing | core / wave 2 |
| `replies` | `<mailId>` | shared | recipient, once | plain set | core |
| `fits` | `<n>` | shared | either | plain merge | core |
| `cells` | `<n>.<k>` | shared | either | plain set, in one `db.batch` per placed word | core |
| `state` | `<a\|b>` | shared | that member | plain merge | core |
| `swaps` | `<n>` | shared | either | plain merge | wave 2 |
| `mail` | defined by `usePuzzleMail` | shared | kit | through the kit | core |
| `hints` | defined by `useHintGifts`, puzzle key `m.<mailId>` | shared | kit | through the kit | core |
| `daily` | `fit.<n>`, `quick.<n>` through `usePuzzle` | shared | first opener | kit, create-if-absent | core / wave 2 |
| sealed results | defined by `useSealedRound`, round id `q.<n>` | sealed | each member, once | through the kit | wave 2 |

There is no channel traffic. The one presence read is `usePresence().at` on the shared grid.

**Why `cells` is not compare-and-set.** The overview's matrix suggests it. Plain writes are chosen on purpose: `ifRev` would
make placing a word fail offline, and the rules of 4.7 derive everything from cells, so a lost race is a visible, one-tap
repair and never a corrupt grid. Record this in the README.

### 5.1 Grid types (`model.ts`)

```ts
export type Dir = 'a' | 'd';
export interface Entry { i: number; num: number; dir: Dir; cells: number[] }   // cells index the full w*h grid
/** '.' open, '#' water, row by row. */
export type Mask = string;

/** Payload of every made-for-you puzzle (crisscross and swap). */
export interface CrossPub {
  v: 1;
  w: number; h: number; mask: Mask;
  clues: { t: string; e?: string; auto?: true }[];  // canonical entry order; e = enumeration; auto = bookend clue
  sealed: SealedPhrase;                              // sealPhrase(all open cells' letters in reading order, salt)
  note?: string;                                     // sealBlob(note, salt + '|note'); opens when finished
  swap?: number;                                     // set for swap mail
}
```

`sealed` holds one slot per open cell in reading order, so index `k` in this module always means "the k-th open cell" for
letters, runs and shared cells; `cellOfK` and `kOfCell` convert. The answers are not in the document in plain text. This is
the casual level of the overview (nobody trips over a spoiler), not cryptography. **No mail secret is used**, because a secret
would open only after the author's phone comes online, and it also means the kit sends no "finished" notice.

Size: 8 clues of 80 emoji plus 88 slots and a note stay under the kit's 8,000-byte limit; a unit test builds that worst case.

### 5.2 Drafts and runs

```ts
interface CrossDraft { v: 1; rows: { a: string; c: string }[]; title: string; note: string; shake: number;
  sendingId?: string; at: number }
interface SwapDraft  { v: 1; n: number; r: number; clues: string[]; at: number }   // r = redeals used; 10 strings

interface RunDoc {
  v: 1;
  letters: string;        // one char per open cell, ' ' = empty
  moored: string;         // '1' or '0' per open cell
  wrong: string;          // '1' or '0' per open cell
  checks: number;
  asks?: number; gifts?: string[];                      // hint gift ids already applied
  nearly?: true;                                        // the "Nearly" line was shown
  ref?: string; pos?: number; towed?: number;           // solo fit: play id, pack position
  startedAt?: number | null; angles?: number[]; first?: number; last?: number;   // minis; startedAt null = no clock
  finishedAt?: number;
  at: number;
}
```

Pass `{ private: true }` on **every** write to `drafts` and `runs`: a write that creates the document without it creates it
shared, answers included. Cancel the pending save before deleting a sent draft or an old run, and write nothing after.

Runs are saved whole, 800 ms after the last change, on `visibilitychange` and on unmount. Hint letters and the mail status
come from the shared documents, so losing a run loses only typing.

### 5.3 Shared documents

```ts
interface FitPayload {                       // usePuzzle payload for 'fit.<n>'; also built locally for solo
  v: 1; id: string; size: 'cove' | 'bay';
  w: number; h: number; mask: Mask;
  words: string[];                           // sorted by length, then alphabet: gives nothing away
  anchor: { slot: number; word: string };
}
interface FitDoc { v: 1; startedBy: MemberId; at: number;
  checked?: true; towed?: number;            // badges, shared
  doneAt?: number; letters?: string; owners?: string;   // frozen at the end; owners: 'a' | 'b' | '-' per open cell
  putAwayAt?: number }
interface CellDoc { ch: string; by: 'a' | 'b' }          // ch '' = cleared

interface StateDoc { v: 1;
  soloCove: number; soloBay: number;         // next solo positions
  fitSeen: number;                           // highest finished shared grid I have looked at
  quickNext: number; quickSeen: number;      // wave 2: next mini to play; reveals watched below this number
  minisPractised?: number }

interface SwapDoc { v: 1; startedBy: MemberId; at: number;     // merge-safe: every field has one writer
  mailA?: string; mailB?: string; doneA?: number; doneB?: number }

interface ReplyDoc { v: 1; star?: number; text?: string; by: MemberId; at: number }   // star = entry index

interface QuickPayload { v: 1; id: string; w: number; h: number; mask: Mask;
  clues: { k: 'tangle' | 'vowels' | 'ends'; s: string }[]; sealed: SealedPhrase }
interface QuickResult { v: 1; solved: boolean; ms: number | null; checks: number; angles: number;
  first?: string; last?: string }            // words finished first and last, for the reveal
interface MailResult { checks: number; gifts: number; asks: number }                   // finish(id, …, result)
```

### 5.4 Shared grid protocol

- **Which grid.** The current grid is the lowest `n` with a `fits` document and neither `doneAt` nor `putAwayAt`. **Start a grid
  together** = highest `n` + 1 (from 1). The starter calls `ensurePuzzle(M, 'fit.' + n, …)` first and writes `fits/<n>` when it
  resolves, so a grid is never listed without a payload. The generator uses position `n − 1` for the chosen size.
- **Placing** = one `db.batch` of `set cells/<n>.<k>` for the cells that change (at most 7).
- **Reading** = `useCollection('cells')`, filtered by the `<n>.` prefix. The phone that marks grid `n` done or away deletes the
  cells of grids ≤ `n − 1` in batches of 100, so the collection never holds more than about two grids.
- **Finishing.** The phone whose write completes the grid merges `{ doneAt, letters, owners }`. The other phone does the same
  only if it still sees a complete grid without `doneAt` after 3 seconds. Both would write the same letters.
- After `doneAt`, the screen renders from `letters` and `owners` and ignores `cells`.

### 5.5 What is hidden from whom

| Thing | Who can see it | How |
|-------|----------------|-----|
| Crisscross and swap drafts, including the answers dealt to me | only me | strict-private: the server never sends it to the partner |
| Answers and note inside a sent puzzle | casually sealed | sealed letters; the screen shows them only when finished |
| My letters, checks, time while solving | only me | strict-private run |
| Mini results before both are in | sealed | `useSealedRound` |
| Shared grid | both | — |

---

## 6. Content needed

Tone everywhere: warm, brief, dry. No exclamation storms, no baby talk, nothing that assumes who does what in a couple, no
drinking, exes, bodies or money jokes in the supplied content. All content original.

### 6.1 Idea prompts for crisscross pairs: 60 (10 each in 6 groups)

`{ id, group, text }`, text up to 60 characters. Groups: Food, Places, Us two, Small disasters, House rules, Right now.

1. Food: "The one thing I'm not allowed to cook again"
2. Food: "What you always steal off my plate"
3. Places: "Where we got properly lost"
4. Places: "The best bench we know"
5. Us two: "What I'd call our boat"
6. Us two: "The song that belongs to that one trip"
7. Small disasters: "It leaked. We don't discuss it."
8. House rules: "Never, ever put this in the dishwasher"
9. House rules: "Who decides the film, and why it's wrong"
10. Right now: "What I'm looking at as I write this"

### 6.2 Example pairs (rotating placeholders and How to play): 20

`{ clue, answer }`, shown greyed in empty rows. Clues must work for any couple as an example of the *kind* of thing.

| Clue | Answer |
|------|--------|
| What you called the tent at 3 am | THE LAUNDRY |
| Our third choice of pizza. Always our third choice | HAWAII |
| It is not a weed, apparently | CLOVER |
| You said "five minutes" | IKEBANA |
| The otter would never | CARDIO |
| Your one true enemy | ALARM |
| We were NOT lost, we were here | THE CAR PARK |

(Answers obey the 3 to 11 letter rule: THE LAUNDRY has 10 letters, THE CAR PARK 10.)

### 6.3 Rotating lines (`copy.ts`)

| Key | Count | Examples |
|-----|-------|----------|
| `solvedMail` | 12 | "Every current met in the middle." · "Robin wrote it, you read their mind." |
| `solvedFit` | 10 | "All in. Not a word left on the sand." · "It only looks obvious now." |
| `letGo` | 6 | "Some things only Sam knows. Now you do too." · "The tide filled in the rest." |
| `noFit` | 6 | "{WORD} won't catch on to anything." · "{WORD} keeps drifting off." |
| `sent` | 8 | "Off it goes, folded into a boat." · "Robin's shore by the next wave." |
| `lobbySub` | 10 | "Five answers only you two would get." · "The clues are the best bit." |
| `swapCompare` | 10 | "Ten words nobody asked for, explained beautifully." |
| `emptyStates` | 6 | "Nothing written yet. The first one's always about food." |

A line is picked with `rng(hashSeed(key, thingId))`, so it never changes on re-render.

### 6.4 The grid pack: 250 grids

Written by `scripts/build-pack.mjs`, then read by a person. Review rules: nothing grim or bodily; nothing a clue writer
would groan at (MOA, OVA, SOT and NTH are in the word lists and make poor swap words; put such words in
`scripts/avoid.txt`, expected 80 to 150 entries, and re-run); at most two 3-letter words per grid that you would not say aloud
in a week; no two grids of the same use sharing more than 4 words. Verified examples (every word is on the kit's lists):

| Rows | Template | Words across | Words down |
|------|----------|--------------|------------|
| `rip## / oral# / wiser / #stay / ##ape` | 5A | rip oral wiser stay ape | row iris pasta leap rye |
| `##bus / #lane / visit / emit# / ten##` | 5B | bus lane visit emit ten | basin unit set lime vet |
| `#ram# / camel / apple / pilot / #den#` | 5C | ram camel apple pilot den | rapid ample melon cap let |

With any one of its words moored, each of the first three has exactly one arrangement; with none, exactly two.
These three are also the fixtures (11.3).

### 6.5 Mechanical clue examples (from the third grid above)

| Entry | Kind | Shown | Why |
|-------|------|-------|-----|
| CAMEL | tangle | LEMCA | no other everyday word has these letters |
| PILOT | tangle | TOLIP | same |
| RAPID | tangle | DRIPA | same |
| MELON | vowels | MLN (5) | not a tangle: LEMON has the same letters |
| AMPLE | vowels | MPL (5) | not a tangle: MAPLE |
| APPLE | vowels | PPL (5) | |
| RAM | vowels | RM (3) | 3-letter words are never tangled |
| DEN | ends | D _ N (3) | |
| CAP | ends | C _ P (3) | |
| LET | ends | L _ T (3) | |

### 6.6 How to play, 4 steps

"Tap a pebble to start. Tap it again to turn the corner." · "Next takes you to the next clue." · "Checks are free. They leave a
small mark, that's all." · "The clues come from the two of you. Be kind. Or don't."

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

### 7.1 Rewards and stats

Events only, never amounts: `wordMoment(M, …)`. Caps are the platform's. Nothing costs Shells; hints reduce nothing. Call it
from the handler that ends the thing; the kit's ledger stops repeats on the same device.

| Event | Who reports | Call |
|-------|-------------|------|
| Made-for-you puzzle finished | recipient | `{ type: 'finished', ref: 'mail.' + id, mode: 'solo', outcome: solved ? 'win' : 'miss' }` |
| Swap: both halves finished | the phone that sets the second `done` field (and either, on seeing both) | `{ type: 'together', ref: 'swap.' + n, reason: 'clue-swap' }` |
| Solo fill-in finished | me | `{ type: 'finished', ref: 'solo.' + runRef, mode: 'solo', outcome: 'win' }` |
| Shared grid done, both have letters in `owners` | each phone when it first sees `doneAt` | `{ type: 'finished', ref: 'fit.' + n, mode: 'coop', outcome: 'clear' }` (the kit adds the together reward) |
| Shared grid done by one person alone | only that person | `{ type: 'finished', ref: 'fit.' + n, mode: 'solo', outcome: 'win' }` |
| Mini revealed | each phone once, at the reveal | `{ type: 'finished', ref: 'q.' + n, mode: 'versus', outcome }`: win, loss, draw; `clear` for "Both across"; `miss` for both when nobody solved |
| Mini revealed, not a draw | either phone | `{ type: 'together', ref: 'q.' + n, reason: 'mini' }` (a draw already includes it) |
| Practice mini | me | `{ type: 'finished', ref: 'practice.' + k, mode: 'solo', outcome: solved ? 'win' : 'miss' }` |

Grids put away pay nothing. Writing pays nothing by itself: the reward for writing is the reply.

### 7.2 Notifications

| Trigger | To | Fields | Cleared |
|---------|----|--------|---------|
| Crisscross or swap grid sent | recipient | the kit's `notify` override: "{me} laid you a crisscross" / "{me} clued a grid for you", body = title or "{n} clues, no clock", link `/mail/<id>`, key `M:mail:<id>` | kit |
| Shared grid started | partner | `kind: 'turn'`, "{me} started a grid for two", link `/fit/<n>`, key `M:fit:<n>` | when they open it, or it ends |
| Swap dealt | partner | `kind: 'turn'`, "{me} dealt a clue swap", body "Ten words each. Explain yourself.", link `/swap/<n>`, key `M:swap:<n>:<recipientId>` | when they send or open it |
| Hint tossed | recipient | kit: "{me} tossed you a letter" / "a second clue", link `/mail/<id>` | kit |
| Asked for a letter | author | `kind: 'nudge'`, "{me} could use a letter", link `/mail/<id>`, key `M:ask:<id>` | when a hint is tossed |
| Reply sent | author | `kind: 'gift'`, "{me} wrote back about your crisscross", link `/mail/<id>`, key `M:reply:<id>` | on opening |
| Mini reveal ready | first finisher | kit, link `/quick/<n>` | kit |
| Give a nudge (swap) | partner | `kind: 'nudge'`, "{me} is ready when you are", link `/swap/<n>`, key `M:nudge:swap.<n>:<recipientId>` | on opening |

`notify.clear(key)` clears that key in both inboxes, so a key either partner may send ends with the recipient's id.

Never sent: "Robin solved it", "Robin gave up", progress, checks, times, reminders, anything on a timer.

### 7.3 Activity-feed moments

`{ type: 'milestone', key, feedText, link }`, each once. The kit caps `feedText` at 90 characters: build it with
`fitText(prefix, title, 90)`, which shortens the title with an ellipsis.

| Key | When | `feedText` |
|-----|------|-----------|
| `mail:<id>` | a crisscross is solved | "solved the crisscross {author} laid out: {title}" (without the colon part if untitled) |
| `swap:<n>` | both halves finished | "swapped ten clues each and lived to tell it" |
| `written:<k>` | the two of you have written k ∈ {5, 10, 25, 50, 100} puzzles (sent mail that was opened) | "have written {k} crosswords for each other" |
| `bay:<k>` | k ∈ {5, 15, 30} shared Bay grids finished together | "have filled {k} whole bays together" |

Never in the feed: solo grids, wins, giving up, the text of any clue or note.

### 7.4 Stats

Through `wordMoment`: plays, wins, head-to-head for minis. Derived on the fly and shown in the lobby or `/sent`: puzzles written
by each, solved, starred clues, shared grids finished. No streaks, no averages, no "fastest" boards.

---

## 8. Juice and delight

All through `@/core/fx` and `wordFx`; every animation has a reduced-motion form (section 9).

- **The knot.** In the crisscross preview, words slide in from the side they run from and settle with a small overshoot (240 ms each,
  60 ms apart); at each crossing a ring ripples and `sfx.play('place')` sounds one step higher per crossing. **Shake it up**
  lifts all pebbles, drops them in the new layout, `sfx.play('splash')`.
- **Finishing an entry** (all its cells filled, nothing about correctness): a wave of 30 ms per cell along it, `haptics.tap()`.
- **The cascade** in Fit the Words: when placing one word completes others, those chips tick themselves off one after
  another, 120 ms apart, with rising `match` sounds, and the otter says "The tide brought that one in." This is the best moment
  of a Cove grid; do not batch it into a single update.
- **Solved:** the cursor vanishes, the currents run: a light band travels each across entry, then each down entry (900 ms in
  all), pebbles bob, `sfx.play('win')`, then `celebrate('shells')`; `celebrate('hearts')` for a crisscross from the partner.
  Then the note unfolds on its own after 600 ms.
- **Sending:** the grid folds into a paper boat and slides off to the right (700 ms), `whoosh`, then "Robin's shore by the next
  wave."
- **Unfolding** a received puzzle plays the boat backwards.
- **Shared grid live:** a word from the partner drops in with their initial flashing on the first cell and a soft `tick`. If both
  place a word within 2 seconds of each other, both phones show "At the same time. Of course."
- **Finished shared grid:** letters flash in the two owners' tints, first one partner's, then the other's, then all together.
- **Tossed letter:** arcs in from the top, lands with a splash ring, moored.
- **Let it go** is gentle: letters rise like bubbles, no fail sound.
- **Otter:** a small `OtterAvatar` sits by the clue bar on made-for-you puzzles wearing the author's look. It looks up at the
  grid when a letter is typed and covers its eyes when you press Check.
- **Starred clue:** a small sea-glass star; the starred list is the sentimental payoff, so give it real typography.

---

## 9. Accessibility and settings

- Each cell is a real button: "Row 3, column 2, 4 across letter 2 of 5, empty" (or the letter; plus "moored", "checked, not right",
  "from Sam"). Water cells are `aria-hidden`. The grid has `role="grid"` with roving tabindex.
- Moving to an entry announces its clue in an `aria-live="polite"` region; solving announces "Solved".
- Owners are colour, initial and solid or dashed outline (`useOwnerStyle`). Struck, moored and let-go letters each have a shape
  sign. No information is carried by colour alone.
- Everything is taps; there is no drag, no long-press-only action (long-press backspace duplicates "Clear word" in the
  overflow menu), and no pinch-zoom.
- Cells on an 11-wide grid at 360 px are 30 px, under the usual 44 px target: `‹` `›`, the All clues sheet and arrow keys reach
  every entry without tapping cells; a tap within 6 px of a pebble in the water still selects the nearest one.
- Text at 200%: the clue bar grows to three lines and the grid area scrolls; the word list wraps; nothing is cut off.
- `useReducedMotion()`: no slides, bobbing, boat or bands; states fade in 150 ms; the cascade ticks chips off without movement.
- No clock except on minis, off per mini or by default with calm mode; the clock never flashes or changes colour.
- Both themes through semantic tokens. Contrast of letters on pebbles at least 4.5 : 1 in every state, including tinted.
- Settings as in 3.9: keyboard layout, calm mode, clock on minis, skip filled cells. Sound, haptics and motion follow
  `@/core/prefs`. Per-member switches use `useMySetting(M + '.<name>', …)`.

---

## 10. Acceptance checklist

Core:

1. **Lobby:** a fresh Raft shows only built modes, no empty "Waiting for you"; unpaired, solo Fit the Words and the draft
   work and two-player actions show `PartnerGate`.
2. **Writing:** five valid pairs enable Send; the helper shows "BURNTRICE · 9 letters (5, 4)" for "Burnt rice"; a 2-letter
   answer, a 12-letter answer and a repeat each show their own message; a clue containing its answer warns but sends.
3. **Layout:** the preview updates while typing; the same words and shake count always give the same grid; Shake it up
   gives another; JAZZ, FJORD, GYM, MUG, LYNX cannot be sent and says why; leaving one word out asks first and names it.
4. **Draft:** closing the app mid-way and reopening restores every field; the partner's phone never receives the draft
   document (checked in the e2e through `db.list` on phone B).
5. **Two-phone Crisscross:** A sends; B is notified, unfolds and solves it by typing; B's grid locks as solved without a submit
   button, the note opens at once **with A's phone offline**; B stars a clue and replies; A gets exactly one notice, for the
   reply; the feed has one entry.
6. **No spoilers:** the mail document read as JSON contains no answer and no note in plain text; before B finishes, A's
   screen shows only "Robin has it. No peeking."
7. **Board:** tap selects, second tap turns; typing skips filled and moored cells and rolls to the next unfinished entry;
   Backspace, long-press, Next, arrows, Space and Tab behave as in 3.2; reloading restores letters, marks and moorings.
8. **Checks:** right letters moor, wrong ones are struck until changed, the badge counts presses, rewards do not change.
9. **Hints:** A tosses a letter; B opens it and it lands moored; a fourth hint is refused; "Ask Sam" works at most twice, not
   twice in an hour, and is cleared when a hint arrives.
10. **Let it go** fills the rest in a different style, opens the note, sends no notice, and counts as a miss.
11. **Fit solo:** a word placed tap-word-tap-slot and tap-slot-tap-word; a clash is refused with the cell shown; completing
    a crossing word ticks it off by itself; Tow one in and Check the currents work and leave badges; finishing pays once; all
    of it with the network off.
12. **Two-phone Fit:** A starts a Cove grid; B gets one notice and opens it; A and B place words in turn and see each other's
    letters tinted and initialled within 2 seconds; B goes offline, places a word, returns, and both phones agree; the grid
    completes on both, both contributed, the co-op reward is requested once per phone and the together reward once in all.
13. **Race repair:** two conflicting offline words leave one slot adrift on both phones; Clear the drift fixes it on both.
14. **Limits and dead ends:** a fourth unfinished crisscross cannot be sent but the draft survives; every waiting view offers at least
    one thing to do now.
15. **Pack test** passes: 250 grids with unique ids and word sets, all words allowed, no entry under 3 letters, every fill-in
    has exactly one arrangement with its anchor.
16. **Fit on screen:** an 11 × 11 grid, clue bar and keyboard are all visible at 360 × 740 without scrolling, no
    horizontal scroll at 360 px, in both themes, and with text at 200% nothing is lost.
17. `node scripts/check.mjs word-cross-currents` is clean and `node scripts/play.mjs word-cross-currents` passes items 5 and
    12 with screenshots looked at.

Second wave (each only if that part is built):

18. **Two-phone Clue Swap:** both are dealt different grids; neither phone receives the other's draft; "BASIN is hiding in its own
    clue" blocks sending; two blanks become bookend clues and a third blocks; B can solve A's grid before writing; when both
    are finished both see the comparison and the together reward is requested once.
19. **Two-phone Quick Mini:** both get the same grid and the same clues; nothing is visible before Start; the first finisher
    sees the sealed waiting view, never the other's time; the reveal agrees on both phones for a win, a draw within 10 s, and no
    clock; a legal alternative filling is accepted; the sixth mini ahead is a practice one.

---

## 11. Build notes

**Size:** L. Core about 2,000 lines of source plus 450 of tests and e2e; second wave about 750 more. The pack is data.

### 11.1 Suggested files (`src/features/word-cross-currents/`)

| File | Lines | Contents | Tier |
|------|-------|----------|------|
| `feature.ts` | 25 | `defineFeature({ id: 'word-cross-currents', title: 'Cross Currents', tagline: 'Little crosswords, clued by the two of you', icon: '🧩', shelf: 'word', models: ['async-turns', 'shared-state', 'coop'], minutes: [2, 12], soloPlay: 'full', offlineSolo: true, needsPartner: false, keywords: ['crossword', 'crisscross', 'clue', 'fill in', 'mini', 'words'], load, widget })` | core |
| `config.ts` | 40 | 4.1 | core |
| `model.ts` | 170 | types of section 5, `deriveEntries`, `kOfCell`, `flip`, `parsePub`, `memberLetter`, `cleanAnswer`, `clueLeaks`, `fitText` | core |
| `layout.ts` | 150 | 4.5; **no imports except types**, randomness passed in as `() => number` | core |
| `board.ts` | 190 | reducer for cursor, typing, checks, moorings, hints; `isRight`, `isSolved` | core |
| `fit.ts` | 180 | `fitView`, `canPlace`, `place`, `lift`, `solveFit`, `ownersOf` | core |
| `pack.ts` + `data/pack.ts` | 60 + data | `gridAt`, payload builders; the pack is imported dynamically | core |
| `store.ts` | 260 | hooks: `useCrossDraft`, `useRun`, `useMailbox`, `useSoloFit`, `useSharedFit`, `useStateDoc`, `useReply` | core |
| `copy.ts` | 160 | section 6 | core |
| `App.tsx`, `Lobby.tsx`, `Widget.tsx` | 50 + 170 + 50 | 3.1, 3.10 | core |
| `CrossCell.tsx`, `Board.tsx`, `ClueBar.tsx` | 90 + 170 + 90 | 3.2; presentational, no storage | core |
| `Make.tsx` | 230 | 3.3 | core |
| `Mail.tsx`, `Sent.tsx` | 230 + 80 | 3.4, 3.8 | core |
| `Fit.tsx` | 260 | 3.5; one screen, two data sources | core |
| `Sheets.tsx`, `styles.css` | 110 + 90 | 3.9, section 8 | core |
| `swap.ts`, `Swap.tsx` | 50 + 230 | 4.8, 3.6 | wave 2 |
| `mech.ts`, `quick.ts`, `Quick.tsx` | 90 + 70 + 240 | 4.9, 3.7 | wave 2 |
| `scripts/build-pack.mjs`, `scripts/lib/fill.mjs`, `scripts/avoid.txt` | 140 + 130 | 4.6; plain `node`, never imported by the app | core |
| `*.test.ts`, `e2e.play.mjs`, `README.md` | 380 + 110 | 11.2; what is built, deviations, the later list | core |

**Build order:** `model` and `board` with tests → `layout` → Make, Mail and the board on screen (a crisscross can be sent and solved: the
module is already worth having) → pack script and review → Fit solo → Fit together → polish → Clue Swap → Quick Minis.

**The pack script and TypeScript.** The Node on this machine runs `.ts` files directly when they contain only erasable types, so
`build-pack.mjs` can `import { layOut } from '../layout.ts'` as long as `layout.ts` has no value imports (checked with a small
trial). Read the word lists from `src/kits/word-kit/data/*.txt` (`common-4.txt` … `common-7.txt`, `familiar.txt`,
`deny.txt`; `common` and `familiar` do not overlap). Tests import `scripts/lib/fill.mjs` with a `.d.mts` beside it.

### 11.2 Pure-logic units that need tests

- `deriveEntries`: numbering of the 4.5 example and the three grids of 6.4; canonical order; every template has 10 or 12 entries of
  3 or more letters and 180° symmetry; `flip` twice is the identity.
- `cleanAnswer`: every example of 4.2, combining marks, apostrophes, hyphens, digits only, emoji only, 11 and 12 letters.
- `clueLeaks`: equal word, plural, "-ing", hidden across a space ("cab as in" hides BASIN), 4-letter answer inside another word (allowed).
- `layOut` over 200 seeded sets: no run that is not one of the words, no clash, connected, within 11 × 11, `placed` + `left`
  = input, same seed gives the same result, JAZZ set places fewer than 4.
- `board` reducer: each typing and backspace rule of 4.4, moored cells, checks, applying a hint to an empty, right and wrong cell,
  solved only when full and right, let go.
- `fitView`: placed by crossing, adrift, duplicate word, held letters on place and lift, overwriting unheld letters, complete;
  `ownersOf` keeps the first owner; `solveFit` finds 1 arrangement with the anchor and 2 without for the fixtures.
- Payload size: worst-case crisscross under 8,000 bytes; worst-case Bay payload under 16,000; no answer or note in
  `JSON.stringify(pub)`.
- Pack hygiene: item 15 of section 10, plus deny and avoid lists, plus no shared word sets after flipping.
- Wave 2: `dealFor` never gives both partners the same grid for `n` = 0…95 and `r` = 0…3, and does not repeat within 24 swaps; clue kinds only
  where allowed (LEMON/MELON is never a tangle); alternative fillings accepted; `quickOutcome` every row, symmetric, at 10,000 ms
  and 10,001 ms.

### 11.3 Fixtures for the two-phone run

In `import.meta.env.DEV` only, `?fix=1` on any route makes builders use fixed content: Cove = `rip/oral/wiser/stay/ape` with WISER
moored; swap `a` = `bus/lane/visit/emit/ten`, swap `b` = `rip/oral/…`; mini = `ram/camel/apple/pilot/den` with the clues of 6.5.
For the crisscross the script types PANCAKES, SOCKS, BISCUIT, LISBON, UMBRELLA, KARAOKE and NAPPING and reads the resulting
grid from the preview's `data-word` attributes, so it does not depend on one exact layout. The flag must be dead code in
production builds.

### 11.4 Assumptions, and what to do if one is wrong

| Assumption | If it does not hold |
|------------|---------------------|
| `usePuzzleMail.send` works without `secret` and `finish` then sends no notice | Checked: holds |
| `sealPhrase` takes a plain run of up to 121 letters, and `positionsIn` indexes into `shape` (all `_`, so index = open cell) | Seal per row and offset the indexes |
| `usePuzzle` keeps the first stored payload when two phones race | Already needed by every sibling; file a request in `docs/requests/` |
| `useHintGifts` allows 5 per sender; this module shows 3 | UI limit only |
| `usePresence().at` holds the full route including the sub-path | Match on the feature prefix and show "Robin is around" instead |
| `db.batch` of plain sets is accepted offline | Write the cells one by one in reading order; the rules tolerate partial words |
| `wordMoment` pays `together` once across both phones for one `ref` | Checked: holds |
| `RoundTimer` counts down only (checked) | The mini shows elapsed time with a small local component fed by `now()` |

### 11.5 Risks

| Risk | Mitigation |
|------|------------|
| Writing on a phone feels like form-filling | Two pairs already show a knot; ideas sheet; drafts never lost; 5 is the minimum, not the target |
| 30 px cells on 11-wide grids | Layout scoring prefers compact squares; entry-level navigation; nearest-pebble taps |
| Dull or odd pack words | Avoid list plus a human read; only 250 grids, about an hour of review |
| Cove grids too quick | Bay is one tap away; the length claims in 4.7 are a guess until played |
| Casual sealing can be opened by a determined partner with developer tools | Accepted by the overview; the person who would do that gets to explain it at breakfast |
| The module is large | Tiers above; core alone is complete and coherent |

### 11.6 v1 versus later

**v1 core:** solving board, Crisscross with note, reply and hints, Fit the Words solo and together, pack, lobby, widget.
**v1 second wave:** Clue Swap, Quick Minis.
**Later:** live cursors on the shared grid; solving a partner-free crisscross together; 7×7 minis; a hand-written clue bank (overview
backlog); endless Bay grids laid out on the phone; a photo behind the solved grid; printing a crisscross as a card; seasonal
idea prompts; a yearly "best clues" page for Recap.

## 12. Changes after the first draft

- 7.2: the swap and nudge keys end with the recipient's id, so one partner's clear cannot remove the other's notice.
- 5.2: `{ private: true }` on every write to `drafts` and `runs`; cancel pending saves before a delete.
