# Squid Ink (`word-squid-ink`)

Feature · size L · priority 2 · depends on `word-kit`, `word-puzzle-kit`, `word-play-kit`, `word-duo-kit`
Route `/f/word-squid-ink` · shelf `word` · two-player model C, "made for you"

`docs/BRIEF.md` and `docs/PLATFORM.md` are binding, then `docs/specs/word/_overview.md`. Kit signatures quoted here
come from the kit specs; all four kits are built and were checked; if an `index.ts` differs later, the kit wins.
"Robin" and "Sam" are placeholder names: Robin writes, Sam solves.

Words used below:

| Term | Meaning |
|---|---|
| note | a message one partner writes for the other, sent as puzzle mail |
| seal | the puzzle over the note: **Tideline** (guess letters) or **Cipher** (swap letters) |
| line | a bundled sentence for solo play |
| mark | one step of the tide in Tideline; seven marks and the tide wins |
| developed | solved |
| shelf | every finished note, both directions |

---

## 1. Summary and fantasy

You write your partner a sentence. A squid gets to it first. What arrives on their phone is either a row of blanks
with the tide coming in, or a tidy paragraph of nonsense, and they work your words out letter by letter until the
ink clears and it turns out you were talking about the biscuits.

A plain message is read in a second. A sealed one is read for five minutes, which is the whole trick: "you were
right about the shelf" lands differently when somebody has had to earn it one vowel at a time.

**First thirty seconds.** Sam opens the note. A bottle of ink tips, the blanks spread across the paper in the
exact shape of a sentence, and a sandcastle with a small flag stands at the waterline. Sam taps E. Four letters
bloom through the paper at once. Sam taps K, the tide climbs a mark, and a squid looks pleased with itself. Sam
already wants to know what the third word is.

**After a month.** The content is each other, so it does not run out. The shelf has become a drawer of small
sentences with dates on them. Robin has learned that short notes are the cruel ones. There is a running swap
rivalry, and 150 solo lines for evenings when nobody has written anything.

Not a gallows, not a race against a countdown, not a chore. A note waits for ever and never says so.

---

## 2. Modes and two-player model

| Mode | Players | How it runs |
|---|---|---|
| **A note** (main) | one writes, one solves, asynchronously | `usePuzzleMail`; no expiry |
| **A swap** | both write, both solve, then compare | two ordinary notes sharing a `swap.id` |
| **Solo lines** | one | bundled content, either seal, fully offline |

There is no realtime mode, no channel and no presence. All changes arrive through document sync, about a second
apart when both phones are online.

### 2.1 A note, phone by phone

| Moment | Robin (writer) | Sam (solver) |
|---|---|---|
| Robin is writing | the paper, autosaving to a private draft | nothing at all |
| Robin sends | squid inks the paper; the note appears under **On its way** | inbox item "Something inky washed up"; the note sits on top of **For you** |
| Sam has not opened it | "Waiting on the sand." **Take it back** is available. No read receipts beyond this | "A note from Robin", title and hint line if given |
| Sam opens it | "Sam is on it." plus a rough fill level: *just started*, *about half showing*, *nearly there* | the puzzle |
| Sam is stuck | **Gift a letter** (Robin's screen lists the letters still hidden) | a clam on the paper: "A letter from Robin" |
| Sam solves it | inbox item from the kit; Robin sees marks or time, and Sam's paw print | the note develops, in full, at once |
| The tide wins, or Sam lets a cipher go | the row reads "The tide has it"; **Let them read it** | "Ask Robin to read it to you", plus one button that asks |
| Robin lets Sam read it | done | the text appears on the shelf |

**Reveal never waits for the writer when the note is solved.** Sam's phone can rebuild the text itself (4.2, 4.4).
The writer's phone is needed only when the note was *not* solved, and there that is the point: the fallback is
two people talking. This is the one reveal in the feature that waits on the other phone, accepted explicitly as
overview 3.4 requires.

The fill level is deliberately vague. Robin never sees which letters Sam tried, when, or how long a pause lasted,
until the note is finished, and then only totals.

### 2.2 A swap, phone by phone

1. Robin writes a note and switches on **Make it a swap**. It is sent like any other note.
2. Sam's note carries one extra line: "Robin would like one back, whenever you fancy." Button **Write one back**.
   Sam may solve first, write first, or ignore it. Solving is never blocked by writing, or the reverse.
3. Sam's reply uses the same seal (the picker is fixed, with "Swaps use the same seal").
4. When one of the two notes is finished and the other is not, the finisher sees "Your half is done. The numbers
   stay folded until both notes are." The partner's numbers are not shown to someone who is still solving.
5. When both are finished, both phones show the swap card (3.7): the two notes, the two results, a verdict.

A swap nobody answers is simply a note. There is no "pending swap" count anywhere.

### 2.3 When the partner is away or a phone is offline

| Situation | What works |
|---|---|
| Partner away | write any number of notes (kit limit: 20 unfinished per writer), solve what is here, all solo lines, browse the shelf |
| Sam offline with a synced note | solving works fully. Tries, the finish, and opening an already synced gift are plain writes that sync later |
| Robin offline | writing and sending work; the note leaves when the phone reconnects ("Leaves when you're back online") |
| Offline and need the server | **Take it back** and **Let them read it** are disabled with "Needs a connection" |
| Sam solves on two devices | tries merge by letter (section 5), so both devices converge on the same board |

Waiting state (nothing in the inbox): the lobby offers the kit's three actions: a solo line, the next pending word
item if there is one, and today's Tide Table; plus "Write one". Features are looked up in the registry and hidden
if absent.

### 2.4 Not paired yet

Solo lines work completely. Writing works and is saved as a draft; the send button is replaced by `PartnerGate`'s
invite with "Your note is safe here until they arrive."

---

## 3. Screens and flows

`App.tsx` routes on `useNav().match`. Every screen is restorable from its URL.

| Path | Screen |
|---|---|
| `/` | Lobby |
| `/write` | Write a note |
| `/write/back/:mailId` | Write the second half of a swap |
| `/note/:mailId` | One note. Solver: puzzle, or result. Writer: progress, gifts, or result |
| `/shelf` | Shelf |
| `/swap/:swapId` | Swap card |
| `/solo` | Solo line picker |
| `/solo/:seal/:lineId` | A solo line (`seal` is `tide` or `cipher`) |
| `/note`, `/swap`, `/solo/tide`, `/solo/cipher`, `/write/back`, anything else | `go(…, { replace: true })` to `/`, `/`, `/solo`, `/solo`, `/write`, `/` (the cold-start back button lands on these parents) |

### 3.1 Lobby (`/`)

Purpose: get to the newest note in one tap, or start writing in one tap.

Top to bottom:

1. `Screen` title "Squid Ink"; actions: How to (`?`), Settings (gear).
2. **For you**: unfinished notes addressed to me, newest first, as large paper cards: title or "A note from
   Robin", hint line, seal chip ("Tideline" / "Cipher"), length ("41 letters"), and state: "Unopened", "Half
   showing", "A letter is waiting" (unopened gift). Tap → `/note/:id`.
3. Primary `Button` **Write a note** (always visible without scrolling at 360 × 640; if the list is long it sits
   in a sticky footer).
4. **On its way**: my unfinished sent notes, compact `ListRow`s, at most 3 then "Show all". Rows whose note the
   tide won and that Sam has asked about sort first: "Sam would like you to read this one."
5. Two tiles: **Shelf** ("{n} notes developed") and **Solo lines** ("{n} of {total} done").
6. `VouchInbox` from `word-play-kit` when it has something (domain rule).

States. *Empty inbox*: small squid illustration, "No ink in the water.", and the three waiting actions of 2.3.
*Loading*: two card skeletons. *Error*: the platform error state with Retry; Solo lines stays usable.

### 3.2 Write a note (`/write`, `/write/back/:mailId`)

One scrolling page, no wizard.

1. **Paper**: `TextArea`, autofocus, placeholder rotating from 6.3. Counter "41 letters". Counts letters a–z after
   folding, not characters.
2. **Seal**: `SegmentedControl` Tideline / Cipher, with one line under it:
   - Tideline: "They guess letters while the tide comes in."
   - Cipher: "Every letter is swapped for another. They work out which."
   A seal that cannot carry the text is disabled with its reason (4.1). Until the writer touches the control, it
   follows the length: up to 60 letters Tideline, more than 60 Cipher. After a touch it stays put; if the text
   then outgrows it, an inline message offers the other seal instead of switching silently.
3. **How it will look**: live preview, updated 250 ms after typing stops. Tideline: the blanks, with starting
   letters filled in. Cipher: a sample encipherment (the real key is made on send).
4. **How hard**: forecast chip and sentence (4.6). Below it a stepper **Letters to start with**, 0–3 for Tideline,
   gate minimum to minimum + 2 for Cipher.
5. **Extras**, collapsed: **Title** (≤ 40, "Shown before they solve it"), **Hint line** (≤ 60, "Something like: a
   thing we did last summer"), and the switch **Make it a swap** (hidden on the reply screen).
6. Footer button **Ink it and send**. `sending` state for at most the length of the ink animation; success goes to
   `/note/:id` with `replace`, toast "Off it goes."

Notices under the paper when they apply: digits or emoji present → "Numbers and emoji stay visible." Accents
present → "Accents come back when it's solved." Letters from other scripts present → "Letters outside a–z stay
visible."

Drafts autosave 800 ms after the last change and on `visibilitychange`; reopening restores text, seal, extras.
**Clear** in the overflow menu asks once. Leaving never prompts.

Errors: `DuoError('limit')` → "Twenty notes are still in the water. Let Sam catch up." Anything else → "That didn't
send. It's saved here, try again." The draft is deleted only after `send` resolves; cancel the
pending autosave first and write nothing after the delete, or the sent text comes back as a draft.

Reply screen: seal fixed, header "One back for Robin", its own draft. If `:mailId` is missing, is not addressed to
me, or has no swap, replace with `/write`. If I have already replied, replace with that note.

### 3.3 Solving Tideline (`/note/:mailId`, `/solo/tide/:lineId`)

Portrait, no page scroll; only the paper scrolls if it must.

1. Header: title; overflow menu: Help, How to, **Let it go** (4.5).
2. **Beach** (96 px): sandcastle with flag, seven tide marks up the side as numbered notches, water at the
   current mark, and text "Tide 3 of 7". The number is always written out.
3. **Paper**: `InkNote` (3.8). Hidden letters are blanks; punctuation, digits and emoji are printed.
4. **Hint line** if given; gift clam if a gift is unopened.
5. `LetterKeyboard`, bottom-pinned: `onKey` guesses; `disabledKeys` = every letter already tried or shown.
   `keyMarks`: found letters `anchored`, misses `gone` (`Mark` values from `word-kit`). Enter and backspace are
   given no-op handlers with `enterDisabled`.

A guess is one tap, no confirmation. Finding letters: they bloom left to right, 40 ms apart, total capped at
480 ms. A miss: the water rises one mark. Input stays live during animation.

### 3.4 Solving Cipher (`/note/:mailId`, `/solo/cipher/:lineId`)

1. Header as above, plus **Undo**.
2. **Paper**: `InkNote` in cipher layout, two rows per cell: guess above, cipher letter below in smaller type.
   Tapping any cell selects that cipher letter everywhere; all its instances get an outline. The paper scrolls;
   the selected cell is kept in view.
3. **Letter strip**: a horizontally scrolling row of 44 × 52 px buttons, one per cipher letter used, sorted by
   count descending then a–z. Each shows the letter, a bar and its count ("Q 9"), and the guess if there is one.
   This is both the frequency bar and the full-size tap target for selecting.
4. **Word ideas** button (enabled when the selection was made in a word of 3–8 letters without an apostrophe; 4.4).
5. `LetterKeyboard`: a key assigns that plain letter to the selected cipher letter. Backspace clears it. Enter is
   labelled "Next" and selects the next cipher letter without a guess. `dimmed` = plain letters in use (still
   pressable).

First load selects the first unsolved cipher letter in reading order. After an assignment the selection moves to
the next unsolved one in reading order, wrapping; if none is left it stays.

Locked letters (starters, gifts, otter help) show a small ink dot. Pressing a key on one says "That one's
settled." and changes nothing.

Conflicts (one plain letter on two cipher letters) are allowed while thinking. Both sets of cells get a dashed
outline and a line reads "E is standing in for two letters."

When every blank is filled, there are no conflicts and it is still wrong: "Every blank is full, but it isn't
reading yet." once per distinct full board.

### 3.5 The end of a note

**Solved** (solver): the ink clears (section 8), then:

- the note in full, in reading type, selectable;
- "Developed with the tide at 3 of 7" or "Developed in 6 min"; an otter badge with "with a little help" when any
  gift, otter letter or word idea was used;
- **Leave a paw print**: five emoji and an optional line (≤ 80). Editable for as long as the note exists. Sends no
  notification; the writer sees it on the note;
- buttons **Write one back**, **Keep it** (4.9), **Post the title** (only if there is a title; 7.3); reward chips;
- in a swap, the folded or unfolded comparison.

**The tide won / let go** (solver): the otter wades in and rescues the flag. "The tide had this one. The words are
fine, they're with Robin." Primary button **Ask Robin to read it to you** (7.2). Secondary: **Write one back**,
**A solo line**. The blanks as far as they got stay visible. No answer text, no replay.

**Writer's view of a finished note**: the text, the result, the paw print, **Keep it**, **Post the title**. If the
tide won: "Read it to them out loud, or let them read it here." and **Let them read it** → `revealSecret(id)`;
afterwards "Sam can read it now."

### 3.6 Writer's view of an unfinished note (`/note/:mailId`)

- The plain text (from `secretOf`), letters already showing on Sam's side in full ink, hidden ones faded with a
  dotted underline. Before Sam opens it, everything is shown normally.
- State line: "Waiting on the sand." / "Sam is on it. About half showing."
- **Gift a letter** (once opened): chips of letters still hidden, each with its count ("E × 7"), 44 px. Tap a
  letter → sheet with an optional line (≤ 80) → **Send E**. "{n} of 5 gifted."
- Overflow: **Take it back** while unopened. It asks "Take it back? They'll never know." then restores the text to
  the draft. If it was opened meanwhile: "Too late, they've opened it."

### 3.7 Shelf (`/shelf`) and swap card (`/swap/:swapId`)

**Shelf**: finished notes, newest first, `finishedAt` date headers by month. Filter chips: All, For me, From me.
Row: title or the first 40 characters of the text, writer's avatar, date, seal, result ("2 marks", "6 min", "The
tide has it"), paw print. Tap → `/note/:id`. Render 30 at a time on scroll. Empty: "Nothing developed yet. The
first note goes here." with **Write a note**.

First-40-characters titles are used only on the shelf and only when the viewer may read the text (they wrote it,
solved it, or it was opened to them); otherwise "A note from Robin".

**Swap card**: two papers side by side (stacked below 380 px or at large text), each with writer, text and the
solver's result, then the verdict (4.7) and **Another swap** (→ `/write` with the swap switch on). Until both are
finished it shows only what 2.2 allows. Unknown id → "This swap drifted off." with a link home.

### 3.8 `InkNote` (component used by both seals)

Props: `cells: InkCell[][]` (words), `layout: 'tide' | 'cipher'`, `selected?`, `onPick?(cipherLetter)`, `justFound?`.

- Cells are 22 × 34 px (tide) or 24 × 48 px (cipher) at default text size, sized in `rem`; words wrap whole, with a
  gap of 0.7 cell. Trailing punctuation belongs to its word and never wraps alone. A word longer than a row
  breaks at the row edge with a small tide-mark glyph (not a hyphen, which could be read as part of the note).
- In cipher layout a tap anywhere on the paper picks the nearest letter cell within 24 px. Cells are narrower than
  44 px, so the letter strip is the full-size equivalent; a mis-tap only changes the selection.
- Capitals: letters appear in their real case when known (4.2).

### 3.9 Solo lines (`/solo`)

Seal control at the top (remembered), then three packs as cards with progress, and **Next line** which opens the
first unsolved line of the chosen seal in my own shuffled order (4.8). Inside a pack, lines are listed by number,
never by text, until solved. When all are done: "You've read the whole beach. Lines you've solved can be played
again." and Next line returns the one solved longest ago.

Finish card: the line, the result, **Next line**, **Send this one to Robin** (copies the text into `/write` as a
draft; asks first if a draft with text exists).

### 3.10 Sheets, widget, today item

- **How to** (`HowToSheet`, first visit): Tideline in three steps, Cipher in four (6.4). Shown for the seal in view.
- **Settings** sheet: section 9.
- **Widget** (`Widget.tsx`), first match: unopened note ("A note from Robin, sealed in ink") · opened note ("Half
  showing") · one Sam asked about ("Sam would like you to read this one") · otherwise "Write them something" with
  the last developed date. Calls `sweepMail('word-squid-ink')` once on mount.
- **`todayItem`**: `{ id: 'note', label: 'A note from Robin', icon: '🦑', state: 'open', link, order: 40 }` when an
  unfinished note is addressed to me, else null. It imports only `useCollection`, `useMe`, `usePartner` and `link`.
- **Quick actions**: "Write a note" (`/write`), "Solo line" (`/solo`).

---

## 4. Rules and mechanics

### 4.1 Constants and what each seal accepts (`rules.ts`)

| Constant | Value |
|---|---|
| `TIDE_MARKS` | 7 |
| `TIDE_MIN_LETTERS` / `TIDE_MAX_LETTERS` | 8 / 80 |
| `CIPHER_MAX_LETTERS` | 280 (minimum comes from `cipherGate(text).sendable`: 12 letters, 6 distinct) |
| `TEXT_MAX_CHARS` | 400 after tidying (also `sealPhrase`'s limit) |
| `TITLE_MAX` / `HINT_MAX` / `PAW_MAX` | 40 / 60 / 80 |
| `HEAD_START_MAX` (Tideline) / `CIPHER_EXTRA_STARTERS` | 3 / 2 |
| `OTTER_LETTERS_NOTE` / `OTTER_LETTERS_SOLO` | 2 (Tideline only) / 3 |
| `KEEP_HIDDEN` | 3: no gift or otter letter when fewer than 3 distinct letters are hidden |
| `IDEAS_SHOWN` | 6 |
| `SWAP_TIE_MS` | 5,000 |
| `SAVE_TIME_EVERY_MS` | 15,000 |

`tidyText(raw)`: normalise line breaks to `\n`, replace `_` with `-`, collapse any run of whitespace (including
newlines) to one space, trim. Everything below uses the tidied text. `letterCount` = `normalizePhrase(text).letters.length`.

Refusal lines, in this order: no letters → "A note needs some letters." · over 400 characters → "That's a letter,
not a note. Trim it a little." · Tideline under 8 → "Too short for the tide. Eight letters or more." · Tideline
over 80 → "Too long for the tide. Try Cipher." · Cipher not sendable → "Too short to be a cipher. Tideline will
carry it." · Cipher over 280 → "Too long to be fun. Trim it a little." If neither seal fits (under 8 letters) the
send button is disabled and the Tideline line shows.

### 4.2 Building a Tideline note

1. `salt = newId()` (made before sending; the mail id does not exist yet).
2. `sealed = sealPhrase(text, salt)`.
3. `shown` = the `headStart` most frequent letters of the text, ties a–z, but never so many that fewer than
   `KEEP_HIDDEN` distinct letters stay hidden.
4. `caps` = ordinals (0-based, counting letters only) of letters that are capitals in the original. Compute from
   the text folded with NFD, combining marks removed: take its A–Z/a–z characters in order. If their count differs
   from `letters.length`, send `caps: []`.
5. Secret: `{ text }`.

The solver rebuilds the finished text with `unsealPhrase(sealed)` and `caps`. Only accents are missing; they appear
when the writer's phone reveals the secret. Until then no "waiting" line is shown unless `accents: true` was set by
the writer, in which case small print reads "The accents arrive when Robin's phone next surfaces." During play,
`unsealPhrase` is never called.

### 4.3 Playing Tideline

Pure function, the only source of truth for the board:

```ts
tideState({ sealed, shown, tries, gifts, otter }): {
  open: Set<string>;          // letters showing: shown ∪ gifts ∪ otter ∪ tries that occur
  misses: string[];           // tries that do not occur, in order tried
  marks: number;              // min(7, misses.length)
  hiddenLetters: number;      // distinct letters still hidden
  fill: number;               // letters showing / all letters, 0..1
  status: 'playing' | 'solved' | 'lost';   // solved is tested first
}
```

- A letter occurs when `positionsIn(sealed, letter).length > 0`.
- Guessing a letter already tried or showing is impossible from the keyboard and ignored in `guess()`.
- Gifts, otter letters and starting letters never raise the tide.
- `hiddenLetters` for the solver comes from probing a–z against `positionsIn`. This is a fine thing for code to
  know and a bad thing to display: never show the distinct count to the solver.
- `solved` → `finish(id, 'solved', result)`. `lost` → `finish(id, 'gave-up', result)`.
- **Otter letter** (Help menu, "Ask the otter for a letter"): opens the hidden letter with the most positions, ties
  a–z. At most 2 per note, 3 per solo line. Disabled under `KEEP_HIDDEN`: "The otter thinks you've got this."

### 4.4 Building and playing Cipher

Building: `makeCipherPuzzle(text, forgeRng(hashSeed('word-squid-ink', newId())))`. The seed is discarded; it must
never be stored in `pub`, since it would give away the key. If the writer chose more starters than the gate,
replace `puzzle.starters` with `pickStarters(text, key, count)`. Secret: `{ text, key }`.

Playing. The working guess is `{ ...map, ...locked }` where `locked` = starters ∪ opened gifts ∪ otter letters.
When a locked pair arrives, any entry of `map` for that cipher letter, or another cipher letter mapped to the same
plain letter, is removed.

- Assign: `map[c] = p`. Clear: remove `map[c]`. Undo: up to 50 steps, in memory only.
- Conflicts: `cipherConflicts(guess)`.
- Solved: `isCipherSolved(puzzle, guess)`, tested after every change. The text is `applyCipherGuess(cipherText,
  guess)` with case kept. Accents behave as in 4.2.
- Cipher cannot be lost. It ends by solving, or by **Let it go** (4.5).
- **Word ideas**: for the selected word (letters `w`, cipher letters), take `dict.byPattern(letterPattern(w),
  'common')` and keep candidates that agree with the guess: a guessed cipher letter must match, and an unguessed
  one must not use a plain letter already guessed elsewhere. Also drop candidates where a letter would stand for
  itself. Order: as returned.
  - 0 left: "No everyday word fits. A name, maybe, or a wrong letter."
  - 1 left: "Exactly one everyday word fits." with **Show it**. A unique fit is close to an answer, so it takes a
    second tap.
  - 2 or more: the first 6 as chips and "and {n} more".
  Tapping a chip assigns every letter of that word as one undo step. Opening the list sets `ideas += 1`, which
  earns the otter badge.
  Dictionary not loaded: spinner in the sheet; on error, the kit's error copy with Retry. Nothing else in the
  feature needs the dictionary.
- **Otter letter**: solo only (the key is known there): settles the most frequent unsolved or wrong cipher letter,
  ties a–z. A sent cipher has none, because the solver's phone does not know the key; Help says "Only Robin knows
  this one. Word ideas can help."

### 4.5 Finishing

- `result: { v: 1, seal, marks?, ms, gifts, otter, ideas }`.
- `ms` is active time: counted while the note screen is visible and there was input in the last 60 s; saved every
  15 s, on hide and on finish.
- Finish is called from the input handler. If the app closed between the last guess and the finish, opening the note
  sees a terminal `tideState` or solved guess on an unfinished note and calls `finish` then. Finished states are
  final in the kit, so a repeat is harmless; a `DuoError('forbidden')` here is swallowed.
- **Let it go** asks "Let this one go? Robin can still read it to you." and finishes as `'gave-up'`. In solo it
  shows the line.
- All notes are sent with `revealOn: 'solved'`, so an unsolved note stays private until the writer taps **Let them
  read it**.

### 4.6 The difficulty forecast (pure, shown only to the writer)

**Tideline.** Simulate a guesser who plays letters in the fixed order `etaoinshrdlucmfwypgbvkjxqz`:

```
known = starting letters; marks = 0
for each letter of the order:
  stop when (letters showing / all letters) >= 0.70     // by then a person is reading words
  skip if known; if it occurs, add to known; else marks += 1
```

| Marks | Chip | Sentence |
|---|---|---|
| 0–1 | Gentle | "They'll have this before the tide notices." |
| 2–4 | Fair | "A few wet feet." |
| 5–6 | Choppy | "Short or odd words. A hint line would be kind." |
| 7+ | The tide fancies this | "Add a letter to start with, or a hint line." |

**Cipher.** `ease = min(letters, 160) / 160 × 4 + min(shortWords, 10) / 10 × 3 + starters`, with `starters` the
count actually sent.

| Ease | Chip | Sentence |
|---|---|---|
| ≥ 6.0 | Gentle | "Plenty to get hold of." |
| 4.5 to < 6.0 | Fair | "A proper sit-down puzzle." |
| < 4.5 | Knotty | "Few small words to start from. Consider one more letter." |

The forecast never blocks sending. Golden values for the tests (computed with these rules):

| Text | Letters | Tideline marks with 0 / 1 / 2 / 3 to start | Cipher starters (gate), ease |
|---|---|---|---|
| Good luck today | 13 | 6 / 6 / 6 / 6 | 5, 5.33 |
| Fuzzy pyjamas | 12 | 11 / 11 / 11 / 10 | 5, 5.30 |
| Meet me at the cove, 7pm! | 17 | 7 / 7 / 0 / 0 | 5, 6.63 |
| You were right about the shelf. | 25 | 2 / 2 / 2 / 2 | 4, 5.22 |
| The kettle is on and the good blanket is warm. Come home whenever you like. | 59 | 0 / 0 / 0 / 0 | 2, 5.57 |
| Our raft, our rules: whoever finds the last sock does not have to fold the laundry this week. | 73 | 0 / 0 / 0 / 0 | 0, 3.63 |

(The table applies the head start by count alone, without the `KEEP_HIDDEN` cap, which none of these texts reach.)
The preview quietly teaches the real lesson: short notes are the cruel ones.

### 4.7 Swap verdict

`swapVerdict(a, b)` takes the two finished notes; each result belongs to its *solver*.

1. Both solved, Tideline: fewer marks wins; equal → level. Both solved, Cipher: less `ms` wins; within
   `SWAP_TIE_MS` → level.
2. One solved: the solver who solved wins.
3. Neither solved: level.

Gifts and help are shown beside the result and never change the verdict. Copy: "Robin by two marks. Rematch?" ·
"Sam by 40 seconds. Rematch?" · "Dead level. Suspicious." · "Sam, on the grounds of finishing." · "The sea won
both. Read them to each other."

Pairing: a swap is the first note (`swap.first`) plus the earliest `sentAt` reply with the same `swap.id` from the
other member. Later duplicates (two devices) are plain notes. If one half was taken back, the other is a plain note.

### 4.8 Solo

- Tideline: `sealPhrase` is not needed; use the same `tideState` through `sealPhrase(line.text, line.id)` so there is
  one code path. Cipher: `forgeRng(hashSeed('word-squid-ink', 'solo', line.id))`, gate starters only.
- My order: `rng(hashSeed('word-squid-ink', 'order', myMemberId)).shuffle(all line ids)`; the next line is the first
  one not in `done` for that seal. Adding lines in a later release may change the order; solved lines stay solved.
- Lost to the tide: the line is shown, not marked done, and comes round again after the rest.

### 4.9 Keeping and posting

- **Keep it** (either partner, when they may read the text): `keepsakes.saveCard` from `@/core/keepsakes` with
  `kind: 'word-squid-ink.note'`, `id: mailId`, `title` (note title, else "A note from Robin"), `day`, `lines` = the
  text wrapped at 96 characters on word boundaries, at most 5 lines (the fifth cut with "…" if needed), then a last
  line "From Robin, developed 14 Feb"; `art: '🦑'`, `moduleId`, `link` to the note, and `data: { text }`. It is
  idempotent per note. The button becomes "Kept" when `useCards({ kind })` has that id.
- **Post the title**: 7.3. The body of a note is never posted anywhere.

### 4.10 Edge cases

| Case | Behaviour |
|---|---|
| `/note/:id` with no such mail | after the collection has loaded: "This note drifted off." and a link home. Before that, a skeleton |
| Writer takes a note back while the solver opens it offline | the kit ignores the orphan; the solver sees "This note drifted off." |
| Gift opened for a letter already found | "E. You had it already. Keep it as a compliment." Nothing else changes |
| Gift arrives after the finish | not shown |
| Writer picks a letter the solver finds a second earlier | same as the row above; the writer's chips update with the next sync |
| Two devices of the solver make different tries offline | tries union. If the union reaches 7 misses with letters hidden, the note is lost on both; if one device had already finished it as solved, that outcome stands |
| Text that is all one or two letters ("aaaaaaaa") | Tideline accepts it; that is the writer's joke |
| Same letter in upper and lower case | one letter for every rule |
| Partner leaves the Raft | platform behaviour; the shelf stays readable |
| Older client meets `pub.v` it does not know | "This note needs a newer Squid Ink. Reload to update." |

---

## 5. Data model

| Collection | Doc id | Written by | Privacy | Write |
|---|---|---|---|---|
| `word-squid-ink.mail` | kit id | kit | shared | plain batch; recall uses `ifRev` |
| `word-squid-ink.mail-secret` | same id | kit | **strict private** to the writer until revealed | plain batch; `db.reveal` |
| `word-squid-ink.hints` | kit id | kit | shared | plain |
| `word-squid-ink.progress` | mail id | the solver only | shared | plain `db.merge` |
| `word-squid-ink.drafts` | `<me>` or `<me>.b.<mailId>` | me | **private** | plain `db.set` |
| `word-squid-ink.solo` | `<me>` | me | private | plain `db.merge` |
| `word-squid-ink.solo` | `<me>.now-t`, `<me>.now-c` | me | private | plain `db.set` |
| `word-squid-ink.tally` | kit | kit | shared | kit |

```ts
// usePuzzleMail<InkPub, InkSecret>('word-squid-ink'); kind: 'tide' | 'cipher'; revealOn: 'solved'
interface InkPubBase {
  v: 1;
  letters: number;                         // for "41 letters" in lists
  hint?: string;                           // <= 60
  accents?: true;                          // the original has accents the solver cannot rebuild
  swap?: { id: string; first: boolean };   // id = newId() by the first writer
}
type InkPub =
  | (InkPubBase & { seal: 'tide'; sealed: SealedPhrase; shown: string[]; caps: number[] })
  | (InkPubBase & { seal: 'cipher'; puzzle: CipherPuzzle });
type InkSecret = { text: string; key?: string };

interface InkResult { v: 1; seal: 'tide' | 'cipher'; marks?: number; ms: number;
  gifts: number; otter: number; ideas: number }

// useHintGifts('word-squid-ink', mailId).send('letter', payload, { note })
interface LetterGift { p: string; c?: string }     // plain letter; cipher letter it belongs to (cipher only)

// word-squid-ink.progress/<mailId>
interface ProgressDoc {
  v: 1; by: MemberId;
  tries?: Record<string, number>;                  // tide: letter -> order tried (1-based)
  otter?: Record<string, 1>;                       // tide: otter letters
  map?: Record<string, string>;                    // cipher: cipher -> plain; cleared entries are merged as null
  ms?: number; ideas?: number;
  askedAt?: number;                                // "read it to me"
  paw?: { e: string; t?: string } | null;
}

interface DraftDoc { v: 1; text: string; seal?: 'tide' | 'cipher'; start?: number;
  title?: string; hint?: string; swap?: boolean; at: number }

interface SoloDoc { v: 1; done: Record<string /* 't.<lineId>' | 'c.<lineId>' */, { d: string; n: number }> }
                                                   // d = day key, n = marks or seconds
interface SoloNowDoc { v: 1; line: string; tries?: Record<string, number>; otter: string[];
  map?: Record<string, string>; ms: number; ideas: number }
```

Notes:

- Records keyed by letter, not arrays, because a merge patch replaces arrays whole. Two devices guessing different
  letters therefore both keep their guesses. Equal `tries` orders sort a–z.
- Opened gifts are read from the hint documents, not copied into progress, so opening one is a single write.
- Drafts are private because a draft is plaintext. Pass `{ private: true }` on every write to `drafts` and `solo`.
- Sizes: `pub` is under 3 KB at the limits (kit cap 8,000 bytes); progress under 1 KB. Shelf growth is one mail,
  one secret and one progress document per note: hundreds per year, read through one `useCollection`.
- The server is needed only for recall and reveal. Nothing else uses compare-and-set.

**What is hidden from whom.** The solver's phone never holds the plaintext or the key until solve or reveal. A
Tideline seal and a cipher can both be broken by someone determined with developer tools; that is casual secrecy
by the domain's definition (overview 3.4) and enough for a note about biscuits. The writer's screen uses progress
only to compute fill and the hidden letters; it must not render `tries` or `map` before the note is finished.

---

## 6. Content needed

All text is original. No quotations, proverbs, song lines or film lines, and no near-copies of well-known ones.
Nothing assumes gender, marriage, children, religion, drinking, income or a shared home.

### 6.1 Solo lines (`data/lines.ts`, at least 150)

```ts
interface Line { id: string; pack: 'dry' | 'warm' | 'otter'; text: string; hint: string }  // hint <= 40
```

| Pack | Title | Count | Tone |
|---|---|---|---|
| `dry` | Dry Remarks | 50 | witty observations with a straight face |
| `warm` | Kettle On | 50 | cozy and affectionate, never syrupy |
| `otter` | Otter Proverbs | 50 | advice from an animal that sleeps holding hands |

Rules, enforced by a unit test: 25 to 80 letters; `cipherGate(text).sendable`; Tideline forecast at most 4 marks with
no starting letters; at least 3 distinct letters more than `KEEP_HIDDEN`; no digits, emoji or underscores; ids and
texts unique. Ids are permanent once shipped.

Examples (all pass the letter and forecast rules):

1. dry · "Every sock drawer is a small museum of optimism." · hint "Laundry"
2. dry · "The plan was to tidy the drawer. The drawer had other plans." · "Ambition"
3. dry · "If you cannot find the tape measure, buy a new one. The old one will turn up out of spite." · "A law of the universe"
4. dry · "I packed light, said nobody with four chargers in the bag." · "Travel"
5. warm · "Nobody has ever regretted a second blanket." · "Evenings"
6. warm · "Leftovers taste better when you were not the one who was meant to eat them." · "Fridge ethics"
7. warm · "Rain on the window is the only drummer who is welcome at six in the morning." · "Weather"
8. otter · "Floating is a skill. Floating next to somebody is a talent." · "Company"
9. otter · "An otter never loses its favourite rock. It simply lends it to the sea." · "Possessions"
10. otter · "Holding paws is mostly about not letting the current have opinions." · "Staying close"

### 6.2 Tide lines (`copy.ts`)

One per mark, shown under the beach as it rises:

| Mark | Line |
|---|---|
| 0 | "Dry sand. Lovely." |
| 1 | "The moat has water in it. Realistic." |
| 2 | "The outer wall is reconsidering." |
| 3 | "One tower is now a mound." |
| 4 | "The drawbridge has gone for a swim." |
| 5 | "The flag is still up." |
| 6 | "The flag is still up. The otter has stood up too." |
| 7 | "Flag rescued. Castle, less so." |

Miss lines, 12 needed, picked by seeded rng per note so both devices agree: "No K. The squid is delighted." ·
"Not a J in sight." · "Bold. No X." · "V has never been here."

### 6.3 Writing prompts (24 needed; placeholders in the paper, never sent)

"Something you noticed about them this week" · "A thing they were right about" · "What you're having for dinner,
dramatically" · "A tiny apology" · "The best bit of Sunday" · "An opinion you've been holding in" · "What the
plants would say" · "One reason you laughed today"

### 6.4 How-to steps

Tideline: 1 "Guess a letter. If it's in the note, it shows everywhere." 2 "If it isn't, the tide comes up a mark.
Seven marks and it has the castle." 3 "Stuck? The otter knows a couple of letters, and so does whoever wrote it."
Cipher: 1 "Every letter has been swapped for another. The same swap, all the way through." 2 "Tap a letter, then
tap what you think it is. Every copy fills in." 3 "No letter ever stands for itself." 4 "Start with one-letter words,
then the most common letter. It's often E."

### 6.5 Art

Inline SVG with semantic tokens, both themes: squid (idle, pleased, sheepish), beach with eight tide states built
from one moving water path, sandcastle in four wear states, flag, rescuing otter (reuse `OtterAvatar` poses if they
fit), ink blot mask. No raster files.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

### 7.1 Rewards (all through `wordMoment('word-squid-ink', …)`; amounts belong to the kit)

| Event | Call | By |
|---|---|---|
| Note solved | `finished { ref: mailId, mode: 'coop', outcome: 'clear' }`: finish, clear, and the shared togetherness row (1 Pearl, once per Raft per note) | solver's phone |
| Tide won or let go | `finished { ref: mailId, mode: 'coop', outcome: 'miss' }`: the ordinary finish reward | solver's phone |
| Solo line solved, first time per seal | `finished { ref: 'solo.<seal>.<lineId>', mode: 'solo', outcome: 'win' }` | me |
| Solo line lost | `finished { …, outcome: 'miss' }`, same ref | me |
| Swap completed | `together { ref: 'swap.<swapId>', reason: 'swap' }` | either phone, once |

Writing pays nothing by itself, so nobody is tempted to post filler; the Pearl a solve earns is shared. Help and
gifts never lower a reward. Platform daily caps apply. Because a solo ref is paid once, losing and then solving the
same line pays the finish reward for whichever came first; that is intended.

### 7.2 Notifications

| Trigger | To | Kind and key | Sent by | Copy |
|---|---|---|---|---|
| Note sent | solver | `gift`, `…:mail:<id>` | kit, with our `DuoNotice` | "Something inky washed up" / title or "A sealed note from Robin" |
| Letter gifted | solver | `gift`, `…:hint:<id>` | kit | "A letter from Robin" |
| Note solved | writer | `info`, `…:maildone:<id>` | kit | the kit's own: "Sam finished your puzzle" (no override). The lobby and shelf say "Your note developed" |
| Solver asks to be read to | writer | `nudge`, `word-squid-ink:ask:<id>` | this module, `useNudge` (once an hour) | "The tide has your note" / "Sam would like you to read it to them." |

Kit keys end with the recipient's member id. All link to `/note/:id`. Asking also sets `progress.askedAt`, so the writer's lobby shows it without the
notification. `notify.clear` for the ask key runs when the writer opens the note. Nothing is sent about unopened
notes, paw prints, unanswered swaps or time passing.

### 7.3 Feed

Nothing automatic. **Post the title** calls `milestone { key: 'note.' + mailId, feedText: 'developed "<title>" in
Squid Ink', link, together: true }`, which posts at most once per note. With a 40-character title the text is at most
65 characters. The title is the only content of a note that may ever reach the feed. This is how overview 6.2's "a
Squid Ink note developed" moment is met: by choice, since the words belong to two people.

### 7.4 Stats

- `wordMoment` records finishes. A completed swap adds, on each phone for its own member, `stats.record('word-squid-ink',
  { result: 'win' | 'loss' | 'draw', vs: 'partner', mode: 'swap', key: 'swap.<swapId>' })`, called when the swap card
  or the lobby first sees both halves finished.
- `keepsakes.ts` (type-only import) declares one Keystone: id `word-squid-ink.ink-trail`, title "Ink Trail", blurb
  "Notes the two of you have written and worked out.", scope `raft`, stat `word-squid-ink.notes`, tiers `[5, 25, 75]`,
  pace 2, unit `['note', 'notes']`. The solver's phone calls `bumpStat('word-squid-ink.notes')` on solve, only when
  `wordMoment` did not return `skipped: 'duplicate'`.
- Shown to users: notes developed, solo lines done. Not shown, not stored: response times, unopened ages, runs of days.

---

## 8. Juice and delight

| Moment | Look | Sound and haptic |
|---|---|---|
| Send | ink floods the paper from the button, text dissolves to blanks or nonsense, the paper rolls and slides off the top (900 ms, tap skips) | `whoosh`, then `splash`; `haptics.medium` |
| Open a new note | a blot spreads and leaves the blanks behind (600 ms, first open only) | `splash` at low volume |
| Letter found | ink wicks up inside each blank, left to right; 4 or more copies add a small ripple | `pop`, pitch rising per copy, up to 5; `haptics.light` |
| Miss | water climbs one notch with a slow overshoot, castle loses grains, squid pleased | `slide`; `haptics.medium` |
| Tide at 6 | the otter stands up beside the flag. No red, no alarm | none |
| Cipher letter assigned | the letter drops into every cell, 15 ms apart, capped at 300 ms | `place`; `haptics.tap` |
| A cipher word completes with no conflict | that word's cells settle by 2 px together. It says "complete", never "correct" | soft `sfx.tone` |
| Solved | remaining ink drains off the page to the bottom edge, letters settle into reading type, squid sheepish | `success`; `celebrate('stars')`; `haptics.success` |
| Tide wins | one wave, castle slumps, otter surfaces with the flag and shakes off | `splash`, not `lose`; `haptics.light` |
| Gift opened | clam opens, the letter floats to its blanks | `notify` at low volume |
| Swap unfolds | both papers unroll together, then the verdict | `flip`; `celebrate('confetti')` only when level |

Small things: the squid's eyes follow the last key pressed. The rescued flag carries the writer's member colour and
initial. On the shelf, notes lost to the tide have a wavy bottom edge until they are read. A note solved with no
marks at all gets "Dry feet."

Every animation is transform or opacity, interruptible, and never delays the next input.

---

## 9. Accessibility and settings

**Settings** (sheet from the lobby and the manifest's `settings`): `WordPrefsSection` (keyboard layout, calm mode),
**Word ideas in ciphers** (on), `DuoSettings`. The word-ideas switch is
`useMySetting('word-squid-ink.ideas', true)`; the solo seal choice is `useMySetting('word-squid-ink.solo-seal', 'tide')`. Calm mode hides cipher
times on results, except in a swap, where the comparison is the game.

- **Screen reader.** `InkNote` is one labelled region, not one stop per cell. Each word is a group: "Word 3 of 8, five
  letters: blank, E, blank, blank, E." In cipher layout: "Word 3: Q, W guessed as E, Q." A **Read the note so far**
  button puts the whole state in a live region. After a guess: "E, three times." or "No K. Tide 3 of 7."
- **Tide** is `role="img"` with "Tide 3 of 7"; the number is visible text. Tries are listed as text ("Not in the note:
  K, J") under the paper.
- **Not colour alone**: misses are struck through, found letters have a dot, conflicts are dashed, locked letters carry
  the ink dot, hidden letters on the writer's screen have a dotted underline.
- **Touch**: every control ≥ 44 px. Paper cells are smaller; the letter strip is the full-size route (3.8). No drag
  or long-press is required anywhere.
- **Keyboard**: letters guess or assign, arrows move the cipher selection, Backspace clears, Ctrl/Cmd+Z undoes.
- **200% text**: cells grow in `rem`, the beach collapses to the text "Tide 3 of 7", the paper scrolls, the keyboard
  stays pinned.
- **Reduced motion**: no flood, drain or wave; states cross-fade in 150 ms. The outcome is identical.
- **360 px**: 13 tide cells per row; 80 letters take about 8 rows and scroll inside the paper on short phones. No
  horizontal page scroll; only the letter strip scrolls sideways, and it shows a cut-off item to say so.
- Text is typed with the system keyboard on the write screen; solving uses the in-app one.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs word-squid-ink` is clean; imports are only `@/core/*`, the four declared kits, packages
   and local files.
2. Unpaired: solo lines play in both seals; writing saves a draft; sending is replaced by the invite.
3. The writer sees, live: letter count, a preview in the chosen seal, and a forecast matching every row of the table
   in 4.6. Changing "Letters to start with" updates both.
4. Limits hold: 7 letters cannot be sent; 8 can under Tideline; 81 is refused by Tideline and offered Cipher; "I love
   you." (8 letters) is Tideline only; 281 is refused by Cipher.
5. A sent note's `mail` document contains neither the text nor the key nor a seed, and the solver's phone cannot read
   `mail-secret` before a reveal.
6. Tideline: a found letter fills every instance; the seventh miss, and not the sixth, ends the note; gifts, otter and
   starting letters never raise the tide.
7. Solving shows the full note with its capitals immediately while the writer's phone is offline.
8. After the tide wins no screen on the solver's phone shows the text until the writer taps **Let them read it**; then
   it appears on the solver's shelf.
9. Cipher: assigning a letter fills every instance; conflicts are marked without colour; starters cannot be changed;
   a full wrong board says so; a correct board ends the note without a button.
10. Word ideas respects current guesses, shows at most 6, and hides a unique fit behind a second tap. With the word
    list blocked, everything else still works.
11. A gifted letter arrives wrapped, opens into every matching blank, and works in both seals. A gift for a letter
    already found changes nothing and says so. The sixth gift is not offered.
12. Before a note is finished the writer sees only the fill level and the hidden letters, never tries or times.
13. **Take it back** works while unopened, restores the draft, and fails politely once opened.
14. Reloading mid-solve, on either seal and in solo, restores the board exactly. Killing the app after the last guess
    still finishes the note on the next open.
15. Swap: both notes solve independently; numbers stay folded until both are finished; the verdict matches 4.7 on both
    phones and is recorded once per member.
16. The shelf lists finished notes both ways with date and result; **Keep it** makes one Logbook card however often and
    by whomever it is tapped; **Post the title** posts the title once and never the text.
17. At least 150 lines ship and pass the content test in 6.1.
18. Both themes, 360 px and 430 px, 200% text and reduced motion: no clipped text, no horizontal page scroll, Tideline
    keyboard visible without scrolling at 360 × 640.
19. **Two-phone scenario** (`e2e.play.mjs`): Robin writes "You were right about the shelf." under Tideline, titled
    "The shelf", and sends. Sam's lobby shows it unopened; Sam opens it and guesses E, T and K; the beach reads "Tide
    1 of 7". Robin's screen says Sam is on it; Robin gifts R. Sam opens the clam and every R shows. Robin's phone goes
    offline. Sam finishes the letters and reads the whole note, capital Y included, then leaves a paw print. Robin
    reconnects, sees the result and the print. Sam writes one back under Cipher; Robin lets it go; Sam taps **Let them
    read it**; Robin reads it on the shelf.
20. **Offline scenario** in the same file: Sam goes offline, makes three guesses on a synced note, reconnects, and a
    second Sam device shows the same board.

---

## 11. Build notes

Size L: about 3,000 lines including content (260) and tests (380). Use `defineFeature` with `shelf: 'word'`, `models:
['async-turns', 'versus']`, `minutes: [2, 10]`, `soloPlay: 'full'`, `offlineSolo: true`, `needsPartner: false`, icon 🦑,
tagline "Notes for each other, sealed in ink."

### 11.1 Files (`src/features/word-squid-ink/`)

| File | Lines | Holds |
|---|---|---|
| `feature.ts`, `keepsakes.ts`, `README.md` | 90 | manifest, `todayItem`, Keystone, deviations |
| `App.tsx`, `Widget.tsx`, `Settings.tsx` | 150 | routes and redirects, home card, settings |
| `types.ts`, `rules.ts` | 200 | section 5 types; constants, `tidyText`, limits, `tideState`, `swapVerdict`, pairing |
| `seal.ts` | 130 | build `pub` and secret for both seals, `caps`, rebuild text |
| `cipher.ts` | 130 | guess merging, locks, next letter, word ideas filter, undo |
| `forecast.ts` | 60 | 4.6 |
| `useNote.ts`, `useSolo.ts`, `useDraft.ts`, `useActiveTime.ts` | 300 | documents to state, finish-once, autosave |
| `screens/Lobby.tsx`, `Write.tsx`, `Shelf.tsx`, `Swap.tsx`, `Solo.tsx` | 520 | 3.1, 3.2, 3.7, 3.9 |
| `screens/Note.tsx`, `parts/TidePlay.tsx`, `CipherPlay.tsx`, `WriterView.tsx`, `EndCard.tsx` | 460 | 3.3 to 3.6; the two play parts take state and callbacks, so mail and solo share them |
| `parts/InkNote.tsx`, `Beach.tsx`, `Squid.tsx`, `LetterStrip.tsx` | 320 | rendering |
| `copy.ts`, `data/lines.ts` | 260 | section 6; import `data/lines.ts` lazily from the solo screens |
| `*.test.ts`, `e2e.play.mjs` | 380 | below |

Build order: rules and seal with tests → `InkNote` and Tideline in solo → Cipher in solo → write and mail → gifts →
end cards and shelf → swap → keep, post, widget, polish. After the mail step the feature is already worth shipping.

### 11.2 Pure units to test

- `tidyText`; every refusal in 4.1 at its boundary (7/8, 80/81, 280/281, 400/401).
- `caps` and rebuild: round trip with capitals, punctuation, digits, emoji, accents; length mismatch gives `[]`.
- `tideState`: golden boards, repeated letters, 6 versus 7 misses, solved wins over lost, merged tries, no mark from
  gifts, `KEEP_HIDDEN`.
- Forecast table of 4.6.
- Cipher: locks override guesses and evict duplicates; next unsolved with wrap; ideas filter (agreement, no reused
  letter, no letter as itself); undo of a whole word.
- `swapVerdict`: every branch and symmetry under swapped arguments; pairing with duplicates and a missing half.
- Keepsake line wrapping: at most 6 lines of 96 for a 400-character text, including one without spaces.
- Content test of 6.1. `checkKeepsakes` on the manifest.

### 11.3 Risks

| Risk | Answer |
|---|---|
| Long ciphers feel cramped on a phone | the letter strip carries the interaction; the paper is for reading. Try the 280-letter case at 360 px early |
| Word ideas solves the puzzle by itself | common tier only, 6 shown, unique fits gated, badge earned |
| Plaintext leaks through a convenience | item 5 of the checklist inspects the raw documents; no `console.log` of `pub` builders |
| Short notes drown people | forecast, starting letters, gifts, otter letters, and a loss that leads to a conversation |
| Overlap with Bottle Notes | Bottles are for letters you open when the moment is right; Squid Ink is a puzzle first and at most a few sentences. No scheduling here |

### 11.4 Facts about kits and platform (checked in code)

- `revealSecret(id)` works when the author calls it by hand after `gave-up` with `revealOn: 'solved'`.
- `finish` with `gave-up` and `revealOn: 'solved'` sends the writer nothing; our ask is the only notice.
- `sweepMail` never reveals an unsolved note whose `revealOn` is `'solved'`.
- The kit's "finished" notice has fixed wording and no override.
- `finish` on a note that is already finished throws `DuoError('forbidden')`: treat it as done and render the result.
- `@/core/keepsakes` exists (`saveCard`, `bumpStat`). `LetterKeyboard` accepts `disabledKeys`, `dimmed` and `enterLabel`.
- `db.merge` removes keys set to null inside nested objects.

### 11.5 v1 and later

**v1 (must have):** both seals, writing with preview and forecast, inbox and shelf, gifted letters, solo packs, ask and
let them read, swap, keep, post the title, paw print. If time runs short, cut in this order: swap card visuals (plain
rows are fine), paw print, squid eye tracking.

**Later:** number and glyph ciphers; keyword keys the couple choose; scheduled delivery; two-cursor live solving on one
cipher; guessing the whole Tideline sentence at once; a yearly page of the shelf.

## 12. Changes after the first draft

- 7.2: the kit words the "finished" notice; ours lives in the lobby and shelf.
- 3.2: cancel the pending autosave before deleting a sent draft.
- 11.4: assumptions replaced by checked facts.
