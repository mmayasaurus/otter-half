# meta-rhythm: Tide Chart, Together Days and gentle rituals

Import from `@/core/days` (a facade of re-exports). Spec: `docs/specs/meta/meta-rhythm.md`.

The kit knows which day it is for each partner (days turn at 04:00 on their own clock), records that a member did one
meaningful thing on a day, and builds the shared rituals on top: the seven-shell Tide Chart, the lifetime count of
Together Days, the Paw Hold, the weekly Tide Goal, going ashore, pace and "tucked in". Nothing it stores ever goes
down, and nothing in it can be missed or broken.

`shell.ts` mounts everything the kit needs. Nobody has to configure it.

## For feature authors

Call `stampDay` where you grant a reward for something the member did:

```ts
import { stampDay } from '@/core/days';

await stampDay('care', 'pet-checkin');                       // a solo action
await stampDay('play', 'word-ladder', { together: true });   // both partners took part in this finished game
```

It is idempotent per member and day, works offline and never rejects for network reasons. `kind` is
`'care' | 'ritual' | 'play' | 'tool' | 'quest'`. The partner's phone only learns that a visit happened: not what, not when.

"How often do we do this?" without a streak:

```tsx
import { useTally } from '@/core/days';

const walks = useTally('us-walks.done', 'raft');   // or 'me': private to this member
await walks.bump();
walks.total; walks.daysTakenPart; walks.last7;     // cumulative count, distinct days, seven marks (today last)
```

A tally scope is `<module-id>.<name>`: `a-z 0-9 . -`, at most 40 characters. Anything else throws in development.

| Do | Do not |
|---|---|
| Stamp for any small real action | Stamp for opening a screen, or in conflict and repair tools |
| Show `daysTakenPart` or `togetherDays` | Derive a run or a best run from `last7` or the chart |
| Use `localDay()` for "today" keys | Use `day.today()` of the services for shared rituals: it turns at midnight |
| Read days through the API | Read `meta-rhythm.*` documents or work out which partner the "one" was |

## API

### Days (pure unless noted)

| Export | |
|---|---|
| `dayKeyAt(ms, timeZone): DayKey` | Label of an instant in a zone; before 04:00 it is the previous date |
| `localDay(memberId?, atMs?): DayKey` | Uses server time and the member's zone. Defaults: me, now |
| `useLocalDay(): DayKey` | My label; re-renders at my rollover |
| `addDays`, `diffDays(a, b)`, `weekdayOf` (0 = Monday) | Label arithmetic |
| `isoWeekOf(day)`, `daysOfIsoWeek(week)` | `'2026-W53'`; Monday to Sunday |

### Chart and Together Days

| Export | |
|---|---|
| `stampDay(kind, moduleId, { together? })` | See above |
| `useTideChart()` | `{ days, togetherDays, nextMilestone, loading }`; `days` is exactly seven `ChartDay`, today last |
| `useTogetherDays(): number` | |
| `useDayRecords(from, to)`, `fetchDayRecords(from, to)` | `DayRecord[]`: counts, never identities |
| `marksFor(days)`, `useMarksFor(days)` | `DayMark[]` (`'both' \| 'one' \| 'none' \| 'ashore'`), same order |
| `myDaysSinceLastStamp(): number \| null` | Known only to this member |

### Rituals

| Export | |
|---|---|
| `usePawHold()` | `state`, `canPress`, `mine`, `theirs`, `complete`, `metToday`, `live`, `partnerHolding`, `pending`, `holds`, `press()` |
| `useTideGoal(week?)` | `week`, `points` (0 to 28), `tiers`, `reached`, `next`, `range`, `open` |
| `useAshore(memberId?)` | `ashore`, `from`, `until`, `backOn`, `length`, `set(1..14 \| null)`; `set` works for me only. `length` is the `set(days)` that would keep the present date: start a "stay longer" stepper just above it, never show it |
| `isAshore(id)`, `sharedLoopsPaused()`, `shouldHoldAppNotice(kind)` | Outside React |
| `usePace()`, `paceCounts(pace)` | `[pace, setPace]`; suggested counts only, never tied to a reward |
| `useTuckedIn()` | `tuckedIn`, `partnerTuckedIn`, `bothTuckedIn`, `tuckIn('set-done' \| 'ceiling' \| 'manual')` |
| `useTally(scope, who?)`, `bumpTally(scope, who?, n?)` | See above |

Every hook returns usable values while loading, on a solo float and signed out.

### Events and ports

```ts
import { onRhythm } from '@/core/days';

const off = onRhythm('milestone', ({ n, day }) => saveCard(n, day));
```

Events: `rollover`, `stamp`, `both-in`, `milestone`, `paw-complete`, `tide-tier`, `ashore`, `tucked`. They are local.
`both-in`, `milestone`, `paw-complete` and `tide-tier` fire once **on each phone** that observes them, so a listener
that writes shared data needs a deterministic key. A phone's first run is silent about the past.

`configureRhythm(ports)` replaces `toast`, `postFeed`, `notifyPartner`, `resolveNotice`, `bumpStat` or `restRewards` one by
one. The first four default to `@/core/ui` and `@/core/services`; the last two are off by default.

### Components

`TideChart { compact? }`, `TogetherDays { size?: 'sm' | 'lg' }`, `PawHoldPad { size? }` (at least 96, default 144),
`TideGoalCard` (nothing until unlocked), `AshoreBadge { memberId }` (nothing when aboard), `AshoreSheet { open, onClose }`,
`PacePicker { onDone? }`, `TuckInButton { variant?: 'chip' | 'row' }`, `RhythmHost` (mounted by the shell; do not mount it again).

### Tests and demos of other kits

```ts
import { createFakeDays } from '@/kits/meta-rhythm/fake';

const days = createFakeDays({ today: '2026-03-10' });
vi.mock('@/core/days', () => days.module);
days.seed(['2026-03-08', '2026-03-09'], 'both');
days.partner.stamp();
days.setToday('2026-03-11');
```

Same rules and the same exports on in-memory maps. Its components render nothing.

## Data

| Document | Written by | Holds |
|---|---|---|
| `meta-rhythm.days/{day}` | merge, own keys | stamps, `game`, `pawPressed`, `pawHold`, `tucked`, `ashore` |
| `meta-rhythm.state/raft` | compare-and-set | `togetherDays`, month bit masks `both`, `milestones` |
| `meta-rhythm.state/paw` | compare-and-set | the one waiting print, `seen`, `holds`, `last` |
| `meta-rhythm.state/counts` | atomic increments | `pawHoldsLive`, `tideMarks`, `highTides` |
| `meta-rhythm.weeks/{isoWeek}` | compare-and-set, merges | `points` snapshot, `reached`, `tiers`, `raftPaid` |
| `meta-rhythm.away/{member}` | that member | `from`, `until`, `untilMs`, `setAt` |
| `meta-rhythm.zones/{member}` | that member | IANA zone |
| `meta-rhythm.pace/{member}` | private | pace, last stamp day, local health counts |
| `meta-rhythm.tally/{scope}.raft`, `{scope}.{member}` | merges and increments | `total`, and `days.{member}.{month}.{day}`, one key per day; the member form is private |

Realtime channel `meta-rhythm.paw`: `down` and `up` while a pad is held. Nothing from it is stored.

`reconcile.ts` makes the shared state come out right whichever phone was first, offline or closed half-way. Every step
is idempotent, and every grant has a deterministic source, so running it on both phones at once is safe.

## Checking it

- Unit and two-phone logic tests: `node scripts/check.mjs meta-rhythm`.
- Real browsers: `node scripts/play.mjs meta-rhythm` (Together Day, offline hold, join, ashore, tuck-in, reload) and
  `node scripts/play.mjs meta-rhythm --file src/kits/meta-rhythm/dev/live.play.mjs` (both pads down at once, then the real
  Home and Settings).
- The real Home with a history: `--file src/kits/meta-rhythm/dev/home.play.mjs` (the tenth Together Day and its sheet, the Tide Goal
  card, tallies bumped right after a start).
- Every piece without a session: `/src/kits/meta-rhythm/dev/demo.html?section=chart|pad|tide|ashore|pace|live&theme=dark`,
  `section=chart&sheet=chart`, `section=ashore&sheet=ashore`, or `&sheet=<number>` for a milestone.

## Deviations from the spec

- **Counting looks at every loaded day**, not only today - 34 to today + 15. A stamp that arrives months late still counts.
- **The rollover timer** wakes at least hourly and looks again, instead of retrying after 60 s.
- **Both-in lines do not promise a Pearl**, because the economy may be resting that day. The reward chips show what was paid.
- **`home.cards` and `settings.sections` blocks.** The spec only wires `app.overlay`. The kit also offers its pieces to the
  built-in Home and Settings. When a kit serves `/` (`meta-home`), or a screen mounts `TideChart` or `PawHoldPad` itself, the home
  block adds only the Tide Goal card, and nothing at all when that Home mounts `TideGoalCard` too;
  the settings block leaves out pace and going ashore when another kit owns `/settings/pace`.
- **A `bumpStat` port**, off by default, for the Raft counters that `meta-keepsakes` lists (`meta-rhythm.pawHolds`,
  `.pawHoldLive`, `.tideGoalTiers`). Its member counter `meta-rhythm.daysStamped` is **not** sent: the spec allows no
  per-member rhythm counter. `meta-keepsakes` keeps its own private count from `onRhythm('stamp')`.
- **`postFeed` also gets `predicate`**, the line without its subject, which the default port sends to the activity feed.
- **Extra fields and exports**, all additive: `ChartDay.stamps`, `ChartDay.held`, `marksFor`, `useMarksFor`.
- **Day halves are healed too.** The spec heals only paw pairs. Here the `pair.day` half of any of the last seven days is sent
  again if the app closed between the stamp and the half (device-local list `meta-rhythm.daySent`).
- **Tallies keep one key per day** (`days`), not the month masks of spec 4.10. A bump writes without reading first, so it can only add:
  a mask built on a document this phone had not read yet would have wiped the month.
- **A line heard the next morning says so.** The both-in and Paw Hold toasts have wording for a day that is already over.
- **A spent label stays spent.** After flying west the pad rests until my label catches up, instead of taking holds the rules ignore.
- **A hold the server refuses** stays on the phone and is sent again after 20 seconds, besides the usual moments.
- **"Stay longer"** starts one day past the present date (at most 14 days from today). The stepper still allows less.
- **Extending an ashore period posts no second feed line.**

## Known limits

- `restRewards` does nothing by default: the economy has no such call. The copy only says Shells rest when the wallet says so.
- Tide marks are recorded while `RhythmHost` is mounted, because the unlock is read through a hook.
- `meta-seasons` and `meta-recap` do not ask `shouldHoldAppNotice` yet, so the partner who stayed aboard still gets their notices:
  `docs/requests/meta-rhythm--ask-before-shared-notices.md`. The settings page has its own "Stay longer", which still starts at 3 days:
  `docs/requests/meta-rhythm--settings-stay-longer.md`.
- On the real Home the small chart shares its row with the count, so its shells shrink to about 17 px on a 390 px phone:
  `docs/requests/meta-rhythm--room-for-the-small-chart.md`.
