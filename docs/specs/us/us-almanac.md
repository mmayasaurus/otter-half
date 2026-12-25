# `us-almanac` — Us (the Almanac)

Kind: feature · Size: M · Priority: 1 · Depends on: `us-common-kit` (plus `@/core/*`) · Path: `src/features/us-almanac/`
· Route: `/f/us-almanac`

Binding context: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/us/_overview.md`, `docs/specs/us/us-common-kit.md`.
Where a kit signature is quoted here it is the kit spec's; if the kit's `index.ts` differs, the kit wins.

On screen this module is called **"Us"**. "Almanac" is only the module id. (The platform's seasons kit also
uses the word Almanac for its year view; no user-facing string in this module says "Almanac".)

---

## 1. Summary and fantasy

Us is the page that makes Together feel like a place belonging to two particular people. Two otters side by
side, a number that grows by one every morning, the dates that matter, a tally of everything the two of you
have done here, and two little skies when you are apart.

It is deliberately the calmest screen in the app: nothing to complete, nothing to answer, nothing that can
be behind. Every number on it only goes up, every count belongs to the Raft and never to one person, and the
only thing it ever asks is "when did you two begin?". The fantasy is opening a shared front door and seeing
your names on it.

---

## 2. Modes and two-player model

A **shared page over shared facts**. There are no turns, no sealed content and no compare-and-set anywhere in
this module. Everything shared is a field patch on kit documents (later patch wins per field) or a
one-document-per-row kit list, so both partners can edit at once, online or offline.

| Piece | Model | What each partner sees and does | Partner away or offline |
|---|---|---|---|
| Header | Shared read | Both otters, names, each one's current sky, the Raft's Bond level | Works from cache |
| Together since | One shared field, either edits | Same date on both phones within about a second; a plain line says who changed it and from what | Edits queue; later edit wins; the change line appears for the partner on next open |
| Unit of the counter | Per person | Each partner cycles their own unit; the other phone is unaffected | Solo by nature |
| Milestones | Derived, identical on both | Same list. Each partner gets their own celebration card once; "Celebrate" reaches the other as confetti (both here) or one gift line (away) | Card waits for 7 days after the milestone day; rewards are idempotent across phones |
| Key dates | Shared kit list, either edits | Same rows, same countdowns | Full offline add, edit, remove, restore |
| Our numbers | Shared read | Same totals (Raft-wide, never per person) | Read from cache |
| Fun fact (v1.1) | Derived, same on both for the same local day | Either can dismiss a fact for both | Works offline |
| Our places and apart mode | Shared kit profile | I edit my place; I see theirs read-only; either flips "We're apart right now" | Edits queue |
| On this day, Firsts | Shared read of keepsakes | Same card | Works from cache |
| Together settings | Mixed | Shared controls (jar day, week start) update both; personal ones are links into the owning module | Solo by nature |
| First-run setup | Per person over shared facts | The second partner sees what the first already set and can confirm or change | Each does it whenever they first open the page |

**Realtime (both online, nothing stored):** one presence flag (`usAlmanac: true` while this module's main
page is open, removed otherwise) and one channel message (`cheer`). Nothing else is ephemeral.

**Different local days.** Each phone counts from its own `day.today()`. When partners are in different time
zones the two phones can show counts one apart for a few hours, and a milestone card can appear on one phone a
few hours before the other. That is correct and is never "fixed".

**Not paired yet** (`usePartner() === null`): the whole page works for one. The partner's slot in the header
shows the platform's `WaitingForPartner`; Our places shows one row; wave, cheer and partner notifications are
skipped; everything the first partner sets is waiting when the second joins.

---

## 3. Screens and flows

### 3.0 Routes

| Path | Screen |
|---|---|
| `/` | The Us page |
| `/setup` | First-run setup, three steps |
| `/milestones` | All milestones: Ahead and Behind us |
| `/milestone/:id` | Ref route: `/milestones` scrolled to that milestone (and its celebration card, when in window) |
| `/dates` | All key dates |
| `/date/:id` | Ref route: `/dates` with the editor sheet open on that date (`together-since` opens the since sheet) |
| `/dates/new` | `/dates` with an empty editor open; `?kind=visit` etc. preselects the kind |
| `/numbers` | All our numbers |
| `/bigger-than-an-app` | The calm help page (linked from other `us-` modules; stable contract) |

Unknown paths redirect to `/`. Every sheet that matters is route-backed so reload and deep links restore it.

Refs this module mints: `milestoneRef(m) = { module: 'us-almanac', kind: 'milestone', id: m.id, title: m.label,
emoji: '🎉' }` and `dateRef(d) = { module: 'us-almanac', kind: 'date', id: d.id, title: d.title, emoji: d.emoji }`.

The root component calls `useUs()` once, mounts `<WaveLanding />`, and (on `/` only) sets the presence flag.

### 3.1 The Us page (`/`)

`Screen title="Us" back`, with a `Fab` "Add a date" (opens `/dates/new`). Sections top to bottom; a section with
nothing to show is omitted, never shown empty unless an empty state is specified below.

1. Header (3.2)
2. Celebration card, when one is due (3.4)
3. Counter card (3.3)
4. Milestones ahead (3.5)
5. Key dates (3.6)
6. Fun fact line (3.8, v1.1) and Our numbers (3.7)
7. On this day (3.9)
8. Firsts (3.10, v1.1)
9. Our places (3.11)
10. Together settings (3.12)

Loading: content renders from the local cache at once. While the kit profile is still loading (first
milliseconds) the counter card shows a `Skeleton` block of its final height; nothing else shows a spinner.
Offline: nothing is disabled. While `useConnection().pendingWrites > 0` a `SyncWave` sits beside the screen
title. Rejected writes roll back and surface through the platform's toast; this module adds no error UI.

### 3.2 Header

- Two `OtterAvatar`s, 72 px, mine on the left and the partner's on the right, the right one mirrored so they
  face each other. Under each: the display name with a `WhoDot` in that member's colour, and a `SkyBadge
  size="sm"` (`showEmpty` for me, so I can set a sky from here).
- Between them: a pill "Bond {level}" in `bg-pearl-soft` (hidden when the level cannot be read, 11.4). Not
  interactive.
- Under the row, right-aligned: `<WaveButton variant="ghost" />`.
- **Both here.** When the partner's presence state has `usAlmanac === true`, the kit sticker `paws-linked`
  (40 px) pops in between the otters and the text under the pill reads "Both here". It disappears when they
  leave. No timestamp, no "was here".
- Not paired: the right slot is `WaitingForPartner`; no wave button; no pill change.

### 3.3 Counter card

Purpose: the number. One `Card`, centred.

- **Set:** the big figure in `font-display` (about 64 px, shrinking to fit at 360 px), a caption line, and
  "since {formatDay(togetherSince)}" in `text-ink-2`. Six small dots under the caption show which unit is
  active. Tapping anywhere on the figure or caption cycles the unit (4.2). A pencil `IconButton` (label
  "Counter options") in the card's top-right opens a `Menu`: "Change the date" (the since sheet), then the six
  units as checked items under "Show as".
- **Next milestone line** under a thin `ProgressBar`: "{inDays} days to {label} · {weekday} {date}"; on the
  day itself: "Today: {label}". Tapping the line opens `/milestones`.
- **Change line** (4.3), when one is due: `text-ink-3`, one line, e.g. "Sam changed this from 3 March 2021 ·
  2 days ago".
- **Unset (empty state):** `EmptyState icon="🦦" title="When did you two begin?" body="First date, first
  message, the day you decided. Whatever counts for you two." action="Set the date"`. The action opens the
  since sheet.

**Since sheet** (`Sheet`, title "Together since"): one date input (min: today minus 80 years; max: today),
helper "Either of you can change this. Changes are shown plainly to you both.", primary `Button` "Save", and
when a date is already set a ghost `Button` "Clear the date" (asks `confirmDialog`: "Clear your together-since
date? Milestones already kept stay in your memories."). Changing an existing date asks nothing extra; Save is
disabled only while the value is empty, in the future, or unchanged.

### 3.4 Celebration card

Shown at the top of `/` (and at the top of `/milestones`) for the most important uncelebrated milestone in the
window (4.5). One card at a time.

- Accent-toned `Card`: "🎉" drawn large, the milestone label in `font-display`, a when-line ("Today" ·
  "Yesterday" · "On {weekday}"), one celebration line (6.3).
- `ReactionRow target={milestoneRef(m)}`.
- Primary `Button` **"Celebrate"**: full-screen burst, marks it celebrated for me, reaches the partner (4.6).
- Secondary row, each hidden when unavailable: "Write a bottle" (`canHandoff('us-bottles', 'new-note')`, draft
  `{ label: m.label, from: milestoneRef(m) }`); "Add a memory" (`canHandoff('us-memories', 'new-memory')`, draft
  `{ title: m.label, day: m.day, from: milestoneRef(m) }`).
- Close `IconButton` (label "Put this away"): marks it seen without the burst.
- After Celebrate or close, the card collapses with a fade and the next due milestone, if any, takes its place.

### 3.5 Milestones

**Strip on `/`** ("Ahead of you"): the next 3 milestones after today as `ListRow`s: kind glyph (days ◷, months
◐, years ★, fun ✦, each with an accessible name), label, "{weekday} {date}" and a note (4.4) in `text-ink-2`,
trailing "in {n} days". Section action "All milestones" → `/milestones`. Hidden when together-since is unset.

**`/milestones`** (`Screen title="Milestones" back`): `Tabs` "Ahead" and "Behind us" in `Screen.headerExtra`.
- Ahead: the next 20 milestones, same rows as the strip, grouped by year with a small year heading.
- Behind us: every past milestone, newest first, rows with the date and "{n} days ago" (or "today"). The row
  for a milestone inside the celebration window that I have not celebrated shows a small "Celebrate" `Chip`
  that scrolls to the card.
- Empty (date unset): `EmptyState icon="🗓️" title="Milestones start with a date" body="Set your together-since
  date and the hundreds, halves and years line up by themselves." action="Set the date"`.
- Behind us empty (first days): "Nothing behind you yet. The first one is {label}, in {n} days."

### 3.6 Key dates

**Strip on `/`** ("Key dates"): the next 4 dates with `inDays ≥ 0` from `useKeyDates()` (which already
includes the synthesized together-since anniversary). Each `ListRow`: emoji, title, sub-line (4.7), `WhoDot`,
trailing countdown ("Today", "Tomorrow", "{n} days"). Section actions: "All dates" → `/dates`. Empty state
(no dates at all): one muted row "Birthdays, visits, countdowns. Add the days you're looking forward to." with
an "Add a date" `Button variant="ghost"`. Helper under the section, once, in `text-ink-3`: "These are the same
dates Calendar shows." (only when `getFeature('us-calendar')` exists).

**`/dates`** (`Screen title="Key dates" back`, footer `Button block` "Add a date"). Groups, each omitted when
empty:
1. "Coming up" (`inDays` 0–30), nearest first.
2. "Later" (`inDays` > 30), nearest first.
3. "Behind us" (non-yearly dates with `inDays < 0`), most recent first, countdown reads "{n} days ago". Row
   menu: "Keep as a memory" (`canHandoff('us-memories', 'new-memory')`, draft `{ title, day, from: dateRef }`),
   "Edit", "Remove".
4. "Recently removed" (collapsed by default): rows removed in the last 30 days with a "Put back" button
   (`restoreKeyDate`).

Each active row also carries `<ThreadButton target={dateRef(d)} compact />`. Tapping a row opens the editor
(`/date/:id`). A `ListRow` with `onClick` is itself a button, so the thread button, the row menu and "Put back"
are siblings beside it, never in its `trailing`; the "Celebrate" chip in 3.5 likewise. Empty: `EmptyState icon="📌" title="No dates yet" body="Add an anniversary, a birthday, a visit
or anything worth counting down to." action="Add a date"`.

**Editor sheet** (`Sheet`, title "New date" or the date's title):

| Field | Control | Rule |
|---|---|---|
| Kind | `Chip` radio row: Anniversary, Birthday, Countdown, Visit, Something else | Order puts Visit first while `apartMode` is on. Choosing a kind applies the defaults in 4.7 to untouched fields only |
| Title | `TextField` | 1–60 chars after trimming; placeholder by kind (4.7) |
| Date | date input | Countdown and Visit: today or later when creating |
| Repeats every year | `Switch` | Default by kind |
| I don't know the year | `Switch`, birthdays and anniversaries only | Sets `noYear`; hides the year from the "turning" sub-line |
| Whose | `WhoChips` | Default by kind |
| Emoji | `EmojiPicker` button | Default by kind |

Footer: `Button` "Save" (disabled only while the title is empty or the date invalid), and for an existing date
a ghost "Remove" (soft delete; toast "Removed · Undo" for 6 seconds calling `restoreKeyDate`). If a
non-removed date of the same kind already falls on the same month and day, an inline note says "Looks like
{title} is already here" and Save reads "Add anyway". A date with `from` shows its `RefChip` under the title.
`useHandoff` is not used: nothing hands off *to* this module in v1.

### 3.7 Our numbers

**Grid on `/`** ("Our numbers", sub-heading "Everything here is the two of you together"): up to 8 tiles, two
per row, chosen by the priority order in 4.8 from numbers greater than zero. Each tile: emoji, the figure in
`font-display` with grouped digits, and its label (singular when 1). Tapping a tile opens the owning feature
when it exists in the registry. Section action "All our numbers" → `/numbers` (shown when more than 8 are
non-zero or always when at least 1 is).

Empty state (every number is zero): a single soft card "Your numbers start the moment you two do something
here." with one `Button variant="secondary"` to the first available of: "Answer a question" (`us-tide-question`),
"Send a ripple" (`us-ripples`), "Start a list" (`us-lists`); no button if none is registered.

**`/numbers`** (`Screen title="Our numbers" back`): every non-zero number as a `ListRow` (emoji, label,
figure), in the 4.8 order, then one muted paragraph: "These are totals for the two of you. They only ever go
up, and nobody's share is counted." Zero-valued numbers are not listed at all. v1.1 adds, at the bottom, "Bring
back {k} hidden fun facts" when any are dismissed.

### 3.8 Fun fact line (v1.1)

One line above the numbers grid in a `bg-surface-2` pill: a "✦" glyph, the fact text (wraps to 3 lines), and a
"⋯" `IconButton` (label "Fact options") with one menu item "Not this one". Absent when no fact is eligible.

### 3.9 On this day

When `onThisDay(keepsakes, today)` is non-empty: a `Card` "On this day, {year}" (or "{n} years ago" when
n ≥ 2), the keepsake's title, its first photo as a thumbnail if it has one (`blobs.url`), its `sides` lines if
any, and a `RefChip` to its source. If there are several, the newest year is shown with "and {k} more" which
opens Driftwood (`nav.open('us-memories')`) when registered, otherwise is plain text.

### 3.10 Firsts (v1.1)

"Firsts" section: up to 6 `ListRow`s from 4.10, each "{label} · {formatDay(day)}" with the keepsake title as
the sub-line; tap → `openRef(source)`. Hidden when empty.

### 3.11 Our places

One `Card`:

- My row: small `OtterAvatar`, my place label (or the link text "Name your place"), the zone's city name, and
  my local time. Tapping the row opens the kit's `ProfileSheet` with `focus="places"`.
- Partner's row (read-only): their label if they typed one, otherwise their zone's city name; their local
  time; "tomorrow" or "yesterday" when `theirDayOffset` is not 0.
- A difference line: "{name} is {h} hours ahead" / "behind" / "Same time for you both" (4.12).
- `Switch` **"We're apart right now"**, helper "Shows both skies and favours ideas that work from afar. Either
  of you can switch it."
- `<TwoSkies />` (full). The kit renders it only when apart mode is on or the zones differ.
- While apart mode is on: the next `visit` key date as a chip "Next visit · {n} days", or, when there is none,
  a ghost `Button` "Add a visit date" → `/dates/new?kind=visit`.

### 3.12 Together settings

A `Section` titled "Together settings" of `ListRow`s. Link rows show a chevron; a row whose target module is
not in the registry is omitted.

| Row | Type | Behaviour |
|---|---|---|
| Question depth and topics | link | `nav.open('us-tide-question', '/settings')`. Sub-line: "Gentler of your two settings wins. Nobody sees whose." |
| Daily invitation | link | `nav.open('us-tide-question', '/settings')`. Sub-line: "Pick when a new question washes up, or switch it off." |
| Jar day | control | Seven `Chip`s (short weekday names, ordered by `weekStartsOn`); patches `profile.jarDay`. Sub-line: "The Sea-Glass Jar tips out on this day." |
| Week starts on | control | `SegmentedControl` Sunday / Monday; patches `profile.weekStartsOn` |
| Seen marks in Chat | link | `nav.open('us-chat', '/settings')`. Sub-line: "A two-way street: switch yours off and theirs goes quiet for you too." |
| Waves | expandable | Body: "Three waves a day each, across all of Together. It keeps a wave worth something." plus "You have {n} of 3 left today." from `useWavesLeftToday()` |
| Currency and time zone | link | Opens the kit's `ProfileSheet` (no focus) |
| Notifications and quiet hours | link | `go('/settings')`, the app's settings screen |
| Run setup again | link | `/setup` |
| Bigger than an app | link | `/bigger-than-an-app`, plain styling, last row |

Shared controls save on change and show the same value on the partner's phone within about a second.

### 3.13 Bigger than an app (`/bigger-than-an-app`)

`Screen title="Bigger than an app" back tone` neutral. Static text from 6.6, set in body type at a comfortable
measure. No otter art, no animation, no sound, no reactions, no thread, no reward, no feed line, and the
presence flag is not set here. It works offline and with no partner.

### 3.14 First-run setup (`/setup`)

Opened automatically the first time a member lands on `/` while `us-almanac.setupDone` is false (4.13).
`Screen` with a three-dot stepper, a ghost "Not now" in the header (ends setup), and a sticky footer with
"Skip" and the step's primary button. Every step is skippable.

1. **Together since.** Unset: title "When did you two begin?", the date input, primary "That's the day".
   Already set (by the partner, or earlier): "{name} says you two began on {date}." with primary "Looks right"
   and secondary "Change it" (reveals the input).
2. **Your places.** "Where are you these days?" `TextField` "Place name" (optional, 40 chars, placeholder
   "A city, a neighbourhood, 'Mum's place'"), the detected zone shown as "On {city} time" with a "Change"
   link (opens `ProfileSheet focus="places"`), and the "We're apart right now" switch. Helper: "Typed by hand.
   The app never uses your location." Primary "Next".
3. **Jar day.** "Pick a jar day": seven chips with the current `jarDay` selected, helper "Once a week the
   Sea-Glass Jar tips out. Pick a day you're usually both around." Primary "Done".

Finishing or leaving by any route sets `setupDone` and lands on `/` (`replace`). If step 1 saved a date whose
window contains a milestone, the celebration card is the first thing they see.

### 3.15 Home widget (`Widget.tsx`, light; first thing to cut)

Reads the kit profile and key dates only. One line by priority: a milestone today → "🎉 {label}"; a key date
today → "{emoji} {title} is today"; date set → "{n} days together" with a sub-line for the nearer of the next
milestone and the next key date ("{title} in {n} days"); date unset → "When did you two begin?". Tap opens `/`.

---

## 4. Rules and mechanics

### 4.1 Time

- "Today" is `useUs().today` (the platform local day); timestamps are `now()`; nothing calls `Date.now()`.
- The page re-reads today on mount, on `visibilitychange` to visible and at the next local midnight (one
  timer), so a phone left open rolls the counter over.
- Local-day arithmetic lives in the module's own `days.ts` (`ord`, `addDays`, `diff`, `addMonths`, `addYears`,
  `weekday`), using calendar fields through `Date.UTC`, with the same rules as the kit: `addMonths` clamps to
  the last day of the target month and always starts from the original date; `addYears(d, y) = addMonths(d,
  12y)` (29 February → 28 February in non-leap years).

### 4.2 The counter and its units

`n = daysTogether(since, today)` from the kit (0 on the first day and for a future `since`).

`unitView(unit, since, today) → { big: string; caption: string; spoken: string }`. Units cycle in this order
and wrap: `days → weeks → months → years → weekends → moons → days`. My current unit is
`useMySetting('us-almanac.unit', 'days')`; an unknown stored value reads as `days`.

| Unit | Quantities | `big` / `caption` |
|---|---|---|
| `days` | `n` | "{n}" / "days together" ("day together" when 1) |
| `weeks` | `w = floor(n / 7)`, `d = n mod 7` | "{w}" / "weeks and {d} days together" |
| `months` | `m` = the largest whole number with `addMonths(since, m) ≤ today`; `d = diff(addMonths(since, m), today)` | "{m}" / "months and {d} days together" |
| `years` | `y` = the largest with `addYears(since, y) ≤ today`; `d = diff(addYears(since, y), today)` | "{y}" / "years and {d} days together" |
| `weekends` | `k` = number of Saturdays `s` with `since ≤ s ≤ today − 1` (a weekend counts once its Sunday has begun) | "{k}" / "weekends together" |
| `moons` | `k = max(0, floor((U(today) − M0) / S) − floor((U(since) − M0) / S))`, where `U(day) = ord(day) + 0.5` in days since the Unix epoch (noon UTC), `M0 = 10977.36296` (a mean full moon, 21 January 2000) and `S = 29.530588853` (the mean lunar month) | "{k}" / "full moons together" |

Formatting rules, in order:
1. `n = 0`: every unit shows big "Day one", caption "of you two".
2. Zero remainders are dropped ("302 weeks together"), and every word is singular at 1.
3. When a compound unit's leading quantity is 0, the remainder stands alone: big "{d}", caption "days together".
4. `weekends` with `k = 0`: big "Soon", caption "your first weekend is ahead". `moons` with `k = 0`: big
   "Soon", caption "your first full moon is ahead".
5. Figures use grouped digits (`Intl.NumberFormat`). `spoken` is the full sentence for screen readers, e.g.
   "5 years and 288 days together, since 12 March 2021".

Weekend closed form: `a = ord(since)`, `b = ord(today) − 1`; if `b < a` → 0; `first = a + ((6 − weekday(since)
+ 7) mod 7)`; if `first > b` → 0; else `floor((b − first) / 7) + 1`. The moon count uses mean lunations, so it
can differ from an astronomical table by one on the day of a full moon; it is a flourish, not an ephemeris.

Required vectors:

| since | today | days | weeks | months | years | weekends | moons |
|---|---|---|---|---|---|---|---|
| 2021-03-12 | 2026-12-25 | 2,114 | 302 + 0 | 69 + 13 | 5 + 288 | 302 | 72 |
| 2024-02-29 | 2026-12-25 | 1,030 | 147 + 1 | 33 + 26 | 2 + 300 | 147 | 35 |
| 2023-08-31 | 2024-03-01 | 183 | 26 + 1 | 6 + 1 | 0 + 183 | 26 | 6 |
| 2024-01-31 | 2024-03-30 | 59 | 8 + 3 | 1 + 30 | 0 + 59 | 8 | 2 |
| 2020-02-29 | 2021-02-28 | 365 | 52 + 1 | 12 + 0 | 1 + 0 | 53 | 13 |
| 2020-02-29 | 2021-02-27 | 364 | 52 + 0 | 11 + 29 | 0 + 364 | 52 | 13 |
| 2026-12-19 (Sat) | 2026-12-20 | 1 | 0 + 1 | 0 + 1 | 0 + 1 | 1 | 0 |
| 2026-12-20 (Sun) | 2026-12-26 | 6 | 0 + 6 | 0 + 6 | 0 + 6 | 0 | 1 |
| 2026-12-20 | 2026-12-27 | 7 | 1 + 0 | 0 + 7 | 0 + 7 | 1 | 1 |
| 2026-01-01 | 2026-12-31 | 364 | 52 + 0 | 11 + 30 | 0 + 364 | 52 | 13 |
| 2026-12-25 | 2026-12-25 | 0 ("Day one" in every unit) | | | | | |
| 2027-01-01 | 2026-12-25 | 0 ("Day one") | | | | | |

### 4.3 Editing together-since, shown plainly

- Stored only in the kit profile (`togetherSince`). Save calls the profile patch; Clear patches `null`.
- Valid input: a real local day, not after today, not more than 80 years before today.
- **Change note.** One shared value, `useSpaceSetting<SinceNote | null>('us-almanac.sinceNote', null)`, holds
  the latest change only: `{ from, to, by, at, n }` (5.3). The since sheet (and setup step 1) writes it in the
  same tick as the profile patch, with `from` = the previous value or `null`, `by = me.id`, `n = (old n) + 1`.
- **Reconcile.** The date can also be edited through the kit's `ProfileSheet` or by Calendar's key-date
  editor. So on mount and whenever the profile changes: if `(profile.togetherSince ?? null) !== (note?.to ??
  null)`, write `{ from: note?.to ?? null, to: current, by: null, at: now(), n: (note?.n ?? 0) + 1 }`. Both
  phones may write this at once; the contents agree except `at`, and last write wins.
- **The line on the counter card** shows for 14 days after `note.at` and only when `note.from !== null` (a
  change, not the first setting): "{You|name} changed this from {formatDay(from)} · {TimeAgo}", or "Changed
  from {formatDay(from)} · {TimeAgo}" when `by` is `null`. After a Clear, the unset card shows "{You|name}
  cleared the date · {TimeAgo}" for 14 days under its button.
- **Telling the partner.** When the since sheet or setup saves a value different from the stored one and a
  partner exists: `notify.partner({ feature: 'us-almanac', kind: 'info', title: "{me} set your together-since
  date", body: formatDay(to), link: link('us-almanac'), key: 'us-almanac:since' })`. The key coalesces repeated
  edits into one inbox line. A Clear sends the same call with title "{me} cleared your together-since date"
  and no body.
- There is no approval step and no lock: either partner can always change it back.

### 4.4 Milestone lists, progress and notes

All from the kit's pure `milestones(since, from, to)`; nothing is stored.

- `ahead = milestones(since, addDays(today, 1), addYears(today, 5))`; the strip takes 3, the screen 20.
- `behind = milestones(since, since, today)` reversed (today's milestone is "behind us" and reads "today").
- **Progress bar.** `prevDay` = the day of the last milestone with `day ≤ today`, or `since` when there is
  none. `next = ahead[0]`. `value = diff(prevDay, today) / diff(prevDay, next.day)`, clamped to 0–1. When a
  milestone falls today the line reads "Today: {label}" and the bar is full. With no `next` (beyond 80 years)
  the bar and line are omitted.
- **Note** for an upcoming milestone, `milestoneNote(m, ctx)`, first rule that matches:
  1. A stored key date's next occurrence falls on `m.day` → "the same day as {title}". The synthesized
     together-since row is ignored here (every year milestone coincides with it).
  2. `m.day` is a Saturday or Sunday → "lands on a {weekday}".
  3. `m.day` is a Friday → "a Friday. Handy."
  4. `weekday(m.day) === weekday(since)` → "a {weekday}, same as day one".
  5. Otherwise → "a {weekday}".
  Vector: `since = 2021-03-12` (a Friday), `today = 2026-12-25`, no stored key dates: `days-2500` falls on
  2028-01-15 → "lands on a Saturday"; `days-2222` falls on 2027-04-12 → "a Monday"; `years-6` falls on
  2027-03-12 → "a Friday. Handy." (rule 3 wins over rule 4). With a stored birthday on 12 April, `days-2222`
  reads "the same day as {title}".
- Rows show the kit's `label` verbatim. Dates use `formatDay`; weekday names come from `Intl.DateTimeFormat`.

### 4.5 Celebration window, seen marks, and the idempotent moment

- **Window.** `due = milestones(since, addDays(today, −6), today)`: the last 7 days including today, the same
  window the kit's daily check uses.
- **Seen.** A milestone is seen by me when a document exists in `us-almanac.seenMilestones` with id
  `seenId(since, m.id, me.id)` (5.1). The since day is part of the id, so correcting the date lets a milestone
  that newly falls in the window be celebrated, while the kit's reward keys (by milestone id only) still pay
  at most once per Raft, ever.
- **Which card.** From `due` minus seen: sort by day descending, then by kind priority years, months, days,
  fun; show the first. Closing or celebrating it reveals the next.
- **When-line.** `diff(m.day, today)`: 0 → "Today", 1 → "Yesterday", 2–6 → "On {weekday}".
- **Belt and braces for rewards.** The kit fires the milestone moment and keepsake from its once-a-day
  housekeeping. That guard has usually already run on the day someone first sets the date, so the first time
  a card is mounted in a session (a ref guard per milestone id, never on every render) this module repeats
  exactly the kit's effects. They are idempotent by construction: the reward and feed keys pay and post once
  per Raft whoever calls, and `hasMoment` is only a fast skip where it happens to answer true.
  1. Skip everything if `note.n > 1` and `now() − note.at < 7 days` (the date was changed recently, not just
     set: no instant rewards for re-dating; the kit's own daily check is unaffected).
  2. Among `due` milestones sharing the card's day, only the highest-priority one fires a moment.
  3. `kind = (m.kind is 'days' or 'years') ? 'milestone.reached' : 'milestone.small'`; if
     `!hasMoment(kind, m.id)` → `moment(kind, { key: m.id, text: m.label, about: milestoneRef(m) })`.
  4. `keep({ kind: 'milestone', day: m.day, title: m.label, by: 'both', source: { module: 'us-common-kit',
     kind: 'milestone', id: m.id, title: m.label, emoji: '🎉' } }, { auto: true })` (the kit's own source, so
     both writers land on the same keepsake).
  If the kit later exports a "check milestones now" function, call that instead and delete steps 2–4.
- A milestone leaves the window after 7 days whether or not it was celebrated. Nothing is ever shown as
  missed; it simply lives under "Behind us".

### 4.6 Celebrate and cheer

Pressing **Celebrate** on a card:
1. `celebrate('pearls')` for kinds days and years, `celebrate('confetti')` otherwise; `sfx.play('levelup')`;
   `haptics.success()`.
2. Write my seen mark with `cheered: true` (5.1).
3. If a partner exists:
   - partner's presence shows `usAlmanac === true` → send `{ t: 'cheer', id: m.id }` on channel
     `us-almanac.live`; their phone plays the same burst once and shows the toast "{name} is celebrating
     {label}".
   - otherwise → `notify.partner({ feature: 'us-almanac', kind: 'gift', title: "{me} is celebrating {label}",
     link: link('us-almanac', '/milestone/' + m.id), key: 'us-almanac:cheer:' + m.id })`.
4. A received cheer never marks the milestone seen for the receiver; their own card stays until they act.
   A cheer for a milestone id not in the receiver's own `due` list (different local day) still plays.
   Receiving more than one cheer per milestone id per session plays once.

Closing the card writes the seen mark with `cheered: false` and does none of the above.

### 4.7 Key dates

All through the kit: `useKeyDates({ includeRemoved })`, `saveKeyDate`, `removeKeyDate`, `restoreKeyDate`,
`nextOccurrence`. This module stores nothing about dates.

Defaults applied when a kind is chosen (only to fields the user has not touched in this sheet):

| Kind | Yearly | Whose | Emoji | Title placeholder |
|---|---|---|---|---|
| anniversary | on | both | 💞 | "First trip, moving day, the first 'I love you'" |
| birthday | on | the partner (me when not paired) | 🎂 | "{partner}'s birthday" |
| countdown | off | both | ⏳ | "The trip, the move, the concert" |
| visit | off | both | 🧳 | "Seeing each other" |
| custom | off | both | ⭐ | "Anything worth counting" |

- **Countdown text** (`countdownLabel(inDays)`): 0 → "Today"; 1 → "Tomorrow"; ≥ 2 → "{n} days"; −1 →
  "Yesterday"; ≤ −2 → "{n} days ago".
- **Sub-line** (`dateSubline(d, occ)`): yearly anniversary with `turning ≥ 1` → "{turning} years" ("1 year");
  yearly birthday with `turning` → "turning {turning}"; `noYear` or no `turning` → "{weekday} {date}";
  non-yearly → "{weekday} {date}".
- **The synthesized together-since row** (`fixed === 'together-since'`) opens the since sheet, has no Remove,
  no kind chips and no thread button; its sub-line is "{turning} years" from the kit.
- **Limits.** Title 1–60 chars; at 100 active dates Save is replaced by the line "That's a full calendar.
  Remove one to add another." (stored dates only; the synthesized row does not count).
- **Strip selection.** Dates with `inDays ≥ 0`, in the kit's order (nearest first; ties keep kit order), first 4.
- **Twin adds.** Two partners adding the same birthday offline produce two rows. That is accepted; the "already
  here" hint (3.6) prevents most of it and either partner can remove one.
- Adding, editing and removing dates never notifies, never rewards and posts nothing to the feed.

### 4.8 Our numbers

A number is a Raft total. Sources, labels and order (the order is also the tile priority):

| # | Key | Label (plural / singular) | Emoji | Source | Opens |
|---|---|---|---|---|---|
| 1 | `questionsTogether` | questions answered together / question answered together | 🐚 | kit; contract A | `us-tide-question` |
| 2 | `bottlesSent` | bottles sent / bottle sent | 🍾 | kit | `us-bottles` |
| 3 | `datesDone` | dates done / date done | 🕯️ | kit | `us-dates` |
| 4 | `firsts` | firsts stamped / first stamped | 🧭 | kit | `us-dates` |
| 5 | `itemsTicked` | list items ticked / list item ticked | ✅ | kit | `us-lists` |
| 6 | `thanksGiven` | pieces of sea glass in the jar / piece of sea glass in the jar | 🔹 | kit | `us-jar` |
| 7 | `doodles` | doodles pinned / doodle pinned | 🖍️ | kit | `us-board` |
| 8 | `gamesPlayed` | games played / game played | 🎲 | platform stats (below) | — |
| 9 | `messagesSent` | messages / message | 💬 | kit; contract B | `us-chat` |
| 10 | `ripplesSent` | ripples sent / ripple sent | 🌊 | kit; contract C | `us-ripples` |
| 11 | `squeezes` | squeezes / squeeze | 🐾 | kit; contract C | `us-ripples` |
| 12 | `memoriesKept` | memories kept / memory kept | 🪵 | kit | `us-memories` |
| 13 | `winsShared` | wins shared / win shared | 🏅 | kit | `us-ripples` |
| 14 | `jarsTipped` | jars tipped out / jar tipped out | 🏺 | kit | `us-jar` |
| 15 | `raftChecks` | Raft Checks held / Raft Check held | 🛟 | kit | `us-raft-check` |
| 16 | `dreamsDone` | Somedays made real / Someday made real | 🌠 | kit | `us-wishes` |
| 17 | `picksDecided` | fair decisions / fair decision | ⚖️ | kit | `us-picks` |
| 18 | `eventsPlanned` | plans made / plan made | 📅 | kit | `us-calendar` |
| 19 | `deckNights` | Lantern Decks evenings / Lantern Decks evening | 🏮 | kit | `us-decks` |
| 20 | `shelfFinished` | finished together / finished together | 📚 | kit | `us-shelf` |
| 21 | `routinesDone` | routines done / routine done | 🧽 | kit | `us-chores` |
| 22 | `runsLanded` | shopping runs landed / shopping run landed | 🛒 | kit | `us-lists` |
| 23 | `giftsGiven` | gifts given / gift given | 🎁 | kit | `us-wishes` |
| 24 | `dateNightsKept` | date nights kept / date night kept | 🌙 | kit | `us-calendar` |
| 25 | `todosDone` | to-dos done / to-do done | ☑️ | kit | `us-lists` |
| 26 | `tripsPacked` | trips packed / trip packed | 🎒 | kit | `us-lists` |
| 27 | `greatMinds` | great-minds moments / great-minds moment | 🧠 | kit | `us-lists` |

- **kit** = `useUsNumbers()[key]`.
- **Contracts** are the read-only shared documents sibling specs declare for this module. They cover the case
  where a sibling counts in its own document. The displayed value is `max(kit, contract)`:
  A = the count of `us-tide-question.days` documents that have `pairedAt`; B = `us-chat.meta/totals.messages`;
  C = `us-ripples.state/totals.ripples` and `.squeezes`. A contract is read only when its module is in the
  registry, with `useDoc` (B, C) or `useCollection` (A, loaded after first paint and counted in `useMemo`).
  This module never writes those collections.
- **Games played** = the sum over every registry feature whose category is `play` or `adventure` of
  `me.plays + partner.plays − h2h.plays` from `useStats(feature)`, floored at `max(me.plays, partner.plays)`
  per feature. A game the two played against each other counts once; solo and versus-otter games count once
  each. It is a single Raft figure: the per-person parts are never displayed or stored. Implemented as one
  tiny null-rendering `<PlayProbe feature onValue />` component per feature (so the hook count is stable),
  mounted after first paint.
- `bottlesOpened`, `placesPinned` and any unknown counter are not shown in v1.
- **Selection** (`pickTiles(values, 8)`): non-zero numbers in table order, first 8. Zero values never render
  anywhere, so the page cannot show a wall of noughts or imply something is lacking.
- **Only up.** Within a session the displayed figure for a key is `max(previously displayed, current)`, kept
  in memory, so a sync hiccup can never animate a number downward.
- **Count-up.** The first time a tile enters the viewport in a session it counts from 0 to its value over
  600 ms (ease-out); later changes tick from the old value to the new one over 300 ms.
- The numbers are reward-silent: viewing, tapping or reaching any total pays nothing and posts nothing.

### 4.9 Fun facts (v1.1)

- A template is `{ id, needs, min, text }` (6.4). `needs` is a number key from 4.8 or `'days'` (days together).
- **Eligible** when `value(needs) ≥ min`, its id has no document in `us-almanac.facts`, and (for templates
  using `{weekends}` or `{moons}`) that token's value is at least 1. Templates needing `'days'` are ineligible
  while together-since is unset.
- **Today's fact.** Sort eligible templates by id; index = `fnv1a(today + '|' + space.id) mod count` (32-bit
  FNV-1a over UTF-16 code units, offset basis `0x811c9dc5`, prime `0x01000193`). Both phones on the same local
  day therefore show the same fact, and it changes each day.
- **Tokens:** `{n}` the needed value; `{double}` = 2n; `{half}` = floor(n / 2); `{dozens}` = floor(n / 12);
  `{days}`, `{weeks}` = floor(days / 7), `{weekends}`, `{moons}` (4.2); `{hours}` = days × 24; `{minutes}` =
  days × 1,440; `{names}` = both display names joined with "and", ordered by `joinedAt`. All figures use
  grouped digits. A template whose token cannot be resolved (no partner for `{names}`) is ineligible.
- **"Not this one"** writes `us-almanac.facts/{templateId}` (shared, unattributed) and the line immediately
  re-picks from the remaining eligible list with the same formula. The fact is gone for both partners.
  `/numbers` offers "Bring back {k} hidden fun facts", which deletes those documents.
- Facts never mention one partner, never compare, never state a rate or anything that could fall, and never
  use a number below its `min`, so no fact can read as "only".

### 4.10 Firsts (v1.1)

From `useKeepsakes()` (hidden and removed rows are already excluded):

- For each kind in this order, the earliest keepsake (lowest `day`, then lowest `at`) yields one row:
  `answer` "First answer kept", `letter` "First bottle kept", `date` "First date here", `memory` "First
  memory", `doodle` "First doodle pinned", `win` "First win shared", `laugh` "First laugh saved", `trip`
  "First trip", `gift` "First gift", `dream` "First Someday made real", `capsule` "First time capsule".
- Then every keepsake of kind `first` (the couple's own stamped firsts), oldest first.
- `milestone` keepsakes are excluded (they have their own screen).
- Show the first 6 rows; "See them all" opens Driftwood when registered.

### 4.11 On this day

`onThisDay(useKeepsakes(), today)` from the kit (same month and day, earlier year, 29 February folded onto
28 February in non-leap years, newest year first). Show index 0. Heading: 1 year back → "On this day, last
year"; n ≥ 2 → "On this day, {n} years ago". The card is omitted on days with no match.

### 4.12 Our places and apart mode

- Place edits go through the kit (`ProfileSheet`, or `useTogetherProfile` patches of `places[me.id]` only).
  This module never writes the partner's place.
- City name from a zone: the last path segment of the IANA id with underscores as spaces
  (`America/Argentina/Buenos_Aires` → "Buenos Aires"); `UTC` and `Etc/*` zones show the id as is.
- Local times come from `timeForBoth(now())`; the card re-renders on the minute.
- **Difference line.** `mins` = partner's wall-clock minus mine at `now()`, computed from `zoneClock` for both
  zones (compare day, hour, minute), rounded to the nearest 15. 0 → "Same time for you both"; positive →
  "{name} is {dur} ahead"; negative → "{name} is {dur} behind"; `dur` is "{h} hours", "{h} hours 30 minutes",
  "45 minutes" and so on. Omitted when not paired.
- **Apart switch.** `setProfile({ apartMode: !apartMode })`. Either partner; last flip wins; the flipper gets
  the toast "Apart mode on. Both skies are up." or "Apart mode off. Same sky again."; the other phone simply
  updates. No notification, no feed line, no record of who flipped it or when.
- The zone-drift chip ("Your phone is on {city} time…") is the kit's and appears inside `TwoSkies`.

### 4.13 First-run setup

- `useMySetting('us-almanac.setupDone', false)` is per person. On `/` only: if it is false and settings have
  loaded, `nav.go('/setup', { replace: true })`. Deep links to any other path never trigger setup.
- Each step writes on its primary button, not on "Skip". Step 1 uses the 4.3 save (note and notification
  included). Step 2 patches `places[me.id].label` (trimmed, 40 chars; empty leaves it unset) and `apartMode`
  on change. Step 3 patches `jarDay` only if the chosen chip differs from the current value.
- "Not now", finishing, or navigating away sets `setupDone = true`. Setup never reappears by itself; "Run
  setup again" in Together settings opens it on demand.
- Nothing in setup is required for any other screen: every skipped item has an inline entry point on `/`.

### 4.14 Presence

- On `/` the root calls `setPresence({ usAlmanac: true })` on mount and `setPresence({ usAlmanac: null })`
  (which removes the key) on unmount, and on `visibilitychange` to hidden / visible. Not set on `/bigger-than-an-app` or `/setup`.
- The flag is only ever rendered as "Both here" on a phone that is itself on `/`. It is symmetric by
  construction: I can see it only while they can see mine.

---

## 5. Data model

No compare-and-set. No sealed documents. One private collection. One channel. Everything else is kit data
written through kit functions.

### 5.1 `us-almanac.seenMilestones` — **private** to its author

```ts
// id: seenId(since, milestoneId, memberId) = `${since}.${milestoneId}.${safe(memberId)}`
//     safe(s) = s.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 40)        e.g. '2024-03-30.days-1000.m_8fk2…'
interface SeenMilestone { v: 1; since: LocalDay; milestone: string; at: number; cheered: boolean }
```

Created once with `db.set(coll, id, data, { private: true })` only when `db.get(coll, id)` is undefined; never
patched, never revealed. The partner cannot tell whether or when I looked at a milestone. About 20 documents
per person per year. Documents whose `since` differs from the current together-since and are older than
90 days are deleted by their author on mount (at most 20 per mount).

### 5.2 `us-almanac.facts` — shared (v1.1)

```ts
// id: the fact template id, e.g. 'items-oat'
interface FactDismissal { v: 1; at: number }       // unattributed on purpose
```

`db.set` to dismiss (twin dismissals converge on one id), `db.del` to bring back. At most about 60 documents.

### 5.3 Settings (platform settings service)

```ts
useMySetting<AlmanacUnit>('us-almanac.unit', 'days')          // 'days'|'weeks'|'months'|'years'|'weekends'|'moons'
useMySetting<boolean>('us-almanac.setupDone', false)
useSpaceSetting<SinceNote | null>('us-almanac.sinceNote', null)
interface SinceNote { from: LocalDay | null; to: LocalDay | null; by: MemberId | null; at: number; n: number }
```

### 5.4 Ephemeral

- Channel `us-almanac.live`: `{ t: 'cheer'; id: string }` (best effort; the gift notification covers absence).
- Presence state key `usAlmanac: true`, removed with `null`.
- In memory only: displayed-number high-water marks, cheers already played this session.

### 5.5 Kit and platform data this module reads or causes to be written

| Data | Access |
|---|---|
| `us-common-kit.profile` (`main`) | read and patch through `useTogetherProfile` / `ProfileSheet`: `togetherSince`, `apartMode`, `places[me]`, `jarDay`, `weekStartsOn` |
| `us-common-kit.profile` (`numbers`), `.marks` | read through `useUsNumbers`, `hasMoment` |
| `us-common-kit.dates` | through `useKeyDates`, `saveKeyDate`, `removeKeyDate`, `restoreKeyDate` |
| `us-common-kit.keepsakes` | read through `useKeepsakes`, `onThisDay`; one idempotent `keep(..., { auto: true })` per milestone |
| `us-common-kit.comments`, `.reactions` | through `ThreadButton` on dates and `ReactionRow` on milestone cards |
| `us-common-kit.sky`, `.waves` | through `SkyBadge`, `WaveButton`, `WaveLanding`, `useWavesLeftToday` |
| `us-tide-question.days`, `us-chat.meta/totals`, `us-ripples.state/totals` | read-only declared contracts (4.8) |
| `useStats(feature)`, `useWallet()` | read-only |

Nothing is written outside `us-almanac.*` except through the kit's exported functions.

---

## 6. Content needed

All copy is freshly written for Otter Half and lives in `content/*.ts`. Voice: a friendly host; warm, short,
lightly dry; "you two" or names; never a rate, a comparison, a deficit or a per-person figure.

### 6.1 Number labels and emoji — complete in the table of 4.8.

### 6.2 Key-date defaults and placeholders — complete in the table of 4.7.

### 6.3 Celebration lines

Structure: `Record<'days' | 'months' | 'years' | 'fun', string[]>`, 4 lines per kind (16 total). The line for
a card is `lines[kind][fnv1a(m.id) mod 4]`, so both partners read the same one. Tone: glad, unforced, never
"keep it up". Examples (8 of 16):

| Kind | Line |
|---|---|
| days | "That's a lot of ordinary days made better." |
| days | "One at a time, apparently. It adds up." |
| months | "A small number and a real thing." |
| months | "Worth a snack at the very least." |
| years | "Another lap around the sun on the same raft." |
| years | "Same two otters. New ring on the tree." |
| fun | "No reason at all. Celebrate anyway." |
| fun | "The otters insisted on marking this one." |

### 6.4 Fun-fact templates (v1.1)

Structure: `{ id: string; needs: NumberKey | 'days'; min: number; text: string }`. Quantity: about 60, spread
roughly: days and time tokens 12, list items 6, questions 6, sea glass 5, dates and firsts 7, bottles 4,
doodles 4, games 5, messages 4, ripples and squeezes 4, anything else 3. Every `min` is high enough that the
number reads as plenty (never below 5; usually 10 to 100). One or two sentences, at most 110 characters before
substitution. Examples (10 of 60):

| id | needs | min | text |
|---|---|---|---|
| `items-oat` | itemsTicked | 100 | "You two have ticked {n} list items. That is a lot of oat milk." |
| `days-sunrises` | days | 30 | "{days} sunrises since day one. You slept through most of them, and that's fine." |
| `days-moons` | days | 60 | "{moons} full moons have gone over the two of you. The moon says hello." |
| `days-weekends` | days | 30 | "{weekends} weekends so far. Some of them even had plans." |
| `days-hours` | days | 100 | "Roughly {hours} hours since you two began. Give or take a nap." |
| `questions-clams` | questionsTogether | 10 | "{n} questions answered together. That's {double} clamshells opened and not one regretted." |
| `glass-jar` | thanksGiven | 20 | "{n} pieces of sea glass in the jar. You may need a bigger jar. Good problem." |
| `bottles-post` | bottlesSent | 5 | "{n} bottles sent between you. The postal otters are asking about overtime." |
| `doodles-gallery` | doodles | 10 | "{n} doodles pinned. A small gallery, critically acclaimed by exactly two people." |
| `games-played` | gamesPlayed | 25 | "{n} games played. The otters have stopped pretending they aren't competitive." |

### 6.5 Micro-copy (complete)

- Counter captions and "Day one" / "Soon" states: 4.2. Milestone notes: 4.4. Countdown text: 4.7.
- Change line, since sheet, toasts, notification titles: 4.3, 4.6, 4.12.
- Section titles: "Ahead of you", "Key dates", "Our numbers", "On this day", "Firsts", "Our places", "Together
  settings".
- Empty states: 3.3, 3.5, 3.6, 3.7. Same-sky line when not apart and zones match: "Same sky tonight."
- Setup: 3.14. Final toast after setup: "All set. This page is yours now."
- Words this module never uses: "only", "still", "yet", "haven't", "streak", "score", "waiting", "missed".

### 6.6 "Bigger than an app" page (complete; ships verbatim)

> **Bigger than an app**
>
> Otter Half is for ordinary days: small questions, shared lists, a wave across the room.
>
> Some things are bigger than an app, and it's worth saying so plainly.
>
> If conversations here, or anywhere, leave either of you feeling unsafe, controlled, watched or afraid, that
> is not something a question or a check-in can fix, and it is not yours to fix alone. A qualified professional
> or a local support service is the right next step. If you are in immediate danger, contact your local
> emergency number.
>
> If things are simply hard right now (a rough patch, a loss, a lot of stress), that is human. A counsellor or
> therapist can help in ways an app can't, and asking for that help is an ordinary, sensible thing to do.
>
> A few things are always true here:
>
> - You can skip, swap or switch off anything. Nothing in here is owed.
> - Either of you can turn the depth down or quietly mute a topic. The app never says who.
> - Nothing in Otter Half is medical, psychological or legal advice.
>
> That's all. No quiz, no score.

No phone numbers, links or organisation names are included (no third-party content, no locale assumptions).

---

## 7. Rewards, notifications, activity-feed moments, stats

**Rewards and feed: milestone moments only**, always through the kit's `moment()` and its table.

| Event | Call | Table value (kit-owned, tunable) | Idempotency |
|---|---|---|---|
| A hundreds-of-days or year milestone is reached | `moment('milestone.reached', { key: m.id, text: m.label, about: milestoneRef(m) })` | 3 Pearls and 25 Bond XP to the Raft; feed "reached {title}" | once per Raft per milestone id, whichever phone or module fires first (4.5) |
| A months or playful milestone is reached | `moment('milestone.small', { key: m.id, text: m.label, about: milestoneRef(m) })` | 1 Pearl and 10 Bond XP; feed "reached {title}" | same |

The kit also writes the milestone keepsake. This module shows no reward amounts of its own; the platform's
reward chip does. Everything else here (setting dates, key dates, numbers, places, apart mode, setup, fun
facts, celebrating, cheering) is reward-silent. `place.pinned` in the kit's table is reserved for a later
feature (11.6) and is not fired in v1.

**Notifications** (both `notify.partner`, both the direct result of something the partner just chose to do):

| Event | Class | Title | Key |
|---|---|---|---|
| I set, change or clear together-since | `info` | "{me} set your together-since date" (body: the date) / "{me} cleared your together-since date" | `us-almanac:since` |
| I press Celebrate while the partner is not on the page | `gift` | "{me} is celebrating {label}" | `us-almanac:cheer:{milestoneId}` |

No system-authored reminders: no "anniversary tomorrow" push in v1 (there is no cron and `notify` addresses
only the partner). The Home widget and the page itself are the reminder.

**Activity feed:** only the two milestone lines above. **Stats:** this module records none (`stats.record`
and streak helpers are unused); it only reads.

---

## 8. Juice and delight

- **Header.** The two otters idle with a 4-second out-of-phase bob. When "Both here" turns on, the
  `paws-linked` sticker pops in (scale 0.6 → 1.1 → 1, 240 ms) with `haptics.light()`; when a partner's sky is
  set, their `SkyBadge` sits on their shoulder.
- **Counter.** Changing unit flips the figure like a tide table (the old value slides up and fades, the new
  one rises, 180 ms), with `sfx.play('flip')` and `haptics.tap()`. At local midnight, if the page is open,
  the figure rolls to the new day with `sfx.play('tick')`.
- **Day one.** On `n = 0` the card shows a tiny sunrise drawn in SVG behind the words.
- **Progress bar** fills from 0 to its value over 500 ms on first view.
- **Celebration.** The card enters with a soft drop and wobble. Celebrate: `celebrate('pearls' | 'confetti')`,
  `sfx.play('levelup')`, `haptics.success()`, and both header otters do a paw-raise for one second (the
  partner's too, even when they are away). A received cheer plays the same burst with `sfx.play('pop')`.
- **Numbers** count up (4.8); a tile whose value grows while the page is open gets a small `floatText('+1', tileElement)`.
- **Apart switch.** Turning it on slides the `TwoSkies` strip open (240 ms height and fade) with
  `sfx.play('whoosh', { volume: 0.4 })`.
- **Key dates.** A date that is today gets a gently pulsing ring around its emoji; "Tomorrow" gets none.
- **Bigger than an app:** no juice at all, by rule.
- Everything goes through `@/core/fx`, so sound, haptic and motion preferences are honoured.

---

## 9. Accessibility and settings

- The counter is one real `<button>` with `aria-label` = the `spoken` sentence plus ", tap to change unit";
  the figure and caption sit in an `aria-live="polite"` region so a unit change is announced once. The unit
  dots are decorative (`aria-hidden`). Units are also selectable from the pencil button's `Menu` (3.3) for people
  who do not discover the tap.
- Milestone kind glyphs, key-date emoji and number emoji all have text labels beside them; colour and glyph
  are never the only signal. Whose-is-it uses the kit's `WhoDot` (split dot for "ours").
- Every row action available by tap is also in a visible menu; nothing depends on long-press or swipe.
- Touch targets are at least 44 px. Layout holds at 360 px wide and at 200% text: the header stacks names
  under otters, the numbers grid drops to one column above 150% text scale, the big figure shrinks to fit and
  never truncates, long labels wrap.
- Date inputs are native (`<input type="date">` inside the UI kit's field), so screen readers and locale
  formats work without a custom picker.
- Reduced motion (`useReducedMotion()`): no bobbing, flips, count-ups, bursts or pulsing; values appear
  instantly and Celebrate shows a static "🎉 Celebrated" state instead of a burst.
- Both themes, semantic tokens only; no raw colours.
- **Settings owned here:** my counter unit; setup done. **Shared settings edited here (kit-owned):**
  together-since, apart mode, my place, jar day, week start. **Linked, not owned:** depth dial, topic switches
  and the daily invitation (Tide Question), seen marks (Chat), notifications and quiet hours (platform),
  currency and time zone (kit `ProfileSheet`). There is no setting that reveals when a partner last opened
  this page or whether they have seen a milestone.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs us-almanac` is clean; the module imports only from `@/core/*`, `@/kits/us-common-kit`,
   installed packages and its own folder.
2. `unitView` reproduces every row of the vector table in 4.2, including "Day one" for `n = 0` and a future
   date, dropped zero remainders, singular forms, and the "Soon" states for weekends and moons.
3. Tapping the counter cycles days → weeks → months → years → weekends → moons → days; the choice survives a
   reload and does not change the partner's phone.
4. The since sheet rejects a future date and a date more than 80 years back; saving updates the counter on
   both phones within two seconds.
5. Changing an existing date shows "{name} changed this from {old date} · …" on both phones for 14 days and
   delivers exactly one inbox line to the partner however many edits are made in a row; editing the date
   through the kit's `ProfileSheet` produces the un-named "Changed from …" line after the page is next opened.
6. With together-since set to today minus 1,000 days, the card "1,000 days together" appears with "Today";
   after both phones have opened the page (and after reloading each) the wallet has gained the table's Pearls
   exactly once, the feed has exactly one "reached 1,000 days together" line, and exactly one milestone
   keepsake exists.
7. Celebrating writes a private seen document: the partner's phone receives no document in
   `us-almanac.seenMilestones`, and the partner's own card is still there.
8. Changing the date twice within a week does not fire an instant milestone moment from this module (4.5
   step 1), while the card still appears.
9. `/milestones` lists Ahead (next 20, with notes matching the 4.4 vector) and Behind us (all past, newest
   first); `/milestone/days-1000` deep-links to it.
10. Adding a key date offline on phone A shows it immediately with the screen-title `SyncWave`; on reconnect
    phone B shows the same row and countdown. Remove shows "Removed · Undo"; the row appears under "Recently
    removed" and "Put back" restores it on both phones.
11. The together-since anniversary appears in key dates, opens the since sheet, and has no Remove.
12. Kind defaults (4.7) apply only to untouched fields; "I don't know the year" hides "turning {n}".
13. Our numbers shows no tile for a zero value, at most 8 tiles in the 4.8 order, grouped digits, singular
    labels at 1, and the empty-state card when every number is zero. No per-person figure appears anywhere in
    the module's UI or documents.
14. Games played counts a partner-versus-partner match once and each solo or versus-otter game once
    (`gamesPlayed` unit test over mocked `useStats` shapes).
15. Flipping "We're apart right now" on either phone shows `TwoSkies` on both, sends no notification and
    posts no feed line; the difference line reads correctly for zones 8 hours and 5 hours 30 minutes apart.
16. First open of `/` runs setup once per person; the second partner's step 1 shows the first partner's date
    with "Looks right"; every step can be skipped; "Not now" never shows setup again; a deep link to
    `/bigger-than-an-app` never triggers setup.
17. Together settings: jar day and week start change on both phones; link rows for modules missing from the
    registry are omitted; the waves row shows the live "{n} of 3 left today".
18. `/bigger-than-an-app` renders the 6.6 text verbatim with no animation, sound, reward, feed line or
    presence flag, offline and unpaired.
19. Not paired: the page renders with one otter and `WaitingForPartner`, no wave button, no difference line,
    and no call to `notify.partner`.
20. **Two-phone scenario** (`e2e.play.mjs`): both phones land in setup. A enters a date 1,000 days before
    today, skips places, picks Friday and finishes; B sees "{A} says you two began on …", taps "Looks right"
    and skips the rest. Both see "1,000" and the celebration card; both headers show "Both here". A presses
    Celebrate: B's phone shows "{A} is celebrating 1,000 days together" and B's card is still present. A taps
    the counter: A reads weeks, B still reads days. A adds a countdown "Lisbon" 12 days ahead: B sees "Lisbon"
    with "12 days". B switches on "We're apart right now": A sees the Two Skies strip. Screenshots at each
    step; no uncaught page errors.
21. Reduced motion on: no looping or burst animation anywhere. 360 px wide in both themes: no horizontal
    scroll, no clipped figure.
22. v1.1 only: the same fun fact shows on both phones on the same local day; "Not this one" removes it on
    both and a different eligible fact appears; no fact is shown below its `min`.

---

## 11. Build notes

### 11.1 Size

M: about 1,500 lines of code for v1, excluding tests and content; v1.1 adds about 300. The page is wide but
shallow: almost all behaviour is the kit's, and this module's own logic is seven small pure files.

### 11.2 Suggested files

```
feature.ts            defineFeature({ id: 'us-almanac', title: 'Us', tagline: 'Your days, your dates, your numbers',
                        icon: '📖', load, widget, keywords: ['anniversary','days','milestones','dates','settings'], order: 90,
                        shelf: 'remember', models: ['shared-state'], minutes: [1, 3], soloPlay: 'full',
                        offlineSolo: true, featurable: false, tags: ['milestones'],
                        description: 'Your days together, the dates that matter and everything you two have done
                        here, on one calm page.' })
App.tsx               useUs, WaveLanding, presence flag, route switch, setup redirect            ~90
platform.ts           the only file touching assumed platform details (11.4)                     ~60
days.ts               ord, addDays, diff, addMonths, addYears, weekday          + days.test.ts   ~50
units.ts              unitView, weekendsBetween, moonsBetween, nextUnit         + units.test.ts  ~110
since.ts              validateSince, reconcileNote, changeLine                  + since.test.ts  ~70
milestoneView.ts      aheadList, behindList, progress, milestoneNote, dueCard, seenId, planMoment
                                                                                + milestoneView.test.ts ~120
keyDateView.ts        kindDefaults, countdownLabel, dateSubline, groupDates, stripDates, twinOf
                                                                                + keyDateView.test.ts ~110
numbers.ts            NUMBER_DEFS, mergeSources, gamesPlayed, pickTiles, labelFor + numbers.test.ts ~110
places.ts             cityOf, differenceLine                                    + places.test.ts ~50
screens/UsPage.tsx    section composition                                                         ~110
parts/Header.tsx  CounterCard.tsx  SinceSheet.tsx  CelebrationCard.tsx  MilestoneStrip.tsx
      KeyDateStrip.tsx  KeyDateSheet.tsx  NumbersGrid.tsx  PlayProbe.tsx  OnThisDay.tsx
      PlacesCard.tsx  TogetherSettings.tsx                                                        ~620
screens/MilestonesScreen.tsx  DatesScreen.tsx  NumbersScreen.tsx  SetupScreen.tsx  BiggerScreen.tsx ~330
Widget.tsx                                                                                         ~50
content/celebrations.ts  bigger.ts  copy.ts
e2e.play.mjs  README.md
v1.1:  facts.ts (+ facts.test.ts), content/facts.ts, parts/FunFact.tsx, firsts.ts (+ test), parts/Firsts.tsx
```

Build order: `days`, `units`, `milestoneView`, `keyDateView`, `numbers` with their tests first (they need
nothing from the kit but types); then `UsPage` with the counter and since sheet; then key dates; then
celebration; then numbers, places, settings, setup; widget last.

### 11.3 Unit tests required (pure logic)

- `days`: month clamping from the 31st, 29 February handling, `diff` across both daylight-saving changes.
- `units`: every vector in 4.2; unit cycling and unknown stored unit; formatting rules 1–5.
- `since`: validation bounds; `reconcileNote` for first set, change, clear, no-op, and a `null` author;
  `changeLine` visibility at 13 and 15 days.
- `milestoneView`: `progress` with no previous milestone, on a milestone day, and beyond the last; the 4.4
  note vector and rule order; `dueCard` ordering by day then kind priority and exclusion of seen ids; `seenId`
  stability and character safety; `planMoment` kind mapping, the "changed recently" skip, and the
  one-moment-per-day rule.
- `keyDateView`: defaults per kind, untouched-field rule, countdown text at −2, −1, 0, 1, 2; sub-lines with
  and without `noYear`; grouping boundaries at 30 and 31 days; strip takes 4; twin detection.
- `numbers`: `max(kit, contract)` merge; `gamesPlayed` (shared match counted once, floor rule); `pickTiles`
  order, zero exclusion and cap; singular labels.
- `places`: `cityOf` for nested and `Etc/` zones; difference line for 0, +8 h, −5 h 30 min, +45 min.
- v1.1 `facts`: eligibility by `min`, dismissal and unresolved tokens; deterministic daily pick; token
  rendering; `firsts`: earliest per kind, tie-break, order, cap.

### 11.4 Platform and kit assumptions (isolated in `platform.ts`)

| Assumption | Used for | If it does not hold |
|---|---|---|
| Bond level is `useWallet().level` (PLATFORM section 11); the economy spec may expose it as `useBond().level` | header pill | `useBondLevel()` tries whichever exists; `null` hides the pill |
| `useStats(feature)` returns `{ me, partner, h2h }` with `plays` | games played | Hide the tile; never show a partial figure |
| `useFeatures()` / `getFeature()` from `@/core/registry` list features with `category` | link rows, probes, tile targets | Rows and tiles without a target stay non-interactive |
| `setPresence` state is visible in the partner's `usePresence().state` | "Both here", cheer routing | No "Both here"; Celebrate always sends the gift notification |
| `useSpaceSetting` stores a small JSON object and syncs like a document | since note | Keep it in one shared document `us-almanac.meta/since` (`db.set`) and note the extra collection in the README |
| `useMySetting` returns the stored value from the local cache before first paint | setup redirect without a flash | Delay the redirect until the kit profile has loaded and one frame has passed; never redirect twice in a session |
| The app settings screen is at `/settings` (there is no `/settings/notifications`), reachable with `go()` from `@/core/nav` | one settings row | Omit the row |
| The kit's daily milestone check passes the label as `text` and uses `key: m.id` | identical feed line and reward key (4.5) | Keys still match; the feed line text comes from whichever fires first |
| The kit exports `milestones`, `hasMoment`, `ProfileSheet`, `TwoSkies`, `WaveLanding`, `useUsNumbers` as specified | most of the page | Build the pure files first and re-check per PLATFORM working rule 10 |
| Sibling routes `us-tide-question` `/settings` and `us-chat` `/settings` exist | settings links | The link opens the module root |

### 11.5 Risks and notes for neighbours

- **Three similar words.** The platform's rhythm kit has "Together Days" (days both partners were active) and
  the seasons kit has "The Almanac" and "Your Days". This page says "days together, since {date}" in lower
  case, always with the date, and is titled "Us". Reviewers should reject copy that blurs these.
- **Key dates in three places.** Calendar edits the same kit list, and the seasons kit plans its own "your
  days". This module treats `us-common-kit.dates` as the only source. Recommended to those owners: Calendar
  reuses `dateRef` (`module: 'us-almanac', kind: 'date'`) for key-date threads so comments do not split, and
  the seasons kit reads the kit list instead of keeping a second copy.
- **Re-dating for rewards.** Milestone reward keys are per milestone id, so a couple could walk the date to
  collect several. Stakes are low (a private app, platform daily caps), this module refuses instant rewards
  after a recent change (4.5), and the change is always shown to the partner. A matching "date settled for
  7 days" rule in the kit's daily check would close it fully; that is the kit owner's call.
- **Double source for a few numbers.** Until every sibling fires the kit moment for its counter, `max(kit,
  contract)` hides the gap. If a sibling counts the same thing in both places the two agree; they are never
  added.
- **Weekends are Saturday and Sunday** in v1, which is not everyone's weekend. A per-Raft choice of weekend
  days is on the later list; the unit is a flourish, not a claim.
- **Courtesy, not secrecy.** The since note names who changed the date. That is intended ("shown plainly") and
  is the only attributed edit on this page; apart mode and jar day changes are deliberately unattributed.
- **Scope pressure.** If time runs short cut in this order: widget, On this day, `/numbers` (keep the grid),
  the cheer channel (keep the notification), "Recently removed".

### 11.6 v1 and later

**v1 (must ship):** header with otters, skies and Bond; counter with six units; since sheet with the change
note and partner notification; milestone strip, `/milestones`, celebration card with private seen marks,
idempotent milestone moment and cheer; key-date strip, `/dates` and editor; Our numbers grid and `/numbers`;
Our places with apart mode and Two Skies; Together settings; "Bigger than an app"; three-step setup; On this
day; both-here presence; the two-phone play script. Home widget if time allows.

**v1.1 (first stretch, fully specified above):** fun-fact line with about 60 templates and shared dismissal
(3.8, 4.9, 6.4); Firsts (3.10, 4.10).

**Later:** milestone cards saved as images (canvas render, share sheet); a year-in-review page built from
keepsakes and numbers on each anniversary; places you have been together as hand-typed pins (uses the reserved
`place.pinned` moment; no GPS, no map tiles); couple-defined milestones ("100 dates", "our 50th Sunday walk");
a choice of weekend days; "since your last look" deltas on number tiles; anniversary and key-date reminders
once the platform has scheduled self-notifications or web push; a shared key-date editor moved into the kit so
Calendar and this page use one component; a pre-visit countdown card with a shared to-do when apart.

---

## Changes

Critic pass. Check these if you have already coded them:

- The pencil opens a `Menu` ("Change the date", "Show as"), not the sheet directly (3.3, 9).
- Rows with inner controls keep those controls beside the clickable `ListRow`; Tabs sit in `headerExtra` (3.5, 3.6).
- Presence key is cleared with `null`, not `false` (4.14, 5.4). `floatText` takes a target (8).
- Notifications row links to `/settings` (3.12, 11.4).
- Four newer kit counters added to Our numbers, rows 24 to 27 (4.8). Manifest fields added (11.2).

The vectors in 4.2 and 4.4 were recomputed by script and are correct.
