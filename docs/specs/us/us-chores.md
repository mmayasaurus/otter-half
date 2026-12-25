# `us-chores` — Shipshape

Kind: feature · Size: M · Priority: 3 · Route: `/f/us-chores` · Depends on: `us-common-kit`, `us-plan-kit`
Collections: `us-chores.areas`, `.routines`, `.completions`, `.pauses` · Channels: none · Presence keys: none

`docs/BRIEF.md` and `docs/PLATFORM.md` are binding. Kit names quoted here come from `docs/specs/us/us-common-kit.md`
and `docs/specs/us/us-plan-kit.md`; where a kit's `index.ts` differs, keep the behaviour described here and adapt
the call. Section 11.4 lists every place where this spec deliberately departs from another document.

---

## 1. Summary and fantasy

The couple's shared places are a small harbour. The kitchen is a boat, the bathroom is a boat, the plants are a boat.
Each boat carries a few routines ("wipe the counters", "water the plants"), and a routine is never late: it is only
more or less fresh. When an area has been looked after, its boat flies all its flags. When it has not, the flags come
down and a bit of weed gathers at the waterline. Nothing turns red and nobody's name is attached to the weed.

It is a chores tool designed to reduce arguments, not to supply evidence for them. It answers three questions:

1. **What would be good to do now, with the time I have?** ("What needs love?")
2. **Is someone already on it?** (Dibs, Done.)
3. **Did anyone notice?** (one-tap thanks, which lands in the Sea-Glass Jar.)

It refuses to answer a fourth: "who did more?"

**First thirty seconds.** An empty harbour at dusk and one button: "Launch a boat". Tap Kitchen: a little hull slides
in with a splash and ten ready-written routines appear, three already chosen. Tap "Launch". The boat bobs, two
routines are ready, the others are spread over the coming days so nothing lands in a heap. Tap Done on "Wipe the
counters": a sponge sweeps across the row, the bar refills and a flag runs up the mast.

**After a month.** The harbour looks like their home. "What needs love?" is the reason to open it: three taps from
"I have ten minutes" to a list that really takes ten minutes. The app notices that the sheets really want doing every
18 days rather than 14 and offers to change the *interval*, not the people. Bin night appears on the home screen the
evening before and at no other time. Every done thing can be thanked in one tap.

**Not in this module.** One-off jobs (that is Lists), money (The Tab), dated plans (Calendar), and negotiation about
who does what (a conversation; the module offers a link to Chat for it).

---

## 2. Modes and two-player model

**Model: shared state, fully useful for one person.** Manifest: `models: ['shared-state']`, `soloPlay: 'full'`,
`offlineSolo: true`, `needsPartner: false`, `featurable: false`, `shelf: 'plan'`. Everything is synced documents.
Dibs is the only compare-and-set. There are no private documents, no channels, no turns.

| Situation | Phone of the one acting (Alex) | Partner's phone (Sam) |
|---|---|---|
| Alex taps **Done** | Bar refills, row reads "Done today", Undo for the rest of the day | Same row updates live: "Done today · Alex" with the chip "I saw that" |
| Sam taps "I saw that" | Badge "Sam saw that" on the row and one inbox line (sent by the kit) | Chip fills: "Seen — thank you" |
| Alex calls **Dibs** | Row shows Alex's dot and "You've got this one today" | Row shows "Alex has this one today". Done still works; Dibs does not |
| Both tap Done on the same routine | One completion. Whoever tapped second sees "Already done, nice timing" | The other sees nothing unusual |
| Alex takes a routine **start to finish** | Marked with Alex's dot, freshness only visible to Alex | Moves to the folded line "In Alex's hands"; no bar, no suggestions |
| Alex turns on **away** | Harbour dims, every bar holds still | Same, with "Everything's holding still until Sunday" |
| Either edits an area or routine | Saved at once | Updates live |

**Partner away.** Nothing waits for them. All of the module works alone. Their earlier completions stay visible, and
mine will be there when they next open the app.

**Offline.** Every control works. Rows with unsynced changes show the kit's `SyncWave`. Two offline phones that
complete the same routine write the same completion document, so the result is one completion with two names in it
(4.5). Dibs claimed offline is optimistic and is corrected on reconnect (4.7).

**Not paired yet** (`usePartner() === null`). Everything except thanks, Dibs, "together" and the friendly tally, whose
controls are not rendered. When the partner joins they see the whole harbour as it is.

**Not living together.** An area has a "whose place" tag: `both`, or one member. Areas at my partner's place are shown
in their own group "At Sam's" and stay out of my "What needs love?" and my home-screen line unless I switch that on
(9.2). Nothing in the copy says "home", "house" or "our place" by default.

**Two time zones.** A completion is stamped with the *doer's* local day. Freshness is worked out against the
*viewer's* `useToday()`. A mark dated tomorrow by a partner further east counts as done today for the viewer.

**What this module never does** (binding, and tested by the copy check in 10):

- never uses the words late, overdue, missed, behind, forgot, should, "you haven't", nor a red token (`bad`) on a
  routine or area;
- never attaches a name to staleness; "Last done 12 days ago" has no name, and a name appears only on a done thing;
- never shows a per-person count, share, chart or streak, except the friendly tally that both switched on (4.10);
- never sends the partner a notification about a routine that is ready, or about an owned routine at all;
- never lets one person assign a routine to the other (4.8).

---

## 3. Screens and flows

`App.tsx` calls `useUs()` once and switches on `useNav().match`. Unknown paths and ids redirect to `/`.
Every screen uses `Screen` with a title and a back action except the harbour.

| Path | Screen |
|---|---|
| `/` | Harbour (3.1) |
| `/new`, `/new?area=<areaId>` | Launch a boat / add routines (3.2) |
| `/area/:areaId` | One area (3.3) |
| `/routine/:routineId` | One routine (3.4) |
| `/routine/:routineId/edit` | Edit form (3.4) |
| `/love`, `/love?size=ten\|half\|proper` | What needs love? (3.5) |
| `/done/:completionId` | One completion; opens the routine with that entry highlighted |
| `/week`, `/week/:day` | Together view for the week containing `:day` (3.6) |
| `/away` | Away and resting (3.7) |
| `/removed` | Recently removed: areas and routines, 30 days, Restore |
| `/settings` | The settings block (9.2) as a screen |

**Reading the query.** `useNav().path` has no query string, and a change of query alone does not re-render through
it. Read `?area=` and `?size=` with wouter's `useSearch()` and `URLSearchParams`; ignore unknown values.

`UsRef` kinds published: `area`, `routine`, `done`, `week` (`week` id = first day of that week).

### 3.1 Harbour (`/`)

Top to bottom at 360 px:

1. **Header**: "Shipshape", overflow menu: Add a routine, Away and resting, Recently removed, Settings.
2. **Harbour strip**: a `surface-2` card, 160 px high, with water and up to six boats side by side (horizontal snap
   scroll inside the card when there are more). Tapping a boat opens its area. Under it one line of copy from the
   harbour lines (6.3) chosen by overall state.
3. **"What needs love?"** primary button, full width.
4. **Today** (only when not empty): schedule routines that are `soon` (4.3) and routines I have Dibs on. Same row as
   in the area screen.
5. **Areas**: one card per area in `pos` order: small boat, name, a band word ("Fresh", "Drifting", "Ready for some
   love", "Calling"), an aggregate bar, and "2 ready" in `ink-2` when any routine is ready. Areas at the partner's
   place follow under "At Sam's".
6. **Lately**: completions of the last 3 local days, newest first, at most 8: "Alex · Watered the plants · today" with
   `ThanksStamp` (compact) and `SyncWave`. "See the week" opens `/week`.
7. **Fab** "+" → `/new`.

States: **empty** → `EmptyState` with an empty jetty, "A quiet harbour", "Pick the places you look after. Two or three
is plenty.", action "Launch a boat". **Away** → water dims, boats are roped to the jetty with furled flags, a card
replaces blocks 3 to 5: "Everything's holding still until Sunday" with "We're back" and "Change the day"; Lately stays.
**Offline** → one quiet line "Offline. Everything still works." **Everything fresh** → block 3 stays, its caption says
"Nothing's calling. Enjoy it."

### 3.2 Launch a boat and add routines (`/new`)

Step 1, without `?area`: "Which boat?" Grid of the ten starter areas (6.1) not already launched, existing areas, and
"Somewhere else" (name, emoji, whose place, hull). Only one area at a time; the last step offers "Launch another".

Step 2: the starter routines of that area as `Checkbox` rows: title, `describeRepeat` text, effort chip. The three
marked `pick: true` are preselected for a new area, none for an existing one; starters already present are shown
ticked and disabled with "Already aboard". Tapping the interval text opens the `RepeatPicker` for that row before
adding. Above the list a `QuickAddBar` (`mode: 'todo'`, placeholder "Add your own, e.g. bins every thu"). Added
routines join the list ticked.

Step 3: button "Launch" (new area) or "Add 4 routines". On write: hull slides in, splash, then the area screen.
Caption once: "Two are ready now. The rest are spread out so they don't all arrive together."

Leaving without tapping the button writes nothing, except that a typed custom draft is kept in `sessionStorage`.

### 3.3 Area (`/area/:areaId`)

Header with a large boat, name, place chip, menu (Rename, Emoji and hull, Whose place, Move up / Move down, Remove).
Then routines in this order: `soon` first, then by `f` descending, then title. Groups:

- **main list**;
- **Resting** (folded): paused routines, "Resting until 1 April" or "Resting", with "Wake it up";
- **In Sam's hands** (folded): partner-owned routines, title and emoji only (4.8).

**Routine row** (component `RoutineRow`, used everywhere):

```
[emoji] Water the plants                    ( Done )
        ▓▓▓▓▓▓▓▓░░░░  Drifting · last done 7 days ago
        [Medium]  [Sam has this one today]
```

- Tap the body: `/routine/:id`. Tap **Done**: completes (4.5). Long-press or the row menu: Dibs, "We did it together",
  Let it rest, Edit.
- After Done, the button is replaced by "Done today" plus **Undo** when the mark is mine, or the doer's `WhoDot` and
  `ThanksStamp` when it is the partner's.
- Second line, first match wins: `Done today` · `Tomorrow is the day` / `Today is the day` (schedule, `soon`) ·
  `Settling in` (seed was guessed) · `Not done yet, so it's ready` (no base) · `Last done yesterday` /
  `Last done {n} days ago` / `Last done {formatDay}` when more than 60 days.

### 3.4 Routine (`/routine/:routineId`)

Card with the freshness ring, band word, Done / Undo, Dibs, "We did it together". Below: "Comes round" with
`describeRepeat` and the next day ("Around Thu 21 Jan" for after-done, "Thu 21 Jan" for schedule); effort; who
("Whoever gets to it" or "Alex, start to finish"); note; `ThreadButton` for the routine ref; **History**: last 20
completions with day, name(s) and `ThanksStamp`; the interval suggestion card when present (4.9); Let it rest; Edit;
Remove.

If the partner owns it: title, note and "In Sam's hands, start to finish. They notice it, plan it and do it."; actions
are Done ("I covered this one") and "Ask to swap" → `handoff` to `us-chat` `compose` when `canHandoff` says so, with
the prefilled text "Could we talk about {title}?" No ring, no last-done line, no Dibs.

**Edit form**: title (1 to 60 characters), emoji, area (`Select`), `RepeatPicker` (`allowAfterDone`,
`weekStartsOn` from the profile), effort (`SegmentedControl` Quick / Medium / Big with captions "about 5 min", "about
15", "about 40"), who (`SegmentedControl` "Whoever gets to it" / "Me, start to finish"), note (`TextArea`, up to 280),
"Roughly when was it last done?" (chips Today, Yesterday, Last week, Last month, Pick a day, Not sure; only while the
routine has no marks). Save writes only changed fields. If the routine is removed by the partner while I edit, Save
restores it with my changes and toasts "Brought it back with your changes".

### 3.5 What needs love? (`/love`)

1. Three large cards: **Ten minutes**, **Half an hour**, **A proper go**. The last choice is remembered on the device.
2. The haul: 1 to 5 `RoutineRow`s with "About 25 minutes in all", each with a small **Swap** button, and "I'll take
   these" (Dibs on all of them at once; not rendered when unpaired).
3. Rows complete in place and stay visible. If the partner does one meanwhile it flips to "Done today · Sam".
4. When every row is done: "That's the lot." with a line from 6.3, buttons "Another little bit" and "Back to harbour".

The haul is local to this phone (component state mirrored to `sessionStorage`: `{ size, ids, swappedOut, day }`,
discarded when the day changes or a listed routine disappears). Partners can have different hauls at once.

**Nothing available**: "Everything's shipshape. Go and be somewhere else." If only bigger jobs are left: "Nothing that
fits ten minutes, but {title} would love half an hour", with a button that switches size.

### 3.6 Together (`/week`)

Heading "This week" (previous weeks with chevrons, back to 26 weeks). A harbour picture with one flag per completion on
a rope across it (at most 40 flags drawn, then "and more"). Large text: "You took care of 14 things." and "You thanked
each other 6 times." (4.10). A list of things done, grouped by area with counts ("Kitchen 5"), **without names**. When
the tally is active, one extra line at the bottom (4.10). Empty week: "A quiet week in the harbour."; no thanks line at
zero. The copy says "You" for the pair, also when one person did everything.

### 3.7 Away and resting (`/away`)

- **We're away**: from (default today) and "Back on" (optional; the day they are back). Save → toast "Everything's
  holding still". Planned future away periods are listed and can be removed.
- **Resting routines**: list with "Wake it up".

"Let it rest" on a routine is a `Sheet`: A week, A month, Until a day, Until I say.

### 3.8 Home surfaces

- `quickActions`: `{ id: 'love', label: 'What needs love?', icon: '🧽', link: link('us-chores','/love') }` and
  `{ id: 'add', label: 'Add a routine', icon: '⛵', link: link('us-chores','/new') }`.
- `todayItem` (hook, reads routines and pauses only). Not away. First match:
  1. my held Dibs, not done → `{ label: title, state: 'open' }`;
  2. a `soon` schedule routine that is not paused, not partner-owned, not dibbed by the partner, and in scope for me →
     label `"{title} today"` or `"{title} tomorrow"`, `open`;
  3. a routine from 1 or 2 completed today by anyone → `done`;
  4. `null`. A merely ready routine never appears here.
  Common fields: `id: 'us-chores.' + routineId`, `icon: emoji`, `link` to the routine, `order: 60`.
- `widget`: a small card with up to four boats, "3 would love a hand" or "All fresh", tapping opens `/love` or `/`.

---

## 4. Rules and mechanics

### 4.0 Constants (`constants.ts`)

| Name | Value | Meaning |
|---|---|---|
| `MAX_AREAS` / `MAX_ROUTINES` | 24 / 200 | Live documents; Add is disabled with "The harbour is full. Let one go first." |
| `TITLE_MAX` / `AREA_NAME_MAX` / `NOTE_MAX` | 60 / 24 / 280 | Characters after trimming |
| `EFFORT_MIN` | `{1: 5, 2: 15, 3: 40}` | Minutes for quick, medium, big |
| `HAUL` | `ten {10, 2}`, `half {30, 4}`, `proper {75, 5}` | Minutes budget, most items |
| `SCHEDULE_CAP` | 1.4 | A fixed-day routine never becomes "calling" |
| `SOON_GAP` | 3 | Smallest gap between fixed days that earns an "evening before" |
| `LATELY_DAYS` / `LATELY_MAX` | 3 / 8 | Lately block |
| `UNDO_DAYS` | 0 | Undo on the same local day only |
| `KEEP_COMPLETIONS_DAYS` / `KEEP_PAUSES_DAYS` | 400 / 800 | Housekeeping |
| `TUNE_MIN_GAPS`, `TUNE_HI`, `TUNE_LO`, `TUNE_QUIET_DAYS` | 4, 1.4, 0.6, 60 | Interval suggestion |

### 4.1 Where the truth lives

A routine stores **facts**, never results. Facts: its rule, an optional `seed` ("roughly last done"), and one mark per
member (the last time *that member* did it). Last done, due day, freshness and cycle are always derived by one pure
function (`derive`). Consequences the builder must keep:

- each member writes only `marks[me]`, so two phones never overwrite each other;
- editing the rule or a pause needs no migration of stored dates;
- a resume can be tapped on both phones without shifting anything twice.

### 4.2 Pauses

A pause is a span of days `[from, to)`: `to` is the first day back and is not paused; `to: null` means open and is
treated as `9999-12-31`. Two kinds: one routine (`routineId`) or away (`routineId: null`). Spans for a routine are its
own pauses plus all away pauses, soft-deleted ones excluded, and spans with `to <= from` have no effect.

- **Paused days** between two days is the size of the *union* of the spans inside them. A resting routine during a
  holiday is counted once.
- **Resume shifts the due day by the paused duration, never the last-done fact.** The architect's brief asks for
  last-done dates to shift forward on resume and never be rewritten to a date inside the pause. Rewriting the stored
  date can break its own second half (done on the 1st, away from the 5th to the 15th: 1 + 10 = the 11th, inside the
  pause). So the stored date is never touched: "Last done" keeps showing the real day, and the paused days are
  subtracted from its age. The visible result is what was asked for: nothing gets staler while paused.
- **We're back** on day D sets `to: D` on every open or current away pause (one batch). "Wake it up" does the same
  for the routine's own pause. If D equals `from`, the pause simply has no length.
- Ids are deterministic so both phones starting the same pause on the same day write one document: `away.<yyyymmdd>`
  or `<routineId>.p<yyyymmdd>` from `from`. If both set different end days, the last write wins; either can change it.
  Starting a pause again on a day that already has one overwrites `to` with the new choice.
- A paused routine can still be completed; the completion counts, and it does not end the pause.

### 4.3 Deriving state (`logic/derive.ts`, binding)

`LocalDay` strings compare correctly with `<`. `addDays`, `diffDays`, `cycleKey`, `freshness`, `freshnessBand`,
`intervalDaysOf` and `nextOccurrence` come from the plan kit. `rule` is already normalised.

```ts
const later = (a: LocalDay, b: LocalDay) => (a > b ? a : b);
export const isPausedOn = (spans: Span[], d: LocalDay) => spans.some((s) => s.from <= d && d < s.to);

/** Size of the union of the spans inside [from, to). */
export function pausedDays(spans: Span[], from: LocalDay, to: LocalDay): number {
  let n = 0;
  let cur = from;
  for (const s of [...spans].sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0))) {
    const a = later(s.from, cur);
    const b = s.to < to ? s.to : to;
    if (b > a) { n += diffDays(b, a); cur = b; }
  }
  return n;
}

/** Latest fixed day on or before d, or null. */
function gridAtOrBefore(rule: ScheduleRule, d: LocalDay): LocalDay | null {
  if (d < rule.anchor) return null;
  const k = cycleKey(rule, d).slice(1);
  const g = `${k.slice(0, 4)}-${k.slice(4, 6)}-${k.slice(6)}`;
  return g <= d ? g : null;
}

export function derive(r: Pick<Routine, 'repeat' | 'seed'>, marks: Mark[], spans: Span[], today: LocalDay): Derived {
  let base: LocalDay | null = r.seed ?? null;      // the real last-done day
  let covered: LocalDay | null = base;             // the latest day already taken care of
  for (const m of marks) {
    base = base === null ? m.day : later(base, m.day);
    const c = later(m.covers, m.day);
    covered = covered === null ? c : later(covered, c);
  }
  const paused = isPausedOn(spans, today);
  const rule = r.repeat;

  if (rule.mode === 'after-done') {
    if (base === null) return { base, cycle: 'first', due: today, f: 1, soon: false, paused };
    const nominal = nextOccurrence(rule, today, base)!;
    const p = today > base ? pausedDays(spans, base, today) : 0;
    const f = freshness(base, Math.max(1, diffDays(nominal, base)), today, p);
    return { base, cycle: cycleKey(rule, base), due: addDays(nominal, p), f, soon: false, paused };
  }

  // Fixed days. Days inside a pause are skipped; earlier days never pile up, only the latest open one counts.
  const lo = covered === null ? rule.anchor : addDays(covered, 1);
  let open = gridAtOrBefore(rule, today);
  while (open !== null && open >= lo && isPausedOn(spans, open)) open = gridAtOrBefore(rule, addDays(open, -1));
  if (open !== null && open < lo) open = null;
  const next = nextOccurrence(rule, covered === null ? today : later(covered, today));
  const beforeNext = next === null ? null : gridAtOrBefore(rule, addDays(next, -1));
  const roomy = next !== null && (beforeNext === null || diffDays(next, beforeNext) >= SOON_GAP);
  let due = open;
  if (due === null || (due < today && next === addDays(today, 1) && roomy)) due = next;
  if (due === null) return { base, cycle: null, due: null, f: 0, soon: false, paused, finished: true };
  let start = gridAtOrBefore(rule, addDays(due, -1)) ?? addDays(due, -intervalDaysOf(rule));
  if (covered !== null && covered > start && covered < due) start = covered;
  const f = Math.min(SCHEDULE_CAP, freshness(start, Math.max(1, diffDays(due, start)), today));
  const soon = due === today || (due === addDays(today, 1) && roomy);
  return { base, cycle: cycleKey(rule, due), due, f, soon, paused };
}
```

`band = freshnessBand(f)`: below 0.6 `fresh`, below 1 `fading`, below 1.5 `ready`, else `calling`. On screen:
**Fresh**, **Drifting**, **Ready for some love**, **Calling**. The bar shows `1 − min(f, 1.5) / 1.5`, never less than
4% so there is always something to see. `doneToday = marks.some((m) => m.day >= today)`.

**Test vectors** (these outputs were produced by running the function above against the real kit code).

`plants`: every 10 days after done, `seed: 2027-01-01`. Away `[01-05, 01-15)` where stated.

| Case | today | due | f | band |
|---|---|---|---|---|
| no pause | 01-05 | 01-11 | 0.4 | fresh |
| no pause | 01-11 | 01-11 | 1 | ready |
| away, first day | 01-05 | 01-11 | 0.4 | fresh, paused |
| away, middle | 01-10 | 01-16 | 0.4 | fresh, paused |
| first day back | 01-15 | 01-21 | 0.4 | fresh; last done still 01-01 |
| later | 01-21 | 01-21 | 1 | ready |
| done on 01-08 while away | 01-20 | 01-25 | 0.5 | fresh, cycle `d20270108` |
| open pause from 01-05 | 03-01 | 03-07 | 0.4 | fresh, paused |

Union: `[01-05,01-15)` + `[01-10,01-20)` inside `[01-01,02-01)` is 15; `[01-05,01-20)` + `[01-08,01-10)` is 15;
`[2026-12-20,01-05)` inside `[01-01,01-10)` is 4. Every month after done, seed 01-31: due 02-28, and on 02-14 `f` is
0.5. No seed and no marks: cycle `first`, `f` 1.

`bins`: every Thursday, anchor `2027-01-07`, marked on 01-07 covering 01-07.

| today | due | f | soon | note |
|---|---|---|---|---|
| 01-07 | 01-14 | 0 | no | done today |
| 01-13 | 01-14 | 0.857 | yes | evening before |
| 01-14 | 01-14 | 1 | yes | |
| 01-16 | 01-14 | 1.286 | no | still offered, not "soon" |
| 01-19 | 01-14 | 1.4 | no | capped |
| 01-20 | 01-21 | 0.857 | yes | rolls to the new day; the 14th is gone |
| 01-13 after a mark on 01-13 covering 01-14 | 01-21 | 0 | no | put out the evening before |
| 01-22, away `[01-12, 01-22)` | 01-28 | 0.143 | no | both skipped |
| 01-21, away `[01-12, 01-21)` | 01-21 | 1 | yes | back on bin day |

Every day from 01-07, last marked 01-07, today 01-10: due 01-10, `f` 1 (one, not three). With `until: 2027-01-14` and
that day covered: `finished: true`; the row says "All done with this one" and offers Remove.

### 4.4 Area freshness

`m` = mean of `min(f, 1.5)` over the area's counted routines; band = `freshnessBand(m)`, bar as in 4.3. Counted: live,
not paused, not finished, not partner-owned (so the two phones can legitimately show different boats). No counted
routines → no bar, the word "Resting" if any are paused, otherwise "Nothing aboard yet". "N ready" counts counted
routines with `f >= 1` or `soon`, excluding `doneToday`.

Boat: `fresh` five flags, `fading` three, `ready` one flag and a little weed, `calling` no flags and more weed. The
harbour line uses the mean of the area means.

### 4.5 Done

`planDone` decides what a tap covers:

```ts
export function planDone(s: Derived, rule: RepeatRule, today: LocalDay): { cycle: string; covers: LocalDay } {
  // An extra go early in a fixed-day cycle refreshes the bar but does not cancel the coming day.
  if (rule.mode === 'schedule' && s.f < 0.6 && s.due! > today) return { cycle: 'x' + today.replace(/-/g, ''), covers: today };
  return { cycle: s.cycle!, covers: rule.mode === 'schedule' ? later(s.due!, today) : today };
}
```

Vectors for `bins`: on 01-08 `{x20270108, 01-08}` and Thursday the 14th is still due with `f` 1; on 01-12
`{s20270114, 01-14}`; on 01-13 `{s20270114, 01-14}`; on 01-16 `{s20270114, 01-16}` and the next due is 01-21.

Steps on tap:

1. Re-read the routine from the cache and derive again. If `doneToday` is now true, write nothing and toast "Already
   done, nice timing".
2. `id = ${routineId}.${cycle}`. Note whether `completion.by[me]` existed before (`firstTime`).
3. One `db.batch` without `ifRev`:
   - `merge` completion `id`: snapshot fields, `day` (only if the document does not exist yet), and
     `by: { [me]: { at: now(), day: today, off: null } }`;
   - `merge` routine: `marks: { [me]: { day: today, covers, cycle, at: now(), prev: <my old mark without prev, or null> } }`.
4. Sponge effect, sound, haptic. If `firstTime`: `moment('routine.done.light' | '.medium' | '.heavy', { about: weekRef })`
   from the effort tier, once, with **no `key`** (a key would bypass the daily cap and repeat the feed line).
   `weekRef` makes the feed line open the week and not single out a job.

**Idempotence.** For after-done rules the cycle is named after the last-done day, for fixed days after the day itself,
so two phones that have not seen each other compute the same id. The completion then holds two entries. It counts as
one thing done. **Doer** = the entry with the smallest `at` among entries that are not `off` (ties: smaller member id).

**"Already done, nice timing".** After each own completion remember the id in memory and in `localStorage`
(`us-chores.mine`, last 20, today only). When that document is confirmed (not pending) and holds another member's
non-`off` entry with an earlier `at`, toast once and forget it. The later person keeps their entry and reward: they
really did it.

**We did it together** (partner present in the pair, row menu or routine screen): same as Done plus `together: true`.
If the routine is already done today by either of us, it only merges `together: true`. Rows read "Done together today".
Only the tapping phone calls `moment`. `ThanksStamp` is shown to each person, addressed to the other.

**Undo** (only while `marks[me].day === today`): batch of `merge` completion `by: { [me]: { off: true } }` and, if I set
it, `together: null`; `merge` routine `marks: { [me]: prev ? { ...prev, prev: null } : null }`. A second Done
reuses the document and clears `off`; `by[me]` existed, so no second reward. A completion whose entries are all `off`
is not counted or listed. The partner's entry is never touched. If the partner also marked it, the routine stays done.

### 4.6 What needs love?

Candidates: live, not paused, no away today, not `finished`, not `doneToday`, not partner-owned, not dibbed by the
partner, area in scope for me, and `f >= 0.6` or `soon` or dibbed by me.

```ts
const score = (c) => Math.min(c.f, 2) + (c.soon || c.mineByDibs ? 1 : 0);
export function haul(cands: Cand[], size: HaulSize, swappedOut: string[] = []): { ids: string[]; minutes: number } {
  const pool = cands.filter((c) => !swappedOut.includes(c.id))
    .sort((a, b) => score(b) - score(a) || a.effort - b.effort || (a.id < b.id ? -1 : 1));
  let left = HAUL[size].minutes;
  const ids: string[] = [];
  const take = (c: Cand) => { ids.push(c.id); left -= EFFORT_MIN[c.effort]; };
  if (size === 'proper') { const big = pool.find((c) => c.effort === 3); if (big) take(big); }
  for (const c of pool) if (ids.length < HAUL[size].items && !ids.includes(c.id) && EFFORT_MIN[c.effort] <= left) take(c);
  return { ids, minutes: HAUL[size].minutes - left };
}
```

Vectors, pool `oven(3, 1.2) floors(2, 1.6) sink(1, 1.1) plants(1, 0.8) bins(1, 0.857, soon) sheets(2, 0.7)`:
ten → `bins, sink` (10 min); half → `bins, floors, sink, plants` (30); proper → `oven, bins, floors, sink, plants`
(70); ten with `bins` swapped out → `sink, plants`; ten with only `oven` → empty.

**Swap** adds the id to `swappedOut`, recomputes, keeps rows already completed at the top, and puts the newcomer in the
same position. When nothing can replace it the row just leaves, with "That's everything that fits". The haul is
computed once when opened and after Swap, "Another little bit" or a change of size; it does not reshuffle live.

### 4.7 Dibs

`dibs: { by, at, until, cycle }` on the routine. **Held** when `now() < until` and `cycle` equals the derived current
cycle, so completing the routine ends the claim without another write. `until` = the claimer's next local midnight in
epoch ms, found by bisection on the local date so clock changes are right.

- **Claim**: if the routine is pending or `rev` is 0, `db.flush()` with a 3 s limit (on failure claim optimistically).
  Then `db.merge(ROUTINES, id, { dibs }, { ifRev: rev })`. `ConflictError` → re-read: held by the partner → toast "Sam
  already has this one"; otherwise retry, at most 3 times. `OfflineError` → plain `merge`; if on reconnect the
  partner's claim stands, toast once "Sam got there first".
- **Let go**: `merge { dibs: null }`, holder only.
- A claim blocks only the other person's Dibs. They can still complete the routine; no message mentions the claim.
- Partner-owned routines have no Dibs. My own routines do not need it (the button is not shown).
- "I'll take these" runs the claims one after the other and drops from the haul any the partner holds.

Lapsing is silent. The app never says that a claim was not followed by a completion.

### 4.8 Start to finish

`owner: MemberId | null`. `null` is "whoever gets to it". An owner does the noticing, the planning and the doing, so
the other person's phone stops talking about it: no bar, no last-done, no aggregate, no suggestion, no today line.

- I can take a routine only for **myself**, and only while it is unowned; I can hand it back at any time.
- A quick add that names the partner (`@sam`) creates an unowned routine and toasts "Left it open. People pick their
  own here."
- Taking ownership uses the same compare-and-set as Dibs with `owner` in place of `dibs`. Offline: disabled with the
  caption "Needs a connection" (the only control in the module that does this, because a silent double claim would
  break the promise).
- A non-owner's completion counts as usual and is thanked as usual.

### 4.9 Interval suggestion

For after-done routines with at least `TUNE_MIN_GAPS` gaps between consecutive completed days (last 6 completions):
effective gap = days between minus paused days, ignoring gaps under 1. `ratio = median / interval days`. If
`ratio >= 1.4` or `<= 0.6`, suggest the value nearest to the median from
`[1,2,3,4,5,7,10,14,21,30,45,60,90,120,180,365]` (ties go to the longer) when it differs from the current interval.

Card on the routine screen only: "This seems to want doing about every 21 days rather than 14. Shall we go with that?"
Buttons "Yes, 21 days" (writes the rule as days) and "Leave it" (`tuneQuietUntil = today + 60`). No names, no history
of gaps, no push. Example: interval 14, gaps 19, 21, 22, 20 → median 20.5, ratio 1.46, suggestion 21.

### 4.10 The week, and the friendly tally

Week = `startOfWeek(today, profile.weekStartsOn)` for 7 days. **Things** = completions with at least one non-`off`
entry whose doer's `day` is in the week, each counted once. **Thanks** = `useThanks({ kind: 'stamp' })` filtered to
`about.module === 'us-chores'` and to stamps made in the week, both directions together.

**Friendly tally**: `useMutualOptIn('us-chores.tally')`. While `active`, `/week` for the current week gains one plain
line "Friendly tally: Alex 8 · Sam 6", names in member order (never sorted by score), no bar, no colour, no winner,
no older weeks. A completion counts for every member with a non-`off` entry, and for both when `together`. Either
switch going off removes it on both phones at once. In Settings the switch says "Only shows if you both want it. Either
of you can turn it off." and does not reveal the partner's position.

### 4.11 Adding

- **Starter routine id** `${areaId}.${slug}`; **starter area id** = its slug. Written with `db.merge` plus
  `deletedAt: null, deletedBy: null`, so both partners launching "Kitchen" converge and a removed one comes back with
  its marks. Custom areas and routines use `newId()`. Every routine id is at most 60 characters (completion ids stay
  under 80).
- **Quick add to rule** (`toRoutineRule`): no repeat → after done, 1 week. `after-done` → as parsed. A schedule with
  explicit weekdays or a month day ("every thu", "on the 1st") → schedule, anchored on `firstOccurrence(rule, today)`.
  Any other schedule ("every 3 days", "every 2 weeks") → after-done with the same interval, years as 12 months: after
  done is the default here. Effort defaults to Quick, `note` is kept, `day` and `time` are ignored. An empty title is
  refused by the bar.
- **Spreading** for after-done starters added together (`spread`): sort by effort then id. The first two get no seed
  (ready now). The remaining `n` get `seed = today − floor(intervalDays × x)` with `x` falling evenly from 0.85 to 0.15
  (`0.5` when `n` is 1) and `seedGuess: true`. Vector, today 2027-01-15, `a(1, 3d) b(1, 7d) c(2, 7d) d(2, 14d) f(2, 10d)
  e(3, 30d)`: a, b none; c 01-10; d 01-07; f 01-12; e 01-11. A guessed seed is never shown as a last-done date and is
  replaced when someone answers "Roughly when was it last done?" (`seedGuess: null`).
- Fixed-day starters ask for the day in the picker; the default weekday is today's.

### 4.12 Removing and housekeeping

Kit `softDelete` / `restore`; toast with Undo. Removing an area removes its live routines in the same batch (more than
99: several batches, area last) and stamps them with `withArea: true`; restoring the area restores exactly those.
A routine whose area is missing or removed while the routine is live is listed under a virtual area "Adrift".

Once per device per day, after first paint and only when online: `purgeRemoved` for areas and routines (kit defaults),
delete up to 50 completions older than 400 days and 50 pauses whose `to` is older than 800 days. Deletes are harmless
if both phones do them.

### 4.13 Edge cases

| Case | Behaviour |
|---|---|
| Midnight passes with the app open | `useToday()` re-renders; "Done today" becomes "Last done yesterday", Undo goes, the haul is discarded |
| Rule edited while the partner completes offline | The mark still applies; the new rule derives from it. The completion keeps its old cycle id |
| Routine removed by one, completed offline by the other | Stays removed; the completion remains in the week with its snapshot title |
| Phone clock wrong by a day | `day` comes from `day.today()`; a mark in the future counts as done today until the viewer's day passes it |
| Both answer "last done" differently | Last write wins on `seed`; the first real mark makes it irrelevant unless it is later |
| Interval longer than history kept | Marks live on the routine, so purging completions changes nothing |
| Fixed day tomorrow, away also starts tomorrow | The evening-before line still shows: it can be done before leaving. Once away starts it is hidden and that day is skipped |
| Fixed day that does not exist (31st) | The kit clamps to the last day of the month |
| Owner's account is the only member | Ownership still allowed; the "In X's hands" group never appears |
| A document fails to parse (unknown rule) | Row shows title, "This one needs a new rhythm", tap opens Edit; no crash |

---

## 5. Data model

All shared, plain documents. `Removable` is the plan kit's `{ deletedAt?, deletedBy? }`.

| Collection | Id | Written by | Notes |
|---|---|---|---|
| `us-chores.areas` | starter slug or `newId()` | either | at most 24 live |
| `us-chores.routines` | `<areaSlug>.<slug>` or `newId()` | either; `marks[m]` by `m` only; `dibs`, `owner` by compare-and-set | at most 200 live |
| `us-chores.completions` | `<routineId>.<cycle>` | either; `by[m]` by `m` only | purged after 400 days |
| `us-chores.pauses` | `away.<yyyymmdd>` or `<routineId>.p<yyyymmdd>` | either | purged after 800 days |

```ts
interface Area extends Removable {
  name: string; emoji: string; hull: 0 | 1 | 2 | 3 | 4; hue: 0 | 1 | 2 | 3 | 4 | 5;
  place: Who;                       // MemberId | 'both'
  pos: string;                      // plan kit order key
}
interface Mark { day: LocalDay; covers: LocalDay; cycle: string; at: number; prev?: Omit<Mark, 'prev'> | null }
interface Dibs { by: MemberId; at: number; until: number; cycle: string }
interface Routine extends Removable {
  areaId: string; title: string; emoji: string; note?: string | null;
  repeat: RepeatRule; effort: 1 | 2 | 3;
  owner?: MemberId | null;
  seed?: LocalDay | null; seedGuess?: true | null;
  marks?: Record<MemberId, Mark | null>;
  dibs?: Dibs | null;
  tuneQuietUntil?: LocalDay | null;
  withArea?: true | null;           // removed together with its area
}
interface Completion {
  routineId: string; areaId: string; title: string; emoji: string; effort: 1 | 2 | 3;   // snapshot
  cycle: string; day: LocalDay;
  by: Record<MemberId, { at: number; day: LocalDay; off?: true | null }>;
  together?: true | null;
}
interface Pause extends Removable { routineId: string | null; from: LocalDay; to: LocalDay | null; by: MemberId; at: number }

interface Span { from: LocalDay; to: LocalDay }
interface Derived {
  base: LocalDay | null; cycle: string | null; due: LocalDay | null; f: number; soon: boolean; paused: boolean; finished?: true;
}
```

Example completion: `kitchen.counters.d20270101` →
`{ routineId: 'kitchen.counters', areaId: 'kitchen', title: 'Wipe the counters', emoji: '🧽', effort: 1,
cycle: 'd20270101', day: '2027-01-03', by: { m_a: { at: 1798970000000, day: '2027-01-03' } } }`.

Merge patches remove a key with `null` and merge nested objects, so a new `Mark` always writes all five fields. Editing
`repeat` must replace it whole: null out the fields the new rule does not have (`weekdays`, `monthDay`, `anchor`,
`until`), then normalise on read.

Settings: `useMySetting('us-chores.partnerPlace', false)`, `useMutualOptIn('us-chores.tally')`. Device only:
`us-chores.size`, `us-chores.mine`, `us-chores.swept` in `localStorage`, all optional and wrapped in try/catch.

Sizes: a routine is under 1.5 KB; a very busy pair (15 completions a day) keeps about 6,000 completions of 350 bytes.
The harbour, routine and week screens load them; `todayItem` and the widget do not.

---

## 6. Content needed

All original, plain and specific. Imperative titles without judgement ("Wipe the counters", not "Clean the disgusting
hob"). No brand names. British or neutral spelling as in the rest of the app. No joke that depends on one partner being
lazy or fussy, no gendered chores, nothing assuming children, a car, a garden or a shared home inside other areas.

### 6.1 Starter areas and routines (`content/starters.data.ts`), 10 areas, 60 routines

```ts
interface StarterArea { slug: string; name: string; emoji: string; hull: number; hue: number; routines: StarterRoutine[] }
interface StarterRoutine { slug: string; title: string; emoji: string; effort: 1|2|3; every: number; unit: 'day'|'week'|'month';
  fixed?: 'weekday' | 'monthDay'; pick?: true; note?: string }
```

| Area (`slug`) | Count | Range to cover |
|---|---|---|
| Kitchen (`kitchen`) | 10 | counters, sink, hob, fridge sweep, oven, floor, tea towels, kettle, cupboards, compost |
| Bathroom (`bathroom`) | 7 | basin, shower, loo, mirror, towels, drains, bath mat |
| Bedroom (`bedroom`) | 6 | sheets, dust, under the bed, bedside, mattress turn, airing |
| Living space (`living`) | 7 | floor, surfaces, cushions, windows, shelves, screens, a ten-minute tidy |
| Laundry (`laundry`) | 5 | darks and lights, folding away, delicates, the machine itself, mending pile |
| Plants and garden (`plants`) | 7 | water, feed, turn to the light, repot, sweep outside, prune, check for pests |
| Pets (`pets`) | 5 | bedding, bowls, brush, tank or litter, supplies check |
| Car and bikes (`wheels`) | 5 | tyres, washer fluid, inside clear-out, chain, wash |
| Admin (`admin`) | 6 | post pile, bills glance, inbox, documents, backups, renewals check |
| Bins and doorstep (`bins`) | 2 | bins out (fixed weekday), sweep the step |

Exactly three `pick: true` per area (two for `bins`), at least one Quick and one Medium among them where the area
allows. Kitchen's third pick is Quick (the two-phone scenario needs two ready Quick routines). Overall about 28 Quick, 24 Medium, 8 Big. Slugs match `[a-z0-9-]{2,24}`.

Ten finished examples:

| Id | Title | Effort | Rhythm | Note |
|---|---|---|---|---|
| `kitchen.counters` 🧽 pick | Wipe the counters | 1 | 2 days | |
| `kitchen.fridge-sweep` 🥬 pick | Fridge sweep: eat it, freeze it, let it go | 2 | 1 week | Just before the shop is the kind moment. |
| `kitchen.oven` 🔥 | Give the oven its spa day | 3 | 3 months | |
| `bedroom.sheets` 🛏️ pick | Fresh sheets | 2 | 2 weeks | |
| `bathroom.shower` 🚿 | Descale the shower head | 2 | 2 months | |
| `living.ten-minute-tidy` 🧺 pick | Ten-minute tidy, one song at a time | 1 | 3 days | |
| `plants.turn` 🪴 | Turn the pots a quarter towards the light | 1 | 2 weeks | |
| `wheels.tyres` 🛞 | Check the tyres | 1 | 1 month | |
| `admin.post-pile` ✉️ pick | Shrink the post pile | 1 | 1 week | |
| `bins.out` 🗑️ pick | Bins out | 1 | fixed weekday | The evening before counts. |

### 6.2 Band words and row copy

Exactly as given in 3.3 and 4.3. They live in `content/copy.ts` with every toast in this spec so the copy check has one
place to look.

### 6.3 Otter deckhand lines (`content/lines.data.ts`), 40 lines

Up to 70 characters, warm and slightly dry. Chosen by `hash(today + state) % n` so both phones show the same line all
day. Harbour: 8 each for `fresh`, `fading`, `ready`, `calling`. Haul finished: 8. Examples:

- fresh: "All flags up. The harbour is showing off a bit."
- fading: "A light breeze, a little weed. Nothing in a hurry."
- ready: "One or two boats would enjoy some attention."
- calling: "The barnacles have started a book club."
- haul finished: "Two flags up and the kettle is still warm."

### 6.4 Art

One parametric inline SVG, `BoatArt({ hull, hue, band, paused, size, decorative })`: five hulls (dinghy, tug, punt,
sailboat, houseboat) from shared parts, a mast rope with five flag slots, weed clumps, a mooring rope and furled flags
when paused. Colours only from semantic tokens (`primary`, `accent`, `together`, `good`, `warn` and their `-soft`
forms). Plus one `HarbourArt` background (water, jetty, sky by theme) and one `SpongeWipe` overlay.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

The module never calls `rewards`, `activity`, `notify`, `stats` or `streaks`. It calls the kit's `moment()` in one
place (4.5).

| Event | Call | Reward (kit table) | Feed |
|---|---|---|---|
| Quick routine done | `moment('routine.done.light', { about: weekRef })` | 1 Shell, 1 XP | "{name} kept things shipshape" 🧽, once per person per day for all three kinds together |
| Medium done | `'routine.done.medium'` | 2 Shells, 1 XP | same line |
| Big done | `'routine.done.heavy'` | 3 Shells, 1 XP | same line |
| "I saw that" | inside `ThanksStamp`; do not repeat | 1 XP | none |

First six of each kind per person per day pay; more still count in `routinesDone` and say nothing about it. No Pearls:
a chore is not a reason to be paid as a couple. No reward, sound or number for Dibs, adding, or clearing a haul.

**Notifications.** None from this module: not for ready routines, not for bin day (that is the home line, on both
phones, only while undone), not for Dibs, not for ownership. The kit's stamp notice ("Sam saw that: {title}") is the
only inbox line that originates here.

**Stats.** The kit's `routinesDone` counter, incremented by `moment()`. It is a number for the Raft and is never split.

---

## 8. Juice and delight

| Moment | What happens | Reduced motion |
|---|---|---|
| Done | Sponge crosses the row in 380 ms with three bubbles; bar refills over 500 ms; a flag runs up in the header boat; `sfx.play('splash')`, `haptics.success()`; `floatText` with the Shells, if any were paid | Bar and flag change at once, 150 ms fade |
| Area turns fresh through my tap | All flags flutter once, `sfx.play('success')` | Flags appear |
| Launch a boat | Hull slides down in 600 ms, splash rings, bobs twice; `sfx.play('whoosh')` then `'splash'` | Fades in |
| Dibs | My dot drops onto the row; `sfx.play('place')`, `haptics.light()` | Dot appears |
| Partner completes something while I watch | Their dot slides in and the bar refills; no sound | Changes at once |
| Haul finished | Small `celebrate`, one deckhand line; both otters (`OtterAvatar`, happiest mood) on the jetty | Static picture |
| Away on | Boats rope up one after another, water dims | Cross-fade |
| Every boat fresh | Lanterns on the jetty after sunset by the device clock (18:00 to 06:00) | Same, static |
| Undo | The sponge goes back the other way, 200 ms, no sound | Changes at once |

Idle: boats bob 2 px over 4 s with offset phases, `transform` only, paused when off screen or the document is hidden.
At most one celebration per haul. Nothing animates for staleness: weed is simply there or not.

---

## 9. Accessibility and settings

### 9.1 Accessibility

- Bands are always words; the bar is `aria-hidden` and the row text carries "Drifting, last done 7 days ago". Colour is
  never the only signal. `calling` uses `accent`, never `bad`.
- Row accessible name: "{title}, {band}, {last done}, {effort}". Done button: "Mark {title} done". Undo: "Undo {title}".
- Long-press always has an equivalent in the row menu button (44 px). Reordering areas is Move up / Move down.
- Boats are buttons named "{area}, {band}, {n} ready"; art inside is decorative.
- A polite live region announces "{title} done", "{partner} finished {title}" (only on the area, haul and harbour
  screens, at most one every 5 s) and toasts.
- 360 px without horizontal page scroll; at 200% text the bar moves below the title and the Done button to its own
  line. Both themes. Focus returns to the row after a sheet closes. After Done, focus moves to Undo.

### 9.2 Settings block (`settings` loader and `/settings`)

| Setting | Scope | Default |
|---|---|---|
| "Include {partner}'s place in my suggestions" (only when such an area exists) | mine | off |
| "Friendly tally" | mutual opt-in | off |
| "Away and resting", "Recently removed" | links | |

Week start comes from the couple's profile in the common kit and is not duplicated here.

---

## 10. Acceptance checklist

1. With no data, `/f/us-chores` shows the empty harbour; launching Kitchen with its three picks and seven other
   starters untouched creates one area and three routines, two ready and one "Settling in".
2. Both partners launch Kitchen while offline; after reconnecting there is one Kitchen and no duplicate routine.
3. All vectors in 4.3, 4.5, 4.6, 4.9 and 4.11 pass as unit tests.
4. Tapping Done writes exactly one completion and one mark, the bar refills, Undo appears; Undo returns the previous
   last-done day and band exactly.
5. Done, Undo, Done gives one completion document and one reward.
6. **Idempotent completion:** both phones offline tap Done on the same routine. After reconnecting there is one
   completion with two entries, "You took care of 1 thing" on `/week`, and the later phone (only) toasts "Already done,
   nice timing".
7. A routine done on the 1st with a 10-day rhythm, away from the 5th to the 15th, reads `f` 0.4 on the 15th and still
   says last done on the 1st. "We're back" tapped on both phones changes nothing further.
8. A resting routine during an away period is not counted twice.
9. Bin day appears on the home screen the evening before and on the day, disappears when either partner does it, and
   after a week without it only the coming Thursday is shown.
10. An extra go the day after bin day does not cancel the next bin day.
11. "Ten minutes" never proposes a Medium or Big routine, nor one that is paused, dibbed or owned by the partner, or
    at the partner's place (setting off). Swap replaces a row or says that everything fitting is shown.
12. Both tap Dibs at the same moment online: one holds it and the other sees "{name} already has this one". The other
    can still tap Done. The claim is gone after the claimer's midnight and after completion.
13. A routine taken "start to finish" by Alex shows on Sam's phone only in the folded group, without bar or date, and
    does not affect Sam's boat, haul or home line. No control anywhere assigns a routine to the other person.
14. The friendly tally appears only when both switched it on, and disappears from both phones within two seconds when
    either switches it off. With it off, no per-person number exists anywhere in the module.
15. A unit test over `content/` fails on: late, overdue, missed, behind, forgot, should, haven't, lazy, nag, finally
    (whole words, any case), and the source contains no `bad` token.
16. Removing an area and restoring it from `/removed` brings back the area, the routines removed with it and their
    last-done days, but not a routine removed earlier on its own.
17. Before pairing the module works and renders no Dibs, thanks, together or tally control. Nothing throws.
18. With the network off, every control except "Me, start to finish" works, changed rows show `SyncWave`, and
    everything arrives on reconnect.
19. 360 px, 200% text, both themes, reduced motion and a keyboard-only pass of harbour, area, haul and edit form.
20. **Two-phone scenario** (`e2e.play.mjs`): A launches Kitchen; B's harbour shows the boat within two seconds. A calls
    Dibs on "Wipe the counters"; B's row says A has it. A taps Done; B's row says "Done today" with A's name; B taps
    "I saw that"; A's row shows "{B} saw that". B opens "Ten minutes" and completes a row; `/week` on both phones says
    "You took care of 2 things" and "You thanked each other 1 time". A turns on away; B's harbour is roped up; B taps
    "We're back" and A's harbour is live again. Both contexts go offline, both complete the same third routine, both
    reconnect: one completion, one toast. Screenshots of harbour, area, haul, week and away in both themes.

Pluralise correctly ("1 thing", "1 time").

---

## 11. Build notes

### 11.1 Size

M, about 1,500 lines of code plus content. One session.

| File | Lines | Contents |
|---|---|---|
| `feature.ts` | 60 | manifest, quick actions, `todayItem` |
| `App.tsx` | 70 | routes |
| `constants.ts`, `types.ts`, `refs.ts` | 120 | 4.0, 5, ref builders and paths |
| `store.ts` | 200 | `useHarbour()` (areas, routines, spans, derived rows, memoised on data and today), all writes |
| `logic/derive.ts`, `done.ts`, `haul.ts`, `dibs.ts`, `area.ts`, `add.ts`, `tune.ts`, `week.ts` | 380 | pure, each with a `*.test.ts` |
| `screens/` Harbour, New, AreaScreen, RoutineScreen, EditRoutine, Love, Week, Away, Removed | 520 | |
| `components/` RoutineRow, BoatArt, HarbourArt, SpongeWipe, FreshBar, RestSheet | 300 | |
| `Widget.tsx`, `SettingsBlock.tsx` | 70 | |
| `content/` starters, lines, copy | 250 | 6 |
| `e2e.play.mjs`, `README.md` | 200 | 10.20; deviations and later list |

### 11.2 Order of work

`derive` and its vectors → store and Done with the kits' real exports → area and harbour with plain bars → `/new`
and starters → pauses → thanks → haul → Dibs and ownership → week → boats and effects → widget, today line, tests.

### 11.3 Pure units to test

`derive` (every vector, plus property tests: the order of marks and spans never matters, and for after-done rules
adding a pause never raises `f`), `pausedDays`, `planDone`, undo round trip, doer choice, `haul`, `areaState`,
`isHeld`, next local midnight on a clock-change day, `toRoutineRule`, `spread`, `suggestInterval`, `weekOf`, starter data
(count, unique slugs, three picks, titles within 60), banned words.

### 11.4 Deliberate departures from other documents

- **Plan kit spec 3.10** shows a routine that stores `lastDone` and `due` and calls `rewards.grant`. This spec wins for
  this module: facts plus `derive`, and `moment()`.
- **The brief's "shift last-done on resume"** is met by subtracting paused days (4.2).
- **Cycle key** uses the last-done day for after-done rules, not the due day, so that two phones that know about
  different pauses or intervals still write the same completion.

### 11.5 Risks

1. **Kit drift.** Everything this spec uses from `us-common-kit` and `us-plan-kit` exists, including `RepeatPicker` and
   `QuickAddBar`. Import only from the kit entries, trust their `index.ts` over signatures quoted here, and never copy
   kit components.
2. **Weekday defaults.** If the quick-add parser returns `weekdays` for "every 2 weeks", `toRoutineRule` cannot tell an
   explicit day from a default. Test the real parser output, and look at the `repeat` token's text if needed.
3. **Eager weight.** `todayItem` runs on the home screen. It may import `logic/derive`, the plan kit's date functions
   and SDK hooks, but no component, content or art.
4. **Tone drift.** The easiest way to ruin this module is one helpful-looking count or reminder. When in doubt, leave
   it out.

### 11.6 v1 and later

**v1 (this spec).** Must have, in this order: areas, routines, freshness, Done, pause and away, thanks. Then haul,
Dibs, start to finish, the week, starters, harbour art.

**If the session runs short, cut in this order** and record it in `README.md`: friendly tally → interval suggestion →
home widget → "I'll take these" → lanterns and flag rope on `/week` → previous weeks.

**Later.** A Reshuffle screen that deals routines into two piles together (both phones, both agree before anything
changes); freshness as sparkle or seaweed in the Cove, once the pet domain offers a contract for it; an agreed "good
enough" note per routine; "Not this time" to skip one cycle; resting a whole area; fixed days on the Calendar through
its agenda markers; seasonal routines that rest and wake by themselves; photos of what "done" looks like.

---

## Changes

Corrections made after the first version, for anyone who has already started building.

- **3:** how to read `?area=` and `?size=` (`useNav().path` does not include them).
- **1:** the money module is called The Tab.
- **11.5:** removed the outdated note about missing kit parts.
