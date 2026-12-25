# Holdfast Garden (`pet-holdfasts`)

Kind: feature · Size: M · Priority 2 · Wave 2
Depends on: `pet-otter-kit`, `pet-cove-kit`, `pet-world-kit` (plus the platform, `@/core/*`)
Route: `/f/pet-holdfasts` · Collections owned: `pet-holdfasts.stalks`, `pet-holdfasts.me` (private), later `pet-holdfasts.suggestions`

Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/pet/_overview.md`. Where this spec and the
`pet-cove-kit` spec disagree about a kit call, or about how "due", "rhythm" or side-by-side entries work, the kit
spec wins. Section 11.4 lists every kit behaviour this module relies on; section 12 what changed since the first draft.

Numbers here are starting values for tuning; every one lives in `logic/constants.ts`. Nothing in this module is
medical or therapeutic advice. Every template, resident and line of copy is original to Otter Half.

---

## 1. Summary and fantasy

Under the Float, on the seabed, is a garden. Each thing the two of you decide to grow together (a walk on
Saturdays, a meal with the phones face down, stretching before bed, watering the plants) is planted as a
**holdfast**, and every time it happens in real life its kelp stalk climbs a little further towards the light.
Tend it the same day and a bulb lantern lights on the stalk. Reach the surface and the stalk joins the canopy,
the Float gets wider, and a small creature moves in.

For two people the point is the direction of travel. A stalk only ever goes up. Your half grows it whether or
not your partner takes part; their half grows it too; a stalk nobody has tended for a month has simply paused
and is exactly as tall as you left it. There is no shared penalty, no split shown, and no screen that says who
did less. The garden is a slow, visible record of "we kept doing this".

---

## 2. Modes and two-player model

**Shared state, additive, asynchronous.** No turns, no realtime channel, no live session. Everything is synced
documents. Completions are care entries in the kit's care log; this module owns the screens, the stalk
checkpoints and (later) suggestions.

### 2.1 The three ways to grow a holdfast

User-facing names are in bold; the kit's `CareItemMode` is in code.

| | **Twin** (`parallel`) | **Either of us** (`either`) | **Side by side** (`side-by-side`) |
|---|---|---|---|
| Idea | Same theme, each at our own size | One of us does it and it is done | Done physically (or on a call) together |
| Example | Stretch before bed | Water the plants | A phone-free meal |
| Who ticks | Each partner, separately | Whoever did it | Either marks it; the other may add a paw |
| My own settings | My tiny version and my times a day (`per[me]`) | none (one shared tiny version) | none (one shared tiny version) |
| Growth | 1 span per partner per local day | 1 span per local day it was done | 2 spans per session: 1 at the mark, 1 when confirmed |
| Lantern | Lights when both tended it on the same day key | none | Lights when the session is confirmed (paw, or by itself after 24 h) |
| Never waits | My span lands the moment I tick | Done the moment either ticks | The mark stands alone; the second span arrives within 24 h at the latest |
| Canopy bonus | 1 Pearl, once both have grown it at least once | Shells | Shells |

### 2.2 What each partner sees

| Moment | On my phone (I acted) | On my partner's phone |
|---|---|---|
| I plant a holdfast | The nub appears on the seabed; I am on it at once | One inbox item and a join card for 7 days: "Miso planted *Stretch before bed*. Join in at your own size?" The stalk is in their garden either way |
| Partner has not joined | Nothing. No "waiting for", no badge | A "Join in" button on that bed row, for as long as they like |
| I tick a Twin | Stalk grows one span, `CareToast` | Stalk is one span taller next time they look; my small avatar on their row (a present). My tiny version, my times a day and whether I used the tiny version are never shown |
| Both tick a Twin the same day | Lantern lights, on whichever phone is open | The same lantern, lit when they next open the garden ("Since you were here") |
| I tick an Either | Stalk grows; row reads done | Row reads done with my avatar; they cannot tick it again today |
| I mark a Side by side | Stalk grows one span; a half-lit bulb at the tip; "Marked. Pip can add a paw, or it settles by itself tomorrow." | A paw card at the top of the garden and, if they have joined this one, the kit's nudge: "Did *A wander* together? Add your paw." |
| Partner adds their paw | Bulb lights fully, second span | Their own Warmth and toast (kit), bulb lights, second span |
| Nobody adds a paw for 24 h | Bulb lights, second span, no message | The paw card is gone; lantern lit; no message, no trace of a request |
| A stalk reaches the canopy | Canopy moment, reward, (later) a resident moves in | The same moment once, when they next open the garden |
| A stalk is left alone | It stays as tall as it was | The same |

Rules that hold everywhere:

- **Presents, never gaps.** No surface shows a per-partner count, a split, a "last tended by", or a day marked as
  not done. History draws days the stalk grew and days a lantern lit; everything else is bare cord.
- **"We" only.** Stalk detail shows one rhythm, one total, one lantern count.
- **Nothing shrinks.** Spans, lanterns, canopy, residents and Float width only ever rise. (The one exception is
  the kit's own 10-minute undo of a tick, which removes the span that tick just added; see 4.3.)
- **A partner can offer, never assign.** Planting adds the holdfast to my list only. Joining is the partner's
  free choice and can be undone ("Step back") at any time.

### 2.3 Partner away, offline or not paired

- **Away or busy.** Every action completes alone. Twin spans, Either ticks and Side-by-side marks all grow the
  stalk at once. Nothing on the screen counts down except the invisible 24 h after a mark.
- **I am offline.** Planting, joining, ticking, marking and editing are plain optimistic writes and work with no
  signal. The scene is drawn from a pure fold over the local cache (4.3), so growth and lanterns show at once.
  Checkpoints, canopy rewards and resident move-in need the server and happen quietly on reconnect.
- **Partner is offline.** Their ticks arrive when they reconnect; a same-day lantern lights then, whatever the
  delay, because it is decided by day keys, not by arrival time.
- **Not paired yet** (`usePartner() === null`). The garden works for one: plant, tick, grow, reach the canopy.
  The mode picker still offers all three with one helper line: "Lanterns can light here once your partner
  joins the Raft." Invitations and Cheers show `PartnerGate`.
- **Low Tide (mine).** The bed list folds to one card ("Resting. The garden keeps.") with "Show the beds
  anyway"; the scene stays. Stalks pause. **Low Tide (partner's, visible):** later, see 4.9.

### 2.4 Presence

The root component calls `useCovePresence()`. The module sets no other presence state and uses no channel.

---

## 3. Screens and flows

Routes (all restorable from the URL):

| Path | Screen | Scope |
|---|---|---|
| `/` | The garden. `/?item=<itemId>` replaces to `/stalk/<itemId>`; `/?planted=<itemId>` plays the planting moment once | v1 |
| `/plant` | Template gallery | v1 |
| `/plant/new?t=<templateId>` | Holdfast editor (new). Also accepts `title`, `icon`, `mode` for prefill | v1 |
| `/stalk/:itemId` | Stalk detail | v1 |
| `/stalk/:itemId/edit` | Holdfast editor (edit) | v1 |
| `/residents` | Residents | later |
| `/invites`, `/invites/new` | Invitations | later |
| `/cheers`, `/cheers?item=<itemId>` | Finish-line cheers | later |

Menu entries for "later" screens are hidden until they ship.

### 3.1 The garden (`/`)

Purpose: see everything we are growing at a glance, and tend it with one thumb.

Layout, top to bottom, inside `Screen title="Holdfast Garden" tone="cove"`:

1. **Scene** (`GardenScene`), full width, height `clamp(0.56 × viewport height, 340, 520)` px. Drawn in SVG
   (4.7): a strip of surface at the top with both otters floating (`OtterPair scene="float" size={64}`) on a
   canopy mat whose width grows with every canopy stalk; a water column with slow light shafts; the seabed
   with one holdfast per live stalk. Each stalk is a button (44 px wide hit column) that opens its detail.
   Time-of-day tint, tide and moon come from `useCoveClock(settings.hemisphere)`; lanterns glow brighter at
   dusk and night.
2. **Since you were here** (only when something new, 4.8): up to two moment cards in sequence, for example
   "A lantern lit on *Stretch before bed*." Tap or 5 s dismisses.
3. **Paw cards**: one per Side-by-side session my partner marked in the last 24 h that I have not answered:
   their `OtterAvatar`, "Pip marked *A wander* as done together.", primary button "Add your paw". No dismiss
   button and no timer text; the card leaves by itself.
4. **Join cards**: one per holdfast my partner planted in the last 7 days that I have not joined or set aside:
   "Pip planted *Stretch before bed*. Join in at your own size?" Buttons "Join in" and "Not now".
5. **The beds**: one `BedRow` per live holdfast (3.6). Order: awaiting my paw, due today and not done, other
   not done, done today; ties by item id.
6. Footer (sticky, thumb zone): `Button variant="primary" block` "Plant a holdfast". Header overflow `Menu`:
   Gone to seed (later), Residents (later), Invitations (later), Cheers (later).

Interactions: tap a stalk or a row body → detail. Tap a row's shell → tick (3.6). Pull down on the page →
`settle()` then one checkpoint pass (4.4).

States:

- **Empty** (no live holdfast): the scene shows bare seabed and Barnaby (`NeighbourArt id="barnaby"
  pose="wave"`, with `neighbourLine('barnaby', 'greet', raftId)` in a speech bubble; if the neighbour is not in
  `NEIGHBOURS` the bubble is unsigned). Below: `EmptyState` title "Bare seabed, good light." body "Plant
  something the two of you would like more of. It only ever grows." action "Plant a holdfast", plus three
  quick-start chips (templates `move-stretch`, `table-phone-free`, `home-plants`).
- **Loading**: everything renders from the local cache at once. If the kit's item list is still loading, the
  scene shows the seabed only and the beds show three `Skeleton` rows. No spinner.
- **Error**: a failed tick shows the kit's wording via `toast` ("That one is already done for today.") and
  leaves the row unchanged. A failed checkpoint is silent and retried.
- **Resting**: see 2.3.
- **Full** (12 live holdfasts): the footer button stays; tapping it opens a `Dialog`: "The seabed here is
  planted edge to edge. Let one go to seed to make room." (button "Okay").

### 3.2 Plant a holdfast: gallery (`/plant`)

Purpose: get from "we could do more of…" to a planted holdfast in under a minute.

- Top card "Write our own" → `/plant/new`.
- `Chip` row of eight groups (6.1) plus a toggle chip "Works apart" (filters to templates with `far: true`).
- Template cards, two columns: icon, title, one-line blurb, a small mode glyph with its word. Tap →
  `/plant/new?t=<id>`.
- Templates whose title matches a live holdfast (case-insensitive) show a small "growing" leaf and still open
  the editor (duplicates are allowed).

Empty filter result: "Nothing in this corner yet. Write your own?" with the "Write our own" button.

### 3.3 Holdfast editor (`/plant/new`, `/stalk/:itemId/edit`)

One scrolling form, prefilled from the template (or blank):

| Field | Control | Rules |
|---|---|---|
| Icon | `EmojiPicker` | one emoji; default 🌱 |
| Title | `TextField` | 1–60 characters, trimmed |
| How we do it | `SegmentedControl` Twin / Either of us / Side by side, with one helper line under it | Locked when editing: "This is part of how this one grows. To change it, plant a new one." |
| When | `Select`: Every day · Certain days · A few times a week · Every few days · Whenever | Certain days → seven weekday `Chip`s (at least one) → `weekdays`. A few times a week → `Stepper` 1–6 → `times-per-week`. Every few days → `Stepper` 2–30 → `every-n-days`. Whenever → `anytime`. `once` is not offered (one-off shared tasks belong in Together's lists) |
| Part of day | `Chip`s Any / Morning / Afternoon / Evening | `schedule.part`, default `any` |
| Tiny version | `TextField`, ≤ 80 characters, placeholder from the template | Twin: label "My tiny version", saved to `per[me].tiny`. Either and Side by side: label "Our tiny version", saved to `item.tiny` |
| My times a day | `Stepper` 1–6 | Twin only → `per[me].perDay`; default 1 |

Helper lines for the mode control: Twin "Same idea, each at our own size. Tend it the same day and a lantern
lights." · Either "One of us does it and it is done." · Side by side "For things done together. One marks it,
the other can add a paw."

Under the form, a live preview line: "About six weeks of a steady rhythm to reach the canopy." (computed from
`canopySpans`, 4.2: `weeks = ceil(goal / spansPerWeek)`, worded "about a month" below 5 weeks, "about N weeks"
to 12, "a few months" above).

Footer: "Plant it" (new) or "Save" (edit). Disabled until the title is valid.

On **Plant it**:

1. `item = await saveCareItem({ owner: 'raft', mode, module: 'pet-holdfasts', title, icon, kind, schedule, tiny?, share: 'full', per: mode === 'parallel' ? { [me.id]: { tiny, perDay } } : undefined })`.
   `kind` comes from the template; for "Write our own" it is `ritual` for Side by side and `goal` otherwise.
2. `db.set('pet-holdfasts.stalks', item.id, initialStalk(item, me.id, now(), day.today(), templateId))` (plain write).
3. If paired: `notify.partner({ feature: 'pet-holdfasts', kind: 'info', title: '<my otter> planted a holdfast: <title>', body: 'Join in at your own size, if you like.', link: link('pet-holdfasts', '/stalk/' + item.id), key: 'pet-holdfasts:planted:' + item.id })`.
4. `nav.go('/?planted=' + item.id, { replace: true })`.

The partner's phone calls `notify.clear('pet-holdfasts:planted:' + id)` when they join, set the card aside or open that
stalk, and `notify.clear('pet-holdfasts:joined:' + …)` works the same way on the planter's phone when the stalk is opened.

On **Save** (edit): `saveCareItem` with the same id. Title, icon, schedule and part are shared fields (either
joined partner may edit; last write wins). The canopy goal does not change when the schedule is edited.

Errors: `CoveError('invalid')` → toast "That did not take. Check the title and try once more."; when the title is fine
the cause is the kit's limit of 40 things on one person's list: "Your list is as full as it gets. Put one thing away
and plant this after." The same line serves a refused "Join in". Twelve live
holdfasts → the dialog in 3.1 instead of the form.

### 3.4 Stalk detail (`/stalk/:itemId`)

Purpose: the story of one holdfast, in "we" terms, and its controls.

1. **Portrait**: the single stalk drawn large (200 px tall) with its lanterns, the seabed and, at canopy, its
   fronds on the surface. Text under it by stage (6.4), for example "About halfway to the light."
2. **Title row**: icon, title, mode chip, schedule sentence ("A few times a week, evenings").
3. **Action**: the same tick control as the bed row, full width. For a partner who has not joined: "Join in".
   While a session I marked is open: "Marked. Pip can add a paw, or it settles by itself tomorrow."
4. **Our rhythm**: one label. For Either and Side by side take the kit's `useRhythm(itemId, 28).label`; for a Twin
   that hook covers only my own half, so call the pure `rhythm(entries, item, day.today(), undefined, { viewer: me.id })`
   with both partners' entries (a done day is a day either of us tended it) and name the score as the kit does: below
   0.2 "just starting", below 0.5 "finding its feet", below 0.8 "steady", else "second nature". Then a 28-bead string
   from this module's `historyBeads` (4.5), for the last 28 days: lantern bead (a lantern lit that day), kelp bead (the stalk grew), blanket knot (a rest day
   of mine), bare cord (anything else). Accessible summary: "Grew on 11 of the last 28 days. 5 lanterns."
   No avatars, no names, no colours per partner.
5. **We totals**: "Grown 23 spans since 3 March" · "9 lanterns" · at canopy "In the canopy since 14 April" and
   "2 extra fronds".
6. **My size** (Twin, joined): my tiny version and my times a day, editable inline. The partner's are never shown.
7. **More**: Edit holdfast · then one of two, never both: **Step back** (`leaveCareItem`) while my partner is on it
   too, or **Let it go to seed** (`archiveCareItem`, after `confirmDialog`: "Let *<title>* go to seed? What it grew
   stays grown.") when I am the only one on it · later: Leave a cheer.

States: unknown id → `EmptyState` "That holdfast is not here." with a button to the garden. Archived →
read-only portrait and totals with the line "Gone to seed. What it grew stays grown." Loading → cached render.

### 3.5 Join sheet

Opened by "Join in" (join card, bed row or detail). A `Sheet`:

- Twin: "Your size" → tiny version `TextField` (placeholder from the template if any) and times a day
  `Stepper`. Button "Join in".
- Either and Side by side: one line explaining the mode and the button "Join in".

On confirm: `await joinCareItem(id)`; for Twin then `saveCareItem({ ...item, per: { ...item.per, [me.id]: { tiny, perDay } } })`;
`notify.partner({ feature: 'pet-holdfasts', kind: 'info', title: '<my otter> joined in on <title>', link, key: 'pet-holdfasts:joined:' + id + ':' + me.id })`.
"Not now" on a join card stores the id in `useMySetting('pet-holdfasts.setAside', [])` and removes the card;
nothing is written to any shared document.

### 3.6 `BedRow` (shared by the garden and detail)

Icon, title, mode glyph with its word, my tiny text in small type, and one 44 px control on the right:

| State | Control | Action |
|---|---|---|
| I have not joined | `Button size="sm"` "Join in" | Join sheet |
| Twin or Either, not done by me / not done today | empty shell | Tap: `completeCareItem(id)`. Long-press 450 ms, or the small "tiny" chip under the title: `completeCareItem(id, { tiny: true })`. Twin with times a day above 1 shows pips for my own count |
| Twin, done by me | filled shell, "Undo" text button for 10 minutes | `undoCare(entryId)`. My partner's small avatar sits beside the shell only when `partnerDone` |
| Either, done today | filled shell and the avatar of `doneBy` | none (Undo only if it was mine) |
| Side by side, nothing today | two-paw button "We did it" | `completeCareItem(id)` (the kit marks it `together`) |
| Side by side, I marked | half-lit bulb, "Marked" | Undo for 10 minutes |
| Side by side, partner marked, open | primary "Add your paw" | if not joined, `joinCareItem(id)` first; then `completeCareItem(id)` (the kit adds `confirms`) |
| Side by side, confirmed or stood | lit bulb | none |

Every completion calls `show(result)` from `useCareToast()`; the scene animates that stalk (8). All gestures
have a visible equivalent (the "tiny" chip), so nothing is gesture-only.

### 3.7 Residents (`/residents`) — later

A two-column grid of twelve cards. Moved-in residents show `ResidentArt`, name, species, blurb and "Moved in
with *<title>*, 14 April". The rest are soft silhouettes with the line "Someone will like it here." Header:
"4 neighbours have moved in." Tapping a resident in the garden scene opens the same card as a popover.
Empty: "Nobody yet. The first stalk to reach the light brings company."

### 3.8 Invitations (`/invites`) — later

Two tabs. **For me**: open suggestions from my partner, newest first; each card has the icon, title, optional
note in quotes, and buttons by kind: goal → "Add to my Forage" (opens
`link('pet-goals', '/new?title=&icon=&tiny=&kind=&idea=')` prefilled) and "Not for me"; favourite → "Try it"
(follows `launch`, or the Forage prefill when there is none) and "Not for me". **From me**: what I sent in
the last 7 days with the line "Out on the water." and nothing else; then it is gone. Compose (`/invites/new`):
kind, title, icon, optional tiny version, optional note (≤ 140), or "Pick one of mine" which lists my own
`mine-flagged`/shared items and this module's templates. Empty: "Nothing waiting. Offer something you love?"

### 3.9 Finish-line cheers (`/cheers`) — later

Lists the goals my partner has chosen to show me (their `mine-flagged` items at `full`, and holdfasts we both
hold). Three slots at the top ("2 of your 3 cheers are waiting at a finish line"). Tap a goal → composer:
`TextArea` 1–140 characters, eight one-tap starters from the kit's copy, "Leave it at the finish line".
A waiting cheer shows only to me, with "Take it back". Empty: "Nothing on show right now. Cheers wait for
goals your partner chooses to show you."

---

## 4. Rules and mechanics

### 4.1 Limits and constants

| Constant | Value |
|---|---|
| `MAX_LIVE` | 12 live (unarchived) holdfasts per Raft |
| `SETTLE_MS` | 660 000 (the kit's 10-minute undo plus one minute) |
| `PAW_WINDOW_MS` | 86 400 000 (24 h) |
| `INVITE_MS` | 604 800 000 (7 days) |
| `RING` | 14 (remembered recent day keys per member, and lit days) |
| Canopy goal | `clamp(round(occ × pf × 6), 8, 60)` spans, see 4.2 |

A holdfast is a `CareItem` with `owner: 'raft'` and `module: 'pet-holdfasts'`. Raft-owned items with any other
`module` are ignored by this feature.

### 4.2 Canopy goal (pure: `canopySpans(schedule, mode)`)

`occ` (expected occasions per week): `daily` 7 · `weekdays` `weekdays.length` · `times-per-week` `times` ·
`every-n-days` `7 / n` · `anytime` 2 · `once` 2.
`pf` (spans per occasion when both take part): `parallel` 2 · `side-by-side` 2 · `either` 1.

`goal = clamp(round(occ × pf × 6), 8, 60)`. It is computed once at planting, stored in the stalk document and
never changed, so the finish line cannot move.

Reference values (unit tests): daily Twin 60 · daily Either 42 · weekdays Mon–Fri Twin 60 · three times a week
Twin 36 · once a week Side by side 12 · every 14 days Side by side 8 (6 clamped up) · whenever Twin 24 ·
whenever Either 12 · every 2 days Either 21.

`spansPerWeek = occ × pf` drives the preview sentence in the editor. With both partners steady, a daily Twin
reaches the canopy in about 30 days (60 if one tends it alone); a weekly Side by side in 6 sessions.

### 4.3 Growth (pure: `foldEntries`)

The stalk document is a **checkpoint**. What the screen shows is always
`foldEntries({ stalk: checkpoint, entries: cached care entries, cutoff: Infinity, now })`, so a tick is visible
the instant the kit writes it, on either phone, online or not.

```ts
export interface FoldInput {
  stalk: StalkDoc;
  entries: CareEntry[];        // any order, any item; the function filters and sorts
  members: MemberId[];         // 1 or 2 ids
  cutoff: ServerTime;          // fold only entries with at <= cutoff
  now: ServerTime;             // for the 24 h rule
  restDays?: Record<MemberId, ReadonlySet<LocalDay>>;   // later (4.9); default none
}
export type GrowthEvent =
  | { t: 'span'; by: MemberId; day: LocalDay; entryId: string }
  | { t: 'lantern'; n: number; day: LocalDay; via: 'pair' | 'paw' | 'stood' | 'rest' }
  | { t: 'canopy' }
  | { t: 'frond'; n: number };
export function foldEntries(i: FoldInput): { stalk: StalkDoc; events: GrowthEvent[] };   // never mutates its input
```

Candidates: entries with `refId === stalk.itemId`, `at <= cutoff`, and `id > stalk.through[by]` (string
compare; ids from `newId()` sort by time; a missing watermark means all). Process them in ascending `id`.
For each entry `e` with `m = e.by`, `D = e.day`, `o` = the other member (if any): set `through[m] = e.id`,
then by mode:

**Twin (`parallel`)**

1. If `D` is in `recent[m]` → nothing (extra ticks the same day add no height).
2. Else `spans += 1`; `took[m] = true`; push `D` onto `recent[m]` (keep the newest 14); emit `span`.
3. Then, if `D` is not in `lit`: if `D` is in `recent[o]` → `lanterns += 1`, push `D` onto `lit` (newest 14),
   emit `lantern via 'pair'`; else if `restDays[o]` has `D` → the same with `via 'rest'`.

**Either of us (`either`)**

1. If `D` is in `recent[m]` or in `recent[o]` → nothing.
2. Else `spans += 1`; `took[m] = true`; push `D` onto `recent[m]`; emit `span`. No lanterns.

**Side by side (`side-by-side`)**; only entries with `together === true` count:

1. `e.confirms` is set: `took[m] = true`; if a session with that `entryId` is in `open` → remove it, `spans += 1`,
   `lanterns += 1`, push `D` onto `lit`, emit `span` and `lantern via 'paw'`. Otherwise nothing more (it already stood).
2. No `confirms`, and `open` holds a session by `o` with `day === D` or `e.at - session.at < PAW_WINDOW_MS`
   (both marked the same occasion without seeing each other): treat `e` as the paw for the oldest such session,
   exactly as in step 1.
3. Otherwise a new session: `spans += 1`; `took[m] = true`; push `{ entryId: e.id, by: m, at: e.at, day: D }`
   onto `open`; emit `span`.

After the loop, **the 24 h rule**: every session in `open` with `session.at + PAW_WINDOW_MS <= now` is removed
and stands by itself: `spans += 1`, `lanterns += 1`, emit `lantern via 'stood'`. The boundary is inclusive:
at exactly 24 h it has stood; one millisecond earlier it is open.

Finally: if `canopyAt` is unset and `spans >= goal` → `canopyAt = now`, emit `canopy`. Then
`fronds' = floor(max(0, spans - goal) / goal)`; for each step above the stored `fronds` emit `frond`.
Set `throughDay` to the earliest `day` among the last folded entry of each member (or `plantedDay`).

Properties the tests pin down:

- **Idempotent**: folding the result again with the same entries changes nothing and emits nothing.
- **Order-free lanterns**: for a Twin, the two first-of-day entries of a day light exactly one lantern whether
  they are folded together, mine first, or the partner's first in a later pass (offline partner).
- **Undo**: an entry removed from the cache inside the undo window simply stops being in the live tail, so the
  shown height drops by the span that tick added. A checkpoint never contains it (4.4).
- `spans`, `lanterns`, `fronds` and `took` never decrease across a fold.

Known, accepted imprecision: an entry that syncs from a second device of the *same* member after that
member's watermark has passed it is not counted; a day older than the 14 remembered day keys may be counted
twice. Both cost at most one span.

### 4.4 Checkpoints (`commitGrowth`)

Runs for each live stalk when a garden or detail screen mounts and the kit cache is ready, 2 s after the entry
list last changed, every 60 s while mounted, and when `useConnection().online` turns true. Skipped offline.

1. Locally compute `settled = foldEntries({ …, cutoff: now() - SETTLE_MS })` and
   `live = foldEntries({ stalk: settled.stalk, …, cutoff: Infinity })`.
2. If `settled` changed nothing and not (`live.stalk.spans >= goal` with `canopyAt` unset) → stop.
3. Otherwise `db.update('pet-holdfasts.stalks', itemId, cur => …)` repeating step 1 on `cur` inside the
   function (compare-and-set, retried by the SDK), with one extra rule: **the canopy is stamped at once**. If
   the live fold reaches `goal` and `cur.canopyAt` is unset, set `canopyAt = now()` on the settled result even
   though the last span has not settled. A canopy reached stays reached, including after an undo.
4. On success, run the **owed effects** below. `ConflictError` after the SDK's retries and `OfflineError` are
   swallowed; the next trigger tries again.

**Owed effects.** Rewards must survive an app that is closed between the update and the payout, so they are derived
from the document, not from the events of a pass. `paid` in the stalk document says what has been paid; pure
`owedEffects(stalk)` lists the rest: lanterns `paid.l + 1 … lanterns`, the canopy when `canopyAt && !paid.c`, fronds
`paid.f + 1 … fronds`, the Pearl when `pearlAt && !paid.p`. After every checkpoint pass, and once per mount for every
live or archived stalk with something owed, an online phone grants them one by one with the keys of section 7, posts the
feed lines, then raises `paid` with `db.update` (never lowering a field). Both phones may do this at once: the keys make
the second one a no-op. Only the partner notification for the canopy is tied to the pass that stamped `canopyAt`, so it
is sent once.

Because only compare-and-set writes change a stalk document after planting, two phones folding the same
entries at the same moment cannot double count.

The entry range the module asks the kit for is `useCareRange(from, day.today())` with
`from = max(earliest plantedDay, (min throughDay over live stalks) minus 1 day)`. That is normally inside the
two months the kit already holds; a garden nobody has opened for a long time loads older months once.

Only ids without a leading underscore are stalks: every listing of `pet-holdfasts.stalks` skips `_garden`, and any
document without a string `itemId`.

If a holdfast item exists with no stalk document and is more than 60 s old (planted on a phone that then lost the
write, or created by a future module; younger ones are simply still arriving): create it with `db.set(…, initialStalk(item, item.acceptedBy?.[0] ?? me.id, item.createdAt, day.key(item.createdAt)), { ifRev: 0 })`
and ignore `ConflictError`.

### 4.5 What is drawn (pure: `stalkView`)

```ts
export interface StalkView {
  spans: number; goal: number; lanterns: number; fronds: number;
  fraction: number;                 // 1 when canopyAt is set, else min(1, spans / goal)
  heightPct: number;                // 0.05 at 0 spans, else 0.10 + 0.90 × fraction
  stage: 'holdfast' | 'sprout' | 'frond' | 'tall' | 'canopy';
  openByMe: boolean; openByPartner: boolean;   // a Side-by-side session awaiting a paw
  pearlWaiting: boolean;            // Twin at canopy, Pearl not yet paid (4.6)
}
export function stalkView(live: StalkDoc, me: MemberId): StalkView;
```

`historyBeads(entries, mode, members, now, today, 28)` (pure) builds the beads of 3.4 straight from the care entries,
because `lit` and `recent` remember only 14 days. For each day: *lantern* when a Twin has a first-of-day entry by both
members, or a Side by side has a session of that day that was confirmed or is at least 24 h old; else *kelp* when any
entry for the item counts that day; else *knot* on a rest day of mine (`useVisibleRestDays(me.id)`); else *cord*. The
detail screen asks for the entries with `useCareRange(today - 27 days, today)`.

Stages: `holdfast` 0 spans · `sprout` fraction below 0.25 · `frond` below 0.6 · `tall` below 1 · `canopy` at 1.
`openByPartner` drives paw cards; the card is shown while the session is in `open` of the live fold, which is
exactly the 24 h window.

### 4.6 Canopy, fronds, Float width, Pearl

- **Canopy**: one-time per stalk. Effects in 7. The stalk's top lies along the surface from then on.
- **Fronds**: every further `goal` spans adds one frond to that stalk's canopy (five drawn at most; the count is
  shown in detail). A ritual kept for years keeps paying small, visible dividends.
- **Float width**: the canopy mat at the top of the scene is `(0.28 + 0.06 × min(12, canopyCount)) × W` wide,
  where `canopyCount` is the number of stalk documents with `canopyAt`, archived ones included. Letting a
  holdfast go to seed never narrows the Float.
- **Twin Pearl**: when a Twin stalk has `canopyAt` and `took` holds both members and `pearlAt` is unset, the
  checkpoint pass sets `pearlAt` and grants one Pearl (7). If only one partner has grown it so far, the Pearl
  waits in the top bulb with no expiry and drops on the other partner's first span, whenever that is. With no
  partner in the Raft there is no Pearl and no waiting bulb.

### 4.7 Scene geometry (`GardenScene`)

Coordinates in a `W × H` box (`W` = container width). Surface line at `0.14 H`; seabed line at `0.88 H`;
`depth = 0.74 H`.

- Live stalks sorted by item id. The first 6 form the front row, the rest the back row. A row of `k` stalks
  puts stalk `i` (0-based) at `x = W × (i + 1) / (k + 1)`. Back row: scale 0.8, opacity 0.7, base 14 px higher.
- Stalk height in px = `depth × heightPct` (× 0.8 in the back row). The stipe is a cubic path with a seeded
  gentle S-curve (seed = item id); blades every 28 px alternate sides; at `canopy` the top 18% bends along the
  surface and carries `1 + min(5, fronds)` fronds.
- Lanterns: `min(lanterns, 8)` bulbs evenly spaced between 20% and 95% of the grown height, alternating sides.
  A bulb is a teardrop outline with a filled inner glow, so "lit" is a shape and a brightness, not a colour.
  An open session draws one extra bulb at the tip with half its glow.
- Later: a resident sits beside its stalk at its `level` (`seabed` 0.86 H, `mid` 0.5 H, `canopy` 0.2 H), 28 px.
- Colours come from theme tokens (`cove`, `primary`, `shell`, `pearl`, `surface`) through CSS variables and
  opacity layers; no raw hex in the module.
- Performance: at most 12 stalks, 96 lantern nodes, 6 light shafts; sway is one CSS transform per stalk.

### 4.8 "Since you were here"

My private document `pet-holdfasts.me/{me.id}` holds under `seen`, per item id,
`{ l: lanterns, c?: true, f: fronds, r?: residentId }` as last shown on my devices. On garden mount, await
`db.load('pet-holdfasts.me')` first (a setting hook would return its fallback while loading and replay everything),
then compare with the live view; a stalk with no `seen` entry is recorded silently when I planted it or when the whole
document is new, and otherwise compared with zero; for each difference queue a moment
card (canopy first, then resident, then frond, then the newest lantern), play at most two, fold the rest into
one line ("…and 3 more lanterns lit."), then merge the new values (`{ private: true }`). The phone that caused a moment has already
shown it live and writes `seen` at once, so it never repeats.

### 4.9 Low Tide rescale — later

While my partner's Low Tide is on and visible to me, a Twin counts one person as complete: my first tick of
the day lights that day's lantern alone (`via 'rest'`). `foldEntries` already takes `restDays`; in v1 it is
always empty. The kit's `useVisibleRestDays(memberId)` provides the days. A hidden Low Tide never
lights a lantern, because that would reveal it.

### 4.10 Suggestions — later

- A suggestion is one shared document (5). Kinds: `goal` (an idea for the partner's own Forage) and
  `favourite` (one of my own practices, offered).
- Limits per sender: at most 3 open at a time and 1 new per local day; the compose button explains kindly
  when full ("Three ideas are out on the water already.").
- `isOpen(s, now) = now < s.at + INVITE_MS`. After that it is shown to nobody. No message, no state, no word
  for it in the UI. The sender's phone deletes its own documents 30 days after `at`.
- The receiver's choices write nothing shared. "Add to my Forage" and "Not for me" both add the id to
  `useMySetting('pet-holdfasts.handled', [])` (newest 50). The sender never learns which.
- "Try it" on a favourite opens the deep link. If, within the 7 days, one of my own care entries has
  `refId === s.refId` (or I tap "I tried it" on return), the card offers "Tell Pip you tried it?". Only that
  explicit tap sets `triedAt`, which pays the pair reward (7) and adds one twin bulb to the canopy mat.
- One `notify.partner` per suggestion on send; never a follow-up.

### 4.11 Cheers — later

Composed here, stored and revealed by the kit (`attachCheer`, kit 4.13). This module keeps my own copies in
`useMySetting('pet-holdfasts.cheers', [])` as `{ itemId, text, at }` to draw the three slots. A copy is
considered delivered when the item's owner has a visible entry for that item with `at` later than the
cheer's (oldest cheer first per item); delivered copies show "Delivered at the finish line" for one day and
then drop off. `cheerSlots(mine, partnerEntries, now)` is pure. Sending calls `noteRippleEvent('cheer-left')`.

### 4.12 Stepping back, going to seed, replanting

- **Step back** (`leaveCareItem`; offered while both of us are on it): the holdfast leaves my Today; the stalk stays in the garden for both; what
  I grew stays grown. The partner is not notified.
- **Let it go to seed** (`archiveCareItem`; offered when I am the only one on it, so nobody can put away something
  the other is still growing): the kit archives the item. The stalk leaves the scene; its document, canopy, fronds and resident stay. Later: a "Gone to seed" list with
  "Replant" (clears `archivedAt` through `saveCareItem`; the stalk returns at its old height).

### 4.13 Edge cases

- Different time zones: each entry carries its author's local day key; "same day" means the same key string.
- Two offline ticks of an Either on one day: both stand in the kit (both earn Warmth); the stalk grows one span.
- A paw created offline that syncs after the 24 h: the session already stood; the paw adds nothing more and
  takes nothing away (total 2 spans, 1 lantern either way).
- Editing the schedule mid-way: `goal` is unchanged; rhythm uses the new schedule from then on (kit).
- Both partners plant the same template at once: two holdfasts; either can be let go to seed.
- Twelve live holdfasts reached by two simultaneous plants (13 exist): allowed; the next plant is blocked.

---

## 5. Data model

Care items and completions are kit documents, written only through the kit. This module writes two
collections.

```ts
// pet-holdfasts.stalks/<itemId>            shared; created by plain set at planting, then compare-and-set only
interface StalkDoc {
  v: 1;
  itemId: string;
  mode: 'parallel' | 'either' | 'side-by-side';
  plantedBy: MemberId; plantedAt: ServerTime; plantedDay: LocalDay;
  templateId?: string;
  goal: number;                              // spans to the canopy, fixed at planting
  spans: number;                             // settled spans
  lanterns: number;
  fronds: number;
  took: Record<MemberId, true>;              // who has ever grown it; only gains keys; never rendered as a split
  through: Record<MemberId, string>;         // id of the last folded care entry per member
  throughDay: LocalDay;
  recent: Record<MemberId, LocalDay[]>;      // newest 14 day keys counted per member
  lit: LocalDay[];                           // newest 14 day keys with a lantern
  open: { entryId: string; by: MemberId; at: ServerTime; day: LocalDay }[];   // Side-by-side sessions awaiting a paw
  canopyAt?: ServerTime;
  pearlAt?: ServerTime;
  paid?: { l: number; f: number; c?: true; p?: true };   // rewards already granted (4.4); absent = nothing yet
}

// pet-holdfasts.me/<memberId>              private to that member; merge with { private: true }
interface MeDoc { seen?: Record<string, { l: number; f: number; c?: true; r?: string }> }   // key: item id (4.8)

// pet-holdfasts.stalks/_garden             shared; compare-and-set only (later, residents)
interface GardenDoc {
  v: 1;
  residents: { residentId: string; itemId: string; at: ServerTime }[];   // move-in order, no duplicates
  twinBulbs: number;                                                     // from tried favourites
}

// pet-holdfasts.suggestions/<newId()>      shared; plain set by the sender (later)
interface SuggestionDoc {
  v: 1;
  from: MemberId; to: MemberId;
  kind: 'goal' | 'favourite';
  title: string; icon: string; tiny?: string; note?: string;   // title 1–60, tiny <= 80, note <= 140
  careKind: CareKind; launch?: DeepLink; refId?: string; ideaId?: string;
  at: ServerTime;
  triedAt?: ServerTime;                      // set only by the receiver's explicit "Tell them I tried it"
}
```

| Write | Kind | Offline |
|---|---|---|
| Plant: stalk document | plain `db.set` (new id, cannot collide) | applied locally, delivered later |
| Checkpoint, canopy stamp, Pearl stamp, `paid` | `db.update` (compare-and-set) | skipped; the scene is unaffected |
| Lazy stalk creation | `db.set` with `ifRev: 0` | skipped |
| Resident move-in (`_garden`) | `db.update` | skipped; the resident arrives on reconnect |
| Suggestion sent; `triedAt` | plain `set` / `merge` | fine |

Private documents: `pet-holdfasts.me` only. Other personal, device-synced state uses `useMySetting`:
`pet-holdfasts.setAside` (join cards set aside), later `pet-holdfasts.handled` and `pet-holdfasts.cheers`.
A partner's tiny version and times a day sit in the shared item document (`per`) under the platform's honour
system; this module never renders them.

Realtime channel traffic: none. Presence: the kit's `{ cove: true }` only.

Size: at most a few dozen stalk documents ever (about 600 bytes each), one `_garden` document, and at most
six live suggestion documents.

Resident move-in (later), run after a `canopy` event:
`db.update('pet-holdfasts.stalks', '_garden', g => g.residents.some(r => r.itemId === itemId) ? g : { …g, residents: [...g.residents, { residentId: nextResident(g.residents, raftId), itemId, at: now() }] })`,
skipped when `nextResident` returns `null`. `nextResident` walks `residentOrder(raftId)`: `tuck` first, then
the other eleven in a shuffle seeded by the Raft id, and returns the first id not yet in the list.

---

## 6. Content needed

All strings in `content/copy.ts`, templates in `content/templates.ts`, residents in `content/residents.ts`.
Gender-neutral; no assumptions about living together, money, drinking, children, faith or ability; free of the
banned words in overview section 7 (a test greps for them).

### 6.1 Ritual templates: 40, five per group

```ts
type TemplateGroup = 'move' | 'table' | 'home' | 'rest' | 'talk' | 'out' | 'play' | 'kind';
interface HoldfastTemplate {
  id: string;                    // '<group>-<slug>'
  group: TemplateGroup;
  title: string;                 // <= 40 characters, no full stop
  icon: string;                  // one emoji
  blurb: string;                 // <= 90 characters, one sentence
  mode: 'parallel' | 'either' | 'side-by-side';    // suggested; editable
  schedule: Schedule;            // suggested; editable; never 'once'
  kind: CareKind;
  tiny: string;                  // suggested tiny version, <= 80 characters
  tinyAlt?: string;              // a seated or low-energy alternative for anything involving movement
  far: boolean;                  // works when the two are in different places
}
```

Group names: Move a little · Around the table · Keeping house · Winding down · Checking in · Out and about ·
Play · Small kindnesses. Mix per group: at least one of each mode across the set; "Keeping house" is mostly
Either; at least 16 templates have `far: true`. Tone: plain, specific, a little dry; an offer, never an
instruction; every template has a tiny version small enough for a very tired day.

Examples (the builder writes all 40):

| id | Title | Mode | Schedule | Blurb | Tiny version | far |
|---|---|---|---|---|---|---|
| `move-stretch` | Stretch before bed | Twin | daily, evening | Two minutes of unknotting before the day ends. | One slow shoulder roll. | yes |
| `move-wander` | A wander | Side by side | once a week | No route, no step count. Just out and back. | To the corner and back. (alt: ten minutes by an open window) | no |
| `table-phone-free` | A phone-free meal | Side by side | 3 times a week | Phones face down until the plates are empty. | The first five minutes. | no |
| `table-water` | Water before anything | Twin | daily, morning | A glass of water before the day gets a say. | Three sips. | yes |
| `home-plants` | Water the plants | Either of us | every 3 days | Whoever passes the watering can first. | The thirstiest one. | no |
| `home-reset` | The reset hour | Side by side | once a week | One hour, some music, and the place is ours again. | One surface each. | no |
| `rest-lights-low` | Lights low by ten | Twin | weekdays | Lamps instead of ceiling lights for the last stretch. | One lamp swapped. | yes |
| `talk-two-good` | Two good things | Side by side | daily, evening | Each of us says two things that went fine today. | One thing each. | yes |
| `out-somewhere-new` | Somewhere new | Side by side | every 14 days | A street, a café, a bench we have not tried. | A different way home. | no |
| `kind-thank-you` | One real thank-you | Twin | daily | Thanks for one specific thing, said out loud or sent. | A two-word message. | yes |

### 6.2 Residents: 12 (later)

```ts
interface Resident {
  id: string; name: string; species: string;
  blurb: string;                 // 1–2 sentences, <= 160 characters
  moveIn: string;                // one line for the move-in card, <= 90 characters, may use {title}
  level: 'seabed' | 'mid' | 'canopy';
  alt: string;                   // one-sentence description of the art
}
```

Small creatures of the kelp forest, each drawn from a few primitives in a 48 × 48 viewBox (`ResidentArt`
with poses `idle` and `wave`). None is a named neighbour from the world kit, none is an urchin, and none is
ever a snack. Tone: affectionate natural history with a wink.

| id | Name | Species | Level | Blurb |
|---|---|---|---|---|
| `tuck` | Tuck | brittle star | seabed | Lives in the tangle at the foot of the stalk and waves with whichever arm is free. |
| `pim` | Pim | top snail | mid | Climbing the stalk at a pace best described as committed. Has been on the way up since Tuesday. |
| `noodle` | Noodle | pipefish | mid | Stands upright among the blades, entirely certain nobody can tell. |
| `sway` | Sway | kelpfish | mid | Moves exactly like the kelp. It is either a disguise or a dance, and Sway is not saying. |
| `plume` | Plume | feather-duster worm | seabed | Opens like a small flower when the water is quiet. One splash and the shop is shut. |
| `jitter` | Jitter | skeleton shrimp | canopy | Bows, boxes, bows again. Greets every visitor as an old and respected rival. |
| `loaf` | Loaf | sea cucumber | seabed | Does very little, very thoroughly. |
| `thrum` | Thrum | midshipman fish | seabed | Hums after dark. The lanterns seem to like it. |

The builder writes the remaining four in the same voice: `dot` (a thumb-sized young rockfish, canopy),
`jam` (a strawberry anemone, seabed), `stitchers` (a colony of tiny lace-builders on one blade, plural, mid)
and `drift` (a moon jelly who is technically only passing through, canopy). Move-in line examples:
"Tuck has taken the ground floor of {title}." · "Pim has started up {title}. Expect news in a week."

### 6.3 Suggestion and cheer copy (later)

Six compose prompts for "try my favourite", for example "This one settles me. Yours if you fancy it." and
"No reason. I just like it." Cheer starters come from the kit (kit 6.8).

### 6.4 Copy pools (v1)

`Record<key, string[]>`, three variants each unless noted, picked by a hash of the item id and day.

| Key | Examples |
|---|---|
| `stage.holdfast` | "Holding on. That is the whole job, at first." |
| `stage.sprout` | "A first blade. It knows which way is up." |
| `stage.frond` | "About halfway to the light." |
| `stage.tall` | "Nearly at the surface. The otters can see it from the Float." |
| `stage.canopy` | "In the canopy. The Float is a little wider for it." |
| `grew` (toast line under `CareToast`) | "*{title}* grew a span." |
| `lantern` | "A lantern lit on *{title}*." |
| `marked` | "Marked. {partner} can add a paw, or it settles by itself tomorrow." |
| `canopy` | "*{title}* reached the canopy. Look how far up that is." |
| `pearlWaiting` (1) | "There is a Pearl in the top bulb. It drops when you have both had a hand in this one." |
| `resting` (1) | "Resting. The garden keeps." |
| `paused` | none: a stalk that has not been tended has no copy at all |

---

## 7. Rewards, notifications, activity-feed moments, stats

Warmth, the per-entry Shells and Bond XP, Pearl halves and Tide Pool drops all come from the kit's `logCare`
pipeline and are shown by `CareToast`. This module adds only milestone rewards, all through
`rewards.grant({ feature: 'pet-holdfasts', … })` with idempotent keys, granted as owed effects (4.4).

| Moment | Shells | Pearls | Bond XP | Reason | Key |
|---|---|---|---|---|---|
| Lantern lit | 3 | | 2 | `pet.holdfast.lantern` | `pet-holdfasts:lantern:<itemId>:<n>` |
| Stalk reaches the canopy | 15 | | 10 | `pet.holdfast.canopy` | `pet-holdfasts:canopy:<itemId>` |
| Twin stalk at canopy, both have grown it | | 1 | 5 | `pet.holdfast.twin` | `pet-holdfasts:pearl:<itemId>` |
| Extra frond | 5 | | | `pet.holdfast.frond` | `pet-holdfasts:frond:<itemId>:<n>` |
| Favourite tried and told (later) | 8 | | 3 | `pet.holdfast.tried` | `pet-holdfasts:tried:<suggestionId>` |

Notifications (`notify.partner`, `feature: 'pet-holdfasts'`, never about inactivity):

| Trigger | Title | Kind | Key |
|---|---|---|---|
| I plant a holdfast | "<my otter> planted a holdfast: <title>" | info | `planted:<itemId>` |
| I join one | "<my otter> joined in on <title>" | info | `joined:<itemId>:<me>` |
| A stalk reaches the canopy | "<title> reached the canopy" | info | `canopy:<itemId>` |
| I send a suggestion (later) | "<my otter> left an idea in the garden" | info | `idea:<suggestionId>` |

The side-by-side nudge ("Did <title> together? Add your paw.") is sent and cleared by the kit. Nothing is sent
when a session stands by itself, when a suggestion's week ends, or when anyone steps back.

Activity feed (`activity.post`, keyed, `link` to the stalk): "planted a holdfast: <title>"
(`planted:<itemId>`); "lit the first lantern on <title>" (`together: true`, `lantern1:<itemId>`, first lantern
of a stalk only); "grew <title> up to the canopy" (`together: true` when `took` holds both;
`canopy:<itemId>`); later "<resident name> moved into the garden" (`resident:<residentId>`).

Stats: none. `stats.record` counts for one member and shows both partners each other's numbers, which this garden never
does; "we" totals are read from the stalk documents.

---

## 8. Juice and delight

- **Planting**: the otter who planted dives (`Otter pose="dive"`) to the seabed, pats the sand, and a nub
  pops up with a small sand puff (`createParticles`, 12 grains). `haptics.light()`.
- **Growing**: on my tick the stalk stretches to its new height with a spring overshoot (motion, 420 ms), a
  new blade unfurls, and `floatText('+1 span', tip)`. No extra sound: `CareToast` owns the sound for the tick.
- **Lantern**: the bulb fills from the stem outward over 600 ms with a soft two-note chime
  (`sfx.tone(660, 0.12)` then `sfx.tone(880, 0.18)`), `haptics.success()`. At dusk and night lanterns pulse
  slowly (4 s) and throw a faint glow on nearby blades.
- **Paw added**: both otters switch to `OtterPair scene="side-by-side"` for two seconds; the half-lit bulb
  brightens.
- **Canopy**: the top of the stalk breaks the surface with a ring of ripples, the canopy mat visibly widens,
  both otters `cheer`, `celebrate('stars')`, `sfx.play('levelup')`, `playOtterCall('chuckle')` unless
  `quietCalls`. A Twin Pearl rolls out of the top bulb onto the mat (`sfx.play('pearl')`, `celebrate('pearls')`).
- **Resident move-in (later)**: the creature swims or shuffles in from the scene edge to its spot, waves once,
  and a card slides up with its move-in line.
- **Idle**: stalks sway on a 6–9 s seeded cycle; light shafts drift; one or two residents blink. The scene
  pauses when the tab is hidden.
- **Barnaby** (empty garden): peeks from under his shell and shows the shiny inside once when the first
  holdfast is planted.
- Reduced motion: every animation becomes a 200 ms cross-fade; no sway, no particles, no pulse.

---

## 9. Accessibility and settings

- The scene is `role="img"` with a generated description, for example "Holdfast Garden. Four holdfasts.
  *Stretch before bed* is about halfway to the canopy with three lanterns. *Water the plants* is in the
  canopy." Stalks are also real buttons with labels ("*A wander*, sprout, open details").
- The bed list is a complete non-visual equivalent of the scene: everything tappable in the scene is reachable
  from a row.
- Tiny version: long-press has a visible chip equivalent. Touch targets at least 44 px. Visible focus.
- Lantern state is a shape and a brightness plus text ("3 lanterns"), never colour alone. Mode glyphs always
  carry their word. History beads differ in shape (bulb, blade, knot, bare cord) and have a text summary.
- Moment cards and the paw card are polite live regions. Text scales to 200%; rows wrap; the scene height
  shrinks to its minimum before any text is clipped.
- Sound and haptics only through `@/core/fx`; otter calls respect the kit's `quietCalls`.
- Settings (a small sheet from the header menu): "Bring back cards I set aside" (clears
  `pet-holdfasts.setAside`). Hemisphere and quiet calls are the kit's settings and are not duplicated here.

---

## 10. Acceptance checklist

1. The module registers as `pet-holdfasts` (title "Holdfast Garden", icon 🌱, `needsPartner: false`) and opens
   from the Cove map tile; every screen is restorable from its URL; `/?item=<id>` lands on that stalk's detail.
2. Empty garden shows the bare seabed, Barnaby (or an unsigned bubble) and a working "Plant a holdfast".
3. The gallery lists 40 templates in 8 groups of 5; "Works apart" filters them; "Write our own" opens a blank
   editor.
4. Planting creates one raft-owned care item with `module: 'pet-holdfasts'` and one stalk document with the
   goal from `canopySpans`; the nub appears with no network round-trip, including in aeroplane mode.
5. Twin: my tick grows the stalk by exactly one span; a second tick the same day (times a day above 1) adds
   no height; my partner's tick on the same day key lights exactly one lantern, in either order of arrival.
6. Either: one tick marks it done on both phones with the ticker's avatar; the stalk grows one span per day.
7. Side by side: a mark grows one span and shows a half-lit bulb; the partner's paw adds the second span and
   lights the lantern; with no paw, the same result appears by itself 24 h after the mark, with no message.
8. Undoing a tick inside the kit's 10 minutes removes the span it added; after that window the span is in the
   checkpoint and stays.
9. A stalk at its goal is drawn in the canopy, the canopy mat widens, the canopy reward is granted exactly
   once across both phones, and the stalk stays in the canopy even if the last tick is undone.
10. A Twin at canopy grants exactly one Pearl once both partners have grown it; grown by one partner only, the
    Pearl waits and drops on the other's first span.
11. A stalk left alone for 30 simulated days is drawn exactly as before, with no added copy or icon.
12. No screen shows a per-partner count, split or "not done" mark; stalk detail uses "we" wording only, and a
    partner's tiny version and times a day appear nowhere on my phone.
13. Not paired: plant, tick and canopy all work for one person; no Pearl and no lantern promises are shown
    beyond the one helper line.
14. Low Tide on: the beds fold to the resting card; "Show the beds anyway" restores them; stalks are unchanged.
15. Twelve live holdfasts: planting is blocked with the friendly dialog; letting one go to seed frees a place
    and does not narrow the Float.
16. **Two-phone scenario** (`e2e.play.mjs`): A plants the Twin template "Stretch before bed"; B sees the join
    card, joins with their own tiny version; A ticks, B sees the stalk taller and A's avatar on the row; B
    ticks, both phones show one lantern and "1 lantern" in detail. A plants a Side by side "A wander" and
    marks it; B sees the paw card, taps "Add your paw"; both phones show the lit bulb and two spans.
    Screenshots: `garden-two-stalks`, `stalk-detail`, `plant-editor`.
17. Offline check: with B offline, A ticks a Twin and sees the span; B ticks offline the same day; when B
    reconnects both phones show one lantern and the stalk two spans taller.
18. Both themes render the scene from tokens with no raw hex; no horizontal scroll at 360 px; reduced motion
    removes sway and particles.
19. Unit tests pass for `foldEntries`, `canopySpans`, `stalkView`, the 24 h boundary, the 7-day boundary,
    template validity and the banned-word grep.
20. No console errors; no writes outside `pet-holdfasts.*` (kit writes go through kit calls); every reward,
    notification and feed post carries its key.

---

## 11. Build notes

### 11.1 Size

M. v1 target about 1,450 lines plus about 250 lines of tests. "Later" items add roughly 700 lines and can be
built by the same or another engineer without touching v1 logic (they only read `StalkDoc` and events).

### 11.2 Suggested files (`src/features/pet-holdfasts/`)

| File | Contents | Lines |
|---|---|---|
| `feature.ts` | manifest | 15 |
| `App.tsx` | routes, `useCovePresence()`, `?item=` redirect | 60 |
| `logic/constants.ts`, `logic/types.ts` | numbers, `StalkDoc`, events | 60 |
| `logic/growth.ts` | `initialStalk`, `foldEntries`, `stalkView`, `owedEffects`, `historyBeads` | 230 |
| `logic/canopy.ts` | `canopySpans`, `spansPerWeek`, preview wording | 45 |
| `logic/window.ts` | `isOpen` (7 days), `isJoinFresh`, later `nextResident`, `cheerSlots` | 40 |
| `logic/useGarden.ts` | joins kit items, care range and stalk docs; live fold; `commitGrowth`; once-only effects; `seen` | 170 |
| `scene/GardenScene.tsx`, `scene/Stalk.tsx` | SVG scene, stalk, lanterns, geometry | 300 |
| `screens/Garden.tsx` | scene, cards, beds, empty and resting states | 170 |
| `screens/Plant.tsx`, `screens/Editor.tsx` | gallery, form, plant and save | 250 |
| `screens/StalkDetail.tsx`, `ui/BedRow.tsx`, `ui/JoinSheet.tsx` | detail, row, join | 270 |
| `content/templates.ts`, `content/copy.ts` | 40 templates, copy pools | 190 |
| `*.test.ts`, `e2e.play.mjs`, `README.md` | tests, two-phone script, notes | — |

### 11.3 Pure logic that needs unit tests

- **Growth from care entries** (`foldEntries`): Twin one span per member-day; extra same-day ticks ignored;
  lantern exactly once for all three arrival orders (together, mine then theirs in a later fold, theirs then
  mine); Either de-duplicated across members for one day; entries for other items ignored; `cutoff` respected;
  refolding is a no-op; counters never decrease; `throughDay` correct.
- **Confirm timeout**: mark only → 1 span, session open at `at + 24 h − 1 ms`; at `at + 24 h` → 2 spans, 1
  lantern `via 'stood'`; paw inside the window → 2 spans, 1 lantern `via 'paw'`, nothing more at 24 h; paw
  folded after it stood → no change; two cross-marks on one day → 2 spans, 1 lantern.
- **Canopy threshold**: every reference value in 4.2; clamps at 8 and 60; `canopy` event fires once at
  `spans === goal`; `fraction` is 1 whenever `canopyAt` is set; frond events at `2 × goal`, `3 × goal`.
- **7-day window**: `isOpen` true at 7 days minus 1 ms, false at 7 days; same for `isJoinFresh`.
- `owedEffects`: nothing owed on a paid document; several lanterns at once; canopy and Pearl once; a missing `paid`.
- `historyBeads`: a lantern 20 days back, a paw, a session that stood, one still open, a rest day, a bare day.
- `stalkView` stages at 0, 0.24, 0.25, 0.59, 0.6, 0.99 and 1; `pearlWaiting`.
- Content: 40 templates, unique ids, 5 per group, title ≤ 40, tiny ≤ 80, no `once`, at least 16 `far`; a
  banned-word grep over `content/*.ts`.
- Later: `nextResident` (Tuck first, no duplicates, `null` when all twelve are in), `cheerSlots`.

### 11.4 What this module relies on from the kits

| Kit behaviour | Used for |
|---|---|
| `saveCareItem` accepts `owner: 'raft'`, the three shared modes, `per`, and adds the creator to `acceptedBy`; writing `per[me]` does not clobber `per[partner]` | planting, my size |
| `joinCareItem`, `leaveCareItem`, `archiveCareItem` as in kit 4.10 | join, step back, go to seed |
| `completeCareItem` sets `together` for side-by-side and `confirms` when a paw is due, and does **not** reject the paw as `done-for-today` | marking and paws |
| `useCareRange(from, to)` returns my entries and my partner's `full` entries (all raft-item entries are `full`), with `id`, `by`, `day`, `at`, `refId`, `together`, `confirms`, loading older months on demand | the fold |
| `useToday({ evenIfResting: true })` rows carry `done`, `target`, `due`, `partnerDone`, `doneBy` | bed rows |
| `useCareItems({ owner: 'raft', module: 'pet-holdfasts', includeArchived })`, `undoCare`, `useCareToast`, `rhythm`, `useRhythm`, `useVisibleRestDays`, `useLowTide`, `useCoveSettings`, `useCovePresence`, `settle` | everything else |
| Otter kit: `Otter`, `OtterPair`, `OtterAvatar`, `useMyOtter`, `playOtterCall` | scene, cards |
| World kit: `useCoveClock`, `backdropTide`, `NeighbourArt`, `neighbourLine`, `MoonGlyph` | light, tide, Barnaby |

### 11.5 Requests to other owners (work around locally until answered)

Already answered by the kit's code: a paw bypasses the daily target, and `useVisibleRestDays` is exported.

1. **`pet-cove-kit`** (for 4.11): ship `attachCheer` (exported, inert today); optionally export the sender's own waiting cheers so the
   slots need no local copy.
2. **`pet-cove`**: the Float scene may read the canopy count only if this module's collection is declared a
   shared read contract; until then the wider Float is shown in the garden scene alone.

### 11.6 Risks

- The fold depends on entry ids sorting by time across both phones (platform guarantee for `newId()`). If the
  kit generates entry ids differently, sort by `at` then `id` and keep watermarks as `{ at, id }`.
- A Raft that leaves the garden closed for months makes the first open load several care months. Acceptable;
  the checkpoint then catches up in one pass.
- `db.update` may call its function more than once, so it must stay pure; effects run afterwards, from the document (4.4).
- Scene art is the largest visual risk at 360 px with 12 stalks: check the back row in screenshots.
- History beads make it possible to infer that a lantern did not light on a day I tended. This is inherent in
  lanterns as a present; copy never names it, and no row or card ever states it.

### 11.7 v1 versus later

**v1 (must-have):** garden scene with stalks, lanterns, canopy and Float widening; template gallery (40) and
editor with the three modes; join card and sheet; bed rows with tick, tiny, undo, "We did it" and "Add your
paw"; stalk detail with "we" rhythm, beads and totals; `foldEntries`, checkpoints, canopy and frond rewards,
Twin Pearl; "Since you were here"; resting and not-paired states; unit tests and the two-phone script.

**Later, in this order:** residents (twelve, `_garden`, `ResidentArt`, the Residents screen); invitations
(`suggestions`, compose, the 7-day window, tried-and-told reward); finish-line cheers composer; Low Tide
rescale for Twins; "Gone to seed" list with Replant; a home `Widget` (tallest stalk plus one paw action);
template `launch` links into Still Water and Tandem; resting only my half of a Twin (`per[me].pausedUntil`).

---

## 12. Changes

For anyone who started from an earlier version of this file:

1. Rewards are paid from the document (`paid`, `owedEffects`), so an app closed at the wrong moment loses nothing (4.4).
2. `seen` moved from `useMySetting` to the private document `pet-holdfasts.me/{memberId}`, read after `db.load` (4.8, 5).
3. New pure `historyBeads`; the stalk document remembers only 14 days and could not fill a 28-day string (3.4, 4.5).
4. Stalk detail offers either "Step back" or "Let it go to seed", depending on whether my partner is on it (3.4, 4.12).
5. A late paw counts as taking part (`took`), and a paw lights its day in `lit` (4.3).
6. Listings skip `_garden`; a missing stalk is created only after 60 s (4.4).
7. No `stats.record` (7).
8. The kit's paw nudge goes only to a partner who has joined; the paw card shows either way (2.2).
