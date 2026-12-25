# `pet-holt` — The Holt

Kind: feature · Size: L (upper end) · Priority: 2 · Route: `/f/pet-holt`
Depends on: `pet-otter-kit`, `pet-cove-kit`, `pet-goods-kit` (plus `@/core/*`). Nothing else.
Collections owned: `pet-holt.placements`, `pet-holt.layouts`, `pet-holt.builds`, `pet-holt.me` (private). Two private
per-member settings through `useMySetting` (`pet-holt.sound`, `pet-holt.flags`) and one shared setting (`pet-holt.feed`).
Realtime channel: `pet-holt.live`.
Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/pet/_overview.md`. Numbers are starting values.

Scope tags: **[v1]** ships in the first build; **[later]** is fully specified here so it can be added without
changing any data shape, but is not part of the v1 definition of done.

Platform calls are written against the code in `src/core` as it stands (one shared couple wallet,
`rewards.spend({ feature, reason, shells }) → boolean`, `useMySetting` stored as a private document). Where a
`docs/api/*.md` reference says otherwise at build time, the reference wins and the rule stays the same. Section 12 lists
what changed since the first draft.

---

## 1. Summary and fantasy

The Holt is the otters' den under the driftwood roots: a cutaway doll's-house view with a snug nook for each
otter upstairs and one big commons below, where the den opens onto the water. Everything the two of you bring
home (market finds, voyage keepsakes, woven blankets) gets a place here, and the otters potter about inside it,
sitting, writing, weaving, napping.

It is meaningful for two because it is one home with honest borders. Your nook is yours and nobody rearranges
it. The commons is truly shared: either of you can move anything, nothing can ever be thrown away, and a piece
your partner moved can be put back for a day. Decorate alone at midnight and your partner finds a small paw
flag on the new thing in the morning; decorate at the same time and you watch each other's pieces glide into
place.

---

## 2. Modes and two-player model

**Model: shared state, live when both are in, fully asynchronous otherwise.** There is no host, there are no
turns, and both partners have identical permissions. Both phones draw the same den from the same documents:
the first member (by `joinedAt`, then id) has the **west nook** on the left, the second has the **east nook**
on the right, on both phones.

Who may do what:

| Space | Who arranges it | What can live there |
|---|---|---|
| A nook | Only its owner | The owner's personal pieces and Raft-owned pieces |
| The commons | Either partner, anything | Raft-owned pieces, and personal pieces that their owner carried in |
| The shared chest | Either partner | Raft-owned pieces not on show, and anything lifted out of the commons |
| My drawer ("Mine") | Only me | My personal pieces that are not on show |

Three promises of the commons: **nothing is deleted** (a piece lifted out goes to the shared chest),
**nothing is overwritten** (every move there is a compare-and-set on that piece's own document), and
**a partner's move can be put back for 24 hours** (while the piece is still in shared space).

What each partner sees:

| Moment | Phone A (acting) | Phone B |
|---|---|---|
| A arranges A's nook, B not in the den | Piece lands at once (optimistic; works offline). | Nothing now. On B's next visit the piece is there with a paw flag in A's colour. No notification. |
| A arranges A's nook, B watching | Same. | The piece pops into A's nook within about a second with a soft pop. No flag (B saw it happen). |
| A places a piece in the commons, B away | Piece shows with a faint shimmer until the Raft confirms (under a second), then settles. Needs a connection. | Next visit: paw flag on it. One feed line per partner per day ("put the net hammock in the commons"). |
| Both arranging the commons | A lifts a piece: it rises under A's finger. | The same piece gets a dashed ring in A's colour and cannot be lifted for up to 4 s. When A drops it, it glides to the new cell. |
| Both grab the same chest piece | First write wins; piece lands. | Loser's piece springs back to the chest tab: "{A} got to that one first." It is already visible in the room. |
| Both drop different pieces on the same cells | Both writes succeed (different documents). | The later piece "hops aside" to the nearest free spot, repaired by the phone that dropped it (4.7). |
| A lifts B's lamp out of the commons | Lamp goes to the shared chest. Toast with Undo for 6 s. | Lamp is in the chest tab. In the commons, nothing marks a gap. For 24 h, B's chest row for it offers "Put it back where it was". |
| A tries B's nook | Read-only. "This nook is {B's otter}'s to arrange." | Nothing. |
| A applies a commons plan | Room rearranges in one atomic batch; "Before 'Guests coming'" is saved automatically. | Pieces glide if watching; otherwise flags on new arrivals. B can apply "Before 'Guests coming'" to restore everything. |

**Partner away or offline:** everything works. My nook is fully editable with no connection at all. The commons
and the chest need the Raft to be reachable (because of compare-and-set); offline they stay visible and a banner
says so. Nothing ever waits for the partner: no approval, no confirmation, no turn.

**Not paired yet:** the east nook is drawn as "a spare nook, swept and waiting"; the commons and my nook work.

**Presence.** Platform presence still reports only "in the Cove" (`useCovePresence()`). Inside the Holt a
realtime channel tells each phone whether the other is also standing in the den, so the only person who can
see "you are in the den" is someone who is in the den with you.

---

## 3. Screens and flows

Routes (all restorable from the URL):

| Path | Screen | Scope |
|---|---|---|
| `/` | The den (overview) | v1 |
| `/room/mine`, `/room/theirs`, `/room/commons` | Room close-up; `?edit=1` is edit mode (not allowed on `theirs`) | v1 |
| `/room/:which?shelf=<fixtureId>` | Shelf or rack sheet over the room | v1 |
| `/room/:which?list=1` | Pieces list (non-drag alternative) | v1 |
| `/plans/mine`, `/plans/commons` | Layouts ("plans") | v1 |
| `/jar` | Cove Jar and builds | later |

Query parameters on any route: `item=<ownedId>` (open that piece's room and pulse it; used by flags, feed
links and other modules), `place=<ownedId>` (open edit mode of the right room with that piece "in paw"),
`from=<moduleId>` (Back returns there), and `preview=<itemId>&variant=<id>` (later; v1 ignores them).

### 3.1 The den (`/`) [v1]

Purpose: see the whole home and both otters at a glance; pick a room.

```
        roots and roof  (name plaques; skylight later)        1.5 c
 +---------------------------+---------------------------+
 |  WEST NOOK   6 x 6 cells  |  EAST NOOK   6 x 6 cells  |    6 c of wall
 |  member 0                 |  member 1                 |
 +------ floor band ---------+------ floor band ---------+    1 c
 ========================= beam ==========================    0.5 c
 | MOUTH |            COMMONS  (columns 3..11)           |    6 c of wall
 | 0..2  |   shelf A         blanket rail                |
 +~water~+------------- floor band ----------------------+    1 c
```

- `Screen` title "The Holt", back to the Cove map, actions: `IconButton` "Den settings" (sheet, section 9).
- The scene fills the width: canvas 13 × 16.5 cells, `cellPx = containerWidth / 13` (27.7 px at 360, 33 px at
  430; about 460 to 550 px tall). Rooms, fixtures, pieces and otters are drawn as in section 4.
- Each nook carries a small plaque in the roof band: the owner's `OtterAvatar` (24) and the otter's name; mine
  adds the word "yours".
- Otters idle inside according to 4.9. An otter out on a voyage is simply not drawn; its plaque reads
  "Out: {whereabouts label}". An otter that is resting, asleep or sheltering naps under a blanket in its own
  nook (one identical drawing for all three, so the Holt never says more than the Float does).
- Paw flags (4.8) sit on new pieces; an overflow chip under the scene reads "and {n} more new things".
- One caption line under the scene (content 6.4), `text-ink-2`, changes with time of day.
- If the partner is in the den too: their `OtterAvatar` (32, ringed) in the header with the label
  "{name} is in the den too", and a small lantern glow over the room they have open.
- Housewarming crates (4.10): a rope-tied crate in my nook and one in the commons until opened.
- Footer (thumb zone), three buttons: **My nook** · **Commons** · **Plans**. (Later a fourth: **Jar**.)

Interactions: tap a room or its footer button → `/room/...` with a 350 ms zoom (cut when reduced motion).
Tap an otter → it reacts (mine: `chirp`, partner's: `coo`, through `OtterReaction`, silent when
`CoveSettings.quietCalls`) and shows one bubble line (content 6.5). Tap a piece with sound → plays it (4.11).
Tap a flagged piece → bubble "{otter} put this here {relative day}", flag fades. Tap a crate → opens it.

States: *loading* (collections not yet read from cache, milliseconds): the backdrop draws at once, pieces pop
in. *Empty den and no crate available*: `EmptyState` over the lower third, title "Bare walls, big plans.",
body "Voyages bring keepsakes home, and anything for the den you pick up lands in your drawer.", action
"Visit the market" only if `getFeature('pet-market')` exists. *Offline*: banner "You're at sea. Your nook still
works; the commons waits for the Raft." *Error* (a rejected write): the platform's rollback toast; the scene
re-renders from documents.

### 3.2 Room close-up (`/room/:which`) [v1]

Purpose: look closely, tap things, enter edit mode.

- Nooks: `cellPx = containerWidth / 6.5` (55 to 66 px). Commons: `cellPx = clamp(containerWidth / 9, 40, 48)`
  inside a horizontally scrolling strip (13 cells wide, about 1.45 screens; the page itself never scrolls
  sideways). It opens scrolled to the middle; `item=` scrolls the piece into view.
- Title: "Your nook" / "{otter}'s nook" / "The commons". Back → `/`.
- Footer for my nook and the commons: primary **Arrange**, secondary **Plans**, ghost **List**.
  Footer for the partner's nook: the line "This nook is {otter}'s to arrange." and nothing to press.
- Tap a shelf or the blanket rail → sheet (3.5). Tap pieces and otters as in 3.1.

### 3.3 Edit mode (`?edit=1`) [v1]

Purpose: grid-snapped drag and drop from an inventory drawer; move, flip, layer, put away.

Layout: the room on top (same cell size as the close-up), a **drawer** docked at the bottom
(about 176 px: a tab row, a zone chip row, two rows of 64 px tiles, horizontally scrolling), header action
**Done**. Otters in the room step to the inner edge and watch with a `curious` face; they ignore touches.

Drawer:

- Tabs: **Mine** (my personal pieces not on show) and **Shared chest** (Raft-owned pieces not on show, plus
  everything lifted out of the commons). Each tab shows its count.
- Zone chips: All · Floor · Wall · Hang · Rug · Shelf · Water (Water only in the commons; Shelf also lists
  keepsakes; blankets appear under Shelf in the commons).
- Tiles: `ItemArt` (48), name on one line, `×n` when several identical instances are free, a zone glyph.
  In the chest tab a personal piece carries its owner's colour dot and bib initial; on my own such piece a
  long-press menu offers **Take home** (moves it to Mine).
- A tile whose zone does not exist in this room is dimmed with the reason on tap ("Floats need the water by
  the den mouth.").
- Empty tab: "Nothing waiting in here. Everything you own is on show." / "The chest is empty. Tidy den."

Placing:

1. **Drag** a tile onto the room. From the first 6 px of movement the piece follows the finger, lifted 0.6 cell
   above it so it stays visible. Its footprint snaps to the grid of its zone (4.3): green-tinted with a solid
   outline when it fits, amber with diagonal hatching when it does not, with a one-line hint above the drawer
   (content 6.3). Release on a fitting spot → it lands (`sfx.play('place')`, `haptics.light()`). Release
   anywhere else → it springs back.
2. **Tap** a tile → it is "in paw": every fitting spot pulses faintly; tap one to place. The drawer shows
   **Place for me** (uses `firstFit`, 4.4) and **Never mind**.

Arranging:

- Drag a placed piece to move it within its zone. Dragging it onto the drawer puts it away.
- Tap a placed piece to select it. The drawer's top row becomes the **piece bar**: the name, then 44 px buttons
  with text labels: ◀ ▶ (and ▲ ▼ for wall pieces) · **Flip** · **Forward / Back** (floor and hang only) ·
  **To the commons** / **To my nook** (lands at `firstFit` there; the screen follows only if I tap the toast's
  "Go look") · **Put away** · **Put it back where it was** (only when 4.6 allows). Tap empty wall to deselect.
- A piece my partner is holding shows a dashed ring in their colour and does not respond.
- Put away: no confirmation (nothing is lost). Toast "Tucked in the chest." or "Back in your drawer." with
  **Undo** for 6 s.

Edge feedback: at the room's cap the drawer tiles dim and the hint reads "This nook is happily full
(8 pieces). Tuck one away to make room." Offline in the commons: pieces do not lift; hint "The commons waits
for the Raft. Your nook still works at sea."

**Done** (or Back, or leaving the app): runs the session wrap-up in 4.8 (flags, feed line, first-time reward),
then returns to the close-up.

### 3.4 Pieces list (`?list=1`) [v1]

A `Sheet` listing every piece in the room as `ListRow`s: art, name, where ("wall, column 2, row 3"), who it
belongs to. In my nook and the commons each row has a `Menu`: Move left / right / up / down, Flip, Forward /
Back, To the commons / To my nook, Put away, Put it back where it was. Below: "Add from drawer" opens a second
list of free pieces with **Place for me**. This is the complete non-drag way to do everything edit mode does,
and the screen-reader path.

### 3.5 Keepsake shelf and blanket rail sheet (`?shelf=<fixtureId>`) [v1]

A `Sheet` titled "The shelf" / "The blanket rail". One row per displayed piece: `ItemArt` (56), name, blurb,
and a provenance line built from the `OwnedItem` (content 6.6): "Brought home from a voyage · 3 March",
"A gift from {partner}: 'for your windowsill'". In a room I can arrange: button **Change what's on show** →
edit mode with the Shelf chip selected. Empty shelf: "An empty shelf is just a shelf with plans. Voyage finds
sit here." The rail with no blankets: "A rail for blankets."

### 3.6 Plans (`/plans/:room`) [v1]

Purpose: save, name and apply whole arrangements of one room. A segmented control switches between
**My nook** and **Commons**. The partner's nook plans are never listed.

- Top card: **Save this room as a plan** → `promptDialog` with a suggested name (content 6.7), 1 to 24
  characters. At six named plans: "Six plans is a full drawer. Replace one?" → pick one to overwrite.
- Plan cards: name, "saved by {name}" (commons only), piece count, and a **chalk thumbnail** (the room outline
  with each piece as a rounded chalk block in its zone's pattern; no item art, so it is cheap to draw).
  Actions: **Put this up**, rename, delete. A commons plan can be renamed or deleted only by whoever saved it;
  the other partner can put it up or save a copy.
- The automatic plan "Before '{name}'" sits first with a small clock glyph; it can be put up, not renamed.
- **Put this up** → `confirmDialog` with the computed summary: "Moves 7 pieces, tucks 2 away. 1 piece is busy
  elsewhere and stays where it is." → apply (4.5) → the room close-up with a toast "'{name}' is up." and
  **Put it back the way it was** (applies the automatic plan).

States: *no plans*: "No plans saved yet. Arrange a room you like, then keep it here for a rainy week."
*Offline*: saving works; **Put this up** is disabled with "Putting a plan up needs the Raft."
*Conflict twice in a row*: "The den shifted while that was going up. Try once more?"

### 3.7 Preview (`?preview=<itemId>`) [later]

Opened by the market. The den opens on `/room/mine?edit=1` with a **ghost** of the unowned item (60% opacity,
dotted outline) at `firstFit`, draggable like any piece but never written to a document. The drawer is replaced
by a card: `ItemCard`, `PriceTag`, the zone and size ("floor piece, 2 wide"), a room switch (My nook / Commons),
and two buttons: **Back to the stall** (`nav.back()`, or `nav.open(from)`) and **Get it and put it here**, which
calls the goods kit's `purchase(itemId, { variant, for })` (`for: 'me'` in my nook; in the commons a two-way
choice "Mine" / "Ours") and on success places the new instance at the ghost's spot. Failures: `funds` → "Not
enough Shells yet. It will keep."; `owned` → place the owned instance instead; `needs-partner-ok` → "Pearl
things need a nod from {partner} first."; no fitting spot → the ghost sits in the drawer area with "No room for
this one right now."

### 3.8 Cove Jar and builds (`/jar`) [later]

Purpose: pool Shells toward one big build at a time.

- A large glass jar (SVG) with shells settling inside; under it one `ProgressBar` and "{balance} of {cost}".
  Never a split, never "your share", never who dropped last.
- The four builds as cards (content 6.2): chalk sketch, name, blurb, cost, "what it adds". States: *built*
  (ticked, "Raised {date}"), *chosen* (the bar aims at it), *open* (**Aim the jar here**).
- Drop chips: 10 · 25 · 50 · 100 · **Fill it** (the remainder), each disabled when the wallet or the remainder
  is smaller. Tap → `confirmDialog` "Drop 50 Shells in the jar? Shells in the jar stay in the jar." → 4.12.
- When the balance reaches the cost: the bar becomes **Raise the {build}**. Either partner may press it. A
  6-second ceremony plays (planks hammer in, lanterns light), on both phones if both are in the den.
- In the den, the jar sits on a rock in the Mouth and fills with progress; the reserved wall cells show chalk
  sketches of unbuilt things. Tapping either opens `/jar`.

States: *offline*: chips disabled, "The jar needs the Raft to count Shells." *All built*: "Everything on the
chalk wall is real now. The jar keeps whatever you drop for the next idea."

---

## 4. Rules and mechanics

All of this section is pure logic in `rooms.ts`, `rules.ts`, `plans.ts`, `otters.ts`, `builds.ts`, tested
without React. `now` and seeds are always passed in.

### 4.1 Rooms, cells and fixtures [v1]

One **cell** is the unit of everything. Coordinates are room-local, counted from the room's left edge on
screen and from the ceiling down; `x` is a column, `y` a wall row (0 = top).

| Room | Columns | Wall rows | Floor line | Piece cap |
|---|---|---|---|---|
| Nook (each) | 0..5 | 0..5 | below row 5 | 8 |
| Commons | 0..11 (0..2 are **the Mouth**) | 0..5 | below row 5 | 11 |

Under each room's wall is a floor band one cell tall, drawn in slight top-down perspective. It gives the floor
two depths: back (resting line at 6.15 cells) and front (6.6 cells). Otters sit between them at 6.4.

Fixtures are built into the rooms; they block cells and may offer **slots**:

| Fixture | Room | Cells | Effect |
|---|---|---|---|
| `window` | nook | wall x0 y1, 2 × 2 (west); mirrored to x4 (east) | Blocks wall. Shows the time of day. |
| `nook-shelf` | nook | wall x3 y2, 3 × 1 (west); x0 (east) | Blocks wall. 3 slots `nook-shelf:0..2`. |
| `mouth` | commons | columns 0..2, full height | No wall, hang, floor or rug there. Holds the water lane. |
| `shelf-a` | commons | wall x4 y1, 4 × 1 | Blocks wall. 4 slots `shelf-a:0..3`. |
| `shelf-b` | commons | wall x4 y3, 4 × 1 | Reserved from day one (drawn as a chalk sketch of a shelf). 4 slots once built (later). |
| `rack` | commons | wall x9 y1, 3 × 2 | Blocks wall. 3 slots `rack:0..2`, each 1 × 2. |
| `sill` | nook | in the roof band, outside every lane | 2 slots `sill:0..1` per nook once the skylight is built (later). |
| `hooks` | commons | inside the Mouth, outside every lane | 4 slots `hook:0..3` once the lantern tree is built (later). |

Free wall cells: 29 per nook, 40 in the commons. Builds only ever add space; nothing a build adds overlaps a
cell where a piece could already be. v1 maximum on show: 8 + 8 + 11 lane pieces and 3 + 3 + 4 + 3 slot pieces
= **40**.

### 4.2 Zones [v1]

A piece's zone comes from the catalog (`ItemDef.decor.zone`); keepsakes have no `decor` and are `shelf` pieces
of 1 × 1; blankets are `rack` pieces.

| Zone | Where it sits | Position | Size limits (cells) | Collides with |
|---|---|---|---|---|
| `floor` | on the floor line, rising `h` cells | `x`, `depth` 0 or 1 | w 1..4, h 1..5 | floor pieces of the same depth whose columns overlap |
| `rug` | flat in the floor band, centred in it | `x` | w 1..5, h 1..2 (drawn only) | other rugs |
| `wall` | on the wall grid | `x`, `y` | w 1..4, h 1..4 | wall pieces and fixtures whose rectangles overlap |
| `hang` | from the ceiling, dropping `h` cells | `x`, `depth` 0 or 1 | w 1..4, h 1..4 | hang pieces of the same depth whose columns overlap |
| `water` | floating in the Mouth | `x` (0..2) | w 1..3, h 1..2 | other water pieces |
| `shelf` | in a shelf or sill slot | `slot` | w 1..2 (w 2 takes two neighbouring slots of one fixture) | one piece per slot |
| `rack` | in a rack slot | `slot` | blankets only | one per slot |

Allowed columns: nook floor, rug and hang 0..5; commons floor, rug and hang 3..11 (floor depth 0 also 0..2
once the dock is built). A piece must lie entirely inside its allowed columns and rows. Hook slots (later)
accept `hang` pieces with w 1 and h ≤ 2.

A rug's `h` never takes part in collisions. The floor band is one cell tall and seen at a slant, so a rug's art (drawn
from above, `w` × `h`) is squashed to it: `transform: scaleY(min(1, 0.9 / h))` about its centre.

Rules that follow from the lanes: a tall floor piece may stand in front of a picture (they are different
zones); a rug may lie under a chair; nothing in one zone ever blocks another zone. `flip` mirrors the art
left to right and never changes the footprint. A catalog item outside the size limits or with an unknown
zone is left out of the drawer (development builds log it).

**Draw order**, back to front: backdrop and fixtures · wall · slot pieces · hang depth 0 · rugs · floor depth 0
· otters · floor depth 1 · water · hang depth 1 · paw flags · edit overlays. Inside one band: by `x`, then by
id. **Forward / Back** toggles `depth` for floor and hang pieces; it is refused (with a hint) when the other
depth is occupied on those columns.

**Caps** count pieces in floor, rug, wall, hang and water. Slot pieces do not count; their limit is the slots.
A cap is checked on the acting phone at the moment of placing. If two simultaneous arrivals overshoot it, both
stay; the room simply takes no more arrivals until it is back under the cap.

### 4.3 Snapping while dragging [v1]

The piece's reference point is its bottom centre (top centre for `hang`, centre for `wall`), measured at the
finger minus the 0.6-cell lift. `x = clamp(round(refX / cell - w / 2), minCol, maxCol - w + 1)`; for `wall`
likewise for `y`. Floor, rug, hang and water pieces ignore the finger's height: they slide along their lane.
A `floor` or `hang` piece that collides at its current depth but fits at the other depth shows there instead
(it "slips in front"); a new one prefers depth 0. A slot piece snaps to the nearest free compatible slot
within 1.5 cells of the finger, else to no spot.

### 4.4 Fitting helpers [v1]

- `checkSpot(room, piece, spot, others)` → `ok` or one reason of: `zone-not-here`, `out-of-bounds`,
  `fixture`, `occupied`, `slot-kind`, `slot-taken`.
- `firstFit(room, piece, others)`: wall scans rows 1, 2, 3, 0, 4, 5 and within a row columns from the centre
  outward (left before right on ties); lanes scan depth 0 from the centre outward, then depth 1; slots take the
  lowest free index, fixtures in table order. Returns `null` when nothing fits.
- `nearestFit(room, piece, want, others)`: the fitting spot with the smallest `|dx| + |dy|` from `want`
  (same depth preferred, then the other depth; ties to the left, then up).

### 4.5 Who may move what [v1]

`owner` is the `OwnedItem.owner` (`MemberId` or `'raft'`). `where` is one of: `nook(X)`, `commons`, `chest`,
`free` (no placement document, or `room: 'stowed'`).

| From | To | Allowed when | Write |
|---|---|---|---|
| `free` | my nook | owner is me or `raft` | personal: plain · raft: compare-and-set |
| `free` | commons | owner is me or `raft` | compare-and-set |
| my nook | my nook (move, flip, depth) | always | plain |
| my nook | commons | always (the piece is mine or the Raft's) | compare-and-set |
| my nook | away | always; lands in `stowed` if personal, `chest` if Raft-owned | personal: plain · raft: compare-and-set |
| commons | commons | always, either partner, any owner | compare-and-set |
| commons | away | always; **always lands in the `chest`** | compare-and-set |
| commons or chest | my nook | owner is me or `raft` | compare-and-set |
| chest | commons | always, either partner, any owner (its owner once carried it in) | compare-and-set |
| chest | `stowed` ("Take home") | owner is me | compare-and-set |
| anything in the partner's nook | anywhere | never | none |
| a partner's personal piece | any nook, or `stowed` | never | none |

"Plain" is an ordinary optimistic `db.merge` (works offline; only I can ever write it). "Compare-and-set" is
`db.set(..., { ifRev: 0 })` for a first placement and `db.merge(..., { ifRev: doc.rev })` otherwise; it needs
the server and can fail with `ConflictError` or `OfflineError`.

`planMove(state, action, me, now)` returns `{ ok: true, write }` or `{ ok: false, reason }` with the reasons
of 4.4 plus `not-your-nook`, `not-yours`, `room-full`, `held-by-partner`, `offline-shared`, `pending`
(that piece still has an unconfirmed write of mine).

Every successful move writes `moved = { by: me, at: now, kind }` and:

- `prev` = the piece's full previous spot **if it was in the commons before this move**, otherwise `null`.
- `arrived = { by: me, at: now }` **if the room changed and the new room is a nook or the commons**.
- when the piece goes to `chest` or `stowed`: zone and position fields are removed.

A compare-and-set in flight is shown from a local overlay (the piece at its intended spot with a faint
shimmer). On success the document takes over. On `ConflictError` the overlay is dropped, the piece glides to
wherever the document says, and a toast reads "{partner} moved that just now." (or "{partner} got to that one
first." for a chest piece). No answer within 6 s: overlay dropped, "The Raft is slow to answer. Try that
again."

### 4.6 Putting a partner's move back (24 hours) [v1 per piece, history later]

`canPutBack(p, me, now)` is true when all of these hold:

1. `p.prev` exists (so the last move started in the commons);
2. `p.moved.by` is not me and `p.moved.kind` is not `'undo'`;
3. `now - p.moved.at < 86 400 000`;
4. the piece is now in the commons or the chest.

A piece carried into a nook, or taken home by its owner, is outside the reach of putting back: a nook is its
owner's. Putting back is a compare-and-set that restores `prev` (or, if that spot is taken, `nearestFit`
around it; if nothing fits: "No room where it was. Clear a spot and try again."), writes
`moved = { by: me, at, kind: 'undo' }`, sets `prev: null` and leaves `arrived` untouched (no flag, no feed
line, no notification). It is a single step back per piece, by design: no ping-pong.

v1 offers it in the piece bar, the pieces list and the chest tab (a small "was in the commons until
{relative time}" line with the button). **[later]** a "Recent changes" sheet on the commons close-up lists
every partner move of the last 24 hours with **Put back** per row and "Put all back".

### 4.7 Two pieces on one spot [v1]

Compare-and-set protects each piece, not each cell, so two different pieces can land on overlapping cells at
the same instant (or from two of my own devices offline). `findBumped(pieces)` checks every pair in the same
room, zone and depth (or slot): the piece with the later `moved.at` is the bumped one (tie: the greater id).
Both are drawn. The phone of `moved.by`, when it is in the den and online, waits 1.5 s and then moves the
bumped piece to `nearestFit` with a compare-and-set (`kind: 'move'`, `prev` and `arrived` unchanged), or puts
it away if nothing fits, with the toast "Two things landed on one spot. The {item} hopped aside." If the
overlap is still there after 15 s, the other phone may do the same. Compare-and-set guarantees only one
repair lands.

### 4.8 Paw flags, the feed line, the first-time reward [v1]

**Seen time.** `seenAt` lives in my private document `pet-holt.me/{me.id}` (section 5). On mount the Holt awaits
`db.load('pet-holt.me')`, then reads it once into `entrySeenAt`; if there is none (my first ever visit)
`entrySeenAt = now()`. Until the load resolves no flag is drawn and nothing is written: a setting hook would hand
back its fallback while loading, which would look like a first visit and swallow every flag. When the Holt unmounts or
the page becomes hidden, and only after that first read, it writes `seenAt = now()`. The partner can never read it.

**A piece is flagged on my phone** when `arrived.by` is my partner, `arrived.at > entrySeenAt`, it is in the
commons or the partner's nook, and I have not tapped it this session. At most the 5 newest flags are drawn;
the rest are counted in the overflow chip. Arrivals that happen while I am in the den are never flagged: I
watched them pop in. The placer sees no flags of their own and never learns whether I looked.

**Session wrap-up**, run once when I leave edit mode (Done, Back, unmount, page hidden):

1. `n` = pieces I brought into the commons this session that are still there. If `n ≥ 1` and the shared
   setting `pet-holt.feed` is on: `activity.post` with text `put the {item name} in the commons` (n = 1) or
   `brought {n} new things into the commons`, link to `/room/commons`, key
   `pet-holt:commons:{me.id}:{day.today()}`. One line per partner per day at most.
2. If I made at least one arrival this session: the first-time reward (section 7), keyed per member.
3. If both nooks and the commons now each hold at least one piece: the "moved in" feed line (section 7), keyed
   once per Raft.
4. If I made at least one arrival: `noteRippleEvent('decor-placed')` once, not awaited (the kit ignores it until
   ripples ship).
5. If my partner is not in the den and I made an arrival: a toast with **Show {partner}** for 8 s, which sends
   one nudge through `useNudge('pet-holt:show')` (the platform allows one per hour; hide the button while
   `can` is false).

### 4.9 Where the otters are [v1]

`otterSpots(ctx)` is deterministic, so both phones agree without writing anything.
`bucket = floor(now / 600 000)` (ten minutes); `r = hash32(space.id + '|' + memberId + '|' + bucket)`.

| Whereabouts (`useWhereabouts`) | In the den |
|---|---|
| `voyage` | Not drawn. Plaque: "Out: {label}". |
| `resting`, `asleep`, `sheltering` | Own nook, pose `nap-blanket`. |
| `home` (or unknown) | `r % 3 === 0` → the commons, else own nook. Pose from `['sit', 'sit', 'sit', 'write', 'weave'][(r >>> 3) % 5]`, face `content` (`thoughtful` when writing). |

Column: among the candidate columns (nook 0..4, commons 3..10; an otter is 2 cells wide and 3 tall) choose
the one whose two columns are least covered by front-depth floor pieces, ties broken by `(r >>> 6)`. If both
otters are in the commons in the same bucket they sit on neighbouring columns, both `sit`, faces `tender`,
turned toward each other. Otters never block or collide with pieces. When the bucket changes while the den is
open, the otter slides to its new spot over 600 ms (a cross-fade with reduced motion).

**[later] Reactions to decor.** A table in this module (content 6.8) maps catalog item ids to a perch: when
the bucket's roll (`(r >>> 9) % 2 === 0`) says so and a perch piece is in the otter's current room, the otter
uses it instead: a pose, an offset inside the piece's box, an optional idle action (the xylophone gets a
three-note tap every 20 to 40 s if sounds allow). A unit test checks that every id in the table exists in
`CATALOG`; unknown ids are skipped at runtime.

### 4.10 Housewarming crates [v1]

So that nobody's first visit is to an empty room.

- **My crate**: the first time I open the Holt there is a crate in my nook. Opening it gives me three
  personal pieces. **The Raft's crate**: one crate in the commons; whoever taps it first opens it for both and
  it gives three Raft-owned pieces.
- What is already there: the goods kit gives every member a reed mat and a holdfast stool, and the Raft a driftwood
  shelf, a bulb lantern and a kelp blanket (`STARTER_KIT`), so the drawer is never empty. A crate never contains
  something its receiver owns already (granting it again would give nothing new).
- Pool (`cratePool`): decor sold for Shells or marked `starter`, minus everything already owned by me or by the Raft,
  starter pieces first, topped up to three per wanted zone with the least expensive ones. An empty pool: no crate is
  drawn.
- `pickCrate(pool, seed, wantZones, exclude)`: for each wanted zone in order, a seeded pick among pool items of that
  zone not yet chosen and not in `exclude`; missing zones are filled from the rest of the pool. Mine: seed
  `'crate:' + me.id`, zones floor, wall, rug. Raft: seed `'crate:raft:' + space.id`, zones floor, hang, wall, excluding
  the ids in already opened crates. The seed only makes the pick repeatable; the ids written to the crate document are
  what counts, also when the pool has changed since.
- Opening: `db.set('pet-holt.builds', crateId, { kind: 'crate', openedBy, openedAt, items }, { ifRev: 0 })`
  first (needs a connection: "Needs a signal. It keeps."). On success, for each item
  `grantItem(id, { to, via: 'starter', key: 'pet-holt:' + crateId + ':' + id, quiet: true })`, then
  `db.merge('pet-holt.builds', crateId, { granted: true })`; a lid-pop animation, and the three pieces fan out with
  "For the nook: {a}, {b} and {c}. They are in your drawer." `ConflictError` on the Raft crate means the partner
  opened it: just show what was inside.
- Repair on mount: a crate document I opened without `granted` gets the same three grants again and then the
  `granted` mark. The keys make a repeat harmless, also after a piece has been given away.

### 4.11 Animated and sound decor [v1 on tap; ambient later]

- `decor.animated`: the Holt wraps the art in a gentle idle loop by zone (CSS transforms only): hang sways
  ±3° about its top over 4 s; floor breathes to 101.5% height over 5 s; wall twinkles between 85% and 100%
  opacity over 3 s; water bobs ±0.06 cell over 3.5 s. A tap plays it once, larger (sway ±9° for 1.2 s). With
  reduced motion everything is still and a tap gives a 150 ms highlight instead.
- `decor.sound`: a tap calls the goods kit's `playItemSound(itemId)` (chimes, pebble xylophone, fog bell), so a piece
  sounds the same here as at the market and the device's sound preference is always honoured. The same piece does not
  play again within 1.2 s of its last tap.
- My setting `pet-holt.sound`: `'off'` (taps are silent), `'tap'` (default), and **[later]** `'breeze'`: while
  the den is visible, each sounding piece plays by itself at seeded intervals of 40 to 90 s at half volume.
  Breeze never plays when `CoveSettings.quietCalls` is on or the device is muted.
- **[later]** The pebble xylophone opens five tappable bars in the piece bar area; each note is also sent over
  the live channel so a partner in the den hears it.

### 4.12 Cove Jar maths [later]

One jar for the Raft: `balance = jar.total - jar.spent`. `remaining = max(0, cost(target) - balance)`.
`progress = min(1, balance / cost(target))`.

- **Drop**: `amount = min(chip, remaining, wallet.shells)`; refused below 1. Sequence:
  `await rewards.spend({ feature: 'pet-holt', reason: 'Cove Jar', shells: amount })` → on `true`, in the same
  tick, `db.inc('pet-holt.builds', 'jar', 'total', amount)`. `false` → "Not enough Shells for that drop."
  `OfflineError` → nothing happens. Drops cannot be taken back, which is why the dialog says so. Nothing in
  this module stores who dropped or how much.
- **Overshoot**: two drops landing together may push the balance past the cost. The surplus stays in the jar
  for the next build: "The jar was already brimming. The extra {n} Shells are saved for the next build."
- **Aim**: either partner may point the jar at any unbuilt build at any time
  (`db.merge(..., { target, targetAt })`, last write wins). The balance stays.
- **Raise**: when `balance ≥ cost(target)`, either partner: `db.batch([ set builds/{buildId} { kind: 'build',
  builtAt, cost } with ifRev 0, inc jar.spent by cost, merge jar { target: null } ])`. All or nothing, so a
  build is raised exactly once. `ConflictError` means the partner pressed at the same moment: play the
  ceremony anyway. Then `grantItem` of the build's keepsake piece if the catalog has one
  (`findItems({ source: 'build' })`, in catalog order by build order; skipped if absent), the feed line and
  the notification of section 7.
- A built build is permanent. Its fixture, slots and cap bonus apply on both phones from the document.

### 4.13 Edge cases

1. **Placement whose instance is gone** (or is wrapped and on its way to someone): not drawn, not counted, not
   listed.
2. **Personal piece found in a nook that is not its owner's** (ownership changed by a gift): treated as `free`
   for its new owner; it shows in their Mine tab.
3. **Slot that does not exist yet** (data from a later version): treated as `free`.
4. **Piece larger than the room after a catalog change**: drawn clamped inside the room; the next edit of it
   uses `nearestFit`.
5. **Finger lifted outside the room and the drawer, `pointercancel`, app backgrounded mid-drag**: the piece
   returns to where it was; nothing is written.
6. **Selected piece moved by the partner**: the selection follows it; if it left the room the piece bar
   closes with "{partner} just moved that."
7. **Second move while the first is unconfirmed**: refused (`pending`); it clears in under a second.
8. **Two of my own devices editing my nook offline**: last write per piece wins; overlaps are repaired by 4.7.
9. **Plan names a piece now in the partner's nook**: skipped and counted as "busy elsewhere".
10. **Partner not joined**: no east nook pieces, no flags, no live channel; everything else as normal.
11. **Whereabouts not available** (kit not ready): the otter is drawn at home.
12. **Time**: always `now()` from the SDK; the 24-hour window and the ten-minute buckets never use the
    device clock.
13. **A plan saved before a build, put up after it**: valid, because builds only add space.
14. **Duo items** (`duo: true`) are ordinary pieces here.
15. **A piece on show is in use.** After a placement write has succeeded, call the goods kit's
    `markInUse(ownedId, 'holt')`; after a piece went to the chest or a drawer, `markInUse(ownedId, null)`. The kit then
    refuses to wrap up a piece that is standing in a room. Not awaited, never blocks a move. On mount, repair once: for
    every confirmed placement whose instance has a different `inUse` (`'holt'` when `room` is `nook` or `commons`, none
    otherwise), call it again. Both phones may do this; it is the same write.

### 4.14 Putting a plan up [v1]

`planApply(plan, state, me, now)`:

1. For every piece in the plan: instance gone → skip (`gone`). Already exactly there → nothing. Not movable
   by me to this room under 4.5 → skip (`busy`). Otherwise it moves to the plan's spot.
2. Every piece now in the room that the plan does not name → away (commons → chest; nook → `stowed` or
   `chest` by owner).
3. The result is exactly the plan minus the skipped pieces, which always fits (it is a subset of a valid
   arrangement). Moves follow 4.5: `prev` for pieces that started in the commons, `arrived` for pieces whose
   room changed, `moved.kind = 'layout'`, one shared `moved.batch` id.
4. One `db.batch`: first `set` the automatic plan (`auto-commons` or `auto-{me.id}`) with the room as it is
   now, named after the plan going up; then every piece write with its `ifRev` (0 for new documents).
   At most about 57 operations, under the platform's 100.
5. `ConflictError`: reload, plan again, retry once; then give up with the message in 3.6. `OfflineError`:
   the button was already disabled.

Returns `{ ops, moved, tucked, skipped }`; the confirmation dialog shows these numbers before anything is
written.

---

## 5. Data model

```ts
type Zone = 'floor' | 'rug' | 'wall' | 'hang' | 'water' | 'shelf' | 'rack';
type SlotId = string;                       // '<fixtureId>:<index>', e.g. 'shelf-a:2'
type BuildId = 'second-shelf' | 'lantern-tree' | 'dock' | 'skylight';

interface Spot {
  zone: Zone;
  x?: number; y?: number;                   // cells; y only for 'wall'
  depth?: 0 | 1;                            // 'floor' and 'hang'
  slot?: SlotId;                            // 'shelf' and 'rack'
  flip?: boolean;
}

// pet-holt.placements/{ownedId}  — shared. The id is the OwnedItem id, so an instance has one place at most.
// Created the first time an instance is placed; never deleted.
interface Placement extends Partial<Spot> {
  itemId: ItemId; variant?: string;         // copied from the OwnedItem so the den can draw before inventory loads
  room: 'nook' | 'commons' | 'chest' | 'stowed';
  nookOf?: MemberId;                        // when room === 'nook'
  moved: { by: MemberId; at: ServerTime; kind: 'place' | 'move' | 'away' | 'undo' | 'layout'; batch?: string };
  arrived?: { by: MemberId; at: ServerTime };          // last time it entered a nook or the commons
  prev?: (Spot & { room: 'commons' }) | null;          // spot before the last move, kept only if that was in the commons
}

// pet-holt.layouts/{newId()}  and  'auto-commons' | 'auto-{memberId}'  — shared, immutable apart from the name
interface PlanDoc {
  room: 'nook' | 'commons'; nookOf?: MemberId;
  name: string;                             // 1..24 chars
  auto?: boolean;
  savedBy: MemberId; savedAt: ServerTime;
  pieces: (Spot & { ownedId: string; itemId: ItemId })[];   // at most 30; a few KB
}

// pet-holt.builds  — shared; three kinds of document
interface CrateDoc { kind: 'crate'; openedBy: MemberId; openedAt: ServerTime; items: ItemId[]; granted?: true }   // id 'crate-{memberId}' | 'crate-raft'
interface JarDoc   { kind: 'jar'; total: number; spent: number; target?: BuildId | null; targetAt?: ServerTime }   // id 'jar'  (later)
interface BuiltDoc { kind: 'build'; builtAt: ServerTime; cost: number; ownedId?: string }          // id = BuildId   (later)

// pet-holt.me/{memberId}  — private to that member; `db.merge(…, { private: true })`
interface MeDoc { seenAt?: ServerTime }
```

| What | How it is written |
|---|---|
| First placement of a Raft-owned piece, or of any piece into the commons | `db.set` with `{ ifRev: 0 }` |
| Any move touching the commons or the chest; a Raft-owned piece leaving a nook | `db.merge` with `{ ifRev: doc.rev }` |
| Moves of pieces inside my own nook; personal pieces between my nook and my drawer | plain `db.merge` (offline-safe) |
| Putting a plan up | one `db.batch` with `ifRev` on every piece |
| Saving, renaming, deleting a plan | plain `db.add` / `db.merge` / `db.del` |
| Opening a crate; raising a build | `db.set` with `{ ifRev: 0 }` (the build inside a `db.batch`) |
| Jar drops | `db.inc` on `jar.total` (both partners' drops always both count) |

**Private data:** `pet-holt.me`, and the private member settings `pet-holt.sound` and `pet-holt.flags`. The other
three collections are shared. Nothing records what a partner did not do.

**What other modules may know:** nobody else reads `pet-holt.placements`. Whether a piece is on show is told through
the goods kit's `inUse` tag (4.13, case 15).

**Ephemeral channel `pet-holt.live`** (nothing stored, dropped when either phone is away):

```ts
type LiveMsg =
  | { t: 'here'; room: 'den' | 'west' | 'east' | 'commons'; re?: boolean }   // on entering, on room change, every 20 s; a 'here' without re is answered once with re: true
  | { t: 'bye' }                                                             // on leaving or page hidden
  | { t: 'hold'; id: string }                                                // I lifted this piece; repeated every 2 s while held
  | { t: 'drop'; id: string }
  | { t: 'raise'; build: BuildId }                                           // later: play the ceremony on both phones
  | { t: 'note'; id: string; n: number };                                    // later: xylophone bar
```

The partner counts as "in the den" for 45 s after their last `here`. A hold expires 4 s after the last `hold`.
Holds are a courtesy; compare-and-set is the guarantee.

---

## 6. Content needed

All text is freshly written, second person, gender-neutral, and passes the Cove's banned-word list.
Everything lives in `content/*.ts`.

### 6.1 Room and fixture art [v1]

Drawn in code (SVG) from a module palette of CSS custom properties with a light and a Night Cove variant:
root-tangle roof, packed-sand walls with a few embedded pebbles, plank floor bands, the two round nook
windows, driftwood shelves with rope brackets, a three-peg blanket rail, the Mouth (open water, a glow from
outside, reflected ripples on the roof), the centre beam, name plaques, the crate, the chalk sketch on the
reserved shelf cells, and a time-of-day wash (dawn 5 to 7, day 8 to 16, dusk 17 to 19, night otherwise, from
the local hour). Target: one `Backdrop.tsx` of about 280 lines; no gradients heavier than two stops; nothing
animated except the Mouth's ripple (a single transform loop).

### 6.2 Builds [later] — exactly 4 in v-later; structure `{ id, name, blurb, cost, adds, ceremony, sketch }`

| id | Name | Cost (Shells) | Adds | Blurb |
|---|---|---|---|---|
| `second-shelf` | The second shelf | 500 | 4 more keepsake slots in the commons | "More finds than shelf. A good problem." |
| `lantern-tree` | The lantern tree | 800 | 4 hooks for small hanging things over the Mouth; +2 commons pieces; a warm glow at night | "A driftwood branch that decided to stay." |
| `dock` | The little dock | 1200 | Floor over the Mouth (columns 0..2, back depth); +2 commons pieces | "Three planks and a place to dangle your feet." |
| `skylight` | The skylight | 1600 | 2 sill slots in each nook; daylight and moonlight through the roof | "A window for the weather to visit." |

Ceremony lines (one each, at most 70 characters), for example: "Hammer, hammer, done. The dock holds two
otters. We checked."

### 6.3 Hints [v1] — one or two lines per reason, at most 60 characters each

| Reason | Example |
|---|---|
| `zone-not-here` (rug dragged over a wall) | "Rugs like the floor." |
| `zone-not-here` (water piece in a nook) | "Floats need the water by the den mouth." |
| `occupied` | "Something's already there." |
| `fixture` | "The shelf lives there." |
| `room-full` | "This nook is happily full (8 pieces). Tuck one away to make room." |
| `not-your-nook` | "That's {otter}'s nook. Paws off the cushions." |
| `not-yours` | "That one is {otter}'s to carry." |
| `held-by-partner` | "{partner} has a paw on that." |
| `offline-shared` | "The commons waits for the Raft. Your nook still works at sea." |
| `slot-kind` | "The rail is for blankets." |

### 6.4 Den captions [v1] — 24 lines, 6 per time of day, at most 70 characters, chosen by `hash32(day + timeOfDay)`

Examples: "Morning light through the roots. Somebody left the kettle stone warm." · "Mid-afternoon. The den
smells of kelp and good ideas." · "Dusk. One lantern is doing the work of three." · "Night. The Mouth is
breathing in and out with the tide." · "Quiet in here. The good kind." · "Sand on the floor again. Nobody is
sorry."

### 6.5 Otter bubble lines [v1] — 20 lines, at most 50 characters, text only, picked by seed and pose

Examples: (sit) "Just sitting. It's going well." · (write) "Dear diary: found a very round pebble." ·
(weave) "Over, under, over, snack." · (nap) a row of three small bubbles and no words · (both in the commons)
"We live here. Look at us, living here." · (edit mode, watching) "A little to the left. No. Yes. Perfect."

### 6.6 Provenance lines [v1] — one template per `OwnedItem.via`

`voyage`: "Brought home from a voyage · {date}" · `gift`: "A gift from {name}" plus the note in quotes if
there is one · `market`: "Picked up at the market · {date}" · `starter`: "Came with the den" · `tide-pool`:
"Washed in with the Tide Pool · {date}" · `loom`: "Woven here, row by row · {date}" · `build`: "Arrived with
the {build}" · any other: "Found its way here · {date}".

### 6.7 Plan name suggestions [v1] — 12, offered in rotation

Examples: "Sunday slow" · "Storm shelter" · "Company's coming" · "Bare paws" · "Lantern night" ·
"Spring shake-out" · "Nest mode" · "Low tide, low effort".

### 6.8 Perches [later] — 8 to 10 rows `{ itemId, pose, face, dx, dy, action? }`

Ids must be aligned with the goods catalog when it exists. Intended rows: a net hammock → `nap-blanket`
slung inside it; a writing crate → `write`; a peg loom → `weave`; a pebble xylophone → `sit` plus the
three-note tap; a holdfast stool → `sit` on top; a window seat cushion → `sit`, face `thoughtful`, turned to
the window; a reed mat → `groom`; a bulb lantern at night → `sit` beside it, face `calm`.

### 6.9 Sound voices

None here: the goods kit owns them (`playItemSound`, 4.11). **[later]** the playable xylophone needs single notes; use
`sfx.tone` with 523, 659, 784, 1047 and 1319 Hz, 0.18 s each, which match the kit's pebble sound.

### 6.10 Fixed interface copy [v1]

About 60 strings in `strings.ts` (titles, buttons, toasts, empty states, dialog bodies quoted in section 3).
Scene descriptions for screen readers are generated (section 9), not hand-written.

---

## 7. Rewards, notifications, activity-feed moments, stats

Decorating is not self-care: this module never calls `logCare` and grants no Warmth.

**Rewards**

| Moment | Grant | Key | Scope |
|---|---|---|---|
| My first edit session that ends with at least one piece brought into the den | 20 Shells, 5 XP, reason "First arrangement", `uncapped: true` | `pet-holt:first:{memberId}` | v1 |

Nothing else pays. Builds are a Shell sink, not a faucet, and no Pearls are granted here (the overview lists
the Cove's Pearl sources; the Holt is not one).

**Notifications** (`notify.partner`; all started by a person, never about anyone's absence)

| Trigger | Kind | Title / body | Key | Scope |
|---|---|---|---|---|
| I tap **Show {partner}** after arranging | `nudge` (through `useNudge('pet-holt:show')`, at most one an hour) | "{otter} has been moving furniture" / "Come and see the den." Link: `/room/commons` or my nook, whichever got the newest piece | platform nudge key | v1 |
| A build is raised | `info` | "The {build} is up" / "The Cove Jar did it. Come and see." | `pet-holt:built:{buildId}` | later |

**Activity feed** (world events; the shared setting `pet-holt.feed`, default on, switches the first row off)

| Moment | Text (predicate) | `together` | Key | Scope |
|---|---|---|---|---|
| Pieces brought into the commons in a session | "put the {item} in the commons" / "brought {n} new things into the commons" | no | `pet-holt:commons:{memberId}:{day}` | v1 |
| Both nooks and the commons each hold a piece for the first time | "have both moved into the Holt" | yes | `pet-holt:moved-in` | v1 |
| A build is raised | "filled the Cove Jar and raised the {build}" | yes | `pet-holt:built:{buildId}` | later |

**Stats:** none. `stats.record` exposes per-member counts to both partners, and "who decorated more" is not a
comparison this app makes.

---

## 8. Juice and delight

- **Landing.** A placed piece drops the last 6 px with a small squash (scale 1.04 × 0.96 for 120 ms) and
  `sfx.play('place')`; a wall piece gives a tiny tilt and settle; a rug unrolls from its left edge in 180 ms.
- **Lifting.** The piece scales to 1.06 with a soft shadow; `haptics.light()`. Crossing from fitting to not
  fitting gives one `haptics.tap()`, never a buzz.
- **Partner's hand.** A piece moved by the partner while I watch glides to its new cell in 250 ms with a soft
  `pop` at volume 0.3; a new arrival pops in from 80% scale.
- **Paw flag.** A small pennant in the partner's colour with their bib shape on it, pinned to the piece's
  top corner, fluttering twice when the den opens. Tapping it makes the piece do its tap animation.
- **Putting away.** The piece shrinks along an arc into the drawer tab it is going to; the tab's count ticks.
- **Hop aside** (4.7): the bumped piece does a visible little hop before sliding to its new spot.
- **Plans.** Putting a plan up staggers the glides by 30 ms per piece, left to right, like a room being
  tidied in fast-forward; one `whoosh`.
- **Crates.** Rope snaps, lid pops, three pieces fan out; the watching otter does `cheer`.
- **Otters.** Blink and bob from the otter kit. Two otters in the commons at once lean their heads together.
  In edit mode the watcher's head follows the dragged piece by a few degrees.
- **Time of day.** At night the den is washed in deep teal and the windows and the Mouth glow; a later build
  adds lantern light.
- **Builds (later).** The jar's shells settle with a clink on every drop (`sfx.play('coin')`); the raise
  ceremony ends with `celebrate('shells')` and both otters in `cheer`.

All motion honours `useReducedMotion()`: no zoom, no glides (pieces change place at once), no idle loops, a
static flag.

---

## 9. Accessibility and settings

- **Everything without dragging.** The pieces list (3.4) performs every edit with buttons. Tap-to-place and
  **Place for me** exist in the visual editor too.
- **Names.** Every piece is a real `<button>` with a label such as "Net hammock, hanging, column 2 of 6, your
  nook, new from {partner}". Fixtures and otters are labelled. The scene container has `role="group"` and a
  generated description: `describeRoom(room)` → "Your nook. 5 pieces: on the wall, a bottle-glass window
  charm and a kelp garland; on the floor, a holdfast stool; a reed rug; on the shelf, a moon snail shell.
  {otter} is sitting and writing."
- **Announcements.** A polite live region speaks moves ("Net hammock moved to column 3"), refusals (the hint
  text), partner moves while I am in edit mode ("{partner} moved the lamp"), and conflict outcomes.
- **Not colour alone.** Fitting spots have a solid outline, non-fitting ones diagonal hatching; partner holds
  use a dashed ring plus the partner's avatar dot; zone glyphs have shapes.
- **Targets.** Piece bar and list buttons are at least 44 px. Pieces can be smaller than 44 px in the commons;
  a tap selects the nearest piece within 22 px of the touch, and the list is the guaranteed path.
- **Text scale.** At 200% the drawer shows one row of tiles and the piece bar wraps to two rows.
- **Sound and haptics** are independent and optional; nothing is conveyed by sound only.
- **Reduced motion** as in section 8.

Den settings sheet (from the den's header):

| Setting | Stored in | Values | Default |
|---|---|---|---|
| Den sounds | my setting `pet-holt.sound` | Off · On tap (· Breeze, later) | On tap |
| Paw flags on new things | my setting `pet-holt.flags` | on / off | on |
| Tell the feed about commons changes | shared setting `pet-holt.feed` | on / off (either partner) | on |

The sheet also shows, as plain text, the three promises of the commons from section 2.

---

## 10. Acceptance checklist

1. `/f/pet-holt` shows the cutaway den with both nooks, the commons, both plaques, and both otters placed by
   `otterSpots`; the same picture on both phones (west nook = first member on both).
2. Opening my crate grants exactly three personal decor pieces once, none of them a piece I had before; opening the
   Raft crate from either phone grants three Raft-owned pieces once, even if both tap at the same moment. Closing the
   app between the crate write and the grants loses nothing.
3. In my nook's edit mode I can drag a floor piece, a wall piece, a rug and a hanging piece from the drawer;
   each snaps only to cells of its own zone; a non-fitting spot shows hatching and a hint and never saves.
4. Tap-to-place and **Place for me** put a piece at the `firstFit` spot; the pieces list can move, flip,
   change depth and put away every piece with no drag gesture.
5. Flip mirrors the art without changing the footprint; Forward / Back changes draw order relative to the
   otter and is refused when the other depth is occupied.
6. The ninth lane piece in a nook and the twelfth in the commons are refused with the "happily full" hint;
   shelf and rail pieces do not count toward the cap.
7. With the network off, everything in my nook still works and syncs later; commons and chest pieces do not
   lift and the banner explains why.
8. I cannot lift anything in my partner's nook, and my partner's personal pieces never appear in my Mine tab
   or accept "To my nook".
9. A piece lifted out of the commons by either partner appears in the Shared chest tab on both phones; there
   is no way in the interface to destroy a piece.
10. **Two phones, same chest piece:** both drag it into the commons at once; exactly one placement results;
    the other phone shows "{partner} got to that one first."
11. **Two phones, live:** while both are in commons edit mode, A lifting a piece shows a dashed ring on B's
    phone and B cannot lift it; when A drops it, B sees it glide to the new cell within about a second.
12. **Two phones, async:** B closes the Holt; A places two pieces in the commons and one in A's nook, then
    presses Done; the feed gains one line; B opens the Holt and sees three paw flags, which clear on tap; A
    sees no flags and no sign of whether B looked.
13. After B moves a commons piece, A's piece bar offers "Put it back where it was" for 24 hours and it
    restores the exact spot; it is not offered for A's own moves, after 24 hours, or once the piece is in a
    nook; an undo cannot itself be undone.
14. Two different pieces dropped on the same cells from two phones both survive: one hops to the nearest
    free spot within a few seconds.
15. A plan saved for the commons can be put up by either partner in one atomic change; pieces not in the plan
    go to the chest; a piece sitting in the other partner's nook is reported as "busy elsewhere"; "Before
    '{name}'" restores the previous arrangement.
16. Keepsakes sit only in shelf slots and blankets only on the rail; the shelf sheet lists each with its
    provenance line.
17. A sound piece plays the goods kit's sound for it on tap, is silent with device sound off or Den sounds Off, and
    animated pieces hold still with reduced motion.
18. An otter whose whereabouts is `voyage` is not drawn and its plaque says where it is; resting, asleep and
    sheltering all draw the same blanket nap.
19. With 40 pieces on show, dragging a piece in the commons close-up holds 60 fps on a mid-range phone
    (in the e2e run: 95% of frames under 20 ms with 4× CPU throttling), and the idle den uses no JavaScript
    per frame.
20. `node scripts/check.mjs pet-holt` is clean, `node scripts/play.mjs pet-holt` passes, both themes look
    right at 360 px, there is no horizontal page scroll, and nothing is written outside `pet-holt.*` and the goods
    kit's own calls.
21. A piece on show cannot be picked in the goods kit's `GiftSheet`; after it is put away it can.
22. On a second phone, or on a cold start with a slow connection, the paw flags on things placed since my last visit
    still show.

---

## 11. Build notes

**Size:** L, upper end: about 3,000 lines for v1 without tests. If time runs short, cut in this order and
say so in the README: live holds (`hold` / `drop`), chalk thumbnails on plan cards (fall back to the piece
count), den captions.

**Rendering.** DOM, not canvas: one positioned container per room, each piece a memoised absolutely
positioned element holding the goods kit's `ItemArt`, placed with `transform: translate3d`. Zoom and the
overview are the same tree at a different `cellPx`. A drag moves exactly one element through a ref inside
`requestAnimationFrame`; React state changes only when the snapped cell changes. Idle animation is CSS only.
Write the drag as a small pointer-events hook (`setPointerCapture`, `touch-action: none` on pieces, native
horizontal scroll on the commons background, auto-scroll at 40 px from either edge at 8 cells per second);
`@dnd-kit` is installed and may be used instead if it does not fight the scroller.

**Suggested files** (`src/features/pet-holt/`):

| File | Holds | Lines |
|---|---|---|
| `feature.ts` | manifest: title "The Holt", tagline "Your den. A nook each, the rest for both.", icon 🪵, `needsPartner: false` | 20 |
| `App.tsx` | routes, query parameters, `useCovePresence()`, seen time, crate repair | 130 |
| `types.ts` | section 5 | 110 |
| `rooms.ts` | room specs, fixtures, slots, mirroring, build effects | 150 |
| `rules.ts` | piece definition from `ItemDef`, `checkSpot`, `firstFit`, `nearestFit`, snapping, `planMove`, permissions, write mode, caps, `findBumped`, `canPutBack`, effective placement | 400 |
| `plans.ts` | snapshot, `planApply`, limits | 150 |
| `otters.ts` | `otterSpots`, time of day | 100 |
| `crates.ts` | `pickCrate`, open, repair | 90 |
| `store.ts` | hooks over the collections and inventory, the write functions, the pending overlay, overlap repair, session wrap-up | 280 |
| `live.ts` | channel: here / bye / hold / drop | 90 |
| `content/*.ts` | strings, hints, captions, bubbles, plan names, provenance | 260 |
| `Backdrop.tsx`, `Fixtures.tsx` | den art, fixtures, crate, plaques | 400 |
| `Piece.tsx`, `Room.tsx`, `DenOtters.tsx` | piece wrapper with idle and tap animation, room layers in draw order, otters and bubbles | 300 |
| `Overview.tsx`, `RoomScreen.tsx` | 3.1, 3.2 and 3.3 | 330 |
| `Drawer.tsx`, `PieceBar.tsx`, `useDrag.ts` | drawer, piece bar, drag hook | 420 |
| `PiecesList.tsx`, `ShelfSheet.tsx`, `SettingsSheet.tsx` | 3.4, 3.5, settings | 230 |
| `PlansScreen.tsx` | 3.6 with chalk thumbnails | 190 |
| `e2e.play.mjs`, `README.md` | two-phone run; what is built, deviations, the later list | |

**Pure units that need tests**

| Unit | Cases |
|---|---|
| `checkSpot` | every zone in bounds and out; fixture rectangles in both nooks (mirroring); the Mouth columns; same-depth and cross-depth floor overlap; rug under a floor piece is fine; w-2 shelf piece across two slots and across two fixtures (refused); blanket on a shelf (refused) |
| `firstFit`, `nearestFit` | scan order; full lane returns `null`; nearest prefers the same depth; ties left then up |
| snapping | rounding at cell edges; clamping at both walls; automatic depth switch |
| permissions and `planMove` | every row of the table in 4.5 for both partners and for personal, partner's and Raft-owned pieces; write mode per row; `prev` only when leaving a commons spot; `arrived` only on a room change; cap refusal; away target by owner |
| `canPutBack` | own move, partner move, 23 h 59 min and 24 h, piece now in a nook, in the chest, after an undo |
| `findBumped` | no overlap; later mover is bumped; tie on time; three pieces on one slot |
| effective placement | every case 1 to 4 of 4.13 |
| `planApply` | identical room (no ops); piece gone; piece in the partner's nook; extra pieces tucked to the right place by owner; op count; automatic snapshot first |
| `otterSpots` | same inputs give the same output; each whereabouts state; both in the commons sit side by side; avoids front-depth cover |
| `cratePool`, `pickCrate` | nothing already owned; one per wanted zone; fills from the pool; respects `exclude`; empty pool |
| flags | first visit shows none; only the partner's arrivals after `entrySeenAt`; cap of 5 and overflow count |
| jar maths (later) | clamp to remainder and wallet; overshoot carries; progress bounds; raise only at or above cost |

**e2e scenario (`e2e.play.mjs`)**: A opens the crate and places three pieces in A's nook; B's phone shows
them appear. Both open the Raft crate (one wins). A and B drag the same chest piece (one wins, the other sees
the message). B leaves; A adds to the commons and presses Done; B returns and sees flags. B moves A's piece;
A puts it back. A saves a commons plan, changes the room, puts the plan up. Screenshots: den overview, nook
edit with the drawer, commons with a partner hold, plans, dark theme.

**Kit facts, checked against the kits' code**

| # | Fact |
|---|---|
| A1 | `<ItemArt itemId fit="cells" size={w * cellPx} />` draws a decor piece cropped to its `w : h` cells. The art touches the bottom edge (the top edge for `hang`; centred for `wall` and `rug`), so the wrapper needs no scaling. Pass `variant` and, for keepstones, `wearSeed`; `animate={false}` for thumbnails |
| A2 | `ItemDef.decor` is `{ zone, w, h, animated?, sound? }` with zones `floor`, `wall`, `hang`, `water`, `rug`, `shelf`. Every piece in today's catalog is inside the limits of 4.2 (rugs run from 1 × 1 to 3 × 2); a unit test checks it against `CATALOG` |
| A3 | `STARTER_KIT`, `findItems`, `owns`, `grantItem` (with `key`) and `markInUse` are exported |
| A4 | `useInventory({ owner: 'any' })` returns both partners' personal instances and the Raft's, each with `owner`; things still wrapped or stashed are left out |
| A5 | `grantItem` accepts `via: 'starter'` and `via: 'build'` |
| A6 | `useWhereabouts(memberId)` works for both members |

**Risks**

- *Small cells in the commons.* Mitigated by the scrolling close-up at 40 to 48 px, the lifted drag, nearest
  piece selection and the list. Check on a real 360 px phone before polishing anything else.
- *Compare-and-set latency.* Every commons move waits for the server; the pending overlay must make that
  feel instant and must always resolve (success, conflict or the 6 s fallback).
- *Art cost.* 40 inline SVG pieces can be heavy to paint. Keep pieces memoised by `rev` and `cellPx`, never
  re-render the scene during a drag, and promote only the dragged piece to its own layer.
- *Catalog drift.* Sizes or zones may change in the goods kit; the effective-placement rules make that safe.

**v1** (must work end to end): the den scene with both otters (4.9); close-ups; edit mode with all seven
zones, flip, depth and put away; nook and commons permissions with compare-and-set; the shared chest;
conflict handling and overlap repair; plans with the automatic "before" plan; keepsake shelves and the
blanket rail; paw flags; the feed lines and first-time reward; crates; sound on tap and idle animation; the
pieces list; per-piece "Put it back where it was"; live "in the den too" and holds; settings.

**Later** (specified above, same data shapes): the Cove Jar and the four builds (3.8, 4.12, 6.2); the
"Recent changes" history with "Put all back" (4.6); the preview link from the market (3.7); otter reactions
to decor (4.9, 6.8); Breeze ambient sound and the playable xylophone (4.11); live drag positions of the
partner's held piece; a home-screen widget. Not planned here, by the domain overview: the surprise makeover
of a partner's nook and co-made objects.

---

## 12. Changes

For anyone who started from an earlier version of this file:

1. `seenAt` moved from `useMySetting` to the private document `pet-holt.me/{memberId}`, read after `db.load` (4.8, 5).
2. Crates never contain a piece the receiver owns, grants carry keys, `CrateDoc` gained `granted`, and the repair rule
   is simpler (4.10).
3. The voice table is gone; taps use the goods kit's `playItemSound` (4.11, 6.9). If `sounds.ts` exists already, keep its
   retrigger guard and have it call the kit instead of playing its own notes.
4. New: `markInUse` after placing and putting away, with a repair on mount (4.13, case 15).
5. `noteRippleEvent('decor-placed')` in the session wrap-up (4.8).
6. No refund contract: the goods kit has no refunds, and no other module reads this module's collections (5).
7. The kit assumptions are now checked facts (11).
8. Rugs may be 1 cell wide and are squashed to the floor band when 2 cells tall; the old limit left the Sand-Dollar
   Mat out of the drawer (4.2).
