# `us-calendar` — Calendar

Feature · domain Together · size L (upper end) · priority 1 · depends on `us-common-kit`, `us-plan-kit`,
`us-seal-kit`
Route `/f/us-calendar` · folder `src/features/us-calendar/` · collections `us-calendar.events`, `.exceptions`,
`.someday`, `.prep`, `.surprises` (private), `.slots` (seal-kit envelopes), `.sent` (reminder ledger)

`docs/BRIEF.md` and `docs/PLATFORM.md` are binding. `docs/specs/us/_overview.md` defines the kits this module
calls. Where a kit's own spec or `index.ts` differs from the signatures quoted here, the kit wins; section 11.2
lists every kit behaviour this spec relies on and the fallback if one is missing.

Manifest:

```ts
export default defineFeature({
  id: 'us-calendar', title: 'Calendar', tagline: 'Mine, yours and ours, in one place', icon: '🗓️',
  load: () => import('./App'), widget: () => import('./Widget'),
  keywords: ['event', 'date', 'plan', 'countdown', 'anniversary', 'birthday', 'trip', 'reminder', 'someday'],
  order: 25, needsPartner: false,
});
```

---

## 1. Summary and fantasy

Calendar is the couple's shared time: one month grid and one agenda where every plan is mine, yours or ours,
and where the logistics ("who books?", "6 or 7?") live on the event itself instead of sinking in chat. It is a
tool, so it is plain and fast: type `fri 7pm dinner @us` and it is on both phones a second later.

The warmth sits around the edges. A **Someday tray** holds undated ideas until one of you drags it onto a real
day. A **Countdown Shelf** counts the days to the things you are looking forward to, with a tiny prep checklist
and a hidden note each of you can tuck in for the day itself. A date night asks afterwards whether it happened
and hands it to the scrapbook; a trip offers a packing list; and one of you can put "Something's planned · keep
7 to 10 pm free · dress: cozy" on the other's calendar without giving anything away.

---

## 2. Modes and two-player model

**Model: shared state, asynchronous.** Both partners read and write the same small documents. There is no
turn-taking, no realtime channel traffic and no presence in this module; live updates arrive through document
sync (about a second when both are online).

**No compare-and-set anywhere.** Every write is a plain optimistic `set` / `merge` / `del`, so the whole
feature works offline. Concurrency is safe by construction: one document per event, per changed occurrence, per
idea and per checklist item; edits are field patches containing only the fields the editor changed; documents
that two phones may create at the same moment have deterministic ids (5.2, 5.7).

| Situation | What happens |
|---|---|
| Both online | A change on one phone appears on the other within about a second: dots, rows, thread counts, ticks, countdown cards. No "refresh". |
| Partner offline or busy | Nothing waits on them. I plan, queue Someday ideas, tick prep items, tuck a note into a countdown, prepare a surprise. They get one collapsed inbox line per changed event (4.11) and find the calendar already up to date. |
| I am offline | Input is never disabled. Rows I changed show the `SyncWave` icon until confirmed; one quiet line under the header says "Saved on this phone. It'll sync when you're back." Reminders still show as banners; inbox items for my partner are queued. |
| Not paired yet (`usePartner() === null`) | The calendar is a fully working personal planner. Ownership offers "Mine" and "Ours" only. Notifications, the hidden note slot and surprise events are wrapped in `PartnerGate`. Everything I add is there when my partner joins. |
| Apart (profile `apartMode` on, different time zones) | Timed events gain a second line with both local times (4.10). The editor asks whose clock the time is on. |

**What each partner sees.** Both see every event, idea, key date and shared prep item. Three things differ by
viewer: ownership wording and dot shape (mine / yours / ours), an unrevealed surprise event (the planner sees
the plan, the other sees the placeholder), and the hidden note slot (its author sees their own note; the reader
sees nothing at all until the day).

**Solo value.** Planning ahead is the feature: adding events, tidying the Someday tray, setting countdowns,
writing the note for a birthday three weeks out, building a surprise.

---

## 3. Screens and flows

All screens render their own `Screen` from `@/core/ui`. Paths are inside the feature (`nav.go`).

| Path | Screen |
|---|---|
| `/` | Home: countdown strip, Month or Agenda, day panel / Someday panel, quick add |
| `/day/:day` | Home in Month view with that day selected (deep link target) |
| `/new` | Event editor, new. Query: `day`, `someday` (idea id), `dup` (event id), `surprise=1` |
| `/e/:eventId` | Event detail, one-off event (also a series opened without a day: resolves to its next occurrence) |
| `/e/:eventId/:occDay` | Event detail, one occurrence of a series |
| `/e/:eventId/edit` · `/e/:eventId/:occDay/edit` | Event editor. Query `scope=one\|all` for a series |
| `/someday` | Someday tray, full screen |
| `/countdowns` | Countdown Shelf |
| `/countdowns/new` · `/countdowns/:dateId/edit` | Key date editor |
| `/countdowns/:dateId` | Key date detail: count, prep checklist, hidden note slot, thread |
| `/settings` | Reminder honesty note, defaults, week start, apart mode, recently removed |
| `/event/:id` · `/occ/:id` · `/date/:id` · `/idea/:id` · `/note/:id` | Ref routes: the common kit links every ref as `/<kind>/<id>`. Each redirects (replace) to the path in 4.12; an unknown kind or id → `/` |

Match `/countdowns/new` before `/countdowns/:dateId`, and `/e/:eventId/edit` before `/e/:eventId/:occDay`.

### 3.1 Home `/`

Purpose: see the month or the next weeks at a glance, add something in one line, and reach everything else.

Elements, top to bottom:

1. `Screen title="Calendar"`; `actions`: `IconButton` label "Countdowns" (→ `/countdowns`), `IconButton` label
   "Calendar settings" (→ `/settings`).
2. **Banner stack** (only when non-empty; at most 2 shown, then a "+{n} more" row that expands in place).
   Order: key date today (3.6) → a hidden note ready to open (4.9) → due reminders for me (4.11) → "did it
   happen?" cards (4.6) → back-from-a-trip card (4.7). Each is a `Card` with one or two buttons and a close
   `IconButton` where dismissible.
3. **Countdown strip**: a horizontal scroller of up to 6 countdown cards (3.6), nearest first, ending with a
   "See all" card. With no key dates and no together-since day it is a single slim row: "Count down to
   something" (→ `/countdowns/new`).
4. `SegmentedControl` **Month | Agenda** (remembered in `useMySetting('us-calendar.view', 'month')`).
5. **Month view** (3.2) or **Agenda view** (3.3).
6. `Screen footer`: `QuickAddBar mode="event"` (4.3), placeholder rotating between 6 examples (6.2).

States:

- Loading (`useCollection(...).loading`, milliseconds): the month grid frame with `Skeleton` cells; never a
  spinner for sync.
- First ever visit (no events, ideas or key dates): the grid as normal, and in the day panel an `EmptyState`
  `icon="🗓️" title="A fresh page" body="Tap a day, or type something like “fri 7pm dinner @us” below."`
- Offline: the quiet line from section 2. Nothing is disabled.
- A kit lazy import failing is caught by the host error boundary; this module has no bundled content to fail.

### 3.2 Month view

- **Month header**: "June 2026" in `font-display`; `IconButton`s "Previous month" / "Next month"; a `Chip`
  "Today" shown whenever the visible month or the selected day is not today. A horizontal swipe on the grid
  (more than 48 px, more horizontal than vertical) also changes month. Range: January 1970 to December 2100.
- **Weekday row** from profile `weekStartsOn`.
- **Grid**: always 6 rows × 7 cells (stable height). Days outside the month are muted and tapping one selects
  it and switches month. Cell minimum 44 × 52 px. A cell shows:
  - the day number (today: filled `primary` disc; selected: `primary` ring);
  - **dots** for single-day occurrences, at most 3; with more than 3, 2 dots and "+{n}". Dot shape carries
    ownership so colour is never the only signal: mine = solid disc in my colour, yours = ring in my partner's
    colour, ours = disc split in both colours (`WhoDot`). An unrevealed surprise is a small ribbon knot;
  - **span bars** for multi-day occurrences: a 4 px bar along the bottom of each covered cell, joined across
    cells, in at most 2 lanes (4.2). A multi-day occurrence is never also drawn as a dot;
  - a small accent ★ in the top corner when a key date falls on that day, and a ✦ when an automatic day
    milestone does.
- Tapping a day selects it. Tapping the selected day again opens `/new?day=…`.
- **Under-grid panel** with two tabs: **Day** and **Someday ({n})**.
  - *Day*: header "Fri 13 June" with a `Button size="sm"` "Add" (→ `/new?day=…`). Rows in this order: key
    dates and milestones, all-day and multi-day occurrences, timed occurrences by start time (`OccRow`, 3.4).
    Empty: one of the float-day lines (6.2) and the Add button.
  - *Someday*: the first 8 ideas as chips (3.5), an "Add an idea" field, and "All ideas" (→ `/someday`).
    Press and hold a chip for 250 ms to pick it up, drag it onto a grid cell, release: the editor opens at
    `/new?day=…&someday=…`. Every chip also has a "Pick a day" menu item for the same result without dragging.

### 3.3 Agenda view

A virtualised list of days from today forward. Empty days are omitted.

- Day headers are sticky: "Today · Fri 13 June", "Tomorrow · Sat 14 June", then "Mon 16 June". A month divider
  row ("July") separates months.
- Under each header: key dates and milestones first, then `OccRow`s as in the day panel.
- A multi-day occurrence appears once: under its start day, or under Today if it is already running, with a
  tag "until Sun 15".
- The first page covers today to today + 60 days. Reaching the end loads 60 more, up to 730 days ahead. An
  "Earlier" button at the top prepends 30 days per tap, back to 365 days.
- A top row "Someday · {n} ideas" (→ `/someday`) appears when the tray is non-empty.
- Empty (nothing in the loaded range): `EmptyState icon="🌊" title="Clear water ahead" body="Nothing planned
  for the next two months. Fancy putting something on the horizon?"` with action "Add something" (→ `/new`).

### 3.4 `OccRow` and event detail

**`OccRow`** (one occurrence in a list): `WhoDot`; a time column ("7 pm", "all day", "day 2 of 5"); the emoji
and title; a second line with the place; in apart mode the both-times line (4.10); trailing icons: ↻ when it
repeats, a compact `ThreadButton` when the thread has comments, `SyncWave pending` while unsynced. An
unrevealed surprise seen by the non-planner renders the placeholder (4.8). The whole row is one button.

**Event detail** `/e/:eventId[/:occDay]`. Purpose: everything about one plan, and the conversation about it.

1. Header block: emoji (kind default: plain none, date night 🌙, trip 🧳), title in `font-display`, an ownership
   line with `WhoDot`: "Ours", "Mine" or "{name}'s".
2. **When**: "Sat 14 June · 7 to 10 pm" / "Sat 14 June · all day" / "Fri 13 to Sun 15 June"; under it the
   repeat sentence from `describeRepeat(rule)` and, for an occurrence with its own changes, a `Badge` "Changed
   for this day". Apart line when it applies.
3. **Place** (free text, selectable, with a "Copy" `IconButton`). No maps, no links out.
4. **Reminders** as read-only chips ("1 hour before"), with "for both of you" / "for {name}".
5. **Notes**.
6. **Started as**: `<RefChip target={event.from} />` when the event carries an origin (4.12).
7. **Kind card**: date night (4.6) or trip (4.7).
8. `ReactionRow target={occRef}` and `ThreadButton target={occRef}` opening `ThreadSheet`.
9. `Screen footer`: `Button` "Edit". Overflow `Menu`: Duplicate (→ `/new?dup=…`), Share in Chat (handoff
   `compose` with `share: occRef`; hidden unless `canHandoff('us-chat')`), Move to Someday (one-off events
   only, 4.5), Delete.

Edit and Delete on a series first open a `Sheet` asking the scope (4.4). Reactions, thread and refs always use the
title in the **shared** document, so while a surprise is unrevealed its ref title is "Something's planned" on the
planner's phone too, and Share in Chat is hidden for both of you.

States: unknown id → `EmptyState icon="🫧" title="This one's drifted off" body="It may have been removed."`
with "Back to the calendar". Soft-deleted within 30 days → the same screen with a "Put it back" button
(`restore`). A series opened with an `occDay` that is no longer an occurrence → redirect to `/e/:eventId`.

### 3.5 Event editor and Someday tray

**Event editor** (`/new`, `…/edit`). One scrolling form, primary button in the footer ("Add to calendar" /
"Save"), fields top to bottom:

| Field | Control | Rules |
|---|---|---|
| Title | `TextField` autofocus on new | required after trim, 1 to 80 chars |
| Kind | `Chip`s Plain · Date night · Trip | Date night forces ownership to Ours and hides the ownership chips; Trip turns All day on and reveals the end day |
| Whose | `WhoChips allowBoth` | default Ours |
| All day | `Switch` | default off |
| Day | native date input in a labelled field | required |
| Starts | native time input, 5-minute step | timed only; default 4.1 |
| "Add an end" (ghost) | reveals **Ends** time and **Until** day | optional; validation 4.1 |
| Whose clock | `Chip`s "Mine ({place or zone})" · "{name}'s ({place or zone})" | only in apart mode with two different zones; default Mine |
| Repeats | `RepeatPicker allowAfterDone={false}` | hidden for surprises |
| Place | `TextField` | 0 to 80 chars |
| Reminders | `Chip`s (4.11), up to 3 | plus `WhoChips` "Remind" defaulting to the owner |
| Notes | `TextArea` | 0 to 2000 chars |
| Make it a surprise | `Switch` inside `PartnerGate` | new one-off events only (4.8) |

Leaving with unsaved changes asks `confirmDialog({ title: 'Leave without saving?', confirmLabel: 'Leave',
cancelLabel: 'Keep editing' })`. On save
the editor writes (4.4), navigates back, and shows `toast("On the calendar · Fri 13 June")` with an Undo
action for 6 s on create.

Arriving with a handoff or a Someday idea that has no day shows a two-button strip at the top: "Pick a day"
(focuses the Day field) and "Keep it in Someday" (saves an idea instead and returns).

**Someday tray** `/someday`. Purpose: a guilt-free holding pen for undated plans.

- "Add an idea" `TextField` in the footer (Enter adds to the top; 1 to 80 chars).
- Rows: drag handle, emoji, title, an optional note line, the origin `RefChip` if any, `WhoDot` when ownership
  is set. Reorder with `@dnd-kit/sortable`; the row `Menu` offers Pick a day, Edit, Move to top, Remove.
- "Pick a day" opens a `Sheet` with a compact month picker; choosing a day opens `/new?day=…&someday=…`.
- A collapsed `Section` "Made it onto the calendar ({n})" lists ideas with `scheduledAs`, each linking to its
  event.
- Empty: `EmptyState icon="🫙" title="Nothing in the tray yet" body="Ideas with no date live here until one
  of you gives them a day."` followed by 6 starter ideas as tappable chips (6.3); tapping one adds it.
- Limit: 200 live ideas; at the limit the add field explains "The tray is full. Schedule or remove one first."

### 3.6 Countdown Shelf, key date detail and editor

**Countdown card** (strip and shelf): emoji, title, a large `font-display` number with "days" under it, and the
date. Special values: "Today" (the card wiggles and both otters hold a tiny banner), "Tomorrow". A prep pill
"2/5" when the date has prep items I can see. Only whole days are ever shown; there is no ticking clock.

**Shelf** `/countdowns`:

1. A hero card for the nearest date.
2. `Section` "Coming up": every key date by days remaining, then title. Yearly dates show their next
   occurrence; birthdays and anniversaries add "turning 31" / "5 years" when `nextOccurrence().turning` is
   defined.
3. `Section` "Day milestones" (only when profile `togetherSince` is set): the next 3 automatic milestones from
   `milestones(since, today, today + 800 days)`, read-only, each "in {n} days · {date}". Tapping one opens the
   Almanac (`nav.open('us-almanac')`) when that module exists, otherwise nothing.
4. `Section` "Passed" (collapsed): one-off countdowns and visits whose day has gone, newest first, "{n} days
   ago", each with Remove. They leave this section on their own after 30 days (they are not deleted).
5. `Fab` "Add a day".
6. With `togetherSince` unset: a setup `Card` "When did you two start?" with a date field. Saving patches the
   Together profile, and nothing more: `useKeyDates()` then **adds the yearly anniversary by itself** (id
   `TOGETHER_SINCE_ID`). Never save a second key date for it. Editing that entry changes `togetherSince` (its
   type and Ours are fixed); removing it clears `togetherSince`, so its confirm body says "This clears the day
   you two started, and its milestones."

Empty (no key dates): `EmptyState icon="⏳" title="Something to look forward to?" body="Birthdays,
anniversaries, the next visit, a holiday you love. Add the days that matter to you two."` No holiday is ever
pre-filled.

**Key date editor**: type `Chip`s, then title, day, emoji (`EmojiPicker`), whose (`WhoChips allowBoth`).

| Type chip | Stored `kind` | `yearly` | Notes |
|---|---|---|---|
| Anniversary | `anniversary` | true (fixed) | the year matters ("5 years") |
| Birthday | `birthday` | true (fixed) | "Whose" means whose birthday it is; default my partner |
| Our day | `custom` | true (a `Switch` "Every year" can turn it off) | holidays and traditions the couple chooses |
| Countdown | `countdown` | false | a one-off thing to look forward to |
| Visit | `visit` | false | "next time together"; pinned first in the strip while apart mode is on |

Title 1 to 60 chars; the day may be in the past for yearly types and must be today or later for one-off types.

**Key date detail** `/countdowns/:dateId`: the big count; the date line; `Section` "Getting ready" (prep
checklist, 4.9); `Section` "A note for the day" (hidden slot, 4.9, inside `PartnerGate`); `ThreadButton` and
`ReactionRow` on `dateRef`; footer "Edit"; overflow: Remove (`confirmDialog` with `confirmLabel: 'Remove'`,
`danger: true`, then `removeKeyDate` and a toast with Undo → `restoreKeyDate`).

### 3.7 Settings `/settings`

1. `Card` **"How reminders work here"** with the plain statement from 6.2 (the limit is stated, not hidden).
2. Default reminder for new timed events: `Chip`s None · 10 min · 30 min · 1 hour · 1 day
   (`useMySetting('us-calendar.defaultRemind', 60)`; `null` = None).
3. Heads-up before key dates: multi-select `Chip`s 30 · 14 · 7 · 3 · 1 days
   (`useSpaceSetting('us-calendar.headsUp', [7, 1])`).
4. Week starts on: `SegmentedControl` Sunday | Monday (Together profile `weekStartsOn`).
5. Apart mode: `Switch` (profile `apartMode`), with both members' place labels and zones shown read-only and a
   `TextField` for my own place label.
6. Recently removed: events, changed-day cancellations and ideas from the last 30 days with "Put it back"
   (`useRecentlyRemoved`, `restore`), and key dates (`useKeyDates({ includeRemoved: true })`, `restoreKeyDate`).

### 3.8 Home widget (`Widget.tsx`, light)

Up to three lines, first match per line, tapping opens the linked path:

1. An open banner item, in banner order: "Today: {key date}" · "A note is waiting in {title}" · "How was
   {title}?"
2. The next occurrence that has not ended, within 7 days: "Today 7 pm · Dinner at Luca's" / "Sat · Picnic".
   Otherwise "Nothing on this week".
3. The nearest countdown: "12 days to Lisbon".

The widget imports only `model.ts`, `logic/*` and `data/runner.ts`. It mounts the reminder runner (4.11), which
is the only thing in it that writes.

---

## 4. Rules and mechanics

Constants (`model.ts`):

| Name | Value | Name | Value |
|---|---|---|---|
| `TITLE_MAX` | 80 | `PLACE_MAX` | 80 |
| `NOTES_MAX` | 2000 | `SPAN_MAX_DAYS` | 60 |
| `REMIND_MAX` | 3 | `DEFAULT_DURATION_MIN` | 60 |
| `EXPAND_CAP` | 400 occurrences per event per query | `AGENDA_PAGE_DAYS` | 60 |
| `OUTCOME_WINDOW_DAYS` | 14 | `DIGEST_QUIET_MS` | 120 000 |
| `RUNNER_TICK_MS` | 60 000 | `ALLDAY_REMIND_CLOCK` | `'09:00'` |
| `SOMEDAY_MAX` | 200 | `PREP_MAX` | 12 items per key date |
| `SLOT_TEXT_MAX` | 500 | `DRAG_HOLD_MS` | 250 |
| `LEDGER_KEEP_DAYS` | 60 | `PURGE_DAYS` | 90 |

### 4.1 Events: time model and validation

- An event stores a **local day and a local clock time, never an instant**: `day`, optional `endDay`
  (inclusive), and for timed events `start`, optional `end` (both `'HH:mm'`) plus `tz`, the IANA zone those
  clock times are read in. All-day events have no clock and no zone: they belong to a date wherever you are.
- `tz` is set when a timed event is created or its times are edited: the device zone
  (`Intl.DateTimeFormat().resolvedOptions().timeZone`), or the partner's profile zone if "Whose clock" says so.
- The grid and lists always place an event on its own stored day and show its own stored clock time. A 7 pm
  dinner stays at 7 pm through daylight-saving changes and for a viewer in another zone (who also gets the
  apart line, 4.10).
- Instants are derived only when needed (reminders, "has it ended", the apart line), per occurrence, with the
  pure `zonedToInstant(day, clock, tz)`: take `guess = Date.UTC(y, m, d, h, min)`, compute the zone's offset
  at `guess` with `Intl.DateTimeFormat(..., { timeZone: tz }).formatToParts`, subtract it, recompute the offset
  at the result and subtract that instead if it differs. Ordinary clock times round-trip exactly. A time that a
  daylight-saving change skips or repeats resolves to one of the two instants around it, at most an hour apart;
  which one depends on the zone, and that is fine because both phones compute the same answer.
  - Timed: `startAt = zonedToInstant(day, start, tz)`. `endAt = zonedToInstant(endDay, end, tz)` when `end` is
    set; otherwise `startAt + 60 min` for a same-day event, or the midnight after `endDay` in `tz`.
  - All-day: `startAt` = midnight starting `day` and `endAt` = midnight after `endDay`, in the viewer's zone.
  - `ended = now() >= endAt`. `running = startAt <= now() < endAt`.
- Defaults for a new event: ownership Ours; timed; `start` = the next full hour (at most 22:00) when the day is
  today, else 19:00; no end; reminders = my default (3.7) for timed, none for all-day.
- Validation (the save button is disabled with a one-line reason under the offending field):
  title required; `endDay >= day`; span at most `SPAN_MAX_DAYS`; on the same day `end > start`; if the user
  picks an `end` earlier than `start` with no end day, the editor sets `endDay = day + 1` and shows "ends the
  next day"; repeat `until >= day`; at most `REMIND_MAX` reminders.
- Turning All day on removes `start`, `end`, `tz` and maps reminders (any offset under 1440 becomes 0,
  duplicates dropped). Turning it off sets `start` to the default and reminders to my default.
- Ownership is stored as `Who`. With no partner yet the chips offer Mine and Ours.

### 4.2 Occurrences, exceptions and the month layout

Nothing is materialised: repeating events are expanded on read by the pure
`expand(events, exceptions, from, to, viewerTz): Occ[]`.

- Invariant: for a repeating event `repeat.mode === 'schedule'`, `repeat.anchor === day`, and `day` is itself
  an occurrence. `normalizeSeries(day, rule)` enforces it at save time: `first =
  firstOccurrence(rule, day)` (plan kit); store `day = first`, `repeat.anchor = first`, and move `endDay` to keep
  the span. `null` (nothing before `until`) is a validation error: "That ends before the first one."
- `span = diffDays(endDay ?? day, day)`.
- One-off event: one occurrence, included when `[day, endDay]` intersects `[from, to]`.
- Series: candidate days = `occurrencesBetween(rule, addDays(from, -span), to, EXPAND_CAP)` plus the `occDay`
  of every live exception of that event whose `patch.day` moves it into the range. A candidate is kept only if
  it is a real occurrence (`occurrencesBetween(rule, d, d).length === 1`); **exceptions pointing at a day the
  rule no longer produces are ignored** (they can be left behind by an offline race, 4.4).
- For each candidate: skip when its exception has `cancelled`; otherwise overlay `exception.patch` on the
  event's fields. In a patch, an absent key inherits, and `''` or `[]` means "explicitly empty for this day".
  The occurrence's `day` is `patch.day ?? occDay` and its `endDay` is `patch.endDay ?? addDays(day, span)`.
- A moved occurrence may land on any day, including one that already has another occurrence.
- Yearly rules anchored on 29 February fall on 28 February in other years (plan kit `clampMonthDay`).
- Sort (`compareOcc`): day; all-day and multi-day before timed; start clock; title (`localeCompare`); key.
- `Occ.key` is `eventId` for a one-off and `eventId + '.' + occDay` for a series occurrence. `occDay` is
  always the *original* rule day, so a moved occurrence keeps its key, thread and reactions.

Month layout (`layoutMonth(occs, gridStart): Cell[42]`, pure):

- Single-day occurrences become dots in `compareOcc` order: up to 3, or 2 plus an overflow count.
- Multi-day occurrences become bar segments, laid out per week row: sort by start day, then longer first, then
  key; give each the lowest free lane among 2; one that does not fit adds 1 to the overflow count of every
  cell it covers. A segment is rounded where the occurrence really starts or ends and square where it
  continues past the row edge.
- Bar colour and pattern follow ownership (mine solid, yours outlined, ours two-tone), like dots.
- A cell's accessible label lists counts, not colours: "Friday 13 June, 2 plans, Sam's birthday".

### 4.3 Quick add

`QuickAddBar mode="event" onAdd={results => …}` with context `{ today, me, partner, mode: 'event',
weekStartsOn }`. For each `QuickAddResult`:

| Parsed | Becomes |
|---|---|
| `listHint` equal to `someday` (typed `#someday`) | a Someday idea titled `title`; any day or time token is dropped |
| `day` | the event day. Absent: the selected day in Month view, today in Agenda view |
| `time` | a timed event starting then (`tz` = device zone), no end. Absent: an all-day event |
| `repeat` (schedule mode) | the event's rule, passed through `normalizeSeries`. An `after-done` rule is ignored |
| `who` | ownership. Absent: Ours |
| `note` | `notes` |
| `title` empty after trimming | nothing is added; the bar keeps the text and shakes once |

Kind is always Plain from quick add. Reminders use the defaults in 4.1. After adding, a toast names the result
("On the calendar · Fri 13 June, 7 pm") with an "Edit" action that opens the editor on it. Several results
(comma or newline separated) are all added, with one toast: "3 things on the calendar".

`suggest(prefix)` (prefix of 2 or more characters, case-insensitive start-of-word match, at most 5): live
Someday ideas first (hint "from Someday"; choosing one schedules that idea on the parsed or selected day, as in
4.5), then distinct titles of events from the last 180 days (hint "again").

### 4.4 Creating, editing and deleting

- **Create**: `db.add('us-calendar.events', data)` (scheduling an idea is one `db.batch`, 4.5). Then the stats-only `moment('calendar.planned', …)` (7).
- **Edit a one-off**: `db.merge` with only the fields that differ from what the editor loaded. A cleared
  optional field is merged as `null`. Two partners changing different fields both win; the same field is last
  write wins.
- **Edit a series** asks first, in a `Sheet`: "Change which?" → **Just this one · Sat 14 June** / **Every
  one**.
  - A series that has occurrences before today words the second choice **Every one from now on** for a change of
    Day or Repeats, because the past is kept (below).
  - *Just this one*: `db.merge('us-calendar.exceptions', eventId + '.' + occDay, { v: 1, eventId, occDay,
    patch: { …changed fields } })`. Patchable fields: `title`, `emoji`, `kind`, `who`, `allDay`, `day`,
    `endDay`, `start`, `end`, `tz`, `place`, `notes`, `remind`, `remindWho`. The Repeats field is hidden. If a
    patch ends up equal to the series values for every key, the editor merges those keys as `null` instead
    (back to inheriting). If the exception in the local copy has `deletedAt` (an earlier reset), `patchOcc` uses
    `db.set` with a fresh document instead: a merge would leave it deleted, or bring its old changes back.
  - *Every one*: the form shows the series' own fields, with the Day field showing the opened occurrence's day
    so the context makes sense. On save:
    - fields other than Day and Repeats: `db.merge` on the event. Existing one-day changes keep their own
      overrides;
    - Day changed from `occDay` to `newDay` (`delta = diffDays(newDay, occDay)`): shift `day` and `endDay` by
      `delta` and replace the rule with `shiftRule(rule, delta, newDay)`: `anchor + delta`; each weekday
      `(w + delta) mod 7`, sorted and unique; a numeric `monthDay` becomes `newDay`'s day of month; `'last'`
      stays `'last'` only if `newDay` is the last day of its month; `until` unchanged;
    - Repeats changed: store the new rule through `normalizeSeries`;
    - Repeats set to Never: the event becomes a one-off on the opened occurrence's day (after any shift);
    - **pattern change** = `day`, the rule's `every`, `unit`, `weekdays` or `monthDay` change, or the repeat is
      removed. Changing only `until` is not one. What has already happened must stay on its day, with its
      thread, its "it happened" and its keepsake, so `planPatternChange(event, exceptions, change, today)`
      decides:
      - *no occurrence before today*: change the event in place;
      - *some occurrences before today*: split. `cut` = the first rule day ≥ today. In one `db.batch`: the old
        event gets `repeat.until = addDays(cut, -1)`; a **new** event (fresh id, the old one's fields and the
        form's changes, no `fromSomeday`, no outcome fields) starts at `cut + delta` with the changed rule
        through `normalizeSeries`. Set to Never: the new event is a one-off on the opened occurrence's shifted
        day, or on `cut + delta` when that one is past. Then open the new event. The split does not call
        `moment('calendar.planned')`. If there is no `cut` (the series is over), change nothing but the
        non-pattern fields and say "This one has finished. Duplicate it to start again.";
      - in both cases the live exceptions with `occDay >= cut` (all of them when changing in place) are
        soft-deleted in the same batch, after `confirmDialog` when there are any: title "Change every one from
        now on?", body "This resets {n} one-day changes that are still to come.", `confirmLabel: 'Change them'`.
- **Add a repeat to a one-off**: merge `repeat` (anchor = `day`).
- **Delete** asks the scope for a series: **Just this one** → merge `{ cancelled: true }` into the exception
  doc; **This and all later ones** → merge `repeat.until = addDays(occDay, -1)` (if `occDay === day`, same as
  Every one); **Every one** and one-offs → `softDelete('us-calendar.events', id, me.id)`. A toast offers Undo for 6 s
  (`restore`, or merging `cancelled: null`, or restoring the previous `until`).
- Deleting an event whose `fromSomeday` is set merges `scheduledAs: null` into that idea, so it returns to the
  tray. Independently, the tray treats an idea whose `scheduledAs` event is missing or soft-deleted as live.
- Deleting calls `unkeep(occRef)` for a keepsake this module made from it (4.6, 4.7).
- **Duplicate**: opens `/new` prefilled with the title, kind, ownership, times, place and notes of the source,
  on the same day, with no repeat, no origin and no outcome.
- Past events and occurrences stay fully editable.
- An offline "just this one" edit can cross a partner's pattern reset. The stale exception is then ignored by
  `expand` and never shown; a daily sweep (4.13) soft-deletes exceptions that have pointed at a non-occurrence
  for more than 7 days.

### 4.5 Someday tray

- An idea is a document with a `pos` position key. New ideas go to the top (`keyBetween(null, firstPos)`);
  reordering writes one `pos` (`keyBetween(prev, next)`).
- **Scheduling** (drag, "Pick a day", a quick-add suggestion, or the editor arriving with `someday=`): the
  editor is prefilled with the idea's title, emoji, note (as notes), ownership if set, and origin. On save the
  new event stores `fromSomeday: ideaId` and `from: idea.from` (if any), and the idea is merged with
  `scheduledAs: eventId, scheduledOn: day`, both in one `db.batch`. The idea leaves the tray and appears under "Made it onto the
  calendar".
- Two partners scheduling the same idea at the same moment produce two events; the later `scheduledAs` wins on
  the idea. Accepted: both events are visible and either can be deleted.
- **Move to Someday** (one-off events only): creates an idea from the event (title, emoji, notes as note,
  `from`) at the top of the tray, then soft-deletes the event. If the event came from an idea
  (`fromSomeday`), that idea is revived instead of creating a second one.
- Drag and drop uses `@dnd-kit/core` with a pointer sensor activation delay of `DRAG_HOLD_MS` and a 6 px
  tolerance, so scrolling the panel never starts a drag. Month cells are droppables; the hovered cell shows a
  glow and its date in a floating label above the finger. Dropping outside a cell cancels.
- Removing an idea is a soft delete (30-day drawer).
- The boundary with Wishes: this tray holds *plans without a date*. Wishes' Someday list holds dreams; it can
  send one here with the `new-event` handoff and no day.

### 4.6 Date night

- Choosing kind Date night sets ownership to Ours.
- After an occurrence has `ended` and for `OUTCOME_WINDOW_DAYS` afterwards, both partners see a card on Home
  and on the event: **"Did {title} happen?"** with **Yes, it did** and **Not this time**, and a text link
  "We moved it" (opens the editor on that occurrence, scope Just this one for a series; saving a new day
  clears the outcome).
- State (`OccState`, 5.1) is stored on the event for a one-off and on the exception doc for a series
  occurrence, through `patchOccState(occ, patch)`.
  - **Yes, it did** → merge `outcome.yes[me] = now()` and `outcome.no = null`.
  - **Not this time** → merge `outcome.no = { by: me, at: now() }`. Offered only while nobody has said yes.
  - Once anyone has said yes, the other partner's card reads "{name} says {title} happened" with one button,
    **It did!**, which adds their own yes. One yes is enough for everything below; the plan is never held
    hostage by the second answer.
- `happened = outcome.yes has at least one member`. On the phone that writes the first yes:
  `keep({ day: occ.day, kind: 'date', title: occ.title, by: 'both', source: occRef })`, merge
  `happenedAt: now()`, `celebrate('stars')`, then a `Sheet`: "Save it to Driftwood with a photo?" →
  **Add a memory** (handoff `new-memory` with `{ title, day: occ.day, from: occRef }`, then merge
  `memorySentAt`) / **Maybe later**. The memory button is hidden unless `canHandoff('us-memories')`; the
  event keeps a quiet "Add a memory" button until `memorySentAt` is set.
- After a no, the card disappears for both and the event shows a `Badge` "Didn't happen this time". A one-off
  also shows "Find it a new day" (opens the editor; saving a new day clears the outcome).
- "It didn't happen after all" in the event's overflow menu (shown when `happened`) merges `outcome: null,
  happenedAt: null` and calls `unkeep(occRef)`.
- After the window the card simply stops appearing. Nothing is marked missed and nothing is counted.
- This module grants no reward for a date night (7).

### 4.7 Trip

- Choosing kind Trip turns All day on and reveals the end day (the user may turn All day off again).
- Before and during: the event shows a trip card with "Starts in {n} days" / "Day {i} of {m}" and **Start a
  packing list**: a `Sheet` listing the starter items (6.4) as pre-ticked checkboxes plus an "Add your own"
  field, then `handoff({ to: 'us-lists', action: 'add-items', draft: { listKind: 'packing', items, from:
  eventRef } })` and merge `packingSentAt: now()`. Afterwards the button reads "Open Lists"
  (`nav.open('us-lists')`). Hidden unless `canHandoff('us-lists')`.
- **Trip keepsake**: once a trip occurrence has `ended`, the first phone to notice (the runner, 4.13) calls
  `keep({ day: occ.day, kind: 'trip', title: occ.title, by: occ.who, source: occRef })` and merges
  `keptAt: now()`. `keep` is idempotent per source, so two phones doing it is harmless.
- For `OUTCOME_WINDOW_DAYS` after the end, Home shows "Back from {title}?" with **Add a memory** (the
  `new-memory` handoff, then `memorySentAt`) and a close button (merges `dismissed[me] = true`).

### 4.8 Surprise events

Built last; the first thing to cut (11.5). A surprise is a one-off, non-repeating event.

- **Planning**: with "Make it a surprise" on, the editor splits in two.
  (Why a private document and not a sealed envelope: the planner keeps editing the plan and ticking its steps, and
  the public half has to live on the calendar as an ordinary event.)
  - *The real plan* (private): title, kind, real start and end, place, notes, up to 12 private checklist
    steps, origin.
  - *What {name} sees* (public), with a live preview of the placeholder row: the day; **Keep free**: "These
    hours" (a start and end, prefilled from the real times, which the planner may widen) or "The whole day";
    **Dress** (optional, 0 to 40 chars, with chips from 6.5); **Hint** (optional, 0 to 60 chars).
- **Writes on save**, in this order:
  1. `db.set('us-calendar.surprises', eventId, plan, { private: true })` with a fresh `eventId = newId()`.
  2. `db.set('us-calendar.events', eventId, publicDoc)` where `publicDoc` has `title: ''`, `kind: 'plain'`,
     `who: 'both'`, the day, `allDay` true for "the whole day" or the keep-free `start` / `end` / `tz`, the
     chosen reminders, and `surprise: { by: me, keep, dress?, hint? }`. It never contains the real title,
     place, notes, kind or origin.
  Later plan edits go through `writePlan(eventId, patch)`, which merges only after `db.get` confirms the
  private doc exists and is private, so a merge can never create a shared copy.
- **The partner sees**: a ribbon-knot marker in the grid; a row and a detail card reading **"Something's
  planned"** · "keep 7 to 10 pm free" or "keep the day free" · "dress: cozy" · the hint in quotes · "from
  {name}". They can react and open the thread. Edit, Delete, Duplicate, Move to Someday and Share are not
  offered to them.
- **The planner sees**: the real title with a 🤫 `Badge` "Only you can see the details", the private plan and
  steps, a collapsed preview "What {name} sees", and the button **Reveal now**. On the day, Home shows the
  planner a banner "Today's the surprise. Reveal whenever you're ready."
- **Reveal** is always the planner's explicit action (a strict seal). It is one offline-safe merge on the
  event: `{ title, kind, emoji, place, notes, allDay, start, end, tz, from, surprise: { revealedAt: now() } }` taken
  from the private plan, with `null` for `start`, `end` or `tz` when the plan has none, so no keep-free hours are
  left behind (`day` and `endDay` were public all along). The private steps stay private. Then a gift notification and a feed moment (7).
  After the reveal the event is an ordinary event that both can edit; kind behaviours (4.6, 4.7) start from
  here.
- On the partner's phone, the first view after `revealedAt` plays the unwrap (8) and merges
  `surprise.seenAt = now()`.
- An unrevealed surprise never asks "did it happen?" and never makes a keepsake. If the planner never reveals
  it, nothing breaks: after the day has passed the planner alone sees "Reveal it for the scrapbook?".
- Deleting (planner only): `softDelete` the event and `db.del` the private doc. The partner's digest line is
  "Plans changed for Sat 14 June. That time is yours again."
- Honour system: the public doc is an ordinary shared document. The UI never lets the non-planner change it.

### 4.9 Countdown Shelf: key dates, milestones, prep and the hidden note

- Key dates are `us-common-kit` data. This module is their editor: `useKeyDates()` (which already includes the
  together-since anniversary, 3.6), `saveKeyDate` (returns `''` when the input is invalid), `removeKeyDate`,
  `restoreKeyDate`, and the kit's `nextOccurrence(keyDate, today)` (imported as `nextKeyDate`, since the plan
  kit exports a function of the same name).
- A key date appears in the strip, the shelf, the month grid (★) and the agenda on its next occurrence day and,
  for yearly dates, on every anniversary of it inside the visible range.
- **Day milestones** come only from `milestones(profile.togetherSince, from, to)`. They are shown (✦ in the
  grid, a row in the agenda and day panel, the next three on the shelf) and never stored, edited or rewarded
  here.
- **On the day**: Home shows the banner "Today: {title}" and, once per member per occurrence (remembered in
  `useMySetting('us-calendar.cheered', '')` as `dateId + '.' + occDay`), plays `celebrate('hearts')` for an
  anniversary, `'confetti'` for a birthday and `'stars'` otherwise.
- **Prep checklist** (a few shared to-dos per key date, `us-calendar.prep` docs with `t: 'item'`):
  - add (1 to 80 chars, at most `PREP_MAX` live items per date), tick, untick, remove (soft delete). Order is
    creation order.
  - Ticking merges `doneFor: nextOccurrenceDay, doneBy: me`. An item counts as done only while `doneFor`
    equals the date's current next-occurrence day. So after a yearly date passes, its whole checklist reads as
    unticked again for next year, with no reset job.
  - **"Only I see this"**: a per-item toggle stored as `only: me`. Such an item is filtered out of every list
    and count on the other phone. It defaults to on when the key date is a birthday whose `who` is my partner.
    This is a courtesy filter on a shared document, not a security boundary.
- **Hidden note slot** (one per partner per occurrence of a key date):
  - Writing: text (1 to `SLOT_TEXT_MAX` chars) and an optional sticker from the common kit. **Tuck it in** →
    `sealEnvelope('us-calendar.slots', { to: partner.id, label: ('For ' + title) cut to 60, rule: { type:
    'on-day', day: occDay }, body: { text, sticker }, strength: 'courtesy', hideUntilOpenable: true, meta:
    { dateId, occ: occDay } })`, then `db.set('us-calendar.prep', slotId, {
    t: 'slot', dateId, occ: occDay, by: me, env: envelopeId })` with the deterministic `slotId` from 5.4.
  - The author sees "Your note is tucked in. It opens on {date}." with **Edit** (`editEnvelope`) and **Take it
    back** (`unsendEnvelope`, then delete the slot doc). Editing needs a connection; taking back
    works offline. If `unsendEnvelope` answers
    `'removed-after-open'`, say "{name} had already opened it."
  - The reader sees **nothing** before the day: slot docs with `by !== me` and `occ > day.today()` are dropped
    by the data hook before any component or count can use them, and `hideUntilOpenable` keeps the envelope out
    of the reader's `useEnvelopes`.
  - From the reader's local `occ` day onward (`canOpen(envelope, now(), day.today())`): the countdown card, the
    Home banner and the detail screen show an `EnvelopeCard look="letter"`. Tapping it opens the kit's
    `OpenEnvelopeSheet`, which handles the unseal and the "Let {name} know I opened it" choice; `renderBody`
    shows the note, with **Keep in Driftwood** (`keep({ kind: 'letter', day: occ, title: label, body: text cut to 500, by: author,
    source: slotRef })`).
  - Opened notes stay readable on the key date's detail under "Notes from past years".
  - If the key date's day or title is edited before it opens, the author's phone moves the note on the next
    runner tick while online (take it back and tuck the same text in for the new day, or `editEnvelope` plus a new
    slot doc; either way the text must never be lost if one step fails). If the key date is removed, unopened slots are taken
    back.

### 4.10 Apart mode

- The apart line is shown on a **timed** occurrence when profile `apartMode` is on and the two profile zones
  give different clock times at `startAt`, and also whenever my device zone differs from the event's `tz`.
- Text from `timeForBoth(startAt)`: "7 pm for you · 1 am for {name}". When `sameDay` is false the partner's
  part gains "(next day)" or "(day before)", decided by comparing the two local dates.
- The line appears in `OccRow`, event detail, reminder banners and the editor (as a live preview under the
  time fields).
- "Whose clock" in the editor sets `tz` to the chosen member's profile zone.
- All-day events, key dates and countdowns are dates, not instants, and never show the line.
- While apart mode is on, the nearest key date of kind `visit` is pinned first in the countdown strip.

### 4.11 Reminders and the change digest

**The honest limit.** There is no server clock job and no push yet. A reminder becomes an inbox item only when
a phone with the app open notices that its time has come; the phone can only write inbox items for the *other*
partner (`notify.partner`). So: my partner gets an inbox item for a reminder once **my** phone has been open at
or after its time (and the reverse), and each of us also gets a banner on our own phone when we open the app.
Settings says this plainly (6.2).

**Offsets.** Timed events: at start (0), 10 min, 30 min, 1 hour, 2 hours, 1 day, 1 week before (minutes: 0,
10, 30, 60, 120, 1440, 10080). All-day events: on the day, the day before, 2 days before, a week before
(0, 1440, 2880, 10080), each at `ALLDAY_REMIND_CLOCK` in the recipient's zone. Recipients are `remindWho ??
who`.

**Key-date heads-up.** Every key date gets a heads-up at 09:00 local on each day in the shared setting
`us-calendar.headsUp` (default 7 and 1 days before). Recipients: both partners, except a birthday whose `who`
is a single member, where only the *other* member is told.

**The runner** (`useReminderRunner()`, mounted by `App.tsx` and `Widget.tsx`; runs on mount, when the page
becomes visible, and every `RUNNER_TICK_MS`):

1. `occs = expand(events, exceptions, today - 1, today + 8, tz)`; for each, list `(offset, remindAt)`.
   Timed: `remindAt = startAt - offset * 60 000`. All-day: `zonedToInstant(addDays(day, -offset / 1440),
   '09:00', recipientZone)`.
2. A reminder is **due** while `remindAt <= now() < endAt`. One whose event has ended is never fired late.
3. Per occurrence and recipient, only the due reminder with the smallest offset fires; larger due offsets are
   written to the ledger as sent without notifying (no pile of stale reminders after a week away).
4. For each due reminder `R` and recipient `m`, the ledger id is `ledgerId(R, m)` (5.6):
   - `m` is me and the ledger doc is missing or has no `shown`: show `toast(line)` and add a Home banner;
     `db.merge(SENT, id, { at: now(), shown: true })`. If the doc already existed (my partner's phone told my
     inbox), skip the toast and only show the banner.
   - `m` is my partner and the ledger doc is missing: `notify.partner({ feature: 'us-calendar', kind: 'info',
     title: line, link, key: id })`, then `db.set(SENT, id, { at: now() })`.
5. Key-date heads-ups follow the same steps with their own ledger ids.
6. A banner stays until the occurrence starts (timed) or the day ends (all-day and key dates), or until closed
   (`db.merge(SENT, id, { closed: true })`).

Reminder lines state the time, never a relative gap that could be stale: "Today 7 pm: Dinner at Luca's",
"Tomorrow: Picnic", "Sat 14 June: Trip to the coast", "In 7 days: Sam's birthday". The Home banner adds a live
relative tag ("in 25 min", "now"). A surprise reminds the non-planner with the placeholder only: "Today 7 pm:
Something's planned".

**Change digest** (one collapsed inbox line per changed event; class Digest in the domain's table). After I
create, edit or delete, `queueDigest(occ.key, before, after)` remembers the snapshot from *before the first
change* and (re)starts a `DIGEST_QUIET_MS` timer for that key. When it fires, or when the page is hidden or
the feature unmounts, `describeChange(firstBefore, current)` runs and, if it returns a line,
`notify.partner({ feature: 'us-calendar', kind: 'info', title: line, link, key: 'us-calendar:chg:' + key })`.

`describeChange` (pure) returns the first matching line, or `null`:

| Change | Line |
|---|---|
| Created, ownership includes my partner | "{me} added {title} · {when}" |
| Created as a surprise | "{me} planned something for {day}" |
| Deleted or this occurrence cancelled | "{title} on {day} came off the calendar" |
| Day changed | "{title} moved to {when}" |
| Only the time changed | "{title} moved to {time}" |
| Place changed (non-empty) | "{title} is now at {place}" |
| Ownership changed to include my partner | "{me} put you on {title} · {when}" |
| Anything else (title, notes, emoji, reminders), or before equals after | `null` |

No digest is sent for an occurrence that has already ended, for a Mine-only event, for the private part of a
surprise, or while unpaired. Lines are capped at 60 characters by shortening `{title}` with an ellipsis.

### 4.12 Handoffs, refs and origin

- **Receiving `new-event`**: `App.tsx` calls `useHandoff('new-event')` on mount. With a draft it copies it
  into the editor's initial state, calls `done()` and goes to `/new` (replace). Mapping: `title` → title, cut
  from the kit's 120 characters to 80;
  `day` → Day (absent: the "Pick a day / Keep it in Someday" strip, 3.5); `kind`: `'date'` → Date night,
  `'trip'` → Trip (often without a day: Wishes sends those), anything else → Plain; `minutes` is read as a **duration**: `end = start + minutes`, capped
  at 23:55; `from` → stored on the event as `from` and shown as "Started as".
- The origin `UsRef` travels unchanged: idea → Someday → event → keepsake / memory handoff
  (`from: occRef`, whose own `from` Driftwood can follow). This is the domain's "one object travels" rule.
- **Sending**: `add-items` to Lists (4.7), `new-memory` to Driftwood (4.6, 4.7), `compose` to Chat (3.4). Each
  button is hidden while `canHandoff(to)` is false.
- **Refs made by this module**:

| Ref | `kind` | `id` | Opens |
|---|---|---|---|
| `eventRef(e)` | `event` | `eventId` | `/e/:eventId` |
| `occRef(o)` (series occurrence) | `occ` | `eventId + '.' + occDay` | `/e/:eventId/:occDay` |
| `dateRef(d)` | `date` | key date id | `/countdowns/:dateId` |
| `ideaRef(i)` | `idea` | idea id | `/someday` |
| `slotRef(s)` | `note` | slot doc id | `/countdowns/:dateId` |

  All of them are reached through the ref routes in 3 (`/event/:id` and so on). `occRef` of a one-off is its
  `eventRef`. `parseOccId(id)` splits an `occ` id by position (`occDay` is the
  last 10 characters, the event id is everything before the preceding dot), so it is safe whatever characters
  ids contain. Threads and reactions on a series belong to the single occurrence, because logistics are about
  "this Saturday".

### 4.13 Housekeeping (inside the runner, at most once per local day per member)

Guarded by `useMySetting('us-calendar.lastSweep', '')`. Each step touches at most 50 documents per run:

1. Trip keepsakes for ended trips (4.7) and re-sealing of slots whose key date moved (4.9).
2. Soft-delete exceptions that have pointed at a non-occurrence for more than 7 days (4.4).
3. `db.del` ledger docs older than `LEDGER_KEEP_DAYS` and soft-deleted events, exceptions, ideas and prep
   items older than `PURGE_DAYS`.

---

## 5. Data model

`LocalDay` is `'YYYY-MM-DD'`; `Clock` is `'HH:mm'` (24 h). All collections are small and loaded whole. No
channels, no presence, no compare-and-set.

### 5.1 `us-calendar.events` — shared, id = `newId()`

```ts
type EventKind = 'plain' | 'date' | 'trip';

interface CalEvent extends OccState {
  v: 1;
  title: string;                       // '' only for an unrevealed surprise
  kind: EventKind;
  who: Who;                            // MemberId | 'both'; never 'mine' / 'yours'
  emoji?: string;
  allDay: boolean;
  day: LocalDay;                       // first day; for a series also the rule anchor
  endDay?: LocalDay;                   // inclusive; absent = same day
  start?: Clock; end?: Clock;          // timed events only
  tz?: string;                         // IANA zone of start / end; timed events only
  place?: string; notes?: string;
  repeat?: Extract<RepeatRule, { mode: 'schedule' }>;   // anchor === day
  remind?: number[];                   // minutes before; at most 3; sorted ascending
  remindWho?: Who;                     // default: who
  from?: UsRef;                        // origin (handoff or Someday idea's origin)
  fromSomeday?: string;                // idea id this was scheduled from
  surprise?: {
    by: MemberId; keep: 'hours' | 'day'; dress?: string; hint?: string;
    revealedAt?: number; seenAt?: number;
  };
  packingSentAt?: number;
  deletedAt?: number;                  // soft delete (plan kit)
}

interface OccState {                   // per-occurrence state; on the event for a one-off
  outcome?: { yes?: Partial<Record<MemberId, number>>; no?: { by: MemberId; at: number } | null } | null;
  happenedAt?: number | null;          // set with the first yes
  keptAt?: number;                     // trip keepsake written
  memorySentAt?: number;
  dismissed?: Partial<Record<MemberId, true>>;   // back-from-a-trip card closed
}
```

About 0.3 to 1 KB each. Every field after creation is changed with `db.merge` of only the changed keys.

### 5.2 `us-calendar.exceptions` — shared, id = `{eventId}.{occDay}` (deterministic)

```ts
interface CalException extends OccState {
  v: 1; eventId: string; occDay: LocalDay;      // the original rule day
  cancelled?: true | null;
  patch?: Partial<Pick<CalEvent, 'title' | 'emoji' | 'kind' | 'who' | 'allDay' | 'day' | 'endDay' | 'start'
    | 'end' | 'tz' | 'place' | 'notes' | 'remind' | 'remindWho'>> | null;
  deletedAt?: number;
}
```

Always written with `db.merge` (it creates the doc if missing), so two phones changing the same occurrence
converge on one document with both sets of fields.

### 5.3 `us-calendar.someday` — shared, id = `newId()`

```ts
interface SomedayIdea {
  v: 1; title: string; emoji?: string; note?: string;   // note 0..280
  who?: Who; from?: UsRef; pos: string;                  // plan-kit position key
  addedBy: MemberId;
  scheduledAs?: string | null; scheduledOn?: LocalDay | null;
  deletedAt?: number;
}
```

### 5.4 `us-calendar.prep` — shared, two document types

```ts
interface PrepItem {                   // id = newId()
  v: 1; t: 'item'; dateId: string; text: string; by: MemberId;
  doneFor?: LocalDay | null; doneBy?: MemberId | null;
  only?: MemberId | null;              // courtesy filter: shown to this member only
  deletedAt?: number;
}
interface SlotIndex {                  // id = 's.' + dateId + '.' + occ + '.' + seatOf(by)
  v: 1; t: 'slot'; dateId: string; occ: LocalDay; by: MemberId; env: string;   // envelope id in .slots
}
```

`seatOf(member)` is `0` or `1`: the member's index among the Raft's member ids sorted ascending. The
deterministic id is what makes "one slot per partner per occurrence" true even from two devices.

### 5.5 `us-calendar.surprises` — **private** to the planner, id = the event id

```ts
interface SurprisePlan {
  v: 1; title: string; kind: EventKind;
  emoji?: string; allDay: boolean; tz?: string;   // the real times. The day lives on the public event
  start?: Clock; end?: Clock; place?: string; notes?: string; from?: UsRef;
  steps?: { id: string; text: string; done: boolean }[];   // at most 12; one author, so an array is safe
}
```

Created only with `db.set(..., { private: true })`; patched only through `writePlan` (4.8). Never revealed
with `db.reveal`: revealing copies the chosen fields into the shared event instead.

### 5.6 `us-calendar.slots` and `us-calendar.sent`

- `us-calendar.slots`: owned by the seal kit's envelope functions (`sealEnvelope`, `useEnvelopes`,
  `editEnvelope`, `unsendEnvelope`, `OpenEnvelopeSheet`). Body type `{ text: string; sticker?: string }`. This module never writes these
  documents itself.
- `us-calendar.sent` — shared ledger, deterministic ids:
  - event reminder: `r.{eventId}.{occDay | '0'}.{offset}.{seat}`
  - key-date heads-up: `k.{dateId}.{occDay}.{daysBefore}.{seat}`
  - hidden-note gift notice: `n.{slotDocId}`

  ```ts
  interface SentMark { at: number; shown?: true; closed?: true }
  ```

  `newId()` is 18 characters, so every id here is far below the 80-character limit. A ledger id is also
  used as the notification key.

### 5.7 Write table, settings, shared contracts

| Write | Operation |
|---|---|
| Create event, idea, prep item | `db.add` |
| Schedule an idea; split a series (4.4) | one `db.batch` |
| Edit any field | `db.merge` with changed keys only (`null` clears) |
| Occurrence change, cancel, outcome on a series | `db.merge` on the deterministic exception id; `db.set` of a fresh doc when it was soft-deleted |
| Soft delete / restore | plan kit `softDelete` / `restore` |
| Surprise plan | `db.set(..., { private: true })`, then guarded `db.merge` |
| Reveal a surprise | one `db.merge` on the event |
| Slot index, ledger marks | `db.set` / `db.merge` on deterministic ids |
| Purges | `db.del` |

Settings: `useMySetting('us-calendar.view', 'month')`, `('us-calendar.defaultRemind', 60)`,
`('us-calendar.cheered', '')`, `('us-calendar.lastSweep', '')`; `useSpaceSetting('us-calendar.headsUp',
[7, 1])`. Profile fields used (owned by the common kit): `togetherSince`, `apartMode`, `places`,
`weekStartsOn`.

Kit data this module causes to be written: key dates and the Together profile (common kit), keepsakes, thread
comments and reactions on this module's refs, handoff drafts.

**Declared read contract** (other `us-` modules may read, never write): `us-calendar.events` and
`us-calendar.exceptions` with the shapes above. In particular an event or exception with `from` set and
`happenedAt` set means "the thing this came from happened on `day`"; the originating module may mark its own
object done and reward it under its own idempotency key. The Almanac may count events and `happenedAt` marks.

---

## 6. Content needed

This module ships no question banks or levels. Its content is copy and four small lists, all freshly written
and kept in `content/`.

### 6.1 Tone

A calm, capable host. Plain words for the tool parts, a little sea air at the edges. Never "overdue",
"missed", "forgot", "late", "you haven't" or a count of anything left undone. Say "plan" or the title, not
"appointment". Use the partner's display name. The word "shell" is never used (it is the currency).

### 6.2 Line sets (`content/copy.ts`)

| Set | Quantity | Examples |
|---|---|---|
| Quick-add placeholders | 6 | "fri 7pm dinner @us" · "sat picnic" · "tue 9:30 dentist @me" · "bins every thu" · "tomorrow 8pm film night" · "weekend away #someday" |
| Float-day lines (empty day) | 8 | "Nothing on. A proper float day." · "Wide open water." · "Free as a tide pool at noon." · "Nothing planned. Suspiciously peaceful." · "An unclaimed day. Finders keepers." |
| Added toasts | 4 | "On the calendar · {when}" · "Pencilled in · {when}" · "{n} things on the calendar" |
| Did-it-happen prompts | 6 | "Did {title} happen?" · "How did {title} go?" · "{name} says {title} happened" · after yes: "Lovely. It's in the scrapbook." |
| Trip lines | 6 | "Starts in {n} days" · "Day {i} of {m}" · "Back from {title}?" · "Last day. Soak it up." |
| Surprise placeholder | 5 | "Something's planned" · "keep {from} to {to} free" · "keep the day free" · "dress: {dress}" · "from {name}" |
| Surprise planner lines | 5 | "Only you can see the details" · "Today's the surprise. Reveal whenever you're ready." · "Reveal it for the scrapbook?" |
| Countdown values | 5 | "{n} days" · "Tomorrow" · "Today" · "{n} days ago" · "turning {n}" |
| Hidden note lines | 6 | "Tuck a note in for the day" · "Your note is tucked in. It opens on {date}." · "{name} tucked something in here for today." · "Notes from past years" |
| Digest and reminder lines | as tabled in 4.11 | — |
| Offline, empty and error states | as listed in section 3 | — |

The Settings statement, verbatim intent (wording may be polished, the facts may not be softened):

> **How reminders work here.** Otter Half can't ring your phone yet. A reminder turns up in your inbox once
> either of you has the app open at or after its time, and as a banner on this screen. For anything you truly
> can't miss, set a phone alarm as well.

### 6.3 Someday starter ideas (`content/ideas.ts`) — 24 lines

Structure: `{ title: string; emoji: string }`. Low-cost, PG, no assumptions about money, drinking, ability or
living together; a mix of at-home, outdoors and apart-friendly. Six random ones are offered in the empty tray.

Examples: "Sunrise somewhere, with a flask" 🌅 · "Cook something neither of us can pronounce" 🍲 · "A
no-phones afternoon" 📵 · "Take the long way home" 🚶 · "Breakfast for dinner" 🥞 · "Build a blanket fort,
properly" 🏰 · "A day out with no plan" 🧭 · "Teach each other one thing" 🎓 · "Same film, two sofas, one
call" 🎬 · "Stargazing with too many snacks" ✨

### 6.4 Trip packing starters (`content/packing.ts`) — 14 lines

Structure: `string[]`, generic essentials only (the Lists module owns real packing templates). All pre-ticked
in the sheet; the user unticks what does not apply.

Examples: "Chargers" · "Toothbrushes" · "Tickets and bookings" · "Keys" · "Any medication" · "Something
warm" · "Snacks for the way" · "A book or a game" · "Water bottles" · "Comfy shoes"

### 6.5 Surprise dress chips and hint placeholders (`content/surprise.ts`)

- Dress chips, 8: "cozy" · "comfy shoes" · "a bit fancy" · "warm layers" · "swim things" · "come hungry" ·
  "clothes that can get messy" · "whatever you like".
- Hint placeholders, 8 (rotating in the Hint field): "you'll want your camera" · "eat a light lunch" · "it
  involves wheels" · "bring your singing voice" · "no shoes required" · "think small and loud".

### 6.6 Key date presets (`content/dates.ts`)

Per type chip: a default emoji and 3 or 4 title suggestions shown as chips under the Title field.

| Type | Emoji | Suggestions |
|---|---|---|
| Anniversary | 🦦 | "Our anniversary" · "First date" · "The day we met" · "Moving-in day" |
| Birthday | 🎂 | "{name}'s birthday" · "My birthday" |
| Our day | 🎏 | "Our winter feast" · "Pancake day" · "First swim of the year" · "The big family lunch" |
| Countdown | ⏳ | "The trip" · "Concert night" · "Moving day" · "Last day of term" |
| Visit | 🧳 | "Next time together" · "{name} arrives" · "I arrive" |

No holiday names, religious or national, are suggested or pre-filled anywhere.

---

## 7. Rewards, notifications, activity-feed moments, stats

**Rewards: none.** Adding or completing things on a calendar is never paid. Day milestones are rewarded by the
Almanac (`milestone.reached`) and completed dates by the module that owns the date (`date.done`), using the
read contract in 5.7. This module never calls `rewards` or `activity` directly.

| Event | Call | Row in the kit's table | Idempotency |
|---|---|---|---|
| Event created | `moment('calendar.planned', { about: eventRef, quiet: true })` | no reward, no feed; Raft counter `eventsPlanned` + 1 | per event ref |
| Date night first marked happened | `moment('calendar.date-kept', { about: occRef, quiet: true })` | no reward, no feed; Raft counter `dateNightsKept` + 1 | per occurrence ref |
| Surprise revealed | `moment('calendar.surprise-revealed', { about: eventRef })` | no reward; feed "Revealed a surprise" (never the title) | per event ref |

The kit's table also holds `event.added` and `event.surprise-revealed`, which pay. **Never call those**: they are
the same events under other names, and calling both would count and announce everything twice.

**Notifications** (`notify.partner`, always with a `key`; never sent while unpaired):

| Class (domain table) | `kind` | When | Title | Key |
|---|---|---|---|---|
| Digest | `info` | my change settles (4.11) | a `describeChange` line | `us-calendar:chg:{occKey}` |
| Digest | `info` | a reminder for my partner is due while my phone is open | a reminder line | the ledger id |
| Digest | `info` | a key-date heads-up for my partner is due | "In 7 days: {title}" / "Tomorrow: {title}" | the ledger id |
| Gift | `gift` | I reveal a surprise | "{me} revealed the surprise" | `us-calendar:reveal:{eventId}` |
| Gift | `gift` | the day of a key date arrives and my hidden note is in it (sent by my phone's runner) | "{me} tucked something into {title}" | `n.{slotDocId}`; sent once, guarded by the same ledger |

`notify.clear(key)` is called for a change or reminder key when its event is deleted. Nothing in this module
ever tells one partner what the other has not done.

**Stats.** Only the two Raft-wide counters above, through `moment()`. Nothing per person; no streaks.

---

## 8. Juice and delight

- **Month change**: the grid slides a third of its width and cross-fades (180 ms); `sfx.play('slide',
  { volume: 0.4 })`.
- **Adding**: the new dot drops into its cell with a small squash; `sfx.play('place')`, `haptics.light()`.
  On the partner's phone a synced new dot fades in with one soft ripple ring, no sound.
- **Someday drag**: the chip lifts, tilts 3 degrees and casts a deeper shadow (`haptics.medium()` on pick-up);
  the hovered cell glows like a tide pool; on drop `sfx.play('splash', { volume: 0.5 })`.
- **Today**: the today disc breathes once when the screen opens. On an empty today the day panel shows my
  `OtterAvatar` floating on its back.
- **Countdown cards**: the number ticks down with a flip the first time each day's value is seen
  (`sfx.play('flip')`). At "Today" both otters hold a tiny banner across the card and the card wiggles once.
- **Key date today**: the celebration in 4.9, once.
- **Date night yes**: `celebrate('stars')`, `sfx.play('success')`, and both otters bump noses on the card.
- **Trip**: the trip card shows my otter with a small suitcase; on the first day the suitcase pops open.
- **Surprise placeholder**: a wrapped parcel with a ribbon that gives a small wobble every few seconds.
  **Reveal**: the ribbon unties, the paper folds away and the real title writes itself in;
  `celebrate('hearts')`, `sfx.play('success')`, `haptics.success()`.
- **Hidden note**: the kit's envelope opening; this module adds `sfx.play('pop')` when the card first appears
  on the day.
- **Ticking a prep item**: a quick paw-print stamp; `sfx.play('tap')`.
- Everything goes through `@/core/fx`, so sound, haptics and reduced-motion preferences apply.

---

## 9. Accessibility and settings

- The month grid is a `role="grid"` of real buttons. Each has a full label ("Friday 13 June, 2 plans, Sam's
  birthday, selected"). Arrow keys move by day and week, Page Up / Down by month, Enter selects, Enter again
  adds.
- Ownership is never colour alone: dot and bar shapes differ (4.2), every row has a text ownership label for
  screen readers, and detail screens spell it out.
- Every gesture has a button: month swipe (previous / next), Someday drag ("Pick a day"), reorder ("Move to
  top").
- The Agenda view contains everything the grid shows, in plain rows; it is the recommended view at large text
  sizes. Text scales to 200% without clipping: grid cells then show a count instead of dots.
- Reduced motion (`useReducedMotion()`): month changes, dot drops, card flips, the reveal and all celebrations
  become 150 ms cross-fades with no particles.
- Native date and time inputs are used inside labelled fields, so the phone's own accessible pickers apply.
- The sticky quick-add bar and editor footer respect `useKeyboardInset()`.
- New synced changes are announced politely once per burst (`aria-live="polite"`: "Calendar updated").
- Touch targets are at least 44 px. Both themes; semantic tokens only; partner colours come from identity and
  are always paired with a shape or a name.
- Settings are listed in 3.7. Sound and haptics follow device preferences.

---

## 10. Acceptance checklist

1. Typing `fri 7pm dinner @us` in the quick-add bar creates a timed event on the coming Friday at 19:00, owned
   by both, with my default reminder; `sat picnic` creates an all-day event; `x #someday` creates an idea.
2. The month grid shows 42 cells, starts on the profile's week start, marks today, and draws mine / yours /
   ours with three different shapes; more than 3 single-day plans on a day show "+n". A 3-day event draws one
   joined bar across its cells (broken correctly at a week edge) and appears once in the agenda with "until …".
3. An event repeating every 2 weeks on Thursday appears on the right days across a month boundary and across
   a daylight-saving change still at its stored clock time.
4. "Just this one" changes a single occurrence's time and leaves the others alone; the occurrence keeps its
   thread after being moved to another day.
5. "Every one" with a changed day shifts a series that has not started yet. On a running series it moves only
   today's and later occurrences: past ones stay on their days with their threads and "it happened" marks. After
   the confirmation, one-day changes still to come are reset. Changing only "until" keeps them.
6. Delete offers the three scopes on a series; Undo within 6 s restores each; a removed event can be put back
   from Settings for 30 days.
7. **Two-phone scenario**: A adds "Dinner at Luca's" for Saturday 19:00, Ours. B sees the dot and the row
   within about a second, opens it and writes "I'll book" in the thread. A sees the thread count and the
   comment. A changes the time to 18:00; B's open detail screen updates, and B's inbox gets exactly one line
   "Dinner at Luca's moved to 6 pm" after the quiet period.
8. A and B edit different fields of the same event at the same time (A the place, B the notes): both changes
   survive on both phones.
9. Items 1, 4 and 6 work with the phone offline, show the will-sync icon, and reach the other phone after
   reconnecting.
10. A Someday idea can be dragged onto a day and can be scheduled with "Pick a day" without dragging; it then
    leaves the tray, and deleting the event returns it to the tray.
11. A handoff `new-event` with a title and no day opens the editor with the "Pick a day / Keep it in Someday"
    strip; with a day and `kind: 'date'` it opens prefilled as a date night; the origin shows as "Started as".
12. Adding a yearly birthday shows it in the strip with the right day count, on the grid with ★ every year,
    and as "Today" with one celebration on the day. No holiday exists unless the couple added it. With a
    together-since day set, one anniversary (not two) is on the shelf, the next three day milestones appear on the shelf and as ✦ on their days, and
    this module grants no reward for them.
13. Prep items sync between phones; an "Only I see this" item never appears on the other phone, including in
    the "2/5" pill; after a yearly date passes, its items read as unticked for the next occurrence.
14. A tucks a hidden note into B's birthday: B's phone shows no trace of it before the day (no card, no count,
    no banner); on the day B sees the envelope and can open it; A cannot tuck a second note for the same
    occurrence.
15. A date night that has ended asks both partners "Did it happen?"; A's yes creates one `date` keepsake and
    offers the memory handoff; B then sees "{A} says it happened"; after 14 days an unanswered card is gone
    with no trace.
16. A trip offers the packing-list handoff with the starter items, and after its last day produces exactly one
    `trip` keepsake even when both phones are open.
17. Reminders: with A's phone open at the reminder time, B's inbox gets one item and A sees a toast and a
    banner; reopening A's phone does not send a second item; a reminder for an event that has ended never
    fires. Settings shows the limit statement.
18. Surprise: A plans one; B's phone shows only "Something's planned", the keep-free window, the dress line
    and the hint, and the shared event document contains no real title, place or notes; after A taps Reveal, B
    sees the unwrap and the real plan, and gets one gift notification.
19. Apart mode with two different zones shows "7 pm for you · … for {name}" on timed events and nothing on
    all-day ones. On an unpaired Raft everything except notifications, the hidden note and surprises works,
    and those show `PartnerGate`.
20. Both themes render correctly at 360 px with no horizontal page scroll; no copy says "overdue", "missed" or
    "forgot"; `node scripts/check.mjs us-calendar` and `node scripts/play.mjs us-calendar` pass.

---

## 11. Build notes

### 11.1 Size and files

L, upper end: about 2,900 lines excluding tests. It stays under XL because recurrence math, quick add,
ordering and soft delete come from `us-plan-kit`, key dates, threads, refs and keepsakes from `us-common-kit`,
and envelopes from `us-seal-kit`.

```
feature.ts  App.tsx (routes, handoff intake, runner)  Widget.tsx  README.md  e2e.play.mjs
model.ts                      types, collection names, constants, refs, parseOccId, seatOf               170
logic/time.ts                 zonedToInstant, tzOffsetMs, instantsOf, addClock, formatWhen, formatRange   160
logic/expand.ts               expand, compareOcc, normalizeSeries, shiftRule, isOccurrence,
                              planPatternChange                                                          260
logic/month.ts                gridStart, layoutMonth (dots, lanes, overflow), cellLabel                   170
logic/agenda.ts               groupByDay, multi-day placement, paging                                      90
logic/quick.ts                fromQuickAdd (QuickAddResult → event or idea), suggest                      100
logic/change.ts               diffFields, describeChange                                                  110
logic/remind.ts               dueReminders, pickNearest, ledgerId, reminderLine, headsUps                 150
logic/outcome.ts              outcomeView (which card each member sees), tripPhase                         90
logic/shelf.ts                shelfCards (sort, pin, passed), prepProgress, visibleSlots                  120
data/store.ts                 create, patchEvent, patchOcc, patchOccState, remove (3 scopes), duplicate,
                              schedule idea, move to Someday                                              260
data/surprise.ts              plan, writePlan, reveal, remove                                             110
data/dates.ts                 key date save / remove wrappers, prep items, slot tuck / take back / open   160
data/runner.ts                useReminderRunner, digest queue, housekeeping                               200
data/hooks.ts                 useOccs(range), useOcc(id), useIdeas, usePrep(dateId), useBanners           150
screens/Home.tsx  EventDetail.tsx  EventEditor.tsx  Someday.tsx  Shelf.tsx  DateDetail.tsx
        DateEditor.tsx  Settings.tsx                                                                      780
ui/MonthGrid.tsx  DayPanel.tsx  AgendaList.tsx  OccRow.tsx  CountdownCard.tsx  BannerStack.tsx
   SomedayPanel.tsx  ScopeSheet.tsx  SurpriseCard.tsx  KindCards.tsx                                      560
content/copy.ts  ideas.ts  packing.ts  surprise.ts  dates.ts                                              150
```

### 11.2 Kit and platform behaviour this spec relies on

All confirmed in the kits' code; no fallbacks are needed.

| Owner | Behaviour |
|---|---|
| plan | `occurrencesBetween(rule, from, to, cap)` is inclusive at both ends and handles anchor, `until`, weekdays, month-day clamping and 29 February. `firstOccurrence(rule, from)` returns a day or `null` |
| plan | `parseQuickAdd` in mode `event` returns `day`, `time`, `repeat`, `who`, `note` and `listHint` |
| plan | `softDelete(coll, id, by)`, `restore(coll, id)`, `useRecentlyRemoved(coll)`. The kit's `diffDays(a, b)` is a − b, while the platform's `day.diff(a, b)` is b − a: use one of them throughout |
| common | `useKeyDates()` includes the synthesized anniversary; `nextOccurrence(keyDate, today)` → `{ day, inDays, turning? }`; key date titles are at most 60 characters |
| common | A ref opens `/<kind>/<id>` inside its module. `new-event`'s `minutes` is a duration |
| common | `keep` is idempotent per source: title at most 80, body at most 500. The three `calendar.*` moments exist and are once per ref |
| seal | `sealEnvelope` returns the envelope id; label at most 60; `hideUntilOpenable` and `meta` are supported; `editEnvelope` needs the server, `unsendEnvelope` is a plain write |
| platform | `notify.partner` with an existing key **replaces the item and makes it unread again**, so the ledger, not the key, is what prevents repeats |
| platform | There is no way to write an inbox item addressed to myself; banners and toasts cover it |
| platform | `TextField` passes `type="date"` and `type="time"` through |

### 11.3 Pure logic that must have unit tests

- `zonedToInstant`: a fixed-offset zone, a zone east and one west of UTC, midnight, a round trip through
  `Intl` for ordinary times, and for both daylight-saving transitions a result within one hour, the same whatever
  the device zone.
- `expand`: one-off inside, outside and straddling the range; weekly with weekdays; every 2 weeks; monthly on
  the 31st and on `last`; yearly on 29 February; `until`; multi-day occurrences that begin before the range;
  cancelled; patched fields including `''`; an occurrence moved into and out of the range; an orphan exception
  ignored; cap respected; stable sort.
- `normalizeSeries` and `shiftRule`: weekday wrap-around, month-day change, `last` kept and dropped, an interval
  longer than a year, `null` past `until`.
- `planPatternChange`: not started (in place), running (split at `cut`, past occurrences unchanged, only later
  exceptions reset), Never on a running series, a finished series.
- `layoutMonth`: dot overflow at 3 and 4; two overlapping spans take two lanes; a third overflows; a span
  crossing a week edge; ownership order.
- `fromQuickAdd`: every row of the table in 4.3. `suggest`: tray first, limit 5, case-insensitive.
- `describeChange`: every row of the table in 4.11, the 60-character cap, ended occurrences, Mine-only.
- `dueReminders` and `pickNearest`: before, inside and after the due window; several due offsets; all-day at
  09:00 in two zones; the birthday recipient rule; ledger ids stable and under 80 characters.
- `outcomeView`: nobody answered, my yes, their yes, a no, outside the 14-day window, unrevealed surprise.
- `shelfCards`, `prepProgress`, `visibleSlots`: sorting, the visit pin, passed and 30-day drop-off, `doneFor`
  across a yearly rollover, the "only" filter, slots hidden before the day.
- `parseOccId`, `seatOf`.

`e2e.play.mjs` covers checklist items 7 (with `shot()` of the grid and the thread), 10 through "Pick a day",
12, 13 and 14's "no trace before the day" check, plus one offline add using `a.context().setOffline(true)`.

### 11.4 Risks and notes

- **Kits land in parallel.** Build `model.ts` and everything in `logic/` with tests first; none of it needs a
  kit beyond types. Then `data/`, then screens.
- **The month grid at 360 px** is the tightest layout in the domain: 48 px cells with dots, two bar lanes and
  two corner marks. Look at the screenshots in both themes before anything else is polished.
- **Drag versus scroll** on a phone: rely on the dnd-kit activation delay and tolerance in 4.5 and test with
  touch emulation; the "Pick a day" path must always work, because the play script uses it.
- **Privacy of surprises** rests on two things: always creating the plan with `private: true`, and never
  writing a real field into the shared event before the reveal. The two-phone run asserts both.
- **Reminders are best-effort by design.** Do not disguise this; do not add timers that pretend otherwise.
- **Runner in the widget.** Keep its imports to `logic/` and `data/runner.ts` so the Home bundle stays small.
- **Clock and zone changes**: all "today" logic uses `day.today()`; all instants use `now()`. A traveller's
  all-day events stay on their dates.
- **Growth.** A busy couple adds a few hundred events a year. Whole-collection loads are fine for a decade;
  memoise `expand` per (range, collection identity).

### 11.5 v1 versus later

**v1, in build order.** Stop after any step and the module is still coherent; list anything cut in `README.md`.

1. Must-have core: month and agenda views, events (all-day, timed, multi-day), repeats with one-day changes
   and the three delete scopes, quick add, event detail with thread and reactions, soft delete and restore.
2. Someday tray: list, add, reorder, "Pick a day", then drag onto the grid.
3. Countdown Shelf: key dates, strip, shelf, day milestones, on-the-day banner.
4. Handoff intake (`new-event`) with origin, and the three outgoing handoffs.
5. Reminders, heads-ups and the change digest, with the Settings statement.
6. Date night outcome and trip behaviours with their keepsakes.
7. Prep checklist and the hidden note slot.
8. Apart line and "Whose clock".
9. Surprise events.
10. Home widget.

Cut order if time runs short: 9, then 8, then the drag gesture in 2 (keep "Pick a day"), then 7, then the
digest half of 5 (keep reminders).

**Later**

- Both-free finder from busy blocks and recurring shifts (designed for v1.1), with "busy" events that show a
  partner only a block.
- Week view; a year heat-strip for trips and dates.
- "This and all later ones" from a chosen future day for edits (v1 splits at today, and has it for deletes).
- An agenda-marker contract so dated to-dos, routines and bills from other modules appear here.
- Per-key-date reminder choices and per-member heads-up settings.
- Photo on an event; a template for "our usual" plans; a partner-proposed time ("how about 6 instead?") with a
  one-tap accept.
- Push delivery of reminders once `meta-push` exists, including a self-addressed reminder.
- Import and export of calendar files, and any external calendar sync (no third-party APIs in this app).

### Changes (critic pass, for anyone already building)

- **Changing the pattern of a running series splits it at today** (4.4). Shifting the whole series moved past
  occurrences, orphaned their "it happened" marks and keepsakes, and rewrote history. New: `planPatternChange`.
- **A reset exception must be written fresh, not merged** (4.4): `deletedAt: null` on the old document brings back
  its old patch or its `cancelled`.
- The common kit adds the anniversary by itself: no checkbox, no second key date (3.6, 4.9).
- Ref routes are `/event/:id`, `/occ/:id`, `/date/:id`, `/idea/:id`, `/note/:id`; `/r/:kind/:id` is gone (3, 4.12).
- `normalizeSeries` uses the plan kit's `firstOccurrence` and can fail (4.1, 4.2).
- `SurprisePlan` gains `allDay`, `tz`, `emoji`; surprise refs never carry the real title before the reveal (3.4, 5.5).
- Key dates can be put back (3.6, 3.7). The counter is `eventsPlanned`; never call `event.*` moments (7).
