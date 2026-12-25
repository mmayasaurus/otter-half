# `us-bottles` — Bottle Notes

Feature · size L · priority 1 · depends on `us-common-kit`, `us-seal-kit`
Route `/f/us-bottles` · collections `us-bottles.notes`, `.drafts`, `.marks`, `.labels`, `.capsules`, `.capsuleParts`

`docs/BRIEF.md` and `docs/PLATFORM.md` are binding. `docs/specs/us/_overview.md`, `us-common-kit.md` and
`us-seal-kit.md` define the kits this module calls. Where a kit's `index.ts` differs from a signature quoted
here, the kit wins; section 11.2 lists every kit behaviour this spec relies on and the fallback for each.

Two refinements to the architect's data list, both forced by the seal kit's rule that a collection handed to it
holds one mechanism and is read only through its hooks: reader-side state lives in a small private collection
`us-bottles.marks`, and custom-capsule drops are envelopes in `us-bottles.notes` (tagged in `meta`), while
`us-bottles.capsuleParts` holds only the Year Capsule's sealed pairs.

The work ships in two milestones. **Milestone 1** is Bottle Notes and the Open-When stash and is the must-have.
**Milestone 2** is the Year Capsule and custom capsules. Everything marked (M2) can be left out without touching
Milestone 1.

---

## 1. Summary and fantasy

You write something, roll it up, cork it, and set it adrift for your partner. It may open right away, on a
morning you picked, on your anniversary, or whenever they decide the moment has come: "open when you can't
sleep". They see a bottle bobbing in their bay with a tag on it, never the words inside, until the cork comes
out.

This is the one feature in Together that is built for absence. Writing for later *is* the play: a stash of
open-when letters before a trip, a note timed for the morning of a hard day, and once a year a capsule each of
you fills alone and opens side by side twelve months on. Nothing here is a debt. A bottle can wait for years,
the reader of an open-when letter decides whether the writer ever learns it was opened, and no screen counts
what has not been read.

---

## 2. Modes and two-player model

**Model: one writes, one opens, asynchronously.** Every bottle is a seal-kit *envelope* from its author to the
other partner. The Year Capsule (M2) is a seal-kit *sealed pair* with a timed rule. There is no realtime mode,
no channel traffic and no presence in this module; changes arrive through document sync (about a second when
both phones are online).

Partners are A (writer) and B (reader).

| Moment | A's phone | B's phone |
|---|---|---|
| A is writing | The paper, autosaving to a private draft | Nothing at all. Drafts never leave A's devices |
| A corks a bottle "right away" | Sealing animation; a row in **From me**: "Delivered" | A glowing bottle drops into the bay under **Ready to open**; inbox item "{A} left you a bottle" |
| A corks one for a date and time, or a key date | Row: "Opens 14 Feb" | A small bottle **On its way** with its tag and "Opens in 3 days". With "Keep it a surprise" on: nothing until it can be opened |
| A corks an open-when bottle | Row: "For when you can't sleep" | A calm bottle on the **Open when…** shelf. Openable whenever B decides |
| The time or day arrives | Row: "Delivered". A's phone, next time it is open, sends "A bottle is ready to open" | The bottle moves to **Ready to open** and glows, without a reload |
| B opens, letting A know | Row: "Opened {day}"; B's reaction appears on the letter | Cork pops, paper unrolls. Then: react, reply with a bottle, keep, or tuck away |
| B opens an open-when bottle privately | No change, ever, unless B later taps "Tell {A}" | The letter, with "Only you know you've opened this" |
| B replies with a bottle | A bottle arrives in A's bay tagged as a reply | A row in B's **From me** |
| B keeps the letter | The letter appears in Driftwood for both | Filed under **Kept** in the letter tin |
| A takes an unopened bottle back | It returns to A's drafts | The bottle leaves the bay without a trace |

**Partner away (the normal case, and the point).**

- Write now for later: one bottle, or a stash of several. Nothing needs the partner.
- Drafts, the stash guide, the letter tin (reread anything opened), kept letters and my own sent letters are all
  fully usable alone and offline.
- A timed bottle opens on the reader's phone from server time even if the author's phone has been off for
  months (courtesy seal, section 4.3).

**Offline.** Writing, drafting, corking, opening, reacting, keeping and taking back are plain optimistic writes
and work offline. Three things need a connection and say so kindly: adding a photo (blob upload), creating a
Year Capsule's shared record the first time (M2), and editing a sealed capsule half (M2).

**Not paired yet** (`usePartner() === null`). Everything works: bottles are corked "for when your partner joins
the Raft" (the kit addresses them to the future partner). The bay shows its empty state. Notifications are
no-ops. The "their time" switch and partner wording fall back to "your partner".

**Two time zones.** A date-and-time bottle stores one instant; the composer lets the writer say whether the
clock time is the reader's or their own (4.4). A key-date bottle opens on the reader's own calendar day.

---

## 3. Screens and flows

All screens render their own `Screen` from `@/core/ui`. Paths are inside the feature. The three main screens
share a `Tabs` row under the header: **Bay** (`/`), **From me** (`/sent`), **Letter tin** (`/tin`).

| Path | Screen |
|---|---|
| `/` | The bay: bottles for me |
| `/new` | Entry point (also the `new-note` handoff target): creates a draft, replaces itself with `/draft/:id` |
| `/reply/:noteId`, `/idea/:ideaId` | Same, pre-filled as a reply or from a stash idea |
| `/draft/:draftId` | Composer |
| `/sent` | From me: drafts and everything I have set adrift |
| `/stash` | Open-When stash guide |
| `/note/:noteId` | One bottle: closed, opening, or the letter. Also the `UsRef` route for kind `note` |
| `/tin` | Letter tin: every letter I have opened; kept ones on top |
| `/settings` | Default paper, recently removed, how sealing works, capsule day (M2) |
| `/capsules`, `/capsule/:capsuleId` (M2) | Capsule hub and one capsule. `UsRef` route for kind `capsule` |

Any other `/<kind>/<id>` path redirects to `/` (the common kit's ref-route rule).

### 3.1 Bay `/`

Purpose: see what has been left for me and open what I want to, with no sense of backlog.

Layout, top to bottom, on one continuous water background (two slow SVG wave layers; section 8):

1. `Screen title="Bottle Notes"`, `actions`: Settings (`IconButton` label "Bottle Notes settings").
2. **Horizon strip** (about 120 px, decorative, `aria-hidden`): sky, a rock on the right. If any unopened bottle
   from my partner is visible in the bay, their `OtterAvatar` peeks over the rock.
3. **Ready to open** (only when non-empty): large bottles (96 px wide, 3 per row, wrapping), glowing. Tag under
   each: the label, one line, and the rule line "Ready to open".
4. **Open when…** (only when non-empty): medium bottles (76 px, 3 per row) standing on a floating driftwood
   plank, gentle bob, no glow. Tag: "Open when {condition}", up to 3 lines.
5. **On its way** (only when non-empty): small, slightly faded bottles (60 px, 4 per row) near the horizon line
   of their group. Tag: the label and the kit's rule line ("Opens in 3 days", "Opens tomorrow", "Opens at 9:00").
6. (M2) A `Card` row "Capsules" with the state line from 4.13, opening `/capsules`.
7. Sticky footer: primary `Button` **Write a bottle** (opens `/new`) and a secondary `Button` **Open-when
   stash** (opens `/stash`).

Each group shows its first 9 bottles; a ghost button "Show the rest" expands the group in place. Group captions
are small pills on the water; they never contain a number.

Every bottle is a real `<button>` (component `Bottle`, section 8) whose accessible name is
"Bottle from {name}: {label}. {rule line}." The sticker chosen by the writer is shown on the glass.

Interactions:

- Tap a **Ready** or **Open when…** bottle → `OpenEnvelopeSheet` from the seal kit (title = label, the switch
  "Let {name} know I opened this", the button "Pull the cork"), then the letter (3.5). The sheet is the guard
  against opening an open-when bottle by accident: nothing opens until the button is pressed.
- Tap an **On its way** bottle → a small `Sheet` "Not yet": the bottle, the label, "From {name}", the rule line,
  and one rotating line (6.4), with a single "Okay" button.
- When a bottle becomes openable while this screen is mounted it hops from its group to **Ready to open** with a
  ripple (section 8) and a polite live-region line "A bottle is ready to open."

On mount and whenever the displayed set changes, clear the inbox items for every bottle shown (4.11): a
notification is done once the bottle has been seen bobbing, not only once it is opened.

States:

- Loading (first cache read, milliseconds): the water and three `Skeleton` bottle silhouettes. No spinner.
- Empty: my own `OtterAvatar` floating on its back in the water, title "The bay's calm", body "Nothing bobbing
  just now. Bottles {name} leaves for you will float in here.", and the two footer buttons.
- Empty and unpaired: body "When your partner joins the Raft, their bottles will float in here. You can already
  write some for them."
- Offline: no change; a `SyncWave` appears beside the title only while my own writes are pending.

### 3.2 Composer `/draft/:draftId`

Purpose: write the letter, dress it, choose how it opens.

Elements:

1. `Screen title` = "A bottle for {name}" (reply: "A bottle back to {name}"; (M2) capsule drop: the capsule
   title), `back`, `actions`: overflow `Menu` with "Delete draft".
2. Context chips (when present): `In reply to "{label}"` (opens the original), a `RefChip` for a handoff
   source, and for a stash idea the tag "Open when {condition}".
3. **Starter card** (stash ideas only, dismissible): the idea's writing starter in italics with two buttons,
   "Start with this" (inserts the starter as the first line and dismisses) and "I've got it".
4. **The paper**: a `TextArea` that looks like the chosen paper (section 6.1), auto-growing, label "Your
   letter", with a rotating placeholder (6.4). A counter appears from 3,600 characters ("3,812 / 4,000").
5. **Photo slot** under the text when a photo is attached: thumbnail, an optional caption `TextField` ("Say
   what's in the photo", max 120, also used as alt text), and a remove button.
6. **Dressing row** (a toolbar pinned above the keyboard with `useKeyboardInset()`): **Paper** (opens a `Sheet`
   with the 8 papers as swatches), **Sticker** (opens a `Sheet` with the common kit's `StickerGrid` and a "No
   sticker" option; helper line "It shows on the outside of the bottle too"), **Photo** (file input accepting
   images; `blobs.upload(file, { maxEdge: 1600 })`).
7. Sticky footer: primary `Button` **Cork it**, disabled until the letter has at least one non-space character
   or a photo.

**Cork sheet** (bottom `Sheet`, title "How should it open?"). One radio group of four option cards; choosing
one expands its controls:

| Option | Card text | Controls when chosen |
|---|---|---|
| Right away | "It bobs into {name}'s bay, ready now." | none |
| At a date and time | "Corked until a moment you pick." | Quick chips (4.4), a date field and a time field, the zone switch "Their time / My time" when the two zones differ, the helper line "That's 18:00 for you" (or "for {name}"), and the `Switch` "Keep it a surprise" |
| On a key date | "Opens on a day that matters to you two." | A list of key dates (4.3): emoji, title, date, "in 12 days". The `Switch` "Keep it a surprise". If the list is empty: "No key dates yet. Pick a date and time instead, or add your dates in the Almanac." |
| Open when… | "{name} chooses the moment." | The fixed stem "Open when" followed by a `TextField` (placeholder "you can't sleep", max 50), six tappable idea chips with a shuffle button, and a link "Browse all ideas" to `/stash` (the draft is kept) |

Below the options, for every rule except Open when…: `TextField` "Name on the tag (optional)", max 60,
placeholder "For your first day". Then the primary `Button` **Seal and send** and a ghost "Keep writing".

"Keep it a surprise" helper: "It stays out of {name}'s bay until it can be opened."

A draft opened from a stash idea arrives with Open when… preselected and filled in. A reply arrives with Right
away preselected.

After **Seal and send**: the sealing animation (section 8), then a success panel in place of the composer: one
rotating line (6.4), the rule in words ("It opens on Sat 14 Feb at 9:00, their time."), and buttons **Write
another** (`/new`, or "Next idea" back to `/stash` for stash bottles) and **Done** (back to where I came from).

States and errors:

- Unknown `draftId` (deleted, or opened on a device that has not synced it): `EmptyState icon="🍃" title="That
  draft has drifted off" action="Start a new one"`.
- Photo while offline: toast "Photos need a connection. Your words are safe." The rest keeps working.
- Photo upload fails: toast "That photo didn't make it. Try again?"; the slot stays empty.
- A date and time in the past or under 5 minutes away: inline under the fields, "That moment's nearly here.
  Pick a later one, or choose Right away."
- More than 5 years ahead: "Five years is as far as a bottle sails for now."
- Leaving with an untouched draft (no text, no photo) deletes it silently. Any other draft stays in **From me**.
- `SealError('too-big')` from the kit: toast its `sealErrorMessage`.

### 3.3 From me `/sent`

Purpose: everything I have prepared, and nothing about what my partner has or has not done with it.

1. **Drafts** `Section` (only when non-empty): rows with the first 50 characters (or "Photo"), the paper swatch,
   and `TimeAgo` of the last edit. Tap → composer. Row menu: Delete.
2. **Set adrift** `Section`: one list of every bottle I have corked (capsule drops excluded), newest first, 30
   per page with "Show more". Each row is the kit's `EnvelopeCard size="row" look="bottle"`, which prints the
   author-side line ("Sealed for {name}", "Opens 14 Feb", "For when you can't sleep", "Delivered", "Opened
   2 Jan"). Tap → `/note/:id`.
3. A link row "Open-when stash" → `/stash`.

The list is never split into opened and unopened, has no counts in its headings, and offers no filter by state.

Empty state: `EmptyState icon="💌" title="Nothing set adrift yet" body="Write {name} something for now, for
Friday, or for a day you can't see coming." action="Write a bottle"`.

### 3.4 Open-When stash `/stash`

Purpose: make it easy to prepare a small set of open-when letters.

1. `Screen title="Open-when stash" subtitle="Letters for moments you can't be there for."`
2. **My crate**: an illustration of a crate with six bottle slots; one slot fills for each open-when bottle I
   have written (4.10). Caption by count: 0 "An empty crate, full of potential." · 1–5 "{n} tucked in. About six
   makes a good starter stash." · 6 or more "A full crate. {name} is well looked after." Below it, my written
   open-when tags as chips ("…you can't sleep"); tapping one opens `/note/:id`.
3. **Ideas from {name}** (only when my partner has added wish ideas, 4.10): rows "…{text}".
4. **Your own ideas**: ideas either of us added (not wishes), plus the row "Add an idea".
5. Five built-in groups of six ideas each (6.2): Rough days, Proud days, Nights, Apart, Just because.

Idea row: "Open when {condition}", a small tick if I have already written a bottle from this idea, chevron.
Tap → `/idea/:ideaId` → composer with the stem filled in and the starter card showing. Writing a second bottle
from a ticked idea is allowed.

**Add an idea** `Sheet`: `TextField` "Open when…" (max 50), optional `TextField` "A gentle way to start
(optional)" (max 140), and a `Switch` "This is one I'd love to open myself" (makes it a wish, shown to my
partner under "Ideas from {me}"). Save adds it for both of us at once.

My own ideas have a row menu "Remove". No notification is sent for ideas or wishes; they simply appear.

Empty partner wishes and empty own ideas hide their sections; the built-in groups are always there, so this
screen has no empty state. Content load failure (lazy import rejected): the groups are replaced by "Couldn't
unpack the ideas just now." with "Try again"; the rest of the screen works.

### 3.5 Bottle and letter `/note/:noteId`

One component, `NoteView`, by viewpoint and state:

**Reader, sealed.** The bottle, large, with tag, "From {name}", the rule line and a rotating not-yet line.

**Reader, openable, not opened.** The bottle glowing and the primary `Button` **Open** → `OpenEnvelopeSheet`.

**Reader, opened: the letter** (also what the sheet's `renderBody` shows, via the shared `LetterView`):

1. The paper: text with line breaks kept; the photo if any (tap → full-screen `Dialog`, caption below); the
   sticker bottom right; the sign-off "{name}" and "Written {formatDay(createdAt)}".
2. Context chips: reply link, handoff `RefChip`.
3. If opened privately: an inset `Card` "Only you know you've opened this." with the button "Tell {name}".
4. `ReactionRow target={noteRef}` with the palette ❤️ 🥹 😂 🫂 🔥 🦦.
5. Actions: primary **Reply with a bottle** (`/reply/:noteId`); toggle **Keep** (heart; pressed label "Kept");
   ghost **Tuck away** (closes the letter; it is simply filed in the tin).
6. Overflow `Menu`: "Copy the words", "Remove from my tin".
7. If I have replied: chip "You sent a bottle back" → that note.

Reacting, replying and keeping all make the opening visible to the writer. On a privately opened letter each of
them first shows `confirmDialog({ title: 'Let {name} know?', body: "Doing this shows {name} you've opened it." })`
with "Yes, tell them" / "Not now" (4.8).

**Writer (my own bottle).** The paper with my words, the author-side rule line from the kit, my partner's
reaction if any, a chip "A bottle came back" if they replied, and, unless the kit reports the state `opened`,
a ghost **Take it back** (4.9). A reply I received is linked here too.

**Missing.** Unknown id, a bottle taken back by its writer, or one I removed: `EmptyState icon="🌊" title="This
bottle has drifted off" action="Back to the bay"`.

### 3.6 Letter tin `/tin`

Purpose: reread. Every letter I have opened lives here for good.

- `TextField` search (label "Search your letters") and `Chip`s: All, Kept.
- Two sections, each newest-opened first, 30 per page with "Show more": **Kept** (letters with a keepsake) and
  **Tucked away** (the rest; the caption is hidden when Kept is empty, so a new user sees one plain list).
- Row (`LetterRow`): a 44 px paper swatch with the sticker, the label, the first 60 characters of the letter,
  and the day I opened it. Tap → `/note/:id`. Row menu: Keep / Unkeep, Remove from my tin.

Search: trim; at least 2 characters; lower-case and strip diacritics on both sides; every whitespace-separated
term must be a substring of label + condition + text + photo caption.

Empty: `EmptyState icon="🫙" title="Your letter tin is empty" body="Every bottle you open is kept here to
reread."`; no search hits: "Nothing matches that. Try a word from the letter."

### 3.7 Settings `/settings`

- **My usual paper** (swatch picker; `useMySetting('us-bottles.paper', 'sand')`).
- **Recently removed**: letters I removed from my tin in the last 30 days, each with "Put it back"; (M2) removed
  capsules, each with "Bring it back".
- **How sealing works here** (static `Card`): "Bottles are sealed with a courtesy cork: the app won't show
  either of you what's inside before its moment. It's a promise, not a vault."
- (M2) **Capsule day**: the current day and a "Change" button (4.13).

### 3.8 Home widget (`Widget.tsx`)

A light card; tap opens `/`. First matching row wins:

| Condition | Text |
|---|---|
| (M2) A capsule is ready and I have not opened it | "A capsule is ready to open" (accent) |
| Exactly one bottle in my Ready group | "A bottle is ready to open" (accent) |
| Two or more | "Bottles are ready to open" (accent) |
| An open-when bottle arrived for me in the last 7 days | "{name} left you bottles for whenever" |
| Otherwise | "Write {name} something for later" (unpaired: "Write a bottle for later") |

The widget never shows a count and never mentions my partner's unopened bottles. It also runs the ready-notice
check (4.11), which is idempotent.

### 3.9 Capsule screens (M2) — see 4.13 and 4.14.

---

## 4. Rules and mechanics

### 4.1 Numbers in one place

| Constant | Value |
|---|---|
| Letter text | 0 to 4,000 characters (at least 1 non-space character unless a photo is attached) |
| Photo | at most 1 per bottle, `maxEdge: 1600`; caption up to 120 |
| Tag name (`label`) | 1 to 60 characters after defaults are applied |
| Open-when condition | 2 to 50 characters, so "Open when " plus the condition fits the 60-character tag |
| Sticker | at most 1, from `STICKERS` |
| Date-and-time rule | at least 5 minutes ahead, at most 1,826 days (5 years) ahead |
| Draft autosave debounce | 600 ms; flushed on unmount and on `visibilitychange` to hidden |
| Group size before "Show the rest" | 9 |
| List page size (From me, tin) | 30 |
| Readiness re-check | every 30 s, on `visibilitychange`, and on any change to the notes collection |
| "Ready" notice lead | only if the bottle was corked at least 60 minutes before it could open, or was a surprise |
| "Ready" notice window | sent only within 14 days after the opening moment |
| Reader's removed drawer | 30 days |
| Idea text / starter | up to 50 / up to 140 characters; at most 60 live ideas per Raft |
| (M2) Capsule answer | up to 1,000 characters each; soft-wax window 7 days; season 14 days before to 45 days after |
| (M2) Custom capsule | title up to 40; opens 1 day to 3,652 days ahead; 40 drops per person; drop text up to 1,500 |

### 4.2 Drafts

- `/new`, `/reply/:noteId` and `/idea/:ideaId` each create **exactly one** draft document and replace the route
  with `/draft/:id`, so Back never lands on them again. Guard the effect with a ref: React's development mode
  mounts twice, and a second mount must reuse the first one's draft. `/new` first reads `useHandoff('new-note')`: if present, the draft starts with its `text`, its
  `label` cut to 60 characters and its `from` ref, and `done()` is called straight away.
- A draft is created with `db.set(DRAFTS, id, data, { private: true })` and patched with `db.merge`. The helper
  `writeDraft(id, patch)` checks `db.get(DRAFTS, id)` first and never merges into a missing document, so a
  draft can never be created without the private flag.
- New drafts use my usual paper. A reply copies nothing from the original except its id and label.
- Deleting a draft removes its photo blob only if that photo has never been sealed in a bottle (the draft was
  not created by a take-back).
- Drafts sync across my own devices. Two of my devices editing the same draft: last merge wins per field.

### 4.3 The four opening rules

`ruleFor(draft, ctx)` is pure and maps the composer's choice to the seal kit's `RevealRule`:

| Choice (`rk`) | Kit rule | Tag name default (`label`) | Notes |
|---|---|---|---|
| `now` | `{ type: 'at', when: ctx.now }` | "A note in a bottle" | Openable immediately on any phone |
| `at` | `{ type: 'at', when: zonedInstant(day, time, tz) }` | "A note in a bottle" | `tz` is the reader's zone for "Their time", mine otherwise (4.4) |
| `key` | `{ type: 'on-day', day: nextKeyDate(kd, ctx.today).day }` | "For {kd.title}" | The reader's local calendar day |
| `when` | `{ type: 'reader-choice', label: cleanCondition(cond) }` | "Open when {condition}" | Always openable |

- All four are **courtesy** seals (the kit's default for these rules), so they open on the reader's phone from
  server time whether or not the author's phone is ever on again. Drafts are strict private documents.
- A user-typed tag name replaces the default. Every label is trimmed and cut to 60 characters (with "…").
  Replies default to `Re: {original label}`.
- `cleanCondition(s)`: trim; drop a leading "open when" (any case) and following spaces; drop one trailing
  ".", "!" or "…"; collapse inner whitespace; lower-case the first letter unless the first word is "I" or starts
  with two capitals. Result must be 2 to 50 characters, else the field shows "A few words will do: …you can't
  sleep".
- **Key dates offered**: `useKeyDates()` (the synthesized together-since anniversary included), each with
  `n = nextKeyDate(d, today)`; keep those with `0 <= n.inDays <= 1826`; sort by `inDays`, then title. The chosen
  date is snapshotted into the bottle (`meta.kd = { id, title, emoji }`) and the day is fixed at sealing. If the
  couple later moves that key date the bottle keeps its day; the writer can take it back and re-cork it.
- **Surprise** (`at` and `key` only): passes `hideUntilOpenable: true` and sets `meta.su`. The reader's phone
  shows nothing, and no notice is sent, until the bottle can be opened.
- Opening rules are evaluated only with the kit's `canOpen(e, now(), day.today())`. This module never compares
  against `Date.now()`.

### 4.4 Dates, times and zones

- My zone: `Intl.DateTimeFormat().resolvedOptions().timeZone`. The reader's zone:
  `useTogetherProfile()[0].places[partner.id]?.tz`. The zone switch is shown only when both are known and
  `tzOffsetMs(candidateInstant, mine) !== tzOffsetMs(candidateInstant, theirs)`; its default is "Their time".
  When it is hidden the time is mine.
- `tzOffsetMs(utcMs, tz)`: wall-clock time in `tz` minus UTC at that instant, read with
  `Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year, month, day, hour, minute, second })
  .formatToParts`.
- `zonedInstant(day, 'HH:mm', tz)`: `wall = Date.UTC(y, m - 1, d, hh, mm)`; `t = wall - tzOffsetMs(wall, tz)`;
  return `wall - tzOffsetMs(t, tz)`. Required test vectors:

  | day | time | tz | result |
  |---|---|---|---|
  | 2026-07-01 | 09:00 | America/New_York | `Date.UTC(2026, 6, 1, 13, 0)` |
  | 2026-01-15 | 09:00 | America/New_York | `Date.UTC(2026, 0, 15, 14, 0)` |
  | 2026-03-08 | 02:30 | America/New_York | `Date.UTC(2026, 2, 8, 6, 30)` (a skipped hour lands on 01:30) |
  | 2026-11-01 | 01:30 | America/New_York | `Date.UTC(2026, 10, 1, 5, 30)` (a repeated hour takes the first) |
  | 2026-02-14 | 09:00 | Asia/Kolkata | `Date.UTC(2026, 1, 14, 3, 30)` |
  | 2026-02-14 | 09:00 | UTC | `Date.UTC(2026, 1, 14, 9, 0)` |

  In a skipped or repeated hour the chosen instant depends on the zone (zones east of UTC take the other side), but
  it is always within an hour and the same on both phones.
- The helper line under the fields uses the common kit's `timeForBoth(at)`: "That's {theirs} for {name}" or
  "That's {mine} for you", adding "the next day" / "the day before" when `sameDay` is false.
- **Quick chips**, from pure `quickTimes(nowMs, tz, weekStartsOn)`; each sets day and time in the chosen zone:

  | Chip | Sets | Shown when |
  |---|---|---|
  | "Tonight" | today 21:00 | local time in `tz` is before 20:30 |
  | "Tomorrow morning" | tomorrow 08:00 | always |
  | "Saturday morning" | the coming Saturday 10:00 (today, if it is Saturday before 09:30) | always |
  | "In a week" | today + 7 days, 09:00 | always |
  | "In a month" | the same day next month (clamped to the month's last day), 09:00 | always |

- Date and time inputs: `TextField type="date"` and `type="time"` if the UI kit passes `type` through;
  otherwise native inputs styled with tokens in `DateTimeField.tsx`. Default value: tomorrow, 09:00.

### 4.5 Corking (sealing)

`sealNote(draft)` runs these in order. Every write is plain, so it works offline.

1. `validateDraft(draft, ctx)` (pure): text and photo rule, rule-specific checks from 4.3 and 4.4. On failure
   the Cork sheet shows the message; nothing is written.
2. Build the body and the outside:

   ```ts
   const body: BottleBody = { v: 1, text: draft.text.trimEnd(), paper: draft.paper,
     photo: draft.photo ?? undefined, from: draft.from ?? undefined, re: draft.re ?? undefined };
   const meta: BottleMeta = { k: draft.re ? 'reply' : draft.idea ? 'stash' : 'note', rk,
     st: draft.sticker ?? undefined, kd, re: draft.re?.id, li: draft.idea?.id, su: surprise || undefined };
   ```

3. `const id = await sealEnvelope(NOTES, { label, rule, body, meta, hideUntilOpenable: surprise })`.
4. `db.del(DRAFTS, draft.id)`.
5. `moment('bottle.sent', { about: noteRef(id, label) })`.
6. Notification per 4.11.
7. Sealing animation and the success panel.

A double tap is ignored by an in-flight flag on the button. Two of my own devices corking the same draft at the
same moment would create two bottles; this is accepted (the second device sees the draft vanish within a
second when online).

### 4.6 The bay: groups, order, readiness

Input: `useEnvelopes<BottleBody>(NOTES, { box: 'inbox' })` minus capsule drops (`meta.k === 'drop'`). The kit
already leaves out opened, unsent and still-hidden surprise bottles.

`bayGroups(envelopes, now, today)` is pure:

| Group | Membership | Order |
|---|---|---|
| `ready` | `rule.type !== 'reader-choice'` and `canOpen(e, now, today)` | most recently openable first (`readyInstant` descending), then `createdAt` descending |
| `whenever` | `rule.type === 'reader-choice'` | `createdAt` descending |
| `onTheWay` | everything else | soonest opening first (`readyInstant` ascending) |

`readyInstant(e, tz)`: for `at`, `rule.when`; for `on-day`, `zonedInstant(rule.day, '00:00', tz)` where `tz` is
the reader's zone (their own device zone on the reader's phone; the profile zone, else the writer's zone, on
the writer's phone).

The screen recomputes on the 30-second tick, on `visibilitychange` and on collection changes, and additionally
sets one timer for the nearest future `readyInstant` (clamped to between 1 s and 12 h) so a bottle turns ready
at its moment. A bottle that moves into `ready` while the screen is mounted triggers the hop animation once.

Bottle appearance is derived, not stored: `tintOf(id)` = a stable hash of the id modulo 6 picks one of six glass
tints; the sticker comes from `meta.st`; the tag shows `label` and, when it differs from it (case-insensitive),
the kit's `describeRule` line.

### 4.7 Opening and telling

- Opening goes through `OpenEnvelopeSheet` (ceremony, the tell switch, `openEnvelope`). The kit's defaults
  apply: the switch is **off** for open-when bottles and **on** for every other rule; the reader can flip
  either.
- `onOpened({ told })`:
  1. If `told`: `moment('bottle.opened', { about: noteRef })`, with **no `key`**: in the kit a key pays every time
     and skips the three-a-day cap. Once per bottle comes from the private slot `n.opened.<noteId>` in
     `us-bottles.marks` (5.3), written just before. For an open-when bottle also send the
     "opened" notice (4.11).
  2. If not told: nothing visible to the writer happens. No moment, no notice, no counter.
  3. `notify.clear` this bottle's `new` and `ready` keys.
- **Tell later**: "Tell {name}" on a privately opened letter calls `tellSenderNow(NOTES, id)`, then step 1.
- Nothing in this module ever shows the writer a count, list or indicator of unopened bottles. The writer's row
  for a privately opened bottle is indistinguishable from an unopened one.
- Opening works offline (the kit writes plain documents and the body is already on the phone).

### 4.8 After opening: react, reply, keep, tuck away, remove

`needsTellFirst(e) = e.state === 'opened' && !e.tellSender`. When true, react, reply and keep first show the
confirm from 3.5; on "Yes, tell them" run Tell later, then continue; on "Not now" do nothing. The
common kit's `ReactionRow` cannot be intercepted, so while `needsTellFirst` holds render a single button "React"
instead, which confirms and then reveals the row.

- **React**: the common kit's `ReactionRow` on `noteRef`. Both partners may react to any opened letter.
- **Reply with a bottle**: `/reply/:noteId` creates a draft with `re: { id, label }`. The sealed reply carries
  `meta.re = id` and `meta.k = 'reply'`. "You sent a bottle back" on the original is derived from my sent box
  (a bottle whose `meta.re` equals this id); nothing is written to the original.
- **Keep**: `keep({ kind: 'letter', day: day.key(e.openedAt), title: e.label, by: e.from, source: noteRef,
  photos: body.photo ? [body.photo.id] : undefined })`. No body text is passed: Driftwood shows the tag and
  links back to the letter. `{ ok: false }` → toast "This one stays in your tin." Pressing Kept again calls
  `unkeep(noteRef)`. The kept state is `useIsKept(noteRef)`; this module stores nothing for it.
- **Tuck away**: closes the letter (`nav.back()`). It writes nothing: a letter that is opened and not kept *is*
  tucked away.
- **Remove from my tin**: `confirmDialog({ title: 'Remove this letter?', body: 'It leaves your tin. You can put
  it back from settings for 30 days.', confirmLabel: 'Remove', danger: true })`, then `db.set(MARKS, id, { v: 1, removedAt: now() }, { private: true })`
  (or `writeMark` merge if the mark exists) and `unkeep(noteRef)` if kept. A keepsake
  is shared, so for a kept letter the body adds "It also comes off the scrapbook for you both." A toast offers
  "Undo" for 8 seconds, which puts the keepsake back too.
  Removed letters are hidden from the tin and from `/note/:id` on my phone only; the writer's copy and view
  are untouched. "Put it back" merges `removedAt: null`. After 30 days the row leaves the settings drawer and
  the letter stays hidden.
- **Copy the words**: `navigator.clipboard.writeText(body.text)`; toast "Copied."

### 4.9 The writer's side: From me and Take it back

- The sent list is `useEnvelopes<BottleBody>(NOTES, { box: 'sent' })` minus drops. The author always has the
  body, so my own letters are rereadable at any time.
- **Take it back** is offered while the kit's author-side state is not `opened`:
  `confirmDialog({ title: 'Take this bottle back?', body: "It leaves {name}'s bay and comes back to your
  drafts.", confirmLabel: 'Take it back', danger: true })`, then:
  1. Create a private draft from the bottle (text, paper, sticker, photo, label if it was typed, the rule
     choice reconstructed from `meta` and `rule`, `re`, `from`).
  2. `const r = await unsendEnvelope(NOTES, id)`.
  3. `notify.clear` the bottle's `new` and `ready` keys.
  4. Toast: `removed-unopened` → "Back in your drafts."; `removed-after-open` (a race with a told opening) →
     "{name} had just opened it. It's removed for you both and saved in your drafts."
- Per the kit, a take-back also removes a letter the reader had opened privately ("delete means delete"). The
  reader's phone then shows the missing state for that id, and any private mark for it is ignored.
- In v1 the only way to change a corked bottle is take back, edit, cork again. Shells already granted stay.
- When my partner's told opening or reaction arrives while I am on `/sent` or the note, the row or reaction
  chip pops once (section 8). No sound.

### 4.10 Stash ideas

- An idea id is `b.<slug>` for the 30 built-in ideas (stable; a reworded idea keeps its id) or the document id
  for a couple-written idea in `us-bottles.labels`.
- "Written" tick: an idea is ticked for me when my sent box holds a bottle with `meta.li === idea.id`. It is
  derived, mine only, and says nothing about opening.
- **My crate** counts my sent bottles whose rule is `reader-choice` (take-backs drop out naturally). It is a
  count of what I prepared; it never changes when my partner opens one.
- Couple-written ideas: `db.add(LABELS, { v: 1, text: cleanCondition(text), starter, by: me.id, wish, at: now() })`.
  Either partner's non-wish ideas appear under "Your own ideas" for both. A wish (`wish: true`) appears for its
  author under "Your own ideas" with a small "wished for" mark, and for the other partner under "Ideas from
  {name}". Only the author can remove an idea (`deletedAt: now()`). At 60 live ideas "Add an idea" is replaced
  by "That's a full notebook. Remove one to add another."
- The six idea chips in the Cork sheet: `rng(draftId + ':' + shuffleCount).shuffle(pool).slice(0, 6)`, where the
  pool is my partner's wishes first, then own ideas, then built-ins not yet ticked.

### 4.11 Notifications

All through `notify.partner({ feature: 'us-bottles', kind: 'gift', … })`. **No notification ever contains a
label, a condition or any letter text.** `{me}` is my display name.

| When | Title | Body | Link | Key |
|---|---|---|---|---|
| Cork, rule `now` | "{me} left you a bottle" | "It's ready to open." | `/note/{id}` | `us-bottles:new:{id}` |
| Cork, rule `at` or `key`, not a surprise | "{me} left you a bottle" | "It's corked until a day they picked." | `/` | `us-bottles:new:{id}` |
| Cork, rule `when` | "{me} left you a bottle" | "It's for a moment you choose." | `/` | `us-bottles:when:{me.id}:{day.today()}` (one a day, so a stash session is one notice) |
| Cork a reply (any rule, replaces the row above) | "{me} sent a bottle back" | by rule, as above | as above | `us-bottles:new:{id}` |
| A bottle of mine became openable (see below) | "A bottle is ready to open" | "From {me}." | `/note/{id}` | `us-bottles:ready:{id}` |
| My partner's open-when bottle, opened and told | "{me} opened one of your bottles" | "It found its moment." | `/note/{id}` | `us-bottles:opened:{id}` |

**Ready notices.** There is no server clock job, so the *writer's* phone raises this the next time it is open.
`dueReadyNotices(sent, now, readerTz)` (pure) returns my sent bottles where: `meta.rk` is `at` or `key`; the
kit state is not `opened`; `r = readyInstant(e, readerTz)` satisfies `r <= now <= r + 14 days`; and either
`meta.su` is set or `r - e.createdAt >= 60 minutes`. For each, send the notice (surprise bottles use the title
"{me} left you a bottle" and the body "It's ready to open."). **The key does not make it once-only**: `notify.partner` with an existing key replaces the
item and marks it unread again, and a cleared item comes back. So before sending, write the private slot
`n.ready.<noteId>` in `us-bottles.marks` (5.3) and never send when it exists. The one-a-day `when` notice uses
`n.when.<day>` the same way. The check runs when
`App.tsx` mounts, on its 30-second tick, and from `Widget.tsx`. If neither phone is opened, the bottle is
simply ready and glowing in the bay when the reader next looks.

**Clearing.** The reader's phone calls `notify.clear` for a bottle's `new` and `ready` keys when the bottle is
first shown in the bay or on `/note/:id`, and again on opening; it clears today's `when` key when the Open
when… group has been shown. The writer's phone clears its `opened` item when it shows that note.

No reminders, no "still unopened" notices, no nudges of any kind. Waves are not offered from this module.

### 4.12 Refs

- `noteRef(id, label) = { module: 'us-bottles', kind: 'note', id, title: label, emoji: '💌' }` → `/note/:id`.
- `capsuleRef(c) = { module: 'us-bottles', kind: 'capsule', id: c.id, title: c.title, emoji: '⏳' }` →
  `/capsule/:id` (M2).
- Because a ref's title is a tag name the writer chose for the outside, it may appear in a `RefChip` or a
  keepsake; it never appears in a notification or feed line.

### 4.13 Year Capsule (M2)

**Idea.** Once a year each partner privately answers the same six prompts (6.3). Both halves are sealed for
twelve months and then read side by side, next to what each has written for the new year.

**Capsule day.** `useSpaceSetting<string | null>('us-bottles.capsuleDay', null)`, a month-day `'MM-DD'`. First
visit to `/capsules` with no value shows the setup card "Pick your capsule day" with choices: "Our anniversary
({day})" if a together-since date or an anniversary key date exists, "Today", and "Another day" (month and day
selects). Changing it later affects future years only; existing capsules keep their own dates. `'02-29'` falls
on 28 February in years that are not leap years.

**Cycle math** (pure, in `capsule.ts`). `occ(md, year)` is that month-day in that year.

- `cycleStart(md, today)`: the latest `occ` on or before `today` → S. `nextStart` → N, the first `occ` after
  `today`.
- `seasonOf(md, today)`: if `today >= N - 14 days` → `{ start: N }`; else if `today <= S + 45 days` →
  `{ start: S }`; else `null` (off-season; the next season opens on `N - 14 days`).
- A season with start `X` belongs to the capsule with id `'y' + year(X)`, `startDay = X`,
  `openDay = occ(md, year(X) + 1)`.
- Test vectors for `md = '06-12'`: today 2026-06-01 → season start 2026-06-12, id `y2026`, opens 2027-06-12;
  today 2026-07-27 → same; today 2026-07-28 → off-season, next opens 2027-05-29; today 2027-05-29 → season
  start 2027-06-12, id `y2027`. For `md = '02-29'`: today 2027-02-20 → start 2027-02-28, opens 2028-02-29.

**The record.** The first phone to start a season's capsule creates it with compare-and-set:
`db.set(CAPSULES, id, { v: 1, kind: 'year', title: year + ' Year Capsule', startDay, openDay,
openAt: zonedInstant(openDay, '00:00', myTz), promptSet: 1, createdBy, createdAt: now(), opened: {} },
{ ifRev: 0 })`. `ConflictError` → the other phone created it; use theirs. `OfflineError` → show the writing
screen anyway (drafts need no record) with Seal disabled and the line "Sealing needs a connection the first
time." One capsule exists per calendar year of its start day.

**Halves.** `useSealedPair<CapsuleHalf>(PARTS, capsuleId, { rule: { type: 'at', when: capsule.openAt } })`.

- Writing autosaves through the pair's `saveDraft` (strict private).
- **Seal my half** needs at least one non-empty answer and `now() < openAt - 24 h`. Confirm sheet: "Seal it
  until {formatDay(openDay)}? You'll have a week to tweak it, then the wax sets." → `pair.seal(body)`.
- **Soft wax**: for 7 days after `mine.sealedAt` (and while `!mine.locked`) my sealed answers stay readable to
  me with an "Edit" button (`pair.editBeforeReveal`, needs a connection; on `SealError` toast
  `sealErrorMessage`). After 7 days this module no longer renders `mine.body` anywhere until the capsule opens:
  the card reads "Sealed {formatDay(sealedAt)}. No peeking until {formatDay(openDay)}." There is no unseal.
- My partner's half: if `theirs.exists`, their otter peeks out of the tin with "{name}'s half is in." If not,
  nothing is said about it.
- When my phone first sees both halves present it calls `moment('capsule.sealed', { key: capsuleId, about:
  capsuleRef })` (2 Pearls once per Raft, feed "sealed this year's time capsule").

**What `/capsules` shows for the Year Capsule** (`yearView(ctx)`, pure). Up to two cards:

1. **Ready card**: for each year capsule with `now() >= openAt` that I have not opened, newest first: "Your
   {year} capsule is ready" → `/capsule/:id`.
2. **Current card**, first match: no capsule day → setup; a capsule for the current season exists, or any
   capsule with `now() < openAt` exists (newest): no half of mine → "Write your half" (allowed until
   `openAt - 24 h`, in or out of season); mine within soft wax → "Sealed. The wax is still soft."; mine sealed →
   the sealed line and a days-left dial; no such capsule and `seasonOf` is non-null → "It's capsule season" with
   **Start this year's capsule**; otherwise → "Capsule season opens {formatDay(N - 14 days)}".
3. Below: opened capsules, newest first, each rereadable.

**Opening** (`/capsule/:id`, when `now() >= openAt`).

1. If a newer capsule is in season and I have not sealed my half of it: an interstitial "Write this year's
   first? It's lovely to compare before you look back." with **Write this year's** and **Open it now**. Either
   is fine; nothing is blocked.
2. **Lift the lid** (tin animation, section 8) → `pair.markSeen()` and
   `db.merge(CAPSULES, id, { opened: { [me.id]: now() } })`.
3. A six-page reader, one prompt per page (swipe or Next/Back buttons): **Then** shows my partner's answer and
   mine, stacked, each in a card edged with its author's colour and labelled with name and avatar; an answer
   left blank reads "Left blank that year." A half that never existed reads "{name}'s side stayed empty that
   year." **Now** (collapsed by default, "What you've written this year") shows my own new answer to the same
   prompt from the newer capsule's draft or sealed half, if any. My partner's new answers are never shown.
4. On the prediction page, under each prediction: "Did it come true?" with chips Yes / Sort of / Not quite.
   Either partner can set or change it: `db.merge(CAPSULES, id, { calls: { [authorId]: value } })`.
5. Last page: the photo(s), "Opened {formatDay}", and a link to this year's capsule.
6. When my phone sees both `opened` entries: `moment('capsule.opened', { key: capsuleId, about: capsuleRef })`
   (3 Pearls once per Raft, feed "opened a time capsule") and
   `keep({ kind: 'capsule', day: openDay, title: capsule.title, by: 'both', source: capsuleRef }, { auto: true })`.
   No answer text goes into the keepsake.

A capsule with one half opens normally for both partners and still pays `capsule.opened` when both have opened.
The page for "the hardest thing" uses plain styling: no cameo, no celebration.

### 4.14 Custom capsules (M2)

- **Create** (`/capsules` → "New capsule" `Sheet`): title (1 to 40), emoji (`EmojiPicker`, default ⏳), open date
  (1 to 3,652 days ahead). `db.add(CAPSULES, { v: 1, kind: 'custom', title, emoji, startDay: day.today(),
  openDay, createdBy, createdAt: now(), opened: {} })`. The open date cannot be changed afterwards.
- **Drop something in** (while `day.today() < openDay`): a short composer (text up to 1,500, one optional
  photo; paper fixed to `sand`, no sticker, no rule choice) that seals an envelope
  `sealEnvelope(NOTES, { label: capsule.title, rule: { type: 'on-day', day: openDay }, body,
  meta: { k: 'drop', rk: 'key', cap: capsule.id } })`. No `bottle.sent` moment and no notification per drop.
- The capsule page lists **my** drops (first 40 characters each, with "Take it out" → `unsendEnvelope`) and, if
  any inbox envelope has `meta.cap === id`, the line "{name} has tucked something in." Never a count of theirs.
- **Opening** (`day.today() >= openDay`): **Lift the lid** → for each inbox drop of this capsule
  `openEnvelope(NOTES, dropId, { tellSender: true })`; merge `opened[me.id]`. Then one scrolling gallery of all
  drops from both partners, oldest first, each a small paper card with its author's avatar. An empty capsule
  reads "Nothing went in this one. The tin is still nice."
- When both `opened` entries exist: `moment('capsule.opened', { key: id, about: capsuleRef,
  quiet: day.diff(openDay, startDay) < 30 })` (short capsules pay nothing, and `quiet`
  also leaves them out of the feed) and the automatic keepsake as in 4.13.
- **Remove**: either partner, `confirmDialog({ title: 'Sink this capsule?', body: 'Everything inside goes with
  it. You can bring it back from settings for 30 days.', confirmLabel: 'Sink it', danger: true })` → `db.merge(CAPSULES, id, { deletedAt: now() })`.
  Drops whose capsule is removed or missing are hidden everywhere. "Bring it back" merges `deletedAt: null`.

---

## 5. Data model

No channels and no presence state. Constants: `NOTES`, `DRAFTS`, `MARKS`, `LABELS`, `CAPSULES`, `PARTS`.

| Collection | Holds | Visibility | Written by |
|---|---|---|---|
| `us-bottles.notes` | One seal-kit envelope per bottle and per custom-capsule drop (plus the kit's private open stamps) | Shared, courtesy-sealed body | Only through `us-seal-kit` |
| `us-bottles.drafts` | Unsent letters | **Private** to the author | This module |
| `us-bottles.marks` | Reader's own filing state per letter | **Private** to the reader | This module |
| `us-bottles.labels` | The couple's own open-when ideas and wishes | Shared | This module |
| `us-bottles.capsules` (M2) | One record per capsule | Shared | This module |
| `us-bottles.capsuleParts` (M2) | Year Capsule halves: seal-kit sealed pairs (plus the kit's private slips) | Shared, courtesy-sealed | Only through `us-seal-kit` |

`notes` and `capsuleParts` are never read with `useCollection`; only the kit's hooks touch them.

### 5.1 What goes inside and outside a bottle

```ts
type PaperId = 'sand' | 'kelp-lines' | 'tide-chart' | 'sea-glass' | 'sunrise' | 'night-cove' | 'postcard' | 'napkin';
type RuleKind = 'now' | 'at' | 'key' | 'when';
interface PhotoRef { id: string; w: number; h: number; alt?: string }      // id is a blob id

/** The sealed body: the T of Envelope<T>. Never shown before opening, never in a notification or the feed. */
interface BottleBody {
  v: 1;
  text: string;
  paper: PaperId;
  photo?: PhotoRef;
  from?: UsRef;                              // handoff source ("about Saturday's picnic")
  re?: { id: string; label: string };        // the letter this one answers
}

/** Envelope meta: visible on the outside to both partners from the moment it is corked. At most 1 KB. */
interface BottleMeta {
  k: 'note' | 'stash' | 'reply' | 'drop';
  rk: RuleKind;
  st?: string;                               // sticker id
  kd?: { id: string; title: string; emoji?: string };   // key-date snapshot (rk 'key')
  re?: string;                               // id of the letter replied to
  li?: string;                               // stash idea id it was written from
  su?: true;                                 // surprise: hidden until openable
  cap?: string;                              // custom capsule id (k 'drop')
}
```

`label`, `rule`, `from`, `to`, `createdAt`, `openedAt`, `tellSender` and `state` are the kit's `Envelope`
fields. Because `meta.re` is on the outside, a reply necessarily tells the original writer their letter was
opened, which is why replying is gated by 4.8.

### 5.2 `us-bottles.drafts` — private, id = `newId()`

```ts
type DraftRule =
  | { rk: 'now' }
  | { rk: 'at'; day: LocalDay; time: string; zone: 'mine' | 'theirs'; surprise?: boolean }   // time 'HH:mm'
  | { rk: 'key'; keyDateId: string; surprise?: boolean }
  | { rk: 'when'; cond: string };

interface BottleDraft {
  v: 1;
  text: string;
  paper: PaperId;
  sticker?: string | null;
  photo?: PhotoRef | null;
  photoSealed?: true | null;                 // the photo has been in a corked bottle: never delete the blob
  label?: string | null;                     // typed tag name
  rule?: DraftRule | null;                   // last choice in the Cork sheet
  idea?: { id: string; cond: string; starter?: string; starterDismissed?: true } | null;
  re?: { id: string; label: string } | null;
  from?: UsRef | null;
  cap?: string | null;                       // (M2) this is a drop for that capsule
  touchedAt: number;
}
```

Created with `{ private: true }`; patched with `db.merge` through `writeDraft`. Never revealed.

### 5.3 `us-bottles.marks` — private, id = the note id, or `n.<slot>`

```ts
interface LetterMark { v: 1; removedAt: number | null }       // id = the note id
interface NoticeMark { v: 1; notedAt: number }                // id = 'n.' + slot: "this has gone out once"
```

Slots: `ready.<noteId>`, `opened.<noteId>`, `when.<day>`, (M2) `cap-ready.<capsuleId>`. Lists of letters must skip
ids that start with `n.`. Housekeeping deletes notice marks older than 44 days, except `opened.*`: a letter told
late must not be counted twice, and one small document per told letter costs nothing.

Kept state is the common kit's keepsake; tucked-away is the absence of one; "I replied" is derived from my sent
box. Nothing else about a reader's handling of a letter is stored.

### 5.4 `us-bottles.labels` — shared, id = `newId()`

```ts
interface LabelIdea {
  v: 1;
  text: string;                              // the condition, without "open when"
  starter?: string;
  by: MemberId;
  wish?: true;                               // "one I'd love to open myself"
  at: number;
  deletedAt?: number | null;
}
```

### 5.5 `us-bottles.capsules` (M2) — shared, id = `'y' + year` or `newId()`

```ts
interface Capsule {
  v: 1;
  kind: 'year' | 'custom';
  title: string; emoji?: string;
  startDay: LocalDay;
  openDay: LocalDay;
  openAt?: number;                           // year capsules: the instant used as the pair's rule
  promptSet?: 1;
  createdBy: MemberId; createdAt: number;
  opened: Partial<Record<MemberId, number>>;
  calls?: Partial<Record<MemberId, 'yes' | 'sort-of' | 'not-quite'>>;   // keyed by the prediction's author
  deletedAt?: number | null;
}
type PromptKey = 'highlights' | 'hardest' | 'learned' | 'hope' | 'prediction' | 'future-us';
interface CapsuleHalf { v: 1; set: 1; answers: Partial<Record<PromptKey, string>>; photo?: PhotoRef }
```

### 5.6 Writes

| Write | Operation |
|---|---|
| Cork, open, tell later, take back, capsule drops | seal-kit actions (plain, offline-safe) |
| Draft create / edit / delete | `db.set` with `{ private: true }` / `db.merge` / `db.del` |
| Mark create / change | `db.set` with `{ private: true }` / `db.merge` |
| Idea add / remove | `db.add` / `db.merge({ deletedAt })` |
| Create a Year Capsule record | `db.set(..., { ifRev: 0 })` — **the only compare-and-set in this module** |
| Create a custom capsule | `db.add` |
| `opened`, `calls`, `deletedAt` on a capsule | `db.merge` on per-member keys, so partners never overwrite each other |
| Seal a capsule half / edit it | `pair.seal` (plain) / `pair.editBeforeReveal` (compare-and-set inside the kit) |

Settings: `useMySetting('us-bottles.paper', 'sand')`; `useSpaceSetting('us-bottles.capsuleDay', null)` (M2).
Kit data this module causes to be written: reactions and keepsakes (common kit), moment marks and counters
(common kit).

Size: a bottle is about 0.5 to 9 KB. A heavy year (300 bottles) is well under 1 MB; `notes` is loaded whole.

---

## 6. Content needed

All content is freshly written and ships as data files in this module. `{name}` is the partner's display name.

### 6.1 Papers (`papers.ts`, 8, complete)

A paper is art, drawn with CSS backgrounds; its colours are fixed and identical in both themes (a letter is an
object), with ink contrast of at least 7:1. The chrome around it uses semantic tokens.

| id | Name | Look | Type |
|---|---|---|---|
| `sand` | Sand | Warm cream with a faint grain | Nunito |
| `kelp-lines` | Kelp Lines | Cream, ruled in soft kelp green every 28 px, a coral margin line | Nunito |
| `tide-chart` | Tide Chart | Pale blue dot grid, a small compass rose in one corner | Nunito |
| `sea-glass` | Sea Glass | Frosted pale green with a soft white vignette | Fraunces |
| `sunrise` | Sunrise | A peach-to-pale-gold wash from the top edge | Fraunces |
| `night-cove` | Night Cove | Deep navy with a scatter of tiny stars along the top; cream ink | Fraunces |
| `postcard` | Postcard | Off-white, a wavy postmark, a stamp box top right that frames the sticker | Nunito |
| `napkin` | Napkin | White with an embossed dot border and one faint mug ring | Fraunces italic |

Each entry: `{ id, name, background: string /* CSS */, ink: string, lineHeight: number, font: 'body' | 'display' |
'display-italic' }`. Six glass tints for bottles (`tints.ts`): sea green, amber, sky, rose, lilac, clear.

### 6.2 Open-when ideas (`ideas.ts`, 30: five groups of six)

Structure: `{ id: 'b.<slug>', group, text /* the condition, 2–50 chars, reads after "Open when" */, starter
/* one or two sentences the writer could begin with, ≤ 140 chars, addressed to the reader */ }`.

Tone: specific, warm, a little funny where the moment allows; a starter opens a door and never writes the
letter. No assumptions about work, family, faith, drinking, living together or ability. Rough-day starters
steady and never fix or advise.

| Group | Condition | Starter |
|---|---|---|
| Rough days | you've had a day that went sideways | "First: you got through it. If I were on the sofa next to you right now, I'd say…" |
| Rough days | you're doubting yourself | "Let me present the evidence against that. Exhibit one…" |
| Rough days | everything feels like too much | "One thing at a time. The only thing you need to do right now is…" |
| Proud days | something went really well | "I knew it. Tell me everything later, but first let me say…" |
| Proud days | you did the thing you were dreading | "Look at you. The bit I'm proudest of is…" |
| Nights | you can't sleep | "It's late where you are. Here's a slow, lovely, slightly boring story about us…" |
| Nights | you wake up before the alarm | "Morning, early bird. Here's something nice to start with…" |
| Apart | we're in different places tonight | "Right about now I'm probably… and I'm thinking about…" |
| Apart | you miss me | "Same. Here's exactly what I miss about you, in no particular order…" |
| Just because | you need a laugh | "Remember the time we…" |

The builder writes the remaining 20 in the same shape (four more per group, two for Just because).

### 6.3 Year Capsule prompts (`prompts.ts`, set 1, complete)

| Key | Prompt | Helper line |
|---|---|---|
| `highlights` | Three moments from this year I want us to remember | "Big or tiny. The ones you'd replay." |
| `hardest` | The hardest thing we got through | "And what helped us through it." |
| `learned` | Something I learned about you this year | "A habit, a strength, a surprise." |
| `hope` | One hope for the year ahead | "For you, for me, or for us." |
| `prediction` | A prediction for this time next year | "Bold, silly or both. We'll check." |
| `future-us` | A note to future us | "Whatever you'd want to hear in a year." |

Prompt keys and the set number are permanent. New wording ships as set 2; old capsules render from their own set.

### 6.4 Copy sets (`copy.ts`)

| Set | Quantity | Examples |
|---|---|---|
| Composer placeholders | 10 | "Start anywhere. 'Hi' is a fine first word." · "What would you say if they were right here?" · "Something you noticed and never said…" · "Tell them about your day, the unedited version." |
| Sent lines (success panel) | 8 | "Away it goes." · "Corked, sealed, bobbing." · "That one will keep." · "Set adrift with care." |
| Not-yet lines | 8 | "The cork's in tight. Not long now." · "No peeking. It knows when." · "Still travelling." · "Worth the wait, we suspect." |
| Bay captions | 3 | "Ready to open" · "Open when…" · "On its way" |
| Crate captions | 3 | as in 3.4 |
| Empty and error states | as listed in section 3 | — |
| Notification strings | as in 4.11, complete | — |
| (M2) Capsule lines | 10 | "Sealed. See you in a year." · "The wax is still soft." · "Two halves, one tin." · "A year, give or take a tide." |

Rotating lines are chosen with `rng(id + ':' + slot).pick(lines)` so re-renders and both phones agree.

Copy rules: never "unopened", "unread", "waiting on", "hasn't", "still" about what a partner has or has not done
("The wax is still soft" is fine), or any count of a partner's bottles;
"shell" is only ever the currency; rough-day and "hardest thing" screens use plain lines without jokes.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

All rewards, feed lines and counters go through `moment()` from `us-common-kit`; this module never calls
`rewards`, `activity` or `stats` directly and shows no reward amounts of its own.

| Event | Call | Table value (tunable in the kit) | Idempotency |
|---|---|---|---|
| I cork a bottle (not a capsule drop) | `moment('bottle.sent', { about: noteRef })` | 1 Shell, 1 Bond XP to me, first 3 a day; raises `bottlesSent` | the kit's daily cap |
| I open a bottle **and the writer is told** (at opening or later) | `moment('bottle.opened', { about: noteRef })` | 1 Shell, 1 Bond XP to me, first 3 a day; raises `bottlesOpened` | the private slot `n.opened.<noteId>`; the kit's daily cap |
| (M2) Both halves of a Year Capsule are sealed | `moment('capsule.sealed', { key: capsuleId, about: capsuleRef })` | 2 Pearls, 10 Bond XP; feed "sealed this year's time capsule" | key = capsule id |
| (M2) Both partners have opened a capsule | `moment('capsule.opened', { key: capsuleId, about: capsuleRef, quiet })` | 3 Pearls, 15 Bond XP; feed "opened a time capsule" | key = capsule id |

- A private opening calls nothing, so neither the wallet history, the feed nor "Our numbers" can reveal it.
- `quiet` is true for custom capsules sealed for fewer than 30 days: nothing is paid and no feed line appears.
- Take-back and re-cork can earn the sending Shell again; the daily cap of 3 bounds it.
- Feed: only the two capsule lines. Sending, opening, reacting and keeping post nothing. No line ever contains
  a label or letter text.
- Notifications: the Gift-class table in 4.11. (M2) adds: half sealed → "{me} sealed their half of the Year
  Capsule" / "It opens {formatDay(openDay)}." (key `us-bottles:half:{capsuleId}:{me.id}`); capsule ready, sent by
  each phone to the other on its first visit after the opening moment → "A capsule is ready to open" / "Sealed
  on {formatDay(startDay)}." (key `us-bottles:cap-ready:{capsuleId}:{partner.id}`, once, through the
  slot `n.cap-ready.<capsuleId>`); custom capsule created →
  "{me} started a capsule" / "It opens {formatDay(openDay)}." (key `us-bottles:cap-new:{capsuleId}`).
- Stats: the Raft counters `bottlesSent` and `bottlesOpened` (common kit), read by the Almanac. Nothing is
  tracked or shown per person. Streak helpers are not used.
- Keepsakes: kept letters (`letter`, by the reader's choice) and opened capsules (`capsule`, automatic).

---

## 8. Juice and delight

Everything goes through `@/core/fx`, so device sound, haptics and reduced-motion preferences apply.

- **The tide.** Two SVG wave paths drift sideways at different speeds (14 s and 22 s loops) behind the bottles.
  Each bottle bobs on its own phase: `y` ±4 px and rotation ±3° over 3 to 5 s, offset by `tintOf`-style hashing
  of its id so the bay never moves in unison.
- **`Bottle`** (this module's SVG): an upright glass bottle in one of six tints, a cork, a rolled paper visible
  inside, the sticker on the glass, a string tag. Ready bottles have a soft glow that breathes (scale 1 → 1.03,
  3.2 s) and a sparkle on the cork every 5 s. Open-when bottles are calm on purpose: no glow, no wiggle.
- **Corking.** The paper rolls into a scroll (250 ms), drops into the bottle (200 ms), the cork presses in
  (`sfx.play('place')`, `haptics.light()`), a wax seal stamps onto the cork with a paw print in my colour
  (`sfx.tone(196, 0.12)`, `haptics.medium()`), then the bottle tips into the water and drifts off to the right
  (`sfx.play('splash', { volume: 0.5 })`). About 1.4 s in total; a tap skips to the success panel.
- **Arrival while I watch.** A new bottle drops in from the top edge with a ripple ring (`sfx.play('splash',
  { volume: 0.4 })`, `haptics.tap()`).
- **Turning ready.** The bottle hops to the front group with a ripple (`sfx.play('notify', { volume: 0.5 })`).
- **Uncorking.** Owned by the kit's `OpenEnvelopeSheet` (cork wiggles, pops on an arc, the note unrolls; `pop`
  then `splash`; `haptics.medium()`; the writer's otter waves from the corner). This module then fades the
  chosen paper in behind the text (200 ms) so the letter "becomes" its paper.
- **Keep.** The heart fills with a single pulse; the letter tilts toward a small tin icon (`haptics.success()`,
  `sfx.play('success', { volume: 0.4 })`). No confetti: letters are intimate.
- **Otter cameos.** My partner's otter peeks over the rock while something from them is in my bay; my otter
  floats on its back in an empty bay; in the composer footer my otter holds the cork, and its paw is the wax
  stamp; in the stash guide an otter stacks bottles into the crate, one per bottle written.
- **Capsules (M2).** A riveted tin with a days-left dial that ticks down. Sealing a half: the lid closes and wax
  runs along the rim (`place`, `haptics.medium()`). Opening: the dial spins to zero, the lid lifts, a warm glow
  (`slide` then `success`). `celebrate('pearls')` once when `capsule.opened` first pays, never on the "hardest
  thing" page.

---

## 9. Accessibility and settings

- Every bottle is a real `<button>` with the name "Bottle from {name}: {label}. {rule line}." The water, rock,
  waves and otters are `aria-hidden`. Group captions are headings.
- A polite live region announces "A bottle arrived from {name}", "A bottle is ready to open" and, after the
  ceremony, "The letter is open"; focus then moves to the letter's first line.
- Reduced motion (`useReducedMotion()`): no bobbing, no tide, no hop; corking and capsule animations become
  200 ms cross-fades. Sound and haptics still follow their own preferences.
- Colour is never the only signal: ready bottles carry the words "Ready to open"; timed ones their date;
  partner ownership is always a name and avatar beside the colour.
- Papers keep ink contrast of at least 7:1; Fraunces italic (Napkin) is never smaller than 17 px. Letter text
  scales to 200% and wraps; nothing in a letter is ever truncated on the letter view.
- Photos: the writer's caption is the alt text; without one the alt is "Photo from {name}".
- The composer's toolbar and footer respect `useKeyboardInset()`; all targets are at least 44 px; no gesture is
  required anywhere (the capsule reader has Next and Back buttons as well as swipe).
- The date and time fields are native inputs with visible labels; quick chips are plain buttons.
- Settings (3.7): my usual paper, recently removed, the courtesy-seal explainer, (M2) capsule day. There is no
  per-feature sound switch; device preferences apply. Notification classes and quiet hours are the platform's.

---

## 10. Acceptance checklist

Milestone 1:

1. Typing in the composer autosaves a private draft that survives reload and a second device of mine, and never
   appears in any form on my partner's phone.
2. Text, one photo with caption, each of the 8 papers and a sticker can all be set, and the opened letter shows
   them as chosen. Cork it is disabled only when there is neither text nor photo.
3. Each of the four rules produces the kit rule in 4.3; `zonedInstant` passes the six vectors in 4.4; a time
   under 5 minutes away or over 5 years away is refused with the stated line.
4. **Two-phone, right away:** A corks a bottle. Within about a second B's bay shows a glowing bottle with A's
   tag and sticker and no letter text anywhere. B pulls the cork and reads it. A's row reads "Opened {day}".
5. **Two-phone, timed:** A corks a bottle for 60 seconds ahead. B sees it under On its way with "Opens at
   {clock}" and the Not-yet sheet on tap. After 60 seconds, with no reload, it hops to Ready to open and opens.
   Changing B's device clock beforehand opens nothing.
6. With different zones in the profile, "Their time 09:00" stores the reader's 09:00 and the helper line shows
   the writer's equivalent; with equal zones the switch is hidden.
7. A key-date bottle lists the couple's key dates soonest first, opens on that day on the reader's calendar,
   and shows the date's title on its tag.
8. **Two-phone, open-when, private:** A corks "Open when you can't sleep". B opens it with the switch off. A's
   phone shows no change in the row, the wallet, the feed or "Our numbers". B sees "Only you know you've opened
   this". B taps a reaction, confirms, and only then does A's row read "Opened" and show the reaction.
9. Reply with a bottle delivers a bottle to the original writer tagged as a reply, and each letter links to the
   other on both phones.
10. Keep creates a `letter` keepsake visible to both and files the letter under Kept; Unkeep removes it; Tuck
    away writes nothing; Remove hides the letter on my phone only and "Put it back" restores it within 30 days.
11. The letter tin lists every letter I opened, kept first, and search finds one by a word from its text.
12. Take it back removes an unopened bottle from the partner's bay with no trace and returns it, complete, to
    my drafts; it is not offered once the row reads "Opened".
13. "Keep it a surprise" keeps a timed bottle out of the partner's bay and inbox until it can be opened.
14. The stash guide shows 30 built-in ideas in five groups; tapping one opens the composer with the stem filled
    and the starter offered; my crate fills by one per open-when bottle written and never changes when my
    partner opens one. An idea or wish I add appears on my partner's phone in the right section.
15. Notifications match the table in 4.11, contain no label or letter text, are sent once each (a ready notice
    does not come back on the next tick or after it was cleared), and the reader's inbox items clear when the
    bottle has been shown in the bay. The ready notice is raised by the
    writer's phone on its next visit and not for bottles corked under an hour before opening.
16. `moment('bottle.sent')` fires once per corked bottle; `moment('bottle.opened')` fires only for told
    openings, once per bottle. Corking, opening, reacting and keeping all work offline and sync later; adding a
    photo offline shows the stated toast.
17. Unpaired Raft: writing and corking work, and the bottles are in the partner's bay after they join. The
    `new-note` handoff opens the composer pre-filled; `/note/:id` and unknown ref kinds route as specified.
18. The widget shows the right line for each row of 3.8 and never a count. Both themes render correctly at
    360 px with no horizontal scroll; `node scripts/check.mjs us-bottles` and `node scripts/play.mjs us-bottles`
    pass.

Milestone 2:

19. Capsule season and ids follow the vectors in 4.13; two phones starting the same season at once end with one
    capsule record; sealing a half hides it from its author after 7 days; both halves sealed pays
    `capsule.sealed` once.
20. **Two-phone capsule:** with a mocked clock past `openAt`, each partner lifts the lid on their own phone and
    reads both halves side by side with their own new-year answers under "Now"; the second opening pays
    `capsule.opened` once and creates one keepsake. A custom capsule accepts drops from both until its day, shows
    only my own drops beforehand, and opens into one gallery; one sealed for under 30 days pays nothing.

---

## 11. Build notes

### 11.1 Size and files

L. Milestone 1 is about 2,100 lines; Milestone 2 adds about 750.

| File | Contents | Lines (approx.) |
|---|---|---|
| `feature.ts` | Manifest: id `us-bottles`, title "Bottle Notes", tagline "Letters that open now, later, or when it's time", icon 💌, `order: 35`, `needsPartner: false`, `widget`, keywords `['letter', 'note', 'open when', 'time capsule']` | 20 |
| `App.tsx` | Router over `useNav().match`, entry routes (`/new`, `/reply`, `/idea`), ref redirects, 30 s tick, ready-notice runner | 110 |
| `model.ts` | Types, collection names, refs, constants | 110 |
| `logic.ts` | `ruleFor`, `validateDraft`, `cleanCondition`, `defaultLabel`, `bayGroups`, `readyInstant`, `dueReadyNotices`, `needsTellFirst`, `tintOf`, `keyDateOptions`, `searchLetters`, `crateCount`, `ideaPool`, `widgetState` (all pure) | 300 |
| `time.ts` | `tzOffsetMs`, `zonedInstant`, `quickTimes` (pure) | 90 |
| `store.ts` | `createDraft`, `writeDraft`, `sealNote`, `takeBack`, `onOpened`, `tellLater`, `keepLetter`, `removeLetter`, `restoreLetter`, ideas, notifications | 330 |
| `useNotes.ts` | Hooks over the kit: inbox groups, sent, tin (joined with marks and keepsakes) | 120 |
| `Bay.tsx`, `Bottle.tsx`, `Tide.tsx` | Bay screen, bottle art, water and horizon | 330 |
| `Composer.tsx`, `CorkSheet.tsx`, `DateTimeField.tsx`, `PaperPicker.tsx` | Composer and rule chooser | 420 |
| `NoteView.tsx`, `LetterView.tsx` | Bottle and letter by viewpoint | 260 |
| `Sent.tsx`, `Tin.tsx`, `Stash.tsx`, `Settings.tsx` | Screens | 380 |
| `Widget.tsx` | Home card | 50 |
| `papers.ts`, `tints.ts`, `ideas.ts`, `copy.ts` | Content | 220 |
| (M2) `capsule.ts` | `occ`, `cycleStart`, `seasonOf`, `capsuleIdFor`, `yearView`, `customView` (pure) | 150 |
| (M2) `Capsules.tsx`, `YearCapsule.tsx`, `CapsuleReader.tsx`, `CustomCapsule.tsx`, `Tin3d.tsx`, `prompts.ts` | Capsule screens, tin art, prompts | 600 |
| `logic.test.ts`, `time.test.ts`, `store.test.ts`, (M2) `capsule.test.ts` | Unit tests | (not counted) |
| `e2e.play.mjs`, `README.md` | Two-phone run, notes | — |

### 11.2 Kit behaviour this spec relies on

All confirmed in the kits' code; no fallbacks are needed.

| Kit | Behaviour |
|---|---|
| seal | `sealEnvelope` accepts `meta` and `hideUntilOpenable`, returns the id and is a plain offline-safe write. `label` is at most 60 characters, a `reader-choice` condition at most 80 |
| seal | `useEnvelopes` boxes as used here; the author's envelope always carries `body`; a reader's opened one carries `body`, `openedAt` and the `tellSender` they chose |
| seal | `OpenEnvelopeSheet` owns the tell switch (off by default for `reader-choice`) and fires `onOpened({ told })` once. `tellSenderNow` exists. `canOpen` and `describeRule` are pure exports |
| seal | `unsendEnvelope` returns `'removed-unopened'` or `'removed-after-open'`, as far as this phone knows, and is a plain offline-safe write |
| seal (M2) | A sealed pair with an `at` rule never opens early by lapse, so a year-long capsule is safe with the kit's defaults |
| common | Rows for all four moments exist; the two capsule kinds are once per key, the two bottle kinds are not |
| common | `keep` / `unkeep` / `useIsKept` for `letter` and `capsule`; `keep(..., { auto: true })`. `useKeyDates()` includes the synthesized anniversary |
| common | `new-note` drafts arrive at `/new`. `ReactionRow` cannot be intercepted (4.8) |
| platform | `notify.clear(key)` clears an item my partner sent me. `notify.partner` is a no-op while unpaired, and with an existing key it replaces the item and makes it unread again |
| platform | `TextField` passes `type="date"` and `type="time"` through |

### 11.3 Pure logic that must have unit tests

- `ruleFor` and `validateDraft`: all four rules; lead-time and five-year limits; empty text with and without a
  photo; label defaults and the 60-character cut; reply label.
- `cleanCondition`: strips "Open when", trailing punctuation, extra spaces; keeps "I"; rejects 1 and 51
  characters.
- `tzOffsetMs` / `zonedInstant`: the six vectors in 4.4. `quickTimes`: each chip before and after its cut-off,
  on a Saturday, at a month end (31 January → 28 February).
- `bayGroups`: membership and order for each group; a bottle exactly at its instant; drops excluded.
- `readyInstant` and `dueReadyNotices`: `at` and `on-day`; the 60-minute lead; the 14-day window; surprise
  bottles; told-opened bottles excluded; a second tick after sending returns nothing to send.
- `needsTellFirst`, `tintOf` (stable, 0 to 5), `keyDateOptions` (ordering, past one-off dates excluded, the
  together-since entry), `searchLetters`, `crateCount`, `ideaPool` (wishes first, ticked built-ins last),
  `widgetState` (every row of 3.8).
- (M2) `occ` with 29 February; `cycleStart`, `seasonOf` and capsule ids for the vectors in 4.13; `yearView` for
  each state, including a late half written out of season and the 7-day soft-wax boundary.

`store.test.ts` (with the kit mocked) checks: `sealNote` call order and that a failed validation writes
nothing; a private opening calls neither `moment` nor `notify`; `takeBack` creates the draft before unsending;
`writeDraft` never creates a non-private document.

`e2e.play.mjs` covers checklist items 4, 5, 8 and 9, with screenshots of the bay (all three groups), the Cork
sheet, the opened letter and From me.

### 11.4 Risks and notes

- **Kits land in parallel.** Build `model.ts`, `logic.ts`, `time.ts`, the content files and their tests first;
  none needs a kit. Then the composer against the kit's type surface.
- **Courtesy seal.** The body is on both phones from the moment it is corked. The settings explainer says so in
  plain words. Never log a body, never put one in a notification, feed line, keepsake or widget.
- **Private openings are only as private as this module's discipline.** Every writer-visible effect of opening
  (moment, notice, counter, reaction, reply, keepsake) is behind `told` or the confirm in 4.8. Review any new
  call site against that rule; checklist item 8 is the regression test.
- **Take-back of a privately read letter** deletes it for the reader (kit behaviour). Accepted and documented;
  a per-reader keepsake copy is listed under later.
- **Ready notices depend on the writer's phone being opened.** The bay and widget still show readiness on the
  reader's phone. File `docs/requests/us-bottles--self-notice.md` for a scheduled or self-addressed notice so
  this can become a push at the opening moment.
- **On-day rules follow the reader's device zone**; travel can shift an opening by up to a day. Accepted.
- **Art.** `Bottle` and the tide are the main schedule risk; draw the bottle first, in one tint, and add tints,
  glow and stickers afterwards. The kit's bottle look appears in the sheet and in From me rows, so match its
  proportions loosely rather than exactly.
- **Photos.** One blob per photo; a photo that has ever been corked is never deleted by this module (the
  reader may still hold the letter).
- **Presence.** If the platform allows a coarser location, report "in Together" while the composer or a letter
  is open.
- **Growth.** `notes` is loaded whole. Shard by year only if a Raft passes roughly 3,000 bottles.

### 11.5 v1 versus later

**Milestone 1 (must ship):** composer with text, photo, 8 papers and sticker; private drafts; the four opening
rules with zone switch, quick chips and surprise; the bay with three groups and readiness; opening through the
kit sheet with the tell choice; react, reply with a bottle, keep, tuck away, remove; letter tin with search;
From me with take-back; Open-When stash guide with 30 ideas, own ideas and wishes; the `new-note` handoff;
widget; notifications, moments and settings.

**Milestone 2 (same module, after Milestone 1 is green, in this order):** Year Capsule (capsule day, season,
six prompts, soft wax, side-by-side reader with "Now", prediction calls); custom capsules.

**Later:** opening a capsule together live (both phones on the reader, synced lid over a realtime channel); an
"after our next date" rule using the kit's `after` rule and a `us-dates` ref; editing a corked bottle in place
with `editEnvelope`; a self-addressed notice at the opening moment; handwriting chosen separately from paper;
several photos or a doodle on the letter; a reader-held copy that survives a take-back; "a year ago today you
opened…" resurfacing in the tin; a wave button beside a freshly corked bottle; printing or exporting kept
letters; voice notes once blobs support audio.

### Changes (critic pass, for anyone already building)

- **`moment('bottle.opened')` without `key`**, guarded by the private slot `n.opened.<noteId>` instead of
  `hasMoment` (4.7, 5.3, 7). With a key the three-a-day cap never applied.
- **Open-when conditions and idea texts are at most 50 characters** (4.1): 60 did not fit the tag after "Open when ".
- Ready, `when` and capsule-ready notices are once-only through private `n.*` marks, as built (4.11, 5.3).
- Removing a kept letter says that the shared keepsake goes too, and Undo restores it (4.8).
- Entry routes create one draft even when React mounts twice (4.2). `confirmDialog` calls carry their button labels.
