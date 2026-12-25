# `pet-almanac` — Field Notes

Kind: feature · Size: L · Priority: 3 · Depends on: `pet-otter-kit`, `pet-cove-kit`, `pet-goods-kit`,
`pet-world-kit` · Route: `/f/pet-almanac` · Lives in `src/features/pet-almanac/` · Map tile: Field Notes (from
`COVE_PLACES`, id `field-notes`).

Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md` (sections 5 to 16), `docs/specs/pet/_overview.md` and the four kit
specs. Where a platform or kit call name here differs from `docs/api/*.md` or a kit's `README.md`, those win;
the rules, numbers and document shapes here still hold. Numbers are starting values and live in `config.ts`.
Research basis (structure only): `docs/research/pet--otter-lore.md`, `pet--two-player-care.md`.

**Stages.** The module ships in stages, and every rule below is tagged with one:

| Stage | Contents |
|---|---|
| **v1** | Cover, Postcards, Keepsakes and sets, Discoveries, Keystones, margin notes |
| **v1.1** | Otterpedia (whole cards, read-only), Hidden coves map |
| **v2** | Terrace Pools sketching with moon tides, two-page spreads, Otterpedia halves |
| **v3** | Seasons, only if the calendar question in 11.5 (R1) is settled in favour of building it |

A chapter that is not built is absent. No "coming soon" tile, no padlock, no greyed-out card.

---

## 1. Summary and fantasy

Field Notes is the sketchbook that lies open on a rock by the Cove, slightly damp at the corners, where
everything the two otters have seen, been given and done ends up on a page. The postcards carry what each
partner actually wrote; the discoveries carry what each otter thought; and the Keystones quietly notice what the
couple has already done, months of it, without anyone having kept count. For two people it is a shared memory
that either can leaf through alone, and that both can scribble in the margins of. It asks for nothing: there is
nothing to keep up, nothing runs out, and it only ever gets thicker.

**The first 30 seconds.** The cover opens with a page-turn to Page One, which already exists: both otters, their names, the
day they first floated in. Then the stones that the couple earned before they ever opened this book drop into
place together with a soft clatter, under the line "You two have been busy."

**After a month.** Each day the cover turns up one older page, the same one on both phones, so there is
something small to say "remember this?" about. The partner's pencil notes appear in the margins of pages you
thought were finished.

---

## 2. Modes and two-player model

Model: **shared state, fully asynchronous.** No turns, no live session, no channel traffic, no sealed content.
Most of the book is a read-only view of what the kits hold; this module owns only Keystones, margin notes and
(later) sketches and season tracks.

| Thing | Partner A sees and does | Partner B sees and does | Partner offline or not joined |
|---|---|---|---|
| Postcards, keepsakes, discoveries, facts | Browses everything the Raft has | The same pages, live | No difference |
| "New" ribbons | Private to A: what arrived since A last read that chapter | Private to B | No difference |
| Page of the day | The same page as B, when both are on the same local date | Same | Works alone and offline |
| Margin note | Writes, edits or removes one note per page | Reads it on the page; writes their own | Note waits on the page; nothing asks for a reply |
| Raft Keystone | Either phone notices it; both see the same stone and date | Same; sees the drop-in on B's next open | One phone is enough |
| Own Keystone | Only A sees A's, in "Just yours" | Only B sees B's | No difference |
| Hidden cove (v1.1) | Either taps "Send word to the cove" | Sees it revived | Either can do it alone; needs signal |
| Sketch (v2) | Finds visitors on A's side of the pools | Finds the other half of each spread | Beeline carries the other half across (4.10) |
| Season track (v3) | Either's day moves it; both add an extra half | Same | One person's days are enough to finish |

Rules that follow from the design laws:

- **Nobody waits.** Every page, Keystone, spread and track can be reached by one active partner. The Keystones
  that describe a couple moment (rafting up, a joint voyage) simply are not on the wall until they happen, and
  no screen lists them as outstanding.
- **Nothing compares.** No per-partner counts, totals, rankings or "found by A: 12, B: 4". A page may say who
  was there ("Pip and Moss found this"), because that is a memory, but numbers are always "we" numbers.
- **Nothing points at a gap.** No "0 of 5", no list of empty outlines, no "last seen", no line saying which
  partner has or has not done something.
- **Compare-and-set** is used in three places: raising a Raft Keystone, completing a spread, collecting a season
  step. Everything else is a plain, offline-safe write by one owner.
- **Private documents**: own Keystones (`pet-almanac.own`) and the per-member "seen" setting.
- **Presence**: every screen calls `useCovePresence()`. Nothing finer is reported.

**Solo Raft (no partner yet).** Everything works. Copy uses "you" for "you two" (6.7). Page One shows one otter.
When the partner joins they see the whole book from the start; own Keystones start for them at once from their
own data.

---

## 3. Screens and flows

### 3.1 Routes

| Route | Screen | Stage |
|---|---|---|
| `/` | Cover | v1 |
| `/one` | Page One | v1 |
| `/postcards`, `/postcards/:ownedId` | Album grid; one postcard | v1 |
| `/keepsakes`, `/keepsakes/:setId` | Shelves; one set | v1 |
| `/keepsakes/item/:ownedId` | One keepsake (sheet over its set) | v1 |
| `/discoveries`, `/discoveries/:destinationId` | Places; one place | v1 |
| `/discovery/:discoveryId` | One discovery | v1 |
| `/keystones`, `/keystones/:id` | The arches; one stone (sheet) | v1 |
| `/otterpedia`, `/otterpedia/:factId` | Fact cards by topic; one card | v1.1 |
| `/coves`, `/coves/:coveId` | Hidden coves map; one cove | v1.1 |
| `/pools`, `/pools/sketch/:visitorId`, `/pools/spreads` | Terrace Pools; the drawing board; spreads | v2 |
| `/seasons`, `/seasons/:instanceId` | Current track; an older track | v3 |

Matching order puts `/keepsakes/item/:ownedId` before `/keepsakes/:setId`. Owned ids contain dots and are passed
through `encodeURIComponent`. An unknown id, an item no longer in the inventory, or a stage that is not built
shows `EmptyState` "This page seems to have drifted off." with a button "Back to the cover".

No query parameters in v1. Other features link in with `link('pet-almanac', '/postcards')` and similar.

### 3.2 Cover (`/`) [v1]

Purpose: one glance at what is new and one door into each chapter.

Top to bottom, on `Screen` with title "Field Notes" and the Cove tone:

1. **Moon strip.** One line: `MoonGlyph`, season name (`SEASON_NAMES[...].name`), tide words, for example
   "Longlight · the tide is out". Tapping does nothing in v1. In v2 it opens `/pools`, and in a low-low window
   it reads "The tide is very far out · until Thursday".
2. **What's new card**, only if there is something new for me (4.3). Up to three lines, each a link: "Two new
   postcards", "A note in the margin from Sam", "Three Keystones settled". Absent otherwise.
3. **Page of the day** (4.4): a tilted page thumbnail with the caption "From 14 March" and its margin notes as
   small pencil marks. Tapping opens the page. Until the book has a page at least 7 days old this slot shows
   Page One instead.
4. **Chapter tiles**, two columns at 360 px, in this order: Postcards, Keepsakes, Discoveries, Keystones, then
   Otterpedia, Hidden coves, Terrace Pools, Seasons as they are built. Each tile has a drawing, a title, and one
   present-tense count line: "11 cards", "23 on the shelf", "31 things seen", "14 stones". A ribbon corner
   marks a chapter with something new. A chapter with nothing in it reads "A blank page, for now".

States. *Loading*: skeleton tiles for at most the time to load local collections; after 300 ms, never a blank
screen. *Offline*: identical; nothing on the cover needs the server. *Error loading the world text pack*: tiles
render with counts (counts do not need the pack).

First open ever for this Raft: the cover runs the **opening** (4.7) once per member.

### 3.3 Page One (`/one`) [v1]

`OtterPair` (scene `float`; a single `Otter` when solo) on a page tinted by the current time of day, both otter
names, "Afloat since {formatDay(earliest bornAt)}", the duo title from `useDuoTitle()` when there is one, and
the first keepsake each member owns by `acquiredAt` with the caption "The first thing you kept". Margin notes
work here. It is never empty, because an otter exists before the Cove can be opened. If `useMyOtter()` is
undefined after loading (opened by URL before onboarding), show `EmptyState` "Your otter hasn't floated in yet"
with a button to `link('pet-cove', '/')`.

### 3.4 Postcards (`/postcards`) [v1]

- **Grid**: two columns of postcard fronts (`ItemArt(itemId, variant, size)`), newest first, each rotated by a
  seeded angle between -2 and 2 degrees. Caption: place name and day.
- **Sort** chip toggles "Newest" and "By place". By place groups in `DESTINATIONS.order`.
- **One postcard** (`/postcards/:ownedId`): full-width front. A tap anywhere on it, or the "Turn over" button,
  flips it. The **back** shows:
  - the place and the day of return;
  - one written line per crew member, in that member's handwriting style (two fonts from the UI kit stack, `font-display`
    for the first crew member and italic body for the second), each beside `OtterAvatar` and signed with the
    otter's name;
  - an authorship mark when the line was not typed by the person: `standin` "Moss wrote this one for Sam",
    `auto` "Moss picked this one";
  - what was found, as a link to `/discovery/:id`, with `DiscoveryGlyph`;
  - a text link "The whole voyage" to `link('pet-voyages', '/v/' + voyageId)`, only when `voyageId` exists and
    `pet-voyages` is registered;
  - margin notes (3.8).
- Swipe left and right, or the arrow buttons, moves between cards in the current sort.
- *Empty*: `Otter` pose `write`, "No postcards yet. They get written on the way home from a voyage." and a
  button "Up to Lookout Stack" to `link('pet-voyages', '/')`.

### 3.5 Keepsakes and sets (`/keepsakes`) [v1]

- A **shelf per set** that has at least one owned member, in `SETS` order. Each shelf: set name, up to six
  `ItemArt` on a driftwood plank, "4 so far", and a ribbon "The whole set" when complete.
- A segmented control "Keepsakes / For the Holt" switches between keepsake sets and decor sets. The second
  segment is hidden until the Raft owns one piece of a decor set.
- **Set page**: name, blurb, each owned piece as an `ItemCard` row with its day and how it arrived (4.6). If the
  set is incomplete, one closing line and no silhouettes: "There's more where these came from." For a
  destination set the line links to that place in Discoveries when the place has a page.
- **Item sheet**: `ItemArt` at 200 px, name with variant, blurb, inscription (`meta.line`) if any, "how it
  arrived" line, gift note if it was a gift, margin notes. Tapping the art plays `playItemSound` where it has one.
- Pieces in no set appear on a last shelf called "Odds and ends".
- *Empty*: "The shelf is bare, and rather nicely sanded." with the Lookout Stack button.

### 3.6 Discoveries (`/discoveries`) [v1]

- **Places**: one wide card per destination with at least one logged discovery, `DestinationArt` variant
  `thumb`, name, and "5 things seen here". A place with all of its discoveries has the ribbon "Every corner".
  Last line of the list: "There's more water out there." with the Lookout Stack button, hidden once all 64 are
  logged.
- **One place**: `DestinationArt` scene header, blurb, then the logged discoveries as rows: `DiscoveryGlyph`,
  title, rarity as a word (`RarityDot` with its label), day first seen.
- **One discovery**: title, text with tokens filled through `fillLine`, day first seen, "seen 3 times" when
  `times > 1`, then **What they made of it**: one speech bubble per otter in the Raft, holding
  `opinionLine(id, otter, pack)`. Bubbles appear for both otters whether or not both were on the trip; an otter
  that was not aboard gets the lead-in "{name} heard about it:". Under them one comparison line (4.5). Then the
  keepsake it gave, if owned, and the fact card it unlocked (v1.1), then margin notes.
- *Pack loading*: rows show glyph and skeleton text; the pack normally resolves in milliseconds. *Pack failed*
  (chunk not cached and offline): "The ink is still wet. This page needs signal once." with "Try again".
- *Empty*: "Nothing in the notebook yet. The sea has plenty."

### 3.7 Keystones (`/keystones`) [v1]

- The page is a tidal channel crossed by **stone arches**, one per group (6.1), in vertical order. Raised stones
  sit on a driftwood frame; when a group is whole its last stone drops into the crown and the frame floats away.
  An arch with no raised stones is not drawn.
- Each stone is a button of at least 48 px with its icon; its name is printed under it. Tapping opens a sheet:
  icon, name, line, scope tag ("the two of you" or "just yours"), the day it was noticed or "From before this
  book was opened", what it gave, margin notes (Raft stones only).
- **Nearly there**: at most three rows above the arches for unraised Raft stones that are at least 60% of the
  way (4.8), phrased forward: "Room for a new stone: 3 more tides together". Absent when none qualify.
- **Just yours**: the own arch, last on the page, headed "Just yours" with the caption "Only you can see these."
- *Empty*: "The first stones are still settling." This appears only for a Raft with no history at all.
- *Offline*: stones that qualify but have not been stored yet are drawn normally with "Today" as the date (4.7).

### 3.8 Margin notes [v1]

Shown at the foot of every page listed in 4.9. Up to two notes, one per member, in pencil style, each with
`OtterAvatar` size 24 and the author's name. If I have none: a button "Write in the margin". The editor is a
`Sheet` with a `TextArea` (140 characters, counter from 100), six one-tap **stamps** (paw, shell, heart, star, laughing
otter, "again!") of which at most one is kept, "Save" and, when editing, "Rub it out". A note needs text or a
stamp. My own unsaved text survives closing the sheet for the session.

If the partner has not written on a page, nothing is shown about it.

### 3.9 Otterpedia (`/otterpedia`) [v1.1]

- Unlocked cards grouped by topic, topics in the kit's order, only topics with at least one card. A card shows
  title, body, and its certainty label from `HEDGE_LABELS` as a chip.
- Search field above 12 cards, matching title and body, case-insensitive.
- One line at the end: "More turn up as you go." plus one `factSourceHint` for a card not yet unlocked, chosen by
  `rng(raftId + day)`. One hint a day, never a list.
- Header note, always visible: "Real otters, as honestly as we know them."

### 3.10 Hidden coves (`/coves`) [v1.1]

- A hand-drawn chart with coves in state `found` or `revived` only. Unfound coves are not shown and not
  counted. Under the chart: "The coast goes on a good way yet."
- On mount the screen calls `syncHiddenCoves({ coupleTides: useTides().together })`; from v2 it adds `sketches`.
- **Found cove**: `foundLine`; progress as presents ("14 tides together so far. The cove listens for 20.");
  when `ready`, the button "Send word to the cove" calls `reviveCove(id, { feature: 'pet-almanac' })`.
  - `{ ok: true, items }` with items: the revival scene (8), then `showItemToast` for each item.
  - `{ ok: true, items: [] }`: the partner got there first; show the revived page without the scene.
  - `{ ok: false }`: toast "The cove will hear you once you are back in signal."
  - The button is disabled with a spinner while the call runs.
- **Revived cove**: `revivedLine`, the cousin's name, species and blurb, and the decor it sent with links to
  their pages.
- *Empty* (none found): "Just open water on this chart, so far."

### 3.11 Terrace Pools (`/pools`) [v2]

- **The pools**: today's scene with one or two visitors (4.10), each a button with its name. A visitor I have
  already sketched today shows a tick and "Sketched". Beeline sits on a rock with one line a day.
- Outside a window: "Next very low tide: Thursday 7 January." using `tideState().nextLowLow` in the phone's
  time zone. Inside: "Very low tide until {weekday, time}."
- **Drawing board** (`/pools/sketch/:visitorId`): the visitor's outline as a pale dotted line on paper, a `GameCanvas`
  300 px square (scaled to fit, minimum 280), a ring that fills over 10 seconds of drawing. Buttons "Start
  over" and "Done". Alternatives in the menu: "Join the dots" and "Let your otter draw it" (4.11).
- **Result**: the player's own line inked and filled with the visitor's colours, one caption, the visitor's note,
  "Keep it" (the only exit that stores) and "Try again".
- **Spreads** (`/pools/spreads`): two-page spreads that have at least one sketch. A page with a sketch shows it
  with the artist's name. The other page is plain paper with the words "Room for another pair of eyes".
- Opening a sketch URL for a visitor that is not in my pools today shows its spread, if it has one, else the
  "drifted off" state.

### 3.12 Seasons (`/seasons`) [v3]

- Track header (name, blurb, season art), a winding path of six steps with the reached ones filled, a line in
  words ("9 steps along. The next gift is at 14."), what each reached step gave, and "Older tracks" listing any
  unfinished ones with a button "Pick this one up again".
- Steps reached since the last visit are collected on open, one after another, 600 ms apart, then summarised.
- Switched off in Cove settings (`seasonsOn: false`): the chapter tile disappears, nothing is collected and
  nothing counts. Turning it back on resumes where the track stood.

### 3.13 Widget [v1]

One row for the Cove or home: the page of the day thumbnail (56 px), "From 14 March" and the page title; if a
margin note from my partner is unread, that page and "Sam wrote in the margin" take its place. It reads local
data only and writes nothing. It renders `null` until at least one page exists.

---

## 4. Rules and mechanics

### 4.1 Pages

A **page** is anything with a stable page id. `pages.ts` builds one sorted list from kit hooks:

```ts
type PageKind = 'one' | 'card' | 'keep' | 'find' | 'stone' | 'fact' | 'spread';
interface Page { id: string; kind: PageKind; at: number; title: string; path: string }
```

| Kind | `id` | `at` | From |
|---|---|---|---|
| `one` | `one` | earliest otter `bornAt` | otter kit |
| `card` | `card.<ownedId>` | `acquiredAt` | `useInventory({ kind: 'postcard', owner: 'any' })` |
| `keep` | `keep.<ownedId>` | `acquiredAt` | `useInventory({ kind: 'keepsake', owner: 'any' })` |
| `find` | `find.<discoveryId>` | `firstAt` | `useDiscoveries()` |
| `stone` | `stone.<keystoneId>` | `at` | `pet-almanac.keystones` (never own ones) |
| `spread` | `spread.<spreadId>` | `at` | `pet-almanac.spreads` (v2) |

If a page id is longer than 56 characters, it is stored as `<kind>.h<fnv1a of the full id in base 36>` so margin
note ids stay under 80. `pageKey(id)` does this and is used everywhere an id is written.

Fact cards are browsable but have no timestamps, so they are not pages in this sense: they never appear as page of
the day and carry no margin notes.

### 4.2 Reading postcard meta

`parsePostcard(owned: OwnedItem, members): PostcardView` is pure and never throws.

- Preferred keys (written by `pet-voyages` 4.8, eight at most): `voyageId`, `discoveryId`, `day`, `crew`
  (comma-joined member ids), `line.<memberId>`, `by.<memberId>` (`self`, `auto`, `standin`). `destinationId` is read when
  present, but Voyages does not write it.
- A crew member with no `line.` key gets no line and no remark: their reply may still be sealed, and the card must not say
  so. When a late reply completes the card, the line simply appears.
- Fallback keys (goods kit section 5.3): `place`, `line1`, `line2`. Lines with no author render unsigned.
- `destinationId` missing (the normal case): derive it from `itemId` by matching `DESTINATIONS[].postcardItemId`. Still none: use
  `itemName(itemId)` as the place.
- `day` missing: `day.key(acquiredAt)`.
- `crew` missing: the members that have a `line.` key, else all current members with no lines.
- `by.` missing: treat as `self`. A line that is empty after trimming is not shown.
- A crew id that matches no current member renders the line unsigned.
- Text is rendered as plain text, never as HTML.

The goods kit turns repeat visits into views (day, dusk, night) and then stops, so a place has at most three
cards however many voyages went there. The album says "11 cards", never "11 voyages". See 11.5 (R3).

### 4.3 What counts as new

- `useMySetting('pet-almanac.seen', null)` holds `{ card, keep, find, stone, note }`, each a server time.
- When the value is `null` (my first visit), write all five as `now()` on leaving the cover. Nothing carries a
  ribbon on a first visit: the opening scene is the welcome.
- An entry is new when its `at` is greater than the stored time for its kind. For notes: the partner's `at` only.
- A chapter's time is set to `now()` when I leave the chapter (route change or page hidden), not when I enter,
  so ribbons stay visible while I browse. Viewing a page with an unread note does the same for that note through
  a per-session set; the stored `note` time moves when no unread notes remain or when the What's new line for
  notes is tapped and its pages have been shown.
- A value never moves backwards: write `max(stored, now())`.

### 4.4 Page of the day

`pageOfTheDay(pages, day, raftId)`:

1. `pool` = pages with `at` at least 7 days before the start of `day`, excluding `one`, sorted by `id`.
2. Empty pool: return `one`.
3. Anniversary first: if any page in `pool` has the same month and day as `day` in an earlier year, pick only from
   those. (29 February pages match only on 29 February.)
4. Otherwise pick from `pool`.
5. The pick is `rng(raftId + '|page|' + day).pick(list)`.

Both phones get the same page when they hold the same data and the same local date. It is not stored. If the
list changes during the day (a sync lands), the shown page is held for the session.

### 4.5 Two opinions, one line

`compareOpinions(a, b)` returns a line key, using `opinionOf` from the world kit for both otters:

| Pair | Line |
|---|---|
| both `loves` | "Both of them would move in with it." |
| same, `likes` | "Agreed: a good one." |
| same, `unsure` | "Neither is quite sure. They looked at it for a long time." |
| same, `not-for-me` | "Unanimous. It has been left exactly where it was." |
| `loves` with `not-for-me` | "This has been discussed at length." |
| any other mix | "They're each a little bit right." |

Solo Raft: no comparison line.

### 4.6 "How it arrived" lines

From `via`, `giftedBy`, `meta`: `voyage` with a known `destinationId` or `from` "Came home from {place}." ·
`gift` "A gift from {name}." (to me) or "You gave this one." (from me) · `wrack` "Washed up on the tideline." ·
`tide-pool` "From the Tide Pool." · `season` "From {season track}." or "Picked up along the season." ·
`keystone` "Came with a Keystone." · `starter` "Here since the start." · `market`, `pearl-shelf` "From the
Tideline Market." · `loom` "Woven on the Kelp Loom." · `build` "Built in the Holt." · anything else: no line.

The goods kit hides unopened parcels from their receiver. This module only uses `useInventory`, never
`getOwned`, for lists, and a direct URL to an item that is absent from `useInventory({ owner: 'any' })` shows the
"drifted off" state, so a gift cannot be spoiled here.

### 4.7 Keystones: evaluation and storage

**Facts.** A hook collects one snapshot of cumulative numbers; `deriveKeystones` is pure.

```ts
interface CoveFacts {
  tidesTogether: number; pearlsFromHalves: number; nightsRafted: number;   // useCoveTotals()
  poolTiers: number;            // useStats('pet-cove-kit'): me + partner, modes['pool-tier'].plays
  voyages: number;              // useStats('pet-voyages'): me.plays + partner.plays (one record per voyage)
  voyagesJoint: number;         // same, vs.partner.plays
  voyagesLong: number;          // same, modes.long.plays
  canopies: number;             // useStats('pet-holdfasts'), modes.canopy.plays, summed
  discoveries: number; discoveriesBoth: number;   // useDiscoveries(); both = by.length >= 2
  places: number;               // distinct destinations among discoveries (from DESTINATIONS[].discoveries)
  keepsakes: number;            // distinct itemId, kind keepsake, any owner
  setsWhole: number;            // useSetProgress(), owned === total
  postcardPlaces: number;       // distinct postcard itemId
  neighbours: number; facts: number; coves: number;    // useNeighboursMet, useFacts, revived in useHiddenCoves
  bothStage: number;            // min stageIndex of the two otters; 0 while solo
  sketches: number; spreads: number;                   // v2: distinct visitors, completed spreads
  mine: { tides: number; giftsOpened: number; wearables: number };
  // tides: useTides().mine · giftsOpened: my visible items with giftedBy set · wearables: distinct, owner me
}
type KeystoneDef = {
  id: string; arch: ArchId; scope: 'raft' | 'own'; metric: MetricId; at: number;
  title: string; line: string; icon: string; reward?: { shells?: number; pearls?: number };
  wants?: 'pools' | 'coves';    // left out of the set until that chapter is built
};
function deriveKeystones(facts: CoveFacts, defs: readonly KeystoneDef[]): Set<string>;  // facts[metric] >= def.at
```

Every metric only rises, except that items can be sent back or given away. **A raised stone stays raised**: the shown set is
the stored documents united with what `deriveKeystones` says now.

A missing or unloaded input counts as 0. That is always safe: it can delay a stone, never raise a wrong one. A
stats record for a module that is not built is simply 0.

**When it runs.** Only inside this feature (a `KeystoneRunner` mounted in `App`), after `useGoodsReady()`, the
stats hooks and `useStoryInputs().ready` have settled, debounced by 1000 ms after the last change. The widget
never writes. No other screen toasts for a Cove Keystone.

**Raising Raft stones** (needs the server):

1. `fresh` = derived Raft ids with no document in `pet-almanac.keystones`.
2. `early` = the `pet-almanac.book/raft` document is absent or has no `settledAt`.
3. `db.batch` of `set(id, { at: now(), by: me, early, v: value, paid: false }, { ifRev: 0 })` for all of them.
4. `ConflictError`: the partner's phone raised at least one. Recompute `fresh` from the refreshed cache and retry,
   at most three times, then write the remainder one by one, ignoring conflicts.
5. `OfflineError`: stop. The screen already draws the derived stones; the runner tries again on reconnect.
6. For the ids this phone created: pay (below). Then, if the book had no `settledAt`, merge
   `{ settledAt: now() }` into it.

**Paying.** For every Raft document with `paid: false` that is mine, or is older than 60 s:
`rewards.grant({ feature: 'pet-almanac', reason: 'Keystone: ' + title, ...reward, key: 'pet-almanac:keystone:' + id,
uncapped: true })`, then merge `{ paid: true }`. The key makes repeats harmless, so this step doubles as repair
after a closed tab. `duplicate: true` counts as paid; `queued: true` leaves `paid` false for a later pass.

**Own stones** are plain private writes, work offline and **pay nothing**: the wallet and its ledger are shared,
and a payment would tell the partner about a private milestone. Set
`pet-almanac.own/<memberId>.<id>` with `{ at, early }`.

**Dates.** The app notices stones when Field Notes is opened, not when they happened. The sheet says "Noticed 3
March", or for early ones "From before this book was opened". It never invents a date.

**The opening.** On my first visit (`seen` is `null`), after the runner's first pass or 2.5 s, whichever is
first: Page One turns over, all raised stones drop into a pile, the header reads "You two have been busy." with
"{n} stones were already here", and one button "Leaf through". With no stones: "A fresh book. Page one is
already yours." The partner gets their own opening on their first visit, with the same stones.

**Later stones.** When new stones appear for me (stone `at` later than my `seen.stone`) and I open the cover:
one stone: a small card with its name and line that settles onto the What's new list. Two or more: one combined
line. Never a modal, never a queue of toasts.

### 4.8 Nearly there

Candidates: unraised Raft defs whose metric has a phrase in `FORWARD` (6.2), with `value / at >= 0.6`. Exclude
`bothStage` always (it would point at whichever otter is younger). At most one per metric (the lowest `at`), sort
by ratio descending, then by `id`; take three. Text: `FORWARD[metric](at - value)`.

### 4.9 Margin notes

- Allowed on `one`, `card`, `keep`, `find`, Raft `stone`, and `spread` pages.
- Document id `<pageKey>.<memberId>`. One per member per page. Only the author's phone writes it.
- Text: trimmed, inner line breaks collapsed to one, at most 140 characters. Stamp: one of the six ids.
- Saving an edit replaces text and stamp and sets `at` (so it reads as new to the partner) only when the text
  changed. Changing only a stamp does not mark it new.
- "Rub it out" deletes the document with a 5 second Undo that sets it again.
- The page can vanish (an item sent back). Its notes stay stored and reappear if the item does.
- No notification, no push, no feed post. The partner finds it. That is the charm of a margin.
- No reward. Writing to each other is not a chore.

### 4.10 Terrace Pools: who sees what [v2]

30 visitors form 15 spreads of two (6.4): 10 ordinary spreads, 5 rare.

**Sides.** For each spread, `flip = rng(raftId + '|side|' + spreadId).chance(0.5)`. The founder (first in
`useMembers()`) finds visitor `a` when `flip` is false and `b` when true; the partner finds the other. So each
member has 10 ordinary and 5 rare visitors of their own, and every spread needs one from each side.

**Ordinary visitor of the day.** With `D` = whole days from 2020-01-01 to my local day, `mine` = my 10 ordinary
visitors sorted by id:

```
cycle = floor(D / 10);  order = rng(raftId + '|pool|' + memberId + '|' + cycle).shuffle(mine);  visitor = order[D mod 10]
```

Every visitor on my side turns up once in each ten-day cycle, so nothing depends on luck or on any one day. If the
first of a cycle equals the last of the previous cycle, swap positions 0 and 1.

**Rare visitor.** During a low-low window (`tideState(now).lowLowWindow`), one extra visitor is present for the
whole 48 hours. With `W` = the index of the nearest new or full moon, taken from the kit's
own window so the two can never disagree (`W = round((windowEndsAt - DAY - EPOCH) / HALF)`, where `windowEndsAt` comes from
`tideState(now)` and `config.ts` holds `DAY = 86_400_000`, `EPOCH = Date.UTC(2000, 0, 6, 18, 14)` and
`HALF = 29.530588853 * DAY / 2`; the world kit does not export its constants), the same shuffle runs over my 5 rare visitors with `W` in
place of `D` and 5 in place of 10. Every rare visitor returns within five windows (about ten and a half weeks).

**Solo path.** While the Raft has one member, that member finds both sides: 20 ordinary and 10 rare, with cycle
lengths 20 and 10. Once paired, **Beeline's delivery** keeps spreads finishable by one person: on days with
`D mod 3 == 2`, if there is a spread where my page was sketched at least 10 days ago and the other page has no
sketch, the oldest such visitor from the other side is added to my pools with "Beeline knew the way." This is
worded as a visitor arriving and never mentions the partner. Ordinary deliveries can come any such day, rare
ones only on such days inside a window.

### 4.11 Sketching [v2]

- Input through `createInput` on a `GameCanvas`. Up to 4 strokes. The ring starts at first touch and only runs
  while the finger is down. At 10 s of ink the drawing stops accepting input and moves to the result after 400 ms.
- **Coverage** = share of outline sample points (96, evenly spaced) within 6 units (of a 100-unit square) of any
  drawn segment. It chooses the caption only: 0.85 and up "Spitting image." · 0.55 and up "You'd know it
  anywhere." · below "Bold. Beeline says he'd sit for you again." Coverage is not stored and not shown as a number.
- **There is no fail.** A drawing with at least one stroke of 5 or more units can be kept.
- "Join the dots": 8 numbered dots on the outline, tapped in order, each a 44 px target; draws straight lines.
  "Let your otter draw it": the outline draws itself with a slight wobble, stored with `mode: 'otter'`. All three count the same.
- **Storage**: strokes simplified (Ramer-Douglas-Peucker, epsilon 0.8 units), rounded to integers 0 to 100, at most
  240 points in all, encoded as `"x,y x,y;x,y ..."`. Under 2 KB.
- Keeping a visitor again replaces my drawing, keeps `firstAt`, and adds 1 to `times`.
- **Spread completion**: when both visitors of a spread have at least one sketch by anyone, whichever phone sees it creates
  `pet-almanac.spreads/<spreadId>` with `ifRev: 0`; the winner grants the reward (7). `together` is true when
  the two pages have different artists.
- After every kept sketch: `syncHiddenCoves({ sketches: <distinct visitors sketched> })`.
- You draw and take nothing: no visitor is ever collected, moved or fed.

### 4.12 Otterpedia halves [v2]

Twelve cards (6.5) are written in two halves. Each member's half is fixed by the same `flip` rule as spreads
with the card id. A half is readable by both once its owner has unlocked the card. The card reads "The other
half is on another page" until both are in. If a card has been half open for 10 days, or the Raft has one
member, the second half opens by itself. This needs R4 (11.5); without it every card stays whole.

### 4.13 Seasons [v3]

- **Instance** id: `<year>-<seasonDef.id>`, where year is the calendar year of the season's first month in the
  Raft's hemisphere. Northern January 2027 belongs to `2026-lantern-float` (December start); southern January
  2027 to `2026-high-canopy`.
- **Spans.** A track counts days while it is the walked one. Its document holds
  `spans: { from: LocalDay; to?: LocalDay }[]`. Exactly one track has an open span.
- **Turning of the season.** On open, if the current instance has no document, create it with an open span from
  today (`ifRev: 0`) and close the previous one with `to` = yesterday. Exception: a track the couple resumed by
  hand stays the walked one until it is finished.
- **Resuming.** "Pick this one up again" closes the open span at yesterday and opens one on the chosen track
  from today. If a span's `to` would be before its `from`, drop the span. Done with `db.batch` and both `ifRev`
  values; on `ConflictError` re-read and show the current state.
- **Points.** `seasonPoints(spans, counts) = Σ over spans (days + bothDays × 0.5)`, where `days` is the number of
  days in the span on which at least one partner had a tide day, and `bothDays` those on which both did. The
  numbers come from a kit export that returns only these totals (R2). `reached` comes from
  `seasonProgress(def, points)`, which floors.
- **No gaps shown.** The screen shows points as steps along a path. It never shows a calendar, a day count out of
  the season's length, or which days counted.
- **Collecting.** On open, for each step `k <= reached` not in `collected`: `db.update` adds
  `collected[k] = now()` (if present, abort by **throwing** inside `fn` and catching it outside: returning `undefined`
  from `db.update` deletes the document), and the phone that added it grants the reward, keyed. A keyed repair
  pass runs for steps collected in the last 7 days.
- When a walked track is finished, the current season's track becomes the walked one from the next day.
- Tracks never expire. Hemisphere and on/off come from `useCoveSettings()`. Changing the hemisphere affects which
  track is created next and never alters existing ones.

### 4.14 Edge cases

| Case | Behaviour |
|---|---|
| Both phones open for the first time at once | Each batch is compare-and-set; one wins, the other finds the documents there. One payment per stone. |
| Partners in different time zones | Page of the day and pools use each phone's local day. Stones and notes use server time. |
| Two devices of one member | Same documents, same private settings; own stones have fixed ids. |
| Catalog item removed in an update | `getItem` returns undefined: skip the item in lists; its notes stay stored. |
| Keystone id removed from the code | The stored document is ignored. Ids are never reused. |
| Thousands of pages | Not expected (at most about 200 in a year). Lists over 60 rows render in batches of 40 on scroll. |
| Partner leaves the Raft | Their notes and lines stay, signed with the stored otter name if known, else unsigned. |
| Clock wrong on the phone | `now()` is server-corrected; `day.today()` follows it. |

---

## 5. Data model

All through `@/core/sdk`. Collections and ids:

| Collection / id | Shape | Written by | Privacy | Concurrency | Stage |
|---|---|---|---|---|---|
| `pet-almanac.book` / `raft` | `BookDoc` | either | shared | merge | v1 |
| `pet-almanac.keystones` / `<keystoneId>` | `StoneDoc` | either | shared | create with `ifRev: 0`; `paid` by merge | v1 |
| `pet-almanac.own` / `<memberId>.<keystoneId>` | `OwnStoneDoc` | that member | **private** | plain set | v1 |
| `pet-almanac.margins` / `<pageKey>.<memberId>` | `MarginDoc` | that member | shared | plain set, delete | v1 |
| `pet-almanac.sketches` / `<visitorId>.<memberId>` | `SketchDoc` | that member | shared | plain set | v2 |
| `pet-almanac.spreads` / `<spreadId>` | `SpreadDoc` | either | shared | create with `ifRev: 0` | v2 |
| `pet-almanac.seasons` / `<instanceId>` | `TrackDoc` | either | shared | `ifRev`, `db.update` | v3 |

```ts
interface BookDoc { settledAt?: number }
interface StoneDoc { at: number; by: MemberId; early: boolean; v: number; paid: boolean }
interface OwnStoneDoc { at: number; early: boolean }
interface MarginDoc { page: string; by: MemberId; text: string; stamp?: StampId; at: number }
type StampId = 'paw' | 'shell' | 'heart' | 'star' | 'laugh' | 'again';
interface SketchDoc { visitor: string; by: MemberId; strokes: string; mode: 'trace' | 'dots' | 'otter';
                      firstAt: number; at: number; times: number; tide: 'ordinary' | 'low-low' }
interface SpreadDoc { at: number; by: MemberId; together: boolean; paid: boolean }
interface TrackDoc { def: string; spans: { from: LocalDay; to?: LocalDay }[]; resumed: boolean;
                     collected: Record<string, number>; finishedAt?: number }
```

Settings: `useMySetting('pet-almanac.seen', null)`, `useMySetting('pet-almanac.cover', { pageOfDay: true })`.
Device-only (component state): current sort, unsaved margin text. Ephemeral channel traffic: none.

**Read from kits, through their hooks only**: inventory, sets, discoveries, facts, neighbours, coves, tides, cove
totals, otter profiles, platform stats. This module never opens another module's collection.

Volume after a year: at most 50 stones, a few dozen notes, 60 sketches, 15 spreads, 4 to 5 tracks. Every
collection is loaded whole.

---

## 6. Content needed

Tone: dry, warm, brief; a naturalist who is fond of the subject. One idea per line. Lines are about the couple or
the coast, never about performance. The Cove's banned words (`_overview.md`) apply to every string and are
enforced by a content test. All names and lines are original.

### 6.1 Keystones: 50 (names and thresholds final; the builder writes the remaining lines and icons)

Reward sizes: S = 10 Shells, M = 20, L = 40, P = 20 Shells and 1 Pearl. Own stones: none.

| Arch | id | Title | Metric ≥ | Reward |
|---|---|---|---|---|
| Tides (7) | `three-tides` | Paws Wet | tidesTogether 3 | S |
| | `known-to-the-tide` | Known to the Tide | tidesTogether 15 | S |
| | `fifty-tides` | Fifty Tides In | tidesTogether 50 | M |
| | `worn-smooth` | Worn Smooth | tidesTogether 120 | L |
| | `both-paddling` | Both Paddling | bothStage 1 | S |
| | `good-foragers` | Two Good Foragers | bothStage 3 | M |
| | `part-of-the-coast` | Part of the Coast | tidesTogether 250 | P |
| Rafted (7) | `first-pearl` | Two Halves, One Pearl | pearlsFromHalves 1 | S |
| | `string-of-pearls` | A String of Them | pearlsFromHalves 15 | M |
| | `first-night` | First Night Rafted | nightsRafted 1 | S |
| | `held-by-kelp` | Held by Kelp | nightsRafted 15 | M |
| | `pool-rises` | The Pool Rises | poolTiers 1 | S |
| | `brimming` | Brimming | poolTiers 12 | M |
| | `matched-set` | Matched Set | pearlsFromHalves 60 | P |
| Voyages (6) | `first-paddle` | First Paddle Out | voyages 1 | S |
| | `both-aboard` | Both Aboard | voyagesJoint 1 | S |
| | `past-the-headland` | Past the Headland | voyagesLong 1 | S |
| | `regulars` | Regulars at the Stack | voyages 12 | M |
| | `room-for-two` | Room for Two | voyagesJoint 15 | P |
| | `long-way-round` | The Long Way Round | voyages 50 | L |
| Finds (7) | `pockets-full` | Pockets Full | discoveries 8 | S |
| | `four-waters` | Four Different Waters | places 4 | S |
| | `seen-by-both` | Seen by Both | discoveriesBoth 10 | M |
| | `curious-company` | Curious Company | discoveries 24 | M |
| | `off-the-chart` | Everywhere on the Chart | places 8 | M |
| | `rock-by-rock` | Rock by Rock | discoveries 48 | L |
| | `whole-coast` | The Whole Coast | discoveries 64 | P |
| Shelf (5) | `shelf-begins` | A Shelf Begins | keepsakes 6 | S |
| | `whole-set` | The Lot | setsWhole 1 | M |
| | `needs-more-shelf` | Needs More Shelf | keepsakes 25 | M |
| | `you-were-here` | You Were Here | postcardPlaces 7 | M |
| | `four-full-shelves` | Four Full Shelves | setsWhole 4 | L |
| Company (6) | `waving-terms` | On Waving Terms | neighbours 8 | S |
| | `did-you-know` | Did You Know | facts 12 | S |
| | `up-to-the-light` | Up to the Light | canopies 1 | M |
| | `someone-answered` | Someone Answered | coves 1 (`wants: coves`) | S |
| | `frankly-an-expert` | Frankly, an Expert | facts 40 | M |
| | `three-lamps` | Three Lamps Lit | coves 3 (`wants: coves`) | P |
| Pools (4) | `first-sketch` | First Sketch | sketches 1 (`wants: pools`) | S |
| | `both-pages` | Both Pages | spreads 1 (`wants: pools`) | S |
| | `steady-paw` | Steady Paw | sketches 20 (`wants: pools`) | M |
| | `field-guide` | A Proper Field Guide | spreads 10 (`wants: pools`) | P |
| Just yours (8) | `one-kind-thing` | One Kind Thing | mine.tides 1 | none |
| | `getting-the-hang` | Getting the Hang of It | mine.tides 14 | none |
| | `good-to-yourself` | Good to Yourself | mine.tides 50 | none |
| | `something-for-me` | Something for Me | mine.giftsOpened 1 | none |
| | `well-looked-after` | Well Looked After | mine.giftsOpened 8 | none |
| | `full-peg-rail` | A Full Peg Rail | mine.wearables 10 | none |
| | `steady-water` | Steady Water | mine.tides 120 | none |
| | `deep-keel` | Deep Keel | mine.tides 250 | none |

The last row of each arch is its crown stone. v1 ships 44; the six with `wants` arrive with their chapters.
None is about consecutive days, none has a deadline, and all count from the beginning of the Raft.

Example lines (at most 90 characters):

- Paws Wet: "Three days with a bit of kindness in them. The water noticed."
- Known to the Tide: "It comes in, it sees you two, it nods."
- Worn Smooth: "All that small steady water does something, in the end."
- First Night Rafted: "Wrapped in the same kelp, drifting nowhere in particular."
- Two Halves, One Pearl: "One brought half. The other brought half. Neither made a fuss."
- Past the Headland: "Further than the rocks you know. Home in time to tell it."
- Needs More Shelf: "There was a plan for this shelf. The shelf has been overruled."
- The Lot: "Every last piece of something. Feels rather good, doesn't it."
- On Waving Terms: "The coast has started saying hello first."
- One Kind Thing (own): "You did one good thing for yourself. That was the hard one."
- Well Looked After (own): "Somebody keeps thinking of you. You know who."

### 6.2 Forward phrases

One function per Raft metric except `bothStage`, singular and plural. Examples: `tidesTogether` "3 more tides
together" · `voyages` "1 more voyage" · `discoveries` "4 more things to stumble on" · `keepsakes` "2 more finds
for the shelf" · `nightsRafted` "5 more nights in the kelp" · `neighbours` "2 more neighbours to wave at".

### 6.3 Cover, chapter and empty-state lines

About 40 strings: chapter count lines, empty states (given in section 3), Beeline's daily pool lines (20, v2)
and 12 cover asides shown under the title, picked by day. Aside examples: "Slightly damp, entirely legible." ·
"Somebody has pressed a bit of kelp in here." · "The corner of this page has been nibbled." · "Smells faintly of
clam. In a good way." · "Handwriting: mostly otter."

### 6.4 Terrace Pools: 30 visitors in 15 spreads [v2]

```ts
interface Visitor { id: string; name: string; spread: string; page: 'a' | 'b'; rare: boolean;
  zone: 'splash' | 'middle' | 'low'; outline: [number, number][][];   // 1 to 3 closed or open lines, 0..100 square
  colours: [string, string, string]; note: string; alt: string }
interface Spread { id: string; title: string; rare: boolean; line: string }
```

| Spread | Title | Page a | Page b | Rare |
|---|---|---|---|---|
| `stuck-fast` | Stuck Fast | limpet | acorn barnacles | |
| `soft-doors` | Soft Doors | aggregating anemone | California mussel | |
| `borrowed-homes` | Borrowed Homes | hermit crab | turban snail | |
| `five-ways` | Five Ways at Once | ochre sea star | bat star | |
| `sideways` | Sideways People | striped shore crab | porcelain crab | |
| `under-the-ledge` | Under the Ledge | northern clingfish | penpoint gunnel | |
| `slow-grazers` | Slow Grazers | periwinkle | lined chiton | |
| `green-rooms` | Green Rooms | sea lettuce | feather boa kelp | |
| `nearly-glass` | Nearly Glass | broken-back shrimp | skeleton shrimp | |
| `pink-places` | Pink Places | coralline crust | strawberry anemone | |
| `frills` | Frills | opalescent nudibranch | sea lemon | yes |
| `many-arms` | Many Arms | red octopus | sunflower sea star | yes |
| `pincushions` | Pincushions | purple sea urchin | brittle star | yes |
| `big-and-quiet` | Big and Quiet | gumboot chiton | giant acorn barnacle | yes |
| `in-disguise` | In Disguise | decorator crab | feather duster worm | yes |

Rare visitors are drawn in the `low` zone, which only opens in a low-low window. Notes are at most 110 characters, true, and
hedged where the science is. Examples:

- Limpet: "Grazes about at high water, then goes home to its own spot on the rock."
- Hermit crab: "The house is second-hand. The confidence is original."
- Turban snail: "When it is finished with the shell, somebody will be along for it."
- Northern clingfish: "Holds on with its belly. Unbothered by waves, mostly."
- Coralline crust: "Looks like spilled paint. Is, in fact, alive."
- Sea lemon: "A slug, technically. Smells a bit like lemons, people say."
- Sunflower sea star: "Two dozen arms or so, and rare these days. Seeing one is news."
- Gumboot chiton: "The biggest of its family. Known, fondly, as the wandering meatloaf."
- Decorator crab: "Wears bits of the neighbourhood. Changes with the neighbourhood."

### 6.5 Otterpedia halves [v2]

Twelve existing cards from the kit split in two, chosen where the fact has two natural sides. Structure
`{ factId, halves: [string, string] }`, each half a full sentence of at most 110 characters that is true and
readable by itself. Examples:

- Fur: "Sea otters have the thickest fur known, up to about a million hairs in a patch the size of a postage
  stamp." / "They have no blubber, so all that grooming is how they stay warm."
- Rest: "Sea otters often wrap themselves in kelp before they doze." / "Otters resting together are called a raft."
- Tools: "Sea otters use rocks to open shells." / "Some seem to favour one paw, and one rock."

### 6.6 Seasons and coves

Tracks, coves, cousins and their lines come from the world kit. This module adds four "finished" lines, one per track,
for example the Welling Table: "Everybody ate. Somebody is still eating."

### 6.7 Solo wording

Every string that says "you two", "together" or "both" has a solo form in `strings.ts`, picked by
`usePartner() === null`. "You two have been busy." becomes "You have been busy."

---

## 7. Rewards, notifications, activity-feed moments, stats

| Moment | Reward | Key | Stage |
|---|---|---|---|
| Raft Keystone | Table 6.1; `uncapped: true` | `pet-almanac:keystone:<id>` | v1 |
| Own Keystone | nothing, on purpose (4.7) | | v1 |
| Margin note, browsing | nothing | | v1 |
| Hidden cove revived | Paid entirely by the world kit; add nothing | | v1.1 |
| First kept sketch of my day | 3 Shells | `pet-almanac:sketch:<day>:<memberId>` | v2 |
| Spread completed | 10 Shells; plus 1 Pearl if `together` | `pet-almanac:spread:<spreadId>` | v2 |
| Season step | `SeasonDef.steps[k]`: Shells and Pearl by `rewards.grant`; item by `grantItem(itemId, { to: 'raft', via: 'season', key })`; an unresolved item gives 15 Shells | `pet-almanac:season:<instanceId>:<k>` | v3 |

Totals over the life of a Raft: the 36 Raft stones in v1 pay 660 Shells and 4 Pearls; all 42 pay 750 Shells and
6 Pearls. A unit test sums the table and asserts exactly these numbers, so a change to them is deliberate.

These Pearls are the platform's "shared milestone" kind (PLATFORM section 11): once in the life of a Raft, keyed, months
apart. They come on top of the repeating sources listed in the domain overview, whose table does not name them yet. Two of
them (`part-of-the-coast`, `whole-coast`) can be reached mostly by one partner; the Pearl still goes to the shared purse.

**Notifications.** None, in any stage. No push, no inbox item: not for a note, a rare tide or a season.

**Activity feed** (keyed, so two phones make one entry):

| Moment | Text | Rule |
|---|---|---|
| Raft Keystone, not early | "raised a Keystone: First Paddle Out" with `together: true`, link to the stone, key `pet-almanac:stone:<id>` | by the phone that created it; at most 2 per run, more become "raised {n} Keystones" with key `pet-almanac:stones:<day>` |
| First opening of the book | "opened Field Notes. {n} stones were already in it" (`together: true`), key `pet-almanac:opened` | once per Raft, only if n > 0 |
| Spread completed (v2) | "filled both pages: Frills", key `pet-almanac:spread:<id>` | only when `together` |
| Season track finished (v3) | "walked the whole of Lantern Float", key `pet-almanac:track:<instanceId>` | |

Never posted: own stones, margin notes, single sketches, page views.

**Stats.** v1 records none: browsing is not a play. v2: `stats.record('pet-almanac', { result: 'done', mode:
'spread', vs: 'partner' or 'solo', key: spreadId })`, once, by the phone that completed it. No per-member
sketch counts.

---

## 8. Juice and delight

- **Page turns.** Moving into a page: 220 ms slide with a 6 degree lift and `sfx.play('flip')`. Back: the
  reverse. Reduced motion: 120 ms cross-fade.
- **Postcard flip.** 3D flip, 380 ms, `sfx.play('flip')` and `haptics.light()`. The written lines fade in one
  after the other, 150 ms apart, as if just written, the first time I see that card only.
- **Stones settling** (the opening and every new stone): each stone drops 40 px with a squash, `sfx.play('place')`
  pitched a little lower each time, `haptics.light()` for the first three. More than 8 stones: they drop in groups so the
  whole scene ends within 2.4 s. A crown stone gets `sfx.play('success')`, `celebrate('shells')`, and the
  driftwood frame floats off the bottom of the arch. The scene is skippable by a tap.
- **Opinions.** Bubbles pop in with each otter's call (`playOtterCall`, `chirp` for loves and likes, `hum` for unsure,
  `hah` for not-for-me), the partner's otter 300 ms after mine, faces matched to the opinion (`delighted`,
  `happy`, `thoughtful`, `cheeky`).
- **Margin notes.** The saved note writes itself left to right over 500 ms with a soft pencil sound (three short
  `sfx.tone` ticks). A stamp lands with `sfx.play('pop')` and a 5 degree wobble.
- **Page corners.** Each page has seeded, tiny decorations (a water ring, a kelp press, a paw smudge). Tapping a
  paw smudge three times makes a small otter peek over the page edge (`pose: 'peek'`), chuckle and drop back. No
  reward and never explained.
- **The nibbled corner.** On about one day in twenty (`rng(raftId + day)`), the cover corner is missing, with the
  aside "The corner of this page has been nibbled."
- **Cove revival (v1.1)**: a lamp lights on the chart, light spreads along the coast for 1.6 s, `sfx.play('pearl')`,
  the cousin pops up and waves, then the decor drops in.
- **Pools (v2)**: water ripples away from the finger, ink spreads slightly into the paper, and on "Keep it" the
  drawing fills with colour from the first stroke outward over 700 ms. In a low-low window the scene pans down to
  a pool that is otherwise under water.
- **Seasons (v3)**: collected steps light along the path with one rising tone each.

---

## 9. Accessibility and settings

- All targets at least 44 px, stones 48 px. No action needs a swipe, drag or hold: arrows exist beside swiping, "Turn over"
  beside tapping the card, "Join the dots" and "Let your otter draw it" beside tracing.
- Every drawing has a text description: postcards "Postcard from {place}, {view}", stones "{title}. {line}",
  moon "Full moon". Decoration is `aria-hidden`. The arches are an ordered list to a screen reader.
- The postcard back is in the DOM as a labelled region; flipping moves focus to it and announces "Back of the
  card". The hidden side is `inert`.
- New ribbons carry the word "New", rarity its word, certainty its label: nothing by colour alone.
- Handwriting styles keep body size (at least 16 px) and full text contrast. Both themes use tokens only; page paper is
  `surface`, never fixed cream.
- `useReducedMotion()`: no tilt, flips become fades, stones appear in place, no peeking otter animation (it
  appears still for 1 s).
- Text survives 200% zoom and 360 px width with no horizontal scroll. The chapter grid falls to one column above 130% text
  size.
- Sound and haptics follow the global preferences and never carry information alone.

Settings (menu on the cover):

| Setting | Scope | Default |
|---|---|---|
| "Turn up an old page each day" | mine (`pet-almanac.cover`) | on |
| "Seasons" on or off, hemisphere | links to Cove settings; not stored here | v3 only |

Manifest values: title "Field Notes"; tagline "Everything the two of you have found."; icon 🧭; shelf
`remember`; models `['shared-state']`; soloPlay `full`; offlineSolo true; needsPartner false; minutes 2; status
per PLATFORM; keywords postcards, album, keepsakes, scrapbook, discoveries, keystones, milestones, collection,
otter facts; quick action "Open the postcards" (`/postcards`). No `todayItem`: a memory book is not a task.
Description: "A damp-cornered sketchbook of everything your otters have seen, kept and done. Read the postcards you
wrote, find out what each otter thought, and scribble in the margins for each other."

---

## 10. Acceptance checklist

v1:

1. A brand-new Raft opens Field Notes and sees Page One with its otter or otters and date; no error, no empty
   grid, no locked tile.
2. With seeded history, the first open drops in all qualifying stones as one scene of at most 2.4 s, the stones
   are marked early, and the wallet rises by exactly the sum of their rewards.
3. Reloading, reopening on a second device, or opening both phones at once never pays a stone twice, and both
   phones list the same stones with the same dates.
4. Closing the tab between the stone's creation and its payment: the next open on either phone (after 60 s for the
   partner's) pays it once.
5. Offline: every v1 screen opens with cached data; qualifying stones are visible; after reconnect they are stored
   and paid.
6. A postcard shows both written lines under the right otters, marks stand-in lines as such, and links to its
   discovery and voyage. A postcard with only `line1` and `line2`, and one with empty meta, both render.
7. Turning a postcard over works by tap, by button and by keyboard, and with reduced motion on.
8. Sets show only owned pieces, "so far" counts, and the whole-set ribbon; no screen in the module contains the
   text "0 of" or a silhouette of something not owned.
9. A discovery shows both otters' opinions, equal on both phones, and the right comparison line for all pairs in
   4.5.
10. An unopened parcel addressed to B is not visible on B's phone in Keepsakes, by direct URL, on the cover, or in
    B's own Keystones.
11. Own Keystones appear only on their owner's phone; they are absent from the partner's synced data, the feed and the
    wallet ledger.
12. "Nearly there" shows at most three rows, never one about otter stages, and none below 60%.
13. New ribbons appear for things that arrived since my last visit to that chapter, differ per member, and never appear
    on a first visit.
14. **Two phones.** A opens a postcard and writes "Best clam of my life" with the paw stamp. B, with the cover
    open, sees "A note in the margin from A" within two seconds, opens the page, reads it, and adds a note. A
    sees B's note live. A edits; B sees the edit. A rubs it out, taps Undo, and it is back on both. No
    notification was sent.
15. **Two phones.** One raises the twelfth voyage through the dev seed while both have Keystones open: the stone
    settles on both, one feed entry exists, 20 Shells arrive once.
16. Both phones on the same date show the same page of the day; it is at least 7 days old or Page One.
17. Content test: 50 unique Keystone ids; titles at most 28 and lines at most 90 characters; no banned word in any string;
    reward totals equal to those in section 7.
18. 360 px wide, both themes, 200% zoom: no horizontal scroll and no clipped text on any v1 screen.

Later stages add:

19. v1.1: "Send word to the cove" pressed on both phones at once revives it once, with one Pearl; offline it
    shows the signal line and changes nothing.
20. v2: for 200 random Raft ids, the two members' visitor lists never overlap and together hold all 30; each member
    meets all 10 of their ordinary visitors in any full cycle and all 5 rare ones in five windows.
21. v2: one active partner can finish every spread; a solo Raft can too.
22. v2: a scribble can be kept; tracing, dots and otter-drawn sketches count alike; no score is stored.
23. v3: points for a span equal days plus half of shared days; a resumed track counts from the day it was resumed; no step
    pays twice; switching seasons off hides the chapter and loses nothing.

---

## 11. Build notes

### 11.1 Size and files

Target for v1: 1900 to 2400 lines including content and tests. v1.1 adds about 350, v2 about 900, v3 about 450.

```
feature.ts                 manifest (section 9)
App.tsx                    routes, presence, KeystoneRunner, seen tracking
Widget.tsx
config.ts                  every number in this spec, CHAPTERS (which are built)
strings.ts                 all UI copy with solo forms
types.ts
logic/pages.ts             page list, pageKey, pageOfTheDay                   + test
logic/postcard.ts          parsePostcard                                       + test
logic/keystones.ts         deriveKeystones, nearlyThere                        + test
logic/opinions.ts          compareOpinions                                     + test
logic/seen.ts              what is new, monotonic update                       + test
data/useFacts.ts           useCoveFacts(): CoveFacts from kit hooks and stats
data/stones.ts             raise, pay, repair                                  + test (fake db)
data/margins.ts            save, remove, undo
content/keystones.ts       50 definitions, FORWARD                             + content test
ui/Cover.tsx  PageOne.tsx  Postcards.tsx  Postcard.tsx  Keepsakes.tsx  SetPage.tsx  ItemSheet.tsx
ui/Places.tsx  Place.tsx  DiscoveryPage.tsx  Arches.tsx  StoneSheet.tsx  Opening.tsx  Margin.tsx  PageFrame.tsx
dev/seed.ts                development only (11.3)
e2e.play.mjs  README.md
later:  ui/Otterpedia.tsx  Coves.tsx · logic/pools.ts  trace.ts  content/visitors.ts  ui/Pools.tsx  Sketch.tsx  Spreads.tsx ·
        logic/season.ts  ui/Seasons.tsx
```

### 11.2 Pure units that need unit tests

| Unit | Cases |
|---|---|
| `deriveKeystones` | each metric one below, at and above its threshold; all zeros gives none; `wants` filtered by built chapters; own and Raft kept apart |
| `raise` and `pay` | two runners against one store; conflict on some ids; offline; closed before paying; duplicate receipt; queued receipt |
| `nearlyThere` | 59% and 60%; two thresholds of one metric; `bothStage` excluded; tie order |
| `parsePostcard` | full meta, trimmed to 8 keys, goods-kit keys, empty meta, unknown crew id, blank line, ids containing dots |
| `pageOfTheDay` | empty, under 7 days, yearly match, 29 February, order of input irrelevant, equal on two phones |
| `pageKey` | short id unchanged, long id hashed, full margin id at most 80 characters |
| `compareOpinions` | all 16 ordered pairs, symmetric |
| `poolsFor` (v2) | partition, cycle coverage, no repeat across a cycle border, solo lists, delivery after exactly 10 days |
| low-low window (v2) | just before, at and just after both edges, using the kit's `tideState`; window index `W` constant through a window and one higher in the next |
| `coverage`, stroke codec (v2) | exact trace, empty, far away; encode then decode is identity |
| `seasonPoints`, `instanceId`, spans (v3) | one partner, both, floor at half points, both hemispheres across New Year, resume, same-day switch back |

### 11.3 Development seed

`dev/seed.ts`, loaded only when `import.meta.env.DEV`, exposes `window.__almanacSeed(preset)` with presets `empty`,
`month` and `year`. It fills data by calling the kits' public functions (`grantItem`, `recordDiscovery`,
`unlockFact`) and `stats.record`, never by writing another module's collections. `e2e.play.mjs` uses `month`.
Tide counts cannot be seeded this way; the scenario covers voyages, finds and shelf stones, and the
unit tests cover the rest.

### 11.4 Build order

1. `logic/` with tests, `content/keystones.ts` with its lint test.
2. Page frame, cover, Page One, postcards, discoveries, keepsakes: read-only, all states.
3. Keystones: runner, arches, opening, paying.
4. Margin notes, new ribbons, page of the day, widget.
5. Two-phone scenario, screenshots in both themes, README.
6. v1.1 if the session has room. It only presents what the world kit already does, and until it ships nobody can
   revive a cove, so it comes before v2.

If time runs short, cut in this order: widget note variant, decor segment in Keepsakes, page-corner decorations.
Never cut: compare-and-set and keyed payment, the unopened-parcel rule, reduced motion.

### 11.5 Risks and requests to file

Requests go in `docs/requests/pet-almanac--<slug>.md`. None blocks v1.

| # | To | Issue and request | Until then |
|---|---|---|---|
| R1 | lead, `meta-seasons`, `pet-world-kit` | `meta-seasons` defines four season paths and asks the pet domain not to run a second set. The brief for this module asks for one. Two tracks fed by the same days would be confusing and would pay twice. **Recommendation:** `meta-seasons` owns the track; v3 becomes a tile linking to `/almanac/paths`, and the world kit's season items move into those paths. | Seasons is not built. |
| R2 | `pet-cove-kit` | If v3 is built: export `useTideTotals(ranges: { from, to? }[]): { days: number; bothDays: number }`, totals only, so no caller can see which day or whose. Nothing exported today provides this. | v3 cannot start. |
| R3 | `pet-goods-kit`, `pet-voyages` | (a) Postcards stop after three views per place, so later voyages leave no card and their written lines are only in Voyages. Suggest `multi: true` for postcards with key `voyage:<id>:postcard`. (b) Settled: Voyages now writes 8 keys (4.2). | The album shows the cards that exist; the parser tolerates missing keys. |
| R4 | `pet-world-kit` | Expose who unlocked each fact (`useFactLog(): { id, by, firstAt }[]`), which `FactDoc` already records. | Fact cards stay whole. |
| R5 | `pet-voyages` | Settled: Voyages now takes opinions from the world kit too, so an otter thinks the same in the story and here. | Nothing to do. |
| R6 | `meta-keepsakes` | The app-wide Logbook also has Keystones and a cairn. Here they are the Cove's own, drawn as arches, and pay small sums. `@/core/keepsakes` exists now, but it pays and toasts its own Keystones, which 4.7 rules out here. **Decision for v1:** keep the own store and register nothing there. | Own store, as specified. |

Other risks:

- **"Keystone" has two meanings in the Cove**: the last growth stage and these stones. Copy here always says "a
  Keystone" or "stones" for milestones and "a Keystone otter" for the stage. "Keepstone" (an otter's rock) never appears on the
  same screen as the word Keystone except in an item's own name.
- **Kits are still being built.** All kit reads go through `data/` so a renamed export is a one-file fix. A kit function that
  throws "pending" is caught there and read as empty.
- **Stats summed across members.** `pet-voyages` and `pet-cove-kit` record a couple event once, on one phone. If either
  changes to recording on both, counts double and stones rise early. A comment at the sum and a note in both
  requests guard this.
- **Joint voyages with a sleeping passenger** may or may not be recorded with `vs: 'partner'`; take the stat as it is.
- **Notes are personal.** Never log them, never put them in a feed post, notification or test fixture with real names.

### 11.6 v1 and later

- **v1**: everything tagged v1. A complete, charming module by itself.
- **v1.1**: Otterpedia, Hidden coves.
- **v2**: Terrace Pools with moon tides, spreads, Otterpedia halves, chapter-two coves that need sketches.
- **v3**: Seasons, subject to R1.
- **Ideas, not planned**: guess which way your partner's otter leaned before turning the bubble; print a page as an
  image for the couple's own photos; a yearly bound volume.

---

## Changes

Corrected against the kits as built and the current `pet-voyages` spec.

- Keystone `three-tides` is titled "Paws Wet"; "Three Good Tides" is the weekly ritual in Reed Notes. The id is unchanged (6.1).
- "From the Tideline Market." (4.6).
- Postcard `meta`: the keys Voyages really writes, and silence about a crew member whose line is not there yet (4.2).
- The low-low window index comes from `tideState().windowEndsAt`; the world kit exports no moon constants (4.10, v2).
- Aborting `db.update` means throwing; returning `undefined` deletes the track (4.13, v3).
- R3(b) and R5 are settled; R6 is decided: own store, nothing registered in `@/core/keepsakes` (11.5).
