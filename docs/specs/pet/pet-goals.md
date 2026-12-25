# Forage (`pet-goals`)

Kind: feature · Size: L · Priority 1 · Wave 1
Depends on: `pet-otter-kit`, `pet-cove-kit` (plus the platform, `@/core/*`)
Route: `/f/pet-goals` · Collections owned: `pet-goals.areas`, `pet-goals.routines`, `pet-goals.ribbons`

Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/pet/_overview.md`. Where this spec and the
`pet-cove-kit` spec disagree about a kit call or about how "due" and "rhythm" are computed, the kit spec wins.
Section 11.4 lists every kit behaviour this module relies on, so the builder can check them in one place.

Numbers here are starting values for tuning. Nothing in this module is medical or therapeutic advice.

---

## 1. Summary and fantasy

Sea otters forage: a short dive, something small brought up, cracked open on the chest. Forage is where each
partner keeps their own goals, habits and routines, and every tick is one small dive. Your otter surfaces with a
find, gets 5 Warmth, and a bead slides onto that goal's rhythm string. Every goal can carry a **tiny version**
for low-battery days, and the tiny version counts exactly the same.

For two people it matters because of what it does not do. Your list is yours. Your partner never sees it, never
sees what you left for another day, and cannot add to it. What they can get, if you choose it goal by goal, is
the happy end: a shell on the water when you finish, and a chance to leave a cheer that waits at the finish line.

---

## 2. Modes and two-player model

Forage is a **private single-player surface with an opt-in partner layer**. There are no turns and no realtime
traffic. Everything is asynchronous synced documents.

### 2.1 The share dial, per goal

Each goal has a three-step dial (the kit's `ShareDial`, category `goals`). The dial maps to the kit's item
fields like this:

| Dial step | `CareItem.share` | `CareItem.mode` | What the owner sees | What the partner sees |
|---|---|---|---|---|
| Just me (default) | `me` | `mine` | Everything | Nothing, anywhere, ever. The goal does not exist on their phone. |
| A shell when I finish | `sky` | `mine-flagged` | Everything | In kit and Holdfast Garden surfaces: an unnamed "quiet goal" with a generic shell icon. At the moment of completion a shell mark appears. No title, no icon, no schedule. |
| The title when I finish | `full` | `mine-flagged` | Everything | The goal's title and icon, and a mark when it is completed. If the couple opted goals into the feed, the kit posts the completion. |

Rules that hold at every step:

- The partner never sees a schedule, a due state, a "not today", a pause, the tiny flag, the anchor sentence,
  the area, the rhythm string or the rhythm score. Only completions exist for them.
- The partner can never create, edit, assign, pause, archive or tick the owner's goals. Forage has no screen
  that lists the partner's goals at all.
- On a flagged goal the partner may leave a **finish-line cheer** (composed in Holdfast Garden through the kit's
  `attachCheer`). Forage's job is the receiving end: the cheer is revealed on the owner's phone at the moment
  the goal is ticked, never before, and the owner is never told a cheer is waiting.
- Lowering the dial later applies from that moment on. What the partner already saw stays seen. The editor says
  so in one line.

### 2.2 Shared goals

Goals that belong to both partners (`owner: 'raft'`, modes `parallel`, `either`, `side-by-side`) are created and
edited in Holdfast Garden (`pet-holdfasts`). They appear in Forage's Today list because the kit's `useToday()`
returns both lanes. Forage lets you tick them and opens Holdfast Garden for anything else. If `pet-holdfasts`
is not installed, no such rows exist and Forage is unaffected.

### 2.3 When the partner is away, offline, or not paired yet

Nothing in Forage waits for a partner.

- **Partner offline or busy:** no difference. Ticks log care, Warmth arrives, the kit sets a Pearl half that
  waits with no expiry.
- **Not paired yet** (`usePartner() === null`): every screen works. The share dial is still shown with the
  helper line "Applies once your partner joins." The shared lane is empty.
- **I am offline:** Today, the editor, the ideas library and goal detail all work from the local cache. Ticks
  and edits are optimistic and queue. See section 4.12.
- **Two devices, same person:** all state is in documents and the route, so the second device converges within
  about a second.

### 2.4 Presence

Every Forage screen calls `useCovePresence()`. The partner's presence reads "in the Cove" and nothing finer.

---

## 3. Screens and flows

Route map (all inside `/f/pet-goals`):

| Path | Screen | In v1 |
|---|---|---|
| `/` | Today | yes |
| `/new` | Goal editor, new (accepts prefill query, section 3.9) | yes |
| `/goal/:id` | Goal detail | yes |
| `/goal/:id/edit` | Goal editor, edit | yes |
| `/ideas` | Ideas library (`?area=<areaId>`, `?low=1`) | yes |
| `/tucked` | Resting and tucked-away goals | yes |
| `/areas`, `/area/:areaId` | Areas (kelp patches) | v1.1 |
| `/routines`, `/routine/:id`, `/routine/:id/run` | Routines list, editor, guided run | v1.1 |
| `/settings` | Reminder and defaults | v1.1 |

Every screen renders the UI kit's `Screen` and is restorable from its URL.

### 3.1 Today (`/`)

Purpose: see what is on today's tide and tick it with one thumb.

Layout, top to bottom:

1. **Header.** `Screen title="Forage"`, subtitle is the local date ("Thursday 14 January"). Header actions:
   an ideas button (lightbulb icon, label "Goal ideas") and a "More" menu (Tucked away; in v1.1 also Areas,
   Routines, Settings).
2. **Catch strip.** My otter (`<Otter memberId={me.id} pose="float" size={72} animate />`) floating on its
   back with today's finds on its chest: one small find icon per care entry I logged today on a care item, at
   most 6 drawn, then "+N". Text beside it: "3 gathered today" (a count of what happened, never "3 of 7"). With
   zero entries the text is one rotating invitation from the copy pool (section 6.6).
3. **Note to self** (v1.1): the user's own reminder text as a dismissible card, section 4.11.
4. **Part-of-day groups**, in fixed order: Morning, Afternoon, Evening, Any time. A group is rendered only if
   it has rows. Each row is a `GoalRow` (below). Shared-lane rows sit in the same groups and carry a small
   two-fronds badge with the label "Ours".
5. **Set aside line.** If any goal was set aside for today: "2 set aside for today" with a caret. Expanded, it
   lists them with a "Bring back" button each.
6. **Whenever shelf.** Collapsed by default, title "Whenever you like (5)". Holds goals that are not on today's
   tide but can still be ticked: schedule `anytime`, plus my goals that are not due today, each with a quiet
   cue such as "back Thursday" or "done for this week" (section 4.3).
7. **Add button.** `Fab` bottom right, label "Add a goal". Opens a `Sheet` with two choices: "Write my own"
   (to `/new`) and "Browse ideas" (to `/ideas`).

`GoalRow` anatomy (minimum height 64 px, full width, one row per goal):

- Left: a 48 px round **shell button** showing the goal's emoji. Done: the shell fills and shows a check shape
  over the emoji. Launch goals show a small play glyph in the corner.
- Middle: title (one line, ellipsis), then a sub-line in muted ink chosen in this order: counter text
  ("2 of 3 glasses", v1.1) → the anchor sentence → "Tiny: {tiny}" → nothing.
- Right: a 44 px "More" icon button (label "More for {title}") that opens a `Menu`: "Open", "Did the tiny
  version", "Not today", and for a done row inside its undo window, "Untick".

Interactions on a row:

| Gesture | Result |
|---|---|
| Tap the row (anywhere except the More button) | Tick (section 4.4). On a launch goal: open the exercise (4.7). On a done row: inside the undo window, opens the More menu; after it, opens goal detail. |
| Long-press 450 ms | Tick the **tiny version**. A ring fills around the shell button while pressing; release early cancels. If the goal has no tiny version yet, a `promptDialog` asks "What's the tiny version?" and saves it to the goal before ticking. |
| Swipe left past 35% of the row width, or a fast flick | **Not today** (section 4.5). The row drifts off; a toast offers Undo for 5 s. |
| More button | The menu above. Every gesture has a menu equivalent, so nothing is gesture-only. |

Shared-lane rows: tap ticks (`parallel`, `either`) or opens Holdfast Garden (`side-by-side`, whose confirm flow
lives there). Long-press works only if the item already has a tiny version. Swipe is disabled (the row
rubber-bands). The More menu has "Open in Holdfast Garden" and "Did the tiny version" only.

Group behaviour:

- The group matching the current part of day (section 4.2) is scrolled into view on first mount.
- A group whose rows are all done collapses to one line, "Morning · 3 gathered", tappable to expand.
- A group from an earlier part of day with open rows looks exactly like any other group. There is no late
  styling and no label for it.
- Inside a group: open rows first, then done rows; within each, oldest goal first (id order).

States:

| State | What shows |
|---|---|
| First run, no goals | `EmptyState` with the otter in pose `peek`: title "Nothing to forage yet", body "Start with one small thing. Small is the point.", primary action "Browse ideas", secondary "Write my own". Under it, three starter chips (ideas flagged `starter`) that add a goal in one tap. |
| Goals exist, none on today's tide | Catch strip, then "Nothing on today's tide. The Whenever shelf is open if you fancy a dive.", with the shelf expanded. |
| Everything due is done | A one-time-per-day "belly full" moment (section 8), then the list stays as it is. |
| Low Tide on | The groups are replaced by the Low Tide panel (section 4.9). |
| Loading | Cached data renders at once. While `loading` is true (milliseconds), three `Skeleton` rows. No spinner for sync. |
| Offline | Normal list. Rows with unsent ticks show nothing special; the platform's connection indicator is enough. |
| Tick could not be saved | The row reverts; toast "That didn't save. It's still here when you have signal." |

### 3.2 Goal editor (`/new`, `/goal/:id/edit`)

Purpose: make or change one goal in under a minute. One scrolling form, sticky footer with "Save".

Fields in order:

1. **Icon and title.** `EmojiPicker` (default: the chosen area's emoji, else 🐚) beside a `TextField`
   label "I will…", 1 to 60 characters, required. Placeholder rotates daily through five examples.
2. **Tiny version.** `TextField` label "Tiny version", 0 to 60 characters. Helper: "For a low-battery day. It
   counts exactly the same." A chip "Suggest one" fills the field from three templates (section 6.5), cycling
   on each tap.
3. **Anchor.** A sentence builder: fixed text "After I", then a `TextField` (0 to 60 characters, placeholder
   "put the kettle on"), then fixed text ", I will {title}." Cue chips under it fill the field (section 6.4).
   Optional.
4. **How often.** Six chips, then a dependent control:

   | Chip | `schedule.kind` | Dependent control | Limits |
   |---|---|---|---|
   | Every day | `daily` | none | |
   | Some days | `weekdays` | seven day chips, Monday first | at least 1 day |
   | A few times a week | `times-per-week` | `Stepper` "times" | 1 to 6 |
   | Every few days | `every-n-days` | `Stepper` "days" | 2 to 30 |
   | Just once | `once` | optional date picker | today or later |
   | Whenever | `anytime` | none | |

5. **Part of day.** Four chips: Morning, Afternoon, Evening, Any time (default Any time). Hidden for
   "Whenever" (stored as `any`).
6. **Times a day** (v1.1). `Stepper` 1 to 12, default 1. When the value is above 1, an optional unit word
   field appears ("glasses", 0 to 16 characters; storage in 4.8). Hidden for "Just once" and "Whenever".
7. **Area.** Eight area chips plus "None".
8. **Opens.** `Select`: "Just a tick" (default) or one of the launch targets (section 6.7). A target is listed
   only if its module is installed (`useFeature(id).feature` is defined).
9. **Who sees this.** The kit's `ShareDial` with one explanatory line under the selected step (the "partner
   sees" column of 2.1, in second person). Initial value for a new goal is `useShareDefault('goals')`. When
   the chosen value differs from the default, a `Checkbox` appears: "Use this for new goals" (calls the
   default setter on save). When editing lowers the level: "From now on. What your partner already saw stays
   seen."

Footer: "Save" (primary, disabled until valid). Edit mode adds a ghost "Tuck away" button with a confirm:
"Tuck this away? Its history stays, and you can bring it back any time."

Validation messages are inline and plain: "Give it a name." · "Pick at least one day." · "Pick today or later."

Behaviour:

- Save calls `saveCareItem` (field mapping in 5.1), then `nav.back()` and toasts "Planted." (new) or "Saved."
- Leaving with unsaved changes asks once: "Leave without saving?"
- At the cap of 30 active goals (4.1), `/new` shows an `EmptyState` instead of the form: "Your kelp bed is
  full at 30. Tuck one away to plant another." with a button to `/tucked`.
- Error on save: the form stays, toast "That didn't save. Try once more."

### 3.3 Goal detail (`/goal/:id`)

Purpose: the story of one goal, and every action on it.

1. **Head.** Large emoji, title, the anchor sentence ("After I put the kettle on, I will stretch."), and a
   "Tiny: …" chip.
2. **Rhythm string.** Fourteen beads for the last 14 local days, oldest on the left, today on the right with a
   small "today" tick mark under it (section 4.6). Under the string: the **rhythm frond** (1 to 5 blades) and
   its band name. Tapping either opens a `Sheet`: "Rhythm rises each time you do this and settles slowly when
   life gets busy. One quiet day barely moves it. It never resets."
3. **Lately.** One sentence built from the last 30 days: "9 dives in the last 30 days. 3 were tiny, and
   counted." With zero: "No dives yet. The first one is the nicest."
4. **Facts.** `ListRow`s: schedule summary (4.3), part of day, area, opens (if a launch is set), who sees it.
5. **Ribbons** (v1.1). The last 10 finish-line cheers kept for this goal (section 4.10).
6. **Footer.** Primary "Done today" (or "Open {launch label}" for a launch goal; or "Done for today" disabled
   when already complete), secondary "Tiny version".
7. **Header actions.** Edit (pencil), and a menu: "Not today", "Rest this goal…", "Tuck away".

"Rest this goal…" opens a `Sheet` with a `Stepper` 2 to 30 days and a line "Back on Tuesday 2 February."
Confirm sets `pausedUntil` (4.5).

States: unknown id or an item I do not own → `EmptyState` "That goal isn't here." with a button to Today. A
shared-lane item opened here redirects to Holdfast Garden (`nav.open('pet-holdfasts', '/?item=<id>')`).
Section 2 is hidden for `once` goals; for `anytime` goals the beads show without the frond.

### 3.4 Ideas library (`/ideas`)

Purpose: about 120 original goal ideas so nobody starts from a blank field.

- A search `TextField` ("Search ideas") filtering by title and tags (case-insensitive substring).
- A horizontally scrolling row of chips: All, the eight areas, and "Low battery" (ideas flagged `lowEnergy`).
- A list of idea cards: emoji, title, "Tiny: …" line, and a small schedule tag ("every day", "3 a week").
  Ideas already in my Forage (same title, case-insensitive, among my active goals) show a tag "In your Forage"
  and are not addable again.
- Tapping a card opens a `Sheet`: the idea, its tiny version, its suggested schedule and area, and two buttons:
  "Add as is" (creates the goal with the idea's fields, share level from my default, then toast "Planted." with
  an "Open" action) and "Tweak first" (to `/new?idea=<ideaId>`).
- Each area chip shows the area blurb (6.2) above the list when selected.

States: no search matches → "Nothing by that name. Write your own?" with a button to `/new?title=<query>`.
The idea data file is lazy-imported; while it loads, six `Skeleton` cards.

### 3.5 Resting and tucked away (`/tucked`)

`SegmentedControl` with two segments:

- **Resting**: goals with `pausedUntil` after tomorrow. Each row: title, "Back on {date}", button "Wake now"
  (clears `pausedUntil`).
- **Tucked away**: archived goals, newest first. Each row: title, "Tucked away {relative date}", button "Bring
  back" (clears `archivedAt`; blocked with a toast at the 30-goal cap).

Empty states: "Nothing resting." · "Nothing tucked away. Everything's out in the kelp."

### 3.6 Areas (`/areas`, `/area/:areaId`) — v1.1

`/areas`: a 2-column grid of eight **kelp patches**. Each tile draws a patch at one of seven thickness stages
(4.13) with the area name and emoji, and three small **floats** for this week's 2 / 4 / 6 active-day
milestones (lit when reached). Tapping opens `/area/:areaId`: the patch large, the blurb, "Active on 23 days
so far", this week's floats with their Shell values, my goals in the area (rows open goal detail), and a
button "Ideas for {area}" (to `/ideas?area=<id>`). A menu action "Hide this area" removes it from the grid and
from the editor's chips; hidden areas are listed at the bottom of `/areas` with "Show".

Empty area: a bare holdfast on the seabed and "Room to grow. Plant something here?" There is no zero count.

### 3.7 Routines (`/routines`, `/routine/:id`, `/routine/:id/run`) — v1.1

- **List.** My routines (title, emoji, slot, step count) and, when I have fewer than 6, a "Starter routines"
  section with the three templates (6.3). Adopting a template creates its goals and the routine in one batch
  and opens the routine editor.
- **Editor.** Title (1 to 40 characters), emoji, slot (`SegmentedControl`: Morning, Evening, Custom), and a
  sortable step list (dnd-kit sortable, with "Move up" and "Move down" in each step's menu as the non-drag
  alternative). "Add a step" opens a `Sheet`: pick one of my goals, or "New goal" (title plus tiny version,
  created with the routine's slot as part of day and schedule `daily`). Each step has an optional timer,
  `Stepper` 0 to 20 minutes in half-minute steps. 2 to 8 steps.
- **Run.** A full-screen guided sequence, one step per card: progress dots, the otter (`pose="sit"`), the
  step's emoji and title, "Tiny: …" if set, an optional countdown ring, and three buttons: "Done" (primary),
  "Tiny version" (secondary, only if the goal has one), "Skip for now" (ghost). A launch goal's primary button
  is "Open {label}". Sequencing rules are in 4.14. The end card says what happened in positive counts only.

A routine also appears as one row in Today, in the group for its slot (Custom goes to Any time): a play glyph,
the title, and one dot per step (filled when that step is done today). Tap starts or resumes the run. A caret
expands the step goals as normal rows underneath. A goal that is a step of a routine shown today is listed
only under that routine, not again in its own group.

### 3.8 Settings (`/settings`) — v1.1

- **Daily note to self.** `Switch`, a `TextField` (1 to 80 characters, the user's own words), a time picker
  (default 08:30). Helper: "One a day at most, in your words. Never when you're in Low Tide."
- **Usual sharing for new goals.** The kit's `ShareDial` bound to `useShareDefault('goals')`.
- **Celebrate a full haul.** `Switch`, default on (the "belly full" moment).

### 3.9 Deep links other modules may use

| Link | Effect |
|---|---|
| `link('pet-goals', '/')` | Today |
| `link('pet-goals', '/?item=<itemId>')` | Today, scrolled to that row, which pulses once |
| `link('pet-goals', '/?returned=<itemId>')` | Return target after a launched exercise (4.7) |
| `link('pet-goals', '/new?title=&icon=&tiny=&anchor=&area=&part=&launch=&kind=&idea=')` | Editor prefilled. Nothing is saved until the user taps Save. This is how another Cove module offers "Pin as a goal" and how an accepted suggestion from Holdfast Garden lands. |
| `link('pet-goals', '/goal/<itemId>')` | Goal detail |
| `link('pet-goals', '/ideas?area=<areaId>')` | Ideas filtered to an area |
| `link('pet-goals', '/routine/<id>/run')` | Start or resume a routine (v1.1) |

Unknown or malformed query values are ignored.

---

## 4. Rules and mechanics

### 4.1 Limits

| Thing | Limit |
|---|---|
| Active goals per member (not archived) | 30 |
| Title / tiny version / anchor cue | 1–60 / 0–60 / 0–60 characters, trimmed |
| Icon | exactly one emoji |
| Times per week / every N days / times a day | 1–6 / 2–30 / 1–12 |
| Rest a goal | 2–30 days |
| Routines per member / steps per routine | 6 / 2–8 |
| Reminder text | 1–80 characters |
| Kept ribbons per goal | 10 (oldest deleted) |

When more than 9 rows are open on today's tide, one hint line appears under the catch strip, once per day:
"A big haul today. Long-press any of them for the tiny version." It blocks nothing.

### 4.2 Days and parts of day

- "Today" is `day.today()` from the platform. Timestamps come from `now()`. Pure functions take both as
  arguments.
- The current part of day comes from the device's local hour: **morning 04:00–11:59, afternoon 12:00–16:59,
  evening 17:00–03:59**. It only decides which group is scrolled into view and which invitation line shows.
  It never changes what is due.
- Today re-derives when the app regains visibility and at the next local midnight (one timer).
- Weekdays are stored as JavaScript day numbers, 0 = Sunday to 6 = Saturday, and displayed Monday first.

### 4.3 What is on today's tide

Forage does not compute "due" itself. It builds Today from the kit's `useToday()` rows plus my own item list,
with one pure function:

```ts
buildToday(input: {
  rows: TodayRow[];                // kit: everything due today or done today, both lanes
  myItems: CareItem[];             // useCareItems({ owner: me.id }), not archived
  myEntriesToday: CareEntry[];     // useCareToday()
  today: LocalDay;
  routines: Routine[];             // v1.1; [] in v1
}): {
  groups: Record<'morning' | 'afternoon' | 'evening' | 'any', TodayRowView[]>;
  setAside: CareItem[];            // pausedUntil === addDays(today, 1) and not done today
  whenever: WheneverRowView[];     // anytime items, plus my items not on today's tide
  routines: RoutineRowView[];      // v1.1
  gathered: number;                // my entries today whose refId is a care item
  allDueDone: boolean;             // at least one due row, and every due row complete
}
```

Placement rules:

1. A kit row whose `item.schedule.kind !== 'anytime'` goes to the group named by `item.schedule.part ?? 'any'`.
2. A kit row with kind `anytime`, and every one of my `anytime` items the kit did not return, goes to the
   Whenever shelf.
3. Every other one of my items that is not in the kit rows, not archived, and not paused beyond tomorrow, goes
   to the Whenever shelf with a cue from `notDueCue(item, today)`:

   | Schedule | Cue text |
   |---|---|
   | `weekdays` | "back {next scheduled weekday name}" |
   | `times-per-week`, target reached | "done for this week" |
   | `every-n-days` | "back {weekday name of last done day + n}" (or "back in N days" when more than 6 days off) |
   | `once`, dated in the future | "on {date}" |
   | `once`, already done on an earlier day | not shown at all |

4. An item with `pausedUntil === addDays(today, 1)` and no entry today goes to `setAside`. Items paused for
   longer appear only on `/tucked`.
5. A row is **complete** when `done >= target`. Rows keep their place for the rest of the day once complete.

Ticking a Whenever row is always allowed and logs care like any other tick. Extra dives are welcome; the kit's
Warmth rules decide what they are worth.

Schedule summary text (`scheduleSummary(schedule)`), used in detail and idea cards:
"Every day" · "Mon, Wed, Fri" · "3 times a week" · "Every 3 days" · "Once" · "Once, on 14 Jan" · "Whenever",
with " · morning" style suffix when a part of day is set, and " · 3 a day" when `perDay > 1`.

### 4.4 Ticking

1. A tap counts when the pointer is released within 450 ms and moved less than 10 px.
2. The row enters a local `pending` state at once (shell half-filled) with `haptics.light()`.
3. Forage calls `completeCareItem(item.id)` (or `{ tiny: true }` for the tiny version).
4. On resolve: clear `pending`; play the dive (section 8); render the kit's
   `<CareToast result={{ ...result, cheer: undefined }} />`; if `result.cheer` exists, show the finish-line
   cheer (4.10); if `buildToday(...).allDueDone` just became true, play the "belly full" moment.
5. On reject: clear `pending`, toast "That didn't save. It's still here when you have signal."
6. Taps on a row are ignored while it is `pending`, and for 600 ms after a tick (250 ms when `target > 1`).

The tiny version logs the same care entry with `tiny: true`. It is worth the same Warmth, Shells and Tide Pool
drop (kit rule). The only differences are the bead shape and the toast line "Tiny counts."

**Untick.** A completed row can be unticked while `now() < undoUntil` of my latest entry today for that item
(10 minutes, kit rule), through the More menu or the toast's Undo. It calls `undoCare(entry.id)`. After the
window the row opens goal detail instead, and no control offers an untick.

**`once` goals.** After completion the row stays ticked for the rest of that day. On a later day
`buildToday` no longer shows it, and Forage archives it lazily: on Today mount, any of my `once` items with an
entry on an earlier day and no `archivedAt` is passed to `archiveCareItem`.

### 4.5 Not today, rest, tuck away

None of these has a cost. No Warmth is lost, no bead changes colour, nothing is shown to the partner.

| Action | Effect | Stored as |
|---|---|---|
| **Not today** | The goal leaves today's tide and returns tomorrow by itself. Undo for 5 s; "Bring back" from the set-aside line all day. | `pausedUntil = addDays(today, 1)` via `saveCareItem` |
| **Rest this goal** | Off the tide until the chosen date. Listed under Resting on `/tucked`. | `pausedUntil = addDays(today, n)`, n from 2 to 30 |
| **Wake now / Bring back** | Returns at once. | `saveCareItem({ ...item, pausedUntil: undefined })` |
| **Tuck away** | Archived. History and beads are kept. | `archiveCareItem(id)` |

`saveCareItem` replaces every editable field: an optional field left out is **cleared**. Always pass the whole
current item plus the change, never a partial object.

Not today is unavailable on shared-lane rows, on `anytime` goals, and on rows already complete. The toast copy
is "Set aside for today. It'll float back tomorrow." The bead for a set-aside day is an ordinary open bead.

### 4.6 Rhythm string and rhythm score

Data: `rhythmBeads(item.id, 14)` returns one state per day; `rhythm(entries, item, today)` returns 0 to 1,
where `entries` are my entries for this item from the last 56 days (`useCareRange(addDays(today, -55),
today)` filtered by `refId`). Forage treats the score as opaque and never does arithmetic on it.

Bead drawing, by `beadView(bead, item)`:

| Kit state | Condition | Drawn as | Accessible word |
|---|---|---|---|
| `done` | | full shell bead, filled in the area's tone | "done" |
| `tiny` | | half-size shell bead, filled, with a centre dot | "tiny version" |
| `rest` | | small rounded "blanket" bead with a wave line | "resting" |
| `open` | schedule is `daily`, or `weekdays` and that weekday is scheduled | hollow ring in `ink-3` | "open" |
| `open` | any other case | a plain knot in the string, no bead | "no bead" |

Open beads are neutral: the same ink as the string, never `bad` or `warn`, never crossed out. There is no
count of open beads anywhere.

Rhythm bands, by `rhythmBand(score)`:

| Score | Blades | Name |
|---|---|---|
| below 0.15 | 1 | New water |
| 0.15 to below 0.40 | 2 | Finding the beat |
| 0.40 to below 0.65 | 3 | Steady swell |
| 0.65 to below 0.85 | 4 | Strong current |
| 0.85 and above | 5 | Second nature |

The frond never shows a number, a percentage or a direction arrow. When the band drops between visits nothing
announces it. When it rises, the new blade grows in with a short animation the first time the detail is opened
at the higher band (last seen band per goal is kept in `useMySetting('pet-goals.ui')`).

### 4.7 Launch goals

A goal with `launch` opens an exercise instead of ticking.

1. Tap → `nav.open(feature, path)` where the stored deep link is split by `parseLink`, with two query
   parameters appended: `item=<itemId>` and `from=<encoded link('pet-goals', '/?returned=<itemId>')>`.
2. The exercise logs its own care entry and passes `refId: <itemId>` because `item` was present. The kit then
   counts the goal as done. One action, one entry, the right kind and minutes. If the goal is already at its
   target, the kit refuses that `refId` (`done-for-today`) and the exercise logs itself under its own id instead.
3. On return (`?returned=<itemId>`): if I have an entry today for that item, the row is already complete and
   Forage plays the dive. If not, a `Sheet` asks "Did you do it?" with "Tick it" (calls `completeCareItem`)
   and "Not yet" (closes). The query parameter is then removed with `nav.go('/', { replace: true })`.
4. If the target module is not installed, the goal behaves as a plain tick and the row shows no play glyph.
5. The tiny version of a launch goal (long-press) is always a plain tick that does not open the exercise.

### 4.8 Times a day (v1.1)

With `schedule.perDay = N > 1` the row's target is N. Each tap logs one entry and fills one segment of a ring
around the shell button. The sub-line reads "{done} of {N}", followed by the unit word if the user gave one
("2 of 3 glasses"). The unit word is display-only and is not part of the kit's `CareItem`, so Forage keeps it
in `useMySetting('pet-goals.ui').units[itemId]`. At `done === N` the row is complete. Further taps open the
More menu. Long-press logs one tiny entry. Untick removes the latest entry inside its undo window.

This is the one place a "done of target" count is shown, and only to the owner, because the count is the
goal itself.

### 4.9 Low Tide

When `useLowTide().on` is true:

- Today's groups, the set-aside line, the Whenever shelf and the hint line are replaced by one panel: the
  otter in pose `nap-blanket`, title "Low Tide", body "Your goals are resting with you. Nothing is waiting."
- Three controls: **"Just a squeeze"** (calls the kit's `squeeze()`, shows `CareToast`, then reads "Squeezed.
  That's plenty." for the rest of the day); **"Peek at my list"** (shows the normal groups in a muted style
  for this visit only, from `useToday({ evenIfResting: true })`, because plain `useToday()` returns only done rows
  during Low Tide; ticks work as usual); **"Tide's coming in"** (confirm, then
  `setLowTide({ on: false })`).
- No "belly full" moment, no reminder card, no system reminder.
- Goal detail shows the band name with " · holding" and the line "Rhythm holds steady during Low Tide." The
  kit marks those days as `rest` beads and freezes the score; Forage adds no logic of its own.
- Area milestones still pay if they are reached. Rewards only ever add.

### 4.10 Finish-line cheers

- The cove kit ships cheers after its v1, so `CareResult.cheer` is always absent until then. Build the ribbon from
  a fixture; nothing about it shows in the meantime.
- A cheer arrives only inside `CareResult.cheer`, at completion. Forage never queries for waiting cheers.
- Presentation: a ribbon unfurls from the ticked row: the partner's `OtterAvatar`, the text in quotes, and the
  line "{partner otter name} left this at the finish line." It stays 6 s or until tapped, then folds into a
  small ribbon glyph on the row for the rest of the day; tapping the glyph reopens it.
- One optional button on the ribbon: **"Send a paw-wave"**. It calls
  `notify.partner({ feature: 'pet-goals', kind: 'info', title: '{my otter name} found your cheer at the finish line', key: 'pet-goals:wave:<entryId>' })`
  and then reads "Waved." It is the only message Forage ever sends to the partner, it is always started by the
  owner, and it is offered only for goals whose completion the partner can already see.
- Undo of that entry within the window hides the ribbon. The cheer is not restored to the partner's slots
  (kit rule); the copy on the untick confirm says so only when a cheer was attached: "Untick? The cheer has
  already been opened."
- v1.1: each received cheer is also saved as a private document in `pet-goals.ribbons` and listed on goal
  detail (5.4).

### 4.11 Daily note to self (v1.1)

- One optional reminder per member, written by the user, stored in `useMySetting('pet-goals.reminder')`.
- In the app: from the chosen local time until the first tick of the day, Today shows the text as a card
  titled "A note from you" with a dismiss button. Dismissal is remembered for that local day.
- As a system notification: only if the platform gains *scheduled* self-notifications (11.5; today's `notify.me`
  sends at once). Then Forage schedules exactly one per day at the chosen time, with the user's text as the body and the title "Forage",
  linking to Today. It is the Cove's single daily reminder for that person; no other reminder is scheduled by
  this module.
- Never during Low Tide. Never repeated. Never mentions counts, open goals or the partner. If every due goal
  is already complete at the chosen time, nothing is shown or sent.

### 4.12 Offline and sync

- `saveCareItem`, `archiveCareItem` and Forage's own documents are plain optimistic writes: they apply
  locally at once and queue.
- `completeCareItem` is expected to resolve offline with a locally computed `CareResult` (the kit queues the
  entry and settles Pearl halves and reward caps on reconnect). If it rejects, rule 4.4 step 5 applies.
- A cheer can only arrive online, because it is revealed by the server-side state the kit reads at
  completion. An offline tick simply has no cheer; the kit may deliver it with the next online completion.
- Nothing in Forage uses compare-and-set, sealed documents or channels.

### 4.13 Areas and weekly milestones (v1.1)

The eight areas are bundled constants (6.2). An item belongs to at most one area (`CareItem.areaId`).

**Active day.** For member M, area A and local day D: D is active when M has at least one care entry on D whose
`refId` is a care item with `areaId === A` (archived items included, tiny entries included, shared-lane items
included).

**Settled.** An entry is settled when `now() >= entry.at + 10 minutes` (its undo window has closed). A day is
*settled-active* when it is active through at least one settled entry.

**Patch thickness** counts lifetime active days in the area: `thickness = areaDoc.activeDays + (today is
active ? 1 : 0)`. `areaDoc.activeDays` covers every day up to and including `areaDoc.countedThrough`. On
Forage mount, `reconcileAreas` advances `countedThrough` to yesterday (to the day before yesterday while the
local time is before 00:10), adding the active days in between, read with one `useCareRange` call. If there is
no area document yet, counting starts from the earliest entry in the last 60 days.

| Thickness (active days) | Stage | Drawing |
|---|---|---|
| 0 | holdfast | a single nub on the seabed |
| 1–2 | sprout | one short blade |
| 3–6 | fronds | three blades |
| 7–14 | patch | five blades, one float |
| 15–29 | thicket | eight blades, small fish silhouette |
| 30–59 | forest edge | twelve blades reaching mid-water |
| 60 and up | canopy | blades reach the surface and lie along it |

A patch never thins.

**Weekly milestones.** For week W (`day.weekKey`), `n = settled-active days of area A in W`. Tiers are reached
at n ≥ 2, 4 and 6 and pay **4, 6 and 10 Shells**. `evaluateMilestones` runs on Forage mount, on app focus,
after each tick, and once when the earliest unsettled entry settles (one timer while a Forage screen is open).
It checks the current and the previous week. For each reached tier it calls:

```ts
rewards.grant({
  feature: 'pet-goals', reason: 'pet.goals.kelp', shells,
  key: `pet-goals:area:${me.id}:${areaId}:${weekKey}:${tier}`,
});
```

The key makes each payout happen once ever. The reason text carries no area or goal name. The float lights
when the tier is reached by *active* days (instantly, so the tick feels good); the Shells follow when the day
settles. Each new week starts with three unlit floats. Nothing is said about last week's floats.

### 4.14 Routine sequencing (v1.1)

Pure functions in `logic/routine.ts`:

```ts
type StepState = 'done' | 'open' | 'unavailable';
runSteps(routine: Routine, items: CareItem[], entriesToday: CareEntry[], today: LocalDay): { itemId: string; state: StepState; seconds?: number }[];
nextStep(steps: { itemId: string; state: StepState }[], skipped: string[], afterIndex: number): number | null;
runSummary(stepsBefore, stepsAfter): { doneNow: number; tinyNow: number; alreadyDone: number };
```

Rules:

1. A step is `unavailable` when its goal is missing, archived, or paused today. Unavailable steps are left
   out of the run and of the dots.
2. A step is `done` when I have at least one entry today for its goal (for a times-a-day goal one entry is
   enough for the routine).
3. A run starts at the first `open` step. Steps already done today show as filled dots and are passed over.
4. "Done" or "Tiny version" calls `completeCareItem`, shows a compact `CareToast`, and advances to
   `nextStep(steps, skipped, currentIndex)`: the next `open`, not-skipped step after the current one.
5. "Skip for now" adds the step to `skipped` and advances. Skipping logs nothing and costs nothing.
6. When no step is left after the current index and `skipped` is not empty, a **circle-back card** lists the
   skipped steps with "Go round again" and "Finish here". Going round runs the skipped steps once, in order;
   a step skipped a second time is not offered again.
7. A step timer counts down from timestamps (`now()`), keeps the screen awake while visible, and chimes with
   `sfx.play('success')` at zero. It never auto-completes the step.
8. Run state lives in the route: `/routine/:id/run?skip=<itemId,itemId>&round=2`. Done-ness comes from the
   care log. A reload or a return from a launched exercise therefore resumes at the right card.
9. The end card shows positive counts only: "4 done just now, 1 of them tiny." If nothing was done: "Nothing
   this time. The routine keeps." There is no routine-level reward; each step already logged care.
10. Leaving mid-run needs no confirmation and loses nothing.

A routine row is shown in Today when it has at least one step that is due or done today. Deleting a routine
(`archivedAt`) never touches its goals.

---

## 5. Data model

### 5.1 Goals: kit documents, written only through the kit

Forage stores no goal definitions and no completions of its own. It calls the kit:

```ts
saveCareItem({
  id,                               // omitted for a new goal
  owner: me.id,
  mode: share === 'me' ? 'mine' : 'mine-flagged',
  module: 'pet-goals',
  title, icon,
  tiny: tiny || undefined,
  anchor: cue ? `After I ${cue}` : undefined,     // the editor strips "After I " again when loading
  kind: launchTarget?.kind ?? 'goal',
  schedule: { kind, weekdays?, times?, n?, date?, part, perDay? },
  areaId: areaId ?? undefined,
  launch: launchTarget ? link(launchTarget.module, launchTarget.path) : undefined,
  share,
  pausedUntil, archivedAt,          // passed through unchanged unless the action sets them
});
```

Completion truth is the kit's care log: `completeCareItem`, `undoCare`, `useCareToday`, `useCareRange`,
`useToday`, `rhythm`, `rhythmBeads`. Privacy of item and entry documents (private for `me`, flagged or shared
otherwise) is enforced by the kit.

### 5.2 `pet-goals.areas` — private, one document per member and area (v1.1)

Document id: `${memberId}.${areaId}`. Written with `{ private: true }` on create. Single author.

```ts
interface AreaDoc {
  memberId: MemberId;
  areaId: AreaId;                    // 'body' | 'rest' | 'mind' | 'home' | 'connection' | 'play' | 'work' | 'outside'
  hidden?: boolean;
  activeDays: number;                // lifetime active days up to and including countedThrough
  countedThrough: LocalDay | null;
  litWeeks?: Record<string, 0 | 1 | 2 | 3>;   // weekKey → highest tier paid; UI cache only, last 8 weeks kept
}
```

Writes are `db.merge`. `activeDays` is replaced with a computed value (not incremented), so a repeated
reconcile on a second device converges to the same number.

### 5.3 `pet-goals.routines` — private, one document per routine (v1.1)

Document id: `newId()`. Written with `{ private: true }`. Single author.

```ts
interface Routine {
  owner: MemberId;
  title: string;                     // 1–40 chars
  icon: string;                      // one emoji
  slot: 'morning' | 'evening' | 'custom';
  steps: { itemId: string; seconds?: number }[];   // 2–8, ordered; replaced whole on every edit
  starterId?: 'first-light' | 'slack-water' | 'tuck-in-tide';
  createdAt: ServerTime;
  archivedAt?: ServerTime;
}
```

Adopting a starter routine writes its goals through `saveCareItem` first, then the routine document.

### 5.4 `pet-goals.ribbons` — private, one document per kept cheer (v1.1)

Document id: the care entry id. Written with `{ private: true }`.

```ts
interface Ribbon { itemId: string; from: MemberId; text: string; day: LocalDay; at: ServerTime }
```

Forage keeps the newest 10 per goal and deletes older ones when writing an eleventh. Undoing the entry deletes
its ribbon.

### 5.5 Settings (platform `useMySetting`, synced across my devices only)

```ts
'pet-goals.ui': {
  wheneverOpen?: boolean;
  lastBand?: Record<string, 1 | 2 | 3 | 4 | 5>;   // itemId → last seen rhythm band
  fullHaulDay?: LocalDay;                          // "belly full" already played today
  hintDay?: LocalDay;                              // big-haul hint already shown today
  celebrateFullHaul?: boolean;                     // default true
  units?: Record<string, string>;                  // itemId → unit word for times-a-day (v1.1)
}
'pet-goals.reminder': { on: boolean; text: string; time: string /* 'HH:mm' */; dismissedDay?: LocalDay }   // v1.1
```

### 5.6 Private, compare-and-set, channels

| Question | Answer |
|---|---|
| Which Forage documents are private? | All of them: `areas`, `routines`, `ribbons`. The partner's phone never receives them. |
| Which writes use compare-and-set? | None in this module. (The kit uses it internally for Pearl halves and Warmth.) |
| Sealed documents? | None. |
| Ephemeral channel traffic? | None. Presence only, through `useCovePresence()`. |
| What does Forage read from the kit about the partner? | Only shared-lane rows from `useToday()`, and `usePartnerOtter()` for the cheer ribbon. |

### 5.7 View types

```ts
type AreaId = 'body' | 'rest' | 'mind' | 'home' | 'connection' | 'play' | 'work' | 'outside';
interface TodayRowView { item: CareItem; done: number; target: number; lane: 'me' | 'us';
  complete: boolean; canUntickUntil?: ServerTime; lastEntryId?: string; launchable: boolean }
interface WheneverRowView { item: CareItem; doneToday: number; cue?: string }
interface RoutineRowView { routine: Routine; steps: { itemId: string; state: 'done' | 'open' }[] }
```

---

## 6. Content needed

All content is freshly written for this app and ships as bundled data. Voice: an otter who is clever rather
than babyish; short sentences; second person; gender-neutral. Banned words from the domain overview apply
(no "streak", "missed", "failed", "forgot", "overdue", "should", "must").

### 6.1 Goal ideas: 120, fifteen per area

```ts
interface GoalIdea {
  id: string;                  // 'body-water'
  area: AreaId;
  title: string;               // starts with a verb, at most 40 characters
  icon: string;                // one emoji
  tiny: string;                // required, at most 50 characters
  schedule: Schedule;          // suggested cadence and part of day
  anchorCue?: string;          // optional suggested cue, without "After I"
  launchId?: string;           // key into the launch catalog (6.7)
  tags: string[];              // 2–4 lowercase search words
  lowEnergy?: boolean;         // about 30 of the 120
  starter?: boolean;           // exactly 3, one each from body, rest and connection
}
```

Writing rules:

- The tiny version takes two minutes or less, needs no equipment, and can be done seated or lying down.
- No weight, diet, calorie or body-shape goals. No alcohol. No step counts or performance targets; small plain
  numbers such as "ten minutes" are fine.
- No assumptions: a partner at home, children, animals, a garden, a car, a job, spare money, a faith, a
  particular body. "Work" covers paid work, study, caring and admin. "Home" means wherever you live.
- "Connection" is not only about the partner: at least ten of its fifteen are about friends, family,
  neighbours or yourself.
- Every movement idea is doable seated, or its tiny version is.
- Nothing medical: no medication, symptoms or treatment wording.
- Spread of suggested schedules across the set: about half `daily`, a quarter `times-per-week`, the rest
  `weekdays`, `every-n-days` and `anytime`.

Ten examples (one or two per area):

| id | Area | Title | Icon | Tiny version | Schedule | Notes |
|---|---|---|---|---|---|---|
| `body-water` | body | Drink a glass of water | 💧 | Take three sips | daily · morning | starter, lowEnergy, cue "put the kettle on" |
| `body-reach` | body | Stretch like a waking otter | 🦦 | One long reach, arms up or out | daily · morning | lowEnergy |
| `rest-screens` | rest | Put screens down before bed | 🌙 | Phone face down for one minute | daily · evening | starter |
| `rest-ten` | rest | Lie down for ten, no agenda | 🛋️ | Close your eyes for five breaths | 3 a week · afternoon | lowEnergy |
| `mind-name` | mind | Name one feeling | 🫧 | Pick the nearest word | daily · any | launch `checkin` |
| `home-surface` | home | Clear one surface | 🧽 | Put one thing back where it lives | every 2 days · any | lowEnergy |
| `connection-hello` | connection | Send one honest hello | ✉️ | Reply to a message you've been sitting on | 3 a week · any | starter |
| `play-pointless` | play | Do something pointless and fun | 🎈 | Hum one chorus | 2 a week · evening | |
| `work-onething` | work | Pick today's one thing | 📌 | Write it on anything nearby | weekdays Mon–Fri · morning | cue "sit down to start" |
| `outside-lookup` | outside | Step outside and look up | 🌤️ | Open a window and breathe it in | daily · afternoon | lowEnergy |

### 6.2 Areas: eight, with blurbs (final text)

| id | Name | Emoji | Find (tick art) | Blurb |
|---|---|---|---|---|
| `body` | Body | 🤸 | urchin | Moving, stretching, drinking, eating. Whatever keeps your particular body ticking along. |
| `rest` | Rest | 🌙 | smooth pebble | Sleep, pauses and doing nothing on purpose. Otters spend half the day floating. |
| `mind` | Mind | 🫧 | sea glass | Noticing what's going on in there. Naming it, writing it, letting it settle. |
| `home` | Home | 🏠 | snail shell | Small acts of looking after wherever you live. One surface at a time. |
| `connection` | Connection | 🤝 | twin clam | People. Friends, family, neighbours, your partner, and you. |
| `play` | Play | 🎈 | kelp bulb | Things done for no reason except that they're fun. |
| `work` | Work | 🧰 | limpet | Paid work, study, caring, admin. The stuff that needs doing, made a little kinder. |
| `outside` | Outside | 🌤️ | feather | Air, sky, weather, growing things. A window counts. |

Goals with no area use a plain clam as their find.

### 6.3 Starter routines: three (v1.1, final outline)

| id | Title | Slot | Steps (title → tiny version) |
|---|---|---|---|
| `first-light` | First Light | morning | Open the curtains → Look toward the window · Drink a glass of water → Take three sips · One long stretch → Roll your shoulders once · Pick today's one thing → Say it out loud |
| `tuck-in-tide` | Tuck-In Tide | evening | Set out one thing for tomorrow → Decide what it is · Put screens down → Phone face down for one minute · Wash your face → Splash of water · Three slow breaths → One slow breath |
| `slack-water` | Slack Water | custom | Stand up or shake out your hands → Wiggle your fingers · Drink some water → Take three sips · Clear one surface → Move one thing · Step outside or open a window → Look at the sky |

"Slack water" is the pause between tides, used here for a midday reset. Step goals are created with schedule
`daily`, the routine's part of day, area set sensibly, share level from my default.

### 6.4 Anchor cue chips: twelve

Structure: short everyday moments, no assumptions about household or job. Examples: "wake up", "put the kettle
on", "brush my teeth", "get dressed", "finish lunch", "close my laptop", "get home", "plug my phone in".
The builder writes four more in the same style.

### 6.5 Tiny-version templates: six

`suggestTiny(title)` cycles through templates with the title lower-cased where it is inserted. Examples:
"Do the first minute of it" · "Just set it up" · "The smallest piece of '{title}'" · "Think it through once".
The builder writes two more.

### 6.6 Copy pools

| Pool | Quantity | Tone | Examples |
|---|---|---|---|
| Catch-strip invitations, per part of day | 6 each for morning, afternoon, evening (18) | An invitation, never a count | "Morning. The water's calm. Anything small?" · "Afternoon tide. One dive is a fine dive." · "Evening. The kelp's still here if you are." |
| Tick toasts (extra line under `CareToast`) | 12 | Pleased, brief | "Up with a find." · "Cracked it." · "Into the pocket it goes." |
| Tiny tick lines | 6 | Affirming without fuss | "Tiny counts." · "Small dive, real find." |
| Belly-full lines | 6 | Content, not triumphant | "Belly full. Floating is earned." · "That's the lot. Paws up." |
| Low Tide panel body lines | 4 | Restful | "Your goals are resting with you. Nothing is waiting." |
| Editor title placeholders | 5 | Ordinary life | "Stretch my back" · "Water the plant" · "Text someone back" |

### 6.7 Launch catalog: ten rows (bundled in `content/launches.ts`)

```ts
interface LaunchTarget { id: string; label: string; module: ModuleId; path: string; kind: CareKind }
```

| id | Label | Module | Path | Kind |
|---|---|---|---|---|
| `breath-even` | Even Tide breathing | `pet-calm` | `/?tool=breath&pattern=even-tide` | `breath` |
| `breath-ebb` | Long Ebb breathing | `pet-calm` | `/?tool=breath&pattern=long-ebb` | `breath` |
| `grounding` | Grounding | `pet-calm` | `/?tool=grounding` | `grounding` |
| `release` | Muscle release | `pet-calm` | `/?tool=release` | `release` |
| `sound` | A soundscape | `pet-calm` | `/?tool=sound` | `sound` |
| `checkin` | A Fluff-Up check-in | `pet-checkin` | `/new` | `checkin` |
| `page` | A page in Reed Notes | `pet-journal` | `/?new=1` | `reflection` |
| `gratitude` | Three Good Tides | `pet-journal` | `/?tool=gratitude` | `gratitude` |
| `focus` | A Kelp Loom focus row | `pet-loom` | `/?mode=focus` | `focus` |
| `winddown` | Lantern Hour | `pet-rituals` | `/?tool=lantern` | `winddown` |

All paths are checked against the target specs. This table is the only place to correct them.

---

## 7. Rewards, notifications, activity-feed moments, stats

### Rewards

| Moment | Who grants | Amount |
|---|---|---|
| Any tick, tiny or not | `pet-cove-kit` inside `completeCareItem` | Kit rules: 5 Warmth, 2 Shells for the first 6 entries a day, Tide Pool drop, Pearl half |
| Area weekly milestone (v1.1) | Forage, `rewards.grant` with the key in 4.13 | 4 / 6 / 10 Shells at 2 / 4 / 6 active days, per area per week |
| Creating, editing, pausing, tucking away a goal | nobody | none |
| Finishing a routine | nobody (its steps already paid) | none |

Forage never grants Warmth, Pearls or Bond XP, and never spends anything.

### Notifications

- To the partner: only the optional "paw-wave" after a cheer (4.10), one per cheer, started by the owner.
- To myself: the daily note to self (4.11), within the Cove's one-reminder-per-day budget.
- Never: anything about what was not done, by either partner.

### Activity feed

Forage posts nothing itself. The kit posts a completion when the goal's share level is `full` and the couple
opted the `goals` category into the feed.

### Stats

Forage records no platform stats, because `useStats` exposes per-member numbers and this domain keeps
self-care out of any head-to-head view. The only numbers shown are private and derived on the owner's phone:
"gathered today", "dives in the last 30 days", and active days per area.

---

## 8. Juice and delight

| Moment | Animation | Sound | Haptics |
|---|---|---|---|
| Press on a row | shell button squashes 6% | none | `haptics.light()` |
| Tick lands | In the catch strip the otter switches to pose `dive`, a ring of ripples spreads, then pose `surface` with face `proud` and the area's find on its chest (800 ms total). The row's shell fills with a small bounce. | `sfx.play('splash')`, then `'pop'` | `haptics.success()` |
| Tiny tick | Same, with a half-size find and a shorter dive (500 ms) | `'pop'` at higher pitch | `haptics.tap()` |
| Long-press ring | ring fills clockwise over 450 ms | soft rising `sfx.tone` | `haptics.light()` at completion |
| Not today | row drifts left on a small wave and fades | `'slide'` | none |
| Bring back / Wake now | row floats up into place | `'place'` | `haptics.tap()` |
| Belly full (everything due is done; once a day; off in Low Tide) | otter pose `paws-up`, face `delighted`; `celebrate('shells')`; one line from the pool | `'success'` | `haptics.success()` |
| Rhythm string on detail | beads slide in from the left, 30 ms apart; today's new bead drops in with a bounce | `'tick'` per bead, quiet | none |
| New rhythm blade | the blade grows from the base with a slight sway | `'levelup'`, quiet | `haptics.light()` |
| Finish-line cheer | ribbon unfurls from the row; `<OtterReaction memberId={partner.id} call="chirp" />` beside it | the otter call | `haptics.medium()` |
| Paw-wave sent | the partner avatar's paw lifts once | `'whoosh'` | `haptics.tap()` |
| Area float lights (v1.1) | float inflates and glows; `floatText('+4', el)` when the Shells land | `'coin'` | `haptics.light()` |
| Routine step done (v1.1) | card slides off left, next card slides in; dot fills | `'flip'` | `haptics.tap()` |
| Routine end (v1.1) | `<OtterPair scene="cheer" />` when the partner exists, else the solo otter in pose `cheer` | `'success'` | `haptics.success()` |

Otter cameos: the catch-strip otter blinks and bobs (kit idle). Tapping it plays `playOtterCall('chuckle')` and
a one-line greeting. The eight finds are small code-drawn SVGs (about ten lines each) in `components/FindArt`.

All sound and haptics go through `@/core/fx` and so follow device preferences.

---

## 9. Accessibility and settings

- **No gesture-only actions.** Long-press and swipe each have an entry in the row's More menu and in goal
  detail.
- **Real controls.** A row is a `<button>` with the accessible name "{title}, {state}", where state is
  "not done yet today", "done", "done, tiny version" or "2 of 3". The More button is a separate labelled
  button. Focus order: row, then More.
- **Rhythm string** has a text alternative: "Last 14 days: done on 8, tiny on 2, resting on 1." Open days are
  not counted aloud. The frond is announced by band name only.
- **Colour is never the only signal.** Done, tiny, rest and open beads differ in shape and size. Completed
  rows show a check shape as well as the fill.
- **Reduced motion** (`useReducedMotion()`): the dive becomes a crossfade to the surfaced pose, beads appear
  without sliding, the swipe is replaced by an instant removal, `celebrate` is skipped.
- **Text scaling to 200%**: rows grow in height; titles wrap to two lines before truncating; the chip rows in
  the editor wrap instead of scrolling.
- **Touch targets** at least 44 px; the shell button is 48 px; the long-press threshold does not shorten.
- **Timers** (routine steps) never auto-advance and never auto-complete.
- **Inclusive defaults**: no idea, placeholder or cue assumes a household, a job, a body or a budget (6.1).
- **Both themes**: semantic tokens only. Area tones use the `cove` accent family with per-area shapes, so no
  raw colours are needed.

Settings (all per member): usual share level for new goals; celebrate a full haul (default on); the daily
note to self (v1.1); hidden areas (v1.1). Low Tide itself is set in the Cove, with the one shortcut in 4.9.

---

## 10. Acceptance checklist

v1:

1. A new member sees the empty state; a starter chip adds a goal in one tap and it appears in the right
   part-of-day group.
2. The editor saves and reloads every field: title, emoji, tiny version, anchor, all six schedule kinds with
   their limits, part of day, area, launch target, share level. Invalid input is blocked with inline text.
3. Tapping a row ticks it: the dive plays, `CareToast` shows the kit's rewards, "gathered today" goes up by
   one, and the row stays visible as done.
4. Long-press ticks the tiny version; the bead for today is the tiny shape; the Warmth gained equals a normal
   tick. Long-press on a goal with no tiny version asks for one, saves it and ticks.
5. Inside 10 minutes "Untick" reverses the entry and its rewards; after 10 minutes no untick control exists
   and the row opens goal detail.
6. Swiping a row sets it aside for today with a 5-second Undo; it is listed under "set aside for today" and
   is back on the tide the next local day with no visual difference. The same action is reachable from the
   More menu.
7. A `times-per-week` goal whose target is reached shows in the Whenever shelf as "done for this week" and
   can still be ticked.
8. Goal detail shows 14 beads, the rhythm frond with a band name, and the 30-day sentence. No screen in the
   module shows a streak number, a percentage, a red state or a count of days not done.
9. The ideas library lists 120 ideas, fifteen per area, each with a tiny version; search and the Low battery
   filter work; "Add as is" creates the goal; an idea already added shows "In your Forage".
10. A launch goal opens its exercise with `item` and `from` in the link; returning with a matching entry shows
    the row done; returning without one shows "Did you do it?".
11. With Low Tide on, Today shows the Low Tide panel; "Just a squeeze" logs once; "Peek at my list" reveals
    the list; no celebration plays.
12. A goal ticked from the Float's `TodayList` shows as done in Forage without a reload, and the reverse.
13. Offline: adding a goal and ticking it work from the cache and sync after reconnect with no duplicates.
14. (With a fixture until the kit ships cheers.) A `CareResult` carrying a cheer shows the ribbon with the partner's otter; "Send a paw-wave" delivers one
    inbox item to the partner and cannot be sent twice.
15. **Two-phone scenario.** Phone A adds a goal at "Just me" and ticks it. Phone B, open on Forage the whole
    time, shows no row, no count and no hint of it; B's empty state is unchanged. B adds its own goal and
    ticks it: B's `CareToast` reports the Pearl half completed. A then changes its goal to "The title when I
    finish"; B's Forage still shows nothing of A's. If `pet-holdfasts` is installed, a shared goal created
    there appears in both Today lists with the "Ours" badge, and a tick on A shows on B within about a second.
16. `node scripts/check.mjs pet-goals` and `node scripts/play.mjs pet-goals` pass; screenshots look right at
    360 px and 430 px in both themes.

v1.1:

17. Area patches thicken with lifetime active days and never thin; reaching 2, 4 and 6 active days in a week
    lights a float and pays 4, 6 and 10 Shells exactly once each, including when checked from two devices.
18. A routine run resumes at the first step not yet done today after a reload; skipped steps are offered once
    on the circle-back card; every completed step logs one care entry.
19. The note to self appears at its time, at most once a day, never in Low Tide, never when everything due is
    already complete.
20. A times-a-day goal fills its ring one tap at a time and completes at its target.

---

## 11. Build notes

### 11.1 Size

L. v1 is about 2,300 lines including about 450 lines of idea data. v1.1 adds about 900.

### 11.2 Suggested files

```
src/features/pet-goals/
  feature.ts                 id 'pet-goals', title 'Forage', tagline 'Small dives, tiny versions, your own rhythm',
                             icon '🐚', order 20, needsPartner false, keywords ['goals', 'habits', 'routine', 'todo']
  App.tsx                    route switch on nav.match; useCovePresence()
  screens/Today.tsx  GoalEditor.tsx  GoalDetail.tsx  Ideas.tsx  Tucked.tsx
  screens/Areas.tsx  Routines.tsx  RoutineEditor.tsx  RoutineRun.tsx  Settings.tsx        (v1.1)
  components/GoalRow.tsx     tap, long-press, swipe (pointer events, touch-action: pan-y), More menu
  components/CatchStrip.tsx  FindArt.tsx  RhythmString.tsx  RhythmFrond.tsx  SchedulePicker.tsx
  components/AnchorField.tsx  FinishLineCheer.tsx  LowTidePanel.tsx  KelpPatch.tsx (v1.1)
  logic/today.ts             buildToday, notDueCue, partOfDay
  logic/schedule.ts          scheduleSummary, validateGoal, defaultSchedule
  logic/beads.ts             beadView, rhythmBand, beadsAltText
  logic/share.ts             dial step ↔ { share, mode }
  logic/launch.ts            parseLink, withReturn(itemId)
  logic/dates.ts             addDays, weekdayOf, nextWeekday (LocalDay strings; date-fns, parsed at UTC noon)
  logic/tiny.ts              suggestTiny
  logic/areas.ts             activeDays, settledActiveDays, tiersReached, thicknessStage, reconcileAreas (v1.1)
  logic/routine.ts           runSteps, nextStep, runSummary (v1.1)
  content/ideas.ts           lazy-imported
  content/areas.ts  launches.ts  routines.ts  copy.ts
  *.test.ts next to each logic file
  e2e.play.mjs  README.md
```

### 11.3 Pure logic that needs unit tests

`isDue` and `rhythm` are tested in the kit. Here:

| Unit | Cases to cover |
|---|---|
| `nextStep`, `runSteps` (v1.1) | starts at first open step; passes over done steps; skip then circle back once; second skip ends; unavailable steps dropped; resume after a step was completed elsewhere; all done at start returns `null` |
| `tiersReached`, `settledActiveDays`, `activeDays` (v1.1) | 1, 2, 3, 4, 6, 7 active days; two entries on one day count once; an entry 9 minutes old is active but not settled; week boundary by `weekKey`; archived item still counts; item with no area ignored; previous-week evaluation |
| `thicknessStage`, `reconcileAreas` (v1.1) | each stage boundary; idempotent when run twice; the 00:10 guard |
| `buildToday` | placement by part; anytime to the shelf; set-aside detection; target-reached weekly goal to the shelf with cue; `once` done on an earlier day hidden; `allDueDone` false with zero due rows; routine dedupe |
| `notDueCue`, `scheduleSummary` | every schedule kind |
| `beadView`, `rhythmBand`, `beadsAltText` | knot versus ring for each schedule kind; band boundaries 0.15, 0.40, 0.65, 0.85 |
| `validateGoal`, share mapping, `parseLink`, `suggestTiny`, `addDays` across a month end and a daylight-saving change | |

`e2e.play.mjs` covers acceptance item 15 plus items 3, 4 and 6 on phone A, with one `shot` of Today, the
editor, goal detail and the ideas library.

### 11.4 What Forage relies on from `pet-cove-kit`

All rows are confirmed against the kit, with the exceptions noted.

| Kit behaviour relied on | Used in |
|---|---|
| `useToday()` returns every item due today **or done today**, both lanes, excluding items with `pausedUntil > today`, with `done` and `target` (`schedule.perDay ?? 1`) | 4.3 |
| `isDue` is false while `pausedUntil > day` and for `anytime` items | 4.3, 4.5 |
| `saveCareItem` with `pausedUntil` or `archivedAt` set to `undefined` (or left out) clears the field | 4.5, 3.5 |
| `completeCareItem(id, { tiny })` is optimistic, resolves offline, and returns `undoUntil` and optional `cheer` (cheers come after the kit's v1); it rejects with `CoveError('done-for-today')` at the target | 4.4, 4.10, 4.12 |
| `logCare({ refId: itemId })` from any module counts toward that item's `done` | 4.7 |
| `rhythmBeads` returns `rest` for Low Tide days and the score is frozen on them | 4.6, 4.9 |
| Item documents with `share: 'me'` are private; flagged items never expose schedule, pause, anchor, tiny text or area to the partner | 2.1 |
| `useCareRange` returns my entries for any range of at least 60 days | 4.6, 4.13 |

### 11.5 Requests to other owners

1. **Services owner (open):** scheduling. `notify.me({ feature, title, body?, link?, kind?, key? })` exists but sends
   at once; there is no `at` and no way to cancel a future one. Until there is, the note to self is the in-app
   card only.
2. **`pet-cove-kit` (answered):** the "same kind repeated in a day" Warmth rule counts by care kind, not per goal,
   on purpose. From the fourth plain goal of a day each tick earns 1 Warmth. Growth, beads, rhythm and tides are
   unaffected. Show the amount in `CareToast` as it comes; no Forage copy may promise a fixed amount per goal.
3. **`pet-calm`, `pet-checkin`, `pet-journal`, `pet-loom`, `pet-rituals` (answered):** their specs honour
   `item=<careItemId>` and the encoded `/f/...` form of `from`.
4. **`pet-holdfasts` (answered):** accepts `/?item=<itemId>`.

### 11.6 Risks

- **Kit not finished when Forage is built.** Build logic, content and screens against the type sketch first;
  the kit lands its `types.ts` and stubs in wave 0.
- **Gestures fighting scroll.** Use `touch-action: pan-y` on rows, lock to horizontal only after 12 px of
  mostly-horizontal movement, and cancel long-press on any 10 px move. Test on a real phone width.
- **A share level lowered after the partner has seen the title.** The kit cannot un-reveal a document; the
  editor's one-line notice covers the expectation.
- **The shared wallet.** Area milestones add Shells to the couple's wallet. The reason text is generic so a
  wallet history cannot leak an area or a goal name.
- **Too many goals.** The cap of 30 and the big-haul hint are the only brakes; resist adding "focus" modes
  until people ask.

### 11.7 v1 versus later

**v1 (must ship):** Today with part-of-day groups, tick, tiny version by long-press, untick, Not today, the
Whenever shelf and set-aside line; goal editor with tiny version, anchor, six schedule kinds, part of day,
area chip, launch target and share dial; goal detail with the 14-bead rhythm string and rhythm frond; rest and
tuck away with `/tucked`; the 120-idea library with search and filters; launch goals; Low Tide panel;
finish-line cheer display with paw-wave; shared-lane rows; deep links; all empty, offline and unpaired states.

**v1.1 (specified above, build next):** routines with the three starters; areas with kelp patches and weekly
milestones; times-a-day counters; the daily note to self and `/settings`; kept ribbons.

**Later:** custom areas; drag to reorder rows; counting non-goal care (a breath session started in Still
Water) toward an area; shared-lane steps inside a routine; a "try my favourite" hand-off that sends one of my
goals to my partner as an invitation through Holdfast Garden; a home-screen widget.

---

## Changes

Corrected against the kits and sibling specs as they stand. If you already coded one of these, please adjust it.

- The `checkin` launch path is `/new`, not `/` (6.7; also `content/launches.ts`).
- `saveCareItem` clears optional fields that are left out: always pass the whole item (4.5).
- "Peek at my list" needs `useToday({ evenIfResting: true })` (4.9).
- Cheers are not in the kit's v1 (4.10, checklist 14); requests 2 to 4 are answered (11.5).
