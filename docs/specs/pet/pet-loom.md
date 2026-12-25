# Kelp Loom (`pet-loom`)

Kind: feature · Size: M · Priority 3 · Domain: the Cove · Route `/f/pet-loom` · Folder: `src/features/pet-loom/`
Depends on: `pet-otter-kit`, `pet-cove-kit`, `pet-calm-kit`, `pet-goods-kit`. Platform: `@/core/sdk`, `@/core/ui`,
`@/core/fx`, `@/core/nav`, `@/core/prefs`, `@/core/gamekit` (`rng`, `seedFrom`), `@/core/services`.
Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/pet/_overview.md` and the four kit specs. Where a
kit's own spec or code names a call differently from this file, the kit wins; the rules here still hold.

Stage labels: **[v1]** ships in the first build. **[stage 2]** is specified so it can be added later without another
design pass; in v1 it has no screen, no card and no "coming soon" label.

Nothing here is medical, a productivity score or an exercise programme. No screen measures one partner against the
other.

---

## 1. Summary and fantasy

There is one loom in the Cove and it belongs to both of you. Pick a length, put the phone down and get on with your
thing: your otter sits at the frame and weaves a row of kelp cloth for every five minutes you spend. Twenty-four rows
make a blanket. Your partner adds rows whenever they focus, hours or time zones apart, and the cloth simply grows. When
it is done it comes off the loom with both names and the date on it and can hang in the Holt.

**First thirty seconds.** You open the loom and see cloth in *both of your colours*, a pattern half revealed. One tap on
"Weave 25 min" and your otter picks up the shuttle. Even a brand new Raft sees the frame strung in its two colours.

**After a month.** Every blanket has a pattern nobody has seen before, revealed one row at a time; the second half
mirrors the first, so at row 12 you can start guessing the ending. There is a chest of folded blankets you named
together, each a record of ordinary hours you both spent on ordinary things. Resting counts exactly as much as working.

---

## 2. Modes and two-player model

**Model: asynchronous co-op on one shared object.** No turns, no session to join, no shared timer. All shared state is
in synced documents; the only live traffic is the stage 2 "weaving beside you" hint.

| Mode | Stage | What it is |
|---|---|---|
| Focus | v1 | 10, 25 or 45 min, or custom 5 to 90. One row per five minutes. |
| Paws Up | v1 | A pause of 1, 2, 3 or 5 min. No rows: rest does not have to produce anything. |
| Nap Float | stage 2 | A 10 to 30 min rest timer with a soft wake chime. |
| Splash Breaks | stage 2 | 30 to 90 s movement cards; a card can be passed to the partner. |
| Side by side | stage 2 | Both focusing at once: two otters at one loom, and double-weave rows. |

| Situation | My phone | Partner's phone |
|---|---|---|
| I focus, partner is elsewhere | My otter weaves; each row lands as I reach it. | No notification. When they next open the loom, the cloth is taller. |
| Both focus at once, v1 | My own timer. Partner's rows appear in the cloth as they sync. | The same, mirrored. |
| Both focus at once, stage 2 | Two otters, "Weaving beside you", double-weave rows (4.10). | The same. |
| I am offline | Timer, rows and rest all work. Rows queue in the SDK. A full loom waits for a connection to be taken off (4.5). | They see my rows once my phone syncs. |
| Partner is offline for days | Nothing changes. I can finish whole blankets alone. | Everything is there when they open the app, including an unfolding for each new blanket (at most the newest three, 3.5). |
| Not paired yet | Complete solo use; the second yarn is a pale tint of my colour. Blankets carry my name. | n/a. Once the partner joins, the open blanket takes on their colour. |

**What the partner can learn (hard requirements)**

- The UI never says, hints or styles who wove a row, when it was woven, or how long anyone focused. Document
  `createdBy`, `updatedBy` and timestamps of rows are never rendered or aggregated per person.
- Rows are shared, so a taller cloth does show that somebody wove. The "who sees this" sheet (3.7) says so plainly:
  "Rows go on the blanket you share. Your minutes stay yours."
- The session itself is a care entry at my own *calm* (focus) or *rest* share level; both default to *Just me*.
- Presence from every screen is the kit's "in the Cove" (`useCovePresence()` once in `App.tsx`). `setPresence` is
  never used for more. The stage 2 hint is a channel message between two people who are both at the loom.
- All totals are "we" totals. Nobody is notified that the loom has been quiet.

---

## 3. Screens and flows

`App.tsx` owns the session hooks **above** the route switch, so moving between the loom's own screens never ends a
session. Leaving the feature unmounts them and ends the session gently (4.3).

| Route | Screen | Stage |
|---|---|---|
| `/` | Loom home | v1 |
| `/focus` | Running focus session, then its Done state | v1 |
| `/paws` | Paws Up: choose, running, done | v1 |
| `/chest` | Folded blankets | v1 |
| `/blanket/:n` | One blanket; plays the unfolding the first time | v1 |
| `/nap` | Nap Float | stage 2 |
| `/splash`, `/splash/:cardId` | Splash deck, one card | stage 2 |

Deep links target `/` with query parameters and are resolved once by `resolveEntry(query)` (pure), then replaced with
`nav.go(target, { replace: true })`.

| Parameter | Values | Effect |
|---|---|---|
| `mode` | `focus` · `paws` · `nap` · `splash` | `focus` stays on `/` with the length picker scrolled into view and focused. It **never auto-starts**. `paws` → `/paws`. An unbuilt or unknown mode stays on `/`. |
| `min` | integer | With `focus`: preselects, snapped to a multiple of 5 in 5..90. With `paws`: snapped to 1, 2, 3 or 5 (ties go shorter). |
| `item` | a care item id | Passed as `refId` to `logCare`, so a Forage launch goal is ticked by a counted session. |
| `from` | a module id, or an encoded in-app path beginning `/f/<module-id>` | Where "Done" returns. Same parsing rule as `pet-calm` 4.3; anything else is ignored. |

Forage already launches `/?mode=focus` and appends `item` and `from`. `item` and `from` are kept in the run record
(5.2) once a session starts, so they survive a reload.

Shared states: cached data renders at once. Before the first load of `pet-loom.rows` on a new device, the cloth area is
a `cove-soft` skeleton of the same height and every start button already works. When `useConnection().pendingWrites > 0`
and offline, one line reads "Saved on this phone, will sync."

### 3.1 Loom home (`/`) [v1]

Purpose: see the cloth; start in one tap.

1. `Screen` title "Kelp Loom", subtitle "Focus, and a blanket grows." Header: `IconButton` "Folded blankets" (badge dot
   when one is waiting to be unfolded) and `IconButton` "Loom settings".
2. **Loom scene** (full width, 260 px high): `LoomFrame` with `BlanketArt` of the open blanket, rows filling from the
   bottom; my otter (`Otter pose="weave" face="content"`, which the kit draws as `sit` until the pose exists) at the
   left. The partner's otter is never drawn here in v1: an idle picture of them would read as a status. Unwoven rows show
   bare warp threads, never a preview of the pattern. Tapping the cloth opens a `Sheet` with a larger view and the
   text alternative (section 9).
3. **Count line**: "9 of 24 rows" · below it one line from the row-count pool (6.3). Zero rows: "A fresh warp, strung in
   your two colours." When the count grew since this device last saw it, and not through my own session: "The blanket grew
   by 3 rows." shown once.
4. **Folded card** (only when a finished blanket has not been unfolded on this device): "There is a folded blanket here."
   Button "Unfold it" → `/blanket/:n` for the oldest of them that qualifies.
5. **Focus card**: `SegmentedControl` 10 / 25 / 45 / "Other"; "Other" reveals a `Stepper` 5 to 90 in fives. A hint under
   it from `rowsPreview`: "About 5 rows". Optional one-line `TextField` "What are you working on?" (60 characters, stays
   in component state, shown during the session, never stored or synced). Primary button "Weave 25 min".
6. **Rest card**: "Paws Up" · "A minute or five of nothing at all." → `/paws`.
7. Stage 2 adds the Nap Float and Splash cards here.

**Low Tide or a gentle day** (`useLowTide()` active for me, or `useWarmth().gentleDay`): the Rest card moves above the
Focus card and the preselected focus length becomes 10. Nothing is hidden or commented on.

If a session is running, `/` shows the scene live and replaces cards 5 to 7 with "Back to the shuttle" → `/focus`.

### 3.2 Focus running (`/focus`) [v1]

Opened without a run: replace with `/`. A calm, near-empty screen built to be glanced at from a desk.

- Loom scene, 45% of the height. The current row fills sideways with progress towards the next row; the shuttle rides
  its edge. My intention line, if any, above it.
- **Time**: one display-type line, `clock` preference: *Soft* (default) "About 15 min left" (rounded up to 5; under five
  minutes "A few minutes left"), *Exact* "14:32", *Hidden* nothing. Tapping the line cycles them.
- "3 rows this time" appears after the first row.
- `SoundscapeBar compact` (v1 soundscapes, off until tapped). While a focus session is active the loom clears the kit's
  sleep timer (`setStopAfter(null)`) and restores the previous value afterwards, because its 30 min default is shorter
  than a 45 min session.
- Footer: "Pause" / "Carry on", and "Wrap up here". Neither asks for confirmation; nothing is lost by either.
- First session on a device only, one caption: "The loom keeps time with the screen off. Sounds need the app open."
- The back arrow and the system back gesture both go to `/`, where the session is still running.

Leaving the loom itself: while a session runs, the back arrow **on `/`** opens a `Dialog`, title "Set the shuttle down?",
text "Every row so far stays on the loom.", buttons "Keep weaving" (primary) and "Wrap up here" (ends the session, then
leaves). The system back gesture cannot be intercepted there; it leaves and ends the session as in 4.3.

Paused: the otter holds a mug, "Paused. The thread keeps its place." There is no time limit on a pause.

### 3.3 Focus done (state of `/focus`) [v1]

- Otter `cheer`, then `content`. Headline from the pool (6.3). Second line: "5 rows on the blanket" / "1 row on the
  blanket" / with none, "That thread is on the shuttle for next time."
- `CareToast` for the logged entry.
- If the blanket finished during this session, a card "The blanket is finished." with primary "Unfold it".
- Otherwise primary "Done" (returns to `from`, else `/`), secondary "Paws Up" (→ `/paws`, 2 min preselected) and "Weave
  again" (same length; a new session, because the kit cannot extend a running one). Stage 2 adds "Splash break".
- Under 30 s of weaving: straight to `/`, no Done state, no comment.

### 3.4 Paws Up (`/paws`) [v1]

- **Choose**: `SegmentedControl` 1 / 2 / 3 / 5 min (remembered on the device; default 2). `Otter pose="paws-up"`,
  "Put it all down. Nothing to do here." Button "Paws up".
- **Running**: otter on `FloatBackdrop`, a slow `ProgressRing` with no digits, one line from the rest pool that changes
  every 40 s (6.3), "Finish here". Screen kept awake.
- **Done**: `calmCue('done')`, "Rested." `CareToast`, "Done" and "A little longer" (starts another of the same length).
- Starting Paws Up while a focus session is running **pauses the focus session**. Its Done button is then "Back to the
  shuttle", which returns to `/focus` still paused.

### 3.5 Unfolding (`/blanket/:n`) [v1]

First view of blanket `n` on this device plays a 4 s ceremony (section 8), skippable by a tap; then, and on every later
visit, the resting view: `BlanketArt` large, its name, "Woven by Ash & Rowan", the date, "24 rows", and

- "Name it" / "Rename" → `Sheet` with a `TextField` (40 characters), three suggestion chips and "Save". Either partner can
  name or rename; the last save wins.
- "Hang it in the Holt" → `nav.open('pet-holt', '/?place=<ownedId>&from=pet-loom')`, rendered only when `pet-holt` is
  registered and the owned item is known.
- "Fold it away" → `/`.

On a device that has never opened the loom, or after a long absence, only the newest three unseen blankets offer the
ceremony; older ones are marked seen and are simply in the chest. Unknown `n`: "That blanket is not in the chest." with
a button to `/chest`.

### 3.6 Chest (`/chest`) [v1]

A two-column grid of folded blankets, newest first, with name (or "Blanket 7") and date; 20 at a time with "More". One
"we" line on top: "7 blankets, woven by the two of you." Unpaired: "7 blankets." Empty: `EmptyState` "The chest smells of
cedar and salt. The first blanket goes here." with button "To the loom".

### 3.7 Settings sheet [v1]

`ShareDial category="calm"` for focus and `category="rest"` for rest (the kit's defaults, set in place); the sentence
"Rows go on the blanket you share. Your minutes stay yours."; time display (Soft, Exact, Hidden); "Keep the screen on
while weaving" (off); "Chime when a row lands" (off); "Chime at the end" (on). Stage 2: "Weave side by side" (on) and
"Sit-break chime" (off).

---

## 4. Rules and mechanics

### 4.1 Constants

| Name | Value | Name | Value |
|---|---|---|---|
| `ROW_SEC` | 300 | `COUNT_AFTER_SEC` | 30 |
| `BLANKET_ROWS` | 24 | `PAWS_MIN` | 1, 2, 3, 5 |
| `FOCUS_PRESETS` | 10, 25, 45 | `BLANKET_SHELLS` | 10 |
| `FOCUS_CUSTOM` | 5..90 step 5 | `NAME_MAX` | 40 |

`ROW_SEC` is 300 by this module's brief. The usage example in the calm kit's spec divides by 150; it is only an example.

### 4.2 Row accrual (`logic/rows.ts`, pure)

Time that does not fill a row is not lost: it stays "on the shuttle" as `carry` seconds (0..299), private to this
device, and starts the next session off.

```ts
/** Rows earned by one session so far. */
function rowsDue(carry: number, elapsedSec: number, plannedSec: number): number {
  const t = Math.min(elapsedSec, plannedSec);
  return t < COUNT_AFTER_SEC ? 0 : Math.floor((carry + t) / ROW_SEC);
}
/** Seconds left on the shuttle afterwards. An uncounted session leaves the carry as it was. */
function carryAfter(carry: number, elapsedSec: number, plannedSec: number): number {
  const t = Math.min(elapsedSec, plannedSec);
  return t < COUNT_AFTER_SEC ? carry : (carry + t) % ROW_SEC;
}
function rowsPreview(carry: number, minutes: number): number;      // floor((carry + minutes * 60) / ROW_SEC)
```

| carry | planned | elapsed | rows | carry after |
|---|---|---|---|---|
| 0 | 1500 | 1500 | 5 | 0 |
| 0 | 1500 | 1499 | 4 | 299 |
| 0 | 1500 | 420 | 1 | 120 |
| 200 | 600 | 600 | 2 | 200 |
| 290 | 600 | 20 | 0 | 290 |
| 290 | 600 | 30 | 1 | 20 |
| 0 | 600 | 9000 | 2 | 0 |

`elapsedSec` is always the calm session's active time, which already excludes pauses and includes time with the screen
locked. No row logic uses its own timer.

### 4.3 Focus session lifecycle

`useSession` with `plannedSec`, `countAfterSec: 30`, `whenHidden: 'continue'`, `keepAwake` from settings,
`resumeKey: 'pet-loom.focus'`.

- **Start**: `sid = newId()`; write the run record `{ sid, carry, plannedSec, item?, from?, written: 0 }`; `start()`; go to
  `/focus`. Only one focus session runs at a time.
- **Tick** (and on becoming visible again): `due = rowsDue(...)`. For each `k` in `written + 1 .. due`, write row document
  `<sid>.<k padded to 2>` (plain optimistic `db.set`), then store `written = due`. After an hour in a pocket this writes
  the missing rows in one go; the animation plays once for the newest row.
- **Finish** (`onFinish`, whatever `endedBy` is): `finishFocus(run, summary)`, a module-level function that touches no
  React state, because the kit calls it on unmount too. It is guarded by an in-memory `Set` of finished `sid`s:
  1. write any rows still due; 2. store the new carry; 3. log care (4.7); 4. clear the run record; 5. publish the
  result to the small store the Done state reads.
- **Leaving the feature** ends the session as `'left'`. Rows, carry and care are kept exactly as with "Wrap up here".
- **Reload or a killed app**: on mount, `App.tsx` reads the run record and calls `takeLeftover('pet-loom.focus')`.
  Both present → `finishFocus(run, leftover)` and the toast "Kept your earlier weaving." Run record but no leftover
  (older than the kit's 48 h) → clear the record silently. Leftover but no run record → ignore it.
- Row ids are deterministic, so a repeated write of the same row is harmless.

There is no failure state of any kind: no broken thread, no unravelling, no reaction from the otter to stopping early.

### 4.4 The open blanket

- Its number is `n = 1 + highest finished n` (1 when none). It has **no document** until it is finished; everything about
  it is derived, so two phones agree without negotiating.
- Rows on the loom = all `pet-loom.rows` documents, except ids listed in the `rowIds` of any of the five newest finished
  blankets (guards a late duplicate), sorted by id. The first 24 are drawn; more than 24 can exist briefly (4.5).
- Position in the cloth is by sort order only. A partner's rows arriving late may slide in below mine; since pattern
  depends on position and not on the row document, the cloth never visibly reshuffles.
- Colours are the two members' current colours, so changing my colour recolours the cloth still on the loom. Finishing
  freezes them.

### 4.5 Finishing a blanket

`finishIfReady()` runs in `App.tsx` whenever rows, blankets or the connection change, once both collections have loaded.

1. Take rows with `rev > 0` (confirmed by the server) from the list in 4.4. Fewer than 24, or offline → stop.
2. `ids` = the first 24 ids. Build the finished document (5.1) for the open number `n`.
3. One atomic `db.batch`: `set pet-loom.blankets/b<n>` with `ifRev: 0`, plus `del` for each of the 24 rows.
4. `ConflictError` → the other phone took it off first: do nothing; the subscription delivers the new state and step 1
   runs again. `OfflineError` → do nothing; retried on reconnect. Never show an error for either.
5. Rows beyond 24 stay and are the first rows of blanket `n + 1`. Loop until fewer than 24 remain.

A module-level lock prevents overlapping runs on one phone. While 24 or more rows are present and this phone is offline,
home shows the full cloth and "Ready to lift off the loom. It keeps until you are online." Focus still works; those rows
wait for the next blanket.

If a session is running when the blanket finishes, nothing interrupts: the loom restrings itself and the news waits for
the Done state.

### 4.6 Settling a finished blanket

`settle(blanket)` is idempotent and runs on **each** phone for every finished blanket newer than the device preference
`settled`, oldest first (a device without the preference considers only blankets finished in the last 14 days):

1. `grantItem('blanket-loom', { to: 'raft', via: 'loom', key: 'loom:b<n>', meta, quiet: true })` → `ownedId`.
2. `rewards.grant` keyed, `activity.post` keyed, `stats.record` keyed (section 7).
3. Raise `settled` to `n`.

So if the finishing phone dies right after step 3 of 4.5, the other phone still delivers the item and the Shells, and
nothing is delivered twice. A rejection leaves `settled` unchanged and the blanket is tried again on the next mount.

`meta` uses all eight keys the goods kit allows: `seed`, `day`, `rows: 24`, `a`, `b`, `p`, `by`, and `name` once named.
**Naming** merges `name` into the blanket document (the source of truth), then calls the same `grantItem` (which returns
the existing instance) and `setMeta(ownedId, { name })`. Text is trimmed, inner whitespace collapsed; an empty name
removes it (`null` in the meta patch).

### 4.7 Care logging

| Session | Counts when | Call |
|---|---|---|
| Focus | `summary.counted` (30 s) | `kind: 'focus'`, `minutes`, `refId: item`, label "{minutes} min at the loom" |
| Paws Up | `summary.counted` (30 s) | `kind: 'rest'`, `minutes`, `refId: item`, label "Paws Up" |
| Nap Float [stage 2] | at least 5 min | `kind: 'rest'`, label "Nap Float" |
| Splash [stage 2] | at least 20 s on the card | `kind: 'movement'`, `minutes: 1`, label = card title |

- Built with the calm kit's `toCare(summary, { kind, source: 'pet-loom', refId })`; `null` means log nothing.
- **Do not pass `share`.** `finishFocus` runs outside React (unmount, recovery), where `useShareDefault` cannot be called.
  Without `share` the kit applies my stored default for the kind (`focus` and `movement` → calm, `rest` → rest), keeps the
  entry private at *Just me* and drops the label at *Sky*. With `item`, the goal's own level wins and its title is used:
  leave the label out.
- The Cove kit grants Warmth and the small care Shells. This module never grants anything for minutes or rows.
- `CoveError('done-for-today')` (the launching goal is already ticked) → call again once without `refId`.
- **Undo** ("Take it back" in `CareToast`) removes the care entry and its Warmth. Rows stay: the time was spent, and a
  shared blanket never shrinks.

### 4.8 Pattern generator (`logic/pattern.ts`, pure)

```ts
type Slot = 'a' | 'b' | 'c' | 'm' | 'd';                       // yarn A, yarn B, cream, both blended, deep
type Motif = 'p' | 's' | 'o' | 'w' | 'v' | 'k' | 'x';          // plain, stripe, dots, wave, chevron, kelp, double weave
interface RowSpec { ground: Slot; motif: Motif; mark: Slot }
function blanketSeed(spaceId: string, n: number): string;      // 'loom-' + seedFrom('pet-loom', spaceId, n).toString(36)
function blanketPattern(seed: string): RowSpec[];              // always 24
function encodePattern(rows: RowSpec[]): string;               // 72 characters: ground, motif, mark per row
function decodePattern(p: string): RowSpec[] | null;           // null unless exactly valid
```

For `t = 0, 1, … 39`, with `r = rng(seed).fork('try' + t)`, build twelve rows and accept the first that passes:

1. Bands until twelve rows are filled: length `min(r.pick([1, 1, 2, 2, 3]), rows left)`; `ground` = `r.pick` of
   `a, b, c, m` without the previous band's ground; `motif` = `r.pick(['p', 's', 'o', 'w', 'v', 'k'])`; `mark` = `r.pick`
   from the table: ground `a` → `c, b`; `b` → `c, a`; `c` → `a, b, d`; `m` → `c, d`. A plain row still stores a mark.
2. Accept when rows with ground `a` ≥ 3, rows with ground `b` ≥ 3, their difference ≤ 2, and at least three different
   motifs occur.
3. No acceptance in 40 tries → the constant `FALLBACK_HALF` (a hand-made half that satisfies the rules).

Rows 13 to 24 mirror rows 12 to 1. So both yarns always get a fair share, whoever did more weaving.

**Yarns** (`logic/yarn.ts`, pure): members sorted by `joinedAt`, then id, are A and B, swapped when
`rng(seed).fork('swap').chance(0.5)`. Hex mixing is linear per RGB channel, rounded.

- Unpaired: `b = mix(a, cream, 0.45)`. Both partners with the same colour: `b = mix(b, '#ffffff', 0.35)`.
- `c` (cream) `#f4e7cf`; `m = mix(a, b, 0.5)`; `d = mix(a, '#20323a', 0.6)`.
- An unparsable colour falls back to `#1e9e94`.

The finished document stores the resolved `a`, `b` and the encoded pattern `p`, so later changes to this algorithm never
alter an existing blanket. Changing the algorithm changes blankets still on the loom; that is acceptable only in a
release that says so.

### 4.9 Nap Float and Splash Breaks [stage 2]

**Nap Float**: 10, 15, 20, 25 or 30 min, `resumeKey: 'pet-loom.nap'`, screen kept awake and dimmed to a near-black sea.
Before it starts: "The chime needs this screen on. If the time matters, set your phone's own alarm too." At the end a
three-note rising chime plays at 30%, 60% and 100% volume, 20 s apart, until any touch. If the page was hidden, no sound
is promised; on return: "You floated for 20 min."

**Splash Breaks**: `/splash` offers one card drawn from the deck, "Another card" (never a repeat until the deck is
exhausted; order from `rng(me.id + ':' + cycle)`, position kept on the device) and a filter "Seated only". A card is one
kit `StepCard` with `seconds` and `alt`; `SafetyNote kind="stretch"` stays visible. Finishing offers "Pass the splash".

**Pass the splash**: writes a pass (5.1) and one `notify.partner` of kind `nudge`. One open pass per direction; while mine
is open the button reads "Passed" and is inert, and it re-opens silently after 7 days. The receiver sees the card on loom
home with "Try it" and "Not today"; the latter hides it on that device only and tells nobody. Doing it sets
`doneAt`; both phones then show the card's **splash pin** (a small round badge drawn from the card's glyph, collected on a
strip in `/splash`, derived from completed passes). The sender sees nothing between passing and completion. If the
partner's Low Tide is visible to me, no inbox item is sent; the card just waits at the loom.

**Sit-break chime**: every 30, 45 or 60 min while a loom screen is open and visible, one soft tone and the line "Good
moment for a splash?". Never a push, never outside this feature.

### 4.10 Side by side [stage 2]

- Channel `pet-loom.bench`, message `{ t: 'here' }` every 10 s while a focus session is running (not paused) and the
  page is visible, plus `{ t: 'bye' }` on pause, finish and unmount. Both only if my "Weave side by side" setting is on;
  with it off I neither send nor show the hint.
- The partner is *beside me* from their first `here` until a `bye` or 25 s of silence. My screen then draws
  `OtterPair scene="loom"` (falls back to `side-by-side`) and the line "Weaving beside you". No time or length is sent.
- A row whose five minutes contained at least 60 s of being beside each other is written with `k: 'double'`. It is an
  extra flourish: a double row still counts as one row.
- In the cloth, a double row keeps its ground and shows motif `x`, two strands in A and B, in place of its own. On
  finishing, `p` is encoded with those replacements in it.
- A focus session with at least 5 min beside each other logs care with `together: true`.
- Channel loss degrades to v1 behaviour. Nothing waits for it.

---

## 5. Data model

### 5.1 Synced documents

```ts
// pet-loom.rows / '<sid>.<k>'      e.g. '<newId>.03'. Exists only until its blanket is finished.
interface RowDoc { k: 'plain' | 'double' }                      // v1 always writes 'plain'

// pet-loom.blankets / 'b<n>'       one per finished blanket, about 1.5 KB
interface BlanketDoc {
  v: 1;
  n: number;                        // sort by this, never by document id
  seed: string;
  a: string; b: string;             // resolved yarn colours, '#rrggbb'
  p: string;                        // 72-character pattern, double rows already applied
  by: string;                       // 'Ash & Rowan', or one name; names as they were, in joinedAt order, cut to 80 chars
  pair: boolean;                    // was the Raft paired when it finished
  day: string;                      // LocalDay of the phone that finished it
  at: number;                       // now()
  rowIds: string[];                 // the 24 consumed row ids
  name?: string;                    // at most 40 characters
}

// pet-loom.passes / newId()        [stage 2]
interface PassDoc { card: string; from: string; to: string; at: number; doneAt?: number }
```

| Write | How |
|---|---|
| Row | plain `db.set`, optimistic, offline-safe, deterministic id |
| Finish a blanket | `db.batch` with `ifRev: 0` on the blanket and 24 deletes; needs the server |
| Name a blanket | `db.merge`, last write wins, offline-safe |
| Pass, complete a pass | plain set and merge |

No document of this module is private; anything private (minutes, share level, notes) is in the Cove kit's care log or
never leaves the phone. Security is not claimed for row authorship: it is a display rule.

Other data: the item goes through the goods kit, care through the Cove kit. No other module's collections are read.
Volume: rows never exceed a few dozen documents; an enthusiastic couple finishes roughly 150 to 300 blankets a year.

### 5.2 Device preferences (`@/core/prefs`)

| Key | Value |
|---|---|
| `pet-loom.run` | `{ sid, carry, plannedSec, item?, from?, written }` or `null` |
| `pet-loom.shuttle` | carry seconds, 0..299 |
| `pet-loom.last` | `{ focusMin: 25, pawsMin: 2 }` |
| `pet-loom.ui` | `{ clock: 'soft', keepAwake: false, rowChime: false, endChime: true, captionSeen: false }` |
| `pet-loom.seen` | `{ n, rows }` for "The blanket grew by …" |
| `pet-loom.unfolded` | highest blanket number unfolded or skipped |
| `pet-loom.settled` | highest blanket number settled |

Preferences are per device: using two devices means two shuttles, which costs at most one row and is not worth syncing.

### 5.3 Ephemeral

v1: none beyond the kit's presence. Stage 2: `pet-loom.bench` (4.10).

---

## 6. Content needed

Tone: warm, plain, a little dry. Content otters, not cheerleaders. The domain's banned words apply (streak, missed,
failed, lapsed, forgot, overdue, lonely, sad otter, come back, should, must, pet). No productivity talk: no "crushed it",
"output" or "earned your rest".

### 6.1 Motif art [v1]

Six motifs on a 24 × 3 stitch strip as SVG, repeatable sideways, legible at 6 px row height: plain, stripe, dots, wave,
chevron, kelp frond. Stage 2 adds double weave and, for variety, eight more (pebbles, paws, scallops, ladder, tide lines,
bubbles, stars, knots) in a new pattern version.

### 6.2 Blanket name suggestions [v1]

Two lists of 24, combined as "{first} {second}" with `rng(seed).fork('names')`, three distinct chips per blanket. First
words: Low-Tide, Drizzle, Harbour, Second-Cup, Slow-Sunday, Lamplit, Saltgrass, Quiet. Second words: Throw, Wrap,
Weather, Afternoon, Nest, Drift, Patchwork, Hour. Example: "Second-Cup Weather".

### 6.3 Line pools [v1]

| Pool | Quantity | Examples |
|---|---|---|
| Row count (by range: 1–5, 6–11, 12, 13–18, 19–23) | 4 each, 20 | "Enough to cover one paw." · "A respectable scarf." · 12: "Halfway. From here the pattern turns around." · "Two otters, if they squeeze." · "Nearly long enough to steal." |
| Focus done | 14 | "Shuttle down. Nicely spent." · "That is cloth now." · "Good quiet company." · "The tide moved and so did you." |
| Stopped early, rows or not | 6 | "A good place to stop." · "The thread keeps its place." |
| Rest lines | 16 | "Nothing needs holding." · "The sea is doing the work." · "Let your hands be heavy." · "Floating is a whole activity." |
| Unfolding | 8 | "Off the loom, still warm." · "Shake it out. Look at that." · "Every row of it, the two of you." (paired only) |

### 6.4 Splash deck, 40 cards [stage 2]

```ts
interface SplashCard { id: string; title: string; body: string; seconds: 30 | 45 | 60 | 90;
  alt: { label: 'Seated' | 'Gentle'; body: string }; area: 'shoulders' | 'legs' | 'back' | 'hands' | 'whole' | 'silly'; glyph: string }
```

Body and alternative each at most 140 characters. Mix: shoulders 7, legs 7, back 6, hands 6, whole 8, silly 6. At least
12 cards need no standing in either version. No equipment, floor work, jumping as the only option, breath holding, body
goals or calorie talk.

| Title | Body | Seconds | Alternative |
|---|---|---|---|
| Kelp Sway | Stand with soft knees and let the current move you side to side. | 45 | Seated: sway from the hips, both feet on the floor. |
| Shake the Coat | Shake out one arm, the other, then a leg at a time, like leaving the water. | 30 | Seated: shake out your hands and let your shoulders follow. |
| Shell Reach | Reach for a shell on a high shelf, left hand then right. Take your time. | 45 | Gentle: reach forward at chest height. |
| Harbour Walk | Walk to the farthest window you have, look out, walk back. | 90 | Seated: march your feet and look at something far away. |
| Tide Heels | Rise onto your toes as the tide comes in, sink as it goes out. Hold a chair if you like. | 45 | Seated: lift heels, then toes. |
| Pebble Paws | Open your hands wide, close them round a pebble, open again. | 30 | Gentle: one finger at a time to the thumb. |
| Barnacle Unstick | Roll your shoulders up, back and down, slowly, five times. | 30 | Gentle: small circles, or just let them drop. |
| Kitchen Current | Dance to whatever is in your head until the time is up. | 60 | Seated: upper half only. Eyebrows count. |

---

## 7. Rewards, notifications, activity-feed moments, stats

| Moment | Shells, Pearls | Detail |
|---|---|---|
| A counted focus or rest session | care Shells and Warmth from the Cove kit only | Focus and rest go through the same call and the same rates. |
| A finished blanket | 10 Shells | `rewards.grant({ feature: 'pet-loom', reason: 'Finished a blanket', shells: 10, key: 'loom:b<n>' })`, once per Raft |
| The blanket item | `blanket-loom`, owned by the Raft | 4.6 |

No Pearl in v1: the domain overview's list of Pearl sources does not include the loom, and this spec does not extend it.

**Notifications.** Only one: the phone that finishes a blanket calls `notify.partner({ feature: 'pet-loom', kind: 'info',
title: 'A blanket is off the loom', body: 'Folded and ready for you to see.', link: link('pet-loom', '/blanket/<n>'),
key: 'loom:b<n>' })`, skipped when unpaired. Opening that blanket calls `notify.clear` with the key. Rows, sessions and
quiet spells never notify. Stage 2 adds the pass (kind `nudge`).

**Feed.** One line per blanket: `activity.post({ feature: 'pet-loom', text: 'finished a blanket on the Kelp Loom', icon:
'🧶', link, together: pair, key: 'loom:b<n>' })`, giving "You two finished a blanket on the Kelp Loom". A care entry reaches
the feed only through the Cove kit's own rules.

**Stats.** `stats.record('pet-loom', { result: 'done', mode: 'blanket', key: 'loom:b<n>' })` from `settle` on both phones,
so the per-member numbers record a shared moment and never who wove more. Minutes, rows and rests are not recorded as
stats. The chest count is derived from `pet-loom.blankets`.

---

## 8. Juice and delight

- **Weaving loop**: the shuttle crosses every 4 s, the cloth edge dips by 1 px, the otter's eyes follow it. Transforms
  only; paused when the page is hidden.
- **A row lands**: the row tightens down with a 250 ms settle and its motif blooms from the shuttle outwards;
  `haptics.light()`. With the row chime on, one soft wooden note; the 24 row positions climb and fall over a pentatonic
  scale, so row 12 is the top of the tune.
- **Your partner's row arrives while you watch**: it slides in with a tiny glint and no caption.
- **Row 12**: a thin gold thread runs across once. That is all.
- **Otter cameos** during focus, one every 6 to 9 min, seeded by `sid`: sips from a mug, holds the cloth up to check it,
  gets a paw tangled and frees it, dozes for two seconds. Never more than one between rows and never a request for
  attention.
- **End of focus**: `calmCue('done')` if the end chime is on, `haptics.success()`. No confetti: people are working.
- **Unfolding** (4 s): the folded bundle drops with a soft thump, unfolds in three beats, both otters pop up holding its
  corners (one otter when unpaired), the stitched names and date draw themselves, `celebrate('shells')`, one line from the
  pool. If the phones are in the same room, both can do it: each partner gets their own unfolding.
- **Paws Up** has no particles and no sound but its closing cue.

---

## 9. Accessibility and settings

- **Reduced motion**: static otter and cloth, rows fade in, the ceremony is a cross-fade under one second, no cameos.
- **Screen readers**: the scene is one image labelled, for example, "Your otter at the loom. 9 of 24 rows woven." The cloth
  sheet describes finished rows in words ("Rows 1 and 2, coral with cream waves"), using the nearest `MEMBER_COLORS` name.
  A new row is announced politely at most once per five minutes; the remaining time is readable on demand but never
  announced by itself. Pausing and finishing move focus to the new primary button.
- **Never colour alone**: the row count is always text; rows differ by motif as well as colour; the badge dot has the
  accessible name "One blanket to unfold".
- Targets at least 44 px, main actions in the thumb zone, text to 200% with no horizontal scroll at 360 px (the scene
  shrinks to 200 px high below 640 px of screen height).
- Semantic tokens for all interface colour in both themes. Raw hex appears only inside the cloth art, outlined with
  `ink` at 15% so that cream reads on light and dark.
- Every sound has a visible counterpart and obeys the device preferences for sound, music and haptics.
- Settings are listed in 3.7. Stage 2: "Seated only" is a remembered first-class choice, not a fallback.

---

## 10. Acceptance checklist

1. A new Raft sees an empty frame strung in both colours, "0 of 24 rows", and can start a 25 min session in one tap;
   nothing starts by itself from any deep link.
2. Every row of the table in 4.2 holds in unit tests; `rowsDue` never decreases as `elapsedSec` grows.
3. A 10 min session with a 7 min pause in the middle produces exactly 2 rows and one `focus` care entry of 10 minutes.
4. Hiding the page 1 min into a 25 min session and returning 40 min later shows a finished session with exactly 5 rows.
5. "Wrap up here" at 7 min leaves 1 row and 120 s on the shuttle; a following 5 min session adds 1 row and leaves 120 s.
6. Stopping at 20 s logs nothing, adds nothing, leaves the shuttle unchanged and shows no Done state.
7. Reloading at 11 min and reopening the loom keeps exactly 2 rows, logs one care entry and shows "Kept your earlier
   weaving."; a second reload changes nothing. Navigating to another feature gives the same result without the toast.
8. `blanketPattern` is identical for the same seed, satisfies 4.8 for 500 seeds, is mirrored, and round-trips through
   `encodePattern` and `decodePattern`; malformed strings decode to `null`.
9. With 23 rows on the loom, both phones adding a row at the same moment produce exactly one finished blanket, one item,
   one 10-Shell grant, one feed line, and one row on the next blanket.
10. With 23 rows and the phone offline, completing two rows shows the full cloth and the "keeps until you are online"
    line; on reconnect the blanket finishes and one row remains.
11. If the finishing phone is closed immediately after the batch, opening the loom on the other phone delivers the item
    and the Shells exactly once.
12. Each partner gets the unfolding once per device; naming a blanket on one phone updates the other phone's chest and the
    item's `meta.name`.
13. Paws Up for 1 min logs one `rest` entry, adds no row, and, when started during a focus session, leaves that session
    paused with its elapsed time intact.
14. `/?mode=focus&item=X&from=<encoded path>` logs with `refId` X and "Done" opens the `from` path; when X is already
    ticked today the entry is still logged once, without `refId`; an external `from` is ignored.
15. No screen, label, tooltip or accessible name reveals who wove a row or when; the partner's inbox and feed do not change
    after a session at the default share level.
16. Taking back a care entry leaves the rows in place.
17. During Low Tide the rest card is first and 10 min is preselected; no copy refers to it.
18. **Two phones** (`e2e.play.mjs`): A and B open the loom in fast mode with 20 seeded rows. A weaves 10 min (2 rows); B,
    without reloading, sees "22 of 24 rows". Both then weave 10 min at once: exactly one blanket finishes, both Done states
    offer "Unfold it", both unfold it, B names it and A sees the name; the loom shows "2 of 24 rows" on both. A does Paws Up;
    B's screen shows no trace of it. Screenshots at each step are looked at.
19. Unpaired: focus, finish, unfold and name all work; no text mentions a partner or "the two of you".
20. `node scripts/check.mjs pet-loom` is clean; both themes at 360 px have no horizontal scroll; no console errors; a test
    scans every content string for the banned words.

---

## 11. Build notes

### 11.1 Size and files

Size M: v1 about 1,300 to 1,500 lines including tests.

```
src/features/pet-loom/
  feature.ts            id 'pet-loom', title 'Kelp Loom', tagline 'Focus, and a blanket grows.', icon '🧶', shelf 'calm',
                        models ['coop'], minutes [1, 90], soloPlay 'full', offlineSolo true, needsPartner false,
                        tags ['focus', 'rest', 'timer', 'cozy'], quickActions: Weave (/?mode=focus), Paws Up (/?mode=paws)
  App.tsx               sessions, recovery, finish and settle effects, useCovePresence(), route switch
  types.ts  constants.ts
  logic/rows.ts         rowsDue, carryAfter, rowsPreview, rowId                                  + rows.test.ts
  logic/pattern.ts      seed, generator, encode, decode                                          + pattern.test.ts
  logic/yarn.ts         mix, yarnsFor, nearestColourName                                         + yarn.test.ts
  logic/blanket.ts      openNumber, rowsOnLoom, planFinish, buildBlanket, metaFor, toSettle      + blanket.test.ts
  logic/entry.ts        resolveEntry, parseFrom, snapping                                        + entry.test.ts
  store.ts              hooks, finishFocus, finishIfReady, settle, nameBlanket, preferences
  query.ts              the one seam for reading the query string (11.3)
  content/lines.ts  names.ts  content.test.ts
  ui/LoomFrame.tsx  BlanketArt.tsx  LengthPicker.tsx  SettingsSheet.tsx
  screens/Home.tsx  Focus.tsx  Paws.tsx  Chest.tsx  Blanket.tsx
  e2e.play.mjs  README.md
```

Build order: `logic/` with tests, `BlanketArt`, focus with rows, finish and settle, unfolding, Paws Up, chest. If time runs
short, cut cameos, then name suggestions, then the chest's paging. Do not cut 4.5 or 4.6.

Both the SDK and the calm kit export a `useSession`; import the kit's as `useCalmSession`.

### 11.2 Pure logic that needs unit tests

- Accrual: the 4.2 table; feeding a simulated tick sequence with a pause and a one-hour gap writes each row id once.
- Patterns: determinism, constraints, mirror, fallback half is valid, encode and decode, double-row replacement [stage 2].
- Blankets: `planFinish` with 23, 24, 25 and 49 rows, unconfirmed rows, and rows already listed in a finished blanket; two
  phones planning from differently ordered inputs choose the same 24 ids; `openNumber` with 'b9' and 'b10'.
- `toSettle`: fresh device, 14-day window, partial progress. `metaFor` has at most eight keys, all strings within limits.
- Yarns: unpaired, identical colours, bad hex. Entry: every row of the parameter table, rejected `from` values.

Pass time and ids in; no pure function reads a clock.

### 11.3 Seams and requests

1. **Query strings.** `useNav()` has no accessor for them and features may not read `window.location` or wouter. If the
   platform has gained one by build time, use it. Otherwise file `docs/requests/pet-loom--nav-query.md` proposing
   `nav.query`, and until it lands let `query.ts`, and no other file, wrap wouter's `useSearch` (as `pet-journal` does).
2. **Item art.** `ItemArt` for `blanket-loom` currently draws a pattern of its own from `meta.seed`, so a blanket in the
   Holt or the Market satchel would not look like the one that was woven. File
   `docs/requests/pet-loom--blanket-art.md` asking the goods kit to draw from `meta.a`, `meta.b` and `meta.p` when present
   (format in 4.8) and to list these keys, plus `by`, in its blanket convention. Until then the loom's own screens use
   `BlanketArt`, and the mismatch elsewhere is noted in the README. Grant the full `meta` from day one so that early
   blankets become correct as soon as the kit changes.
3. **Kits.** `logCare`, `grantItem` and `setMeta` are built now. If a call still differs, the kit wins; adapt in `store.ts`
   only and never add stubs inside a kit's folder.
4. **Ripples** [stage 2]. The Cove kit has personal ripples for `focus` and `movement` pointing here, but no shared ripple
   and no event for a passed splash. File `docs/requests/pet-loom--splash-ripple.md` proposing the event `splash-passed`.
   Until Splash Breaks exist, the movement ripple's hint leads to a loom without movement cards; mention it there.
5. **Paws Up exists twice.** `pet-calm` plans a guided 60 s Paws Up in its own stage 2. This module's version is a plain
   timer. When that stage is built, one of the two owners should turn theirs into a link.

### 11.4 Fast mode for tests

In development builds only (`import.meta.env.DEV`), `fast=1` makes one minute last one second (row 5 s, counted after 1 s,
planned lengths divided by 60), and `rows=<0..23>` writes that many rows with ids `dev-<nn>.01` if the loom is empty.
Both are ignored in production, and unit tests cover the real constants.

### 11.5 Risks

- **Double counting** from unmount, reload and StrictMode. The defences are deterministic row ids, `written`, the `sid`
  guard and the single-use leftover; test them together (acceptance 7).
- **Consuming a row twice.** Only confirmed rows are consumed, in the same atomic batch that creates the blanket, and
  finished `rowIds` are filtered out when reading.
- **A long session on a locked phone** relies on timestamps, not timers. Test with a real background gap, not only fast mode.
- **Leaking effort.** "Who did more" is easy to add by accident, for example with an avatar on a row. Review against
  section 2 before finishing.
- **Battery.** At most one animated element group during focus; no `requestAnimationFrame` loop when CSS will do.

### 11.6 v1 and later

**v1**: focus with presets and custom length, pause, recovery, shuttle carry, shared rows, finishing and settling, six
motifs, unfolding and naming, chest, Paws Up, settings, Forage launches, one notification and one feed line.

**Later, in this order**: Splash deck and passing with pins; side by side and double weave; Nap Float; more motifs under a
new pattern version; sit-break chime; choosing between two warps when a new blanket starts.

---

## Changes

- Care entries no longer pass `share`; the Cove kit applies the stored default. The label is always passed, except with
  `item` (4.7).
- The interim for reading the query string is fixed: `query.ts` wraps wouter's `useSearch` (11.3).
