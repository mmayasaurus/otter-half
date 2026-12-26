# Plan Kit (`us-plan-kit`)

Shared parts for the everyday tools: a one-line add bar that understands plain words, repeat rules, list order,
names, soft delete, text-clash memory and money splitting. Import from `@/kits/us-plan-kit` only.

The kit owns no collections, grants no rewards and sends no notifications. Everything it writes is a plain
optimistic write, so all of it works offline.

- Demo: `http://127.0.0.1:5173/src/kits/us-plan-kit/dev/demo.html` (`?theme=dark`, `?mode=item|todo|event`,
  `?only=list|picker`, `?alone` for the unpaired bar, `?floating`, `?text=200` for large text). It needs no sign-in; signed in, its list is really shared.
- Tests: `node scripts/check.mjs us-plan-kit`. Two phones: `node scripts/play.mjs us-plan-kit`.
- Lines written as a call, `// →` and its result below are run by `readme.test.ts`.

## Add bar

```tsx
<Screen title="Groceries" footer={<QuickAddBar mode="item" lists={lists} suggest={suggest} onAdd={add} />}>
```

| Prop | Meaning |
| --- | --- |
| `mode` | `item` reads quantities; `todo` reads days, times and repeats; `event` also reads time ranges. People (`@sam`), lists (`#gro`) and notes (`(…)`) work in every mode |
| `onAdd(results)` | one `QuickAddResult` per thing, never an empty title, never more than 100. Throw or reject and the text goes back in the box with a toast |
| `suggest?(title)` | up to 5 `{ label, hint? }`; tapping one adds it at once. Called while rendering, so keep it cheap and pure |
| `lists?` | `{ id, name }[]`; makes `#gro` resolve and offers the list chip when there are two or more |
| `defaults?` | `{ who?, day? }` chips that start set and come back after each add |
| `placeholder?` `label?` `weekStartsOn?` (1) `stayOpen?` (true) `autoFocus?` (false) | as named |
| `floating?` | false: put it in the `Screen` footer. True: it fixes itself above the keyboard |

Pasting several lines adds them at once. Into an empty box, chips set by hand go with them; while a line is half
typed, that line keeps its chips and the pasted lines get only the `defaults`.

A result has `title`, `raw`, `tokens` and, when known, `qty` `unit` `day` `time` `minutes` `repeat` `who` `listHint` `note`.
With a `repeat`, `day` is its first occurrence. `time` plus `minutes` can end after midnight (`11pm-1am` is 120). `listHint` is what was typed: resolve it yourself.

Writing the results so that both partners adding "milk" gives one row:

```tsx
onAdd={(results) => {
  let last = rows.at(-1)?.pos ?? null;
  const waiting = new Set(rows.filter((r) => !r.checkedAt).map((r) => r.id));
  for (const r of results) {
    const id = nameId(listId, r.title);
    const place = waiting.has(id) ? {} : { pos: (last = keyBetween(last, null)) };   // already waiting: stays put
    waiting.add(id);
    void db.merge('us-lists.items', id, {
      listId, name: r.title, norm: normalizeName(r.title), ...place,
      addedBy: { [me.id]: now() },                     // a map: both names survive
      checkedAt: null, deletedAt: null, deletedBy: null,   // adding a ticked or removed name brings it back
    });
  }
}}
```

The parser on its own:

```js
splitQuickAdd('milk, eggs; bread') // → ["milk","eggs","bread"]
splitQuickAdd('dinner, then a film', { commas: false }) // → ["dinner, then a film"]
parseQuickAdd('2 lemons', ctx('item')).qty // → 2
parseQuickAdd('call the vet tomorrow', ctx('todo')).day // → "2027-01-14"
parseQuickAdd('sat 10am-12pm market', ctx('event')).minutes // → 120
parseQuickAdd('party saturday 6 feb', ctx('event')).day // → "2027-02-06"
parseQuickAdd('cabin next weekend', ctx('event')).day // → "2027-01-23"
parseQuickAdd('bins every thu', ctx('todo')).repeat // → {"mode":"schedule","every":1,"unit":"week","anchor":"2027-01-14","weekdays":[4]}
resolveListHint('gro', [{ id: 'g', name: 'Groceries' }, { id: 'h', name: 'Hardware' }]) // → "g"
```

`ctx(mode)` in these lines is `{ today: '2027-01-13', me: 'a', partner: 'b', mode, weekStartsOn: 1 }` (a Wednesday).

## Repeats

`RepeatRule` is either `{ mode: 'schedule', every, unit, anchor, weekdays?, monthDay?, until? }` (the calendar decides)
or `{ mode: 'after-done', every, unit }` (counts from when it was last done).

```tsx
<RepeatPicker value={rule} onChange={setRule} allowAfterDone anchor={startDay} weekStartsOn={1} />
```

It is inline: put it in your own `Sheet`. `onChange(undefined)` means "doesn't repeat". Give it at least 308 px of
width so the seven weekday buttons keep their 44 px; a `Sheet` at 360 px does. With
large text they stand four to a row.

```js
describeRepeat({ mode: 'schedule', every: 2, unit: 'week', weekdays: [4], anchor: '2027-01-14' }) // → "every other week on Thu"
normalizeRepeat({ mode: 'schedule', every: 1, unit: 'week', anchor: '2027-01-14' }) // → {"mode":"schedule","every":1,"unit":"week","anchor":"2027-01-14","weekdays":[4]}
firstOccurrence({ mode: 'schedule', every: 1, unit: 'week', weekdays: [4], anchor: '2027-01-13' }, '2027-01-13') // → "2027-01-14"
nextOccurrence({ mode: 'schedule', every: 1, unit: 'week', weekdays: [4], anchor: '2027-01-14' }, '2027-01-14') // → "2027-01-21"
occurrencesBetween({ mode: 'schedule', every: 1, unit: 'month', monthDay: 31, anchor: '2027-01-31' }, '2027-01-31', '2027-03-31', 9) // → ["2027-01-31","2027-02-28","2027-03-31"]
completeRepeat({ mode: 'after-done', every: 3, unit: 'day' }, '2027-01-14', '2027-01-16').next // → "2027-01-19"
skipRepeat({ mode: 'schedule', every: 1, unit: 'week', weekdays: [4], anchor: '2027-01-14' }, '2027-01-14', '2027-01-14') // → "2027-01-21"
cycleKey({ mode: 'schedule', every: 1, unit: 'week', weekdays: [4], anchor: '2027-01-14' }, '2027-01-14') // → "s20270114"
intervalDaysOf({ mode: 'after-done', every: 2, unit: 'week' }) // → 14
freshness('2027-01-14', 14, '2027-01-21') // → 0.5
freshnessBand(0.5) // → "fresh"
```

Completing: use `completeRepeat(rule, due, today)`, write the completion under `<routineId>.<cycle>` and set `due` to
`next` (`null` when the schedule has ended). Two phones completing the same cycle land on the same document.

## Days

Days are `'YYYY-MM-DD'` strings, the same as `day.today()`; compare them with `<`. Never build a `Date` from one: use
`localInstant` when a real moment is needed.

```js
isLocalDay('2027-02-29') // → false
addDays('2027-12-31', 1) // → "2028-01-01"
diffDays('2027-01-20', '2027-01-13') // → 7
weekdayOf('2027-01-14') // → 4
startOfWeek('2027-01-14', 1) // → "2027-01-11"
daysInMonth(2028, 2) // → 29
clampMonthDay(2027, 2, 31) // → "2027-02-28"
addMonths('2027-01-31', 1) // → "2027-02-28"
new Date(localInstant('2027-01-14', '09:00')).getHours() // → 9
```

## Order and names

```js
keyBetween(null, null) // → "a0"
keysBetween('a1', null, 2) // → ["a2","a3"]
sortByPos([{ id: 'x', pos: 'a2' }, { id: 'y', pos: 'a1' }]).map((r) => r.id) // → ["y","x"]
comparePos({ id: 'x', pos: 'a1' }, { id: 'y', pos: 'a1' }) < 0 // → true
keyAt([{ id: 'x', pos: 'a1' }, { id: 'y', pos: 'a2' }], 2) // → {"keys":["a3"],"fixes":[]}
normalizeName('  Crème   Fraîche ') // → "creme fraiche"
nameId('list', 'Oat Milk') === nameId('list', ' oat  milk ') // → true
nameId('list', 'かき') === nameId('list', 'かぎ') // → false
```

`keyAt(others, index)` is for a dropped row (leave the moved row out of `others`): write `keys[0]` to it and every entry
of `fixes`, which is only filled when two neighbours share a key. `sortByPos` breaks ties by id, so both phones agree.

## Removing, and text that lost

```tsx
const rows = sortByPos(liveDocs(docs).map((d) => ({ id: d.id, ...d.data })));
await softDelete('us-lists.items', id, me.id);
await restore('us-lists.items', id);
const removed = useRecentlyRemoved<Item>('us-lists.items');   // [{ id, data, deletedAt, deletedBy?, daysLeft }]
await purgeRemoved('us-lists.items');                         // older than 90 days, at most 50; once per session
```

A removal beats an edit made at the same time, and the row comes back with that edit. A phone that was offline for
months can re-create a purged row as a fragment, so also skip rows without your required fields.

```tsx
await patchKeepingPrev<Item>('us-lists.items', id, 'name', text, me.id);
const { losing, restore, dismiss } = useLosingEdit('us-lists.items', id, 'name');
{losing && <Chip onClick={restore}>{losing.mine ? 'Yours was' : `${partner?.name} wrote`}: “{losing.text}” · Restore</Chip>}
```

When both partners change the same short text at once, the later write wins and the other text is offered back for a day.
`editPatch` and `losingEdit` are the pure halves of these two:

```js
editPatch({ name: 'Milk' }, 'name', 'Oat milk', 'a', 5) // → {"name":"Oat milk","edits":{"name":{"a":{"text":"Oat milk","base":"Milk","at":5}}},"editsSeen":{"name":null}}
losingEdit({ name: 'B', edits: { name: { a: { text: 'A', base: '', at: 1 }, b: { text: 'B', base: '', at: 2 } } } }, 'name', 9) // → {"text":"A","by":"a","at":1}
```

## Money

Amounts are whole minor units (cents).

```js
splitShares(4250, 'usual', { usualPayerPct: 60 }) // → {"payer":2550,"other":1700}
balanceOf([{ paidBy: 'a', otherShare: 1700, kind: 'expense' }], 'a') // → 1700
minorDigits('JPY') // → 0
formatMoney(4250, 'USD', { locale: 'en-US' }) // → "$42.50"
parseMoney('42,50', 'EUR') // → 4250
parseMoney('0.125', 'USD') // → null
```

`parseMoney` returns `null` for anything that could mean two amounts (`1e3`, `5k`, `12 30`): ask again, don't guess.
`balanceOf` needs the entries in order; an `even-out` entry resets it.

## Documents the kit reads and writes

Only fields inside your own documents: `deletedAt`, `deletedBy` (soft delete), `edits`, `editsSeen` (text clashes).
Types: `Removable`, `EditTracked`.

## Do and don't

- Do give both partners' rows the same id with `nameId`, and keep per-person facts in maps keyed by member id.
- Do use `patchKeepingPrev` for short titles and notes. Don't use it for structured fields or text over 2 000 characters.
- Don't put a second fixed bar under a `floating` one, and don't use `ifRev`, `update` or `batch` for list edits: they
  need a connection.

## Differences from the spec

- **`defaults` do not beat typed words.** The spec starts them as overrides; then "fri dinner", typed while looking at
  Tuesday, would land on Tuesday. Order here: set in an editor, then typed, then default.
- **Count from** is two full-width choices, each with its help line, instead of a segmented control, whose second label
  was cut off at 360 px.
- With large text the chips wrap onto two rows and scroll up and down from there. The suggestions stay one row.
- If an add fails later (a rejected promise), the text returns to the box in front of anything typed since.
- The placeholder `sat 10-12 market` became `sat 10am-12pm market`: bare `10-12` is not a time in the grammar.
- Parser: `every other weekend` works; a one-word repeat may be followed by a closing time (`meds daily at 8`);
  `7-9 pm` is accepted; words marked "Just text" are never read again by a later rule; punctuation right after a chip's
  words goes with them; `until 30 jun` means the next one on or after the start; "after done" ignores an `until`.
- **Dates.** `sat 6 feb`, `on saturday, 6 february`, `6 feb sat` and `sat 6th` are one day chip. The written date decides,
  even when the weekday is wrong (`sat 6th` counts only when they agree). `next weekend` is the Saturday after the coming
  or current weekend, `over the weekend` works; `last friday` and `friday after next` stay text.
- **Ranges past midnight** keep their end when both times are clear (`11pm-1am`, `22:00-06:00`), as in the time editor.
- **Splitting:** a bracket without its partner (`eggs :( , milk`) is ordinary text.
- **Names:** accents are dropped from Latin, Greek and Cyrillic letters only. Elsewhere a mark can change the word
  (か/が, दाल/दिल), so it counts; Hebrew points, Arabic short vowels and invisible characters never do.
- **`parseMoney`** also reads `kr. 50`, `1'000` and `1,00,000`, and refuses `0.125`, `1234,567` or letters inside a number.
- **`editPatch` keeps the earlier `base` when someone edits their own latest words again.** With the spec's formula
  (`base` = whatever the field held), two saves in a row by one partner offered back the other's older, long-read text.
- `nameId` hashes names made only of emoji instead of throwing.

## Later

Other languages, numeric dates, number words, past days, spoken durations; re-keying very long position keys; "first
Monday" rules; snooze; a shared "Recently removed" sheet; purging as soon as both phones have synced.
