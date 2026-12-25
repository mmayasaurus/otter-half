# Sea Yarn — `party-yarn`

Kind: feature · Size: M · Priority: 2 · Depends on: `party-deck-kit`, `party-play-kit`, `party-stage-kit`
Route: `/f/party-yarn` · Folder: `src/features/party-yarn/` · Domain overview: `docs/specs/party/_overview.md`

Two-player models used (overview 3.4): **T** (alternating turns on the platform Match kit) for writing,
**S** (one sealed pair from play-kit) for titles, **B** (shared board) for the bookshelf. Where this file and a
kit's own spec disagree on a call name, the kit wins; the rules, shapes and numbers here still hold. Section
11.4 lists every kit and platform assumption with its fallback, so nothing here blocks on a question.

---

## 1. Summary and fantasy

Two otters pass a strip of paper back and forth, folding it over each time so only the last line shows.
**Sea Yarn** is a story written one line at a time by two people who mostly cannot see what the story is. Each
turn the writer gets a sliver of what came before, two story dice to work in, and room for one or two
sentences. When the last line is in, each partner names the story blind, the paper unfolds, and the result is
bound into a book that lives on the couple's shelf for good.

It is fun for two because neither of you could have written it alone and neither of you knows what you made
until you read it out loud. One line a day is a perfectly good way to play; ten lines in ten minutes on the
sofa is another.

There is no score, no winner and no timer anywhere in this module.

---

## 2. Modes and two-player model

One mode, `classic`. Three things vary per yarn and are fixed when it is started:

| Choice | Values | Default |
|---|---|---|
| Length | 8, 12 or 20 turns (a turn is one written line; the opener is not a turn) | 12 |
| Visibility | `all` whole story · `line` last line only · `words` last five words | `line` |
| Opener | one of three dealt from a genre shelf, a partner's bottle, or a blank page | dealt |

**Writing (model T).** A yarn is one Match kit match. Turns strictly alternate: the partner who starts the
yarn writes turn 1 at once, so starting a yarn always gives you something to do. Length is even, so each
partner writes half the lines and the non-starter lands the ending. Every line is a compare-and-set move.

**Live is the same thing, faster.** There is no separate live session. When both partners have the same yarn
open, the turn changes hands within about a second, the header otter shows the partner as "writing", and a
soft chime marks your turn. Nothing else differs, and either partner can walk away mid-yarn with no penalty.

**Titles (model S).** When the last line is in, each partner proposes a title in a play-kit sealed step. A
partner may read the loose pages as soon as their own title is sealed (so every title is given blind, and
nobody waits on the other to read their own story). When both titles are in they pop together and the two
pick one or stitch them.

**Bookshelf (model B).** Bound books are shared documents either partner can open, stamp or remove.

**Concurrency.** At most `MAX_ACTIVE = 3` yarns in the writing phase per Raft, so there is almost always a
line to add. Told yarns that are waiting for titles do not count.

**When the partner is away** the lobby always offers:

1. **Add your line** to any other yarn where the turn is yours.
2. **Start another yarn** (while fewer than three are being written).
3. **Cork an opener**: write a custom opener bottle that will wash up when a later yarn is started.
4. **Reread the shelf**: open any bound book, stamp a favourite line of your partner's.
5. If a yarn is told and your title is sealed: **read the loose pages** of that story now.

No screen says the partner has not written. A yarn that is with the partner reads "Folded over. It comes
back with the tide."

**Not paired yet** (`usePartner() === null`): opener bottles and browsing the opener shelves work; "Start a
yarn" is wrapped in `PartnerGate`.

**What each partner sees (12 turns, `line` visibility, async):**

| Moment | Partner A (starter) | Partner B |
|---|---|---|
| A starts a yarn | Setup sheet, picks an opener, lands on turn 1: the opener, two dice, a text box | nothing yet |
| A sends line 1 | Fold animation, then the folded view with away actions | Turn notice from the Match kit; lobby row "Your line · turn 2 of 12" |
| B opens it | unchanged | Only A's line 1 (not the opener), two new dice, a text box |
| Turns 3 to 11 | Each sees only the previous line, their own dice, and on one turn a twist card | same |
| B sends line 12 | Lobby row "Needs a title" | Title view straight away: "It's told. Name it before you read it." |
| B seals a title | Bubble waiting on the Sandbar and in the lobby | Loose pages are readable now; "Your title is sealed and floating." |
| A seals a title | Both titles pop; A taps a pick | If online, the same pop; otherwise next time B opens the yarn |
| Both picks are in | The book is bound on whichever phone sees both picks first; summary, rewards, then the book | Same book, same title, own rewards, on next open |

---

## 3. Screens and flows

All screens are built from `@/core/ui` and stage-kit components and render inside `PartyProviders`
(`moduleId: 'party-yarn'`). Routes below are inside the feature.

| Route | Screen |
|---|---|
| `/` | Lobby |
| `/new` | New yarn sheet (over the lobby) |
| `/m/:id` | Yarn screen (view chosen by `viewOf`, section 4.9) |
| `/s/:sid` | Title-session entry from the Sandbar: resolves the yarn and replaces the route with `/m/:id` |
| `/b/:id` | Book (manuscript view) |
| `/b/:id/read` | The same book opened in `ReadAloudBook` |
| `/bottles` | Opener bottles |
| `/go/:blob` | Quick start and Moonpath launch (section 4.13) |

### 3.1 Lobby (`/`)

Purpose: show what is ready for me, then the shelf.

- **Header**: `Screen` title "Sea Yarn", subtitle "A story, one line each." Action menu: "Opener shelves"
  (a `Sheet` with deck-kit `PackShelf` for the openers deck), "Comfort" (`ComfortPanel` in a sheet),
  "How it works" (four lines of rules).
- **Your line** (bucket `my-line`): one `ListRow` per yarn, oldest turn first. Row: a rope glyph with one
  knot per written turn, "Turn 5 of 12", the visibility label, and a chip "Twist" or "Last line" when that
  applies to this turn. Tap opens `/m/:id`. If any exist, the sticky footer button is **Add your line** and
  opens the first row.
- **Needs a title** (bucket `title-me`): yarns that are told where I have not sealed a title, have not
  picked, or can bind. Row text: "It's told. Name it.", "Two titles popped. Pick one." or "Ready to bind."
- **Folded over** (buckets `folded` and `title-floating`): yarns with nothing for me to do. Row text:
  "Folded over. It comes back with the tide." or "Your title is sealed and floating." A told yarn whose
  title I sealed has a secondary action "Read the pages".
- **Start a yarn** button (primary when "Your line" is empty, secondary otherwise). At three yarns in
  writing it is replaced by a `HostLine`: "Three yarns on the line. Plenty to knot." and the away actions.
- **Becalmed** (collapsed row, only if any): yarns in writing untouched for 30 days. They stay playable.
- **Bookshelf**: a grid of stage-kit `KeepsakeTile`s, newest first (`kind: 'book'`, `title`, subtitle
  "12 lines · 3 Mar", preview = first 60 characters of page 1, omitted for a private book). Tap opens
  `/b/:id`. A book bound since my last visit carries a "New" `Badge` until opened. One line under the grid:
  "7 books · 96 lines between you."
- **Opener bottles** row: "Cork an opener" with a count of mine; when `partnerWaiting > 0`, the sublabel is
  "Some are bobbing about for you." (never the text, never a number above "some").

States: *loading* shows cached rows at once (no spinner); the bookshelf shows three `Skeleton` tiles only
before the first cache read. *Empty* (no yarns, no books): `EmptyState` with a yarn-ball glyph, title
"Nothing on the line yet", body "Start a story. Your partner finishes the sentence you didn't know you
started.", action "Start a yarn", and a Barnacle `HostLine` (`barnacle.line('welcome', day.today())`).
*Offline*: everything cached is readable; rows that need the server to act show their normal text and the
action explains itself when tapped (section 3.3). *Error* loading a deck: the kit's own retry row inside the
setup sheet; the lobby never blocks on a deck.

### 3.2 New yarn sheet (`/new`)

A bottom `Sheet` with three steps on one scroll:

1. **Length**: `SegmentedControl` "Short · 8", "Classic · 12", "Long · 20".
2. **What you each see**: three `ChoiceRow` options (`layout: 'stack'`), each with a `sub` line:
   "Last line only" / "The classic fold. Just enough to go on."; "Last five words" / "Chaos. Recommended.";
   "The whole story" / "No fold. A proper collaboration."
3. **Opener**: `FilterChips` (single) with "Any shelf" plus the six genres that are switched on, then three
   candidate cards (`PromptCard`, `size: 'md'`, eyebrow = genre name). A **Shuffle** ghost button deals
   three more (the three unpicked are passed to `deck.skip`). Below them, a fourth option: **Blank page**
   ("No opener. You write the first line cold."). A candidate that is a partner's bottle seen for the first
   time is shown corked: eyebrow "A bottle washed up", text "Start with it, sight unseen?" (section 4.2).
4. A `Switch` "Keep this one quiet" with the note "No feed line, no preview on the shelf. Either of you can
   switch this on later; it stays on."
5. Footer: **Start writing** (disabled until an opener or the blank page is chosen).

The last-used length and visibility are remembered per member (`useMySetting`). On confirm the yarn is
created (section 4.3) and the route is replaced with `/m/:id`.

States: openers deck `loading` shows three skeleton cards; `error` shows the deck's retry plus the blank
page, which always works. Offline: creating a match needs the server; the button shows a toast "No signal.
Starting a yarn needs a connection. Your picks are kept." and the sheet stays open. Zero candidates (every
shelf switched off or fenced): the copy "The shelves are resting. A blank page it is." and only the blank
page.

### 3.3 Yarn screen, view `write` (my turn)

Wrapped in stage-kit `SessionShell` (`title` "Sea Yarn", `step` = this turn − 1 (the kit counts from 0), `steps` = length, both
partners, `partnerState` from section 5.4, menu: "My lines", "Keep this one quiet", "Let it drift").

Top to bottom:

1. **Banner** (only when it applies): "Twist turn" · "One more after this" (turn length − 1) · "Last line.
   Land it." (final turn).
2. **The sliver** in a paper card with a folded top edge (CSS clip-path), labelled by rule:
   - `line`: label "The last line", then the previous line in full.
   - `words`: label "The last five words", then "… " and the words.
   - `all`: label "The story so far", a scrollable column (max 40% of the viewport height, scrolled to the
     end) of the opener and every kept line, each with a 3 px left stripe in its author's colour and the
     author's initial.
   - Turn 1 shows the opener under the label "Your opener" (or, for `words`, its last five words). A blank
     page shows "A blank page. Begin anywhere."
   - If the previous line has not arrived yet (section 4.4), a two-line `Skeleton`.
3. **Twist card** (twist turn only): `PromptCard` with eyebrow "Twist" and the twist text, and the note
   "Work it in however you like."
4. **Dice**: two `DieFace` buttons side by side (64 px, label under each). Tapping toggles "worked in". A
   third, small ghost button "Neither this time" (one per writer per yarn; once used it reads "Free pass
   used" and is disabled).
5. **Text box**: `TextArea` with label "Your line", placeholder "One or two sentences.", a counter
   "0 / 240" that turns `warn` from 220, autosaving a private draft (section 4.5). The keyboard inset is
   respected so the send button stays visible.
6. **Footer**: primary **Fold it over** ("Tie it off" on the final turn). Enabled when the cleaned text is
   2 to 240 characters and a die choice or "Neither" is made.

Sending (section 4.4) shows the button as `loading`; on success a 600 ms fold animation, then view
`folded`. Errors: *offline* → toast "No signal. Your line is tucked away and will be here when you're
back." and the draft stays; *conflict* (the turn was taken on another device) → the screen re-derives and
shows what is true now, with a toast "This turn was already written." *Illegal move* (should not happen)
→ toast "That didn't go through. Try again."

### 3.4 Yarn screen, view `folded` (not my turn)

The same shell. A folded paper strip with the rope progress ("7 of 12 knots"), the last line **I** wrote
shown for five seconds after sending and then tucked away, and a stage-kit `WaitingPanel` with headline
"Folded over. It comes back with the tide." and actions from section 2 (only those available). When the
partner is in this yarn the headline becomes "Folded over. The pen is moving." and the view flips to `write`
by itself when their line lands, with `sfx.play('notify')` and `haptics.light()`.

### 3.5 Yarn screen, view `title` (told, my title not sealed)

Headline "It's told." Body "Name it before you read it. Your partner is doing the same." A `TextField`
"Your title" (2 to 40 characters, placeholder "The Night the Kettle Lied"), stage-kit `SealButton`, and a
ghost button "You name it" (seals a skip). Under it, three facts as chips: "12 lines", the visibility rule,
the genre. Offline or title session not yet created: the field is disabled with "Titles open when you're
back online."

### 3.6 Yarn screen, views `pages`, `vote`, `binding`

- **`pages`** (my title sealed, partner's not): `SealedBubble` (`state: 'mine'`) with "Your title is sealed
  and floating.", a primary button **Read the pages** (opens `ReadAloudBook` with the working title "Untitled,
  for now" and no save action), "Change my title" while `canUnseal`, and the away actions. If the yarn has
  been told for 72 hours, a secondary button **Bind it now** appears (section 4.8).
- **`vote`** (both sealed): stage-kit `RevealStage` pops the two titles side by side (verdict `'twin'` when
  they match after normalising, else `'none'`; caption "Two titles. One spine."). Under it, three large
  buttons: the starter's title, the other title, and "Stitch them: *A, or B*" showing the stitched result.
  My pick is highlighted and can be changed until the book is bound. When only one title was proposed, or
  the two are twins, there is no vote: the view goes straight to `binding`.
- **`binding`**: a short "Binding…" state while this phone creates the book (section 4.8). On success:
  stage-kit `SummaryCard` (title = the book's title, lines "12 lines, 2 authors, 1 twist.", the rewards from
  `useFinishReceipt`, primary "Read it aloud", secondary "Back to the shelf"). Offline: "Binding needs a
  connection. The pages are safe." with the pages still readable.

### 3.7 Book (`/b/:id`) and reading (`/b/:id/read`)

**Manuscript view.** `Screen` with the title in `font-display`, a byline with both otters
(`PartnerOtter`, 32 px) and the date, and the line "Was called: *A* · *B*" when two different titles were
proposed. Then the story as a single scrolling column, one block per page:

- a left margin (56 px) holding the two dice for that line at 24 px, the worked-in one(s) filled
  (`primary-soft`) and the other outlined, or a small feather for the opener;
- the text, with the author's stripe and initial; the twist turn carries a small "Twist" tag that expands
  to the twist text on tap;
- a stamp badge on a stamped line.

Tapping one of my partner's lines opens stage-kit `StampTray`; choosing gives the stamp (section 4.10).
Footer: primary **Read it aloud**. Menu: "Remove this book" (confirm: "Take this book off the shelf for
both of you? This can't be undone.").

**Reading.** `ReadAloudBook` with `title`, `pages` (section 4.11), `startPage: 0`, `onClose` → back to the
manuscript, `onSave` omitted (a bound book is already saved) and, before the cover, a one-time prompt
sheet chosen by seed from the read-aloud lines in 6.4 ("Take a page each. Narrator voices encouraged.").

States: unknown id → `EmptyState` "That book isn't on the shelf." with a button to the lobby. A yarn that is
not bound yet opened at `/b/:id` redirects to `/m/:id`.

### 3.8 My lines (sheet from the yarn menu) and Let it drift

- **My lines**: lists only lines I wrote in this yarn ("Turn 3" and the text). Each has **Lift out**
  (confirm: "Lift this line out of the story? It can't be put back."). Available until the book is bound.
- **Keep this one quiet**: one-way switch (confirm: "Quiet stays on for this yarn.").
- **Let it drift**: either partner, any time before binding (confirm: "Let this yarn drift off? It leaves
  the line for both of you."). Afterwards both phones show view `drifted`: "This yarn drifted off." and a
  button to the lobby. The copy never says who did it.

### 3.9 Opener bottles (`/bottles`)

The list of `useCustomCards('party-yarn.openers').mine` with deck-kit `BottleEditor`
(`slot = bottleSlot('party-yarn.openers')`) for adding and editing. Empty state: "Cork a first line for a
story you haven't started yet." A footer note: "Bottles wash up when either of you starts a yarn."

---

## 4. Rules and mechanics

### 4.1 Constants (`config.ts`)

| Constant | Value |
|---|---|
| `LENGTHS` | `[8, 12, 20]` (UI choices); `clampLength(n)` = even number in 4…20 (odd rounds up) for launches |
| `LINE_MIN`, `LINE_MAX` | 2, 240 code points after cleaning |
| `TITLE_MIN`, `TITLE_MAX` | 2, 40 code points after cleaning |
| `MAX_ACTIVE` | 3 yarns in writing (becalmed yarns do not count) |
| `CANDIDATES` | 3 opener candidates per deal |
| `FREE_PASSES` | 1 "neither" per writer per yarn |
| `SOLO_BIND_MS` | 72 hours after the yarn is told |
| `BECALMED_DAYS` | 30 days since the last line |
| `LINE_REWARDS_PER_DAY` | 4 (4 × quick tier = the standard tier's Shells) |
| `FLUSH_WAIT_MS` | 8,000: how long a send waits for its line document to be confirmed |
| `STALE_DAYS` | 365: passed to the Match kit as `staleDays`, so a becalmed yarn stays playable for a year |

### 4.2 Decks and dealing

Three decks are defined with deck-kit (`deck.ts`), so pack toggles, fences, the heat cap and never-repeat
dealing all apply without module code:

| Deck id | Payload | Packs | Used how |
|---|---|---|---|
| `party-yarn.openers` | `{ text: string; genre: Genre }` | six `core` packs, one per genre (pack id = genre id) | `deal(3, filter)` in the setup sheet; bottles enabled |
| `party-yarn.twists` | `{ text: string }` | one pack `twists` (40), `ceremony: false` | `deal(1)` when a yarn is created |
| `party-yarn.dice` | `{ label: string; glyph: DieGlyph }` | one pack `dice` (60), `ceremony: false` | never dealt; `useResolved` over all 60 ids gives the currently allowed dice |

`Genre = 'cozy-mystery' | 'seaside-caper' | 'tall-tale' | 'gentle-spooky' | 'rom-com' | 'science-fantasy'`.

**Opener candidates.** Filter: `{ packs: genre ? [genre] : undefined, include: { wildcards: false } }`.
The three returned cards are shown; on pick or shuffle, every unpicked candidate is passed to
`deck.skip(id)` so it returns later in the tide. `deal` may return fewer than three; show what came.

**Bottles as openers.** A dealt candidate with `source: 'custom'`:
- written by me → shown with its text and the eyebrow "Your bottle";
- written by my partner and `again !== true` → shown **corked** (text hidden). Picking it starts the yarn
  with that text; only then does the text show, signed "From {name}";
- written by my partner and already seen once → shown with its text and "From {name}".

The opener deck's `custom.fromCustom` is `(c) => ({ id: c.id, depth: 1, heat: 0, text: c.text, genre:
'tall-tale' })`; the stored opener records `genre: 'bottle'` and `by: c.authorId` instead.

**Dice for a yarn** (`pickDice(allowedIds, seed, length)`, pure): sort `allowedIds`, shuffle with
`rng(seed).fork('dice')`, take the first `2 × length` (if fewer are allowed, repeat the shuffled list). The
ids are stored in the yarn's config, so both phones always show the same dice. Turn `t` (1-based) uses
`dice[2(t−1)]` and `dice[2(t−1)+1]`. No die repeats within a yarn (40 needed at most, 60 exist).

**Twist for a yarn.** `twistTurnOf(length, seed) = length / 2 + (hash32(seed) % 2)`: the twist lands on the
last turn of the first half or the first turn of the second, so it falls to either partner. The twist card's
text is snapshotted in config.

**Late fences.** Dice and the twist are rendered through `useResolved`. A die that comes back `resting`
is drawn as the **wild die** (a star, label "Anything") and counts as worked in when tapped. A resting twist
is replaced by the text "Something changes that nobody saw coming." Openers are filtered when dealt; an
opener already built upon is not rewritten by a later fence (either partner can let the yarn drift).

### 4.3 Creating a yarn

1. Guard: fewer than `MAX_ACTIVE` yarns in writing, not counting becalmed ones (two phones creating at the
   same instant may briefly
   make four; nothing breaks, the lobby lists them all).
2. `seed = newId()`.
3. Opener: the picked candidate (`{ id, text, genre | 'bottle', by? }`) or `null` for a blank page.
4. `dice = pickDice(allowedDieIds, seed, length)`; twist = `(await twistDeck.deal(1))[0]` or the fallback
   text with id `'fallback'` if the deal is empty.
5. Create the match with `useMatches(game).create({ vs: 'partner', first: 'me', config })` and the `YarnConfig`
   of section 5.1. It resolves with the match id, or `null` with a friendly `error` (offline, unpaired): show
   the toast of 3.2 and keep the sheet open. No turn notice goes out, because the first turn is mine.
6. If "Keep this one quiet" is on: `db.merge('party-yarn.meta', matchId, { quiet: true })`.
7. Save `{ length, vis }` as my defaults. Replace the route with `/m/:id`.

### 4.4 Taking a turn

Whose turn: turn `t = state.n + 1`; odd turns belong to the starter, even turns to the other partner
(`authorOf(t, cfg)`).

**Cleaning** (`cleanLine(raw)`): strip control characters, turn newlines and tabs into spaces, collapse
runs of whitespace, trim. Length is counted in code points (`Array.from(s).length`). Text is plain: no
markup, no links, no formatting; it is always rendered as a text node.

**Sending**, in this order:

1. Offline (`useConnection().online === false`): keep the draft, show the offline toast, stop.
2. `db.set('party-yarn.lines', lineId(matchId, t), { m: matchId, t, by: me.id, text, claim, at: now() })`.
3. `await` the first of `db.flush()` and a `FLUSH_WAIT_MS` timer, so the line reaches the server before the turn
   changes hands. `flush` never settles while the phone is offline, which is why the timer is required. If the
   timer wins, stop with the offline toast; the view is now `sending` and the recovery below finishes the job.
4. `const ok = await play({ t: 'line', claim, len })` (`useMatch(game, id).play`, compare-and-set). It resolves
   `true` or `false` and never rejects; the reason for a `false` is a sentence in `useMatch().message`.
5. On success: delete my draft, run the line reward (section 7.1), play the fold.

Recovery: when step 4 resolves `false`, look at the match, not at the message. If `state.n >= t` the turn is done
(possibly from my other device) and the view re-derives. Otherwise the line document already exists, so the view
is `sending`: whenever the yarn screen mounts, or the connection returns, and it is my turn and my line document
for this turn exists, steps 3 and 4 run again with no further input. If a retry fails while online and it is
still my turn, put the text and claim back into the draft, delete the line document and return to `write` with
the toast "That didn't go through. Try again." Local checks (length, claim, free pass) run before step 2, so an
illegal move cannot normally happen.

**A line document counts only when `state.n >= its turn`.** A line document for a later turn is a send in
progress and is ignored by every reader. If `state.n >= t` but the document for turn `t` has not arrived
yet, readers show a skeleton; after `db.load` has resolved, a missing document is treated as lifted.

**Dice claim** (`claim`): `'a'` first die, `'b'` second, `'ab'` both, `'n'` neither. It is an honour
system: nothing checks the text. `'n'` is legal once per writer per yarn; the game rules reject a second.

**The sliver** (`sliver(pages, vis)`, pure; `pages` = opener plus kept lines before this turn, in order):

- `prev` = the last entry of `pages`, or nothing on a blank page with no kept lines.
- `line` → `{ kind: 'line', text: prev.text }`.
- `words` → split `prev.text` on whitespace; if more than five tokens, `{ kind: 'words', text: last five
  joined by spaces, clipped: true }`, else the whole text with `clipped: false`. Punctuation stays attached
  to its word.
- `all` → `{ kind: 'all', pages }`.
- A lifted line is not in `pages`, so the sliver falls back to the line before it (then the opener).

Under `line` and `words` a writer does not see earlier lines, including their own, except through the
"My lines" sheet. This is the honour system of PLATFORM section 7: the data is shared, the screen does not
show it.

### 4.5 Drafts

While typing, the text and die choice are saved (debounced 800 ms) to my **private** document
`party-yarn.drafts/<matchId>.<me>` as `{ t, text, claim }`. It is restored when the turn is reopened on any
of my devices, ignored if `t` is not the current turn, and deleted after a successful send.

### 4.6 Lifting a line

The author of a line may lift it at any time before the book is bound:
`db.merge('party-yarn.lines', lineId, { text: null, lifted: now() })`. It is a plain write and works
offline. A lifted line: disappears from slivers and from the loose pages, is left out of the book, cannot
be restored, and still counts as a taken turn (the yarn does not get longer). The lobby and the book never
say that a line was lifted or by whom; the book simply has fewer pages.

### 4.7 Telling: the title step

A yarn is **told** when `state.n === length`. The title session is a play-kit session with one step:

```ts
createSession({ id: titleSessionId(matchId, cfg), moduleId: 'party-yarn', mode: 'title', pace: 'async',
  reveal: 'per-step', config: { v: 1, matchId }, steps: [{ matchId }], quiet: isQuiet(meta) })
```

`titleSessionId` is `'yt.' + matchId`, or `handoffSessionId(cfg.launch)` for a launched yarn (section
4.13). The fixed id makes creation create-if-absent: the phone that sends the last line creates it, and any
phone that opens a told yarn without one creates it too.

- `useSealedStep<{ text: string }>(sid, 0)`: `seal({ text: cleanTitle(raw) })` or `seal(null)` ("You name
  it"). `unseal()` is offered as "Change my title" while `canUnseal`.
- **Reading before the pop.** Once *my* step is sealed I may open the loose pages. The partner's title
  stays locked until they seal theirs.
- If `createSession` rejects with `bank-full` (I already have three titles floating in this module), the
  title view says "Three titles are already floating. This one can wait its turn." with the away actions.

**Picks.** After the pop each partner picks with
`db.merge('party-yarn.meta', matchId, { picks: { [me.id]: 'a' | 'b' | 'stitch' } })` where `a` is the
starter's title and `b` the other partner's. Picks are visible to both at once and can be changed until
binding.

**The title** (`resolveTitle(i)`, pure). `pa`, `pb` are the cleaned proposals or `null`:

| Case | Title | `titleFrom` |
|---|---|---|
| both `null` | `fallbackTitle`: "The {Die 1} and the {Die 2}" from the labels of turn 1's dice, capitalised | `dice` |
| exactly one proposal | that proposal | `only` |
| `normalizeGuess(pa) === normalizeGuess(pb)` | `pa` | `twin` |
| every pick present is `a` | `pa` | `a` |
| every pick present is `b` | `pb` | `b` |
| anything else (a `stitch`, two different picks, or no pick) | `pa + ', or ' + pb` | `stitch` |

### 4.8 Binding the book

`canBind(i, now)` (pure) is true when the yarn is told, no book exists, and one of:

- **Together**: the title step is revealed and the title needs no vote (`only`, `twin`, `dice`) or both
  picks are present. The phone that casts the deciding pick or seal binds at once; the other phone, on
  seeing the same condition with no book after 3 seconds, tries too.
- **Solo**: `now − toldAt >= SOLO_BIND_MS`, I have sealed my step, and (if the step is revealed) I have
  picked. Shown as the button "Bind it now". The partner's missing proposal counts as `null` and a missing
  pick is simply absent.

If the yarn has no kept line at all, it cannot be bound: the view offers only "Let it drift".

**Load before binding.** The book replaces the line documents, so a phone must never bind from an incomplete
cache. Before `buildBook`, `await db.load('party-yarn.lines')` while online; every turn from 1 to `length` must then
have a document (with text or lifted). If one is still missing, stay subscribed and look again after 3 seconds
(`db.load` is memoised, so calling it twice does nothing); only a document still missing then is treated as lifted.

Binding is one compare-and-set create, so exactly one phone wins and both end with the same book:

```ts
await db.set('party-yarn.books', matchId, buildBook(...), { ifRev: 0 });
```

`ConflictError` means the other phone bound it: read the book and carry on. `OfflineError`: stay in the
`binding` view's offline state. `buildBook` (pure) snapshots everything a reader needs (section 5.2), so
the book never depends on line documents, the match or the title session again.

After a book exists, on any phone: run the book finish (section 7.1) once; `markWatched()` on the title
step; if my title step is still unsealed (solo bind by my partner), seal a skip silently so the session
leaves the Sandbar stack; then, once the book document is confirmed (`rev > 0`), delete my own line documents and
draft for that yarn. Before deleting, honour a lift that raced the binding (made offline, for example): if one of
my line documents is lifted but its turn is still in `book.pages`, remove that page with `db.update`. If no authored
page would be left, remove the book instead (4.12).

### 4.9 Views and lobby buckets (pure, `logic/flow.ts`)

`phaseOf`: `drifted` if `meta.drifted` or `state.drifted`; else `bound` if a book exists; else `told` if
`n === length`; else `writing`. A removed book also sets `meta.drifted` (4.12), so its yarn never returns to `told`.

`viewOf` for the yarn screen, first match wins:

| Condition | View |
|---|---|
| phase `drifted` | `drifted` |
| phase `bound` | redirect to `/b/:id` (a just-bound yarn shows the summary card first) |
| writing, my turn, my line document for this turn exists | `sending` |
| writing, my turn | `write` |
| writing, not my turn | `folded` |
| told, my title step not sealed | `title` |
| told, `canBind` together | `binding` |
| told, step revealed, a vote is needed | `vote` |
| told otherwise | `pages` |

`bucketOf` for the lobby: `my-line` (view `write` or `sending`), `title-me` (view `title`, or `vote` without
my pick, or solo bind available), `title-floating` (other told), `folded`, `becalmed` (writing and
`now − lastAt > 30 days`; listed there instead of its other bucket), hidden (bound, drifted).

### 4.10 Stamps on the shelf

In the manuscript view either partner may stamp **one** of their partner's lines per book:
`giveStamp(partner.id, kind, { moduleId: 'party-yarn', label: clip(lineText, 60), roundKey: bookId,
quiet: book.quiet })`, then `db.merge('party-yarn.books', bookId, { stamps: { [me.id]: { turn, kind } } })`.
Stamping another line replaces the first (same `roundKey`). Tapping my current stamp offers "Take it back"
(`removeStamp(bookId)` and merge `null`). The opener and my own lines cannot be stamped.

### 4.11 Pages for `ReadAloudBook`

`toBookPages(book, members)`: one page per `book.pages` entry, in order. `by` is the author as `Who`
(omitted for a house opener; the bottle author for a bottle opener). `highlights`: for each claimed die of
that line whose label occurs in the text, `{ word: label, by: author }` (the kit skips words it cannot
find). Dice icons themselves are shown in the manuscript margin; see 11.4 row S1 for the optional per-page
aside.

### 4.12 Drifting, quiet, removal

- **Drift**: `db.merge('party-yarn.meta', matchId, { drifted: now() })`. Either partner, before binding.
  The flag alone hides the yarn on both phones. To close the match and clear its turn notice, the phone whose
  turn it is plays `{ t: 'drift' }`: at once if that partner let it drift, otherwise the next time that phone
  sees the flag on an active match. **Never use the kit's `resign`**: it sends the partner a notice naming who
  called the game off. Each phone deletes its own line documents and draft for a drifted yarn, and on lobby mount
  its own line documents whose match no longer exists. No reward and no feed line; this module sends no
  notification (the kit's own nameless closing notice is listed in 7.2).
- **Quiet**: `meta.quiet === true`. Can be switched on by either partner before binding and never off.
  Effects: the title session is created `quiet` (or, if it already exists, the flag is carried by the
  `Finishable` only), `finishPlay` targets pass `quiet: true` (no feed line, generic notice text), the
  keepsake has no text preview, stamp labels are generic. The Match kit's own turn notice names only the
  game and never contains story text, quiet or not.
- **Removing a book**: either partner, after a confirm: one `db.batch` that merges `{ drifted: now() }` into
  `party-yarn.meta/<id>` and deletes `party-yarn.books/<id>`, then `removeKeepsake('k.' + id)`. The flag is what
  keeps the finished match hidden; without it the yarn would show up again asking for a title. `useBind` checks
  the flag, so a removed book is never bound a second time.

### 4.13 Quick start and Moonpath launch

`usePartyEntry()` is read at the App root before routing. Unknown `mode` means `classic`.

| Entry | Behaviour |
|---|---|
| `rounds` absent or 1, no launch ("Add a line") | Open the oldest yarn in `my-line`. If none and fewer than three are in writing: create a 12-turn `line` yarn with one dealt opener (`deal(1)`, blank page if empty) and open turn 1. Otherwise show the lobby. |
| `rounds >= 2`, no launch | Create a yarn of `clampLength(rounds)` turns the same way and open turn 1. |
| launch (Moonpath) | `ensureHandoffSession(launch, make)` where `make` (run only by the dealer) creates a yarn of `clampLength(launch.rounds ?? 6)` turns with `vis: 'line'`, a dealt opener and `cfg.launch = { playlistId, stepIndex, returnTo }`, and returns the title session init of 4.7 with that `matchId`. Both phones read `config.matchId` from the session and go to `/m/:id`. The book finish passes `launch` in its target, so the handoff result is written; the summary card's primary button becomes "Back to your evening" and calls `leaveTo(returnTo)`. Offline: offer "Skip this stage". |

### 4.14 Edge cases

- **Two devices, one member**: the second send gets `ConflictError` and re-derives (4.4).
- **Previous line lifted while I am writing**: the sliver updates live; my draft is untouched.
- **Every earlier line lifted and no opener**: the sliver is the blank-page text.
- **Both dice resting**: two wild dice; any tap is fine.
- **Twist turn equals the final turn**: cannot happen (`length >= 4` puts the twist at turn 2 or 3 at the
  latest for length 4, and the final turn is 4).
- **Partner unpairs or the Raft has one member**: existing yarns stay readable; writing actions are gated.
- **Title session archived by play-kit after 30 untouched days**: the yarn stays told; the solo bind is
  available to whoever sealed, and a partner who never sealed sees the `title` view recreate the session.
- **A book whose title trips play-kit's copy check** is never a problem: the title is not placed in any
  text this module sends through `checkCopy` (section 7.3).

---

## 5. Data model

### 5.1 Match kit documents (`party-yarn.matches`, written only by the kit)

```ts
type Vis = 'all' | 'line' | 'words';
type Claim = 'a' | 'b' | 'ab' | 'n';

interface YarnConfig {
  v: 1;
  starter: MemberId;
  length: number;                       // even, 4..20
  vis: Vis;
  seed: string;
  opener: null | { id: string; text: string; genre: Genre | 'bottle'; by?: MemberId };
  dice: string[];                       // 2 * length die ids in turn order
  twist: { id: string; text: string; turn: number };
  launch?: { playlistId: string; stepIndex: number; returnTo: string };
}
interface YarnState {
  v: 1;
  length: number; starterSeat: 0 | 1;   // copied at setup so turn() needs nothing else
  n: number;                            // lines written, 0..length
  claims: Claim[];                      // index t-1
  ats: number[];                        // server ms of each line, index t-1
  drifted?: true;                       // closed by a drift move (4.12)
}
type YarnMove = { t: 'line'; claim: Claim; len: number } | { t: 'drift' };

export const game = defineGame<YarnState, YarnMove, YarnConfig>({
  id: 'party-yarn', name: 'Sea Yarn', icon: '🧶', coop: true,
  staleDays: 365, historyLimit: 4,
  rewards: false, feed: false, stats: false,      // finishPlay is the only payer, poster and counter
  setup: ({ players, config }) => ({ v: 1, length: config.length,
    starterSeat: players[0] === config.starter ? 0 : 1, n: 0, claims: [], ats: [] }),
  turn: (s) => (s.drifted || s.n >= s.length ? null : s.n % 2 === 0 ? s.starterSeat : (1 - s.starterSeat) as 0 | 1),
  move: (s, m, seat, { now }) => applyMove(s, m, seat, now),     // drift, or applyLine; throws IllegalMove
  result: (s) => (s.drifted ? { winner: 'nobody', reason: 'drifted' }
    : s.n >= s.length ? { winner: 'both', reason: 'told' } : null),
  summary: (s) => (s.n >= s.length ? 'Told' : `Line ${s.n} of ${s.length}`),
});
```

`applyLine` rejects (`IllegalMove`): wrong seat, `n >= length`, `len` outside 2…240, an unknown claim, or
`'n'` when the same seat already has an `'n'` among its earlier turns. A `drift` move sets `drifted: true` and is
legal for the seat whose turn it is. There is no `ai`.

Why the options matter (checked against `src/core/match`):

- `coop: true` with winner `'both'`: a finished yarn is announced as "You two finished Sea Yarn!". With a
  `'draw'` the kit would say the story "ended in a tie" and record a head-to-head draw.
- `rewards: false`, `feed: false`, `stats: false`: the kit pays nothing, posts nothing and records nothing, so
  `finishPlay` is the only payer and counter. A drift ends through the `drift` move, never through `resign`.
- `keepFinished` stays at its default of 40: the kit's clean-up only removes yarns with 40 newer finished ones,
  long after their book is bound, and nothing here reads a match once its book exists.
- `staleDays: 365`: at the default of 21 the kit would abandon a slow yarn and delete it a week later.

Story text is deliberately **not** in the match: it lives in line documents so an author can truly remove
their own words (4.6) and so the match stays tiny.

### 5.2 Documents owned by this module

```ts
// party-yarn.lines — id `${matchId}.${pad2(turn)}`; shared; written only by the line's author
interface LineDoc { m: string; t: number; by: MemberId; text: string | null; claim: Claim; at: number;
  lifted?: number }

// party-yarn.drafts — id `${matchId}.${memberId}`; PRIVATE to its author ({ private: true })
interface DraftDoc { t: number; text: string; claim?: Claim }

// party-yarn.meta — id matchId; shared; small per-yarn flags, merge-patched by either partner
interface MetaDoc { quiet?: true; drifted?: number;
  picks?: Record<MemberId, 'a' | 'b' | 'stitch'> }

// party-yarn.books — id matchId; shared; created once with compare-and-set, then only `stamps` is patched
interface BookDoc {
  v: 1; title: string;                                  // up to 84 code points when stitched
  titleFrom: 'a' | 'b' | 'stitch' | 'twin' | 'only' | 'dice';
  proposals: Record<MemberId, string | null>;
  seats: [MemberId, MemberId]; starter: MemberId;
  length: number; vis: Vis; genre: Genre | 'bottle' | 'blank';
  pages: BookPage[];                                    // opener first (if any), then kept lines
  twist: { text: string; turn: number };
  toldAt: number; boundAt: number; boundBy: MemberId;
  quiet?: true;
  launch?: YarnConfig['launch'];
  stamps?: Record<MemberId, { turn: number; kind: 'funniest' | 'sweetest' | 'unhinged' } | null>;
}
interface BookPage { turn: number;                      // 0 = opener
  by: MemberId | null;                                  // null = house opener
  text: string; at?: number;
  dice?: [string, string]; claim?: Claim }
```

Size: a 20-turn book is at most about 12 KB (typical 3 to 5 KB), far under the 64 KB document limit. A
couple writing one book a week adds about 250 KB a year.

Kit documents touched through kit calls only: `party-play-kit.sessions` and `.entries` (the title step;
entries are **sealed** until both partners have written theirs), `.finishes`, `.keepsakes`, `.stamps`;
`party-deck-kit.seen`, `.cycles`, `.marks`, `.custom` (deck `party-yarn.openers`), fences and consent.

Device settings: `useMySetting('party-yarn.defaults', { length: 12, vis: 'line' })`,
`useMySetting('party-yarn.shelfSeen', 0)` (server ms of my last shelf visit, for the "New" badge).

### 5.3 Compare-and-set

| Write | Why |
|---|---|
| Every line move (inside the Match kit) | exactly one writer per turn |
| `db.set('party-yarn.books', id, book, { ifRev: 0 })` | exactly one bound book per yarn |
| Title session creation at a fixed id (inside play-kit) | one title session per yarn |

Everything else (line documents, lifts, drafts, picks, quiet, drift, stamps) is a plain optimistic write and
works offline. Per-member keys inside `picks` and `stamps` mean the two phones never overwrite each other.

### 5.4 Ephemeral channel traffic

Channel `party-yarn.m.<matchId>`, best effort, never needed for correctness:

```ts
type YarnMsg = { t: 'here'; view: string }            // on view change and every 10 s while the yarn is open
             | { t: 'typing' };                       // at most every 3 s while the text box changes
```

`partnerState` for `SessionShell`: `'thinking'` when a `typing` arrived in the last 6 seconds; else `'here'`
when a `here` arrived in the last 25 seconds; else `'away'`. Away is a sleeping otter, never text about the
partner. Platform presence carries only "on the Sandbar · Sea Yarn"; no turn, text or title goes into
presence or the channel.

---

## 6. Content needed

All freshly written, bundled as typed arrays, lazily imported per pack. Ids are `<prefix>-<4 digits>`,
never reused. Every card carries deck-kit tags; `content.test.ts` lints every file.

### 6.1 Openers: 100 (`content/openers.<genre>.ts`, ids `yo-0001`…)

One sentence, at most 120 characters, that begs for a second: a situation already in motion, a specific
odd detail, no resolution. Invented people and places only; no real people, brands or existing fictional
characters. Past tense, third person or a loose "we". Tags: `depth: 1`; `heat: 0` (`rom-com` may use
`heat: 1`); `category` = genre; one or two `mood`s; `topics` only where a fenced subject is truly present
(aim for fewer than five in the whole deck). Spooky is cosy-spooky: no gore, no death of a named
character, no grief.

| Genre (pack id · title) | Count | Tone |
|---|---|---|
| `cozy-mystery` · Cozy Mystery | 17 | small stakes, nosy neighbours, missing jam |
| `seaside-caper` · Seaside Caper | 17 | plans that are already going sideways |
| `tall-tale` · Tall Tale | 17 | confident, impossible, told with a straight face |
| `gentle-spooky` · Gentle Spooky | 17 | polite ghosts, fog with opinions |
| `rom-com` · Romance-Comedy | 16 | meet-awkwards, gender-neutral names, no wedding assumptions |
| `science-fantasy` · Science Fantasy | 16 | bureaucratic moons, sentient kettles |

Examples:

1. *cozy-mystery* — "The jam had gone missing every summer since 1974, but this year the thief left a thank-you note."
2. *cozy-mystery* — "Nobody at the Tuesday knitting circle would admit to moving the lighthouse key."
3. *seaside-caper* — "The plan was simple: borrow the mayor's pedalo, be back before the tide, and tell no one."
4. *seaside-caper* — "Three gulls, one stolen sandwich, and a getaway that depended entirely on the wind."
5. *tall-tale* — "Old Marrow the ferry pilot once out-stared a storm, and the storm has been polite to the harbour ever since."
6. *gentle-spooky* — "Every night at ten past nine the fog knocked twice and waited to be let in."
7. *gentle-spooky* — "The ghost in room four only ever wanted one thing, and tonight a guest finally asked what it was."
8. *rom-com* — "They had both reached for the last almond croissant, and neither of them was the type to let go."
9. *science-fantasy* — "The moon had filed a formal complaint, and somebody on the night shift had to answer it."
10. *science-fantasy* — "On the ninth day of the voyage the ship's kettle became self-aware and asked for a window seat."

### 6.2 Story dice: 60 (`content/dice.ts`, ids `yd-0001`…)

```ts
type DieGlyph = { d: string[] }           // SVG path data on a 24 × 24 grid, stroke only, drawn in code
              | { lucide: string };       // or the name of a bundled lucide-react icon
interface DieCard { id: string; label: string; glyph: DieGlyph; depth: 1; heat: 0; topics?: Topic[] }
```

A label is one concrete, drawable, everyday noun in lower case, unique in the set, with no brand, no
weapon and no drink. At least the 20 sea-and-shore dice are hand-drawn paths (two to five strokes each, in
the app's chunky rounded line style); the rest may map to bundled lucide icons. All are rendered by
`DieFace` (rounded square, 2 px stroke in `currentColor`, corner pips) so they read as one set.

The full label set: *sea and shore* — lantern, anchor, lighthouse, rowboat, crab, gull, shell, wave,
octopus, fish, spyglass, compass, treasure chest, rope, bucket, driftwood, starfish, sail, buoy, net;
*household* — teapot, key, umbrella, ladder, clock, candle, mirror, door, spoon, sock, boot, hat, glasses,
envelope, scissors, bell, cake, egg, cheese, bicycle; *wild and odd* — moon, cloud, lightning, snowflake,
mushroom, cactus, feather, frog, cat, bone, crown, magnet, rocket, robot, violin, kite, balloon, map,
hourglass, tent.

Topic tags: none of the 60 need one today; the field exists so a later die can be fenced.

### 6.3 Twist cards: 40 (`content/twists.ts`, ids `yt-0001`…)

An event or a rule that the next line has to absorb, at most 90 characters, in the present tense, with no
character names (the writer cannot see who is in the story). Tags: `depth: 1`, `heat: 0`, one `mood`.
Roughly: 14 reversals, 10 arrivals and discoveries, 8 weather and world, 8 changes of manner.

Examples:

1. "Someone changes their mind."
2. "It starts to rain indoors."
3. "A door that was always locked is standing open."
4. "An animal turns out to know more than it let on."
5. "From here on, everyone has to whisper."
6. "The thing they were looking for turns out to be very small."
7. "A stranger arrives carrying exactly the wrong thing."
8. "Time skips. It is now the following Tuesday."
9. "Two characters swap something without noticing."
10. "Something that was lost floats back in."

### 6.4 Small banks (`content/lines.ts`)

- **Folded lines** (8): shown after sending. "Folded over. Only the last line shows." · "Tucked. They get
  the tail end." · "Sent down the line."
- **Read-aloud prompts** (8): "Take a page each. Narrator voices encouraged." · "Read it like the shipping
  forecast." · "Whoever wrote the fewest vowels reads first. Nobody will check."
- **Last-line nudges** (4): "Last line. Land it." · "Tie it off however you like."
- **How it works** (4 fixed lines): "Take turns. One or two sentences each." · "You only see a sliver of
  what came before." · "Two dice each turn. Work one in, or use your one free pass." · "When it's told,
  name it blind, then read it together."

All pass `checkCopy` (unit-tested).

### 6.5 Bottles

Opener bottles use the existing `BOTTLE_SLOTS` row `party-yarn.openers` (label "A story opener", hint "One
sentence that begs for a second.", 140 characters). They are stored and mixed in by deck-kit at its usual
rate of about one dealt card in eight while any are waiting.

### 6.6 Content tests (`content/content.test.ts`)

- `lintDeck` is clean for openers (`textOf: c => c.text`), twists and dice (`textOf: c => c.label`).
- Exactly 100 openers with the per-genre counts above; 60 dice with unique labels and ids; 40 twists.
- Every opener is one sentence of at most 120 characters; every twist at most 90.
- Every `{ lucide }` glyph names an export that exists in `lucide-react`; every `{ d }` glyph has 1 to 6
  non-empty paths.
- No small-bank line trips `checkCopy`.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

### 7.1 Rewards (only through `finishPlay`)

**Per line: quick tier, up to four a day.** After each of my lines is accepted, and again on every lobby
mount (so a crash between move and reward heals):

```ts
// rewardSlots(matches, me, today) → for each of my lines written today, its 1-based rank by (at, matchId, turn)
for (const slot of slots.filter((s) => s <= LINE_REWARDS_PER_DAY))
  await finishPlay({ id: `yl.${today}.${slot}`, moduleId: 'party-yarn', quiet },
    { tier: 'quick', outcome: { kind: 'shared' }, participants: [me.id], mode: 'line', feed: null });
```

"Today" is `day.key(state.ats[t − 1])` on my phone. The target id is the day and the slot, so a member can
never be paid for more than four lines in a local day however many yarns are open, and a repeat call is a
no-op. Lines five and later earn nothing and are not reported. A lifted line still counts for its slot.

**Per book: long tier, once per member.** On any phone that sees a book without my receipt
(`useFinishReceipt(bookId) === undefined`; at most five per lobby mount):

```ts
await finishPlay({ id: bookId, moduleId: 'party-yarn', launch: book.launch, quiet: book.quiet }, {
  tier: 'long',
  outcome: { kind: 'shared' }, participants: book.seats, mode: 'book',
  stats: { books: 1, lines: myKeptLines }, bests: { longest: keptLines },
  feed: null,                                   // the keepsake line below is the feed moment
  keepsake: { moduleId: 'party-yarn', kind: 'book', title: clip(book.title, 60), by: book.seats,
    preview: book.quiet ? { glyph: '🧶' } : { glyph: '🧶', text: clip(book.pages[0].text, 140) },
    link: link('party-yarn', '/b/' + bookId) },
  summaryLine: clip(`Wrote "${book.title}" together.`, 80),
});
```

Both partners are participants, so the domain's Pair Pearl can be earned here (first such finish of the
day). Nothing is rewarded for words typed, dice worked in, the twist, speed, or keeping every line.

### 7.2 Notifications

| Event | Sent by | Text |
|---|---|---|
| Your turn | the Match kit (sent on the move, cleared when the turn is taken) | the kit's own; it names only the game |
| The last line is in | the Match kit, to the partner who did not write it | kit default "You two finished Sea Yarn!"; its link opens the title view |
| A yarn drifted | the Match kit, when the drift move closes the match | kit default "Sea Yarn got away this time"; never names who |
| A title is sealed and waiting | play-kit `waiting`, automatic on my seal | kit default ("A bubble is waiting for you in Sea Yarn."), generic when quiet |
| Both titles are in | play-kit `reveal`, automatic | kit default, generic when quiet |

This module sends nothing else: no reminders, nothing about a slow yarn, nothing when a book is bound (the
feed and the "New" badge carry that). It never calls `notifyPartner('turn')` while the Match kit is the
turn store.

### 7.3 Activity feed

| Moment | Text | Posted by |
|---|---|---|
| A book is bound | `added "{title}" to the shelf` | play-kit `saveKeepsake` inside `finishPlay` (once per game per day) |
| First ever play | `tried Sea Yarn for the first time` | play-kit, automatic |

Quiet yarns post nothing. Line text never reaches the feed.

### 7.4 Stats

- Kit counters (`usePartyStats('party-yarn')`): `books` (read `max`), `lines` (read `sum`), best `longest`.
- The lobby's "7 books · 96 lines between you" is computed from `party-yarn.books` directly (count, and the
  sum of authored pages), so removing a book lowers it.
- Platform `stats.record` is called by `finishPlay` once per rewarded line and once per book with
  `result: 'done'`; its play count is therefore not shown anywhere in this module. No head-to-head.

---

## 8. Juice and delight

- **The fold.** On send, the text box becomes a strip of paper that folds down twice (two 3D `rotateX`
  steps, 600 ms total) until only the last line peeks out; `sfx.play('flip')` twice and `haptics.light()`.
  Reduced motion: a 150 ms cross-fade.
- **Rope and knots.** Progress is a rope across the header with one knot per written turn, the twist turn's
  knot tied with a bow once passed, and a tassel at the end. A new knot pops in with a small squash.
- **Dice.** On opening a turn the two dice tumble in (300 ms, seeded rotation so both phones would agree),
  `sfx.play('place')` each. Tapping a die presses it in and tints it `primary-soft`; `haptics.tap()`.
- **Twist.** The twist card slides in sideways with `sfx.play('whoosh')`.
- **Your turn, live.** When the partner's line lands while I am on the folded view: the strip slides back
  up, `sfx.play('notify')`, `haptics.light()`.
- **Title pop.** `RevealStage` with `partySfx.pop()`; twins get `partySfx.twin()` and
  `celebrate('hearts')`.
- **Binding.** The pages stack, a spine wraps round them and the title is pressed on letter by letter
  (800 ms); `sfx.play('success')`, `celebrate('confetti')`, then the Shells float in from the receipt.
- **Otter cameos.** In `SessionShell` the partner's otter holds a quill while `thinking`, naps while
  `away`. On the shelf, both otters lean on the newest book for its first day.
- **Barnacle** speaks only in the empty lobby and at the three-yarn cap, one line, never about the story.

---

## 9. Accessibility and settings

- No timers, no drag gestures. Every control is a real button or field with a label; targets are 44 px or
  more; nothing is signalled by colour alone (author stripes come with an initial; `ReadAloudBook` uses its
  solid, dotted and wavy marks).
- **Dice** are buttons with `aria-pressed` and the name "Story die: lantern". The wild die is "Story die:
  anything". The free pass is announced as "Neither this time, one per yarn".
- **The sliver** is announced with its rule first: "The last five words: … and the kettle said no."
- **The fold, tumble and binding** honour `useReducedMotion()`; sounds and haptics go through `@/core/fx`
  and its preferences.
- **Reading**: `ReadAloudBook` is a labelled dialog whose pages are announced with their author. The
  manuscript view is plain flowing text that scales to 200% without horizontal scroll at 360 px; margin
  dice have text alternatives ("Dice: lantern, worked in; teapot").
- **Typing is short** (240 characters) and the OS dictation key works in the text box. There is no minimum
  beyond two characters, and no check that a line is "good".
- Settings (all in the lobby menu): opener shelves (`PackShelf`), comfort (`ComfortPanel`), and the
  remembered length and visibility. Nothing else to configure.

---

## 10. Acceptance checklist

1. The lobby opens instantly from cache; with a turn waiting, "Add your line" puts the writing view on
   screen in one tap, and a line can be sent with a die tap, typing and one more tap.
2. Starting a yarn offers 8, 12 or 20 turns, the three visibility rules (last line preselected), three
   opener candidates from the chosen genre with a working shuffle, and a blank page.
3. Turns strictly alternate. The starter writes turn 1; the other partner cannot write until line 1 is in;
   the same turn can never be written twice, even from two devices.
4. Visibility: with `line`, the writer of turn `t` sees exactly line `t − 1` (the opener on turn 1) and no
   other story text; with `words`, exactly its last five words; with `all`, the opener and every kept line.
5. Each turn shows two dice that are identical on both phones for that turn, never repeat within the yarn,
   and are remembered with the line. "Neither this time" works once per writer per yarn and is then
   disabled.
6. Exactly one turn at or next to the halfway point shows the twist card, to that turn's writer only. The
   final turn shows "Last line. Land it." and the turn before it shows "One more after this".
7. A line is 2 to 240 characters of plain text; pasted line breaks become spaces; markup is shown
   literally, never rendered.
8. A draft survives leaving and reopening the turn and is not visible on the partner's phone.
9. An author can lift their own line before the book is bound; it vanishes from slivers and from the book
   on both phones and nothing says who lifted it.
10. When the last line is in, each partner can seal a title or skip. A partner who has sealed can read the
    loose pages at once; a partner who has not cannot. Neither title is visible to the other until both
    are sealed.
11. Title resolution matches the table in 4.7 for: both skipped, one proposal, twins, both pick the same
    title, split picks, and a stitch.
12. The book is bound exactly once, with the same title and pages on both phones, even when both phones
    try at the same moment. After binding, no line can be lifted.
13. The manuscript view shows each line with its author mark, its two dice in the margin with the
    worked-in one filled, and the twist tag on the twist turn. "Read it aloud" opens `ReadAloudBook` with a
    cover, one page per line and author marks.
14. The bookshelf lists every bound book newest first, opens any of them offline, and either partner can
    stamp one of the other's lines per book and remove a book after a confirm. A removed book stays gone on
    both phones after a reload, and its yarn does not ask for a title again.
15. A bound book appears once on the Sandbar keepsake shelf as kind `book` and posts one feed line with its
    title; a quiet yarn posts nothing and its keepsake has no text preview.
16. Rewards: each of a member's first four lines in a local day pays the quick tier once; a fifth pays
    nothing; each member receives the long tier once per book; reloading, reopening or revisiting grants
    nothing more.
17. At most three yarns can be in writing; at the cap the lobby offers the away actions instead of
    "Start a yarn". A yarn untouched for 30 days moves to "Becalmed" and stops counting.
18. **Two-phone scenario.** (a) B is offline. A starts a 12-turn yarn, sends line 1, then starts a second
    yarn and sends its line 1; A's lobby shows both as folded over. (b) B comes online to two "Your line"
    rows and a turn notice; B sees only A's line in each, writes line 2 in the first, and A's phone (open
    on that yarn) flips to its writing view within about a second. (c) They finish the first yarn. B sends
    the last line, seals a title and reads the pages immediately while A is offline. (d) A returns, seals a
    title, sees both titles pop, picks; the book binds. (e) B opens later and finds the same book with the
    same title and pages. (f) Each partner was paid once per rewarded line and once for the book, and the
    shelf, the keepsake shelf and the feed each show the book once; the Match kit itself paid and posted
    nothing. (g) With "money" fenced by B, no opener
    or twist tagged `money` is dealt on either phone, and a die tagged with a fenced topic shows as the
    wild die on both.
19. Launched from Moonpath with `rounds = 6`, both phones land in the same 6-turn yarn without a lobby, and
    after binding the summary's main button returns to Moonpath with a handoff result written.
20. `node scripts/check.mjs party-yarn` is clean and `node scripts/play.mjs party-yarn` passes; screenshots
    at 390 px show no clipped text in either theme and no horizontal scroll at 360 px. No copy contains a
    score, a winner or a banned word from overview section 8.

---

## 11. Build notes

**Size:** M, about 1,400 lines of code excluding content (about 100 openers, 40 twists and 60 dice with
glyphs: roughly 25 KB of data, openers lazily imported per genre; dice and twists are one file each).

### 11.1 File breakdown

```
src/features/party-yarn/
  feature.ts                 id 'party-yarn', title 'Sea Yarn', tagline 'A story, one line each.', icon '🧶',
                             needsPartner: false, shelf 'creative', models ['async-turns', 'realtime',
                             'shared-state'], minutes [1, 20], soloPlay 'prepare'
  App.tsx                    PartyProviders, usePartyEntry handling, routes
  config.ts                  constants of 4.1
  game.ts                    defineGame wrapper of 5.1 (imports logic/rules.ts)
  deck.ts                    the three defineDeck calls, fromCustom
  store.ts                   the ONLY file that touches @/core/match: useYarns, useYarn, createYarn, playLine,
                             playDrift (see 11.4)
  content/openers.cozy-mystery.ts … openers.science-fantasy.ts   dice.ts   twists.ts   lines.ts
  content/content.test.ts
  logic/types.ts             shapes of section 5
  logic/rules.ts             applyMove, applyLine, authorOf, twistTurnOf, clampLength          (+ rules.test.ts)
  logic/text.ts              cleanLine, cleanTitle, clip, sliver, lastWords         (+ text.test.ts)
  logic/dice.ts              pickDice, diceForTurn, fallbackTitle                   (+ dice.test.ts)
  logic/title.ts             resolveTitle, stitch, canBind                          (+ title.test.ts)
  logic/flow.ts              phaseOf, viewOf, bucketOf                              (+ flow.test.ts)
  logic/book.ts              keptPages, buildBook, toBookPages                      (+ book.test.ts)
  logic/rewards.ts           rewardSlots                                            (+ rewards.test.ts)
  hooks/useLines.ts          line documents for a yarn, send and recovery, lift
  hooks/useDraft.ts          private draft autosave
  hooks/useTitle.ts          title session ensure, sealed step, picks
  hooks/useBind.ts           canBind watcher, CAS create, after-bind cleanup
  hooks/useFinishers.ts      line slots and book finishes (idempotent, run on mount)
  hooks/useLiveLink.ts       channel here / typing, partnerState
  components/DieFace.tsx  Rope.tsx  Sliver.tsx  FoldAnimation.tsx
  screens/Lobby.tsx  NewYarnSheet.tsx  YarnScreen.tsx  WriteView.tsx  FoldedView.tsx  TitleView.tsx
  screens/PagesView.tsx  VoteView.tsx  BookScreen.tsx  Bottles.tsx
  e2e.play.mjs   README.md
```

### 11.2 Pure logic that needs unit tests

- `applyLine`: seat order from either `starterSeat`; rejects a move out of turn, after the end, with a bad
  length or claim; `'n'` once per seat and independent between seats; `n` reaches `length` and `turn`
  becomes `null`; `drift` closes the match with `'nobody'`; no move after either ending.
- The game options: `game.feed` and `game.stats` are `false`, and with the kit's pure `rewardGrants` a finished
  20-turn yarn yields no grant.
- `authorOf`, `twistTurnOf` (always `length/2` or `length/2 + 1`, deterministic per seed, both values
  occur across seeds), `clampLength` (1 → 4, 6 → 6, 7 → 8, 50 → 20).
- `cleanLine` / `cleanTitle`: whitespace, newlines, control characters, emoji counted as one code point,
  limits.
- `sliver`: each rule on turn 1 with and without an opener, with a lifted previous line, with fewer than
  six words, with punctuation; `all` order.
- `pickDice`: `2 × length` distinct ids, deterministic per seed, independent of input order, repeats only
  when the pool is too small.
- `resolveTitle` (every row of the table, plus normalised twins and a single pick present), `stitch`,
  `fallbackTitle`.
- `canBind`: together and solo branches, the 72-hour edge, no kept line, a book already present, a removed book.
- `viewOf` and `bucketOf`: every row of 4.9, including `sending`, becalmed and drifted.
- `keptPages`, `buildBook` (lifted and missing lines omitted, opener kinds, dice and claims carried),
  `toBookPages` (highlights only for claimed dice).
- `rewardSlots`: ranks across several yarns, the day boundary, more than four lines, a lifted line still
  ranked.
- Content tests of 6.6.

### 11.3 `e2e.play.mjs` scenario

1. A opens `/new`, keeps the defaults, picks the first opener, starts; A's writing view shows the opener
   and two dice. A taps a die, types a line, folds it over. B's lobby shows one "Your line" row.
2. B opens it and sees A's line but not the opener; B writes line 2. A (still on the yarn) flips to the
   writing view without a reload. Screenshot both.
3. Both open `/go/<blob>` for a 4-turn yarn (`{ m: 'classic', r: 4 }` encoded as base64url JSON) started by
   A, and alternate four lines; the third or second turn shows a twist card and the fourth shows the
   last-line banner.
4. B seals the title "The Soggy Heist" and opens the pages; A seals "Kettle Trouble"; both see the pop; both
   pick "Stitch them"; both reach a book titled "…, or …" with four pages. Screenshot both manuscript views.
5. B stamps one of A's lines; A sees the stamp. Reload both phones on `/b/<id>`: same book; wallet
   unchanged by the reload.

### 11.4 Kit and platform assumptions, with fallbacks (decided here so nobody has to ask)

Read `docs/api/match.md` and the three kit READMEs first. `store.ts` is the only file that changes if the
Match kit differs.

| # | Assumption | If it does not hold |
|---|---|---|
| M1 | `useMatches(game).create({ vs: 'partner', first: 'me', config })` resolves with the new match id or `null` (true in `src/core/match/hooks.ts`) | Plan B below |
| M2 | `useMatches(game)` returns `active` and `finished` (newest 20) as views `{ id, myTurn, mySeat, data: { state, config, players, status } }`; `useMatch(game, id)` gives `state`, `mySeat`, `myTurn`, `message`, `play(move): Promise<boolean>` (true today). Told yarns are in `finished` | Plan B |
| M3 | Several matches of one feature can be open at once (true today) | Plan B |
| M4 | A co-op match that ends with `'nobody'` sends a notice that names nobody (true today) | Skip the drift move: the yarn is hidden by `meta.drifted`, and the stale turn notice goes when read |
| M5 | `rewards`, `feed` and `stats` may be `false` (true today) | Pay the book as `standard` instead of `long` |
| M6 | The kit's turn notice is cleared when the move is made and its link opens `/m/:id` | Nothing to do; the Sandbar reads the inbox |
| M7 | The kit's closing notice carries the body "Fancy a rematch?", which reads oddly for a story | Accept it in v1 and ask for custom notice text; Doodle Drift files that request (`party-doodle--match-notices`), do not duplicate it |
| P1 | `createSession` with a fixed id is create-if-absent and resolves with the existing session | Wrap in try/catch and re-read with `useSession` |
| P2 | `finishPlay` accepts any string target id with no session document (`yl.<day>.<slot>`, the match id) | Use the match id for lines too, as `<matchId>.l<turn>`, and enforce the daily four with `rewardSlots` only |
| P3 | `useSealedStep().mine` is readable by me before the pop, and `seal(null)` records a skip | Keep my own proposal in the private draft document as well |
| D1 | `useResolved(deck, ids)` works for ids that were never dealt and marks fenced or over-heat cards `resting` | Treat every die and the stored twist as allowed (none carries a topic today) |
| D2 | `deal` honours `filter.packs`, may return a `custom` card, and `skip` returns a card to the tide | Deal one candidate at a time; without `skip`, unpicked candidates are simply seen |
| S1 | `ReadAloudBook` pages take only `text`, `by`, `highlights` | Already designed for: dice live in the manuscript margin. If the kit later adds a per-page aside, pass the two `DieFace`s there |

**Plan B (turns without the Match kit's store).** Keep `logic/rules.ts` unchanged and back `store.ts` with
`party-yarn.yarns/<id>` = `{ config: YarnConfig; state: YarnState; players: [MemberId, MemberId] }`. A move
is `db.update(coll, id, (cur) => ({ ...cur, state: applyMove(cur.state, move, seat, now()) }))`. After my
move, call `notifyPartner({ id, moduleId: 'party-yarn', quiet }, 'turn', 'Your line in Sea Yarn')` (play-kit
budgets it to one a day, which suits this game). Record the deviation in the README.

### 11.5 Risks

- **Two writes per turn.** The line document and the move are separate. The order in 4.4 (set, flush,
  play), the "counts only when `state.n >= t`" rule and the `sending` recovery view are what make it safe;
  do not shortcut any of the three.
- **Honour-system visibility.** The sliver is enforced only by what the screen renders. Keep every read of
  line text behind `sliver`, `keptPages` or the "My lines" filter so no component can leak a line by
  accident.
- **Title limbo.** A told yarn with one absent partner is the one place a story could get stuck; reading
  after my own seal and the 72-hour solo bind are the two valves. Test both.
- **Match kit drift.** M1 to M6 match the kit's source as of this spec, but the kit is young. Build `logic/*`
  and its tests first; they need no kit.
- **Dice art.** Sixty glyphs is real drawing time. The lucide fallback keeps v1 honest; hand-draw the sea
  set first.
- **Content tone.** Openers carry the game. Budget time to cut any that resolve themselves or name a
  recognisable work.

### 11.6 v1 versus later

**v1 (must):** yarns of 8, 12 or 20 turns on the Match kit with up to three at once; the three visibility
rules; opener shelves, shuffle, blank page and opener bottles; two story dice per turn with the claim and
one free pass; the twist turn; last-line and one-more banners; private drafts; lifting a line; sealed blind
titles, the pick and the stitch; reading loose pages after my seal; the 72-hour solo bind; exactly-once
binding; manuscript view with margin dice; `ReadAloudBook`; bookshelf with stamps and removal; keepsake and
feed line; quiet yarns; drift; line and book rewards; quick start and Moonpath launch; every unit test in
11.2; the two-phone e2e.

**v1 (if time allows):** hand-drawn paths for all 60 dice; the otters leaning on the newest book; the
"Becalmed" row.

**Later:** illustrated pages using `party-canvas-kit` (a doodle per chapter); a three-act template mode
with a prompt per act; exporting a book as an image; editing a stitched title by hand; a sequel started
from a book's last line; season opener packs; more openers (to 200), dice (to 90) and twists (to 80);
re-reading reminders on a book's first anniversary through the keepsake shelf.

---

## Changes

Corrections after checking this spec against the kit code. Everything else is unchanged.

- 5.1: game options are `rewards: false, feed: false, stats: false`; the unreachable `minMoves` is gone. Before, each yarn was also recorded by the Match kit, on top of `finishPlay`.
- 3.3: `SessionShell`'s `step` is 0-based, so pass the turn minus one.
- 11.2, 11.4: the options test and row M5 follow the new options.
