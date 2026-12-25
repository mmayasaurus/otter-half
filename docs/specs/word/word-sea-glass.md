# Sea Glass (`word-sea-glass`)

Kind: feature · Size: M (top of the band) · Priority: 3 · Domain: Word Shore (`word-`)
Depends on: `word-kit`, `word-puzzle-kit`, `word-play-kit`, `word-duo-kit`, platform (`@/core/sdk`, `@/core/live`,
`@/core/services`, `@/core/ui`, `@/core/fx`, `@/core/gamekit`, `@/core/nav`, `@/core/prefs`, `@/core/registry`).
Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/word/_overview.md` (sections 3, 4, 6, 8).

Build tiers used throughout:

- **v1 core** (must ship): Made for You with a hidden message, Together, Solo packs, three difficulties, my
  lists, the windowsill, nudges.
- **v1 then** (fully specified; build in this order if the session allows): Claim Race, ghost race, Saved for you.
- **Later**: section 11.5.

A mode that is not built is not shown anywhere (no placeholder tiles).

Settled differences from the architect's brief, each explained where it applies:

| Brief says | This spec does | Why |
|---|---|---|
| Lists of 8 to 16 words, packs of 14 to 18, in one grid | A list or pack is a **source**; each grid holds a **hand** of at most 12 of its words | `fillWordSearch` refuses more than 12 words or more than 38 / 48 / 60 letters. It also makes a pack replayable (4.2) |
| The message is strict-private until the end | The **message** is casually sealed inside the puzzle; a longer **note on the back** is strict-private | Strict secrets open only when the author's phone is next online. That wait would land exactly on the last word found (4.5) |
| The unused cells spell the message | The message letters sit in reading order among the unused cells, with ordinary filler between them | That is how the kit lays them out; a short message then fits any grid (4.5) |

---

## 1. Summary and fantasy

A square of frosted letters lies on the sand. Somewhere in it are words that only mean something to two people:
the town with the terrible hotel, the name of the plant that will not die, the thing one of you always says.
Every word you find turns into a strip of coloured sea glass. When the last one goes, the leftover letters light
up one at a time and say what your partner hid there.

It is a word search. What makes it theirs is that the words and the message are typed by the person who knows
the solver best. It is made for two in three ways: a puzzle built **for** you, a grid you clear **with** each
other, and a grid you race **against** each other.

| Term | Meaning |
|---|---|
| **Pane** | One puzzle: a grid, its words, a theme and usually a hidden message |
| **Pack** | A themed set of 14 to 18 words written by the app |
| **List** | 8 to 16 words typed by one partner, kept and reused |
| **Hand** | The 5 to 12 words from a pack or list that are actually in one pane |
| **Message** | The short line the leftover letters spell |
| **Note on the back** | An optional longer note, opened after the pane is finished |
| **Tide line** | A message written by the app, used in pack panes |
| **Windowsill** | The shelf of messages your partner has hidden for you |

**Names to keep apart.** The arcade's *Sea Glass Voyage* is a swap-match game and `us-jar` is a thank-you jar
that holds pieces of sea glass. This module always shows "Word search" in its tagline, never calls anything a
jar, and never uses "shell", "pearl" or "bond" in its own copy.

**First thirty seconds.** The very first visit opens on a finished-looking demo pane, 5 × 5, drawn by the app
with two short words left. The player finds them, they turn to glass, and the leftover letters light up as
**Hello, you two.** A button says **Make one for Robin**. (4.11 has the exact grid.)

**After a month.** Panes from your partner keep arriving with new words; the windowsill fills with lines worth
re-reading; 30 packs × 3 difficulties deal a different hand each time; Together panes sit on the lobby, half
coloured in, to be picked up in a spare minute.

---

## 2. Modes and two-player model

### 2.1 Modes

| Mode | Tier | Model | What it is |
|---|---|---|---|
| **Made for You** | core | C, made for you | I choose words, hide a message, preview the pane and send it with a title. You solve it whenever |
| **Together** | core | D, shared state | One shared pane. Each word is claimed once, by whoever finds it first. Same time or days apart |
| **Solo packs** | core | solo | 30 packs, three difficulties, offline |
| **Claim Race** | then | E, realtime | Both phones online, same start. First to select a word owns it. Most words wins |
| **Ghost race** | then | async versus | I set the pace alone; you race my recorded run later |

### 2.2 What each partner sees

| Moment | Sam (author or opener) | Robin |
|---|---|---|
| Sam sends a pane | "On its way to Robin." The lobby lists it under *Sent* | Inbox: "Sam made you a pane". Lobby card with title and size, no words, no message |
| Robin is solving | *Opened* on the sent row. Never how many words, when, or how long | The pane. Progress is private and follows Robin to another device |
| Robin finishes | Inbox: "Robin finished your pane" and Robin's reply, if any | The message lights up at once. The note on the back opens then, or as soon as Sam's phone is next online |
| Together, both on it | Robin's words wash in as Robin finds them, in Robin's colour and pattern | The same, mirrored. A "Robin is here" chip |
| Together, hours apart | On opening, words found since last time wash in one by one | The same |
| Claim Race | Same countdown; claims appear in both colours within about 200 ms | The same |

### 2.3 When the partner is away

| Mode | Blocked? | What there is to do |
|---|---|---|
| Made for You | Never. Making and sending work offline; solving works offline once the pane is on the phone | Make one, solve one |
| Together | Never. Every word is open to either partner; one person may finish it alone | Find some, leave some |
| Claim Race | Live start needs both | The lobby offers **Set the pace instead**, which starts a ghost race |
| Ghost race | The second run waits for the partner | A solo pack, a pane to make |
| Solo | Never | Everything |

**Unpaired** (`usePartner() === null`): Solo packs and my lists work in full. Made for You can be built and
previewed; its Send button is replaced by the platform's invite prompt (`PartnerGate`) and the draft is kept.
Together, race and the windowsill show `PartnerGate`.

### 2.4 Which parts need the network

| Action | Offline behaviour |
|---|---|
| Solo packs, lists, maker, preview | Works, once the dictionary (needed for the filler scan) is cached. If it never was: "One download needed first." with Retry |
| Send a pane | Queued by the SDK. Toast "It will go when you're back online." |
| Solve a received pane, finish it | Works. Finishing is a plain merge |
| Create a Together pane | Works. The id is fresh, so there is nothing to compare against |
| Claim a Together word | Held on this phone, shown dashed, sent on reconnect (4.6) |
| Close a Together pane, races | Need the server. A finished Together pane still lights up locally and closes on reconnect |

---

## 3. Screens and flows

All routes are under `/f/word-sea-glass`. Every screen can be opened cold from its URL.

| Route | Screen | Tier |
|---|---|---|
| `/` | Lobby | core |
| `/packs` | Pack shelf; `?for=together` or `?for=race` changes what choosing does | core |
| `/solo` | The current solo pane | core |
| `/make` | Maker; `?for=mail` (default), `together` or `race` | core |
| `/lists`, `/lists/:listId` | My lists, list editor | core |
| `/mail/:mailId` | Solve (recipient) or look at (author) a made pane | core |
| `/grid/:gridId` | A shared pane: play, or its result | core |
| `/sill` | Windowsill | core |
| `/race/:gridId` | Claim Race lobby and play | then |
| `/ghost/:gridId` | Ghost race: set the pace or race it | then |

Unknown or deleted id, after the collection has loaded: `EmptyState` "The tide has been over this one." with
**Back to Sea Glass**. A pane whose `v` or `gen` is newer than this build: "This pane came from a newer version.
Update to play it." with Reload. Loading: `Skeleton` of the grid at its real size, so nothing jumps.

### 3.1 Lobby (`/`)

**Purpose:** the most personal waiting thing first, then ways to start.

Order, top to bottom. A block with nothing in it is not rendered.

1. **Waiting for you.** Unfinished mail addressed to me, newest first. The first is a large card: a frosted
   thumbnail with no letters, the title, "from Robin · 9 × 9 · 8 words", button **Open** or **Keep going**. The
   rest are rows (`MailList perspective="inbox"`).
2. **In progress together.** Open shared panes (at most 3). Card: theme, a thumbnail showing found strips in
   both colours, "7 of 10 found", button **Find some more**. With words found by my partner since I last
   looked: "Robin found 3 since you were here."
3. **Races** (then): an open race lobby ("Robin is lining up a race", **Join**), or a ghost to race.
4. **Start something.** Four tiles: **Make one for Robin** · **Clear one together** · **Race for it** (then) ·
   **Just me**.
5. **Windowsill** strip: the last five messages as glass tiles showing title only; **See all**.
6. `ListRow`s: My lists · Sent panes (count) · How it works · `VouchInbox` (the kit hides it when empty).

Top bar: title, a help button that opens `HowToSheet`.

*Empty* (nothing waiting, nothing made): one card with the demo's finished pane and "Eight words only Robin
would get. That's all it takes." + **Make one for Robin**.
*Error* (collections fail to load and nothing is cached): the shell's offline banner plus the Solo tile, which
needs nothing.

**Just me** goes to `/packs`; if a solo pane is unfinished the tile reads "Keep going: Low tide, 4 of 8".

### 3.2 Pack shelf (`/packs`)

Two-column grid of pack cards: emoji, title, three small dots for the difficulties cleared solo. A "Surprise
us" card is first. Tapping a pack opens a `Sheet`:

- title and blurb;
- `SegmentedControl` with the three difficulties, each with its line (4.1);
- `Switch` **Hide the word list**, "You get the theme and how many. Nothing else.";
- primary button: **Start** (solo) · **Lay it out for both** (`?for=together`) · **Line up a race** (`?for=race`).

Starting a solo pane while another is unfinished: `confirmDialog` "Leave Low tide where it is? It won't be
kept." → **Start new** / **Keep going**. The words of a pack are never listed before play.

### 3.3 The pane (shared by solo, mail, together, race and ghost)

**Purpose:** find words. One component, `PaneBoard`, fed by a mode-specific controller.

Portrait layout, 360 × 640 and up:

1. Header row, 44 px: theme emoji and title (one line, ellipsis); "5 / 8"; menu.
2. **Word checklist**: wrapping pills in placement order, at most 4 rows, then it scrolls. An unfound pill is
   outlined. A found pill is filled with the finder's colour and pattern (`useOwnerStyle`), carries an
   `OwnerBadge` and is struck through. Labels are **as typed** ("Ice cream"), not normalised. With the list
   hidden: "8 words about **Low tide**", and pills appear only as words are found.
3. `TraceGrid mode="line" minCells={3}` in the full-bleed 344 px container, with its preview strip.
4. Footer: **Nudge** (not in races), and in Together the "Robin is here" chip.

The checklist is this module's own `WordChecklist`: `FoundWordList` cannot show unfound words or typed labels.
It is used only for the two result columns.

**Interactions**

- Drag along a line, or tap the first and then the last cell. Either direction counts.
- Correct: the strip becomes glass, the pill fills, `onCommit` returns `'ok'`.
- Already found: `'repeat'`, toast "Already glass."
- Not a word in this pane: `'bad'`, the trace fades, no toast. Real words that are not in the pane get no
  comment either; this is not a dictionary game.
- Tapping an unfound pill opens the nudge for that word (4.7).
- Leaving at any time keeps the state (except races). There is no pause and no clock on screen.

Menu: How it works · Text size of the list (normal / large) · **Let the tide have it** (4.8).

### 3.4 The finish (`PaneFinale`)

The moment the module exists for. Runs on whichever phone just completed the pane, and on the other phone the
first time it opens a pane that has been completed since.

1. The last strip settles (250 ms). Input is off.
2. All found strips fade to 35 %; every other cell that is not part of the message fades to 15 % (400 ms).
3. The message cells light in reading order, 90 ms apart, each with a soft rising note.
4. As each lights, its letter is copied into the line under the grid, which already has the right spaces and
   punctuation laid out as gaps. The full typed text (capitals, punctuation, digits, emoji) replaces the bare
   letters when the last one lands.
5. The author's otter peeks over the top edge of the pane, looks at the line, and stays.
6. The result card slides up 600 ms later.

Tap anywhere to skip to the end. With reduced motion, steps 2 to 4 become one 300 ms cross-fade. No message:
steps 3 to 5 are replaced by the strips shimmering once, left to right.

**Result card contents**

| Mode | Contents | Buttons |
|---|---|---|
| Mail, recipient | "For you, from Sam." The message. The note on the back: open, or "There's a note on the back. It arrives when Sam's phone next surfaces." A reply field (one line, 80 characters) | **Send reply** · **Make one back** · **Done** |
| Together | Two columns of words by finder (`FoundWordList layout="columns"`), no winner language: "You found 6, Robin found 4. All of it, between you." | **Another one together** · **Done** |
| Solo | The tide line, words found, time taken in small text, nudges used | **Another from this pack** · **Packs** |
| Race, ghost | 3.8 | 3.8 |

### 3.5 Maker (`/make`)

One scrolling screen with three collapsible steps and a sticky footer. Everything typed is saved locally at
once, so leaving and returning loses nothing.

**Step 1, Words.**

- Start from: **Blank** · **One of my lists** · **A pack** (copies its words in to edit). Below a blank list,
  one rotating prompt from 6.3: "Places you've both been lost."
- Rows of `TextField`, 24 characters each; Enter adds the next. Pasting text with commas or new lines splits it
  into rows. Maximum 16.
- Each filled row has a toggle, **In** or **Sitting out**, and at most one quiet message under it (4.3).
- **Room meter:** a bar, "8 of 12 words · 51 of 60 letters", coloured `warn` when full.
- **Fit it for me** chooses the largest hand that fits (4.2).
- **Keep this list** saves it to my lists.

**Step 2, Message** (optional for Together and race, suggested for mail).

- `TextField` "Hide a message in the leftovers", with a live counter: "18 of 29 letters". Only letters count.
- Three tappable starters that change each visit (6.4), all plainly editable.
- For mail only: `TextArea` "Note on the back (optional)", 280 characters, "They read this after the last word."

**Step 3, Pane.**

- Theme line shown to the solver, 30 characters: "Our holidays, ranked". Prefilled from the list title.
- Difficulty (three), and size: **Auto** (default), 8, 9 or 10.
- **Hide the word list** switch.
- Preview: the real pane with every word tinted and message cells ringed, and **Shake it up** (new layout).
  Toggle **See it as Robin will** hides the answers.

**Footer:** for mail, a title field in the send sheet (60 characters, default "A pane for {name}") and **Send to
Robin**; for Together **Lay it out for both**; for race **Line up a race**.

*States.* Fewer than 8 typed words: Send is disabled with "Eight words at least. 3 to go." Dictionary loading:
preview shows a skeleton. Layout failure: 4.3. Sending when Robin already has 5 unfinished panes of mine:
"Robin has five of yours on the sand already."
After sending: the pane folds in half, slides off the top edge with a splash, and the lobby says "On its way."

### 3.6 My lists (`/lists`)

`ListRow`s: title, first three words, count. Editor = Step 1 with a title field. Actions: **Make a pane**,
**Use together**, Duplicate, Delete (confirm). At most 40 lists. Header line: "Only you can see your lists."
Empty: "Nothing kept yet. Lists you save while making a pane live here."

### 3.7 Mail screen for the author (`/mail/:mailId`)

The pane with answers, message and note, its status (*On its way*, *Opened*, *Finished*, *Tide took it*) and
Robin's reply. While *On its way*: **Take it back** (`recall`; needs the server; if it was opened meanwhile:
"Robin got there first."). While *Opened*: **Toss a hint** (4.7). After: **Make another**. No progress
information is ever shown, only the four statuses.

### 3.8 Race and ghost screens (then)

- **Race lobby** `/race/:gridId`: `<LiveLobby session title="Sea Glass" onSolo={setPace} soloLabel="Set the pace
  instead">` with pack or theme, difficulty and rules in one line each.
- **Race play:** `PaneBoard` with a two-colour claim bar in the header, one segment per word, filled from my
  side and my partner's side. No Nudge. **Call it** in the menu (4.9).
- **Ghost, setting the pace:** `PaneBoard`, a line "Robin will race this run." and no other difference.
- **Ghost, racing:** the claim bar plus `GhostBar compact`.
- **Result:** "Robin 6, you 4." or "Five each. Dead level."; then the message; columns by finder. Buttons:
  **Another race** · **Same again, together** · **Done**.
- **Partner dropped** in a live race: "Robin drifted off. Nobody won, nobody lost." → **Keep it as a shared pane**
  (the claims so far carry over) or **Let it go**.

### 3.9 Windowsill (`/sill`)

A sill under a window that follows the app's theme (day in light, night in dark). One glass tile per finished
pane from my partner, newest first, tinted by the author's colour, showing the title. Tapping one plays the
message again (cells lit at once, no animation), with the note on the back, the reply and the date. A
`SegmentedControl` **For me / From me** switches sides. Empty: "Nothing on the sill yet. Messages Robin hides
for you will sit here." No delete in v1.

### 3.10 Home widget (`Widget.tsx`) and today item

Shows one of, in this order: a pane made for me ("Robin made you a pane · *title*"), an open Together pane ("7 of
10 found"), a ghost waiting, else "Make a pane for Robin". Calls `sweepMail('word-sea-glass')` on mount so notes
open without visiting the feature. `todayItem` returns only the first case and is null otherwise.

---

## 4. Rules and mechanics

### 4.1 Difficulties

| Level | Name | Directions | Pack size | Hand target | Line shown |
|---|---|---|---|---|---|
| `easy` | Calm water | right, down | 8 × 8 | 6 words | "Across and down." |
| `medium` | Running tide | also the two left-to-right diagonals, rising and falling | 9 × 9 | 8 words | "Diagonals too." |
| `hard` | Deep water | all eight, so also backwards | 10 × 10 | 10 words | "Every direction. Decoy letters." |

In packs the level fixes the size. In the maker level and size are independent. A grid is never larger than
10 × 10.

### 4.2 Dealing a hand

```ts
LIMITS = { 8: { words: 12, letters: 38 }, 9: { words: 12, letters: 48 }, 10: { words: 12, letters: 60 } }
dealHand(words, level, rng):            // packs
  pool = rng.shuffle(words with length <= size)
  take each word in order while hand < target and letters + word <= limit   // skip a word that does not fit, go on
```

- `rng` is the game kit's `rng(seed)`; the grid uses `rng(seed).fork('grid')`, the hand `fork('hand')`.
- A solo seed is `newId()`; no two panes repeat. Every hand has at least 5, 6 or 8 words on the three levels
  (a content test enforces it, 6.1).
- **Fit it for me** (`fitHand`, maker): in typed order, take each word that is valid, not nested with one already
  taken, and within the limits. No target; it stops at 12.
- **Auto size:** the smallest of 8, 9, 10 at which every *In* word fits the limits **and** the message fits
  (4.5); otherwise 10.
- A made pane needs **8 to 16 typed words** and **6 to 12 In** words. Eight long words can exceed 60 letters;
  the surplus sits out and the meter says so.

### 4.3 Checking typed words

`checkList(rows, size)` returns one state per row, first match wins:

| State | When (after `normalizeSearchWord`) | Message | Can be In |
|---|---|---|---|
| `empty` | blank row | none | no |
| `letters` | nothing left, or characters lost that were letters of another script | "Only A to Z can go in the pane." | no |
| `short` | under 3 letters | "Three letters at least." | no |
| `long` | over 10 letters | "Ten letters at most, counting without spaces." | no |
| `twice` | same as an earlier row | "Already on the list." | no |
| `nested` | contains, or is contained in, another In word, forwards or backwards | "SUN hides inside SUNSET. One of them sits out." | the earlier row stays In |
| `size` | longer than the chosen fixed size | "Needs a 10 × 10 pane." | no |
| `room` | limits are used up | "No room left. It can sit out." | no |
| `ok` | | none | yes |

- Accents fold (é → e), spaces, digits and punctuation drop. The typed form is kept as the label.
- **Typed words are never dictionary-checked and never censored.** They are private content between two people.
- **Deny scan and own words.** The kit re-rolls filler when a denied word appears by accident, but a denied word
  *inside a typed word* touches no filler and would fail every layout. So the module passes
  `isDenied: (w) => dict.isDenied(w) && !own.has(w)`, where `own` holds every 4 to 8 letter substring, forwards
  and backwards, of the hand and of the normalised message. Only accidental words are blocked.

Mapping of `SearchFail` (all but the last two are prevented by `checkList`, and are handled anyway):

| Reason | Shown |
|---|---|
| `too-short`, `too-long`, `too-many`, `nested` | the matching row message |
| `message-does-not-fit` | "The message needs {n} fewer letters, or a bigger pane." |
| `no-fit` | retry with 3 new seeds silently; then "These won't settle. Drop a long word or go up a size." |

### 4.4 Finding

- `onCommit(path)`: `i = findPlacement(grid, path)`; `-1` → `'bad'`; already found → `'repeat'`; else hand to the
  controller and return `'ok'`.
- The path must equal the placement's cells exactly, in either direction. Selecting past the end is `'bad'`.
- A pane is **complete** when every placement has a finder.

### 4.5 The message and the note

- **Length:** 3 letters to `min(40, size² − total letters of the In words)`. Overlapping words only free more
  cells, so this limit always fits. Typed text may be up to 60 characters including spaces and punctuation.
- Only A to Z letters are hidden. Digits, punctuation and emoji return in the final text. If the text contains
  digits the counter adds "Numbers show at the end, not in the grid."
- A message with no usable letters is treated as `letters` in 4.3.
- **Casual seal.** After `fillWordSearch`, the module takes `messageCells` out of the grid (stores `[]`) and
  stores `say = sealBlob({ text, cells }, paneId)`. The solver's phone opens it with `openBlob` when, and only
  when, the pane is complete or let go. This stops a glance at the data, not a determined partner. That is the
  domain's default (overview 3.4), and it is what lets the message light up instantly, offline, with the author
  asleep. If `openBlob` returns null the finale runs without a message.
- For mail the salt is a fresh `newId()` stored beside the pane as `salt`, because the mail id is not known
  before `send`.
- **Note on the back** (mail only, up to 280 characters) goes in the mail's strict-private `secret` with
  `revealOn: 'finished'`. The solver sees nothing of it, not even in storage, until the author's phone has been
  online after the finish. The maker says so: "Truly sealed. It opens after they finish and your phone has been
  online." What must not leak goes here; what must land on time goes in the message.
- Both are visible to the author at all times.

### 4.6 Together

- **Create:** `db.set('word-sea-glass.grids', id, doc)` with a fresh id, then the notice. At most 3 open
  Together panes; a fourth shows "Three on the go already. Finish one first?" with links.
- **Claim:** `db.set('word-sea-glass.found', `${gridId}.${i}`, { g, i, by, at }, { ifRev: 0 })`. One document per
  word, create only if absent. Shown at once in my colour with tone `live` until the server answers.

  | Answer | Result |
  |---|---|
  | saved | tone `found`; own-word sound |
  | `ConflictError`, existing `by` is me | treat as saved (an earlier try got through) |
  | `ConflictError`, partner's | strip and pill change to the partner's colour, toast "Robin got that one first." |
  | `OfflineError` | stays dashed; `{ g, i, at }` joins the queue in `idb-keyval` key `word-sea-glass:pending` |

- The queue is sent on mount and on reconnect, in order, through the same path. Words in the queue count as found
  on this phone only.
- **Close:** the phone that sees every word claimed calls `db.update('…grids', id, …)`: if `status === 'open'`,
  write `status: 'done'`, `finders` (one member id per word), `endedAt`; otherwise return the document unchanged.
  Both phones may try; one write wins.
- **While you were away:** `getPref('word-sea-glass.seen.<gridId>')` holds the last time I looked. On opening,
  partner words newer than that start clear and wash in 180 ms apart, oldest first.
- **Here now:** `useChannel('word-sea-glass.here.<gridId>')`, a beat every 10 s and on open; the chip shows for
  25 s after the last beat. Best-effort. Nothing depends on it.
- **Saved for you** (then): press and hold a pill → **Leave this one for Robin**. `db.merge` sets
  `saved.<i> = me.id`. Robin's pill gets a small paw and "Sam left you this one." It is a courtesy, not a lock.
- If I typed the list or the message, I know them already. The message card then says to my partner "Sam hid
  this one." Nothing else changes.

### 4.7 Nudges and hints

Free, unlimited, never bought, never lower a reward. Not available in a live or ghost race.

1. **First nudge on a word:** its first cell pulses for 3 s (`tone: 'hint'`, single-cell path).
2. **Second nudge on the same word:** first and last cell pulse for 3 s.
3. With the list hidden, the first nudge instead uncovers one unfound word's pill; it can then be nudged.

The footer button nudges the unfound word that is first in the list. A finished pane where I used nudges shows a
small otter badge with the count on **my** result only. In Together, a nudge shows on my phone alone.

**Hints from the author** (mail): on *Opened* mail the author may send up to 5 through
`useHintGifts('word-sea-glass', mailId)`: `kind: 'word'`, payload `{ i }`, with an optional 80-character note
("think: that awful hotel"). Opening one pulses both ends of that word and shows the note. The author picks the
word blind, since progress is not shown; a hint for a found word says "You had this one. Sam's note:".

### 4.8 Letting go

**Let the tide have it** ends a pane early after a confirm: "The rest will show themselves, and so will the
message." Remaining words tint in neutral grey, one every 120 ms, then the finale runs.

| Mode | Effect |
|---|---|
| Solo | run cleared, no difficulty dot |
| Mail | `finish(id, 'gave-up', result)`. The message and the note still open. It still goes on the windowsill |
| Together | `db.update` to `status: 'let-go'` with `finders` holding `null` for the rest. Either partner may; the other sees "Sam let the tide have the last two." |

The copy never says lost, failed or gave up.

### 4.9 Claim Race (then)

`useLiveSession<RaceState, RaceInput, RaceResult>({ feature: 'word-sea-glass', sessionId: gridId, init, reduce,
result, tickHz: 5, onDrop: 'end' })`.

1. The opener creates the grid document with `mode: 'race'` and goes to its lobby. The partner sees the lobby
   card and the invitation. `setReady` is enabled only when the grid document is on the phone. The pane stays
   `concealed` until the countdown ends.
2. A correct selection sends `{ k: 'claim', i, t }`, `t` = `session.elapsed()` at release. It shows as `live` until
   a snapshot confirms it.
3. **Reducer.** Ignore `i` out of range. `t` is clamped to `[elapsed − 600, elapsed]`. No claim on `i` yet: record
   `[from, t, elapsed]`. Already claimed by the other within the last `PHOTO_MS = 600` **and** my `t` is
   strictly earlier: it becomes mine. Otherwise unchanged. This keeps a slow connection from deciding a
   photo finish.
4. **End,** checked by `result`: every word claimed and `PHOTO_MS` passed since the last claim → `cleared`; both
   have pressed **Call it** → `called`; play clock at `RACE_CAP_MS = 480_000` → `time`.
5. Most words wins. Equal is a draw. Unclaimed words belong to nobody.
6. Each phone, on `ended`, writes the result into the grid document with `db.update` (first write wins) and
   reads the outcome from there.
7. `partner-left`: nothing is recorded as a race. **Keep it as a shared pane** does one `db.update`:
   `mode: 'together'`, `carried: finders so far`. Carried words count as found.

One **Call it** press shows the other phone "Robin would call it here." with **Agree** and **Keep looking**.
**Another race** creates a new grid from the same source and level, and merges `next: newId` into the finished
one; the other phone's button becomes **Join Robin**.

### 4.10 Ghost race (then)

1. **Setting the pace.** A pane created with `mode: 'ghost'`, `pace: me.id`. `rec.start()` on the first render of
   the uncovered pane; `rec.mark('w', i, count)` per word. The clock keeps running if the app is backgrounded.
   Ends when the pane is complete, on **Call it**, or at 8 minutes. `saveGhost('word-sea-glass', gridId, run,
   { replace: 'never', notify })`. The message lights up for me then, and the result says "Now it's Robin's turn."
2. A run abandoned before it ends saves nothing; the pane stays "ready to pace" for its author alone.
3. **Racing it.** Same pane, same clock from zero. A word belongs to whoever reached it **sooner on their own
   clock**. When the ghost's time for a word passes and I have not found it, its pill turns to my partner's colour.
   Its place in the grid is **not** shown. Tracing it anyway gives "Robin was here at 0:41."
4. Ends when every word belongs to someone, or at the pace-setter's end time plus 60 s for words the ghost never
   found. Most words wins; equal is a draw.
5. The second runner can skip words the ghost already has, a small help. The how-to says so, and **Another
   race** gives the first run to whoever went second.
6. The second runner's phone writes `finders`, `status: 'done'` with `db.update`.
7. Not raced within 7 days: either phone, on opening the lobby, sets `status: 'expired'`. The pace-setter's run
   is then recorded as a solo finish, and the row disappears with no message to the partner.

### 4.11 The demo pane

Fixed data in `content/demo.ts`, not generated. 5 × 5, four words, two of them already glass:

```
O T T E R      already glass: OTTER (row 0, right), TIDE (column 1, down)
H I S E L      left to find:  SEA (from row 1 column 2, down and right), SUN (row 4, right)
L D O E Y      leftovers in reading order: H E L  L O Y  O U T  W O
O E U T A
W O S U N
```

`TraceGrid` supports size 5; `SearchGrid.size` does not include 5, so the demo compares paths against its own
placement list instead of calling `findPlacement`. The message shown is "Hello, you two." Shown once per member
(`useMySetting('word-sea-glass.met', false)`), skippable, replayable from How it works. No rewards.
`demo.test.ts` asserts that each word occurs exactly once in all eight directions and that the leftover cells
spell `helloyoutwo`.

### 4.12 Limits and housekeeping

| Constant | Value |
|---|---|
| Open panes I have sent | 5 (the kit's own cap is 20) |
| Open Together panes | 3 · open races and ghosts 3 |
| Lists | 40 per member |
| Finished shared panes kept | newest 30 |

On lobby mount, at most once a day per phone: delete `found` documents of panes finished more than 24 hours ago
(their finders are in the grid document), and grid documents beyond the newest 30 finished. Plain deletes, at
most 50 per visit. Mail is not deleted, because the windowsill opens it.

---

## 5. Data model

### 5.1 Collections

| Collection / key | Purpose | Visibility | Write style | Tier |
|---|---|---|---|---|
| `word-sea-glass.mail/<id>` + `mail-secret/<id>` | made panes; note on the back | shared / **strict private** | through `usePuzzleMail` | core |
| `word-sea-glass.grids/<gridId>` | shared panes: together, race, ghost | shared | create plain; close and convert with `db.update` | core |
| `word-sea-glass.found/<gridId>.<i>` | one claimed word | shared | **`ifRev: 0`** | core |
| `word-sea-glass.lists/<listId>` | my word lists | **private** | plain | core |
| `word-sea-glass.progress/<mailId>.<memberId>` | my progress on a received pane | **private** | plain merge, offline-safe | core |
| `word-sea-glass.sill/<mailId>` | delivered message, reply | shared, written after the finish | plain | core |
| `word-sea-glass.packs/<memberId>` | difficulty dots, tide lines seen | shared | plain merge | core |
| `word-sea-glass.hints/…` | gifted hints | shared | through `useHintGifts` | core |
| `word-sea-glass.ghosts/…` | recorded runs | shared | through `saveGhost` | then |
| channels `word-sea-glass.live.<gridId>`, `word-sea-glass.here.<gridId>` | race, presence | ephemeral | — | then / core |

Pass `{ private: true }` on **every** write to `lists` and `progress`, merges included: a merge creates a missing
document, and without the flag it would be created shared. Keep the `progress` document after the
finish (the mail result holds only counts, and a reopened pane shows which words I found), but write nothing more to it.

On this phone only: `idb-keyval` keys `word-sea-glass:draft:<for>`, `word-sea-glass:solo`, `word-sea-glass:pending`; prefs
`word-sea-glass.seen.<gridId>` (removed when the pane is finished), `word-sea-glass.swept`, `word-sea-glass.big-list`.

### 5.2 Shapes

```ts
type Level = 'easy' | 'medium' | 'hard';
type Source = { kind: 'pack'; packId: string } | { kind: 'list' };

/** One puzzle, wherever it is stored. About 1.6 KB. */
interface Pane {
  v: 1;
  theme: string;            // <= 30
  emoji: string;
  level: Level;
  grid: SearchGrid;         // messageCells always [] here
  labels: string[];         // as typed, same order as grid.placements
  hideList: boolean;
  say: string | null;       // sealBlob({ text, cells }, salt)
  salt: string;
  source: Source;
}
interface SaidMessage { text: string; cells: number[] }

type MailPub = Pane;                              // usePuzzleMail<MailPub, MailSecret>, kind: 'pane'
interface MailSecret { back: string }             // <= 280; secret omitted when empty
interface MailResult { found: number; words: number; nudges: number }   // no time, on purpose

interface GridDoc {
  pane: Pane;
  mode: 'together' | 'race' | 'ghost';
  by: string; at: number;
  status: 'open' | 'done' | 'let-go' | 'expired';
  carried?: (string | null)[];                    // words brought over from a dropped race
  saved?: Record<string, string>;                 // word index -> who left it for the other
  pace?: string;                                  // ghost: who sets the pace
  finders?: (string | null)[]; endedAt?: number; endedBy?: string;
  why?: 'cleared' | 'called' | 'time';
  next?: string;
}
interface FoundDoc { g: string; i: number; by: string; at: number }
interface ListDoc { title: string; rows: { t: string; in: boolean }[]; at: number }
interface ProgressDoc { found: number[]; nudges: number; at: number }
interface SillDoc { text: string; title: string; from: string; to: string; at: number; let?: true; reply?: string }
interface PacksDoc { done: Record<string, { easy?: 1; medium?: 1; hard?: 1 }>; lines: Record<string, number> }

// local only
interface SoloRun { pane: Pane; packId: string; line: number; found: number[]; nudges: number; ref: string;
  startedAt: number; activeMs: number }

// live, about 0.4 KB
interface RaceState { n: number; c: Record<number, [by: string, t: number, recv: number]>; call: string[] }
type RaceInput = { k: 'claim'; i: number; t: number } | { k: 'call' } | { k: 'uncall' };
interface RaceResult { finders: (string | null)[]; why: 'cleared' | 'called' | 'time' }
```

Every read of a `Pane` goes through `parsePane(value): Pane | null` (built on `parseSearchGrid`, also checking that
`labels.length === placements.length`). Null shows the "newer version" state.

### 5.3 Who can see what

| Thing | Partner can see it? |
|---|---|
| My lists, drafts | Never |
| Words of a pane I sent | Only once opened, and then as the solver's checklist |
| Message | In sealed form on arrival; readable when the pane ends |
| Note on the back | Not at all until revealed |
| My progress, nudges, time on a pane made for me | No. The result carries words found and nudges, nothing timed |

`SillDoc` is written by the recipient's phone at the finish, so the message in plain text exists in shared storage
only after it has been read. `reply` is merged into it, which is what makes a later reply possible: a finished
mail cannot be changed.

### 5.4 Sync summary

- `useSharedPane(gridId)` merges the grid document, `found` documents for it, `carried` and the pending queue into
  `finders: (string | null)[]` through a pure `foldFinders`. Confirmed documents beat `carried`; `carried` beats
  pending.
- Once `status` is not `open`, `finders` in the document is the only truth.
- Two devices signed in as the same member: claims by the same member are treated as saved; progress merges by
  union of `found` (`mergeProgress`), so an older device never removes a word.

---

## 6. Content needed

All in `src/features/word-sea-glass/content/`, original, lowercase words. Under 25 KB in total, so no lazy chunk.

### 6.1 Packs: 30

```ts
interface Pack { id: string; title: string; emoji: string; blurb: string; words: string[]; lines: [string, string, string] }
```

Rules, enforced by `content.test.ts` for every pack:

- 14 to 18 words of 3 to 10 letters, a to z; at least 12 words of 8 letters or fewer; no duplicates.
- No word contains another, forwards or backwards.
- Three tide lines of 10 to 24 letters each (24 always fits: the smallest pane keeps 26 cells free).
- For 200 seeds at each level: a hand of at least 5 / 6 / 8 words, and `fillWordSearch` succeeds with each line.
- No brand, person, title or lyric; nothing about alcohol, faith, children, marriage, weight or money.

**Tone.** Ordinary shared life seen fondly, slightly dry. A tide line is what a kind friend would mutter while
walking past. No slogans, no advice, no declarations of love on the couple's behalf.

Eight finished examples. A throwaway prototype of the kit's fill algorithm (as specified, without the deny list)
dealt and filled each of them 300 times per level with no failure and no hand below 5 / 6 / 8 words. The deny scan
still has to run in `content.test.ts`.

| Pack | Words | Tide lines |
|---|---|---|
| 🧺 **Picnic weather** — "It was sunny when we left." | blanket thermos sandwich cherries lemonade sunhat basket napkin crisps ants shade frisbee mustard grapes olives wasps | stay until the ants win · one more hour of this · you brought the good jam |
| 🌧️ **Rainy Sunday** — "Cancelled, thankfully." | pancakes slippers jigsaw blanket kettle novel puddle umbrella crumpet window doze toast radio cardigan soup sofa | nowhere to be but here · five more minutes · the kettle is on |
| 🚂 **The night train** — "Somewhere by morning." | carriage platform suitcase window ticket whistle bunk tunnel lantern dining corridor postcard sleeper border dawn | wake me at the coast · save me the top bunk · are we nearly nowhere |
| 🥐 **The corner bakery** — "We went in for bread." | sourdough croissant flour rolling oven glaze pretzel cinnamon apron baguette yeast custard icing doughnut rye scone | the last one is yours · crumbs are evidence · go early get the good one |
| 🗝️ **The junk drawer** — "Every home has one." | batteries scissors string stamps candle tape corkscrew receipt magnet spare torch buttons marble matches ruler mystery | nobody knows what it opens · it was in here all along · do not close it too fast |
| 🦀 **Low tide** — "Shoes off." | limpet driftwood barnacle seaweed crab pebble anemone starfish bucket ripple gull heron mussel lagoon sandbar wellies | mind the slippery one · the sea gave this back · walk a little further |
| 📦 **Moving day** — "It looked smaller in the old place." | boxes ladder sofa labels keys lampshade doorway tape curtains neighbour van mattress kettle bookcase parcel hallway | pivot is not helping · pizza on the floor tonight · which box has the mugs |
| 🌙 **The small hours** — "Everyone else is asleep." | moonlight pillow snore owl whisper starlight quilt yawn lullaby snack fridge dream clock hush nightcap | you stole the blanket again · are you awake too · goodnight you |

The other 22, to be written to the same rules: Garden shed · The good armchair · Farmers' market · Camping, more
or less · A very long queue · The charity shop · Soup season · Lost property · Cinema snacks · Board game night ·
Road trip playlist (no real songs) · The museum café · First frost · Things in a coat pocket · The allotment ·
Ferry crossing · Breakfast for dinner · The big shop · A house with a dog in it · Weather complaints · Fairground ·
Up a hill for no reason.

### 6.2 Interface lines

At least 12 rotating finale openers for Together ("All of it, between you." · "Not a letter wasted." · "Look at
that. Teamwork." · "That last one was hiding.") and 12 for solo ("Clean sweep." · "The gulls are impressed.").

### 6.3 Prompts for a blank list: 24

Neutral about how the couple lives. Examples: Places you've both been lost · Things only you two find funny · What
is always in the fridge · Words one of you says too much · Meals worth repeating · Names you've given to objects ·
Smells you'd recognise anywhere · Eight things in Robin's bag · Shows you finished far too fast · The worst
holiday, in single words. (`{name}` is filled in at run time.)

### 6.4 Message starters: 24

Short, 10 to 24 letters, easy to edit. Examples: "Look behind you" · "Your turn to choose dinner" · "I kept the good biscuit" ·
"You were right about the map" · "Meet me by the big window" · "This took me ages" · "Still my favourite nuisance" · "Check
your coat pocket".

### 6.5 How it works: 4 cards

Drag from the first letter to the last, or tap both ends. · Each find turns to glass, in the colour of whoever
found it. · When the last word goes, the leftovers have something to say. · Stuck? Tap a word in the list for a nudge.

---

## 7. Rewards, notifications, activity feed, stats

### 7.1 Rewards

Only through `wordMoment('word-sea-glass', …)`, from the handler that ends the pane.

| Event | Who reports | Call |
|---|---|---|
| Solo pane complete / let go | me | `finished`, ref `run.ref`, `solo`, `win` / `miss` |
| Made pane complete / let go | recipient | `finished`, ref `mail:<id>`, `solo`, `win` / `miss` |
| Made pane complete or let go | recipient | `together`, ref `mail:<id>`, reason `made-for-you` (once for the couple) |
| Together done, both found at least one word | each phone | `finished`, ref `g:<id>`, `coop`, `clear` (the kit adds the shared part) |
| Together done, one partner found every word | that partner only | `finished`, ref `g:<id>`, `solo`, `win` |
| Together let go | each partner who found a word | `finished`, ref `g:<id>`, `coop`, `miss` |
| Race or ghost done | each phone | `finished`, ref `g:<id>`, `versus`, `win` / `loss` / `draw` |
| Live race done | each phone | `together`, ref `g:<id>`, reason `race` |
| Ghost expired | pace-setter | `finished`, ref `g:<id>`, `solo`, `win` |

The author is not paid for making a pane, only through the shared `together` grant when it is finished, so there is no
reason to send empty ones.

**Settling.** The phone that did not end a shared pane reports its own part the next time it sees the finished
document: `useSettle()`, mounted in the lobby, the pane screen and the widget, handles panes finished within the
last 14 days. The kit's once-per-ref guard makes repeats harmless.

### 7.2 Notifications

| Trigger | To | `kind`, title, body | Key | Cleared |
|---|---|---|---|---|
| Pane sent | recipient | `gift`, "{me} made you a pane", "{title}" | kit: `word-sea-glass:mail:<id>` | `markOpened` |
| Pane with a note finished | author | kit's own notice | `word-sea-glass:maildone:<id>` | on opening |
| Pane without a note finished | author | `info`, "{me} finished your pane", "{title}" | `word-sea-glass:done:<id>` | on opening |
| Reply | author | `info`, "{me} wrote back", the reply | `word-sea-glass:reply:<id>` | on opening |
| Together pane laid out | partner | `info`, "{me} laid out a pane for you both", "{theme}, {n} words. Whenever." | `word-sea-glass:g:<id>` | on opening |
| Together finished while the other is away | the other | `info`, "Your pane is finished", "There's something in the leftovers." | `word-sea-glass:gdone:<id>` | on opening |
| Race lobby | partner | `LiveLobby`'s invitation | Live kit | Live kit |
| Ghost ready | partner | `turn`, "{me} set the pace", "{theme}, {n} words." | kit: `word-sea-glass:ghost:<id>` | when raced |
| Hint tossed | recipient | kit's own notice | kit | on opening |

The kit's own keys also end with the recipient's member id; clear them through the kit's calls, not by hand.

Never sent: single finds in a Together pane, progress, times, or anything that begins "you haven't".

### 7.3 Activity feed

Through `milestone`, once per key, only for these:

| Key | When | `feedText` |
|---|---|---|
| `mail:<id>` | made pane finished | "found everything in the pane {author} made" |
| `grid:<id>` | Together pane finished by both | "cleared {theme} together" |
| `sill:<k>` | the 1st, 10th, 25th, 50th, 100th message on the sill, both directions counted | "have {k} messages on the windowsill" |

Message text never appears in the feed.

### 7.4 Stats

Platform stats through `wordMoment` (plays, wins, losses, draws). Module-local, on the lobby and the sill: panes made
each way (from `sill`), pack dots. Solo time is shown on the result and not stored. No leaderboard of who found more
in Together.

---

## 8. Juice and delight

- **Tracing:** the capsule grows under the finger with a faint wet-glass sheen; `wordFx.traceStep` per cell.
- **Find:** the strip frosts from the first letter to the last (220 ms), `sfx.play('match')`, `haptics.light()`. A
  glint crosses it once. Each find in a pane is one scale step higher than the last (`sfx.tone`, C major
  pentatonic from 392 Hz), so a finished pane has played a tune.
- **Partner's find while I watch:** the strip washes in from the edge of the grid like a small wave, softer
  sound, no haptic.
- **Near finish:** one word left and the pane's border begins to breathe, once every 2 s.
- **Finale** (3.4): the notes for the message continue the same scale quietly; the last letter lands with
  `sfx.play('success')`. `celebrate('stars')` for a made pane, `celebrate('hearts')` never by default (the message
  sets the mood), nothing for solo.
- **Author's otter:** reads the message with you. In Together both otters arrive, one from each side.
- **Bad trace:** no buzz, no shake; the trace just dries up. Searching means being wrong often.
- **Glass colours** come from the two member colours at 22 % fill and a 2 px edge, solid for one member and
  dashed for the other, so two similar colours still read apart.
- **Small jokes:** nudging the same word a fifth time: "It's right there. No rush." Making a pane at 2 a.m.: "The
  otter says go to bed after this one."

Sounds respect the app's sound switch; nothing plays before the first touch.

---

## 9. Accessibility and settings

- Everything works by tapping two cells, and by keyboard (arrows and Enter) through `TraceGrid`.
- Finder is always colour **and** pattern **and** `OwnerBadge`; the checklist repeats it in text.
- Screen reader: the grid is the kit's `role="grid"`; each find announces "Ferry, found by you, 5 of 8". The finale
  announces the whole message once, politely, instead of letter by letter.
- Pills and buttons are at least 44 px tall in hit area. Cells are 43 / 38 / 34 px; 34 px is the kit's floor for
  dragging, so the maker's 10 × 10 option says "Smaller letters."
- Large list text raises pills from 14 to 17 px; the list scrolls instead of pushing the grid off screen.
- Text contrast on tinted cells at least 4.5 : 1 in both themes: letters stay `text-ink`; tint sits behind.
- Reduced motion: no wash, frosting or letter-by-letter finale; plain fades of 300 ms or less.
- Calm mode (`useCalmMode`): hides the solo time and the breathing border. Live and ghost races are always timed.
- Settings block (`settings`): **Hide the word list by default**, **Large word list**, then `<WordPrefsSection/>`.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs word-sea-glass` passes with no type errors and no failing unit test.
2. First visit shows the demo; finishing it lights "Hello, you two." and offers **Make one for {partner}**. It does not
   return on a second visit.
3. In the maker, `sun` and `sunset` flag the later row; a 2-letter, an 11-letter and a repeated word each show their
   own message; `Ice cream` counts as 8 letters and appears as "Ice cream" on the solver's list.
4. The room meter matches the kit's limits (12 words; 38 / 48 / 60 letters) and no pane the maker allows ever
   fails with `too-many`, `nested` or `message-does-not-fit`.
5. A typed word that contains a deny-listed string still produces a pane; the same string never appears in filler.
6. **Two phones, Made for You:** A builds 8 words with the message "Meet me by the big window" and a note, and sends.
   B gets one notice, sees title and size only, finds every word, and the message lights up in reading order with its
   spaces and capitals **while A is offline**. B sees the note pending; after A's app opens, B can read it. A sees
   *Finished* and B's reply.
7. Before B finishes: B's stored mail contains neither the message in plain text nor the note; `messageCells` is `[]`.
8. A's screens show only the four statuses. No count or time reaches A before or after.
9. B reloads halfway through a made pane, and opens it on a second device: found words are still there.
10. **Two phones, Together:** both open one pane; a word found by A appears on B within 1 s in A's colour, pattern and
    badge. When both claim the same word at once, exactly one `found` document exists and the loser sees the
    "first" toast.
11. A claims two words offline (dashed), B claims one of them, A reconnects: one is A's, one is B's, none is lost.
12. A closes the app; B finishes the pane; A later sees the words wash in, then the finale, and is paid once. Reloading
    pays nothing more.
13. If one partner found every word of a Together pane, no shared reward is granted.
14. Each of the 30 packs passes `content.test.ts` at all three levels; starting the same pack twice gives a different
    hand or layout.
15. Difficulty: Calm water places words only right and down; Running tide adds the two diagonals; Deep water uses
    all eight.
16. Hidden list: only theme and count are shown; a nudge uncovers one word.
17. Letting go reveals the rest and the message in every mode, and no text says lost or failed.
18. Airplane mode with a cached dictionary: a solo pane can be started, reloaded and finished; a pane can be sent and
    arrives after reconnecting.
19. Unpaired: Solo and lists work; Send, Together and the sill show the invite prompt and no error.
20. 360 × 640, both themes: no horizontal scroll, the 10 × 10 grid and the footer are visible together, no console
    errors. The tap-both-ends path completes a pane without a drag.
21. *(then)* Race: same start on both phones; first claim wins; a guest claim made earlier but arriving within
    600 ms later is corrected; equal counts are a draw on both phones; a dropped partner leads to **Keep it as a
    shared pane** with the claims intact.
22. *(then)* Ghost: a word the ghost reached first cannot be claimed, its place is not shown, and both phones agree on
    the result.

`e2e.play.mjs` covers 6, 7, 10 and 12, plus 21 when built, with screenshots of lobby, maker, pane, finale and sill in
both themes.

---

## 11. Build notes

### 11.1 Manifest

```ts
defineFeature({
  id: 'word-sea-glass', title: 'Sea Glass', icon: '🔎',
  tagline: 'Word search with your words and a hidden message',
  description: 'Build a word search from words only the two of you would get, and hide a message in the leftover letters. '
    + 'Solve one made for you, clear a pane together, or play a themed pack.',
  shelf: 'word', order: 60, keywords: ['word search', 'find words', 'hidden message', 'puzzle', 'gift'],
  models: ['async-turns', 'shared-state', 'coop'],        // add 'versus', 'realtime' with the race
  minutes: [3, 8], soloPlay: 'full', offlineSolo: true, needsPartner: false,
  tags: ['words', 'gift', 'cosy', 'co-op'],
  quickActions: [{ id: 'make', label: 'Make a pane', icon: '✍️', link: link('word-sea-glass', '/make') }],
  load, widget, todayItem, settings,
})
```

### 11.2 Files

| File | Lines | Contents |
|---|---|---|
| `feature.ts`, `index.tsx` | 80 | manifest, routes |
| `logic/pane.ts` | 170 | `LIMITS`, `dealHand`, `fitHand`, `autoSize`, `buildPane`, `parsePane`, `ownStrings`, `messageRoom` |
| `logic/words.ts` | 90 | `checkList`, `splitPaste` |
| `logic/shared.ts` | 100 | `foldFinders`, `mergeProgress`, `outcomeFor`, `planSettle` |
| `logic/race.ts` *(then)* | 90 | `initRace`, `reduceRace`, `raceResult`, `ghostFinders` |
| `data/usePane*.ts` | 190 | solo, mail and shared controllers; pending queue; `useSettle`; housekeeping |
| `ui/PaneBoard.tsx`, `ui/WordChecklist.tsx` | 170 | 3.3 |
| `ui/PaneFinale.tsx`, `ui/GlassPane.tsx` | 180 | 3.4; `GlassPane` is a plain drawing of a pane for the finale, thumbnails, preview and sill |
| `screens/Lobby`, `Packs`, `Maker`, `Lists`, `MailScreen`, `GridScreen`, `Sill` | 520 | section 3 |
| `screens/Race`, `Ghost` *(then)* | 170 | 3.8 |
| `Widget.tsx`, `Settings.tsx` | 60 | 3.10, 9 |
| `content/*.ts` | data | section 6 |

About 1,500 lines for core without content, 260 more for the *then* tier.

The finale needs its own renderer because `TraceGrid disabled` drops the whole grid to 70 % opacity and its
`dimmed` cells have one fixed level.

### 11.3 Pure units that need tests

`checkList` (every state and its order) · `dealHand` and `fitHand` (limits, determinism) · `autoSize` with and without
a message · `buildPane` (own strings exempt from the deny scan; `messageCells` stripped; opening `say` gives cells
whose letters spell the normalised text) · `parsePane` (bad and newer input) · `foldFinders` (precedence) ·
`mergeProgress` · `outcomeFor` · `planSettle` (both contributed, one did, let go, expired, older than 14 days) ·
`reduceRace` (photo finish both ways, clamping, repeated claim, out of range) · `raceResult` · `ghostFinders` (equal
times, words the ghost never found) · content and demo tests.

### 11.4 Risks and assumptions

| Risk or assumption | What to do |
|---|---|
| The word kits | Built. Import `sealBlob` and `openBlob` from `word-duo-kit`; behaviour in this spec wins, adapt the calls |
| `mail-secret` reveal is slower than expected | Nothing to change: the message does not depend on it |
| `TraceGrid` has a `hint` highlight tone; if a one-cell highlight looks wrong | Draw the pulse in `PaneBoard` as an overlay using the kit's pitch |
| Drag conflicts with scrolling on small phones | The kit sets `touch-action: none` on the grid; keep the list above it, never beside it |
| `idb-keyval` unavailable (private window) | Fall back to memory; solo progress is then lost on reload, silently |
| A long session on the lobby re-reads `found` | At most 6 open panes × 12 documents, plus one day of finished ones |

If time runs short, cut in this order: Saved for you · ghost · Claim Race · `todayItem` · gifted hints · large list
option. Never cut: the finale, the note on the back, the offline claim queue.

**Development helper.** In `import.meta.env.DEV` only: `window.__seaGlass = { answers(), solve(i), solveAll() }` acting
on the pane on screen, for `e2e.play.mjs`.

### 11.5 Later

1. My partner's trace shown live in a Together pane (`TraceEcho`).
2. Shaped panes (heart, otter, wave) with blocked cells; needs a kit change.
3. A three-minute sprint through small panes.
4. Suggested words from lists the couple already share, asked for each time and never automatic.
5. A list both partners add to without seeing each other's words until the pane is laid out.
6. Saving a finished pane as a picture.

## 12. Changes after the first draft

- 5.1: `{ private: true }` on every write to `lists` and `progress`; `progress` is kept, read-only, after the finish.
- 7.2, 11.4: kit keys and kit facts checked against the built code.
