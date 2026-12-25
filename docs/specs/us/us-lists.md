# `us-lists` — Lists

Kind: feature · Size: L · Priority: 1 · Route: `/f/us-lists` · Depends on: `us-common-kit`, `us-plan-kit`
Collections: `us-lists.lists`, `.items`, `.history`, `.sectionOverrides`, `.templates`, `.runs` · Channel: `us-lists.run`

`docs/BRIEF.md` and `docs/PLATFORM.md` are binding. Kit signatures quoted here come from
`docs/specs/us/_overview.md` section 4; where a kit's own spec or `index.ts` differs, keep the behaviour described
here and adapt the call.

---

## 1. Summary and fantasy

Lists is the plain, boring-reliable tool the two of you open ten times a day: the groceries, the to-dos, the
"leaving the house" checklist, the packing list for the weekend. It is *just there* on both phones: you type
"oat milk" on the sofa and it appears in your partner's hand in aisle four a second later, already sorted under
Dairy. The warmth is in the small moments around the tool, not in the tool itself: you both add "coffee" and the
row shows two paw prints and a "great minds"; one of you taps **Heading out** and the other gets a three-minute
last call, then watches an otter paddle along as the basket fills; a finished errand gets a one-tap thank-you
instead of a tally.

Design priorities, in order: (1) instant, conflict-free two-phone sync, (2) forgiving check-off, (3) adding five
things in ten seconds, (4) everything else.

---

## 2. Modes and two-player model

**Model: shared state edited by both at once**, plus one realtime-flavoured session (the Tide Run). There are no
turns. Every row is its own synced document; both phones write optimistically and converge.

| Situation | What I see and do | What my partner sees | Mechanism |
|---|---|---|---|
| I add items | Rows appear instantly in their section, input stays open | Rows slide in within about a second, with my paw dot; one digest inbox line per burst unless they are looking at the list | `db.merge` on one doc per item; grocery ids are name-derived |
| We both add "milk" (even offline, even at the same instant) | One row, two paw prints, a "great minds" moment | The same | Both writes land on document `nameId(listId, 'milk')`; each member writes only their own `adds[memberId]` key |
| I tick an item | It strikes through, then settles into "In the basket"; Undo snackbar | The row leaves their active list without moving what is under their thumb | `db.merge` of `done`, `doneAt`, `doneBy` |
| I tap "I've got this" (Dibs) | My otter holds the row | My otter on that row; their Dibs button is replaced by "Sam's got this" | compare-and-set (`ifRev`) on the item |
| I tap **Heading out** | Shop mode: big tiles, screen stays awake | Immediate last-call ping; banner with a 3:00 countdown; their adds land on top of my tiles; then a live "3 of 14 in the basket" otter | run doc in `us-lists.runs`, progress derived from item docs, `us-lists.run` channel for instant ticks and cheers |
| I send a flare | Item pinned on top with a flag | Immediate ping naming that one item | `notify.partner` + `flare` field on the item |
| I finish a to-do | It moves to Done with "by you" | A Done row with a one-tap ThanksStamp | completion doc with a cycle-derived id (idempotent) |
| I make a private list | A lock on the card under "Just mine" | Nothing at all | list and item docs created with `{ private: true }` |

**Partner away or offline.** Nothing waits on the partner. Every list, the staples grid, templates, shop mode
(solo), Dibs and private lists work alone. A run with nobody watching is still a good shop mode.

**Me offline (supermarket basement).** No input is ever disabled. Adds, ticks, edits, reorders, clear basket,
starting and landing a run all apply instantly and queue; each unsynced row shows the `SyncWave` "will sync" icon;
one quiet line sits under the header: "Offline. Everything you do here will sync." The two server-only actions
have defined fallbacks: Dibs degrades to an optimistic claim (4.9), sharing a private list explains that it needs
a connection and keeps the list private (4.13).

**Not paired yet** (`usePartner() === null`): all lists work; Dibs, flares, the last-call ping, ThanksStamp and
the "Yours" packing column are hidden; "Heading out" opens solo shop mode.

**No surveillance.** Run progress exists only because the shopper chose to start a run. There is no "last
opened", no per-person counts, and nothing tells one partner what the other has not done.

---

## 3. Screens and flows

All screens use `Screen` from `@/core/ui` and semantic tokens. Routes are relative to `/f/us-lists`.

| Route | Screen |
|---|---|
| `/` | Lists home |
| `/new`, `/new/packing` | New list, new packing list |
| `/list/:listId` | List (variant by kind) |
| `/list/:listId/item/:itemId` | List with the item sheet open |
| `/list/:listId/run` | Shop mode (Tide Run) |
| `/list/:listId/staples` | Staples grid (groceries) |
| `/list/:listId/settings` | List settings |
| `/templates` | Templates |
| `/removed` | Recently removed (30-day drawer) |
| `/add` | Handoff receiver ("Add to a list") |
| `/item/:itemId`, `/done/:doneId`, `/run/:runId` | Deep-link resolvers (the common kit links every ref as `/<kind>/<id>`): look up the document, then `nav.go` to its list with `{ replace: true }`; a missing document → `/` |

`UsRef` kinds this module publishes: `list` (id = list id), `item` (id = item id), `done` (id = completion doc
id), `run` (id = run id). `title` is the list or item title; `emoji` the list emoji.

### 3.1 Lists home (`/`)

Purpose: get into the right list in one tap.

- **Today strip** (only when non-empty): up to 3 to-dos with `due ≤ today` whose `who` is me, `'both'` or unset,
  across all to-do lists, each tickable in place. Header "For today". More than 3: a "+2 more" row opening the
  first to-do list. Never shows the partner's to-dos.
- **Shared lists**: one card per list ordered by `pos`. Card: emoji, title, plain count ("6 to get", "3 open",
  "9 of 22 packed", or "All in" when zero), paw dots of members who added in the last 24 h, `SyncWave` if any of
  its docs are pending, a flag if it holds an unchecked flared item. During an active run the card becomes the
  run banner: paddling otter, "Sam is on a run · 3 of 14".
- **Just mine**: private lists with a lock icon. Hidden when there are none.
- **Archived** (collapsed row): archived packing lists and checklists.
- Footer: `Fab` "New list"; ghost buttons "Templates" and "Recently removed".
- Long-press a card to drag-reorder (writes `pos`); the card's `Menu` also offers "Move up / Move down".
- Empty (only if the couple removed the seeded lists): `EmptyState` icon 📝, title "A blank page", body "Start a
  list for groceries, plans or a trip.", action "New list".
- Loading: cached data renders at once; `Skeleton` cards only while `useCollection().loading` (milliseconds).

First open ever: the module seeds two shared lists with fixed ids so both phones converge: `groceries`
("Groceries" 🛒, kind `groceries`) and `todo` ("To-dos" ✅, kind `todo`). See 4.1.

### 3.2 New list (`/new`)

Four large kind tiles: Groceries 🛒 "sorts itself by aisle", To-dos ✅ "who, when, repeat", Checklist ☑️ "plain
and reusable", Packing 🧳 "mine, yours, ours". Then: title (`TextField`, default = kind name, max 40 chars),
`EmojiPicker`, **Who sees it** segmented control "Both of us" (default) / "Just me", and "Start from": Blank, or
any template of that kind (saved first, then bundled starters). Primary button "Create" in the footer.

Packing goes to `/new/packing`: title, nights (`Stepper` 1–30, default 2), trip tags (multi-select `Chip`s:
Beach, Cold, City, Wild, Visit, Work, Abroad), and the source picker described in 4.12. A live preview line
states what will be created: "24 things, scaled for 4 nights".

### 3.3 List screen (`/list/:listId`)

Shared scaffold:

- Header: back, emoji + title, actions `ThreadButton target={listRef} compact` (shared lists only) and a `Menu`
  (⋯): Send a flare, Save as template, Share to Chat (when `canHandoff('us-chat')`), Uncheck all (checklist,
  packing), List settings.
- Body: the rows, grouped by kind as below. Then the done block.
- Sticky footer: a chip row then the plan kit's `QuickAddBar` with `stayOpen`. Chip row on groceries:
  "🛶 Heading out" (left) and "⭐ Staples" (right). The chip row hides while the keyboard is open.
- While the input is focused and empty, a horizontally scrolling **Recents** row sits above it (4.4).
- Offline line under the header when `useConnection().online` is false.
- Unknown or removed list id: `EmptyState` 🌊 "This list has drifted off", action "All lists". If it sits in the
  drawer: action "Bring it back".

**Row anatomy** (min height 56 px): checkbox zone (56 × 56) · title with quantity chip ("×2", "2 kg") · note in
`text-ink-3` on a second line · trailing cluster: paw dots (`WhoDot`, one per fresh adder, with the initial inside
so colour is not the only signal), flag if flared, Dibs otter (`OtterAvatar` size 24) if claimed, `SyncWave` if
`doc.pending`, and a 44 px ⋯ button.

- Tap anywhere on the row except ⋯ → toggle check. ⋯ or long-press (450 ms) → item sheet.
- Swipe left reveals "Remove" (soft delete with Undo snackbar). The item sheet has the same action.
- Long-press and drag by the row reorders (`@dnd-kit/sortable`); the item sheet offers "Move up / Move down" and
  a section `Select` as the non-drag alternative.

**Groceries variant.** Top pinned block "Up top" (only when non-empty): unchecked flared items, then, during an
active run, last-call items (4.8). Then one `Section` per non-empty section in the list's section order, header
"🥬 Fruit & veg · 4". Then the collapsed block **In the basket · N** with a "Clear basket" button; expanded it
lists ticked items newest first, each tap un-ticks. Run UI: when a run is active and I am not in shop mode, a card
under the header shows the paddling otter, "3 of 14 in the basket", the last-call `Countdown` while the window is
open, and a button "Join the run" (opens shop mode). After a run lands the card becomes the Landed summary (4.8)
until dismissed.
Empty: `EmptyState` 🛒 "Nothing to get", body "Type below, or tap Staples for your regulars."

**To-do variant.** Groups in this order, empty groups hidden: **Now** (`due ≤ today`), **Soon** (due within the
next 7 days), **Whenever** (no due day), **Later** (due more than 7 days out). Within a group: by `due`, then
`time`, then `pos`. Drag reorders only inside Whenever. Rows add: a `WhoDot` for `who`, a due chip ("today",
"tomorrow", "Fri", "12 Jan"; a past day reads "from Tue" in `text-ink-2`, never red, never the word "overdue"),
a repeat glyph with `describeRepeat(rule)` in the item sheet, and a Dibs chip "I've got this" on rows not claimed
by the partner. Done block: **Done · last 14 days**, rows built from completion docs: "Bins out · Sam · Tue" with
`ThanksStamp about={doneRef} to={doer}`; tapping the row's tick undoes that completion (4.10).
Empty: ✅ "All clear", body "Try: bins every thu, or book dentist fri @me".

**Checklist variant.** Flat list by `pos`. Done block **Done · N** with "Clear done". Menu has "Uncheck all".
Empty: ☑️ "A fresh checklist", body "Add the steps once, reuse them forever."

**Packing variant.** `SegmentedControl` with three panes and counts: **Mine** (my colour), **{partner name}**
(their colour), **Ours** (blended colour from `whoColor('both')`). Panes are also swipeable. A header line shows
"🧳 4 nights · Beach, City" (tap to edit nights and tags; changing nights offers "Rescale countables?", 4.12).
Rows in Ours carry the Dibs chip "I'll bring it"; a claimed row shows the claimer's otter. I can tick rows in any
pane (helping pack is allowed). The add bar adds to the visible pane; `@me`, `@them`, `@us` in the text override.
Done rows stay in place, struck through (packing always uses in-place style). When every row is ticked: a "Packed"
card with "Archive this trip" (4.12). Empty: 🧳 "Nothing packed yet", action "Start from last time" when a
matching trip template exists.

### 3.4 Item sheet (`/list/:listId/item/:itemId`)

A `Sheet` over the list. Fields by kind:

| Field | Kinds | Control and write |
|---|---|---|
| Title | all | `TextField`, max 80. Groceries: rename = move (4.3). Others: `patchKeepingPrev(…, 'title', v)` |
| Quantity, unit | groceries, packing | `Stepper` (min 1) + unit `TextField` (max 8). See 4.3 |
| Note | all | `TextArea`, max 280, saved on blur with `patchKeepingPrev(…, 'note', v)`. If the kit left a partner-authored previous value less than 24 h old, show the chip "Restore Sam's note" |
| Section | groceries | `Select` of the 13 sections; writes `section` and the override (4.5) |
| Star | groceries | toggle "Staple ⭐" (writes the history doc, 4.6) |
| Who | to-do | `WhoChips allowBoth` plus "Whoever" (clears `who`) |
| Due, time, repeat | to-do | day picker (`TextField type=date`), time field, `RepeatPicker allowAfterDone` |
| Pane | packing | `WhoChips allowBoth`; toggle "Scales with nights" |
| Dibs | all shared | "I've got this" / "Let it go" |
| Actions | all | Flare this (shared, not packing), Put on the calendar (to-do, when `canHandoff('us-calendar')`), Move up, Move down, Remove |

Footer of the sheet: "Added by Sam · Tue" (and "and you" for a twin), `from` shown as a `RefChip` when present.

### 3.5 Shop mode (`/list/:listId/run`)

Purpose: one-handed, glanceable shopping. Entered by "Heading out" or "Join the run".

- Header: back (leaves shop mode, the run continues), title "Tide Run", a compact progress ring "3/14", ⋯ menu
  ("Hide ticked" toggle, "Not going after all").
- While the last-call window is open: a strip "Last call is out · 2:41" with a `Countdown`.
- Body: 2-column grid of tiles (min height 96 px, title in `font-display` 18 px, quantity chip, note on one
  line, paw dots). Order: "Up top" block (flares, then last-call items tagged "last call"), then sections in the
  list's section order with slim headers. One column when the root font scale is ≥ 150%.
- Tap a tile → tick: the tile dims to 45% opacity with a large ✓ and **stays in place** (shop mode never reflows
  on tick). Tap again → un-tick. "Hide ticked" removes dimmed tiles only when the user turns it on.
- Items the partner adds mid-run appear in their section with a "new" dot and a `toast` "Sam added oat milk".
- A small "+" `IconButton` opens the `QuickAddBar` over the footer.
- Sticky footer: primary `Button block` "Landed 🏝️ · 9 of 14".
- Screen wake lock held while this screen is visible (4.8).
- Partner cheers arrive as a tiny otter popping up from the footer ("Sam is cheering you on").
- Landing opens a `Sheet`: "Landed! 9 of 14 in the basket." with buttons "Clear basket" (primary) and "Leave it
  as is"; unticked items simply stay on the list.

### 3.6 Staples (`/list/:listId/staples`)

A 3-column grid of tap-to-add tiles (min 88 × 72 px): section emoji, title. Two groups: **Starred** (by title)
and **Often** (4.6). A tile whose item is on this list (visible and not done) is filled `bg-primary-soft` with ✓
and the caption "on the list". Tap an off tile → adds the item (no quantity) and flips it on. Tap an on tile that
was switched on during this visit → removes that add again; any other on tile just pulses with a `toast`
"Already on the list". Long-press a tile → star or unstar. Footer: `Button block` "Done".
Empty: ⭐ "No staples yet", body "Star anything you buy on repeat. Things you buy often show up here by
themselves."

### 3.7 List settings (`/list/:listId/settings`)

Title, emoji; **Who sees it** (private lists: "Share with {partner}", one-way, 4.13; shared lists: a note "Shared
with Sam" and "Duplicate as a private list"); groceries: **Arrange sections** (sortable list with drag handles
and up / down buttons); **When I tick something** ("Move it to the basket" / "Keep it in place", a per-person
setting, 4.7); Save as template; Archive (checklist, packing); Remove list (soft delete, Undo snackbar).

### 3.8 Templates (`/templates`)

Sections: **Saved by you two** (from `us-lists.templates`, newest first; each with "Use", "Rename", "Remove"),
**Last trips** (auto-snapshots of archived packing lists), **Starters** (bundled, read-only). "Use" opens `/new`
pre-filled. Empty saved section: "Save any list as a template from its ⋯ menu."

### 3.9 Recently removed (`/removed`)

Lists and items removed in the last 30 days, newest first, each with "Bring back". Items show their list name.
Built on `useRecentlyRemoved` for both collections; entries with `movedTo` are filtered out. Empty: 🫧 "Nothing
here. Removed things rest here for 30 days."

### 3.10 Flare sheet

Opened from the list menu or "Flare this". One `TextField` labelled "The one thing" with suggestions; helper text
"A flare pings {partner} right away. One item, {n} left today." Primary button "Send flare 🚩". Validation and
limits in 4.11.

### 3.11 Handoff receiver (`/add`)

On mount, `App` calls `useHandoff('add-items')`. When a draft exists it navigates to `/add`: a sheet listing the
parsed items as removable chips, a target picker (lists of `draft.listKind`, most recently updated first, plus
"New list"), and "Add {n} things". For `listKind: 'packing'` with no packing list, or when "New list" is chosen,
it continues into `/new/packing` with the title taken from `draft.from?.title`. On confirm: items are added by
the normal add path with `from: draft.from`, `done()` is called, the app navigates to the list and toasts "Added
6 things". With no draft, `/add` redirects to `/`.

### 3.12 Home widget (`Widget.tsx`)

A small card: the top grocery list by `pos` with its open count and first three titles; a line "2 for today"
when the Today strip is non-empty; the run banner when a run is active. Tapping opens the relevant list.

---

## 4. Rules and mechanics

### 4.0 Constants

| Name | Value | Used for |
|---|---|---|
| `SETTLE_MS` | 2000 | idle time before ticked rows settle into the basket |
| `UNDO_MS` | 5000 | snackbar lifetime |
| `AUTO_SWEEP_MS` | 12 h | ticked grocery items older than this are swept on open |
| `LAST_CALL_MS` | 180 000 | last-call window |
| `RUN_MAX_MS` | 4 h | a run older than this has lapsed |
| `PING_COOLDOWN_MS` | 30 min | minimum gap between my last-call pings for one list |
| `FLARES_PER_DAY` | 3 | per person per local day |
| `FLARE_GAP_MS` | 60 000 | minimum gap between my flares |
| `DIGEST_QUIET_MS` | 120 000 (20 000 during an active run) | burst boundary |
| `DIGESTS_PER_DAY` | 6 | per person per local day |
| `DONE_WINDOW_DAYS` | 14 | to-do Done block |
| `DRAWER_DAYS` / `PURGE_DAYS` | 30 / 90 | soft-delete drawer / hard delete |
| `MAX_TITLE` / `MAX_NOTE` / `MAX_LIST_TITLE` | 80 / 280 / 40 | input limits (longer input is truncated on add) |
| `RECENTS_MAX` / `OFTEN_MAX` / `SUGGEST_MAX` | 12 / 18 / 6 | chip and grid sizes |

All timestamps come from `now()`; all "today" values from `day.today()`. Pure functions take time as an argument.

### 4.1 Lists

- Kinds: `groceries`, `todo`, `checklist`, `packing`. Kind never changes after creation.
- Ids: `newId()`, except the two seeded lists `groceries` and `todo`.
- **Seeding.** After `db.load('us-lists.lists')`, if `useSpaceSetting('us-lists.seeded', false)` is false: for
  each seeded id with no cached document, `db.merge` the full default document (fixed `pos` values `'a0'` and
  `'a1'`); then set the setting to true. Two phones seeding at once write identical patches and converge.
- New lists get `pos = keyBetween(lastPos, null)`. All sorting by position key breaks ties by document id.
- Remove = `softDelete('us-lists.lists', id)`. Items are untouched and come back with the list.
- A document missing `kind` or `title` (possible after a late offline patch to a purged doc) is ignored and
  hard-deleted by housekeeping.

### 4.2 Derived item state (the core pure function)

Each action writes its own field and visibility is derived, so late offline writes cannot resurrect or lose rows.

```ts
// itemState.ts
export function itemView(d: ItemDoc): ItemView | null {
  if (!d || !d.listId || !d.title || !d.adds) return null;          // malformed → ignored
  const members = Object.keys(d.adds);
  if (members.length === 0) return null;
  const lastAdd = Math.max(...members.map(m => d.adds[m].at));
  const removed = d.deletedAt != null && d.deletedAt >= lastAdd;
  const cleared = d.clearedAt != null && d.clearedAt >= lastAdd;
  const cycleFloor = Math.max(d.clearedAt ?? 0, d.deletedAt ?? 0);  // adds at or below this belong to past cycles
  const adders = members.filter(m => d.adds[m].at > cycleFloor);    // this cycle
  const freshFloor = Math.max(cycleFloor, d.doneAt ?? 0);
  const fresh = adders.filter(m => d.adds[m].at > freshFloor);      // added since it was last ticked
  const explicit = adders.map(m => d.adds[m].qty).filter((q): q is number => typeof q === 'number');
  const adj = d.adj ?? 0;
  const qty = explicit.length ? Math.max(1, sum(explicit) + adj) : adj !== 0 ? Math.max(1, 1 + adj) : undefined;
  return {
    visible: !removed && !cleared, removed, cleared, lastAdd,
    adders: adders.sort(byAddTime), paws: fresh.length ? fresh.sort(byAddTime) : adders.slice(-1),
    twin: fresh.length === 2, qty, unit: firstUnit(d, adders),
  };
}
```

- A row is listed when `visible`. It is **open** when `visible && !done`, **in the basket** when `visible && done`.
- `paws` are the paw dots on an open row. Basket rows show `doneBy` instead.
- `twin` drives the two-paw display for the whole cycle and the one-off "great minds" moment (4.3).

### 4.3 Adding

Input goes through `QuickAddBar` (`mode: 'todo'` for to-do lists, `'item'` otherwise), which splits on commas,
newlines and pasted blocks (`splitQuickAdd`) and parses each piece (`parseQuickAdd`). `onAdd(results)` then, for
each result with a non-empty title (trimmed, truncated to `MAX_TITLE`):

- If `result.listHint` matches exactly one visible list by `normalizeName(title).startsWith(normalizeName(hint))`,
  the item goes to that list and a toast says "Added to To-dos".
- **Id.** Groceries: `nameId(listId, title)`. All other kinds: `newId()` (duplicates are allowed there).
- **Position.** Bottom of its group: `keyBetween(lastPosInSectionOrPaneOrList, null)`; several items in one add
  use `keysBetween` so they keep their typed order.

Grocery add algorithm (`add.ts`, pure planner returning `BatchOp[]`, executed with `db.batch`):

| Existing doc at that id | Writes | Feedback |
|---|---|---|
| None, or not `visible` (new cycle) | merge `{ listId, title, norm, section: sectionFor(title), pos, done: false, doneBy: null, adj: null, flare: null, dibs: null, deletedAt: null, adds: { [me]: { at, qty: q ?? null, unit: u ?? null } } }`. `note` is left as it was, so "the barista one" survives between shops | row slides in |
| Visible, in the basket | merge `{ done: false, doneBy: null, pos, adds: { [me]: { at, qty, unit } } }` (keeps `doneAt` so older adds stop counting as fresh) | row returns to its section |
| Open, I am not in `adders` (partner added it) | merge `{ adds: { [me]: { at, qty: q ?? null, unit: u ?? null } } }` | **twin**: two paws, "great minds" |
| Open, I am in `adders`, no quantity typed | none | row pulses; toast "Already on the list" |
| Open, I am in `adders`, quantity `q` typed | merge `{ adds: { [me]: { at, qty: (myQty ?? 0) + q } } }` (absolute value; only I write my key) | quantity chip bumps |

`qty` in the first three rows follows the same rule as the last two: my explicit quantity becomes `q`, or
`myQty + q` when I already had one in this cycle. Consequences worth knowing: "2 lemons" from me and "3 lemons"
from my partner show ×5; "lemons" and "2 lemons" show ×2; two bare adds show no chip.

The quantity `Stepper` in the item sheet and on long-pressing the chip uses `db.inc(items, id, 'adj', ±1)`
(never below a displayed 1), so both partners' taps count.

**Great minds.** When a row's `twin` becomes true on a phone and the later of the two adds is less than 10
minutes old, that phone plays the moment once per item per cycle (in-memory set keyed `id:lastAdd`): both paw
prints stamp in, a small bubble with one of the lines from 6.5 shows for 2.5 s, `sfx.play('match')`,
`haptics.light()`. The phone that made the later add also calls `moment('list.twin-add', { about: itemRef, quiet:
true })`. Older twins just show two paws.

**Rename on groceries is a move**, because the id encodes the name: batch `[merge new-id doc with the copied
fields and my add, merge old doc { deletedAt: now, movedTo: newDocId }]`. If the new id is already open the two
merge into that row (adds combine by the table above). Other kinds patch `title` in place.

**Non-grocery adds** create a fresh doc with the same base fields plus, for to-dos, `who`, `due`, `time`,
`repeat` from the parse (`due` defaults to the rule's first occurrence on or after today when a repeat is given
without a day), and for packing `col` (the visible pane, or the parsed `who`) and `perNight` (true when
`normalizeName(title)` is in `COUNTABLES`, in which case `adds[me].qty = scaleFresh(nights, rate)`, 4.12).

### 4.4 Suggestions and Recents

`suggest(prefix)` for the `QuickAddBar` (pure `rankSuggestions(prefix, history, vocab, onList)`):

1. Candidates from **our own history** (`kind: 'buy'` docs I can see, shared and my private ones), then from the
   **bundled vocabulary** (the display form of every term in the section map), de-duplicated by `norm`.
2. A candidate matches when its `norm` starts with the normalised prefix (rank 0), or any word in it starts with
   the prefix (rank 1), or it contains the prefix (rank 2, only for prefixes of 3+ characters).
3. Sort by: source (history before vocabulary), match rank, `buyDays90` descending (number of keys in `buys`
   within the last 90 days), `lastAt` descending, then title.
4. Return the first `SUGGEST_MAX` as `{ label: title, hint }`, where `hint` is "on the list" for open items and
   the section name otherwise.

Packing lists use the bundled packing vocabulary plus titles from the couple's trip templates. To-do and
checklist lists pass no `suggest`.

**Recents** (groceries, input focused and empty): the `RECENTS_MAX` most recent history docs by `lastAt` whose
item is not currently open on this list, as tappable chips that add the item.

### 4.5 Sections

Thirteen fixed sections, default order:

| id | Label | Emoji |
|---|---|---|
| `produce` | Fruit & veg | 🥬 |
| `bakery` | Bread & bakery | 🥖 |
| `dairy` | Dairy, eggs & alternatives | 🥛 |
| `protein` | Meat, fish & plant protein | 🐟 |
| `chilled` | Deli & chilled | 🧆 |
| `frozen` | Frozen | 🧊 |
| `pantry` | Pantry | 🥫 |
| `baking` | Baking & spices | 🧂 |
| `snacks` | Snacks & sweets | 🍪 |
| `drinks` | Drinks | 🧃 |
| `household` | Home, cleaning & pets | 🧽 |
| `care` | Bathroom & care | 🧴 |
| `other` | Other | 🫧 |

`sectionFor(title, overrides)` (pure):

1. `n = normalizeName(title)`. If an override doc exists for `n`, return its section.
2. Exact match of `n` in the bundled map.
3. Suffix match: for `k` from `words.length − 1` down to 1, the last `k` words joined by a space ("cherry
   tomatoes" → "tomatoes" → `produce`; "tomato soup" → "soup" → `pantry`).
4. Any single word, scanning from the last word to the first.
5. Otherwise `other`.

The section is resolved **once, at add time**, and stored on the item, so both phones agree and later map edits
never reshuffle a list.

**Remembering drags.** Moving an item to another section (drag across headers, or the sheet's `Select`) writes
`section` and `pos` on the item and, on shared lists, `db.merge('us-lists.sectionOverrides', nameId('sec',
title), { norm, title, section, at })`. Overrides apply Raft-wide to every future add on any grocery list.
Private lists do not write overrides (item names must not leak); the move affects that item only.

**Section order** is `list.sectionOrder`. Missing ids are appended in default order when reading. "Arrange
sections" writes the whole array (last writer wins, which is fine for a rarely edited preference). Empty sections
are not rendered. "Up top" always sits above every section.

### 4.6 History, staples, Clear basket

History is one aggregate document per grocery name, Raft-wide across all shared grocery lists:
id `nameId('buy', title)`; for a private list `nameId('buy-' + me.id, title)` created with `{ private: true }`.

**Clear basket** (`sweep.ts`, pure planner; chunks of at most 50 items per `db.batch`), for every item in the
basket:

- item: merge `{ clearedAt: now }`
- history: merge `{ kind: 'buy', title, norm, section, lastAt: now, buys: { [today]: 1 } }` and null out `buys`
  keys older than 180 days.

`buys` is a map keyed by local day, so two phones sweeping the same basket are idempotent. The swept rows play a
whoosh into the basket icon and a snackbar offers "Undo" (`clearedAt: null` on those items; the history entry
stays, which is harmless).

Checklists use the same action as "Clear done": it writes only `{ clearedAt: now }` on each ticked item, with no
history. "Uncheck all" (checklist, packing) un-ticks every ticked item in one batch and offers Undo.

**Auto-sweep.** On opening a grocery list, basket items with `doneAt < now − AUTO_SWEEP_MS` are swept silently by
the same planner. This keeps yesterday's shop from lingering and keeps Recents fed for people who never press
Clear.

**Staples.** Starring writes `{ kind: 'buy', title, norm, section, star: true, starAt: now }` to the history doc
(creating it if the item was never bought); unstarring writes `star: false`. The grid shows Starred, then
**Often**: non-starred history docs with `buyDays90 ≥ 3`, sorted by `buyDays90` descending then `lastAt`,
capped at `OFTEN_MAX`.

### 4.7 Check-off

Per-person setting `useMySetting('us-lists.checkStyle', 'basket')`: `'basket'` or `'in-place'`.

Tick (`{ done: true, doneAt: now, doneBy: me, flare: null }`) and un-tick (`{ done: false, doneAt: null,
doneBy: null }`). `pos` is never touched, so an un-ticked row is back exactly where it was.

Basket style, step by step:

1. Tap → immediately: checkbox fills, title strikes through, `sfx.play('pop')`, `haptics.tap()`. The row **stays
   where it is**.
2. Tapping that struck row again un-ticks it (the forgiving instant undo).
3. After `SETTLE_MS` with no tap on the list and no finger down, all struck rows collapse together (180 ms
   height animation; instant under reduced motion) and the basket count bumps. The timer restarts on every tap.
4. A snackbar "Oat milk is in the basket · Undo" shows for `UNDO_MS` after the latest tick; with several ticks
   it reads "3 things in the basket · Undo" and undoes all ticks made since the snackbar first appeared.
5. The viewport is never scrolled programmatically. When rows above the viewport top disappear or appear because
   of the partner's changes or a settle, the list compensates `scrollTop` by the height delta in a layout effect
   (and sets `overflow-anchor: auto` where supported), so whatever is under the thumb stays under the thumb.

In-place style: rows stay struck through in position, no basket block; the section header shows "4 · 2 ticked"
and the footer chip row gains "Clear ticked" (same sweep). Shop mode and packing lists always behave in-place.

Each tick also calls `moment('list.ticked', { about: itemRef, quiet: true })` (a stat, no reward). Reaching zero
open items on a grocery list shows a one-line "All in 🧺" card in place of the empty state for that session.

### 4.8 Tide Run

Available on grocery lists. One run per list at a time; it belongs to the list, not to a person.

**Active run** of a list: `list.runId` is set, the run doc exists, has no `endedAt`, and
`now − startedAt < RUN_MAX_MS`.

**Start** ("Heading out", needs at least one open item, otherwise the chip is replaced by "Staples"):

- If the list already has an active run → open shop mode ("Join the run"); nothing is written.
- Else batch: `set runs/<newId()> { listId, by: me, startedAt: now, lastCallUntil: now + LAST_CALL_MS,
  pingSent }` and `merge lists/<listId> { runId }`. Works offline.
- `pingSent` is true when the list is shared, a partner exists, and I have no run on this list with `pingSent`
  and `startedAt > now − PING_COOLDOWN_MS`. If true: `notify.partner({ feature: 'us-lists', kind: 'nudge',
  title: '{me} is heading out 🛶', body: 'Last call for {list}. Three minutes.', link: link('us-lists',
  '/list/{id}'), key: 'us-lists:lastcall:{runId}' })`. If false the run starts quietly and the strip reads "Last
  call already went out a little while ago."
- Two phones starting at once produce two run docs and one winning `list.runId`; a phone whose own run is not the
  referenced one marks it `{ endedAt: now, outcome: 'merged' }` and joins the winner.

**Last call.** While `now < lastCallUntil`, both phones show the countdown. An item is a *last-call item* of the
run when some member other than `run.by` has `adds[m].at` within `[startedAt, lastCallUntil]`. This is derived
from timestamps, so it holds even if that phone syncs late. Last-call items sit in "Up top" (list and shop mode)
tagged "last call" until ticked or the run ends, and arrive with `sfx.play('splash')` and a ripple. The shopper
is never made to wait for the window.

**Progress** (pure `runProgress(items, run)`): `inRun(i) = visible && (!i.done || i.doneAt >= run.startedAt)`;
`total = count(inRun)`; `got = count(inRun && done)`. The partner's card and home banner read "{got} of {total}
in the basket" with the shopper's otter at `got / total` along a wave-shaped track. If `usePresence().online` is
false the caption reads "paddling out of signal, will catch up" and the bar shows the last synced value.

**Channel `us-lists.run`** (ephemeral, best-effort, never required for correctness):

```ts
type RunMsg =
  | { t: 'tick'; listId: string; itemId: string; done: boolean }   // shopper → home: nudge the otter before the doc lands
  | { t: 'cheer'; listId: string };                                 // home → shopper: at most one per 20 s per sender
```

**Wake lock.** On entering shop mode, if `'wakeLock' in navigator`, request `navigator.wakeLock.request('screen')`;
release on leaving; re-request on `visibilitychange` to visible. Controlled by `useMySetting('us-lists.keepAwake',
true)`. Failure or absence is silent.

**Landed.** Batch: `merge runs/<id> { endedAt: now, endedBy: me, outcome: 'landed', got, total }` and
`merge lists/<listId> { runId: null }`. Then, if `got ≥ 3`: `moment('list.run-landed', { about: runRef })`. The
kit does **not** de-duplicate this kind by run (it caps it at two a day and words the feed line itself), so call
it only on the phone whose write ended the run: if the local run doc already has `endedAt`, do nothing.
The partner's list shows the **Landed card** for runs that ended less than 24 h ago and are not dismissed
(`useMySetting('us-lists.runSeen', '')` holds the last dismissed run id): "Sam landed · 9 of 14" plus "Still
open: leeks, tahini" (first five open titles) and `ThanksStamp about={runRef} to={run.endedBy}`.

**Not going after all**: same batch with `outcome: 'cancelled'`; no card, no reward, no ping.

However a run ends (landed, cancelled, lapsed), call `notify.clear('us-lists:lastcall:' + runId)` if its ping was
sent, so "Last call" never sits in the inbox after the shopper is home.
**Lapse**: a run past `RUN_MAX_MS` is treated as over everywhere; the first phone to notice writes `{ endedAt:
startedAt + RUN_MAX_MS, outcome: 'lapsed' }` and clears `list.runId`. No reward.

Solo (private list or no partner): same shop mode, no ping, no progress card, reward rule unchanged.

### 4.9 Dibs

A claim is `dibs: { by, at, until }`. It is **held** when `dibs != null && (dibs.until == null || now <
dibs.until)`. `until` is the epoch ms of the claimer's next local midnight (computed on the claimer's phone), so
it lapses correctly for a partner in another time zone. Packing claims ("I'll bring it") use `until: null` and
last until the list is archived. A lapsed claim simply stops rendering; nothing is written, nobody is told.

Claim (`dibs.ts`):

1. If the doc is `pending` or `rev === 0`, `await db.flush()` (give up after 3 s and go to step 4).
2. `db.merge(items, id, { dibs: { by: me, at, until } }, { ifRev: doc.rev })`.
3. On `ConflictError`: re-read. If the partner now holds it → toast "{partner} already has this one 🦦" and stop.
   Otherwise retry from step 2, at most 3 times.
4. On `OfflineError` (or the flush timeout): plain optimistic `db.merge` of the same patch; the row shows my otter
   with the `SyncWave`. If, after syncing, the doc shows the partner as holder while this phone remembers an
   unconfirmed claim, toast once "{partner} got there first. It's theirs."

Release ("Let it go"): plain merge `{ dibs: null }`, only offered to the holder. A held claim never blocks the
other partner from ticking, editing or removing the item. Ticking does not clear the claim (it stops mattering).

### 4.10 To-dos, repeats and completion

- One-off to-do: `repeat` absent. Repeating: `repeat: RepeatRule` and `due` is the current occurrence.
- **Completion doc** (both cases): id `d.<itemId>.<cycle>` in `us-lists.history`, where `cycle = 'once'` for
  one-offs and `cycleKey(rule, due)` for repeats. Written with `db.merge(…, { kind: 'done', listId, itemId,
  title, day: today, cycle, prevDue: due ?? null, nextDue, by: { [me]: now }, undoneAt: null })`. Because the id
  is cycle-derived and each member writes their own `by` key, two phones completing the same cycle offline
  produce **one** completion. The doer shown is the member with the smallest `by` timestamp; the other phone
  shows a toast "Already done by Sam. Nice timing." when it syncs and finds an earlier entry.
- One-off item patch: `{ done: true, doneAt: now, doneBy: me }`.
- Repeating item patch: `{ due: nextDue, lastDoneAt: now, lastDoneBy: me, dibs: null }` with
  `nextDue = nextOccurrence(rule, laterOf(prevDue ?? today, today), today)`. So a late completion jumps to the next future
  date (never a second overdue), an early completion of a schedule rule keeps its grid, and an after-done rule
  counts from today. The patch sets an absolute day, so a duplicate completion cannot double-advance. When
  `nextOccurrence` returns `null` (past `rule.until`), the to-do completes for good (`done: true` instead).
- Reward and stat: `moment('list.todo-done', { about: doneRef })`, only when the completion doc did not exist
  before (undo and redo is one turn). No `quiet` (it would skip the Shell) and no `key` (it would skip the
  5-a-day cap). A to-do on a private list passes no `about`.
- **Undo** (snackbar, or the tick on a Done row): merge the completion `{ undoneAt: now }`; one-off: un-tick the
  item; repeating: merge `{ due: prevDue }` only if the item's `due` still equals the completion's `nextDue`.
  Completing again later revives the same completion doc (`undoneAt: null`).
- **Done block** = completion docs of this list with `undoneAt == null` and `day` within `DONE_WINDOW_DAYS`,
  newest first. Each row renders `ThanksStamp about={doneRef} to={doer}` (the kit shows the tappable stamp to the
  other partner and the received state to the doer).
- To-dos never produce reminders about the partner and never use the word "overdue". Until web push exists, due
  to-dos surface through the Today strip and the home widget only.

### 4.11 Flares

A flare is an urgent ping that names exactly one item. Allowed on shared grocery, to-do and checklist lists.

- Input is valid when `splitQuickAdd(text).length === 1` and the parsed title is non-empty. More than one piece
  shows inline help "A flare carries one thing. Pick the one that can't wait." and keeps the button enabled only
  once it is one piece.
- Effect: add the item through the normal add path (or reuse the open row), then merge `{ flare: { by: me, at } }`.
  Flared open items sit in "Up top" with a small flag until ticked.
- Ping, if allowed by the limiter: `notify.partner({ feature: 'us-lists', kind: 'nudge', title: '{me} sent a
  flare 🚩', body: title, link: link('us-lists', '/list/{id}/item/{itemId}'), key: 'us-lists:flare:{itemId}:{at}' })`.
- Limiter (pure `flareGate(log, today, now)` over `useMySetting('us-lists.flares', { day: '', count: 0, lastAt:
  0 })`): allowed when `(log.day !== today || log.count < FLARES_PER_DAY) && now − log.lastAt ≥ FLARE_GAP_MS`.
  When not allowed, the item is still added and pinned, no ping is sent, and the sheet says "That's today's
  flares used. It's on the list, right at the top." The button is never disabled.
- Flares do not consume the domain's waves and are excluded from digests.
- When a flared item is ticked, cleared or removed, `notify.clear` its key.

### 4.12 Templates and packing

**Save as template**: writes one `us-lists.templates` doc (`source: 'saved'`) with every visible item (ticked or
not, at most 150) as a `TemplateItem`. A template is an immutable snapshot in a single document; this is the one
deliberate exception to "one doc per row", because nobody co-edits a template.

**Use a template**: creates the list, then adds each template item through the add path in template order
(`keysBetween`), all unticked, with quantities as stored.

**Archive a packing list** ("Archive this trip", or from settings): merge `{ archivedAt: now }` and write the
snapshot `templates/trip.<listId>` (`source: 'trip'`, with `tags` and `nights`); the fixed id makes it
idempotent. If every row was ticked and each partner ticked at least one row: `moment('list.packed', { about:
listRef, text: 'packed for {title}' })`.

**New packing list sources**, offered in this order:

1. **Like last time**: the best trip template by `tagScore = |A ∩ B| / |A ∪ B|` (must be > 0), ties broken by
   newest. Shown as "Start from Lisbon · 3 nights · Mar". Countables are rescaled.
2. **Starter**: the bundled "Bare essentials" (at most 22 items) plus the add-on pack of each chosen tag.
3. **Blank**.

**Scaling** (`packing.ts`, pure):

```ts
scaleFromTrip(q0: number, nights0: number, nights: number) = clamp(Math.round(q0 * nights / Math.max(1, nights0)), 1, 10)
scaleFresh(nights: number, rate: 1 | 0.5) = rate === 1 ? Math.min(nights + 1, 8) : Math.min(Math.ceil(nights / 2) + 1, 5)
```

Only items with `perNight: true` scale. Changing a list's nights offers "Rescale countables?"; accepting rewrites
each `perNight` item's quantity with `scaleFromTrip(currentQty, oldNights, newNights)` by setting my
`adds[me].qty` and `adj: null`.

### 4.13 Private lists

- Created with `db.set('us-lists.lists', id, data, { private: true })`; every item, and every history doc it
  feeds, is created with `{ private: true }`. The partner's phone receives nothing.
- No Dibs, flares, runs' pings, digests, thread, overrides, ThanksStamp, feed lines or rewards that mention it.
- **Share with partner** (one-way; confirm dialog "Once shared it stays shared."): needs a connection. Order:
  `db.reveal` each private item of the list, then `db.reveal` the list doc. Items whose list is not visible are
  ignored by the partner's client, so the list appears complete or not at all. On `OfflineError` show "Sharing
  needs a connection. Nothing has changed." A repair pass on every open of a shared list reveals any of my
  still-private items in it (covers an interrupted share).
- A shared list cannot be made private. "Duplicate as a private list" copies the visible items into a new private
  list and leaves the original alone.

### 4.14 Notifications digest

Sender-side, in memory (`digest.ts` holds a pure reducer plus a thin timer wrapper):

- Each add to a shared list (not a flare, not a handoff from the partner's own action) joins that list's current
  burst. A burst ends after `DIGEST_QUIET_MS` without an add to that list, or immediately when the list screen
  unmounts or the document becomes hidden (timers do not survive backgrounding).
- On burst end, skip if `usePresence().at` (the partner's current pathname) starts with this list's path (they
  watched it happen), or if I have sent `DIGESTS_PER_DAY` digests today (counted in the personal setting
  `us-lists.digests`, `{ day, count }`). Otherwise `notify.partner({ feature: 'us-lists', kind: 'info', title:
  '{me} added {n} things to {list}', body: first three titles joined by ", " and " +{k}" for the rest, link,
  key: 'us-lists:digest:{listId}:{burstStart}' })`. One thing reads "{me} added oat milk to {list}".
- Ticks, edits, reorders, removals and clears never notify.

### 4.15 Housekeeping

Once per device per local day (guarded by a `localStorage` key via `@/core/prefs` or `idb-keyval`), after the
collections load: hard-delete (`db.del`) items whose `deletedAt` or effective `clearedAt` is older than
`PURGE_DAYS`; lists removed more than `PURGE_DAYS` ago together with their items; one-off to-dos done more than
`PURGE_DAYS` ago; `kind: 'done'` history older than 180 days; runs older than 30 days; malformed documents. At
most 200 deletes per pass.

---

## 5. Data model

`MemberId`, `LocalDay`, `Who`, `UsRef`, `RepeatRule` come from the platform and kits. All documents are shared
unless marked private. Optional fields may hold `null` after a merge patch removed them.

```ts
type ListKind = 'groceries' | 'todo' | 'checklist' | 'packing';
type SectionId = 'produce' | 'bakery' | 'dairy' | 'protein' | 'chilled' | 'frozen' | 'pantry' | 'baking'
  | 'snacks' | 'drinks' | 'household' | 'care' | 'other';
type TripTag = 'beach' | 'cold' | 'city' | 'wild' | 'visit' | 'work' | 'abroad';

// us-lists.lists — id: newId(), or 'groceries' / 'todo' for the seeded pair. Private when "Just me".
interface ListDoc {
  kind: ListKind; title: string; emoji: string;
  pos: string;                               // position key on the home screen
  sectionOrder?: SectionId[];                // groceries
  runId?: string | null;                     // groceries: the active Tide Run
  trip?: { nights: number; tags: TripTag[] };// packing
  from?: UsRef;                              // e.g. the calendar trip that spawned it
  templateId?: string;                       // informational
  archivedAt?: number | null;
  deletedAt?: number | null;                 // soft delete (plan kit)
}

// us-lists.items — id: nameId(listId, title) for groceries, newId() otherwise. Private iff its list is private.
interface ItemDoc {
  listId: string;
  title: string; norm: string;               // norm = normalizeName(title)
  pos: string;                               // position key inside its section / pane / list
  adds: Record<MemberId, { at: number; qty?: number | null; unit?: string | null }>;   // each member writes only their own key
  adj?: number | null;                       // stepper delta, written with db.inc
  section?: SectionId;                       // groceries; resolved at add time
  note?: string | null;                      // patchKeepingPrev keeps the overwritten value (shape owned by us-plan-kit)
  done: boolean; doneAt?: number | null; doneBy?: MemberId | null;
  clearedAt?: number | null;                 // swept from the basket
  deletedAt?: number | null; movedTo?: string;
  dibs?: { by: MemberId; at: number; until: number | null } | null;    // compare-and-set
  flare?: { by: MemberId; at: number } | null;
  // to-do
  who?: Who | null; due?: LocalDay | null; time?: string | null;       // 'HH:mm'
  repeat?: RepeatRule | null; lastDoneAt?: number; lastDoneBy?: MemberId;
  // packing
  col?: Who; perNight?: boolean;
  from?: UsRef;
}

// us-lists.history — two record kinds
interface BuyDoc {                            // id: nameId('buy', title); private variant nameId('buy-' + me.id, title)
  kind: 'buy'; title: string; norm: string; section: SectionId;
  lastAt?: number; buys?: Record<LocalDay, 1>;   // idempotent per day
  star?: boolean; starAt?: number;
}
interface DoneDoc {                           // id: 'd.' + itemId + '.' + cycle   (cycle = 'once' | cycleKey(rule, due))
  kind: 'done'; listId: string; itemId: string; title: string;
  day: LocalDay; cycle: string; prevDue: LocalDay | null; nextDue?: LocalDay | null;
  by: Record<MemberId, number>;              // earliest timestamp is the doer
  undoneAt?: number | null;
}

// us-lists.sectionOverrides — id: nameId('sec', title). Shared only.
interface SectionOverrideDoc { norm: string; title: string; section: SectionId; at: number }

// us-lists.templates — id: newId() for saved, 'trip.' + listId for trip snapshots
interface TemplateDoc {
  title: string; emoji: string; kind: ListKind; source: 'saved' | 'trip';
  items: TemplateItem[];                     // ≤ 150, immutable snapshot
  tags?: TripTag[]; nights?: number; at: number; deletedAt?: number | null;
}
interface TemplateItem { title: string; section?: SectionId; qty?: number; unit?: string; note?: string;
  col?: Who; perNight?: boolean; who?: Who; repeat?: RepeatRule }

// us-lists.runs — id: newId()
interface RunDoc {
  listId: string; by: MemberId; startedAt: number; lastCallUntil: number; pingSent: boolean;
  endedAt?: number; endedBy?: MemberId; outcome?: 'landed' | 'cancelled' | 'lapsed' | 'merged';
  got?: number; total?: number;
}
```

| Concern | Choice |
|---|---|
| Private documents | Lists created as "Just me", their items, and their `buy-<memberId>` history docs |
| Compare-and-set | Dibs claim only (`ifRev` on the item), with the offline fallback in 4.9 |
| Atomic increment | `items.adj` |
| Merge patches | Everything else after creation. Never `db.set` on an existing item |
| Idempotent by id | Grocery items (name), completions (cycle), buy days (map key), trip snapshots (`trip.<listId>`), seeded lists |
| Ephemeral channel | `us-lists.run`: `tick`, `cheer` |
| Settings (`useMySetting`) | `us-lists.checkStyle`, `us-lists.keepAwake`, `us-lists.flares`, `us-lists.runSeen` |
| Settings (`useSpaceSetting`) | `us-lists.seeded` |
| Shared contract for other modules | Read-only: `us-lists.lists` and `us-lists.items` may be read by `meta-` home surfaces for counts. Nobody else writes |

Scale check: a busy couple holds roughly 6 lists, 150 live items, 400 history docs, 30 overrides, 10 templates
and a handful of runs: under 1 MB in total.

---

## 6. Content needed

All content is freshly written, brand-free, and ships as data files inside the module.

### 6.1 Section map (`content/sections.data.ts`)

Structure: `Record<SectionId, string[]>` of lower-case display terms; a reverse map `normalizeName(term) →
SectionId` is built once at load. About **500 terms across the 12 named sections** (`other` has none): roughly
produce 85, bakery 25, dairy 35, protein 40, chilled 25, frozen 25, pantry 90, baking 45, snacks 35, drinks 30,
household 40, care 35. Every regional synonym is its own entry pointing at the same section. No brand names, no
shop names. Plant-based and common world-kitchen staples are first-class (tofu, tempeh, oat milk, paneer, miso,
tahini, masa, gochujang, plantain, halloumi). Alcohol terms are allowed as plain nouns under `drinks`.

Examples (the builder writes the full set in this style):

| Section | Sample terms |
|---|---|
| `produce` | bananas, lemons, spring onions, scallions, courgette, zucchini, aubergine, eggplant, coriander, cilantro, rocket, arugula |
| `bakery` | sourdough, wraps, bagels, pitta, burger buns, croissants |
| `dairy` | milk, oat milk, soy milk, butter, eggs, yoghurt, yogurt, cheddar, cream cheese |
| `protein` | chicken thighs, mince, ground beef, salmon, prawns, shrimp, tofu, tempeh, lentil burgers |
| `chilled` | hummus, fresh pasta, olives, coleslaw, pesto, gyoza |
| `frozen` | peas, ice cream, fish fingers, fish sticks, frozen berries, ice |
| `pantry` | pasta, rice, noodles, chopped tomatoes, chickpeas, garbanzo beans, olive oil, soy sauce, peanut butter, oats, soup |
| `baking` | flour, caster sugar, icing sugar, powdered sugar, bicarbonate of soda, baking soda, cumin, paprika, vanilla |
| `snacks` | crisps, chips, crackers, biscuits, cookies, dark chocolate, popcorn |
| `drinks` | coffee, tea bags, sparkling water, orange juice, squash, kombucha |
| `household` | washing-up liquid, dish soap, kitchen roll, paper towels, bin bags, trash bags, cling film, cat litter, dog food |
| `care` | toothpaste, shampoo, loo roll, toilet paper, plasters, bandages, sunscreen, nappies, diapers |

Tests assert: every term normalises to a unique key or to duplicate keys that agree on the section; each synonym
pair in a fixture list of at least 25 pairs maps to the same section.

### 6.2 Packing vocabulary (`content/packing.data.ts`)

- `COUNTABLES`: about 20 normalised names with a rate, for example `socks: 1`, `underwear: 1`, `t-shirts: 0.5`,
  `tops: 0.5`, `shirts: 0.5`, `sleepwear: 0.5`.
- Suggestion vocabulary: about 120 generic packing nouns (toothbrush, phone charger, passport, swimsuit,
  raincoat, earplugs, travel adapter, book, snacks for the road).
- **Bare essentials** starter (at most 22 items, each with a default pane): Mine and Yours each get toothbrush,
  underwear (countable), socks (countable), tops (countable), sleepwear, phone charger; Ours gets tickets or
  bookings, keys, snacks for the road, a water bottle.
- Tag add-on packs, 5 to 8 items each: Beach (swimsuit, sunscreen, towel, sandals, hat), Cold (warm layer,
  gloves, scarf, thick socks, lip balm), City (comfy shoes, day bag, umbrella), Wild (torch, rain layer, insect
  repellent, first-aid bits, power bank), Visit (a small gift, slippers), Work (laptop, charger, notebook), Abroad
  (passport, travel adapter, local cash).

### 6.3 Starter templates (`content/starters.data.ts`)

Five small, non-bloated starters; nothing assumes diet, drinking, children, pets or a shared home:

1. **Big shop basics** (groceries, 14): milk of choice, eggs, bread, bananas, onions, garlic, tomatoes, pasta,
   rice, olive oil, coffee or tea, something green, something sweet, loo roll.
2. **Cosy night in** (groceries, 8): popcorn, something to dip, something fizzy, ice cream, a good chocolate,
   crackers, a favourite cheese or spread, tea for later.
3. **Leaving for a while** (checklist, 9): windows shut, bins out, plants watered, fridge checked, heating
   turned down, chargers packed, keys, tickets, lights off.
4. **Guests coming** (to-do, 8): fresh towels out, clear the hallway, plan a meal, check for allergies, make up
   the spare bed or sofa, stock up on breakfast things, find the spare key, pick something to do together.
5. **Bare essentials** (packing, see 6.2).

### 6.4 Quick-add hints

Placeholder rotates per kind. Groceries: "oat milk, 2 lemons, rice…". To-dos: "bins every thu", "book dentist
fri @me", "sheets every 2 weeks after done". Packing: "socks, charger @us". Checklist: "lock the back door".

### 6.5 Microcopy (original; 6 to 8 variants where rotated)

- Great minds: "Great minds!", "Same wavelength 🌊", "Two otters, one thought", "Snap!", "You both wanted this
  one", "Jinx", "One list, one mind".
- Landed sheet: "Landed! 9 of 14 in the basket.", "Back on dry land. 9 of 14.", "Haul secured: 9 of 14."
- Run card at home: "Sam is paddling the aisles", "3 of 14 in the basket", "Halfway there", "Last one!"
- Last-call banner: "Sam's heading out. Last call! 2:41"
- Cheer: "Sam is cheering you on", "A little splash from Sam".
- Already claimed: "Sam already has this one 🦦".
- Offline line: "Offline. Everything you do here will sync."
- Empty states: as listed per screen in section 3.

Tone: plain, quick, lightly witty. Never "you forgot", never counts of what a person has not done.

---

## 7. Rewards, notifications, activity-feed moments, stats

All rewards, feed lines and stats go through `moment()` from `us-common-kit`; this module never calls
`rewards.grant`, `activity.post` or `stats.record` directly. These rows exist in the kit:

| Moment | When | What the kit does |
|---|---|---|
| `list.run-landed` | Landed with `got ≥ 3`, by the phone that ended the run | 3 Shells and 2 Bond XP to the actor, at most twice a day; the line "finished a shopping run" once a day |
| `list.todo-done` | the first time a completion doc is written | 1 Shell to the actor, at most five a day |
| `list.packed` | packing list archived fully ticked, both partners having ticked something | 3 Shells to the actor, 1 Pearl and 3 Bond XP to the Raft, "packed for {title}", once per list |
| `list.ticked`, `list.twin-add` | every tick; a twin add | a number only, no reward |

Nothing from a private list produces a feed line. Item names never appear in the feed.

Notifications (all `notify.partner`, all with deterministic keys):

| Class | Trigger | Text | Timing |
|---|---|---|---|
| Ping | Heading out | "{me} is heading out 🛶" / "Last call for {list}. Three minutes." | immediate, 30-minute cooldown per list |
| Ping | Flare | "{me} sent a flare 🚩" / "{item}" | immediate, 3 a day, 60 s apart |
| Digest | Burst of adds | "{me} added 4 things to {list}" / "oat milk, lemons, rice +1" | after 2 minutes of quiet (20 s during a run), 6 a day, skipped if they are on the list |

No notification for ticks, edits, landing (the Landed card and quiet feed line cover it), Dibs, or due to-dos.
Quiet hours are the platform's.

Thanks: `ThanksStamp` on to-do Done rows and on the Landed card feeds the Sea-Glass Jar via the common kit.

---

## 8. Juice and delight

- **Add**: the row slides in from the add bar (120 ms) and the section count ticks up. A multi-add cascades at
  40 ms per row.
- **Tick**: `sfx.play('pop')` with pitch rising one step per consecutive tick within 4 s (up to +7 steps), then
  resetting; `haptics.tap()`. Settle: rows fold and a tiny item arcs into the basket icon.
- **Clear basket**: `sfx.play('whoosh')`, the basket tips and empties; "All in 🧺" if the list is now empty.
- **Great minds**: two paw prints stamp in with a small squash, bubble line, `sfx.play('match')`,
  `haptics.light()`.
- **Dibs**: the claimer's otter (`OtterAvatar`) pops onto the row hugging it; on release it waves and slides off.
- **Heading out**: the footer chip turns into a little canoe that pushes off; partner's banner slides down with a
  splash and the countdown.
- **Last-call add**: `sfx.play('splash')` and a ripple ring on the new tile.
- **Run progress**: the shopper's otter paddles along a wave track; small bob on every tick; a flip at 100%.
- **Cheer**: a tiny otter pops up from the shopper's footer with a `haptics.light()`.
- **Landed**: the otter hauls onto a small island; `sfx.play('success')`; `celebrate('shells')` when `got ≥ 3`
  (whether the daily cap left a reward is not knowable here, and the trip deserves it anyway).
- **Flare**: the receiving list card's otter holds up a small flag until the item is ticked.
- **Packed**: both otters appear with tiny rucksacks; `celebrate('pearls')` when both of you ticked
  something, the same condition as `list.packed`.
- All motion honours `useReducedMotion()`: no folds, arcs or paddling; state changes are instant and the run
  card shows numbers and a static bar.

---

## 9. Accessibility and settings

- Rows are real buttons with `role="checkbox"` and `aria-checked`; the label reads "Oat milk, 2, added by Sam,
  not ticked". Tiles the same.
- Every drag has a non-drag path: Move up / Move down and the section `Select` in the item sheet; up / down
  buttons in Arrange sections; the home card menu.
- Swipe-to-remove is duplicated in the item sheet.
- An `aria-live="polite"` region announces "Oat milk is in the basket. Undo available.", twin adds, last-call
  arrivals and run progress at each quarter.
- Colour is never the only signal: paw dots carry the member's initial, flares a flag icon, ticked rows a ✓ and
  strike-through, private lists a lock.
- Touch targets ≥ 44 px (checkbox zone 56 px, tiles ≥ 96 px high). Text scales to 200%: tiles drop to one
  column, the packing panes stay tabbed, chips wrap.
- The snackbar stays for `UNDO_MS` and is reachable by keyboard and screen reader; undo is also always possible
  from the basket block.
- Sound and haptics only through `@/core/fx`.

Settings (in List settings, applied per person across all lists unless noted):

| Setting | Default | Stored |
|---|---|---|
| When I tick something: basket / keep in place | basket | `useMySetting('us-lists.checkStyle')` |
| Keep the screen awake in shop mode | on | `useMySetting('us-lists.keepAwake')` |
| Section order | default order | per list, `list.sectionOrder` |
| Who sees it | Both of us | per list, document privacy |

---

## 10. Acceptance checklist

1. First open on a new Raft shows "Groceries" and "To-dos" on both phones, each exactly once, even when both
   phones open the feature at the same moment.
2. Typing `oat milk, 2 lemons, rice` and pressing Enter creates three rows in Dairy, Fruit & veg and Pantry, with
   "×2" on lemons; the input stays focused and empty.
3. **Two phones:** A adds an item; B sees it within 2 s with A's paw dot, without B's scroll position moving.
4. **Two phones:** A adds "Lemons" and B adds "lemon" (also when both were offline and then reconnect): one row,
   two paws, the "great minds" moment on both phones, no duplicate.
5. Ticking a row strikes it in place, settles it into "In the basket" after 2 s of idle, shows an Undo snackbar,
   and never scrolls the list. Un-ticking returns the row to its original position.
6. "Keep it in place" leaves ticked rows struck through where they are and replaces the basket with "Clear
   ticked".
7. Clear basket hides the ticked rows, and their names appear in Recents and in suggestions ahead of bundled
   words; clearing the same basket from both phones offline counts one buy day.
8. Dragging "tahini" from Other to Pantry makes the next "tahini" on any grocery list land in Pantry on both
   phones. Arrange sections changes the order for that list only.
9. Starring an item shows it in Staples; tapping its tile adds it and shows "on the list"; tapping an item
   already on the list does not add a duplicate.
10. **Two phones, Tide Run:** A taps Heading out; B gets an inbox ping and a banner with a 3:00 countdown; B adds
    "coffee" inside the window and it appears in A's "Up top" tagged "last call"; A ticks tiles and B's card
    reads "2 of 5 in the basket" within 2 s; A taps Landed, B sees the Landed card with what is still open and a
    ThanksStamp; a Shell reward is granted once when at least 3 items were ticked.
11. Shop mode never reflows on tick, keeps the screen awake where the browser supports it, and works with the
    phone offline from start to Landed.
12. A flare with one item pings the partner immediately and pins the item on top; input with two items is
    refused with the helper line; the fourth flare of a day adds and pins the item but sends no ping.
13. **Two phones, Dibs:** A taps "I've got this"; B sees A's otter on the row and no claim button; a simultaneous
    claim from both ends with exactly one holder and a friendly toast for the other; the claim is gone after
    A's local midnight with no message.
14. `bins every thu @them` creates a repeating to-do assigned to the partner; completing it writes one completion
    even when both phones complete the same cycle offline, moves `due` to the next Thursday, and shows a Done
    row with a ThanksStamp for the other partner. Undo restores the previous due day.
15. A to-do due yesterday reads "from {weekday}" in neutral colour; the word "overdue" appears nowhere.
16. A "Just me" list never appears on the partner's phone; "Share with {partner}" makes the list and all its
    items appear together; offline it explains and changes nothing.
17. A packing list shows Mine / {partner} / Ours; an Ours item can be claimed with "I'll bring it"; archiving
    saves a trip snapshot, and a new packing list with an overlapping tag offers "Like last time" with
    countables rescaled for the new number of nights.
18. Save as template, then New list from that template, reproduces the items unticked.
19. Removing an item or a list offers Undo, shows it under Recently removed for 30 days, and "Bring back"
    restores it.
20. The `add-items` handoff opens "Add to a list" with the drafted items and adds them to the chosen list.
21. With the network off: every input still works, unsynced rows show the will-sync icon, one offline line is
    shown, and on reconnect both phones converge with no lost or duplicated rows.
22. `node scripts/check.mjs us-lists` and `node scripts/play.mjs us-lists` pass; both themes; no horizontal
    scroll at 360 px; unpaired Raft shows no partner-only controls.

---

## 11. Build notes

### 11.1 Size and files

L, about 2 800 lines of code plus data files. Suggested layout in `src/features/us-lists/`:

| File | Lines | Contents |
|---|---|---|
| `feature.ts` | 15 | manifest (`order: 20`, `needsPartner: false`) |
| `types.ts`, `constants.ts`, `refs.ts` | 140 | document types, constants from 4.0, `UsRef` builders and routes |
| `logic/itemState.ts` | 110 | `itemView`, grouping and sorting per kind |
| `logic/add.ts` | 170 | add planner (table in 4.3), rename-as-move |
| `logic/sections.ts` | 80 | `sectionFor`, section order merge |
| `logic/suggest.ts` | 90 | `rankSuggestions`, Recents, Often |
| `logic/sweep.ts` | 70 | clear basket and auto-sweep planners |
| `logic/run.ts` | 110 | active run, last-call membership, `runProgress`, lapse |
| `logic/dibs.ts` | 90 | held check, midnight `until`, claim loop with fallback |
| `logic/todo.ts` | 120 | completion planner, undo, grouping Now / Soon / Whenever / Later |
| `logic/flare.ts`, `logic/digest.ts` | 130 | `flareGate`, burst reducer and timer wrapper |
| `logic/packing.ts`, `logic/templates.ts` | 140 | scaling, tag score, snapshot and instantiate |
| `logic/housekeeping.ts`, `logic/seed.ts` | 90 | purge selection, seeding |
| `hooks.ts` | 150 | `useLists`, `useListItems`, `useHistory`, `useActiveRun`, selectors with `useMemo` |
| `App.tsx` | 90 | routes, handoff hook, housekeeping trigger |
| `screens/Home.tsx` | 190 | home, Today strip, cards |
| `screens/ListScreen.tsx` | 260 | scaffold, footer, kind variants |
| `screens/ShopMode.tsx` | 200 | tiles, wake lock, landing sheet |
| `screens/Staples.tsx`, `NewList.tsx`, `Templates.tsx`, `Removed.tsx`, `ListSettings.tsx`, `AddHandoff.tsx` | 520 | the remaining screens |
| `components/ItemRow.tsx`, `ItemSheet.tsx`, `BasketBlock.tsx`, `RunCard.tsx`, `PackingPanes.tsx`, `FlareSheet.tsx`, `PawDots.tsx` | 520 | rows and sheets |
| `Widget.tsx` | 70 | home card |
| `content/*.data.ts` | data | section map, packing vocabulary, starters, copy |
| `e2e.play.mjs`, `README.md`, `logic/*.test.ts` | — | tests and notes |

### 11.2 Pure logic that needs unit tests

- `itemView`: new cycle after clear, late offline clear arriving after a re-add (row stays visible), re-add from
  the basket, twin detection, uncheck restoring twin, quantity sums (`2 + 3`, bare + 2, bare + bare, `adj`),
  malformed docs.
- Add planner: each row of the table in 4.3; multi-add ordering; `listHint` routing; rename-as-move including
  merge into an existing row.
- `sectionFor`: override beats map; exact, suffix, any-word, fallback; the synonym fixture.
- `rankSuggestions`: history before vocabulary, match ranks, frequency order, "on the list" hint.
- Sweep planner: idempotent buy day, 180-day pruning, chunking, auto-sweep threshold.
- Run: active / lapsed, last-call membership by timestamps (including a late-syncing add), progress with items
  ticked before the run, double-start resolution.
- Dibs: `until` at local midnight across time zones, held / lapsed, packing claims without expiry.
- To-do: next due for late, on-time and early completion in both repeat modes; `until` ending the series;
  duplicate completion producing one doer; undo guard.
- `flareGate` and the digest reducer (burst boundaries, presence skip, daily cap, body formatting).
- Packing: `scaleFromTrip`, `scaleFresh`, `tagScore` ranking, snapshot and instantiate round trip.
- Housekeeping selection.

`e2e.play.mjs` covers checklist items 3, 4, 5, 10, 13 (display side), 14 and 16, and one offline round trip
using the Playwright context's offline switch on phone A.

### 11.3 Kit and platform usage

- `us-plan-kit`: `QuickAddBar`, `parseQuickAdd`, `splitQuickAdd`, `RepeatPicker`, `nextOccurrence`, `cycleKey`,
  `describeRepeat`, `keyBetween`, `keysBetween`, `normalizeName`, `nameId`, `softDelete`, `restore`,
  `useRecentlyRemoved`, `patchKeepingPrev`, `addDays`, `diffDays`.
- `us-common-kit`: `Who`, `WhoChips`, `WhoDot`, `whoColor`, `UsRef`, `refKey`, `RefChip`, `ThreadButton`,
  `ThanksStamp`, `moment`, `useHandoff`, `handoff`, `canHandoff`, `SyncWave`.
- Platform: `db`, `newId`, `now`, hooks, `channel`, `usePresence`, `notify`, `day`, `useMySetting`,
  `useSpaceSetting`, `link`, `useNav`, UI kit, `@/core/fx`.

### 11.4 Risks and how the spec already handles them

| Risk | Mitigation |
|---|---|
| Late offline writes resurrecting or hiding rows | Visibility is derived from per-action timestamps (4.2), never from a single flag |
| Compare-and-set is server-only | Dibs falls back to an optimistic claim; nothing else needs the server except sharing a private list |
| Member ids may contain dots, which would break dotted `db.inc` paths | Per-member quantities are written with merge patches; only the top-level `adj` uses `db.inc` |
| `nameId` output must fit 80 chars of `[A-Za-z0-9._-]` | Stated as a requirement on the plan kit (it should hash the normalised name) |
| A purged doc revived as a fragment by an old offline patch | Malformed docs are ignored and purged |
| Wake Lock missing on some browsers | Feature-detected, silent fallback, setting to switch it off |
| Scroll anchoring differs between engines | Manual `scrollTop` compensation in a layout effect is the baseline; `overflow-anchor` is a bonus |
| Interrupted share of a private list | Items revealed before the list; repair pass on open |
| Timers do not survive backgrounding | Digest flushes on unmount and on `visibilitychange` |
| Bloat | Starters are capped (22 packing items); "Like last time" is preferred over generic lists |

### 11.5 What the kits and the SDK guarantee (confirmed in code)

1. The moments rows of section 7 exist. Only `list.packed` is once per ref; every other kind relies on this
   module calling it once.
2. `nameId` and `cycleKey` output is id-safe. `softDelete(coll, id, me.id)` and `patchKeepingPrev(coll, id, field,
   value, me.id)` take the author; `useLosingEdit` drives the "Restore Sam's note" chip; `resolveListHint` maps a
   "to the … list" hint to a list. `@me`, `@them` and `@us` parse in every quick-add mode, packing included.
3. A merge to a deleted id recreates the document (hence the malformed-document purge), `notify.partner` queues
   offline and replaces an item with the same key, and `usePresence().at` is a pathname.
4. A private list keeps its completions, runs and buy history in private documents too, with the owner's tag in
   the buy id, so nothing about it can surface on the partner's phone.

### 11.6 v1 and later

**v1 (this spec):** four list kinds, shared or private; quick add with suggestions, Recents and multi-add;
name-derived grocery ids with twin adds; 13 sections with remembered drags and per-list order; forgiving
check-off with both styles, Clear basket and auto-sweep; staples grid; Tide Run with last call, live progress,
cheers and Landed; flares; Dibs; repeating to-dos with idempotent completion and ThanksStamp; threads and notes;
templates, trip snapshots and scaled packing; soft deletes with the 30-day drawer; digests; the `add-items`
handoff; the home widget.

**If the session runs short, cut in this order** (each is self-contained, and each cut goes in the `README.md`):
cheers and the `tick` channel message → home widget → "Duplicate as a private list" → tag add-on packs →
drag-reorder of home cards (keep the menu) → Share to Chat and Put on the calendar handoffs.

**Later:** per-store aisle learning from the order of ticks during runs; a staple-rhythm "Might be low?" row
(the `buys` map already records the data); leave-behind sealed notes on items (Seal Kit envelope on a row);
custom sections; moving items between lists; "Decide for us" handoff to Fair Pick; "morning of" packing items
that resurface on departure day; dated to-dos on the Calendar through the agenda-marker contract; self-reminders
once web push exists; meal-plan ingredient links.

### Changes (critic pass, for anyone already building)

- `list.todo-done` loses `quiet: true`, which made the Shell unpayable (4.10). `list.run-landed` loses its custom
  text; the ending phone alone calls it (4.8, 7).
- New resolver `/run/:runId` (3). Last-call and flare notices are cleared when they stop being true (4.8, 4.11).
- Celebrations follow visible conditions, not whether the wallet paid (8).
- 11.5 now lists answers instead of open requests.
