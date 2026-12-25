# `us-memories` — Driftwood (Memories)

Kind: feature · Size: L · Priority: 1 · Route: `/f/us-memories` · Depends on: `us-common-kit`, `us-seal-kit`, `us-prompt-kit`
Collections: `us-memories.meta`, `.vault`, `.recollections` (sealed pairs, written only through the seal kit),
`.recaps` (phase 2), `.pages`, `.elements` (later) · Channel: `us-memories.page` (later, scrapbook only)
Keepsakes themselves live in `us-common-kit.keepsakes` and are read and written only through that kit.

`docs/BRIEF.md` and `docs/PLATFORM.md` are binding. Kit signatures quoted here come from `us-common-kit.md`,
`us-seal-kit.md` and `us-prompt-kit.md`; where a kit's `index.ts` differs, keep the behaviour described here and
adapt the call (section 11.2 lists every assumption with a fallback).

The spec is built in three steps. **v1** is sections marked v1 (timeline, add a memory with photos, my side, on
this day, Laugh Vault, tuck away and delete, widget). **Phase 2** (Remember When, Tide Log) and **Later**
(Scrapbook, export) are specified so they can be added without changing v1 data.

---

## 1. Summary and fantasy

Driftwood is where the whole app's moments wash up and stay. Every other Together module drops keepsakes into
one stream (a finished date, a starred answer, a kept letter, the 500th day), so the timeline fills itself even
if nobody ever opens this screen, and the couple adds what the app cannot know: photos, firsts, the joke from the
car. What makes it a place for two and not a photo album is the second voice: every memory has room for one line
from each partner, tucked into a clamshell until the other has written theirs, so you get two honest takes on the
same afternoon. Old things float back on their own ("a year ago today", "remember this?"), which gives a quiet day
something to smile at.

---

## 2. Modes and two-player model

Everything is asynchronous shared state on synced documents. v1 uses no realtime channel and no compare-and-set
of its own (the seal kit's edit and unsend are compare-and-set internally). Every write the module makes is a
plain optimistic write that works offline.

| Piece | Model | What each partner sees | Partner away or phone offline |
|---|---|---|---|
| Timeline | Shared stream (the common kit's keepsakes) | The same cards in the same order, live | Browse from cache; cards kept by the partner appear on next sync |
| Add a memory | One author creates, both see | Author: the card at once, photos showing local previews until uploaded. Partner: the card within about a second, photos when the uploads land | Full offline add. Text syncs first; photos wait in a device outbox and upload when the connection returns |
| My side | Sealed pair, one line each | Writer: their own line under a closed clam, with Edit, Take it back, Show mine now. Other partner: a closed clam with the writer's otter and "Add yours to open both". Both in: each opens both clams in their own time | Write now, it waits. After 72 hours a lone side drifts over as a letter the partner can read. "Show mine now" opens it at once |
| Reactions and threads | Common kit, per keepsake source | Both partners' reaction chips and one shared thread per keepsake | Queue with the "will sync" icon |
| Laugh Vault | Shared list, either banks | Entry appears on both phones; both see the same resurfaced laugh on a quiet day | Bank and browse offline |
| Washed back up | Pure function of shared data and the date | The same echoes on both phones when their local dates match | Works offline from cache |
| Tuck away | Either partner, reversible by either | Card leaves both timelines and all echoes; no notice, no record of who | Offline toggle |
| Delete | Author only, own Driftwood entries | Gone from both phones, photos included | Text disappears at once; blob removal retries when online |
| Remember When (phase 2) | Sealed pair per prompt | Same clam ceremony with longer text; the opened pair becomes a keepsake | Write your half; it waits, lapses to a letter after 72 hours |
| Tide Log (phase 2) | Computed page plus one shared doc of two sentences | Identical page on both phones; each adds one sentence, visible at once | Fully usable alone |
| Scrapbook (later) | Shared canvas, one doc per placed element; live drag preview over a channel | Both arrange the same page at once | Arrange alone; last drop per element wins |

Not paired yet (`usePartner() === null`): everything works for one person. Sides are written plainly (no clam,
nothing to pair with), no notifications are sent, `WhoChips` hides the partner chip.

Design rules this module adds to the domain's seven:

- **Driftwood never destroys what it did not make.** A keepsake that came from another module can be tucked
  away here, never deleted here; "Open the original" leads to the module that owns it.
- **No blame in the data.** Tucking away records no author. There are no read receipts: whether a partner has
  opened a side lives in the seal kit's private slip.
- **Heavy content never arrives.** The common kit's `keep()` refuses it. This module never passes `heavy` or a
  depth above 2 and never tries to work around a refusal.

---

## 3. Screens and flows

`App.tsx` calls `useUs()` once, starts the photo uploader (4.5), runs the side mirror (4.6) and routes on
`useNav()`. Unknown paths redirect to `/`.

| Path | Screen | Step |
|---|---|---|
| `/` | Timeline | v1 |
| `/only/:chip` | Timeline with a filter chip selected | v1 |
| `/today` | Washed back up, full list | v1 |
| `/new` | Add a memory (also the `new-memory` handoff target) | v1 |
| `/memory/:id` | Keepsake screen for a Driftwood memory (ref route) | v1 |
| `/memory/:id/edit` | Edit a memory (author only) | v1 |
| `/keepsake/:kid` | Keepsake screen for any keepsake (`kid` is the keepsake id, URI-encoded) | v1 |
| `/keepsake/:kid/photo/:n` | Photo viewer (n is 0-based) | v1 |
| `/vault`, `/vault/add` | Laugh Vault (`/add` focuses the quick-add field) | v1 |
| `/laugh/:id` | Keepsake screen for a banked laugh (ref route) | v1 |
| `/tucked` | Tucked away | v1 |
| `/remember`, `/recollection/:id` | Remember When shelf and one recollection (ref route) | phase 2 |
| `/log`, `/recap/:month` | Tide Log index and one month (ref route, `month` = `YYYY-MM`) | phase 2 |
| `/pages`, `/page/:id` | Scrapbook list and one page (ref route) | later |

The four top-level screens (`/`, `/vault`, `/remember`, `/log`) share a `Tabs` row in `Screen.headerExtra`: **Timeline**,
**Laugh Vault**, and, once built, **Remember When** and **Tide Log**. A tab that is not built is not rendered.
Header `actions` on those screens: an overflow `Menu` with Tucked away, Scrapbook (later), and two switches
(section 9).

### 3.1 Timeline `/` (v1)

Purpose: see everything the two of you have kept, newest first, and add to it in one tap.

Top to bottom inside `Screen title="Driftwood"` (subtitle "{n} keepsakes", or "{n} {chip label}" when filtered):

1. Tabs row.
2. **Upload banner**, only while the device outbox is non-empty: "{n} photos will sync" with `SyncWave`; if an
   item failed: "{n} photos didn't go" with **Try again** and **Remove**.
3. **Washed back up strip** (3.2), hidden when it has nothing or was dismissed today.
4. **Filter chips**, sticky under the header, one horizontally scrolling `radiogroup` of `Chip`s: All, Photos,
   Dates, Firsts, Laughs, Wins, Letters, Milestones, Trips (mapping in 4.2). Selecting a chip navigates to
   `/only/<chip>` with `replace`; All navigates to `/`.
5. **Month sections**, newest first. Each starts with a driftwood-plank header (section 8) reading
   "December 2026"; tapping the plank opens the **Jump sheet**: a bottom `Sheet` listing years, newest first,
   each with a row of chips for the months that hold keepsakes ("Dec · 14"). Choosing one widens the window to
   include that month (4.2) and scrolls its plank into view. Inside a section, a small day marker ("Sat 12")
   appears whenever the day changes; cards follow (3.3).
6. A sentinel at the bottom loads the next `PAGE` keepsakes when it scrolls into view. After the oldest month:
   a closing line, "That's where the tide first came in."
7. `Fab` (bottom right, label "Add") opens the **Add sheet** with two large rows: "Keep a memory" (→ `/new`)
   and "Bank a laugh" (→ `/vault/add`).

States:

- Loading: keepsakes render from the local cache at once. If the list is empty during the first 300 ms after
  mount, show three `Skeleton` cards, then decide between content and empty.
- Empty, no keepsakes at all: `EmptyState` with the driftwood drawing, title "Nothing's washed up yet", body
  "Dates, starred answers and milestones land here on their own. Or keep the first one yourself.", action
  "Keep a first memory" (→ `/new`).
- Empty under a chip: "No {chip label, lower case} yet" with body from `copy.ts` (6.3) and a "Show everything"
  button. The Fab stays.
- Offline: nothing is disabled. Pending cards show `SyncWave` in their meta row.

### 3.2 Washed back up: strip and `/today` (v1)

A horizontally snapping row of small cards titled "Washed back up". Items, in order: keepsakes from this date in
earlier years, from half a year ago, from a month ago (4.3), and, only when none of those exist, one resurfaced
laugh (4.7). At most `STRIP_MAX` cards; if there are more, a last card "and {n} more" opens `/today`, a plain list
of every item with the same cards at full width.

- Echo card: first photo thumb (or the kind emoji on a soft tile), the label ("1 year ago today"), the title in
  two lines. Tap → keepsake screen.
- Laugh card: a rotating header from `copy.ts` ("Remember this?"), the text in three lines, the photo thumb if
  any, a `ReactionRow size="sm"` on the laugh's ref. Tap → `/laugh/:id`. Its overflow has "Not this one"
  (mutes that entry for resurfacing, 4.7).
- A small close button, "Tuck these away for today", hides the strip on this device until the local date
  changes (local storage key `us-memories.strip.<today>`).

### 3.3 Keepsake cards (v1)

Two variants (kind table in 6.1). Every card is a plain `Card` **without** `onClick` (a `Card` or `ListRow` with
`onClick` is itself a button and may not contain others). Inside it, photo, title, body and side badge form one
`<button>` that opens the keepsake screen; the "⋯" menu, `RefChip`, reactions and thread button are its siblings.
The laugh card in 3.2, the rows in 3.8 and the "Bring back" rows in 3.9 are built the same way.

**Full card** (memory, date, first, win, trip, doodle, gift, dream, letter, capsule, and any unknown kind):

1. Meta row: kind emoji and label, `WhoDot who={k.by}`, `SyncWave` while pending, spacer, "⋯" `IconButton`
   opening the action `Menu` (4.8).
2. Photo mosaic (4.5), at most 4 tiles; a fifth and sixth photo show as "+2" on the fourth tile.
3. Title in `font-display`, two-line clamp.
4. Body, three-line clamp, `text-ink-2`.
5. Side badge (4.6), when there is one.
6. Footer: `RefChip size="sm"` of the source when it belongs to another feature (never for `us-memories` or
   `us-common-kit` sources); `ReactionRow target={k.source} size="sm" align="end"`; `ThreadButton
   target={k.source} compact`.

**Line card** (laugh, answer, milestone): one compact row.

- Laugh: 😂, the text in two lines, a 40 px thumb if it has a photo.
- Answer: 🐚, the question in two lines, then each stored side as one line with a `WhoDot`.
- Milestone: a centred ribbon, "🎉 {title}".

### 3.4 Keepsake screen `/keepsake/:kid`, `/memory/:id`, `/laugh/:id` (v1)

One component for every keepsake. `Screen title={kind label}` `subtitle={long day, "Saturday 12 December 2026"}`,
`back`, actions: the "⋯" menu.

1. Photo mosaic with every photo (up to 6); tap a tile → the viewer (3.7).
2. Title (`font-display`), then a row: `WhoDot who={k.by} label`, and for Driftwood-made entries "Kept by
   {author name}".
3. Origin: `RefChip` of the source for keepsakes from other features ("Open the original"); for a memory that
   began as a handoff, "Started from" plus a `RefChip` of `meta.from`.
4. Body, full text.
5. For a laugh: the type chip, the credit line ("said by {credit}"), and "Resurfaces now and then" or "Stays in
   the vault" with a switch (either partner; sets `muted`).
6. **My side block** (3.5), when the kind takes sides.
7. `ReactionRow target={k.source}` and `ThreadButton target={k.source}`.

On mount: `notify.clear` every key in 4.9 that concerns this keepsake and is addressed to me.

States: unknown or removed id → `EmptyState` "That one's drifted off" with "Back to Driftwood". A tucked-away
keepsake opens normally with a banner "Tucked away. Only shows here." and a **Bring back** button.

### 3.5 My side block and sheet (v1)

Shown on keepsakes whose kind takes sides (6.1). Heading "Two sides of it". Exact states in 4.6; what is drawn:

| State | I see |
|---|---|
| Nobody has written | A dim pair of clams and a primary button "Add your side" |
| Mine is tucked in | My line in my colour under a closed clam, "Tucked in. Opens when {name} adds theirs." Actions: Edit, Take it back, Show mine now, Send a wave |
| Theirs is tucked in | A closed, glowing clam with the partner's otter, "{name}'s side is tucked in." Button "Add yours to open both" |
| Both are in, I have not opened | `SealedPairView` with "Open together" |
| Open | Two lines side by side (stacked below 340 px or above 150% text scale), each with `Avatar`, a tint in the author's colour and the text. Mine has a pencil button; a missing second line shows "Add your side" (mine) or nothing (theirs) |
| A lone side that was sent ahead or lapsed | The open line, plus "Add your side" if mine is the missing one |

**Side sheet** (bottom `Sheet`, title "Your side of it"): a one-line nudge above the field (a `memory-my-side`
prompt rendered with the memory's title, 4.6; fallback lines in 6.3), a `TextArea` with a 140-character limit
(counter from 110), helper text "One line is plenty. It stays in a clamshell until {name} adds theirs." (sealed
mode) or no helper (plain mode), and the button **Tuck it in** (sealed) or **Save** (plain). The field autosaves
as a private draft through the pair's `saveDraft`. Closing the sheet keeps the draft.

Errors: `SealError` from edit or take-back while offline → `toast(sealErrorMessage(e))`; the text stays in the
field.

### 3.6 Add and edit a memory `/new`, `/memory/:id/edit` (v1)

`Screen title="Keep a memory"` (edit: "Edit memory"), `back`, sticky footer with the primary button **Keep it**
(edit: **Save**). One scrolling form:

1. **Photos**: a strip of up to 6 square thumbs plus an "Add photos" tile that opens
   `<input type="file" accept="image/*" multiple>`. Each thumb has a remove button and "Make first" in its
   long-press or "⋯" menu. Picking more than fit: the extra files are ignored and a toast says "Six photos per
   memory. The rest stayed behind." Undecodable file: skipped, toast "Couldn't read one of those photos."
2. **Title**: `TextField`, 80 characters, rotating placeholder (6.3). Optional (4.4).
3. **When**: chips Today, Yesterday, Pick a day (a native date input with `max` = today).
4. **What kind**: chips Memory, First, Win, Trip, Date (default Memory).
5. **Caption**: `TextArea`, 500 characters, auto-grow to 6 lines.
6. **Whose**: `WhoChips` (default Ours).
7. **Your side**: a `TextArea` with the 140-character limit and the helper from 3.5. Only on `/new`; when editing,
   sides are changed on the keepsake screen.

Handoff: if `useHandoff('new-memory')` returns a draft, prefill title, day and photos (already-uploaded blob
ids) and show "From" plus a `RefChip` of `draft.from` above the form. Call `done()` when the form is saved or
left.

The button is enabled when the title, the caption or the photo strip is non-empty. Saving follows 4.4, then
`nav.go('/memory/' + id, { replace: true })`. Text fields are mirrored to `sessionStorage`
(`us-memories.form`) so a reload keeps them; staged photos are not kept across a reload. Leaving with unsaved
text asks `confirmDialog({ title: 'Leave without keeping it?' })`.

Edit is reachable only by the author; anyone else opening the path is redirected to the keepsake screen.

### 3.7 Photo viewer `/keepsake/:kid/photo/:n` (v1)

Full-screen, dark backdrop in both themes. A horizontal scroll-snap row, one photo per page, starting at `n`;
each page shows the thumb first and swaps to the full image when it has loaded. Chrome (close button, "2 of 5",
previous and next buttons) toggles on tap. `replace` navigation keeps `n` in the URL. Error: "This photo isn't
available right now" with a retry button. No zoom in v1.

### 3.8 Laugh Vault `/vault` (v1)

Purpose: bank an inside joke in five seconds, and pull one out when you need it.

1. Header line: "{n} banked" and a playful primary button **Pull one out** (shows a random entry in a `Sheet`
   with its `ReactionRow`; "Another" draws again without repeating until all were shown).
2. The resurfaced laugh of the day, if any, as the first card ("Remember this?").
3. A search `TextField` once there are more than 12 entries (case-insensitive substring over text and credit).
4. Entries newest first, one compact card each: type emoji, text (three-line clamp), credit, thumb, relative
   day. Tap → `/laugh/:id`.
5. **Quick-add bar**, pinned above the keyboard (`useKeyboardInset`): three type chips (Inside joke, Quote,
   Had to be there; default Inside joke), an auto-growing `TextArea` (280 characters, placeholder by type, 6.3),
   a photo `IconButton` (one photo), and **Bank it**. For a quote, a small "Said by" field (40 characters) with
   two suggestion chips (the two names) appears above the text. Banking clears the bar and keeps the keyboard
   open for the next one.

Empty: the sea-chest drawing, "The vault's empty. For now.", body "The joke from the car. The thing the waiter
said. Bank it before it gets away." Search with no hits: "Nothing by that name in the vault."

### 3.9 Tucked away `/tucked` (v1)

A plain list of hidden keepsakes (line cards with a **Bring back** button each). Intro line: "Things either of
you tucked out of the timeline. Nothing here shows up in echoes." Empty: "Nothing's tucked away."

### 3.10 Home widget `Widget.tsx` (v1, light)

Renders the first matching row; `widgetState()` in `logic.ts` is pure. It imports only kit hooks and `logic.ts`.

| # | Condition | Card |
|---|---|---|
| 1 | Today has echoes (4.3) | Thumb or emoji, the label, the title. Tap → `/today` |
| 2 | A laugh resurfaces today (4.7) | "Remember this?" and two lines of the text. Tap → `/laugh/:id` |
| 3 | Phase 2: local day of month ≤ 7 and last month's recap is not quiet | "{Month}'s Tide Log is ready". Tap → `/recap/:month` |
| 4 | Otherwise | "Keep a memory" button (→ `/new`) and "{n} keepsakes so far", or "The first one starts the pile" |

The manifest also declares two `quickActions`, with absolute links: "Keep a memory"
(`link('us-memories', '/new')`) and "Bank a laugh" (`link('us-memories', '/vault/add')`). There
is no `homeCard` and no `todayItem`; the widget covers both.

### 3.11 Remember When `/remember`, `/recollection/:id` (phase 2)

Shelf: up to three open prompts as `PromptCard`s with a state line under each ("Yours is tucked in", "{name}'s
is tucked in", "Both are in"), then **Draw a prompt** (replaced by "Three on the shelf is plenty. Finish or swap
one." at the cap), then "Remembered" (opened recollections, newest first, linking to their keepsakes).
Recollection screen: the `PromptCard` (swap button only while nobody has written), a `TextArea` (600
characters, counter from 500, helper "About three sentences is plenty."), **Tuck it in**, then the
`SealedPairView`. Once open: both texts side by side, "When was this?" (optional day picker), `ResponseTray`
and thread on the recollection's ref. Empty shelf: "Pick a memory to tell twice." Rules in 4.10.

### 3.12 Tide Log `/log`, `/recap/:month` (phase 2)

Index: one card per month that has keepsakes, newest first: cover thumb, month, headline, and the avatars of
whoever has added a sentence. Month page: plank title, cover photo, headline, a row of count chips ("4 dates",
"11 photos"), up to five highlight cards, "Our lines" (each partner's sentence; mine is an inline field with
the placeholder from 6.5), thread and reactions on the recap ref, "Send to Chat", previous and next month. The
current month shows with the heading suffix "so far". Rules in 4.11.

### 3.13 Scrapbook `/pages`, `/page/:id` (later)

List: a two-column grid of page thumbnails and "New page" (choose a layout and a paper). Page: the 4:5 canvas
fills the width; a bottom tray has Photos (pick from Driftwood), Stickers, Tape, Caption. Selected element shows
handles and a small toolbar (rotate left, rotate right, bigger, smaller, to front, remove). Rules in 4.12.

---

## 4. Rules and mechanics

### 4.0 Constants (`model.ts`)

| Name | Value | Name | Value |
|---|---|---|---|
| `TITLE_MAX` | 80 | `PAGE` | 40 keepsakes |
| `CAPTION_MAX` | 500 | `STRIP_MAX` | 6 cards |
| `SIDE_MAX` | 140 | `SIDE_LAPSE_HOURS` | 72 |
| `PHOTOS_MAX` | 6 per memory, 1 per laugh | `LAUGH_MAX` / `CREDIT_MAX` | 280 / 40 |
| `PHOTO_EDGE` / quality | 1600 px / 0.82 | `RESURFACE_MIN_AGE` | 14 days |
| `THUMB_EDGE` / quality | 480 px / 0.72 | `RESURFACE_COOLDOWN` | 60 days |
| `OUTBOX_MAX_PHOTOS` | 12 waiting | `RESURFACE_CHANCE` | 0.5 per quiet day |
| `UPLOAD_TRIES` | 3 | `RECOLLECTION_MAX` / `RW_OPEN_MAX` | 600 / 3 |
| `RECAP_MIN` | 3 keepsakes | `RECAP_LINE_MAX` / `HIGHLIGHTS_MAX` | 200 / 5 |

Time comes from `now()`, "today" from `day.today()`. Pure functions take `today`, `now` and a random source as
arguments. `daysBetween(a, b)` means whole calendar days from `a` to `b`, positive when `b` is later (this is
`day.diff(a, b)` = b − a).

### 4.1 Ids and refs

- A keepsake's id (`kid`) is `'k.' + refKey(source)` (common kit 4.5). `kidOf(ref)` computes it.
- Refs this module mints, all with `module: 'us-memories'`:

  | `kind` | `id` | title | emoji | Route served |
  |---|---|---|---|---|
  | `memory` | `newId()` | the memory's title | the keepsake kind's emoji | `/memory/:id` |
  | `laugh` | `newId()` (= the vault doc id) | `laughTitle(entry)` | 😂 | `/laugh/:id` |
  | `recollection` | the prompt id | the prompt text cut to 80 | 🐚 | `/recollection/:id` |
  | `recap` | `YYYY-MM` | "Tide Log: {Month YYYY}" | 🌊 | `/recap/:month` |
  | `page` | `newId()` | the page title | 📒 | `/page/:id` |

  The ref `kind` is not the keepsake kind: a manual "first" is a ref of kind `memory` whose keepsake kind is
  `first`.
- `pairIdOf(kid) = 's' + hash14(kid)`: 15 characters of `[a-z0-9]`, inside the seal kit's id limits (no dots,
  at most 40). `hash14` is the double 32-bit FNV-1a defined in `us-common-kit.md` 4.0, reimplemented in `ids.ts`
  (the kit does not export it). Golden test: `hash14('otter') === '19y4dgp18wuw2z'`.
- Threads, reactions and waves about a keepsake always target `k.source`, so a comment written here on a kept
  date is the same thread the date shows in its own module.

### 4.2 Timeline: order, chips, window

- Source: `useKeepsakes()` (removed and hidden rows excluded; newest day first, then newest `at`).
- `groupByMonth(list)` → `[{ month: 'YYYY-MM', items }]`, preserving order. The plank label is
  `Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' })` of the month's first day.
- `matchesChip(k, chip)`:

  | Chip | Matches |
  |---|---|
  | `all` | everything |
  | `photos` | `k.photos` has at least one id (any kind) |
  | `dates` | kind `date` |
  | `firsts` | kind `first` |
  | `laughs` | kind `laugh` |
  | `wins` | kind `win` |
  | `letters` | kinds `letter`, `capsule`, `answer` |
  | `milestones` | kinds `milestone`, `dream`, `gift` |
  | `trips` | kind `trip` |

  Kinds `memory` and `doodle`, and any kind this build does not know, appear under All and, with photos, under
  Photos. An unknown chip in the URL is treated as `all`.
- **Window.** The screen keeps a number `want`, starting at `PAGE`. `visibleMonths(groups, want)` returns the
  shortest prefix of month groups whose item total is at least `want` (whole months only). The sentinel adds
  `PAGE`. The Jump sheet sets `want` to the item total up to and including the chosen month. Month sections use
  `content-visibility: auto`. Changing the chip resets `want` to `PAGE` and scrolls to the top.
- A new keepsake arriving while the timeline is open slides in at its place; if it is newer than everything on
  screen and the list is scrolled more than 400 px, a pill "New at the top" appears instead of moving the view.

### 4.3 Echoes: "on this day" and friends

`echoesFor(list, today)` (pure; `list` is the default `useKeepsakes()` result, so hidden and removed rows are
already out) returns `{ k, label, rank }[]`:

1. **Years.** The common kit's `onThisDay(list, today)`: same month and day in an earlier year, with 29 February
   also matching 28 February in a non-leap year, most recent year first. Label "1 year ago today" or
   "{n} years ago today", where n is the year difference. All kinds.
2. **Half a year.** Keepsakes with `addMonthsDay(k.day, 6) === today`. Label "Half a year ago today".
3. **A month.** Keepsakes with `addMonthsDay(k.day, 1) === today`. Label "A month ago today".

Groups 2 and 3 skip kinds `milestone`, `answer` and `laugh`. `addMonthsDay(day, n)` adds calendar months and
clamps to the last day of the target month, working on calendar fields (never milliseconds). Because the month
is added to the keepsake's day and compared with today, each keepsake echoes exactly once per interval even
around month ends. Vectors: (`2026-01-31`, 1) → `2026-02-28`; (`2024-01-31`, 1) → `2024-02-29`;
(`2026-08-31`, 6) → `2027-02-28`; (`2026-11-25`, 1) → `2026-12-25`.

A day is **quiet** when `echoesFor` is empty. The strip and the widget read the same function, so both phones
agree whenever their local dates do. The per-member switch "Show what washes back up" (section 9) hides the
strip and widget rows 1 and 2 on that member's devices only.

### 4.4 Adding and editing a memory

`validateMemory(form, today)` → cleaned input or a reason:

- `title` trimmed and cut to `TITLE_MAX`; `caption` trimmed, runs of three or more newlines collapsed to two,
  cut to `CAPTION_MAX`; `side` trimmed, newlines turned into spaces, cut to `SIDE_MAX`.
- `day` must be a valid local day and not after `today` (a later day is clamped to `today`).
- At least one of title, caption, photos. If the title is empty: `fallbackTitle` = the first 40 characters of
  the caption cut at a word boundary with "…", or, with no caption, the long day ("Saturday 12 December").
- `kind` is one of `memory`, `first`, `win`, `trip`, `date`; `by` is a `Who`.

**Create** (`createMemory`, all plain writes, in this order):

1. `id = newId()`, `ref = memoryRef(id, title, kind)`, `kid = kidOf(ref)`.
2. `db.set(META, kid, { v: 1, author: me.id, from: draft?.from ?? null })`. First, so the partner's phone never
   sees the keepsake without its author.
3. `keep({ kind, day, title, body: caption, photos: <ids that already exist, from a handoff>, by, source: ref })`.
4. If photos were staged: add one outbox item (4.5).
5. If a side was typed: run "tuck in my side" (4.6).
6. `moment('memory.added', { about: ref })`, the notification in 4.9, FX (section 8).

`keep()` cannot refuse a valid manual memory (no `heavy`, no `answer`); if it resolves `{ ok: false }` anyway,
undo step 2 (`db.del`) and toast "That didn't keep. Try again?".

**Edit** (author only): `keep()` again with the same `source` (title updated inside the ref as well) and the
changed fields. To clear the caption send `body: ''`; to remove every photo send `photos: []`. Changing the kind
or the day moves the card on both phones. An edit fires no moment and no notification.

### 4.5 Photos, thumbs and the device outbox

**Preparing a file** (`prepPhoto(file)`): `createImageBitmap(file, { imageOrientation: 'from-image' })` (fallback:
decode through an `<img>` and an object URL); draw to a canvas with the long edge at most `PHOTO_EDGE` and export
JPEG at 0.82 (`full`); draw again at `THUMB_EDGE` and export at 0.72 (`thumb`); keep `w` and `h` of the full
image. A file that cannot be decoded rejects and is skipped.

**Where thumbs are recorded.** The common kit's keepsake stores only `photos: BlobId[]`. For every photo this
module uploads it records `meta.photos[fullId] = { t: thumbId, w, h }` on the keepsake's meta doc.
`photoSrc(blobId, meta, size)`: for `'thumb'`, `blobs.url(t)` when the entry exists, otherwise the full URL;
for `'full'`, `blobs.url(blobId)`. Photos kept by other modules have no entry and load their full image, lazily
(`loading="lazy"`, `decoding="async"`) inside fixed-aspect tiles. A tile whose image fails shows "Photo isn't
available right now" and retries on tap.

**Mosaic** (`mosaic(n, max)`, pure, returns tile rectangles in a 6 × 4 grid; gaps 2 px, `rounded-card`,
`object-fit: cover`):

| Photos shown | Layout |
|---|---|
| 1 | one tile 6 × 4 (rendered 4:3) |
| 2 | two tiles 3 × 4 |
| 3 | one tile 4 × 4 on the left, two tiles 2 × 2 stacked on the right |
| 4 | four tiles 3 × 2 |
| 5 | two tiles 3 × 2 on top, three tiles 2 × 2 below |
| 6 | six tiles 2 × 2 |

Cards pass `max = 4` (with a "+n" overlay on the last tile); the keepsake screen passes 6.

**Outbox** (device-local, `idb-keyval`, key `us-memories.outbox.<space.id>.<me.id>`, an array of items):

```ts
interface OutboxItem {
  key: string;                                         // newId()
  target: { type: 'memory'; kid: string } | { type: 'laugh'; id: string; kid: string };
  order: string[];                                     // final photo order: blob ids and 'local:<slot>' entries
  files: { slot: string; full: Blob; thumb: Blob; w: number; h: number; fullId?: string; thumbId?: string }[];
  tries: number; failed?: boolean;
}
```

- While an item exists for a keepsake, its `order` is the truth for that keepsake's photo order on this device:
  the mosaic shows uploaded photos by URL and waiting ones by object URL with a `SyncWave` overlay, and the edit
  form changes the item (removing a waiting file drops it from `files` and `order`).
- Staging refuses files that would push the number of waiting photos past `OUTBOX_MAX_PHOTOS`: toast "That's as
  many photos as I can hold until these have synced."
- **Uploader** (one per app, started in `App.tsx`, resumes after a reload): while `useConnection().online`, take
  the oldest item that has not failed; for each file without ids, `blobs.upload(full, { maxEdge: PHOTO_EDGE,
  quality: 0.82 })`, store `fullId`, then `blobs.upload(thumb, { maxEdge: THUMB_EDGE, quality: 0.72 })`, store
  `thumbId`, persisting the item after each upload so nothing is uploaded twice. Then **land** the item:
  - memory: find the keepsake by `kid` in the current list. If it is gone (deleted meanwhile, checked with
    `isKept`), `blobs.remove` everything this item uploaded and drop the item. Otherwise
    `photos = order.map(resolve).slice(0, PHOTOS_MAX)`, `keep({ kind, day, title, by, source, photos })` with
    the keepsake's current values, and `db.merge(META, kid, { photos: { [fullId]: { t, w, h }, … } })`.
  - laugh: if the vault doc is gone, remove the blobs and drop the item. Otherwise
    `db.merge(VAULT, id, { photo: { id, thumb, w, h } })`, re-keep the laugh with `photos: [id]`, and merge the
    same `meta.photos` entry.
  - Then delete the item and revoke its object URLs.
- Failure: `OfflineError` or a network `TypeError` pauses the uploader until the connection returns and counts
  no try. `rate_limited` (300 uploads a day per member; a photo here costs two, full and thumb) also counts no
  try: pause until the next local day and let the banner read "That's a lot of photos for one day. The rest go up
  tomorrow." `too_large` (over 1.5 MB after preparing, or the Raft's 300 MB of images is used up) marks the item
  `failed` at once. Any other error adds one to `tries`; at `UPLOAD_TRIES` the item is marked `failed` and the banner in
  3.1 offers **Try again** (reset tries) and **Remove** (drop the item, remove blobs already uploaded).
- Removing an uploaded photo in the edit form: after the save, if `meta.photos[id]` exists, `blobs.remove(id)`,
  `blobs.remove(t)` and merge `{ photos: { [id]: null } }`. Blob ids that came from a handoff belong to their
  source module and are only dropped from the array.
- Images only; no video.

### 4.6 My side

**Which keepsakes take sides** (`SIDE_KINDS`): `memory`, `date`, `first`, `win`, `trip`, `dream`, `gift`,
`doodle`. Other kinds show stored `k.sides` read-only where they have any (answers) and offer no composer.

**Storage.** A side written here is one part of a sealed pair in `us-memories.recollections`, pair id
`pairIdOf(k.id)`, body `{ text: string }`, options `{ rule: { type: 'both-in' }, lapseHours: SIDE_LAPSE_HOURS }`,
no teaser. The keepsake's own `sides` map (common kit) is the public mirror that the Almanac, echoes and line
cards read.

Let `P` be the pair state, and for a member `m` let `pub(m)` be a non-empty `k.sides[m]`.

**What is shown as a member's side** (`sideText`): `k.sides[m]` when present, otherwise the pair body readable
on this phone (`P.mine.body` for me, `P.theirs.body` for the partner), otherwise nothing. A part marked
`removed` never shows.

**How my composer writes** (`composeMode`):

| Condition, first match | Mode | Write |
|---|---|---|
| No partner yet | plain | `setMySide(k.source, text)` |
| My pair part exists and is not locked | sealed edit | `pair.editBeforeReveal({ text })` (needs a connection) |
| My pair part exists and is locked, or was removed | plain | `setMySide(k.source, text)` |
| `pub(partner)` and the partner has no pair part (their line came from another module or was written plainly) | plain | `setMySide(k.source, text)` |
| Otherwise | sealed | `pair.seal({ text })` |

Text is trimmed, newlines become spaces, and it is cut to `SIDE_MAX`. Empty text is not saved.

**Actions on my tucked-in side** (through `SealedPairView actions={pair}`): Edit (while unlocked), Take it back
(`unsend()` while unlocked; once locked, `removeMine()` followed by `setMySide(k.source, null)`), Show mine now
(`sendMineNow()`), Send a wave (`sendWave('left-you-something', k.source)`, toasts as in the common kit).

**Mirror** (an effect in `App.tsx` over `useSealedPairs(RECOLLECTIONS, opts)`; guarded by an in-memory set):
for each pair whose keepsake exists, when `P.mine.openToPartner !== false`, `P.mine.body` exists, the part is not
removed and `k.sides[me.id]` is undefined, call `setMySide(k.source, P.mine.body.text)`. This is how a revealed,
sent-ahead or lapsed side reaches the keepsake itself. Each phone mirrors only its own member's line.

**Reveal.** When `P.status === 'both'` and the partner's part is readable, the block shows `SealedPairView`
with "Open together". The kit never opens by itself: each of us taps the button on our own phone, also when I am
the second to tuck in.
`onRevealed` (once per person): FX, then the Pearl rule below.

**Pearl.** The first time this phone renders both sides open for a keepsake, and at least one of the two was
written through Driftwood (a pair part exists, or this phone just made a plain write), call
`moment('memory.both-sides', { key: refKey(k.source), about: k.source })`. It is keyed, so both phones may call
it and the Raft is paid once. Skip the call when `hasMoment('memory.both-sides', key)` is already true.

**Side badge on cards** (`sideBadge(k, P, me, partner)`, pure, first match):

| Condition | Badge |
|---|---|
| Both members have a shown side | "Two sides" with both `WhoDot`s |
| `P.status === 'both'`, partner's part readable, `P.seenAt` unset | "🐚 Both sides are in" (accent) |
| Partner's part exists and is not readable | "🐚 {name}'s side is tucked in" |
| My part exists and is not open to the partner | "🐚 Your side is tucked in" |
| Exactly one member has a shown side | "One side so far" |
| Otherwise | none |

**Nudge line.** The side sheet shows one question above the field. On first open for a keepsake:
`await prepare(['memory-my-side'])`, then `dealOne({ packs: ['memory-my-side'], maxDepth: 2, forms: ['text'],
vars: { memory: k.title }, seed: k.id })`; store its id with `db.merge(META, k.id, { ask: prompt.id })` so both
partners get the same question, and render it with `renderText(prompt.text, { me, partner, memory: k.title })`.
It is a hint, not a dealt card: do not call `markSeen`. If the kit returns `null` or is not ready within one
second, use a line from `copy.ts` chosen by `hash14(k.id)`.

### 4.7 Laugh Vault

**Banking** (`bankLaugh`, plain writes): `id = newId()`; text trimmed, cut to `LAUGH_MAX`; credit trimmed, cut
to `CREDIT_MAX`, stored only for type `quote`; text may be empty only when a photo is staged.

1. `db.set(VAULT, id, { v: 1, type, text, credit, day: today, by: me.id, at: now() })`.
2. `ref = laughRef(id, laughTitle(entry))`; `keep({ kind: 'laugh', day: today, title: laughTitle(entry),
   by: 'both', source: ref })`, with `db.set(META, kidOf(ref), { v: 1, author: me.id })` written just before it.
3. A staged photo becomes an outbox item with target `laugh`.
4. `moment('laugh.banked', { about: ref })`, the notification in 4.9, FX.

`laughTitle(entry)`: the text cut to 80 at a word boundary; a quote is wrapped in curly quotation marks; an
entry with no text is titled "You had to be there".

**Edit** (author): merge the vault doc, re-`keep()` with the new title and day. **Delete**: 4.8.
**Day**: defaults to today; the author can change it on the laugh's screen ("When was this?").

**Resurfacing** (`pickResurface(entries, today, quiet, r)`, pure; `r` is `rng(dailySeed('us-memories.laugh'))`
from the game kit, so both phones draw the same numbers on the same local day):

1. If an entry already has `lastShown === today` and is not muted, return it (lowest id if several). This keeps
   the day's pick stable after it has been marked.
2. If `quiet` is false, return `null`.
3. `eligible` = entries that are not muted, with `daysBetween(day.key(at), today) ≥ RESURFACE_MIN_AGE`, and
   with no `lastShown` or `daysBetween(lastShown, today) ≥ RESURFACE_COOLDOWN`; sorted by id.
4. If `eligible` is empty, return `null`. If `r.chance(RESURFACE_CHANCE)` is false, return `null`. Otherwise
   return `r.pick(eligible)`. (Always call `chance` before `pick`.)

The first surface that renders the pick (strip, vault or widget) calls `markResurfaced(id)`:
`db.merge(VAULT, id, { lastShown: today })` and `db.inc(VAULT, id, 'shown', 1)`, at most once per entry per day
per device (in-memory guard plus the `lastShown` check). Two phones writing the same `lastShown` converge.

"Not this one" and the switch on the laugh's screen set `muted: true` (either partner; the switch turns it back
to `null`). A muted entry stays in the vault and on the timeline and is never resurfaced. The per-member switch
"Resurface laughs" (section 9) hides resurfacing on that member's devices only and stops those devices from
marking.

"Pull one out" uses `rng(String(now()))` locally and writes nothing.

### 4.8 Tuck away, delete, and who may do what

`actionsFor(k, meta, me)` (pure). `own` = `k.source.module === 'us-memories'`; `author` = `own` and
`meta?.author === me.id`. A Driftwood keepsake with no meta doc (not synced yet) offers neither Edit nor Delete;
a recollection has no author at all, so it is never editable or deletable here.

| Action | Shown when | Effect |
|---|---|---|
| Edit | `author` and the ref kind is `memory` or `laugh` | 3.6, or inline editing on the laugh's screen |
| Add or change my side | kind in `SIDE_KINDS` | 4.6 |
| Send to Chat | `canHandoff('us-chat', 'compose')` | `handoff({ to: 'us-chat', action: 'compose', draft: { share: k.source } })` |
| Open the original | not `own`, and the source module is not `us-common-kit` | `openRef(k.source)` |
| Tuck away / Bring back | always, either partner | set or clear `hidden` (11.2); toast "Tucked away" with **Undo** |
| Delete | `author` and the ref kind is `memory` or `laugh` | below |

**Tuck away** removes the card from both timelines, from echoes and from the Tide Log. It writes no author and
sends nothing. A tucked laugh stays in the vault (use "Not this one" to stop it resurfacing).

**Delete** asks `confirmDialog({ title: 'Delete this memory?', body: 'It disappears from both phones, photos
included.', danger: true })` (laugh: "Delete this laugh?"). Then, in order: drop any outbox item for it;
`unsend()` or `removeMine()` my side if I have one (ignore `SealError`); `unkeep(k.source)`; for each id in
`meta.photos`, `blobs.remove(id)` and `blobs.remove(t)` (failures and offline are ignored; an orphaned blob is
acceptable); `db.del(META, kid)`; for a laugh also `db.del(VAULT, id)`; later-step data: delete scrapbook
elements whose `from === kid`. Navigate back to the timeline and toast "Deleted for both of you." There is no
undo. The common kit keeps the removed keepsake row for 30 days before purging it; nothing renders it.

Keepsakes from other modules cannot be deleted here. Their own module decides (unstarring an answer, removing a
date), and that module calls `unkeep`.

### 4.9 Notifications (all `notify.partner`, `feature: 'us-memories'`; none when unpaired)

| When | kind | Title | Body | Key | Link |
|---|---|---|---|---|---|
| I keep a new memory | `gift` | "{me} kept a memory" | "It's in Driftwood, with room for your side." | `us-memories:new:{me.id}` | `/memory/:id` |
| I tuck in my side and the partner has none | `gift` | "{me} tucked their side into a memory" | "Add yours whenever. They open together." | `us-memories:side:{kid}:{me.id}` | keepsake screen |
| I tuck in my side and theirs is already in | `gift` | "Both sides are in" | "Two clamshells ready to open." | `us-memories:sides:{kid}` | keepsake screen |
| I show mine now | `gift` | "{me} sent their side ahead" | "Read it any time." | `us-memories:ahead:{kid}:{me.id}` | keepsake screen |
| I write a plain side | `gift` | "{me} added their side to a memory" | none | `us-memories:side:{kid}:{me.id}` | keepsake screen |
| I bank a laugh | `info` | "{me} banked a laugh" | none | `us-memories:laugh:{me.id}` | `/vault` |
| Phase 2: I tuck in a recollection | `gift` | "{me} remembered something for you two" | "Add yours and both open." | `us-memories:side:{kid}:{me.id}` | `/recollection/:id` |
| Phase 2: I add a Tide Log sentence | `gift` | "{me} wrote a line in the {Month} Tide Log" | none | `us-memories:log:{month}:{me.id}` | `/recap/:month` |

Titles and bodies never quote a memory's title, a side, a joke or a sentence. Keys coalesce bursts (three
memories in a row leave one inbox line pointing at the newest). Clearing: taking a side back clears my `side`
and `ahead` keys; opening a keepsake screen clears every key above for that keepsake that was addressed to me;
opening `/vault` clears the partner's `laugh` key. The module never sends a reminder, never reports a tuck-away
or a deletion, and never tells a partner that the other has or has not read something.

### 4.10 Remember When (phase 2)

- Packs: `RW_PACKS = ['memory-firsts', 'memory-small-things', 'memory-laughs']` (60 prompts, text form, depth
  1 or 2, owned by the prompt kit). The tab is rendered only when `listPacks('memory')` contains all three.
- A **round** is the meta doc of the keepsake-to-be: `kid = kidOf(recollectionRef(promptId))`, carrying `rw`
  (section 5). Its sealed pair is `pairIdOf(kid)` with body `{ text }` (at most `RECOLLECTION_MAX`), same options
  as sides. Because the id derives from the prompt, two phones drawing at the same moment land on one round.
- **Draw**: `await prepare(RW_PACKS)`; `dealOne({ packs: RW_PACKS, maxDepth: 2, forms: ['text'],
  setting: profile.apartMode ? 'apart' : 'any', exclude: <prompt ids of every existing round>,
  seed: space.id + '/rw/' + <number of rounds> })`. `null` → "You've told every story in the pile. More wash in
  with updates." Otherwise `db.merge(META, kid, { v: 1, rw: { promptId, text, depth, drawnBy: me.id,
  drawnAt: now() } })` and `markSeen(promptId, 'us-memories', 'shown')`.
- Round state from the pair: `fresh` (empty), `mine-tucked`, `theirs-tucked`, `ready` (both in, I have not
  opened), `open` (anything readable by me, or mine open to the partner). Open rounds do not count toward
  `RW_OPEN_MAX`.
- **Swap** and **Let it drift** are offered only on a `fresh` round: `db.del(META, kid)` and
  `markSeen(promptId, 'us-memories', 'passed')`; swap then draws again with the old prompt in `exclude`.
- **Tuck it in**: `pair.seal({ text })`, notification (4.9). Edit, take back, show mine now and the wave work
  as in 4.6.
- **Keeping.** Whenever a phone sees a round in state `open` and `isKept(ref)` is false:
  `keep({ kind: 'memory', day: rw.day ?? day.key(<latest sealedAt this phone can see>), title: <prompt text cut
  to 80>, by: 'both', source: ref })`. The mirror in 4.6 then copies each member's text, cut to `SIDE_MAX` at a
  word boundary with "…", into `sides`. The recollection screen always shows the full pair bodies.
- "When was this?" sets `rw.day` and re-keeps with that day, so the story lands where it happened on the timeline.
- The Pearl rule of 4.6 applies unchanged (key `refKey(recollectionRef)`); no extra moment.
- A recollection cannot be edited after it opens; a member may remove their own text (`removeMine`), which also
  clears their mirrored side.

### 4.11 Tide Log (phase 2)

`buildRecap(month, list, today)` is pure and is the whole page; nothing is stored until a partner writes a
sentence. `list` is the default `useKeepsakes()` result restricted to days inside the month.

```ts
interface Recap {
  month: string; label: string;                  // '2026-11', 'November 2026'
  soFar: boolean;                                // month === today's month
  total: number; quiet: boolean;                 // quiet = total < RECAP_MIN
  counts: { key: CountKey; n: number }[];        // non-zero only, in the fixed order below
  highlights: Keepsake[];                        // at most HIGHLIGHTS_MAX
  cover?: BlobId;                                // first photo of the first highlight that has one
  headline: string;
}
type CountKey = 'trips' | 'dates' | 'firsts' | 'memories' | 'laughs' | 'wins' | 'letters' | 'answers'
  | 'milestones' | 'dreams' | 'gifts' | 'doodles' | 'photos';
```

- Counts are Raft totals only, never per person. `letters` counts kinds `letter` and `capsule`; `photos` is the
  sum of `k.photos.length`; the rest count their kind. Chip text uses singular and plural forms from `copy.ts`
  ("1 date", "4 dates", "2 laughs banked").
- Highlight score: kind weight (milestone 5, trip 5, dream 4, date 3, first 3, gift 2, win 2, memory 2,
  letter 2, capsule 2, laugh 1, answer 1, doodle 1) + 3 if it has photos + 2 if both sides are present in
  `k.sides` + 1 if it has a body. Sort by score descending, then day ascending, then id; take greedily, at most
  two of any kind, until `HIGHLIGHTS_MAX`.
- Headline: `dominant` is the count key (excluding `photos`) with the highest `weight × n`, ties by the fixed
  order; the template is `HEADLINES[dominant][sum of the month string's char codes % length]`, with `{month}`
  and `{n}` filled in (templates are written so n = 1 reads correctly, or come in one/many pairs). A quiet
  month uses `HEADLINES.quiet` and shows whatever keepsakes it has without a count row.
- A month appears on the index when it has at least one keepsake. A past month's page never changes unless
  keepsakes dated in it are added, tucked away or removed.
- Sentences: `db.merge(RECAPS, month, { v: 1, lines: { [me.id]: { text, at: now() } } })`, text trimmed and cut
  to `RECAP_LINE_MAX`; clearing merges `null`. Both sentences are visible at once (not sealed) and can be
  edited at any time. Notification per 4.9 on the first save of a sentence for that month. No reward.
- Index cards show only the avatars of members whose sentence exists; nothing marks a missing one.

### 4.12 Scrapbook (later)

- A **page** is a 4:5 canvas in normalised coordinates (0 to 1 on both axes). Layouts give photo slots as
  `[x, y, w, h, tilt°]`:

  | Layout | Slots |
  |---|---|
  | `one` | `[.08, .08, .84, .62, -1.5]` |
  | `two` | `[.06, .07, .52, .42, -2]`, `[.42, .40, .52, .42, 2]` |
  | `three` | `[.06, .06, .56, .40, -2]`, `[.50, .26, .44, .30, 3]`, `[.14, .50, .50, .34, 1]` |
  | `four` | `[.06, .06, .42, .36, -2]`, `[.52, .08, .42, .36, 2]`, `[.06, .46, .42, .36, 1.5]`, `[.52, .48, .42, .36, -1.5]` |

- **Elements**, one document each: `photo` (bound to a slot; id `<pageId>.s<slot>`, so two partners filling the
  same slot converge on one doc), `caption` (id `<pageId>.c`, one per page, at most 120 characters, last write
  wins), `sticker` (at most 12, id `newId()`, common kit sticker ids), `tape` (at most 6, id `newId()`, one of
  six colours). Photos are picked from existing Driftwood photos (`blob`, `thumb`, `from: kid`); pages upload
  nothing.
- Stickers and tape are freely placed: drag to move, two-finger rotate and scale, or the toolbar buttons
  (rotate ±15°, scale ×1.15 or ÷1.15, to front, remove). On gesture end: `db.merge(ELEMENTS, id, { x, y, r, s })`
  with `x`, `y` clamped to 0.02–0.98, `s` to 0.5–2.5, `r` normalised to −180…180. "To front" sets `z = now()`;
  draw order is `z`, then id.
- **Live preview**: while dragging, send `{ t: 'move', page, el, x, y, r, s }` on channel `us-memories.page` at
  most 12 times a second. The other phone applies it as a transient override that expires 1.5 s after the last
  message; the document write on drop is the truth. Nothing depends on the channel.
- Either partner edits anything on a page. Only the creator deletes a page: one `db.batch` deleting the page
  and its elements (confirm first).
- Changing a page's layout keeps slot elements whose slot index still exists and deletes the rest after a
  confirm.

---

## 5. Data model

All collections are shared unless marked. Writes are `set`, `merge`, `inc` and `del` without `ifRev`; the only
compare-and-set in the feature happens inside the seal kit. No channel traffic in v1.

```ts
// us-memories.meta            id: the keepsake id ('k.' + refKey(source))                       v1
// What Driftwood knows about a keepsake beyond the common kit's row. Created for every Driftwood-made
// keepsake; created lazily (by merge) for others when a nudge is first dealt.
interface KeepsakeMeta {
  v: 1;
  author?: MemberId;                              // who made it here; decides Edit and Delete
  from?: UsRef | null;                            // handoff origin ("Started from")
  photos?: Record<BlobId, { t: BlobId; w: number; h: number } | null>;   // thumbs of photos uploaded here
  ask?: string;                                   // prompt id of the "my side" nudge
  rw?: { promptId: string; text: string; depth: 1 | 2; drawnBy: MemberId; drawnAt: number; day?: LocalDay };  // phase 2
}

// us-memories.vault           id: newId()                                                        v1
interface VaultEntry {
  v: 1;
  type: 'joke' | 'quote' | 'moment';
  text: string;                                   // 0–280; empty only with a photo
  credit?: string | null;                         // quotes only, ≤ 40
  photo?: { id: BlobId; thumb: BlobId; w: number; h: number } | null;
  day: LocalDay;                                  // when it happened
  by: MemberId; at: number;
  muted?: true | null;                            // never resurfaces; either partner
  lastShown?: LocalDay;                           // last resurfacing day
  shown?: number;                                 // db.inc
}

// us-memories.recollections   seal-kit sealed pairs; ids and shapes are the kit's                 v1
//   pairId = pairIdOf(kid); body = { text: string }; options { rule: both-in, lapseHours: 72 }.
//   Holds the parts, the gate docs and each member's PRIVATE slip (draft, seen stamp).
//   Read only through useSealedPair / useSealedPairs.

// us-memories.recaps          id: 'YYYY-MM'                                                      phase 2
interface RecapDoc { v: 1; lines: Partial<Record<MemberId, { text: string; at: number } | null>> }

// us-memories.pages           id: newId()                                                        later
interface PageDoc { v: 1; title: string; layout: 'one' | 'two' | 'three' | 'four';
  paper: 'sand' | 'shell' | 'kelp' | 'dusk' | 'night'; createdBy: MemberId; at: number }

// us-memories.elements        id: '<pageId>.s<slot>' | '<pageId>.c' | newId()                    later
interface ElementDoc { v: 1; page: string; type: 'photo' | 'caption' | 'sticker' | 'tape';
  slot?: number; blob?: BlobId; thumb?: BlobId; from?: string;       // photo
  text?: string;                                                     // caption
  sticker?: string; color?: string;                                  // sticker id; tape colour id
  x: number; y: number; r: number; s: number; z: number; by: MemberId; at: number }
```

| Collection | Private parts | Written by | Operations | Size after two years |
|---|---|---|---|---|
| `meta` | none | either partner | `set` on create, `merge` after (nested keys never collide), `del` on delete | hundreds, ≤ 0.6 KB |
| `vault` | none | author for content; either for `muted`, `lastShown`, `shown` | `set`, `merge`, `inc`, `del` | tens to hundreds |
| `recollections` | each member's slip | the seal kit | the kit's (edit and unsend are compare-and-set) | 3 small docs per sided keepsake |
| `recaps` | none | each member their own `lines` key | `merge` | 24 |
| `pages`, `elements` | none | either | `set`, `merge`, `batch` delete | tens, hundreds |

Kit data this module causes to be written: keepsakes (`keep`, `unkeep`, `setMySide`, hide), comments and
reactions on keepsake sources, waves, the `memoriesKept` number and marks (through `moment`), the prompt kit's
seen log (phase 2).

Device-local, never synced: the photo outbox (IndexedDB), the strip dismissal (local storage, per day), the add
form's text (session storage), in-memory guards. Per-member synced settings (`useMySetting`):
`us-memories.showEchoes` (default true), `us-memories.resurface` (default true).

Reading contract for other modules: none. The Almanac counts keepsakes through the common kit.

---

## 6. Content needed

Everything is freshly written for Otter Half and ships in `copy.ts` and `model.ts`. Voice: a friendly host who
is fond of you both. Never "you haven't", never a count of what one partner did.

### 6.1 Keepsake kinds (13, complete)

| Kind | Emoji | Label | Card | Chip | Takes sides | Can be made here |
|---|---|---|---|---|---|---|
| `memory` | 🪵 | Memory | full | All | yes | yes (default) |
| `date` | 🕯️ | Date | full | Dates | yes | yes |
| `first` | ✨ | First | full | Firsts | yes | yes |
| `win` | 🏆 | Win | full | Wins | yes | yes |
| `trip` | 🧭 | Trip | full | Trips | yes | yes |
| `laugh` | 😂 | Laugh | line | Laughs | no | yes (the vault) |
| `letter` | ✉️ | Letter | full | Letters | no | no |
| `capsule` | ⏳ | Time capsule | full | Letters | no | no |
| `answer` | 🐚 | Answer | line | Letters | read-only | no |
| `milestone` | 🎉 | Milestone | line | Milestones | no | no |
| `dream` | 🌠 | Someday, done | full | Milestones | yes | no |
| `gift` | 🎁 | Gift | full | Milestones | yes | no |
| `doodle` | 🖍️ | Doodle | full | All | yes | no |

Unknown kinds render as a full card with 🪵 and the label "Keepsake".

### 6.2 Vault types (3, complete)

| Type | Emoji | Chip | Placeholder examples (write 6 per type) |
|---|---|---|---|
| `joke` | 🤭 | Inside joke | "The thing only you two say…" · "The word that sets you both off" |
| `quote` | 💬 | Quote | "Who said what?" · "Word for word, if you can" |
| `moment` | 🫣 | Had to be there | "Describe the chaos in one line" · "You had to be there, but try anyway" |

Fixture entries for tests and the two-phone run (original; do not ship as content): "We are not lost, we are
scenic." (quote, credit "Sam, forty minutes in") · "The Great Soup Incident" (moment) · "pigeon with ambition"
(joke) · "I'm not asleep, I'm resting my eyes at you." (quote) · "Two forks, one cake, zero regrets" (moment).

### 6.3 Rotating lines (`copy.ts`)

| Set | Quantity | Tone | Examples |
|---|---|---|---|
| Title placeholders | 12 | small, specific, ordinary days welcome | "The night the tent gave up" · "First pancakes in the new place" · "Caught in the rain on purpose" · "The long way home" · "Sunday, nothing planned, perfect" · "That tiny bakery" · "We finally fixed the shelf" · "Train picnic" |
| My-side nudges (fallback when the prompt kit has none) | 10 | one concrete question, answerable in a line | "What do you remember most?" · "The bit you'd tell a friend" · "One detail only you noticed" · "What were you thinking right then?" · "What made you laugh?" · "What would you do again tomorrow?" |
| Resurfacing headers | 8 | playful, never a test | "Remember this?" · "This one floated back up" · "From the vault, with love" · "Still funny?" · "Fished this out for you two" · "Exhibit A" |
| Bank confirmations (toast) | 6 | quick | "Banked." · "In the vault." · "Saved for a rainy day." · "Filed under: us." |
| Keep confirmations (toast) | 6 | warm | "Kept." · "That one's safe now." · "Washed up and staying." · "On the pile it goes." |
| Empty chip bodies | 8 (one per chip) | inviting | Firsts: "The first time you try something together, it lands here." · Laughs: "Bank the next thing that makes you both wheeze." · Trips: "Anywhere counts. Even the next town over." |

Fixed strings (complete): "Washed back up" · "1 year ago today" / "{n} years ago today" · "Half a year ago
today" · "A month ago today" · "Tuck these away for today" · "Two sides of it" · "Add your side" · "Add yours to
open both" · "Tucked in. Opens when {name} adds theirs." · "{name}'s side is tucked in." · "Show mine now" ·
"Take it back" · "Open together" · "Tucked away" / "Bring back" · "Deleted for both of you." · "That's where the
tide first came in." · "New at the top". Copy never contains "waiting", "still hasn't", "yet to" or "overdue".

### 6.4 Prompts this module consumes (owned and shipped by `us-prompt-kit`)

- `memory-my-side` (20, every text uses `{memory}`), used for the nudge line in v1. Lines in the spirit this
  module needs, offered to the kit's author: "One detail from {memory} that only you noticed." · "{memory}:
  what's the first picture that comes to mind?" · "What would you tell a friend about {memory}, in one line?" ·
  "If {memory} had a sound, a smell or a taste, what was it?" · "{memory}: what did {partner} do that you still
  smile about?" · "What were you thinking right before {memory} got good?"
- `memory-firsts`, `memory-small-things`, `memory-laughs` (20 each), used by Remember When. Requirements: text
  form, depth 1 or 2, about one past moment of the couple's own, answerable in three sentences, no rankings and
  no "best ever" superlatives that invite comparison, no assumptions (BRIEF design laws). Examples in the right
  spirit: "The day we met, in three sentences each." · "A small moment nobody else knows about." · "The first
  meal you remember us sharing. What was on the table?" · "A place that feels like ours. What happened there?" ·
  "A day that went completely wrong and is funny now." · "The first time you thought: oh, I like this one." ·
  "Something ordinary we did early on that you'd happily repeat tomorrow." · "A song, a smell or a snack that
  sends you straight back to us. Back to when?"

### 6.5 Tide Log copy (phase 2)

`HEADLINES`: 3 templates per dominant key plus 5 quiet ones (41 lines). Tone: a ship's log kept by someone
cheerful; states what happened, never grades it. Examples: trips "{month} had somewhere else in it." · dates
"{month}: evenings set aside for each other, {n} of them." · firsts "New things tried in {month}: {n}. Bold." ·
laughs "{month} was mostly giggling, by the look of it." · memories "{month} left {n} things worth keeping." ·
milestones "{month} had a milestone in it. Look at you two." · wins "{month} had something to cheer about." ·
quiet "A quiet month on the water. Those count too." · quiet "Not much washed up in {month}. The tide comes
back." Sentence placeholders (6): "One sentence for {month}…" · "If {month} had a title, it'd be…" · "The thing
I'll remember from {month} is…". Count chip forms: one and many for each of the 13 count keys.

### 6.6 Scrapbook sets (later)

Four layouts (4.12); five papers named Sand, Shell, Kelp, Dusk, Night, each a semantic-token background with a
faint drawn texture; six tape colours from tokens (`accent`, `primary`, `shell`, `pearl`, `good`, `together`)
with a torn-edge mask; stickers are the common kit's `STICKERS`.

### 6.7 Art (drawn in code, SVG, semantic tokens only)

A driftwood plank (month header: a bleached, slightly bowed board with two knots and a carved-looking label);
the empty-timeline drawing (a piece of driftwood on a tideline with a photo propped against it and one paw
print); the vault drawing (a barnacled sea chest, lid ajar, bubbles rising); a photo-corner motif for mosaic
tiles; a ribbon for milestones. All original shapes; no text baked into the art.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

Rewards, feed lines and Raft numbers go only through the common kit's `moment()`.

| When | Call | Effect (common kit table) |
|---|---|---|
| A new memory is created here | `moment('memory.added', { about: ref })` | 2 Shells and 2 Bond XP to the actor, at most 3 a day; feed line "added a memory" once a day; `memoriesKept` + 1 |
| Both sides of a keepsake are open (4.6) | `moment('memory.both-sides', { key: refKey(source), about: source })` | 1 Pearl and 3 Bond XP, once per keepsake per Raft; no feed line |
| A laugh is banked | `moment('laugh.banked', { about: ref })` | 1 Shell and 1 Bond XP, at most 3 a day, no feed line, `memoriesKept` + 1 |
| Edit, tuck away, bring back, delete, mute, Tide Log sentence, scrapbook arranging | none | reward-silent by design |

A recollection (phase 2) pays through the same `memory.both-sides` rule. Nothing pays twice: `memory.added` is
called only by `createMemory`, never by edits, outbox landings or handoff prefills.

Notifications: the table in 4.9. Activity feed: only the common kit's "added a memory" line; titles, sides and
jokes never appear in the feed. Stats: the Raft number `memoriesKept` (shown by the Almanac). Everything else on
screen is derived from the keepsake list (total, per-chip counts, photo count, vault size). No per-person
counts, no streaks, nothing recorded through `stats.record`.

---

## 8. Juice and delight

- **Keeping a memory.** On save a low wave sweeps up from the bottom of the form (360 ms), the new card rides
  it into place at the top of the timeline with a 2° settle, `sfx.play('splash', { volume: 0.5 })`,
  `haptics.success()`, and the rewards chip from the platform.
- **Planks.** Month headers are drawn driftwood. When a plank becomes stuck to the top it bobs once (4 px,
  240 ms).
- **Photos.** Mosaic tiles carry a drawn photo-corner on the first tile. A thumb cross-fades to its full image
  (160 ms). Waiting uploads shimmer with `SyncWave`.
- **Sides.** The clam ceremony, its sound and haptics are the seal kit's. Driftwood adds: when both lines are
  first shown, `celebrate('pearls')` once, and both otters' avatars lean toward each other for 600 ms.
- **Banking a laugh.** The text pops into a bubble that floats up into the list, `sfx.play('pop')`,
  `haptics.light()`, and the banker's `OtterAvatar` in the quick-add bar gives a two-frame giggle (mood
  `happy`, 8° wobble twice).
- **Pull one out.** The sea chest rattles (three 6° shakes), the lid flips (`sfx.play('flip')`), the entry
  rises out.
- **Washed back up.** Cards drift in from the left one after another (60 ms stagger) with a faint foam line
  under the row; the resurfaced laugh has a lantern-warm glow.
- **Tuck away.** The card folds down and slides off to the right (200 ms), `sfx.play('whoosh', { volume: 0.4 })`.
- **Milestone ribbons** unfurl the first time they scroll into view on a device.
- Otter cameos: the author's avatar on "Kept by", both avatars on open sides, the banker's otter in the vault,
  the partner's otter on a tucked-in clam.
- All sound, haptics and celebration go through `@/core/fx` and so obey device preferences. Reduced motion:
  no sweeps, bobs, rattles or staggered entrances; state changes are cross-fades of at most 120 ms.

---

## 9. Accessibility and settings

- Every control is a real button with a name: cards are buttons named "{kind label}: {title}, {long day}";
  the filter row is a `radiogroup`; the Jump sheet is a list of buttons; mosaic tiles are buttons named "Photo
  {i} of {n} from {title}" and images carry the same text as `alt`.
- The photo viewer has visible previous, next and close buttons, announces "Photo 2 of 5", and closes on the
  platform back action.
- Long-press menus (photo strip, cards) always have a visible "⋯" alternative. Photo reordering is "Make first"
  from a menu, not drag only.
- Colour is never the only signal: side badges carry text, `WhoDot` for "ours" is split, pending uploads have a
  `SyncWave` with its status name, failed uploads say so in words.
- Text scales to 200%: clamps grow with the text, the two sides stack, chips wrap or scroll, nothing scrolls
  the page horizontally at 360 px.
- Touch targets are at least 44 px, including "⋯", tile remove buttons and strip cards.
- Both themes, semantic tokens only; the viewer backdrop uses `bg-ink` at 95% in the light theme and `bg-bg` in
  Night Cove, never raw black.
- Scrapbook (later): every gesture has a toolbar equivalent; elements are focusable in reading order with names
  like "Sticker: Holding paws".

Settings (overflow menu, saved per member with `useMySetting`, each with a one-line explanation):

| Setting | Default | Effect |
|---|---|---|
| Show what washes back up | on | Off hides the strip and widget rows 1 and 2 on my devices |
| Resurface laughs | on | Off hides "Remember this?" on my devices and stops them marking entries |

Notification classes and quiet hours are the platform's. There is no setting that shows one partner what the
other has opened, written or skipped.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs us-memories` is clean; the module imports only `@/core/*`, the three declared kits,
   installed packages and its own folder, and writes only `us-memories.*` collections directly.
2. With an empty Raft the timeline shows the empty state; "Keep a first memory" opens `/new`; saving with only
   a title creates one keepsake of kind `memory` dated today and returns to its screen.
3. A memory saved with no title takes its title from the caption (first 40 characters) or, with only photos,
   from the long day; a day after today is clamped to today; a seventh photo is refused with the toast.
4. A keepsake written by another module with `keep()` (simulate a `date` with a source in `us-dates`) appears
   on the timeline under Dates and All, shows a `RefChip` of its source, offers Tuck away and Open the original,
   and offers neither Edit nor Delete.
5. `matchesChip` passes the table in 4.2 for all 13 kinds, with and without photos; an unknown chip in the URL
   shows everything.
6. `visibleMonths` returns whole months only and at least `want` items when available; the Jump sheet brings a
   month from three years back into view without rendering every older card.
7. `addMonthsDay` passes the four vectors in 4.3; `echoesFor` returns a keepsake dated 2025-12-25 as "1 year ago
   today" on 2026-12-25, one dated 2026-06-25 as "Half a year ago today", one dated 2026-11-25 as "A month ago
   today", never returns a hidden keepsake, and skips milestones for the month and half-year groups.
8. Photos: a picked image is uploaded as a full blob (long edge ≤ 1600) and a thumb (≤ 480); `meta.photos`
   records the pair; cards request only thumb URLs for photos uploaded here; the viewer shows thumb then full.
9. Offline: with the network off, a memory with two photos saves at once, shows local previews with `SyncWave`,
   and the banner reads "2 photos will sync"; after a reload the outbox is still there; on reconnect the photos
   upload once each, the keepsake's `photos` holds two ids in the chosen order, and the banner disappears.
10. Deleting a memory while its photos are still uploading leaves no keepsake, no meta doc and no blobs once
    the uploader has run.
11. `composeMode` and `sideBadge` pass every row of their tables; with no partner a side is written plainly and
    no clam is shown.
12. The mirror writes `k.sides[me]` exactly once after a reveal, after "Show mine now" and after a lapse, and
    never after "Take it back".
13. `pickResurface` returns `null` on a day with echoes, never returns a muted entry, an entry younger than 14
    days or one shown within 60 days, returns the same entry for the same seed and inputs, and keeps returning
    today's pick after `lastShown` is written.
14. Banking a laugh from the quick-add bar takes one field and one tap, creates one vault doc and one `laugh`
    keepsake, and clears the bar with the keyboard still open; a quote stores its credit; deleting it removes
    both documents on both phones.
15. Tucking a keepsake away removes it from both timelines, from echoes and from the widget within two seconds,
    lists it under Tucked away on both phones, and sends no notification; Bring back restores it.
16. `actionsFor` gives Edit and Delete only to the author of a Driftwood-made memory or laugh; the partner
    opening `/memory/:id/edit` is redirected.
17. **Two-phone scenario** (`e2e.play.mjs`): A opens `/new`, adds a generated PNG, the title "Train picnic" and
    the side "You dropped the olives and bowed". B's timeline shows the card within two seconds with the badge
    "🐚 A's side is tucked in" and the thumb once uploaded. B opens it, sees a closed clam and no text from A,
    taps "Add yours to open both", writes a side, tucks it in and taps "Open together"; both clams open on B's
    phone and the Pearl chip appears once. A's screen shows "Both sides are in"; A opens together and sees both lines; the wallet
    shows one Pearl gained in total. B reacts with 🦦 and A sees the chip. A banks "pigeon with ambition"; B
    sees it in the Laugh Vault. B tucks the memory away; it leaves A's timeline; A brings it back from Tucked
    away. Screenshots: timeline with the tucked-in badge, the clam pair before and after opening, the vault.
18. Notifications follow 4.9: none quotes a title, side or joke; three memories in a row leave one inbox line;
    opening the keepsake clears its lines; nothing is sent for edits, tuck-away or delete.
19. `moment('memory.added')` fires once per created memory and never on edit or outbox landing;
    `memory.both-sides` pays one Pearl per keepsake even when both phones call it.
20. Empty, loading, offline and not-yet-paired states exist for the timeline, keepsake screen, vault and
    tucked-away list; both themes render with semantic tokens only; nothing scrolls horizontally at 360 px;
    with reduced motion on there is no sweeping or looping animation; no network request leaves `/api`.

Phase 2 adds: two phones drawing a prompt at the same moment end with one round; a recollection opens on both
phones and becomes one keepsake with two mirrored sides cut to 140 characters; `buildRecap` reproduces a
fixture month (counts, highlight order, headline index) and is identical on both phones; a quiet month renders
the quiet page.

---

## 11. Build notes

### 11.1 Size and files

L, at the top of the band: about 2,900 lines for v1. Phase 2 adds about 650 and the scrapbook about 800, each in
its own lazily imported subfolder (`remember/`, `log/`, `pages/`) so v1 never loads them; if the scrapbook is
built, treat it as a separate work package for a second engineer, touching only `pages/` and the delete rule
in 4.8.

| File | Contents | Lines (approx.) |
|---|---|---|
| `feature.ts` | Manifest: id `us-memories`, title "Driftwood", tagline "Where your moments wash up and stay", icon 🪵, `order: 60`, `needsPartner: false`, `widget`, keywords memories, photos, timeline, scrapbook, jokes, laugh; `shelf: 'remember'`, `models: ['shared-state']`, `minutes: [1, 10]`, `soloPlay: 'full'`, `offlineSolo: true`, tags `['photos', 'memories']`, description "Every date, first, laugh and ordinary Tuesday you two decide to keep, washed up on one long shoreline.", the two `quickActions` of 3.10 | 20 |
| `App.tsx` | Routes, tabs shell, uploader start, mirror effect, notification clearing | 100 |
| `model.ts` | Types, collection names, constants, kind and chip tables, ref builders | 140 |
| `ids.ts` | `hash14`, `kidOf`, `pairIdOf` | 30 |
| `logic.ts` | `groupByMonth`, `matchesChip`, `visibleMonths`, `addMonthsDay`, `echoesFor`, `pickResurface`, `mosaic`, `laughTitle`, `fallbackTitle`, `validateMemory`, `actionsFor`, `composeMode`, `sideText`, `sideBadge`, `widgetState` (all pure) | 320 |
| `store.ts` | `createMemory`, `saveEdit`, `deleteKeepsake`, `setTucked`, `bankLaugh`, `editLaugh`, `setMuted`, `markResurfaced`, side actions, notifications | 300 |
| `photos.ts` | `prepPhoto`, `photoSrc`, `Mosaic` component | 90 |
| `outbox.ts` | IndexedDB store, uploader, landing | 180 |
| `hooks.ts` | `useDriftwood` (keepsakes joined with meta, pairs, vault, outbox), `usePhotos` | 110 |
| `Timeline.tsx`, `KeepsakeCard.tsx`, `WashedUp.tsx` | 3.1 to 3.3 | 470 |
| `KeepsakeScreen.tsx`, `SideBlock.tsx`, `PhotoViewer.tsx` | 3.4, 3.5, 3.7 | 460 |
| `MemoryForm.tsx` | 3.6 | 240 |
| `Vault.tsx` | 3.8 including the laugh block used by `KeepsakeScreen` | 240 |
| `Tucked.tsx`, `Widget.tsx` | 3.9, 3.10 | 120 |
| `copy.ts`, `art.tsx` | Lines and drawings | 170 |
| `logic.test.ts`, `ids.test.ts`, `store.test.ts`, `outbox.test.ts` | Unit tests | not counted |
| `e2e.play.mjs`, `README.md` | Two-phone run; what is built, deviations, later list | not counted |

Build order: `model.ts`, `ids.ts`, `logic.ts` and their tests first (they need no kit); then store, photos and
outbox; then screens; the widget last.

### 11.2 Kit and platform behaviour this spec relies on

Check each against the kit's `index.ts` and `docs/api/*.md` before building. If one is missing, write
`docs/requests/us-memories--<topic>.md` and use the fallback inside this module's folder.

| Owner | Relied on | Fallback |
|---|---|---|
| common | `Keepsake.id === 'k.' + refKey(source)`; `keep()` on an existing source patches the provided fields and replaces `photos` whole | Compute `kid` with `kidOf`; none needed |
| common | Setting `hidden` on any keepsake: a manual re-`keep()` honours `hidden: true` and `hidden: false` (checked in the kit's code). No kit request needed | The call is `keep({ kind, day, title, by, source, hidden, ...(kind === 'answer' ? { depth: 1 } : {}) })` with the keepsake's current values; a kept answer was depth 1 or 2 by rule, so the stand-in depth changes nothing |
| common | `useKeepsakes({ includeHidden: true })`, `isKept`, `setMySide`, `onThisDay`, `useHandoff('new-memory')`, `hasMoment` | As specified by the kit; none |
| common | Moments `memory.added`, `memory.both-sides`, `laugh.banked` (all three are in the kit's table) | None |
| seal | `useSealedPairs(collection, opts)` returns every pair's state | Badges use only `k.sides` ("Two sides", "One side so far"); the mirror runs on the keepsake screen instead of the root |
| seal | `seal` and `sendMineNow` are plain writes; `editBeforeReveal` and `unsend` need a connection and reject with `SealError`; `removeMine` works after opening; `mine.openToPartner` and `theirs.body` behave as in the kit's 4.1 | As the kit specifies; none |
| seal | The whole kit, if it has not landed when v1 is built | Write sides plainly with `setMySide` behind the same `SideBlock`; say so in the README and switch when the kit lands |
| prompt | `prepare`, `dealOne` with `vars.memory`, `renderText`; packs `memory-my-side` (v1) and the three Remember When packs (phase 2) | The fallback nudges in `copy.ts`; hide the Remember When tab |
| platform | `blobs.upload` returns the blob id and accepts `maxEdge` and `quality`; `blobs.remove` deletes | Upload the prepared blobs as they are |
| platform | `rng(seed)` with `chance` and `pick`, and `dailySeed(key)` | A local mulberry32 seeded from `space.id + today` |
| platform | The manifest's `widget` loader (PLATFORM section 5) | None |
| platform | The shell already reports only the feature id as presence, never a sub-path, so writing a side is not visible | Do not call `setPresenceRoute` |

### 11.3 Pure logic that must have unit tests

- `hash14` golden value; `pairIdOf` stays inside `[a-z0-9]{15}`; `kidOf` matches the common kit's id for the
  five ref kinds.
- `groupByMonth`, `matchesChip` (every kind and chip), `visibleMonths` (whole months, `want` beyond the end,
  empty list).
- `addMonthsDay` vectors; `echoesFor` for years, half-year and month, 29 February, excluded kinds, label text
  for 1 and n years, ordering.
- `pickResurface`: quiet and not quiet, age and cooldown boundaries (13 and 14 days, 59 and 60 days), muted,
  stable pick after marking, determinism for a fixed random source, empty vault.
- `validateMemory` and `fallbackTitle`: trimming, limits, clamped day, word-boundary cut, photos-only.
- `mosaic` for 1 to 6 photos and the `max = 4` overflow count; `laughTitle` for each type and for empty text.
- `actionsFor` for author, partner, foreign source, `us-common-kit` source, missing meta.
- `composeMode`, `sideText`, `sideBadge` for every row, with pair states built by hand.
- Outbox: `order` resolution to final ids, landing when the keepsake is gone, retry counting, the capacity rule
  (store functions take an injected `blobs` and `db`).
- Phase 2: `buildRecap` counts, highlight scoring and the two-per-kind cap, headline index, quiet month; round
  state from pair state.

### 11.4 Risks and notes

- **One collection beyond the brief's list.** `us-memories.meta` exists because the common kit's keepsake has
  no place for the author, thumbs or the handoff origin, and features may not write kit collections. It is small
  and keyed by keepsake id.
- **Blob ownership.** Driftwood removes only blobs it uploaded (those in `meta.photos`). Photos on keepsakes
  from other modules stay theirs. If another module deletes its blobs but leaves the keepsake, tiles show the
  "isn't available" state.
- **Photo weight.** Six photos at up to about 1.5 MB each is the largest thing in the app. Thumbs keep the
  timeline light; foreign photos have no thumbs in v1 (see later list).
- **Orphaned sealed parts.** Deleting a memory removes my side but cannot remove the partner's sealed part; it
  stays as an unreferenced few hundred bytes. Accepted.
- **Courtesy seal.** Sides are hidden by the seal kit, not by the server. That is right for a one-line memory;
  nothing here is a secret.
- **Clock and time zones.** Echoes and resurfacing follow each phone's local date; partners in different zones
  can see them a few hours apart. Accepted.
- **HEIC and very large images.** Browsers that cannot decode a file skip it with the toast; the OS photo picker
  usually converts.
- **Growth.** The timeline reads the whole keepsake list (hundreds to low thousands of small rows) and windows
  the rendering. Revisit if a Raft passes about 5,000 keepsakes.
- **Kits land in parallel.** Section 11.2 gives a fallback for each; record any fallback used in the README.

### 11.5 v1, phase 2 and later

**v1 (must ship):** timeline with month planks, chips, window and jump; keepsake cards and screen with source
chip, thread and reactions; add and edit a memory with up to six photos, thumbs and the offline outbox; the
`new-memory` handoff; my side as a sealed pair with mirror, badge and Pearl; Washed back up (years, half-year,
month) and `/today`; Laugh Vault with quick add, search, pull one out and resurfacing; tuck away and bring back;
author delete; notifications, moments, settings and the home widget.

Cut order if time runs short (say so in the README): home widget → Jump sheet → "Pull one out" → half-year and
month echoes (keep years) → the prompt-kit nudge line (use `copy.ts`) → sealed sides fall back to plain sides.

**Phase 2 (same module, after v1 is green, in this order):** Remember When (4.10), Tide Log (4.11).

**Later:** Scrapbook pages (4.12) and exporting a page or a Tide Log as an image; the partner adding photos to
a memory they did not author; locally generated thumbs for photos kept by other modules; pinch zoom in the
viewer; text search across the timeline; trips with a date range; a "caption this" game over vault photos
(belongs to Party if built); couple-written Remember When prompts through the prompt kit's composer; choosing
Tide Log highlights by hand; a year page built from twelve Tide Logs.

---

## Changes

Critic pass. Check these if you have already coded them:

- Meta doc is written **before** `keep()` (4.4, 4.7); a missing `meta.author` no longer grants Edit and Delete (4.8).
- "Open together" is always a tap; the 400 ms automatic opening is gone (4.6, checklist 17).
- Cards and rows with inner controls are plain `Card`s with one main button, never `Card onClick` (3.3).
- `laugh.banked` exists in the kit; no fallback. Hiding uses `keep({ …, hidden })`; no kit request (7, 11.2).
- Upload limits have defined behaviour (4.5). No `homeCard`, no `setPresenceRoute`; manifest fields added (3.10, 11.1).
