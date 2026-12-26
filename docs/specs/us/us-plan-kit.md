# `us-plan-kit` — Plan Kit

Kind: kit · Size: M (upper end) · Priority 1 · Depends on: no domain kits (only `@/core/*`, `react`, `motion`,
`lucide-react`) · Lives in `src/kits/us-plan-kit/` · Used by `us-lists`, `us-calendar`, `us-wishes`, `us-shelf`,
`us-chores`, `us-tab`.

`docs/BRIEF.md` and `docs/PLATFORM.md` are binding. This spec finalises the sketch in section 4.2 of
`docs/specs/us/_overview.md`; where the two differ, this file wins (differences are listed in 3.9).

---

## 1. Summary and fantasy

Plan Kit is the quiet machinery under every "plain tool" in Together: one way to type a thing quickly
("otter-speak"), one way to make a thing repeat, and one set of data habits that let two phones edit the same
list, routine or ledger at the same moment, online or off, and still end up agreeing. Nobody ever sees "Plan Kit"
by name. What a couple feels is that typing `bins every thu` just works, that both of them adding milk gives one
milk, that a late chore never turns into a pile of red badges, and that the odd cent never becomes a discussion.

It is pure logic with heavy unit tests, plus two components: `QuickAddBar` and `RepeatPicker`. It owns no
collections, grants no rewards and sends no notifications.

## 2. Modes and two-player model

The kit has no screens and no modes of its own. Its two-player job is **convergence**: every helper is designed
so that two phones doing the same or conflicting things, with no knowledge of each other, reach one sensible
state once both have synced. Everything is built on plain optimistic writes (`db.merge`, `db.set`, `db.del`),
so every helper works fully offline. The kit never uses compare-and-set, private or sealed documents, realtime
channels or presence. Features layer compare-and-set on top where an action must have exactly one winner
(Dibs, one-off reward grants); that is their concern, not the kit's.

What each partner sees, for each pattern (Alex and Sam, each on their own phone):

| Situation | Alex's phone | Sam's phone | Mechanism |
|---|---|---|---|
| Both add "Milk" / "milk " / "MILKS" to the same list at once | One row "Milk" | The same single row | `nameId(listId, name)` gives both writes the same document id; both use `db.merge`, so fields merge instead of clobbering |
| Both add different things at the end of a list while offline | Both rows, in the same order as on Sam's phone | Same | Each row is its own document; equal position keys are ordered by document id (`comparePos`) |
| Alex drags a row while Sam drags another | Both moves applied | Same | A move writes one `pos` field on one document |
| Both drag the *same* row to different places | The row sits where the later-synced move put it | Same | Last write wins on one field; nothing else is disturbed |
| Both tick the same routine for the same cycle while offline | One completion; the row shows both names | Same | `cycleKey(rule, due)` gives one completion document id; both merge into it |
| Alex removes a row; Sam, offline, edits its note | Row stays removed; it sits in "Recently removed" with Sam's new note | Same after sync | Soft delete is a merged field; delete wins; restore is one tap for either of them for 30 days |
| Both rename the same row while offline | Title is whichever synced last; a chip offers "Sam wrote: …  · Restore theirs" | Same title; chip offers "Yours was: … · Restore mine" | `patchKeepingPrev` stores each member's last text beside the field, so the loser can be derived on both phones |
| Both log expenses offline | Same balance on both phones | Same | `balanceOf` derives the number from the ledger; it is never stored |
| Alex completes a weekly routine three weeks late | Next due is the next future grid day; never two overdue rows | Same | `completeRepeat` |

Partner away or offline: nothing in this kit waits for the partner. `QuickAddBar` works with no connection
(the caller's writes are optimistic). When `usePartner()` is `null` (not paired yet) `@them` and the partner's
name are simply not recognised as chips, and the bar's "who" editor offers only "me" and "us".

The bar never broadcasts typing or drafts (Together rule 5, deliberate presence).

## 3. Public API

Everything below is exported from `src/kits/us-plan-kit/index.ts` and nothing else is public. Build in this
order so dependants can compile early: types → days → keys, names, money → repeat → parser → document habits →
components. `index.ts` re-exports each module as it lands; no throwing stubs.

### 3.1 Shared types

```ts
export type LocalDay = string;            // 'YYYY-MM-DD', identical to day.today() from @/core/services
export type ClockTime = string;           // 'HH:mm', 24-hour wall-clock time, no zone
export type MemberId = string;
export type Who = MemberId | 'both';      // structurally identical to us-common-kit's Who; no import between kits
```

`LocalDay` strings compare correctly with `<`, `>` and `===`. Never convert one to a `Date` with
`new Date('YYYY-MM-DD')` (that is a UTC instant) and never store a planned moment as epoch milliseconds: a plan is
a `LocalDay` plus an optional `ClockTime`.

### 3.2 Local days (`days.ts`)

```ts
export function isLocalDay(s: unknown): s is LocalDay;                 // strict shape and a real calendar date
export function addDays(d: LocalDay, n: number): LocalDay;             // n may be negative
export function diffDays(a: LocalDay, b: LocalDay): number;            // a minus b: positive when a is later
export function weekdayOf(d: LocalDay): 0 | 1 | 2 | 3 | 4 | 5 | 6;     // 0 = Sunday
export function startOfWeek(d: LocalDay, weekStartsOn: 0 | 1): LocalDay;
export function daysInMonth(year: number, month: number): number;      // month 1–12
export function clampMonthDay(year: number, month: number, day: number | 'last'): LocalDay;   // 31 → last day
export function addMonths(d: LocalDay, n: number): LocalDay;           // keeps the day of month, clamped
export function localInstant(d: LocalDay, t: ClockTime): number;       // epoch ms of that wall-clock moment on this device
```

### 3.3 Repeats (`repeat.ts`, `describe.ts`)

```ts
export type RepeatRule =
  | { mode: 'schedule'; every: number; unit: 'day' | 'week' | 'month' | 'year';
      weekdays?: number[];              // unit 'week' only: 0 = Sun … 6 = Sat, sorted, unique, 1–7 entries
      monthDay?: number | 'last';       // unit 'month' only: 1–31, or the last day of each month
      anchor: LocalDay;                 // the grid's origin; the first occurrence is on or after it
      until?: LocalDay }                // inclusive last possible occurrence
  | { mode: 'after-done'; every: number; unit: 'day' | 'week' | 'month' };

export function normalizeRepeat(rule: RepeatRule): RepeatRule;         // sorts weekdays, drops unusable fields, validates
export function firstOccurrence(rule: RepeatRule, from: LocalDay): LocalDay | null;
export function nextOccurrence(rule: RepeatRule, after: LocalDay, lastDone?: LocalDay): LocalDay | null;
export function occurrencesBetween(rule: RepeatRule, from: LocalDay, to: LocalDay, cap?: number): LocalDay[];
export function completeRepeat(rule: RepeatRule, due: LocalDay, doneDay: LocalDay): { cycle: string; next: LocalDay | null };
export function skipRepeat(rule: RepeatRule, due: LocalDay, today: LocalDay): LocalDay | null;
export function cycleKey(rule: RepeatRule, day: LocalDay): string;     // id-safe, stable per cycle
export function describeRepeat(rule: RepeatRule): string;              // "every 2 weeks on Thu", "14 days after done"
export function intervalDaysOf(rule: RepeatRule): number;              // day 1, week 7, month 30, year 365, times `every`
export function freshness(lastDone: LocalDay | null, intervalDays: number, today: LocalDay, pausedDays?: number): number;
export function freshnessBand(f: number): 'fresh' | 'fading' | 'ready' | 'calling';

export function RepeatPicker(p: {
  value?: RepeatRule;
  onChange(rule: RepeatRule | undefined): void;   // undefined = does not repeat
  allowAfterDone?: boolean;                        // default false (calendar passes false, chores pass true)
  anchor?: LocalDay;                               // start day for new schedule rules; default day.today()
  weekStartsOn?: 0 | 1;                            // order of the weekday buttons; default 1
}): JSX.Element;
```

### 3.4 Quick add (`parse/*.ts`, `QuickAddBar.tsx`)

```ts
export type Unit = 'g' | 'kg' | 'oz' | 'lb' | 'ml' | 'l' | 'tsp' | 'tbsp' | 'cup' | 'pint' | 'pack' | 'can'
  | 'jar' | 'bottle' | 'bag' | 'box' | 'bunch' | 'dozen' | 'loaf' | 'slice' | 'piece';

export interface QuickAddToken {
  kind: 'qty' | 'day' | 'time' | 'repeat' | 'who' | 'list' | 'note';
  start: number; end: number;            // UTF-16 offsets into the parsed string, end exclusive
  text: string;                          // input.slice(start, end)
}
export interface QuickAddResult {
  raw: string;                           // the string that was parsed (one piece)
  title: string;                         // raw minus all tokens, tidied; may be '' while the user is still typing
  qty?: number; unit?: Unit;
  day?: LocalDay; time?: ClockTime; minutes?: number;   // minutes = duration, only from a time range in event mode
  repeat?: RepeatRule; who?: Who; listHint?: string; note?: string;
  tokens: QuickAddToken[];               // sorted by start, never overlapping, at most one per kind
}
export interface QuickAddContext {
  today: LocalDay; me: MemberId; partner: MemberId | null;
  mode: 'item' | 'todo' | 'event'; weekStartsOn: 0 | 1;
  names?: { me: string; partner?: string };   // display names, so '@sam' works
  nowTime?: ClockTime;                        // lets a bare time that has already passed roll to tomorrow
  literal?: string[];                         // lower-cased token texts the user marked "just text"
}
export function parseQuickAdd(input: string, ctx: QuickAddContext): QuickAddResult;
export function splitQuickAdd(input: string, opts?: { commas?: boolean }): string[];   // commas default true
export function resolveListHint(hint: string, lists: { id: string; name: string }[]): string | null;

export function QuickAddBar(p: {
  mode: QuickAddContext['mode'];
  onAdd(results: QuickAddResult[]): void | Promise<void>;
  placeholder?: string;                  // default: one hint line for the mode (section 6.3)
  stayOpen?: boolean;                    // default true: clear, keep focus and keyboard after each add
  suggest?(prefix: string): { label: string; hint?: string }[];   // caller ranks: own history first, starters second
  lists?: { id: string; name: string }[];     // makes '#gro…' resolvable and powers the list chip editor
  defaults?: { who?: Who; day?: LocalDay };   // pre-set chips (e.g. the calendar day being viewed)
  weekStartsOn?: 0 | 1;                  // default 1
  floating?: boolean;                    // default false: sits in <Screen footer>; true: fixes itself above the keyboard
  autoFocus?: boolean;                   // default false
  label?: string;                        // accessible name of the input; default 'Add'
}): JSX.Element;
```

### 3.5 Ordering (`keys.ts`)

```ts
export function keyBetween(a: string | null, b: string | null): string;       // null = open end; throws RangeError if a >= b
export function keysBetween(a: string | null, b: string | null, n: number): string[];   // n ascending keys
export function comparePos(x: { id: string; pos?: string }, y: { id: string; pos?: string }): number;
export function sortByPos<T extends { id: string; pos?: string }>(rows: readonly T[]): T[];   // new array
export function keyAt(sorted: readonly { id: string; pos: string }[], index: number, count?: number):
  { keys: string[]; fixes: { id: string; pos: string }[] };   // keys for `count` rows inserted before sorted[index]
```

### 3.6 Names (`names.ts`)

```ts
export function normalizeName(s: string): string;                 // case, accents, simple plurals, spacing
export function nameId(scope: string, name: string): string;      // deterministic, id-charset-safe document id
```

### 3.7 Document habits (`docs.ts`)

```ts
export interface Removable { deletedAt?: number; deletedBy?: MemberId }
export interface EditTracked {
  edits?: Record<string, Record<MemberId, { text: string; base: string | null; at: number }>>;   // by field, by member
  editsSeen?: Record<string, number>;                                                           // by field
}
export function liveDocs<T extends Removable>(docs: readonly Doc<T>[]): Doc<T>[];   // drops removed and data-less docs
export function softDelete(collection: string, id: string, by: MemberId): Promise<void>;
export function restore(collection: string, id: string): Promise<void>;
export function useRecentlyRemoved<T extends Removable>(collection: string):
  { id: string; data: T; deletedAt: number; deletedBy?: MemberId; daysLeft: number }[];   // newest first, 30 days
export function purgeRemoved(collection: string, opts?: { olderThanDays?: number; limit?: number }): Promise<number>;

export function editPatch(current: Record<string, unknown> | undefined, field: string, value: string,
  by: MemberId, at: number): Json;                                 // pure: the merge patch patchKeepingPrev sends
export function patchKeepingPrev<T>(collection: string, id: string, field: keyof T & string, value: string,
  by: MemberId): Promise<void>;
export function losingEdit(data: EditTracked & Record<string, unknown>, field: string, at: number):
  { text: string; by: MemberId; at: number } | null;               // pure
export function useLosingEdit(collection: string, id: string, field: string):
  { losing: { text: string; by: MemberId; at: number; mine: boolean } | null;
    restore(): Promise<void>; dismiss(): Promise<void> };
```

`Doc` and `Json` are the platform types from `@/core/sdk`.

### 3.8 Money (`money.ts`)

```ts
export type SplitMode = 'even' | 'usual' | 'all-payer' | 'all-other' | 'exact' | 'treat';
export function splitShares(amount: number, mode: SplitMode, opts?: { usualPayerPct?: number; otherExact?: number }):
  { payer: number; other: number };
export interface LedgerEntryLike { paidBy: MemberId; otherShare: number; kind: 'expense' | 'payment' | 'even-out' }
export function balanceOf(entries: readonly LedgerEntryLike[], me: MemberId): number;   // > 0: partner owes me
export function minorDigits(currency: string): number;                                  // USD 2, JPY 0, KWD 3
export function formatMoney(minor: number, currency: string, opts?: { sign?: 'auto' | 'always' | 'never'; locale?: string }): string;
export function parseMoney(input: string, currency: string): number | null;             // minor units, or null
```

### 3.9 Differences from the overview sketch

- `nextOccurrence`, `firstOccurrence`, `skipRepeat` return `LocalDay | null` (`null` once a schedule has passed
  its `until`).
- `softDelete` and `patchKeepingPrev` take the acting member id (`by`); the kit has no non-hook way to read it.
- `useRecentlyRemoved` returns rows with ids and `daysLeft`, not bare data.
- `QuickAddResult` gains `raw` and `minutes`; `QuickAddContext.partner` may be `null` and the context gains
  `names`, `nowTime`, `literal`; `splitQuickAdd` gains `opts.commas`.
- New helpers: `completeRepeat`, `skipRepeat`, `firstOccurrence`, `normalizeRepeat`, `intervalDaysOf`,
  `freshnessBand`, `addMonths`, `weekdayOf`, `daysInMonth`, `isLocalDay`, `localInstant`, `comparePos`,
  `sortByPos`, `keyAt`, `liveDocs`, `purgeRemoved`, `editPatch`, `losingEdit`, `useLosingEdit`,
  `resolveListHint`, `minorDigits`, `parseMoney`.

### 3.10 Usage examples

A grocery list (`us-lists`):

```tsx
const me = useMe();
const { docs } = useCollection<Item>('us-lists.items');
const rows = useMemo(() => sortByPos(liveDocs(docs).map(d => ({ id: d.id, ...d.data }))), [docs]);

<Screen title="Groceries" footer={
  <QuickAddBar mode="item" lists={lists} suggest={suggestFromHistoryThenStarters}
    onAdd={(results) => {
      let last = rows.at(-1)?.pos ?? null;
      for (const r of results) {
        const id = nameId(listId, r.title);                            // twin adds land on one document
        const open = rows.some(x => x.id === id && !x.checkedAt);      // already waiting: leave it where it is
        if (!open) last = keyBetween(last, null);
        db.merge('us-lists.items', id, {
          listId, name: r.title, norm: normalizeName(r.title), ...(open ? {} : { pos: last }),
          addedBy: { [me.id]: now() },                                 // a map, so both paw prints survive
          ...(r.qty ? { qtyBy: { [me.id]: r.qty }, unit: r.unit ?? null } : {}),
          checkedAt: null, deletedAt: null, deletedBy: null,           // re-adding a removed or ticked name revives it
        });
      }
    }} />
}>…</Screen>
```

Dropping a dragged row at display index `i` (the moved row excluded from `others`):

```ts
const { keys, fixes } = keyAt(others, i);
db.merge(coll, movedId, { pos: keys[0] });
for (const f of fixes) db.merge(coll, f.id, { pos: f.pos });          // only when neighbours shared a key
```

Completing a repeating thing, idempotent across two offline phones (generic; `us-chores` derives its due day from
facts instead, see its own spec):

```ts
const { cycle, next } = completeRepeat(routine.repeat, routine.due, day.today());
const completionId = `${routineId}.${cycle}`;
db.merge('us-chores.completions', completionId, { routineId, cycle, by: { [me.id]: { at: now(), day: day.today() } } });
db.merge('us-chores.routines', routineId, { lastDone: day.today(), due: next });
moment('routine.done.light', { about: weekRef });     // us-common-kit; Together features never call rewards directly
```

An expense (`us-tab`): `const { other } = splitShares(4250, 'usual', { usualPayerPct: 60 });` then store
`{ amount: 4250, paidBy: me.id, otherShare: other, kind: 'expense' }` and show
`formatMoney(balanceOf(entriesInOrder, me.id), profile.currency, { sign: 'always' })`.

A title with a "restore theirs" chip:

```tsx
const { losing, restore, dismiss } = useLosingEdit('us-lists.items', id, 'note');
await patchKeepingPrev<Item>('us-lists.items', id, 'note', text, me.id);
{losing && <Chip onClick={restore}>{losing.mine ? 'Yours was' : `${partner?.name ?? 'They'} wrote`}: “{losing.text}” · Restore</Chip>}
```

---

## 4. Rules and mechanics

Conventions for every pure function: no access to the clock, the SDK or `Intl` with an implicit locale (except
`formatMoney`, which takes `opts.locale`); invalid arguments throw `RangeError` with a short message; nothing
mutates its inputs.

### 4.1 Local days

- Arithmetic is done on UTC midnights: split the string into `y, m, d`, use `Date.UTC(y, m - 1, d)`, add
  `n × 86 400 000`, format back from the UTC getters. Daylight saving therefore cannot shift a day.
- `isLocalDay`: matches `/^\d{4}-\d{2}-\d{2}$/` and round-trips (rejects `2027-02-30`). Every other function
  throws `RangeError('bad day')` on a string that fails it.
- `diffDays('2027-03-29', '2027-03-27') === 2`; `diffDays(a, b) === -diffDays(b, a)`.
- `startOfWeek(d, 1)` is the Monday on or before `d`; `startOfWeek(d, 0)` the Sunday on or before.
- `clampMonthDay(2027, 2, 31) === '2027-02-28'`, `clampMonthDay(2028, 2, 'last') === '2028-02-29'`. Month outside
  1–12 or day outside 1–31 throws.
- `addMonths('2027-01-31', 1) === '2027-02-28'`, `addMonths('2027-11-30', 3) === '2028-02-29'`; negative `n` works.
- `localInstant(d, t)` is `new Date(y, m - 1, d, hh, mm).getTime()` in the device zone. It is the only function
  in the kit that touches the device time zone and exists so features can turn "Fri 7 pm" into a reminder moment.
  A wall-clock time skipped by a spring-forward change resolves to the moment one hour later; a repeated time on
  a fall-back day resolves to its first occurrence (both are what `Date` does; tests pin them).

### 4.2 Repeat rules

`normalizeRepeat` (called by the parser and the picker before emitting, and by every repeat function on entry):

- `every` must be an integer 1–999, otherwise `RangeError`.
- `weekdays` is kept only for `schedule` + `week`: de-duplicated, sorted ascending, every value 0–6. When it is
  missing or empty it is filled with `[weekdayOf(anchor)]`. `monthDay` is kept only for `schedule` + `month`,
  must be 1–31 or `'last'`, and when missing is filled with the anchor's day of month.
- A weekly rule with `every: 1` and all seven weekdays becomes `{ unit: 'day', every: 1 }` (same anchor, `until`).
- `anchor` and `until` must be valid days. `until < anchor` is allowed and means "no occurrences".
- `after-done` rules keep only `mode`, `every`, `unit`.
- The result is canonical: two rules with the same occurrences built by the parser, the picker or by hand
  deep-equal each other after normalising, provided their anchors are their own first occurrence.

**The schedule grid.** The set of occurrence days of a `schedule` rule is:

| unit | Occurrences (all must be ≥ `anchor` and ≤ `until` if set) |
|---|---|
| `day` | `anchor + k × every` days, k = 0, 1, 2 … |
| `week`, no `weekdays` | same as `weekdays = [weekdayOf(anchor)]` (normalising fills it in) |
| `week` with `weekdays` | every day `d ≥ anchor` with `weekdayOf(d)` in `weekdays` and `floor(diffDays(d, anchor) / 7) mod every === 0`. Weeks are counted in 7-day blocks **from the anchor**, not from Monday or Sunday, so the rule needs no week-start setting |
| `month` | for k = 0, 1, 2 …: `clampMonthDay(year, month, monthDay ?? dayOfMonth(anchor))` in the month `k × every` months after the anchor's month. Each month is computed from the anchor, so a rule on the 31st returns to the 31st after February |
| `year` | the anchor's month and day, `k × every` years later; 29 February becomes 28 February in non-leap years |

Verified examples:

| Rule | Occurrences |
|---|---|
| every 1 week, `weekdays [4]`, anchor `2027-01-14` (Thu) | 01-14, 01-21, 01-28 … |
| every 2 weeks, `weekdays [1, 4]`, anchor `2027-01-14` (Thu) | Thu 01-14, Mon 01-18, Thu 01-28, Mon 02-01, Thu 02-11, Mon 02-15 |
| every 1 month, `monthDay 31`, anchor `2027-01-31` | 01-31, 02-28, 03-31, 04-30, 05-31, 06-30 |
| same, anchor `2028-01-31` | 2028-01-31, 2028-02-29, 2028-03-31 |
| every 1 month, `monthDay 'last'`, anchor `2027-01-13` | 01-31, 02-28, 03-31, 04-30 |
| every 3 months, `monthDay 15`, anchor `2027-01-20` | 2027-04-15, 07-15, 10-15 (the 15th of January is before the anchor) |
| every 1 year, anchor `2028-02-29` | 2028-02-29, 2029-02-28, 2030-02-28, 2031-02-28, 2032-02-29 |
| every 3 days, anchor `2027-01-13` | 01-13, 01-16, 01-19, 01-22 … |

**Functions.**

- `firstOccurrence(rule, from)`: schedule → the first grid day `≥ from` (or `null`); after-done → `from`.
- `nextOccurrence(rule, after, lastDone?)`:
  - schedule → the first grid day **strictly after** `after`, or `null` when that would pass `until`.
    `lastDone` is ignored.
  - after-done → `lastDone` plus the interval when `lastDone` is given, otherwise `after`. The interval is
    `every` days, `7 × every` days, or `addMonths(lastDone, every)`. The result may be on or before `after`:
    that is the single overdue occurrence, never more than one.
- `completeRepeat(rule, due, doneDay)` is what features call when the user ticks a repeating thing:
  - `cycle = cycleKey(rule, due)`.
  - schedule → `next = nextOccurrence(rule, later(due, doneDay))`. Completing early keeps the grid (done Tue
    01-12 for Thu 01-14 → next 01-21). Completing late jumps past every missed occurrence (done Sat 01-23 → next
    01-28). Completing late *on* a grid day covers that day too (done 01-21 → next 01-28).
  - after-done → `next = doneDay + interval` (early completion pulls the next date earlier, late pushes it later).
  - Consequence, tested as a property: for any rule, `due` and `doneDay`, `next` is `null` or strictly after
    both `due` and `doneDay`. A repeating thing therefore never has more than one overdue occurrence.
- `skipRepeat(rule, due, today)` ("skip this one"): schedule → `nextOccurrence(rule, later(due, today))`;
  after-done → `today + interval`. No completion is written.
- `occurrencesBetween(rule, from, to, cap = 400)`: schedule → ascending grid days in `[from, to]` inclusive, at
  most `cap`; `from > to` → `[]`. after-done → always `[]` (future dates depend on when it gets done; calendars
  show only the stored `due`).
- `cycleKey(rule, day)` where `day` is the occurrence's **due day** (never "today"):
  - schedule → `'s'` + the latest grid day `≤ day` written without dashes (if `day` is before the first grid
    day, the first grid day). Example: weekly Thursday rule, `cycleKey(rule, '2027-01-14') === 's20270114'`, and
    a due day mistakenly passed as `2027-01-16` still gives `'s20270114'`.
  - after-done → `'d'` + `day` without dashes.
  - Output matches `/^[sd]\d{8}$/`, so `<id>.<cycleKey>` is a legal document id.
- `intervalDaysOf`: `every × (1 | 7 | 30 | 365)`. For freshness and sorting only, never for dates.
- `freshness(lastDone, intervalDays, today, pausedDays = 0)`:
  - `intervalDays < 1` → `RangeError`. `lastDone === null` → `1` (never done counts as due, not as stale).
  - otherwise `max(0, diffDays(today, lastDone) − pausedDays) / intervalDays`. Not capped above: 10 days into a
    14-day interval is `0.714…`, 21 days is `1.5`. A `lastDone` in the future gives `0`.
  - `pausedDays` is the number of days the routine was paused since `lastDone` (trip, illness); the feature
    tracks it.
- `freshnessBand(f)`: `f < 0.6` → `'fresh'`, `< 1` → `'fading'`, `< 1.5` → `'ready'`, else `'calling'`. Band
  names are deliberately not "late" or "overdue".

**`describeRepeat`** (English; weekday names `Mon Tue Wed Thu Fri Sat Sun`, listed Monday first; month names
`Jan … Dec`; dates as `12 Mar`):

| Rule | Text |
|---|---|
| day, every 1 / 2 / N | `every day` / `every other day` / `every N days` |
| week, one weekday (explicit or from anchor) | `every week on Thu` / `every other week on Thu` / `every 3 weeks on Thu` |
| week, several | `every week on Mon, Wed & Fri` |
| week, exactly Mon–Fri / Sat+Sun / all seven, every 1 | `every weekday` / `every weekend` / `every day` |
| month | `every month on the 15th` / `every 2 months on the 15th` (never "every other month") / `every 3 months on the 1st` / `every month on the last day` |
| year | `every year on 12 Mar` / `every 2 years on 12 Mar` |
| with `until` | append ` until 30 Jun 2027` (always with the year) |
| after-done | `1 day after done` / `14 days after done` / `2 weeks after done` / `1 month after done` |

Ordinals: 1st, 2nd, 3rd, 4th … 11th, 12th, 13th … 21st, 22nd, 23rd … 31st. Round-trip property (tested): for
every normalised rule whose anchor is its own first occurrence (which is every rule the parser and the picker
produce), `parseQuickAdd('x ' + describeRepeat(rule), ctx).repeat` deep-equals the rule when `ctx.today` is the
rule's anchor.

### 4.3 Quick add: splitting

`splitQuickAdd(input, { commas = true })`:

1. Convert `\r\n` and `\r` to `\n`. Split on `\n` and on tab characters.
2. From each line strip one leading list marker: `-`, `*`, `•`, `–`, `—`, `☐`, `☑`, `[ ]`, `[x]`, `[X]`
   (optionally after one of the dashes), or 1–3 digits followed by `.` or `)` and a space (`1. `, `12) `).
   A digit followed directly by a space is **not** a marker (`2 lemons` stays whole).
3. If `commas` is true, split each line on `,` and `;` except where:
   - the comma has a digit immediately before and immediately after it (`1,5 kg`);
   - it is inside parentheses (`lemons (unwaxed, big)`); a bracket that is not closed later on the line protects
     nothing (`eggs :( , milk` → 2);
   - the word before it and the word after it are both weekday words (`every mon, wed & fri`).
   The word `and` never splits (`mac and cheese`).
4. Trim each piece, drop empty ones, return at most the first 100.

Examples: `'milk, eggs; bread'` → 3; `'- milk\n- [ ] eggs\n• bread\n1. jam\n2) tea'` →
`['milk','eggs','bread','jam','tea']`; `'1,5 kg flour, sugar'` → `['1,5 kg flour','sugar']`;
`'Dinner, then movie'` with `commas: false` → 1; `'   '` → `[]`.

### 4.4 Quick add: parsing

General rules:

- Matching is case-insensitive and never rewrites the input; offsets refer to the string as given.
- A "word" is a maximal run of non-whitespace. Trailing `.,;!?` on a word is ignored for matching and stays out
  of the token range. A token must cover whole words.
- Stages run in this order and each stage only sees characters no earlier stage claimed:
  **note → list → who → repeat → time → day → qty**. Within a stage the leftmost valid match wins and there is
  at most one token per kind; later look-alikes stay in the title.
- A candidate whose lower-cased text is in `ctx.literal` is skipped (this is how "just text" works).
- What each mode recognises:

  | kind | `item` | `todo` | `event` |
  |---|---|---|---|
  | note, list, who | yes | yes | yes |
  | repeat, day, time | no | yes | yes |
  | time range → `minutes` | no | no | yes |
  | qty, unit | yes | no | no |

  In `item` mode nothing date-like ever parses, so "sun dried tomatoes", "fish fri" and "may" are safe on a
  shopping list.

**Note.** A final parenthesised group at the end of the line, preceded by whitespace, with no nested
parentheses and at least one non-space character inside: `lemons (unwaxed)` → `note: 'unwaxed'`.

**List.** `#` at the start or after whitespace, followed by a letter and up to 29 more letters, digits, `_` or
`-`. `listHint = normalizeName(word)`. `#4` (digits only) is not a token. `resolveListHint(hint, lists)` returns
the id of the single list whose `normalizeName(name)` equals the hint, else the single list whose normalised
name starts with it, else `null`.

**Who.** `@` at the start or after whitespace, followed by a letter-led word:
`me`, `i`, `mine`, `myself` → `ctx.me`; `them`, `you`, `partner`, `yours`, `theirs` → `ctx.partner`;
`us`, `both`, `we`, `ours` → `'both'`; otherwise a prefix of at least 2 characters of exactly one of
`names.me` / `names.partner` (compared lower-cased, accents stripped). If `ctx.partner` is `null`, partner
words and the partner's name are not tokens. `a@b.co` is not a token (no whitespace before `@`).

**Repeat** (`todo`, `event`). `N` is 1–99 in digits; `other` means 2.

```
repeat      := core [ afterDone ] [ until ]
             | N unitWord afterDone                       "14 days after done"
core        := "daily" | "weekly" | "fortnightly" | "biweekly" | "monthly" | "quarterly" | "yearly" | "annually"
             | "every" ( "day" | "week" | "month" | "year" )
             | "every" ( N | "other" ) unitWord           unitWord: day(s) week(s) month(s) year(s)
             | "every" "weekday" | "every" "weekend"
             | "every" [ "other" ] weekdayList            "every thu", "every other tue", "every mon wed fri"
             | weekCore "on" weekdayList                  weekCore: weekly | fortnightly | biweekly | every [N|other] week(s)
             | monthCore "on" "the" ( ordinal | "last day" )   monthCore: monthly | quarterly | every [N] month(s)
             | "every" ordinal                            "every 15th"
             | "every" "last day"
             | yearCore "on" monthDate                    yearCore: yearly | annually | every [N] year(s)
             | "every" monthDate                          "every 12 mar"
weekdayList := weekday { sep weekday }                    sep: space, ",", "&", "and", "/", "+"
afterDone   := "after done" | "after it's done" | "after its done" | "after doing" | "after completion"
until       := ( "until" | "till" | "til" ) ( monthDate [ year4 ] | isoDate )
```

- `daily` = every 1 day; `weekly` 1 week; `fortnightly` and `biweekly` 2 weeks; `monthly` 1 month; `quarterly`
  3 months; `yearly` and `annually` 1 year. A phrase led by one of these one-word forms counts only when the
  whole repeat phrase (with any `on …`, after-done and until parts) begins at the first word or ends at the last
  word of what is left of the line (`weekly shop`, `stretch daily until 30 jun`). `every …` forms count
  anywhere. `everyday`, `every` alone and `every time` are not tokens.
- `every weekday` → weekdays `[1,2,3,4,5]`; `every weekend` → `[0,6]`.
- `afterDone` makes an `after-done` rule when the core is a plain day, week or month interval. Combined with
  weekdays, a month day or years it is consumed but ignored (the rule stays `schedule`); the chip shows the
  resulting words so the user sees what was understood.
- Anchor and `day`. Anchors are computed after the time and day stages have run. Let `base` be the day those
  stages produced (a day chip, or the day implied by a bare time), else `ctx.today`.
  - plain interval, no weekdays / month day / month date → `anchor = base`.
  - weekdays → the first day `≥ base` whose weekday is in the list.
  - month day → the first `clampMonthDay` of that day `≥ base` (this month or next).
  - month date → that date in `base`'s year if `≥ base`, else the next year (29 Feb: the next leap year).
  - For a schedule rule `result.day = anchor`. For an after-done rule `result.day = base`: it is due from the
    start and the first completion sets the rhythm.

**Time** (`todo`, `event`).

```
clock12 := H [ (":" | ".") MM ] [space] ( "am" | "pm" | "a.m." | "p.m." )      H 1–12, MM 00–59
clock24 := H ":" MM                                                           H 0–23 (one or two digits)
bareAt  := "at" H [ ":" MM ]
word    := "noon" | "midday" | "midnight"        only as the last word, or directly after "at" / "by"
range   := start ( "-" | "–" ) end               event mode only; end is clock12 or clock24
```

- `12am` → `00:00`, `12pm` → `12:00`, `noon` / `midday` → `12:00`, `midnight` → `00:00`.
- A time with no am/pm and an hour of 12 or less written **without** a leading zero (`7:30`, `at 8`) uses the
  everyday guess: 1–7 → afternoon/evening (add 12), 8–11 → morning, 12 → `12:xx`, 0 → `00:xx`. A leading zero
  (`07:30`) or an hour of 13 or more is taken literally.
- A directly preceding `at`, `by` or `from` is absorbed into the token.
- Range: the start may omit am/pm and then takes the end's; if that puts the start after the end the start
  flips to the other half of the day (`11-1pm` → 11:00 to 13:00). When both ends are clear (am/pm, a leading
  zero, or an hour above 12) and the end comes first, it belongs to the next day: `11pm-1am` and `11-1am` →
  23:00, 120 minutes; `22:00-06:00` → 480. `minutes = end − start`; if that is not
  between 5 and 1 439 the range is dropped and only the start time is kept.
- A time with no day chip sets `day = ctx.today`, or tomorrow when `ctx.nowTime` is given and the time is not
  later than it.
- Not times: `7up`, `24/7`, `5k`, `top 10`, `room 101`, `ps5`, `13pm`, `25:00`, `7:75`, `4.30` (no am/pm).

**Day** (`todo`, `event`).

```
day := "today" | "tonight" | "tomorrow" | "tmrw" | "tmr"
     | [ "this" ] weekday | "next" weekday
     | "next week" | "next month" | [ "this" | "the" | "next" ] "weekend"
     | weekday [ "," ] writtenDate | monthDate [ "," ] weekday         writtenDate: monthDate [ year4 ] | isoDate
     | weekday [ "the" ] ordinal                                      only when that date is that weekday
     | "in" ( N | "a" | "an" ) ( day(s) | week(s) | month(s) )        N 1–999
     | monthDate [ year4 ] | isoDate | "the" ordinal | "end of month"
monthDate := D [ordinal suffix] month | month D [ordinal suffix]      D 1–31 and valid for that month
```

- `today`, `tonight` → `ctx.today`; `tomorrow` → `+1`.
- A weekday (bare or with `this`) → the first such day **on or after** today. `next <weekday>` → that weekday
  inside the 7 days starting at `startOfWeek(today, weekStartsOn) + 7`.
- **A weekday with its written date is one token, and the written date decides.** The weekday may be short or full
  and may follow `on`, `by`, `due`, `this`, `next` or `until`: `party saturday 6 feb` → 02-06, `dentist fri 12 mar
  3pm` → 03-12 15:00. A weekday *behind* the date joins the token only when the two agree (`6 feb sat`; in `6 feb
  sunday` the weekday stays in the title). `sat 6th` and `sat the 6th` count when that date is a Saturday. A
  weekday is no token when only a time separates it from a date (`dinner sat 7pm 6 feb` keeps `sat`).
- `next weekend` → the Saturday after the coming or current weekend (01-23). `the weekend` = `weekend`.
- `next week` → `startOfWeek(today) + 7`. `next month` → the 1st of next month. `weekend` → today if today is
  Saturday or Sunday, else the coming Saturday. `end of month` → the last day of this month.
- `in N days` → `+N`; `in N weeks` → `+7N`; `in N months` → `addMonths`. `a` / `an` = 1.
- A month date without a year → the next such date on or after today. With a 4-digit year or as `YYYY-MM-DD`
  it is taken as written, even if past. `the 31st` → `clampMonthDay` in this month if that is on or after
  today, else next month.
- A directly preceding `on`, `by`, `due`, `due on` or `due by` is absorbed into the token; before `weekend` also
  `at` and `over`.
- **Guards against false dates** (all tested):
  - Bare month names are never dates (`may need milk`, `march for science`).
  - A weekday or `weekend` after `last`, `past` or `previous`, or before `after next`, is no token (`last friday`).
  - Short weekday forms (`mon tue tues wed weds thu thur thurs fri sat sun`) count only when they directly
    follow `on`, `by`, `due`, `this`, `next` or `every`, or are the first or last word of what is left of the
    line. Full names (`friday`) count anywhere.
  - A short form is never a day when the next word is a blocked follower: after `sun`: cream, screen, block,
    hat, glasses, flower, flowers, dried, lotion, tan, lounger, roof, room, burn, shade, dress; after `sat`:
    nav, down, phone; after `mon`: ami, cheri.
  - A bare ordinal (`12th birthday card`) is not a date; it needs `the` or a month.
  - Numeric dates with slashes or dots (`12/3`) are not parsed in v1 (ambiguous order; see "later").

**Quantity** (`item` only). `NUM` is 1–4 digits with an optional decimal part of 1–2 digits after `.` or `,`,
and must be greater than 0.

```
lead  := NUM [space] ("x" | "×") space rest            "2x lemons", "2 x lemons"
       | NUM [space] UNIT [ "of" ] space rest           "500g mince", "1.5 kg flour", "2 cans of tomatoes"
       | NUM space rest                                 "2 lemons"
trail := rest space ("x" | "×") [space] NUM             "lemons x2", "lemons × 3"
       | rest space NUM [space] ("x" | "×")             "lemons 2x"
       | rest space NUM [space] UNIT                    "flour 2kg"
```

- "Lead" and "trail" are anchored to the start and end of what is left of the line after the earlier stages
  (so `2 lemons @us #groceries` still leads with `2`). `rest` must contain at least one letter. A lead match
  wins over a trail match.
- Unit words → canonical `Unit`: g (g, gr, gram, grams) · kg (kg, kgs, kilo, kilos) · oz · lb (lb, lbs, pound,
  pounds) · ml · l (l, liter, liters, litre, litres) · tsp · tbsp · cup(s) · pint(s) · pack (pack, packs, pkt,
  packet, packets) · can (can, cans, tin, tins) · jar(s) · bottle(s) · bag(s) · box(es) · bunch(es) · dozen ·
  loaf (loaf, loaves) · slice(s) · piece (piece, pieces, pc, pcs).
- Measurement units (g, kg, oz, lb, ml, l, tsp, tbsp) are always units. Container and count units (the rest)
  are units only when followed by `of`, or when `NUM > 1` and the word is in its plural form. So
  `2 cans tomatoes` → 2 × can, but `1 can opener` → qty 1, title "can opener", and `2 bottle brushes` → qty 2,
  title "bottle brushes".
- Not quantities: a number glued to anything that is not a unit (`7up`, `2% milk`, `3-ply tissues`, `50/50 mix`,
  `1st aid kit`, `4x4 gauze`); a trailing bare number (`formula 1`, `wd 40`, `eggs 12`); a leading number whose
  next word is one of `up, spice, bean, cheese, grain, layer, ply, in, minute, min, hour, step, way`
  (`5 spice powder`, `7 up`).

**Title.** Remove all token ranges, collapse whitespace, trim, then strip leading and trailing `- – — : ; ,`.
Case is kept as typed. The title may be `''` (for example the input `tomorrow`); the bar does not allow adding
an empty title.

**Parser table.** The unit test is one table of at least 80 rows in this shape. Context for all rows:
`today '2027-01-13'` (a Wednesday), `me 'A'`, `partner 'B'`, `names { me: 'Alex', partner: 'Sam' }`,
`weekStartsOn 1`, no `nowTime` unless stated. "—" means no tokens and the title equals the input.

| # | mode | input | expected |
|---|---|---|---|
| 1 | item | `2 lemons` | title `lemons`, qty 2 |
| 2 | item | `lemons x2` | title `lemons`, qty 2 |
| 3 | item | `2x lemons` | title `lemons`, qty 2 |
| 4 | item | `500g mince` | title `mince`, qty 500, unit g |
| 5 | item | `1,5 l milk` | title `milk`, qty 1.5, unit l |
| 6 | item | `flour 2kg` | title `flour`, qty 2, unit kg |
| 7 | item | `2 cans of tomatoes` | title `tomatoes`, qty 2, unit can |
| 8 | item | `1 can opener` | title `can opener`, qty 1 |
| 9 | item | `2 bottle brushes` | title `bottle brushes`, qty 2 |
| 10 | item | `7up` | — |
| 11 | item | `2% milk` | — |
| 12 | item | `3-ply tissues` | — |
| 13 | item | `formula 1 magazine` | — |
| 14 | item | `5 spice powder` | — |
| 15 | item | `eggs 12` | — |
| 16 | item | `gauze 4x4` | — |
| 17 | item | `sun dried tomatoes` | — |
| 18 | item | `fish fri` | — |
| 19 | item | `oat milk @sam` | title `oat milk`, who B |
| 20 | item | `candles #party` | title `candles`, listHint `party` |
| 21 | item | `apartment #4 key` | — |
| 22 | item | `lemons (unwaxed)` | title `lemons`, note `unwaxed` |
| 23 | item | `2 lemons @us #groceries (for the cake)` | title `lemons`, qty 2, who both, listHint `grocery`, note `for the cake` |
| 24 | item | `email a@b.co` | — |
| 25 | todo | `2 lemons` | — (no quantities outside item mode) |
| 26 | todo | `bins every thu` | title `bins`, repeat schedule 1 week `[4]` anchor 2027-01-14, day 2027-01-14 |
| 27 | todo | `sheets every 2 weeks after done` | title `sheets`, repeat after-done 2 week, day 2027-01-13 |
| 28 | todo | `water plants 10 days after done` | title `water plants`, repeat after-done 10 day, day 2027-01-13 |
| 29 | todo | `call mum tomorrow` | title `call mum`, day 2027-01-14 |
| 30 | todo | `dentist fri 3pm` | title `dentist`, day 2027-01-15, time 15:00 |
| 31 | todo | `book flights by fri` | title `book flights`, day 2027-01-15 |
| 32 | todo | `pay rent every month on the 1st` | title `pay rent`, repeat 1 month monthDay 1 anchor 2027-02-01, day 2027-02-01 |
| 33 | todo | `backup every last day` | repeat 1 month monthDay last, anchor and day 2027-01-31 |
| 34 | todo | `gym every mon wed fri` | repeat 1 week `[1,3,5]`, anchor and day 2027-01-13 |
| 35 | todo | `recycling every other tue` | repeat 2 week `[2]`, anchor and day 2027-01-19 |
| 36 | todo | `passport renewal 12 mar` | day 2027-03-12 |
| 37 | todo | `taxes 5 jan` | day 2028-01-05 (rolled to next year) |
| 38 | todo | `stretch daily until 30 jun` | title `stretch`, repeat 1 day anchor 2027-01-13 until 2027-06-30 |
| 39 | todo | `gift every year on 12 mar` | repeat 1 year anchor 2027-03-12, day 2027-03-12 |
| 40 | todo | `inspection next week` | day 2027-01-18 |
| 41 | todo | `haircut next fri` | day 2027-01-22 |
| 42 | todo | `tidy desk this weekend` | day 2027-01-16 |
| 43 | todo | `call sam in 3 days` | day 2027-01-16 |
| 44 | todo | `invoice on the 31st` | title `invoice`, day 2027-01-31 |
| 45 | todo | `renew 2027-02-01` | title `renew`, day 2027-02-01 |
| 46 | todo | `meds at 8` | title `meds`, time 08:00, day 2027-01-13 |
| 47 | todo | `meds at 8` with `nowTime '09:30'` | time 08:00, day 2027-01-14 |
| 48 | todo | `@sam call plumber tmrw 9am` | title `call plumber`, who B, day 2027-01-14, time 09:00 |
| 49 | todo | `tomorrow` | title ``, day 2027-01-14 |
| 50 | todo | `buy sun cream` | — |
| 51 | todo | `sun cream` | — (blocked follower) |
| 52 | todo | `update sat nav` | — |
| 53 | todo | `may need milk` | — |
| 54 | todo | `march for science poster` | — |
| 55 | todo | `12th birthday card` | — |
| 56 | todo | `top 10 list` | — |
| 57 | todo | `24/7 pharmacy number` | — |
| 58 | todo | `run 5k` | — |
| 59 | todo | `everyday tasks` | — |
| 60 | todo | `sunday roast shopping` | title `roast shopping`, day 2027-01-17 (full names parse anywhere; one tap makes it text) |
| 61 | todo | `sunday roast shopping` with `literal ['sunday']` | — |
| 62 | event | `fri 7pm dinner` | title `dinner`, day 2027-01-15, time 19:00 |
| 63 | event | `dinner 7-9pm` | title `dinner`, day 2027-01-13, time 19:00, minutes 120 |
| 64 | event | `brunch sat 11-1pm` | title `brunch`, day 2027-01-16, time 11:00, minutes 120 |
| 65 | event | `trip 10am-2pm` | time 10:00, minutes 240 |
| 66 | event | `movie 7:30` | time 19:30 |
| 67 | event | `standup 07:30` | time 07:30 |
| 68 | event | `lunch noon` | title `lunch`, time 12:00 |
| 69 | event | `afternoon tea sat` | title `afternoon tea`, day 2027-01-16, no time |
| 70 | event | `flight 13pm` | — |
| 71 | event | `date night every other fri 7pm @us` | title `date night`, repeat 2 week `[5]` anchor 2027-01-15, day 2027-01-15, time 19:00, who both |
| 72 | event | `birthday every 12 mar` | repeat 1 year anchor 2027-03-12, day 2027-03-12 |
| 73 | event | `Dinner, then movie fri` | title `Dinner, then movie`, day 2027-01-15 |

The builder extends the table past 80 rows with: every weekday short and long form, every month name, every
unit word, every repeat one-word form, `weekStartsOn 0` variants of rows 40 and 41, a not-paired context
(`partner: null`, `@them` stays text), a 29 Feb month date, and token offset assertions for at least 10 rows
(for row 62: `day [0,3) 'fri'`, `time [4,7) '7pm'`).

### 4.5 `QuickAddBar`

A full-width bar meant for `Screen`'s `footer` slot, so it is sticky and in the thumb zone. With `floating` it
positions itself `fixed` at the bottom, lifted by `useKeyboardInset()` and the bottom safe area.

Layout, bottom to top:

1. **Input row.** A single-line text input (48 px high, pill shape, 16 px text so mobile browsers do not zoom,
   `enterKeyHint="done"`, `autoCapitalize="sentences"`, `autoCorrect` on, max 280 characters) and a 48 px round
   primary **Add** button to its right. Behind the input sits an `aria-hidden` mirror layer with the same font
   metrics and padding that renders the text with a soft tinted background behind each token range; the input
   itself has a transparent background. The mirror's `scrollLeft` follows the input's on every `scroll` and
   `input` event.
2. **Chip row** (shown when there is at least one chip or the input is focused; scrolls horizontally): first
   the recognised and manually set chips, then dashed "ghost" buttons for each kind the mode allows that is not
   present yet. Ghost kinds: `item` → quantity, who, list (only when `lists` has 2 or more entries), note;
   `todo` → day, repeat, who, list (same condition); `event` → day, time, repeat, who.
3. **Suggestion row** (when `suggest` returns results): up to 5 pills, `label` with a small muted `hint`.

Behaviour:

- On every keystroke: `pieces = splitQuickAdd(text, { commas: mode !== 'event' })`. With one piece, parse it
  with `parseQuickAdd` and show its tokens as chips. With several pieces, the chip row is replaced by one line
  "Adds N things" and the Add button shows a count badge.
- The parse context comes from the platform: `day.today()`, `useMe()`, `usePartner()`, member display names,
  the `weekStartsOn` prop, `nowTime` from `now()` formatted in the device zone.
- **Chips are buttons.** Tapping one opens a small `Sheet` editor for that kind; every editor has the same
  two footer actions, "Done" and "Just text" (for typed chips) or "Remove" (for manual ones).

  | kind | Chip label | Editor |
  |---|---|---|
  | qty | `×2`, `500 g` | `Stepper` for the number, a row of unit chips (none, g, kg, ml, l, pack, can, bottle, bag) |
  | day | `Fri 15 Jan` (`Today`, `Tomorrow` when so) | quick picks Today, Tomorrow, This weekend, Next week, plus a native date input |
  | time | via `formatClock` (respects 12/24-hour) | native time input, optional end time in event mode |
  | repeat | `describeRepeat(rule)` | `RepeatPicker` |
  | who | avatar + `me` / partner's name / `us` | three large choices (two when not paired) |
  | list | list name, or the raw hint with a "?" when unresolved | the `lists` to choose from |
  | note | first 24 characters | a `TextArea`, max 200 characters |

  A value set in an editor is an **override**: it wins over whatever the text says for that kind and the typed
  token (if any) stays highlighted. "Just text" adds the token's lower-cased text to the `literal` set and
  removes any override for that kind. Ghost buttons open the same editor and create an override with no text.
  `defaults` start as overrides.
- **Suggestions.** `suggest(title)` is called synchronously with the current parsed title when it has at least
  one character and there is a single piece. Tapping a suggestion adds immediately: the result is the current
  parse with `title` replaced by the suggestion's `label`.
- **Adding** (Enter, the keyboard's done key, or the Add button): build one `QuickAddResult` per piece, apply
  overrides to every piece, drop pieces with an empty title, clip titles to 140 characters. If nothing remains,
  shake the input gently and do nothing. If more than 12 remain, ask first in a `Sheet`: "Add all N?" with the
  list of titles, **Add all** and **Not now**. Then call `onAdd(results)`, clear the text, overrides (back to
  `defaults`) and `literal`, and keep focus when `stayOpen` is not false. If `onAdd` throws or rejects, keep
  the text and `toast("That didn't go in. It's still in the box.")`.
- **Paste.** A paste containing a newline or tab is intercepted: the pasted text is run through the same
  split-and-add path directly (with the over-12 confirmation) instead of being inserted into the single-line
  input. Chips set by hand go with the block only when the box was empty; otherwise they stay with the line being
  typed. More than 100 pieces: add the first 100 and toast "That's a big haul. The first 100 are in."
- The bar is never disabled, including offline; it has no loading state. Empty state is the placeholder.
- The bar holds only React state. A half-typed line is not persisted across navigation.

### 4.6 `RepeatPicker`

Inline content (the caller, or the bar's chip editor, supplies the `Sheet`). Emits `onChange` with a
normalised rule on every valid change, and `undefined` for "Doesn't repeat".

1. **Preset chips**: Doesn't repeat · Every day · Every week · Every 2 weeks · Every month · Every year ·
   Custom. Presets build a schedule rule anchored at `anchor` (week presets use the anchor's weekday, month
   presets its day of month). The matching preset is highlighted for an incoming `value`; anything else selects
   Custom.
2. **Custom panel**: "Every" + `Stepper` (1–99) + `SegmentedControl` day / week / month / year.
   - week: seven round toggle buttons in `weekStartsOn` order; the last active one cannot be switched off.
   - month: `SegmentedControl` "On day" (with a `Stepper` 1–31) / "Last day". For 29–31 a helper line:
     "Shorter months use their last day."
   - year: a line "On 12 Mar" taken from the anchor (changing it means changing the start day).
3. **Count from** (only when `allowAfterDone` and unit is not year): `SegmentedControl` "The calendar" /
   "When it was last done", each with one line of help: "Bin day stays bin day." / "Good for things like
   watering plants." Choosing the second emits an `after-done` rule and hides weekday, month-day and end
   controls.
4. **Ends** (schedule only): "Never" / "On a date" with a native date input (min = anchor).
5. **Summary**: `describeRepeat(rule)` in display type, and under it "Next: Thu 14 Jan · Thu 21 Jan · Thu 28
   Jan" from the first three `occurrencesBetween(rule, anchor, anchor + 3 years, 3)`. For after-done: "Next one
   lands N days after you tick it."

### 4.7 Position keys

Keys are strings over the 62 characters `0-9A-Za-z`, compared with plain code-unit comparison (`<`, `>`).
**Never use `localeCompare` on keys.**

Format: `key = head + fraction`.

- The head's first character sets the head's total length: `a` → 2 characters, `b` → 3 … `z` → 27; `Z` → 2,
  `Y` → 3 … `A` → 27. The remaining head characters are base-62 digits. Heads therefore sort like integers:
  `… Zy < Zz < a0 < a1 < … < az < b00 < b01 …`.
- The fraction is zero or more base-62 digits and never ends in `0`.

`keyBetween(a, b)` returns a key strictly between `a` and `b` (`null` = no bound):

- both `null` → `'a0'`.
- `b` null (append) → the next head after `a`'s head (`a0 → a1`, `az → b00`, `a0V → a1`).
- `a` null (prepend) → `b`'s own head if `b` has a fraction (`a0V → a0`), otherwise the previous head
  (`a0 → Zz`, `Zz → Zy`).
- both set, same head → head + the midpoint of the two fractions: the shortest digit string strictly between
  them, choosing the middle digit when there is room (`a0`,`a1` → `a0V`; `a0`,`a0V` → `a0G`; `a0V`,`a1` → `a0l`;
  `a0G`,`a0V` → `a0O`).
- both set, different heads → the next head after `a`'s if it is below `b` (`a1`,`a3` → `a2`), otherwise
  `a`'s head + midpoint of `a`'s fraction and the top (`Zz`,`a0` → `ZzV`).
- Throws `RangeError` for a malformed key (bad character, wrong head length, fraction ending in `0`) and when
  `a >= b`.

`keysBetween(a, b, n)`: `n = 0` → `[]`; open-ended ranges repeat append or prepend
(`keysBetween(null, null, 5)` → `a0 a1 a2 a3 a4`; `keysBetween(null, 'a0', 3)` → `Zx Zy Zz`); a closed range
splits at the midpoint recursively so keys stay short (`keysBetween('a0','a1',3)` → `a0G a0V a0l`).

Measured behaviour the tests pin: 1 000 appends or prepends never exceed 3 characters; 2 000 inserts at random
positions stay sorted, unique and at most about 6 characters; 1 000 inserts into the *same* gap grow to roughly
170–200 characters (acceptable; see "later" for rebalancing). Features should add new rows by append or prepend.

`comparePos(x, y)`: by `pos` (code units), then by `id` (code units). A row with a missing or malformed `pos`
sorts after all valid ones, by `id`. This tie-break is what makes two phones agree when both generated the same
key for different rows.

`keyAt(sorted, index, count = 1)`: `sorted` is the display order without the rows being inserted or moved.
`lower = sorted[index − 1]?.pos ?? null`, `upper = sorted[index]?.pos ?? null`.

- `lower` and `upper` differ (or either is null) → `keys = keysBetween(lower, upper, count)`, `fixes = []`.
- `lower === upper` (the drop point is inside a group of equal keys): let `j` be the first index `≥ index` whose
  `pos` is greater than `lower` (or `sorted.length`), `ceiling = sorted[j]?.pos ?? null`,
  `fresh = keysBetween(lower, ceiling, count + (j − index))`. `keys = fresh.slice(0, count)` and `fixes` re-key
  rows `index … j − 1` with the remaining keys in order. Both phones compute the same fixes from the same state.
- `index` outside `0 … sorted.length` or an unsorted input → `RangeError`.

### 4.8 Names and ids

`normalizeName(s)`, in order:

1. Unicode-normalise to NFKD, remove combining marks after Latin, Greek and Cyrillic letters only, lower-case,
   recompose (NFC). Elsewhere a mark can change the word, so it stays. Hebrew points, Arabic short vowels and
   invisible characters are always removed.
2. Replace `ß → ss`, `æ → ae`, `œ → oe`, `ø → o`, `đ → d`, `ł → l`, `ð → d`, `þ → th`.
3. Replace `&` with ` and `. Delete apostrophes (`'`, `’`, `` ` ``). Replace every character that is not a
   letter or digit (any script) with a space.
4. Collapse runs of spaces and trim.
5. Drop one leading `a`, `an`, `the` or `some` when another word follows.
6. Singularise the **last word only**, if it has at least 4 letters:
   - irregulars first: loaves→loaf, leaves→leaf, knives→knife, halves→half, shelves→shelf, scarves→scarf,
     children→child, teeth→tooth, feet→foot, mice→mouse, geese→goose, men→man, women→woman, people→person,
     buses→bus, lenses→lens, canoes→canoe;
   - unchanged: lens, bus, gas, plus, news, atlas, canvas, christmas, and any word ending in `ss`, `us` or `is`
     (glass, hummus, asparagus, couscous, citrus, tennis);
   - `…ies` (5+ letters) → `…y`, and `…ie` (5+ letters) → `…y` as well, so cookie and cookies both become
     `cooky` and berries becomes `berry`;
   - `…oes` (6+ letters) → `…o` (tomatoes, potatoes, mangoes);
   - `…ches`, `…shes`, `…sses`, `…xes` → drop `es` (peaches, dishes, glasses, boxes);
   - otherwise a final `s` is dropped (eggs, lemons, pies, shoes, sizes).

   The result is for matching only and is never shown. A slightly wrong stem is harmless as long as singular
   and plural of the same thing meet.

Required pairs (each line must normalise to the same string, given on the right):

| Inputs | Normal form |
|---|---|
| `Lemons`, `lemon`, ` LEMON  ` | `lemon` |
| `Oat  Milk`, `oat milk` | `oat milk` |
| `Crème fraîche`, `creme fraiche` | `creme fraiche` |
| `JALAPEÑOS`, `jalapeno` | `jalapeno` |
| `Tomatoes`, `tomato` | `tomato` |
| `Berries`, `berry` | `berry` |
| `cookie`, `Cookies` | `cooky` |
| `Mac & Cheese`, `mac and cheese` | `mac and cheese` |
| `the bins`, `Bin` | `bin` |
| `Mum's card`, `mums card` | `mums card` |
| `ice-cream`, `Ice Cream` | `ice cream` |
| `Loaves`, `loaf` | `loaf` |
| `glasses`, `glass` | `glass` |
| `AA batteries`, `aa battery` | `aa battery` |
| `Straße`, `strasse` | `strasse` |
| `hummus` | `hummus` |

And must stay different: `milk` / `oat milk`; `peas` / `pear`; `tea bags` / `teas bag` (only the last word is
singularised, so `tea bag` and `tea bags` meet but `teas bag` does not); かき / かぎ; くり / ぐり; दाल / दिल;
ข้าว / ขาว.

`nameId(scope, name)`:

1. `scope` must match `/^[A-Za-z0-9_-]{1,40}$/` (a list id from `newId()` qualifies), else `RangeError`.
2. `n = normalizeName(name)`; empty → `RangeError('empty name')`.
3. `slug = n` with spaces turned into `-` and every character outside `[a-z0-9-]` removed.
4. If `n` consists only of `[a-z0-9 ]` and `scope.length + 1 + slug.length ≤ 80` → `scope + '.' + slug`
   (`nameId('L1', 'Oat Milks') === 'L1.oat-milk'`).
5. Otherwise → `scope + '.' + slug.slice(0, 80 − scope.length − 12) + '_' + hash10(n)`, where `hash10` is ten
   base-36 characters: two 32-bit FNV-1a hashes of `n`'s UTF-16 code units (offset bases `0x811c9dc5` and
   `0x9747b28c`, prime `0x01000193`), each as base 36 left-padded to 7, concatenated, first 10 kept. Reference
   values: `hash10('молоко') === '1mhgzwu163'`, `hash10('牛乳') === '09cvoff0gh'`, so
   `nameId('L1', 'Молоко') === 'L1._1mhgzwu163'`.

Plain slugs never contain `_`, so the two forms cannot collide. Every result matches the platform id rule
(at most 80 characters of `[A-Za-z0-9._-]`).

### 4.9 Soft delete and the 30-day drawer

- `softDelete(coll, id, by)` → `db.merge(coll, id, { deletedAt: now(), deletedBy: by })`.
- `restore(coll, id)` → `db.merge(coll, id, { deletedAt: null, deletedBy: null })` (merge-patch `null` removes
  the keys).
- `liveDocs(docs)` keeps documents whose `data` is an object without a numeric `deletedAt`.
- `useRecentlyRemoved(coll)` → rows with numeric `deletedAt` and `now() − deletedAt < 30 days`, newest removal
  first; `daysLeft = 30 − floor((now() − deletedAt) / 86 400 000)`, minimum 1.
- **Delete wins over a concurrent edit.** If one phone removes a row while the other edits it offline, the
  merged row keeps `deletedAt` together with the edit; it shows in the drawer with the new text and either
  partner restores it with one tap. Re-adding the same name through the recipe in 3.10 revives it.
- `purgeRemoved(coll, { olderThanDays = 90, limit = 50 })` hard-deletes (`db.del`) up to `limit` rows whose
  `deletedAt` is older than the threshold and resolves to how many it deleted. Features call it at most once
  per app session per collection, on opening the screen. Rows between 30 and 90 days are invisible but kept, so
  a phone that was offline for weeks cannot bring them back half-formed.
- Because `db.merge` creates a missing document, a phone offline for longer than 90 days could re-create a
  purged row as a fragment (for example only `{ checkedAt }`). Features must treat a row without its required
  fields (no `name`, no `pos`) as non-existent; `liveDocs` already drops data-less documents and each feature
  adds its own required-field check.

### 4.10 Keeping the text that lost

Problem: two partners change the same text field while one or both are offline; the merge keeps whichever
arrived last and the other text vanishes without a trace. Solution: each writer also records its own text in a
per-member slot next to the field. Nested objects merge, so after both writes arrive the document holds the
winner in the field and **both** members' texts in `edits`, and the loser can be derived on either phone.

`editPatch(current, field, value, by, at)` returns the merge patch:

```ts
{ [field]: value,
  edits: { [field]: { [by]: { text: value, base: typeof current?.[field] === 'string' ? current[field] : null, at } } },
  editsSeen: { [field]: null } }
```

When the field still holds the writer's own latest words, `base` keeps the value it already had in their slot:
touching up one's own text is still an answer to what was there before it, and must not look like a clash with the
partner's older, long-read text.

If `value` is longer than 2 000 characters the patch is `{ [field]: value, edits: { [field]: null },
editsSeen: { [field]: null } }` (long text is not tracked). `patchKeepingPrev(coll, id, field, value, by)` is
`db.merge(coll, id, editPatch(db.get(coll, id)?.data, field, value, by, now()))`. If `value` equals the current
field value it does nothing.

`losingEdit(data, field, at)`:

1. `cur = data[field]`; `slots = data.edits?.[field]`. Need `cur` to be a string and exactly two member slots,
   else `null`.
2. The **winner** is the slot whose `text === cur`. If neither or both match → `null`.
3. The **loser** is the other slot. If `loser.text === winner.base` → `null` (the winner had seen that text and
   chose to replace it: an ordinary edit, not a conflict). If `loser.text.trim() === ''` → `null`.
4. If `data.editsSeen?.[field]` is a number and `at − it > 24 hours` → `null`.
5. Otherwise return `{ text: loser.text, by: loserMemberId, at: loser.at }`.

`useLosingEdit(coll, id, field)` wraps this with `useDoc`, `useMe` and `now()`:

- `losing.mine` is true when the losing text is the current member's.
- When a conflict is first observed and `editsSeen[field]` is unset, it writes
  `db.merge(coll, id, { editsSeen: { [field]: now() } })` once, starting the 24-hour window from the moment a
  phone actually saw the conflict (not from when the offline edit was typed).
- `restore()` → `patchKeepingPrev(coll, id, field, losing.text, me.id)`. Afterwards the restorer's slot has
  `base` equal to the replaced text, or both slots hold the same text, so `losingEdit` returns `null` on both
  phones.
- `dismiss()` → `db.merge(coll, id, { edits: { [field]: { [losing.by]: null } } })`.

Worked case: title is `Milk`. Offline, Alex writes `Oat milk`, Sam writes `Milk (2 L)`. Sam's write arrives
last. Document: `title: 'Milk (2 L)'`, `edits.title = { A: { text: 'Oat milk', base: 'Milk' }, S: { text:
'Milk (2 L)', base: 'Milk' } }`. Winner Sam, loser Alex, `'Oat milk' !== 'Milk'` → both phones show the chip.
Sam's reads "Alex wrote: “Oat milk” · Restore"; Alex's reads "Yours was: “Oat milk” · Restore". Whoever taps
first settles it on both phones. If instead Sam had been online, seen `Oat milk` and changed it, Sam's `base`
would be `'Oat milk'` and no chip appears.

Use it for short human text only (titles, notes, labels). Do not use it for structured fields.

### 4.11 Money

All amounts are integers in the currency's minor unit (cents, pence, yen). Any non-integer or negative
`amount` throws `RangeError`; nothing in this module ever produces a fraction.

`splitShares(amount, mode, opts)` returns `{ payer, other }` with `payer + other === amount`, both ≥ 0:

| mode | `other` | Notes |
|---|---|---|
| `even` | `floor(amount / 2)` | the payer absorbs the odd unit: 1001 → payer 501, other 500; 1 → 1 / 0 |
| `usual` | `floor(amount × (100 − usualPayerPct) / 100)` | `usualPayerPct` is the payer's share, integer 0–100, default 50; 1001 at 60 → 601 / 400; 999 at 60 → 600 / 399; 1000 at 33 → 330 / 670 |
| `all-payer` | `0` | "this one's mine" |
| `all-other` | `amount` | "I paid for your thing" |
| `exact` | `opts.otherExact` | required integer 0–`amount`, else `RangeError` |
| `treat` | `0` | same numbers as `all-payer`; the feature marks the entry as a gift |

`balanceOf(entries, me)`: entries in ledger order (ascending time-sortable id), removed entries already
filtered out. Start at 0 and walk forward:

- `expense` and `payment`: add `otherShare` when `paidBy === me`, subtract it otherwise. (A payment is the
  payer handing the other person `otherShare`; it moves the balance the same way as paying for their thing.)
- `even-out` ("call it even"): set the running balance to 0. Its `paidBy` and `otherShare` are ignored by the
  maths; `otherShare` records what was forgiven, for display. Two partners both tapping "call it even" offline
  simply produce two zeroing lines and the same balance.

Result > 0: the partner owes me. < 0: I owe the partner. 0: all square. Property (tested): for any ledger,
`balanceOf(e, a) === -balanceOf(e, b)`. Editing or removing an old expense changes the balance only when no
`even-out` follows it.

`minorDigits(currency)`: `new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions()
.maximumFractionDigits`; an unknown code → 2.

`formatMoney(minor, currency, { sign = 'auto', locale })`: `Intl.NumberFormat(locale, { style: 'currency',
currency, signDisplay })` applied to `minor / 10 ** minorDigits(currency)` (the only division in the module,
display only). `sign: 'always'` uses `signDisplay: 'exceptZero'`; `'never'` formats the absolute value.
`formatMoney(1250, 'USD', { locale: 'en-US' }) === '$12.50'`, `formatMoney(1250, 'JPY', { locale: 'en-US' })
=== '¥1,250'`, `formatMoney(-305, 'EUR', { locale: 'en-GB' }) === '-€3.05'`. If `Intl` rejects the currency
code, fall back to `'12.50 XYZ'`. `locale` undefined means the device locale.

`parseMoney(input, currency)`: trim; a leading `-` → `null` (amounts are entered positive); remove currency
symbols, letters (a currency word takes its full stop with it: `kr. 50`), spaces and apostrophes that group
thousands (`1'000`). Letters or symbols between digits, and `5k`, → `null`. If both `.` and `,` occur, the last one is the decimal
separator and the others are removed. If only one kind occurs once: it is a thousands separator when followed
by exactly 3 digits and the currency does not have 3 minor digits, otherwise the decimal separator. A thousands
group needs 1–3 digits before it and no leading 0, so `0.125` and `1234,567` → `null`; `1,00,000` counts as grouped. More
decimals than the currency has → `null`. Build the integer from digit strings (no float multiplication).
`'12.50'` → 1250, `'12,5'` → 1250, `'1,000'` → 100000, `'1.234,56'` → 123456, `'12'` → 1200, `''` and `'abc'`
→ `null`, JPY `'1250'` → 1250.

---

## 5. Data model

The kit owns **no collections** and writes only to collections its caller names. It defines field conventions
that features put on their own documents:

```ts
// ordering: one string per row, written by a single merge on move
interface Ordered { pos: string }

// soft delete (3.7): present only while removed
interface Removable { deletedAt?: number; deletedBy?: MemberId }

// text conflict memory (4.10): maintained only by patchKeepingPrev / useLosingEdit
interface EditTracked {
  edits?: Record<string /* field */, Record<MemberId, { text: string; base: string | null; at: number }>>;
  editsSeen?: Record<string /* field */, number>;
}

// recommended shape for anything that repeats (feature-owned)
interface Repeating { repeat?: RepeatRule; due?: LocalDay; time?: ClockTime; lastDone?: LocalDay }

// recommended completion document, id = `${thingId}.${cycleKey(rule, due)}` (feature-owned)
interface Completion { routineId: string; cycle: string; by: Record<MemberId, { at: number; day: LocalDay }> }
```

Id conventions: rows whose duplicates should converge use `nameId(scope, name)`; completions use the cycle id
above; everything else uses `newId()`.

- Private or sealed documents: none.
- Compare-and-set: none inside the kit. All kit writes are plain merges or deletes, which is what keeps every
  helper usable offline.
- Realtime channel traffic and presence: none.
- Device-local state: none persisted. `QuickAddBar` keeps text, overrides and the `literal` set in React state.
- Size: `edits` holds at most two texts of at most 2 000 characters per tracked field; position keys are a few
  characters; nothing here approaches the 64 KB document limit.

## 6. Content needed

All of it is small, bundled, English-only in v1 and freshly written. It lives in `parse/lexicon.ts` and
`copy.ts` so a later locale pack can replace both.

### 6.1 Parser lexicon

- Weekdays (short and long forms), months (short, `sept`, long), unit words → canonical unit, repeat one-word
  forms, day words, absorber words, blocked followers for weekdays, blocked followers for a leading number:
  exactly the lists in 4.4. Quantity: about 150 words in total.

### 6.2 Words produced

- `describeRepeat` strings (table in 4.2), weekday and month abbreviations, ordinals.

### 6.3 Bar copy

One placeholder per mode is picked at random per mount from a pool of 6 each (18 lines). Tone: a friend showing
a shortcut, lower-case, no instructions. Examples:

- item: `oat milk` · `2 lemons` · `coffee beans (the good ones)` · `tomatoes x4 @us`
- todo: `bins every thu` · `call the vet tomorrow` · `sheets every 2 weeks after done` · `book flights by fri`
- event: `fri 7pm dinner` · `sat 10-12 market` · `movie night every other fri`

Other strings (complete list for v1):

- Ghost buttons (accessible names): "Add a quantity", "Pick a day", "Pick a time", "Make it repeat",
  "Whose is it?", "Choose a list", "Add a note".
- Editors: "Done", "Just text", "Remove", "Today", "Tomorrow", "This weekend", "Next week".
- Batch: "Adds 3 things", "Add all 23?", "Add all", "Not now", "That's a big haul. The first 100 are in."
- Failure: "That didn't go in. It's still in the box."
- Announcements for screen readers: "Day: Friday 15 January", "Repeats every week on Thursday", "For Sam",
  "Quantity 2".

### 6.4 Picker copy

Preset names and helper lines exactly as in 4.6, plus "Doesn't repeat", "Custom", "Every", "On day",
"Last day", "Count from", "The calendar", "When it was last done", "Ends", "Never", "On a date", "Next:".

Starter vocabularies (grocery words, chore names) belong to the features that pass `suggest`, not to this kit.

## 7. Rewards, notifications, activity-feed moments, stats

None. The kit never calls `rewards`, `notify`, `activity`, `stats` or `moment()`, and it tracks nothing about
either partner.

What it contributes is the idempotency material features need for those calls: `nameId` and
`<id>.<cycleKey>` make natural `key` values for `moment(kind, { key })` from `us-common-kit`, so a reward or feed
line for a converged document is paid or posted once, whichever phone gets there first.

## 8. Juice and delight

Tools are plain (Together rule 6), so the delight here is speed and small, exact feedback.

- A chip that becomes recognised pops in (scale 0.9 → 1 with a slight overshoot, about 140 ms) and its tint
  fades in behind the text in the mirror layer. `haptics.light()` fires at most once per 400 ms for new chips.
  No sound on recognition.
- Add: `sfx.play('pop')` and `haptics.tap()`; the Add button squashes for one frame and the text slides up out
  of the input (120 ms) before it clears. A batch of 5 or more plays `'pop'` twice and the button's count badge
  ticks down to nothing.
- Suggestion pills slide in from the right with a 30 ms stagger.
- `RepeatPicker`: weekday buttons have a rubbery press; the three "Next:" dates roll like a split-flap when
  the rule changes; switching to "When it was last done" slides the calendar-only controls away.
- "Just text" makes the chip dissolve back into the sentence.
- No otter cameo inside the bar (it sits under a thumb all day and must stay calm). Features add their own
  around it; the overview's "great minds" twin-add moment in Lists is driven by the `addedBy` map from 3.10.
- Everything respects `useReducedMotion()`: pops and rolls become plain fades.

## 9. Accessibility and settings

- The input is a real labelled `<input>` (`label` prop). The mirror layer is `aria-hidden` and
  `pointer-events: none`.
- Every chip and ghost button is a `<button>` with a full spoken name ("Day: Friday 15 January. Change").
  Chips are at least 44 px tall including padding; the chip row scrolls and never causes page scroll.
- A polite live region announces newly recognised chips, debounced by 600 ms so typing is not interrupted.
- Kind is never signalled by colour alone: every chip carries an icon (`CalendarDays`, `Clock`, `Repeat`,
  an avatar, `List`, `StickyNote`) or a multiplication sign, plus its text.
- Nothing requires typing the grammar: every chip kind can be set from a ghost button with standard controls,
  and every typed chip can be turned back into text. Nothing requires dragging.
- Native date and time inputs are used in the editors, so platform pickers and screen readers work as usual.
- Text scales to 200%: the bar grows in height, chips wrap to a second scrolling row.
- Keyboard: Enter adds; Escape clears the text; Tab reaches chips and editors in visual order.
- Semantic colour tokens only; both themes. Token tints: day and time `primary-soft`, repeat `together-soft`,
  list `accent-soft`, quantity and note `surface-2` with a `line` border, who uses the member's colour as a
  small dot beside the name (never as the only cue).
- Settings: the kit has none. It takes `weekStartsOn` as a prop (features pass the Together profile's value)
  and uses `formatClock` from `@/core/ui` so times follow the device's 12/24-hour preference. Sound, haptics
  and reduced motion are the platform's device preferences, reached only through `@/core/fx`.

## 10. Acceptance checklist

1. `node scripts/check.mjs us-plan-kit` is clean: no type errors, all tests pass, no `any` escapes, and no file
   in the kit imports from another kit or feature.
2. The parser table has at least 80 rows, includes every row in 4.4, and at least 15 rows assert that
   something does **not** parse as a date, time or quantity.
3. Token ranges are exact: for at least 10 rows the test asserts `start`, `end` and
   `input.slice(start, end) === text`, and that tokens are sorted and non-overlapping.
4. `splitQuickAdd` passes every example in 4.3, including decimal commas, parenthesised commas, weekday lists
   and `commas: false`.
5. Repeat tests cover: every row of the grid table in 4.2; early, on-time, late and very late completion in
   both modes; `until` on the boundary day and one day after; 31st in 30-day months and February; 29 February
   across 2028–2032; weeks counted from the anchor with `every 2`.
6. Property test (at least 500 seeded random cases): for `completeRepeat`, `next` is `null` or strictly after
   both `due` and `doneDay`.
7. Round-trip test: for at least 20 rules, parsing `describeRepeat(rule)` gives the rule back.
8. Day maths is zone-proof: with `process.env.TZ` set to `America/New_York` and to `Europe/Berlin`, `addDays`
   and `occurrencesBetween` across 2027-03-14, 2027-03-28, 2027-10-31 and 2027-11-07 return consecutive days,
   and `localInstant` of 09:00 on consecutive days differs by 23 h and 25 h across the changes.
9. Position keys: all examples in 4.7 match exactly; 1 000 appends and 1 000 prepends stay within 3 characters;
   2 000 seeded random inserts stay strictly sorted and unique; `keyBetween('a1','a1')` and a key with a
   fraction ending in `0` throw; `keyAt` returns fixes when and only when the neighbours share a key, and
   applying them yields a strictly sorted list.
10. Every pair in the 4.8 table normalises as shown; `nameId` returns ids matching
    `/^[A-Za-z0-9._-]{1,80}$/` for ASCII, accented, Cyrillic, CJK, emoji-only and 200-character names, and the
    two reference hashes match.
11. `splitShares` satisfies `payer + other === amount` and both ≥ 0 for every mode over amounts 0–2 000 and
    percentages 0–100; the listed examples match; `balanceOf` is antisymmetric and resets at `even-out`.
12. `formatMoney` and `parseMoney` pass the listed examples for USD, EUR, JPY and one 3-digit currency.
13. **Two-phone convergence, simulated**: a test models two replicas with a small JSON-merge-patch function
    and applies each phone's patches in both arrival orders. It proves: (a) twin adds through the 3.10 recipe
    give one document carrying both members in `addedBy`; (b) twin completions give one completion document
    with both members in `by`; (c) the 4.10 worked case yields the same `losingEdit` result in either order
    and `null` after `restore`; (d) delete on one phone plus edit on the other leaves the row removed with the
    edit intact, and `restore` brings it back.
14. **Two real phones** (run through `us-lists`' `e2e.play.mjs`, or the kit's own if tooling provides a kit
    playground): A and B both type `milk` and add within the same second → exactly one row on both phones. A
    types `2 lemons @sam`; the bar shows a "×2" chip and a chip with Sam's name before adding; after adding, B
    sees "lemons" with quantity 2. A pastes a five-line block and B sees five rows in the pasted order.
15. `QuickAddBar` DOM tests: typing `fri 7pm dinner` in event mode renders a day chip and a time chip; tapping
    the day chip and choosing "Just text" removes it and the next add returns a result without `day`; Enter with
    an empty title does not call `onAdd`; after an add the input is empty and still focused; a ghost button sets
    an override that reaches `onAdd`.
16. `RepeatPicker` DOM tests: each preset emits the documented rule; the last active weekday cannot be turned
    off; choosing "When it was last done" emits an `after-done` rule; "Doesn't repeat" emits `undefined`; the
    summary shows `describeRepeat` and three next dates.
17. Screenshots at 360 px and 430 px, light and Night Cove: the bar with three chips and suggestions, the
    over-12 confirmation, the picker in Custom → week and Custom → month; no horizontal page scroll, all targets
    at least 44 px, mirror highlight aligned with the text.
18. With the device offline the bar adds normally and nothing in the kit throws `OfflineError` (no kit code
    path uses `ifRev`, `db.update`, `db.reveal` or `db.batch`).
19. Not paired (`usePartner() === null`): `@them` stays plain text, the who editor shows two choices, nothing
    crashes.
20. `README.md` documents every export with one example each and lists deviations and the "later" items.

## 11. Build notes

**Size.** Upper M: about 1 000 lines of logic, 600 of components, and at least as much again in tests. The
tests are the deliverable; write each table first, then the code.

**Files.**

```
src/kits/us-plan-kit/
  index.ts                  the only public entry; re-exports everything in section 3
  types.ts                  LocalDay, ClockTime, Who, RepeatRule, QuickAdd*, Unit
  days.ts                   days.test.ts            (includes the time-zone cases; sets process.env.TZ per describe)
  repeat.ts                 repeat.test.ts          (grid, next, complete, skip, cycleKey, freshness, property test)
  describe.ts               describe.test.ts        (strings, round trip)
  keys.ts                   keys.test.ts
  names.ts                  names.test.ts
  money.ts                  money.test.ts
  docs.ts                   docs.test.ts            (pure patch builders + two-replica simulation)
  parse/lexicon.ts
  parse/split.ts            parse/split.test.ts
  parse/quickAdd.ts         parse/quickAdd.test.ts  (the 80+ row table)
  copy.ts
  QuickAddBar.tsx           QuickAddBar.test.tsx    (// @vitest-environment happy-dom)
  ChipEditors.tsx
  RepeatPicker.tsx          RepeatPicker.test.tsx   (// @vitest-environment happy-dom)
  README.md
```

**Pure units that need tests:** everything except the two components and the three hooks
(`useRecentlyRemoved`, `useLosingEdit`, and the bar's internals), and those sit on pure functions
(`liveDocs`, `losingEdit`, `editPatch`, the parser) that are tested directly.

**Implementation notes.**

- Parser: a hand-written scanner over words with offsets (one pass to build `{ text, start, end }` words, then
  the stages claim ranges). Do not build one giant regular expression; per-stage small ones are fine. Keep the
  lexicon in data so a locale pack can swap it.
- Keep `parse/*`, `repeat.ts`, `days.ts`, `keys.ts`, `names.ts`, `money.ts` free of React and of `@/core/*`
  imports so they run in the default node test environment. Only `docs.ts` and the components import the SDK.
- DOM tests use React's own `createRoot` and `act` with native events; no testing library is installed and
  none may be added.
- `date-fns` is installed but not needed; the day helpers are ten lines each and avoiding `Date` objects in
  signatures is the point.
- If `@/core/sdk` or `@/core/ui` is not built yet when you start, write the pure modules and their tests first
  (they need nothing from the platform), then the SDK helpers and components.
- A kit has no route. If `scripts/play.mjs` cannot open a kit on its own, do not add files outside the kit:
  write `docs/requests/us-plan-kit--kit-playground.md` asking the tooling owner for a kit playground route and
  rely on checklist items 13, 15 and 16 until `us-lists` exercises item 14.

**Risks.**

- *False positives in the parser.* Mitigated by mode gating (nothing date-like in item mode), the guards in
  4.4, and one-tap "Just text". When in doubt, do not parse: a missed chip costs one tap on a ghost button, a
  wrong chip costs trust.
- *Mirror highlight drift* (font metrics, letter spacing, horizontal scroll on long input). If it cannot be
  made pixel-true on both themes at 360 px, fall back to chips only and say so in the README; the chips carry
  all the function.
- *`db.merge` on a missing document* creates it (confirmed in `docs/api/sdk.md`); the twin-add and
  twin-completion recipes rely on it.
- *Device time zone in tests.* `process.env.TZ` must be set before the first `Date` use in that test file.
- *Same-gap key growth.* Documented, measured, and deferred.
- *Document id rules.* Ids are limited to 80 characters of `[A-Za-z0-9._-]`; `:` is not allowed, which is why
  ids here join with `.`.

**v1 (must have).** Everything in sections 3 and 4, in English: parser with all seven chip kinds, mode gating
and guards; splitting; `QuickAddBar` with live chips, editors, ghost buttons, suggestions, batch paste;
`RepeatRule` in both modes with grid maths, completion, skip, cycle keys, descriptions, freshness;
`RepeatPicker`; position keys with `keyAt`; name normalisation and ids; soft delete, drawer hook and purge;
text-conflict memory; money split, balance, format and parse; the full test suite in section 10.

**Later.**

- Locale packs for the parser and `describeRepeat` (lexicon and copy are already separate files).
- Numeric dates (`12/3`, `12.3.`) once a per-Raft date-order setting exists; number words ("every two weeks");
  "yesterday" and other past phrases for logging; durations in words ("for 2 hours").
- Rebalancing very long position keys (`needsRebalance`, a both-phones-deterministic re-key of one list).
- Multi-pattern repeats and "nth weekday of the month" (first Monday), which need a `RepeatRule` extension.
- Snooze as a first-class operation next to skip; a `RecentlyRemovedSheet` component shared by features.
- Purging soft-deleted rows as soon as both phones have synced, if the platform ever exposes that.
- Per-category default split modes and a draggable split dial (owned by `us-tab`, built on `splitShares`).

**Changes after the review.** No export changed. The 3.10 grocery example no longer moves an item that is already
waiting on the list, the routine example calls `moment()` instead of `rewards.grant`, and `describeRepeat` states the
every-2-months wording the code already produces.
