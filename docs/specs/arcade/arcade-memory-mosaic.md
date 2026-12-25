# Memory Mosaic (`arcade-memory-mosaic`)

Kind: feature · Size: L · Priority 1 · Depends on: `arcade-kit`
Binding references: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/arcade/_overview.md`.

Catalog entry this spec must match (owned by `arcade-kit`): genre label "jigsaw"; **no score variants**
(co-op records only: no `submitRun`, no `ResultsScreen`, no challenges, never picked as the Daily Dip); play
models `solo`, `async-coop`, `live-coop`.

Scope labels used throughout: **[core]** is the must-have v1. **[next]** is built in the same session, in the
order edges filter → surprise gifts → stopwatch, only after every [core] acceptance bullet passes. **[later]**
is out of scope. Anything unlabelled is [core].

---

## 1. Summary and fantasy

A jigsaw cut from your own photos, left out on a shared table that never has to be cleared for dinner. Pick a
picture (or one of the Cove scenes we draw in code), choose 12, 24, 48 or 96 pieces, and the app cuts
interlocking pieces and tips them out around a frame. The table is the same table on both phones: a piece you
join at lunch is joined when your partner opens it at night, and when you are both there you watch each other's
pieces glide about with a coloured rim.

It is the arcade's slowest, quietest co-op: no score, no clock unless you ask for one, no turns. The pleasure
is building a memory back together a few pieces at a time, and the best version of it is a **surprise**: one
partner wraps a picture the other has not seen, with a note that opens when the last piece clicks in.

---

## 2. Modes and two-player model

There is one mode: a **shared board**. Everything else is how a board is started and who is around.

| Situation | Model | What happens |
|---|---|---|
| Alone on the board | solo / async co-op | Drag, join, leave. Every drop is saved as small documents at once. |
| Partner opens it later | async co-op | They see the board exactly as it stands, plus a one-time shimmer on what was joined since their last visit. |
| Both on the board | live co-op | Each sees the other's held piece move in real time with that partner's colour rim. A held group is soft-locked for the other. Joins appear on both phones within about a second. |
| Surprise [next] | gift | One partner prepares a puzzle; the other solves it without ever seeing the picture. The author may watch, and may help if invited. |

**No turns, no ownership.** Either partner may move any loose piece at any time. There is nothing to wait for,
so there is no "your turn" notification and no nudge button.

**What each partner sees on the board.**

- The same pieces at the same table positions (positions are stored in table units, not pixels). Zoom, pan,
  the edges filter, the guide and the lid are per phone and are not shared.
- A progress line "31 of 48" and a quiet tally: both avatars with the number of pieces each has joined.
- A "<Name> is here" chip only while the partner has this board open. No "last seen", no "last played": the
  board never reports when the partner was on it.
- The partner's comfort level, shown openly next to their avatar in the pause sheet (`usePartnerComfort`).

**When the partner is away.** Everything works. Place pieces alone, start another mosaic, or wrap a surprise.
Drops made offline are queued and merge cleanly later, because a join can only ever be a correct join
(section 4.4). A mosaic one partner finishes alone still hangs in the shared gallery.

**Not paired yet** (`usePartner() === null`): creating and solving work as a solo activity; the surprise card
shows `PartnerGate`; the tally shows one avatar.

**Conflict model in one paragraph.** A board is not one document. It is a set of tiny documents: one per join
(append-only, idempotent) and one small position note per moved group. Two phones can therefore drop at the
same instant, online or offline, and the result is the union of both. Compare-and-set is used exactly once per
puzzle: the `active → done` flip, so completion effects happen once. (This is the "append-only move log" form
allowed by module-contract rule 9; a single packed board guarded by compare-and-set would make every
simultaneous drop a conflict, which is the opposite of what a shared jigsaw needs.)

---

## 3. Screens and flows

Routes inside the feature (all restorable from the URL):

| Path | Screen |
|---|---|
| `/` | Lobby |
| `/new` | New mosaic (query: `blob=<id>`, `gift=1`, `again=<puzzleId>`) |
| `/p/:puzzleId` | Board |
| `/gallery` | Gallery |
| `/gallery/:puzzleId` | Gallery detail |

Deep-link parameters honoured at `/` (redirect with `replace`): `?blob=<id>` → `/new?blob=<id>` (the link
Memories uses); `?mode=new` → `/new`; `?mode=gift` → `/new?gift=1`; `?mode=gallery` → `/gallery`;
`?match=<puzzleId>` → `/p/<puzzleId>`. `?daily=` and `?challenge=` are never issued for this game; if present
they are dropped and the lobby shows. The query string is read only (never written) by this module, in one place:
`App.tsx`, with the router's `useSearch()` (the kit's `useArcadeLaunch` knows nothing of `blob`).

### 3.1 Lobby (`/`)

`<ArcadeLobby gameId="arcade-memory-mosaic" modes hero extras howTo describeComfort />`. The kit renders the comfort picker and
how-to-play; bests and challenges are empty for this game and the kit hides them.

- **Hero:** a code-drawn strip: a sand-coloured frame half filled with pieces, a few loose pieces drifting on
  the water beside it, both otters each holding one.
- **Mode cards:**
  1. *Start a mosaic* (`async-coop`). Blurb: "Pick a picture. We'll cut it up and tip it out." → `/new`.
     Badge "Table's full" when 6 puzzles are active (section 4.13); the card then opens a sheet listing them.
  2. *Wrap a surprise* (`async-coop`) [next]. Blurb: "A picture they haven't seen, and a note for the last
     piece." → `/new?gift=1`. Badge "Draft saved" when my private draft exists. Unpaired: `PartnerGate`.
- **Extras, top to bottom:**
  - **On the table**: one row per active puzzle, newest first. Row: thumbnail 56 px (the picture; a wrapped
    parcel for a surprise I have not finished; the picture for a surprise I authored), title, piece count,
    `ProgressBar` with "31 of 48", both avatars with their tallies, and a presence dot on the partner's avatar
    while they are on that board. A surprise addressed to me that I have not opened carries the badge "For
    you". Tap → `/p/<id>`. Long-press or the row menu: "Remove from the table" (section 4.13).
  - **Gallery strip**: the three most recently finished pictures and "See all 12" → `/gallery`. With none:
    "Finished mosaics hang here."
- **Comfort picker text** (`describeComfort` on `ArcadeLobby`):
  - calm: "Pieces snap from further away" · "A faint picture shows in the frame" · "Any piece can click
    straight into its place"
  - rolling: "Standard snap" · "The lid is there when you want a look" · "Edge pieces click into the frame;
    the rest join their neighbours"
  - choppy: "Pieces need to be close to snap" · "No guide, no lid, no glow"
  - footer line: "This is yours alone. Your partner picks their own, and both work on the same board."
- **Empty state** (no puzzles at all): `EmptyState` icon 🧩, "Nothing on the table yet", "Cut your first
  mosaic from a photo, or try a Cove scene.", action "Start a mosaic".
- States: cached data shows immediately; no spinners.

### 3.2 New mosaic (`/new`)

A `Screen` titled "New mosaic" ("Wrap a surprise" with `gift=1`), three stacked sections and a sticky footer.

1. **Picture.**
   - A primary tile "Choose a photo" (a real `<input type="file" accept="image/*">` behind a `Button`; no
     `capture` attribute, so the phone offers library or camera).
   - "Cove scenes": a horizontal row of scene thumbnails (rendered from the scene functions at 150×200),
     each a button labelled with the scene title.
   - Arriving with `blob=<id>`: the photo is preselected and this section collapses to its thumbnail with
     "Change". Arriving with `again=<puzzleId>`: that puzzle's source is preselected.
   - After a choice: a preview of the picture as it will be cut (after any trim, section 4.1) with the cut
     lines of the selected piece count drawn over it. If a trim was applied the caption reads "Trimmed a
     little at the sides so the pieces come out even." (or "top and bottom").
2. **Pieces.** `SegmentedControl` 12 · 24 · 48 · 96, default 24. Under it one line: "12: a coffee break" ·
   "24: an easy evening" · "48: a few sittings" · "96: a week on the table". A count is disabled with the
   caption "This picture is too small for 96 pieces." when the source is too small (section 4.1).
3. **Details.**
   - `TextField` "Name (optional)", 40 characters, rotating placeholder (section 6.4).
   - [next] `Switch` "Stopwatch" with caption "Counts only while one of you is puzzling. Can't be added
     later." Hidden in gift mode.
   - [next] Gift mode only: `TextArea` "Your note" (280 characters, required, rotating placeholder from
     section 6.3), caption "Opens when the last piece clicks in."; wrap picker (three code-drawn papers); the
     line "<Name> won't see the picture until it's finished."
4. **Footer.** `Button` primary "Cut it up" (gift: "Wrap and send"), disabled until a picture is chosen
   (gift: and the note is not empty). On tap: upload the photo if it is a device file
   (`blobs.upload(file, { maxEdge: 1600 })`, button shows `loading`), create the documents (section 5.3),
   then `nav.go('/p/<id>', { replace: true })` (gift: back to the lobby with the toast "Wrapped and on its
   way.").

States and errors:

- Offline with a device photo: the footer button is disabled with "Photos need a connection to upload. Cove
  scenes work offline."
- Upload fails: toast "That photo didn't make it. Try again?"; the form keeps its state.
- `blob=<id>` that fails to load: `EmptyState` "We couldn't find that photo", action "Choose another".
- Table full (6 active): the screen shows "The table's full. Finish one or take one off first." with a button
  to the lobby.
- Gift mode autosaves the draft (private document, section 5) on every change, debounced 800 ms, so "prepare
  a surprise while they're away" survives a reload and never appears on the partner's phone.

### 3.3 Board (`/p/:puzzleId`)

Inside `<ArcadeShell gameId hud paused onPausedChange onQuit howTo settings wakeLock>`. Every drop is saved, so also
pass `saved` once the kit has it (requested in `docs/requests/arcade-sand-sketches--shell-saved-play.md`); until then
the shell's "Leave this dip?" question is wrong here.

Layout, top to bottom (portrait, 360–430 px wide):

1. **HUD** (`<Hud>`): no score, no best, no moves. `objective` slot: "31 of 48" in display type, then two
   small avatars with counts ("19" and "12"). `timerMs` only when the puzzle has a stopwatch [next]. To the
   right: the "<Name> is here" chip when the partner is on this board.
2. **Playfield:** one `GameCanvas` filling all remaining height. It shows the table (wet-sand surface), the
   frame (a rope-edged tray exactly the size of the picture), the guide when on, all pieces, and holds.
3. **Tool row** (52 px, thumb zone, real buttons with labels): 
   - "Edges" toggle chip [next].
   - "Guide" toggle chip (calm and rolling; absent for choppy and for an unfinished surprise).
   - "Lid" button: a 40 px thumbnail of the picture; press and hold (or tap to toggle) to show the whole
     picture in an overlay card. Absent for choppy and for an unfinished surprise.
   - "Fit" (zoom to the whole table), then "−" and "+" zoom buttons.

Interactions (rules in 4.5 and 4.6):

- **Drag a piece.** Touch a piece and move more than 8 px: its whole group lifts above the finger and follows.
  A soft glow marks a join that would happen on release. Release: it snaps and merges, or stays where dropped.
- **Tap to move** (the non-drag alternative, always available). Tap a piece: its group is selected (rim in my
  colour, tool row shows "Tap where it should go" and a "Put down" button). Tap any table point: the tapped
  piece's centre glides there in 150 ms and the normal drop rule runs. Tap the selected piece again or "Put
  down" to deselect.
- **Pan and zoom.** One finger on empty table pans. Two fingers pinch-zoom around their midpoint and pan.
  Double-tap empty table toggles between "fit the table" and "fit the frame". While a piece is held, holding
  it within 36 px of a playfield edge pans the view that way (4.5).
- **Partner's hold.** A group the partner is holding is drawn above everything but my own held group, with a
  3 px rim in their member colour and their small avatar pinned to its corner. Touching it gives a short
  wobble; it cannot be picked up until they let go or the lock expires.
- **Catch-up.** On opening, if the partner joined pieces since my last visit, those groups glow once for
  1.5 s and a toast says "<Name> joined 9 pieces while you were away." (count only, no times).
- **Pause sheet rows** (`settings`): "Lift pieces higher" (72 px instead of 48), "Show cut lines on finished
  picture" (off), the partner's comfort level as a read-only row, [next] "Let <Author> place pieces too"
  (recipient of a surprise only), [next] "Your note" (author of a surprise only, read-only), and "Take this
  mosaic off the table" (confirm).

States:

- **Cutting.** First open on this device: the picture is decoded, scaled and cut into sprites in slices of 8
  pieces per frame. A centred card shows a `ProgressBar` and "Cutting 48 pieces…". Typically under a second.
- **Picture unavailable** (blob deleted in Memories, or first load while offline): `EmptyState` "This picture
  has drifted off" / "We can't load it right now. If it was deleted, this mosaic can't be finished.", actions
  "Try again" and "Take it off the table". Cove scenes never hit this state.
- **Not enough memory** (sprite build fails twice, 4.14): `EmptyState` "This phone couldn't cut that many
  pieces" / "Try it on the other phone, or start one with fewer pieces."
- **Unknown puzzle id** (deleted on the other phone): "That mosaic was taken off the table." with "Back to the
  table".
- **Rules version.** `doc.v` lower than this build's `RULES_VERSION`: the board is read-only with "This mosaic
  was cut before an update." and one action, "Re-cut it fresh" (creates a new puzzle from the same source and
  removes this one, after a confirm that says joined pieces start over). Higher: "Your partner's app is
  newer. Reload to keep puzzling."
- **Offline.** No banner while puzzling: drops are saved locally and sent later. `useConnection().online ===
  false` only changes the partner chip (hidden) and adds a small "saved on this phone" dot in the HUD.
- **Watching a surprise I authored** [next]: the board is view-only (pieces cannot be picked up) with a
  footer line "This one's for <Name>. You can watch." unless the helper switch is on.
- **Finished** (`status === 'done'`): the route redirects to `/gallery/<id>` unless this member has not seen
  the finish yet, in which case the finish sequence (3.4) plays first.

### 3.4 Finish sequence (overlay on the board)

Triggered on the phone that makes the last join, and once on the other partner's phone the next time they
open the puzzle (or immediately if they are on the board).

1. View glides to "fit the frame" (400 ms). Seams fade: the piece sprites cross-fade to the uncut picture over
   900 ms. The frame's rope glows. `celebrate('confetti')`, `sfx.play('win')`, `haptics.success()`.
2. Both otters (`OtterAvatar`, mood happy) rise from the bottom edge holding paws. Headline from the
   completion pool (6.2). Below: "<A> 31 · <B> 17" and, with a stopwatch, "1:12:40 on the table" plus "New
   joint record for 48 pieces" when it is one.
3. Surprise only [next]: the wrap paper peels off a note card that unfolds (350 ms): "From <Author>" and the
   note text. The picture is now visible everywhere.
4. Buttons: "Hang it in the gallery" (primary → `/gallery/<id>`), "Start another" (→ `/new`).

Reduced motion: steps 1–3 become a single 200 ms cross-fade with no confetti and no rising otters (they are
simply present).

### 3.5 Gallery (`/gallery`) and detail (`/gallery/:puzzleId`)

- **Gallery:** `Screen` "Mosaic gallery". Two-column grid, newest first. Card: the picture (object-fit cover,
  4:5), title, finished date (`formatDay`), piece count, a small parcel mark for surprises. Empty:
  `EmptyState` "Nothing hung yet" / "Finished mosaics hang here with the day you finished them."
- **Detail:** the full picture (uncropped to its trim, pinch-zoomable via the platform's image handling or a
  simple fit-width image), title, "Finished 14 March · 48 pieces", tally line, stopwatch time if any, the
  surprise note in a card ("From <Author>") if any, and a `TextField` "Caption" (140 characters, either
  partner may edit, saved with `db.merge`). Actions: "Puzzle it again" (→ `/new?again=<id>`), menu "Remove
  from gallery" (confirm: "This takes it down for both of you.").
- A photo that no longer loads shows a sand-coloured placeholder with "Picture no longer available"; the
  rest of the card stays.

---

## 4. Rules and mechanics

Pure, seeded, unit-tested. `export const RULES_VERSION = 1`; bump it for any change to grid choice, cut
geometry, edge indexing, table layout or scatter (anything that changes what a stored seed and stored offsets
mean). Shared logic uses only integers and `+ − × ÷`; no `Math.sin`, `Math.pow` or `Math.log`.

Notation: `N = cols × rows`. Piece index `p = r × cols + c` (row 0 at the top). **Seat**: members sorted by
`(joinedAt, id)`; the first is seat 0, the second seat 1. Seats are stored in documents instead of member ids.

### 4.1 Units, grid choice and trim

**Table units.** One cell is `CW = 100` units wide and `CH` units tall (`80 ≤ CH ≤ 125`). The picture is
`PW = cols × CW` by `PH = rows × CH` units. All stored positions are integers in these units, so both phones
agree regardless of screen size.

**Grid choice** (`chooseGrid(srcW, srcH, count)`; run once by the creator, result stored in the puzzle doc):

1. Candidates `[cols, rows]`: 12 → `[3,4] [4,3] [2,6] [6,2]`; 24 → `[4,6] [6,4] [3,8] [8,3]`;
   48 → `[6,8] [8,6] [4,12] [12,4]`; 96 → `[8,12] [12,8] [6,16] [16,6]`.
2. For each, the cell aspect is `ca = (srcW × rows) / (srcH × cols)`; its cost is `max(ca, 1/ca)`. Take the
   lowest cost; on a tie take the earlier candidate in the list.
3. **Trim** so cells are never more elongated than 4:5. If `ca > 1.25`: keep the full height and centre-crop
   the width to `round(srcH × 1.25 × cols / rows)`. If `ca < 0.8`: keep the full width and centre-crop the
   height to `round(srcW × rows / (0.8 × cols))`. Otherwise no trim. Store `crop = { x, y, w, h }` in source
   pixels.
4. `CH = clamp(round(100 × (crop.h × cols) / (crop.w × rows)), 80, 125)`.

Typical results: a 3:4 phone photo gives 3×4, 4×6, 6×8 or 8×12 with no trim; a square photo at 24 pieces is
trimmed by about 8% on each side.

**Minimum size.** A count is offered only if `crop.w / cols ≥ 48` and `crop.h / rows ≥ 48` source pixels.
Cove scenes are drawn at any size, so every count is always offered for them (their source size is the
logical 900×1200).

### 4.2 The cut

`makeCut({ cols, rows, cw: 100, ch, seed }) → Cut`. All randomness comes from `rng(seed).fork('cut')`, drawn
in the exact order below.

**Vertices.** A `(cols + 1) × (rows + 1)` lattice; vertex `(i, j)` sits at `(i × CW + jx, j × CH + jy)`.
Draw, for `j` from 0 to `rows` and within it `i` from 0 to `cols`, two integers `a = int(−6, 6)` and
`b = int(−6, 6)` (always draw both). Then `jx = a` unless `i` is 0 or `cols` (then 0); `jy = round(b × CH /
100)` unless `j` is 0 or `rows` (then 0). So border vertices slide only along the border and the outline of
the picture stays a perfect rectangle with **flat borders**.

**Interior edges and their indices.**

- Horizontal edge `H(c, r)` for `r` in `1..rows−1`, `c` in `0..cols−1`: from vertex `(c, r)` to
  `(c + 1, r)`, between piece `(c, r − 1)` above and piece `(c, r)` below. Index `e = (r − 1) × cols + c`.
- Vertical edge `V(c, r)` for `c` in `1..cols−1`, `r` in `0..rows−1`: from vertex `(c, r)` to `(c, r + 1)`,
  between piece `(c − 1, r)` on the left and `(c, r)` on the right.
  Index `e = cols × (rows − 1) + r × (cols − 1) + (c − 1)`.
- Total `E = 2 × cols × rows − cols − rows` (8×12 → 172). `edgePieces(cut, e) → [a, b]` returns the
  up-or-left piece first. `pieceEdges(cut, p)` returns up to four `{ e, other }`.

**Tab parameters.** For each interior edge in index order draw six integers:
`sign = chance(0.5) ? 1 : −1`, `c = (50 + int(−6, 6)) / 100`, `nw = (8 + int(0, 3)) / 100`,
`hw = (16 + int(0, 4)) / 100`, `hh = (20 + int(0, 6)) / 100`, `sk = int(−2, 2) / 100`.

**Tab curve.** In edge-local coordinates `u` runs 0 → 1 from the edge's first vertex `A` to its second `B`,
and `v` is the bulge. Let `d = 0.5 × (0.45 × hh − 0.02)`. The curve is four cubic beziers through 13 control
points:

| # | Point `(u, v)` | Role |
|---|---|---|
| 0 | `(0, 0)` | start |
| 1 | `(0.55 × (c − nw), 0)` | control |
| 2 | `(c − nw − 0.03, 0.02 − d)` | control (slight dip before the neck) |
| 3 | `(c − nw, 0.02)` | neck base, near side |
| 4 | `(c − nw + 0.06, 0.45 × hh)` | control (pinches the neck) |
| 5 | `(c − hw − 0.10 + sk, hh)` | control (swells the head) |
| 6 | `(c + sk, hh)` | top of the head |
| 7 | `(c + hw + 0.10 + sk, hh)` | control |
| 8 | `(c + nw − 0.06, 0.45 × hh)` | control |
| 9 | `(c + nw, 0.02)` | neck base, far side |
| 10 | `(c + nw + 0.03, 0.02 − d)` | control |
| 11 | `(1 − 0.55 × (1 − c − nw), 0)` | control |
| 12 | `(1, 0)` | end |

Map each to table units with `P = A + u × (B − A) + sign × v × K × n`, where `K = min(CW, CH)` and `n` is the
fixed axis normal: `(0, 1)` for horizontal edges (positive bulges down, into the lower piece) and `(1, 0)` for
vertical edges (positive bulges right). The head comes out about one and a half times as wide as the neck,
which is what makes pieces look locked. The builder may tune the constants in the table; no test depends on
them, and every tab stays within 26 units of its edge line plus 6 of vertex jitter. A border edge is the
straight segment between its two vertices (2 points).

Each edge is generated **once** and stored as a flat `Float64Array` of absolute control points
(`cut.edges[e]`, 26 numbers). 

**Piece outline.** `pieceOutline(cut, p)` concatenates four sides clockwise: top edge forward (left → right),
right edge forward (top → bottom), bottom edge **reversed**, left edge **reversed**. "Reversed" means the very
same control points read from last to first, so two neighbours share bit-identical curve data and interlock
with no gap or overlap. `piecePath(cut, p): Path2D` is built from the outline in table units with the piece
at its home position (`moveTo`, then `bezierCurveTo` or `lineTo` per segment, `closePath`).

Border pieces: `isBorder(cut, p)` is true when `c` is 0 or `cols − 1` or `r` is 0 or `rows − 1`.

### 4.3 Table and scatter

`makeTable(cut) → Table`. The world origin `(0, 0)` is the frame's top-left corner, so piece `p`'s home is
`(c × CW, r × CH)`.

- Slot size `SW = 130`, `SH = round(1.3 × CH)`.
- Frame block, in slots: `fc = ceil((PW + 30) / SW)` wide, `fr = ceil((PH + 30) / SH)` high.
- Slot grid: `TC = fc + 2` columns (one column of slots either side of the frame) and `TR = fr + RB` rows,
  where `RB = max(1, ceil((N − 2 × fr) / TC))` rows lie below the frame.
- The frame block is slot columns `1..fc`, slot rows `0..fr − 1`; the frame is centred in it:
  `frameX = SW + floor((fc × SW − PW) / 2)`, `frameY = floor((fr × SH − PH) / 2)`.
- Table rectangle in world units, with a 20-unit lip: left `−frameX − 20`, top `−frameY − 20`,
  right `TC × SW − frameX + 20`, bottom `TR × SH − frameY + 20`.
- Free slots in row-major order, skipping the frame block: there are `2 × fr + TC × RB ≥ N` of them.

Reference sizes with square cells: 3×4 → 5×5 slots; 4×6 → 6×8; 6×8 → 7×12; 8×12 → 9×19.

**Scatter** (`scatterOffsets(cut, table, seed) → Int16Array` of `[ox, oy]` per piece):
`s = rng(seed).fork('scatter')`; `order = s.shuffle(freeSlots)`; then for `p` from 0 to `N − 1` draw
`jx = s.int(−12, 12)` and `jy = s.int(−12, 12)`. Piece `p` starts with its cell's top-left at
`(slotLeft + (SW − CW) / 2 + jx, slotTop + floor((SH − CH) / 2) + jy)` for slot `order[p]`, converted to world
units; its **offset** is that position minus its home. A new puzzle therefore needs no position documents at
all: both phones derive the same scatter from the seed.

### 4.4 Board state: links, anchors, groups

A board is resolved by a pure function from two kinds of small documents (shapes in section 5):

- **Link**: "this interior edge is joined" (`e<edge>`) or "this piece's group is in the frame" (`h<piece>`).
  Links are only ever added. A link names a real neighbour pair, so every link is a correct join.
- **Anchor**: "the group containing piece `p` sits at offset `(ox, oy)`; it had `n` pieces when I dropped it
  at time `t`". At most one per piece per seat (`a<piece>-<seat>`).

`resolveBoard(cut, scatter, links, anchors) → Board`:

1. Union-find over `N + 1` nodes; node `N` is the **frame**. Sort links by `(t, id)` ascending and apply
   them: `e<edge>` unites its two pieces, `h<piece>` unites the piece with the frame. Each link that actually
   merges two different sets is an **effective join** and adds 1 to `tally[link.by]`; a link inside one set
   is redundant and counts for nobody.
2. Each set that does not contain the frame is a **loose group**; the pieces in the frame's set form the
   **placed group**.
3. Offsets. The placed group is at `(0, 0)`. A loose group takes the offset of its best anchor among all
   anchors whose `p` is a member: highest `n` first, then latest `t`, then lowest `p`, then lowest seat. A
   loose group with no anchor uses the scatter offset of its lowest-indexed piece.
4. Draw order (bottom to top): the placed group; loose groups by their best anchor's `t` ascending (never
   moved counts as 0), ties by lowest piece index; then the partner's held group; then mine.
5. `joined = tally[0] + tally[1]` (the number shown as "31 of 48"; it reaches exactly `N` on a finished,
   framed puzzle). `complete` is true when all `N` pieces are in one set.

Properties the tests must hold: the result does not depend on the order in which documents arrive;
re-applying any document changes nothing; adding a link never splits a group; a group is always drawn at one
single offset, so assembled work can never tear apart. The `n`-first rule means that when two phones disagree
about where something is, **the larger assembly's position wins**, and a stale drop of a single piece made
offline cannot drag a finished corner across the table.

The placed group is immovable. Loose groups move as one rigid body.

### 4.5 Picking up, dragging, tap to move

- **Pick.** On pointer down, test groups from top to bottom: convert the point to table units, subtract the
  group's offset, and test each member's `Path2D` with `isPointInPath` on a 1×1 scratch context (bounding-box
  check first). If nothing is hit, repeat at 8 points on a circle of radius 16 px and choose the hit whose
  cell centre is nearest the finger. Not pickable: the placed group, a group soft-locked by the partner
  (4.8), pieces hidden by the edges filter, anything while the pause sheet is open, anything on a read-only
  board.
- **Drag threshold** 8 px. Before it, a release is a tap (tap to move). A second finger landing within
  150 ms of the first and before the threshold turns the gesture into a pinch and cancels the pick; after the
  threshold a second finger is ignored.
- **Lift.** A held group whose on-screen bounding box is under 160 px in both directions is drawn `LIFT = 48`
  px above the finger (72 with "Lift pieces higher"), easing up over 90 ms. Bigger groups are not lifted. All
  snap maths use the lifted, drawn position.
- **Edge pan.** While holding, if the finger is within 36 px of a playfield edge and the view can pan that
  way, pan at up to 480 px/s, proportional to how deep into the band the finger is.
- **Clamp.** A held or dropped group is kept inside the table: its cell bounding box (no tabs) may not cross
  the table rectangle.
- **Glow.** Each frame, run the snap test (4.6) on the current position; if it would snap, draw a soft glow
  on the target (the neighbouring group's rim or the home cell). No glow at comfort `choppy`.
- **Cancel.** `pointercancel`, backgrounding the app or opening the pause sheet returns the group to where it
  was picked up (150 ms glide) and sends a `cancel` message. Nothing is written.
- **Zoom limits.** View scale `s` is pixels per table unit. `sFit = min(viewW / tableW, viewH / tableH)`.
  `sMin = sFit`, `sMax = max(1.4, sFit)` (a 140 px cell). "Fit the frame" is
  `min(viewW / (PW + 40), viewH / (PH + 40))` clamped to `[sMin, sMax]`. Pan is clamped so the table always
  covers the view on an axis where it is larger than the view and is centred on an axis where it is smaller.
  The "+" and "−" buttons multiply and divide `s` by 1.4 around the view centre.
- A member holds at most one group at a time.

### 4.6 Drop: snap, merge, write

`planDrop(board, cut, table, input) → DropPlan` is pure. Input: the held group `G`, its dropped offset
(rounded to integers, clamped), my seat, my comfort level, the set of pieces hidden on my phone, the partner's
current hold, `t = now()`.

1. **Tolerance.** `τ` = 30% (calm), 22% (rolling), 16% (choppy). `tx = round(τ × CW)`,
   `ty = round(τ × CH)`. An offset difference `(dx, dy)` is "near" when `|dx| ≤ tx` and `|dy| ≤ ty`. Its size
   for ranking is the integer `(dx × CH)² + (dy × CW)²`.
2. **Candidates.**
   - The **frame**, with `(dx, dy)` equal to the dropped offset itself, if it is near and `G` may home:
     comfort is calm, or `G` contains at least one border piece.
   - Each **neighbouring group** `H` reached through an interior edge with one piece in `G` and the other in
     `H`, if `offset(G) − offset(H)` is near. The placed group counts as `H` with offset `(0, 0)`. Skip `H`
     if the partner is holding it or if it is a single piece hidden by my edges filter.
3. **No candidate:** the plan is one anchor for `G` at the dropped offset (skipped if the group moved less
   than 2 units from where it was picked up). `snapped: false`.
4. **Otherwise** pick the candidate with the smallest size; ties go to the frame, then to the group with the
   lowest piece index. `G` moves so that its offset equals the target's exactly.
5. **Also merge** every other neighbouring group (same skip rules) whose offset is now exactly equal to
   `G`'s new offset. In practice this is how a piece dropped between two placed or pre-aligned neighbours
   joins both.
6. **Writes**, one `db.batch` of plain operations (optimistic, offline-safe), all with the same `t` and
   `by: mySeat`:
   - target frame → link `h<lowest piece of G>`;
   - for the target group and each extra merged group that is not already in the same set as an earlier
     target in this plan → link `e<lowest edge index between G and that group>`;
   - if the resulting set is loose → anchor `a<lowest piece of the merged set>-<seat>` with the shared
     offset and `n` = merged size. If it is placed, no anchor.
7. **Feedback** (section 8) and the live `drop` message.

Because a redundant link is harmless and a link document has a fixed id per edge, doing the same join twice
(two phones, or a retry) leaves the board unchanged.

### 4.7 Completion

When `resolveBoard(...).complete` is true and the puzzle doc says `active`, a phone that sees it runs `finish`. The
feed post and the notice speak for the phone that writes them ("<Name> finished…"), so the phone of `doneBy` runs it at
once, and the other phone runs steps 2 to 5 only if the puzzle is still `active` 10 s after it first saw it complete
(the finisher closed the app or dropped off):

1. Play the finish sequence locally at once (even offline; the picture is whole and the joy should not wait).
2. Compute `tally`, `doneBy` (author of the last effective join), `elapsedMs` (sum of both clock docs, if a
   stopwatch).
3. If the final set is not in the frame, include the link `h<lowest piece>` credited to `doneBy` so the
   picture sits in its frame and the tally sums to `N`.
4. Flip the puzzle with compare-and-set: `db.merge(puzzles, id, { status: 'done', doneAt: now(), doneBy,
   tally, elapsedMs }, { ifRev: doc.rev })`. On `ConflictError` re-read: if it is already `done`, stop; else
   retry (5 times at most). On `OfflineError` retry when `useConnection().online` turns true.
5. Only the phone whose write succeeds runs the once-only effects in section 7 (each also carries an
   idempotency key). Personal Shells are not among them: each phone claims its own when it shows the finish sequence.

Each member's phone shows the finish sequence once: after showing it, write the marker
`seen/<puzzleId>.<seat>` (plain `db.set`). A phone that opens a `done` puzzle without its member's marker
plays the sequence first.

### 4.8 Live holds and soft locks

Channel `arcade-memory-mosaic.live`. Every message carries the puzzle id `p` and a per-sender counter `n`;
messages for another puzzle, or with `n` not greater than the last seen, are ignored. `g` is the lowest piece
index of the held group as the sender sees it; the receiver treats it as "the group containing piece `g`".

| Message | When | Payload |
|---|---|---|
| `grab` | drag threshold passed, or a piece selected by tap | `{ t: 'grab', p, n, g, ox, oy }` |
| `drag` | while moving, at most every 80 ms; and every 1500 ms while held still (keep-alive) | `{ t: 'drag', p, n, g, ox, oy }` |
| `drop` | released | `{ t: 'drop', p, n, g, ox, oy, snapped }` (the final offset after snapping) |
| `cancel` | drag cancelled or deselected | `{ t: 'cancel', p, n, g }` |

Receiver state is one value, `partnerHold: { g, ox, oy, until } | null`, managed by a pure reducer:

- `grab` / `drag` → set the hold with `until = receivedAt + 5000` (local monotonic clock).
- `drop` / `cancel` → clear it.
- **Expiry:** `holdActive(hold, nowMs)` is `nowMs < hold.until`. An expired hold is cleared on the next frame
  and the group glides back to its document position (250 ms).
- **Same piece, same moment.** If a `grab` or `drag` arrives for the group I am holding: the lower seat keeps
  it. Seat 0's phone ignores the message and immediately sends a `drag`; seat 1's phone cancels its own hold
  without writing or sending anything, shows the partner's hold, and toasts "<Name>'s got that one."

While a hold is active the group is drawn at the streamed offset, eased toward the latest value (critically
damped, about 100 ms), with the partner's rim. It cannot be picked up and is not a snap target (4.6). After a
`drop` the group stays at the dropped offset, rim fading over 400 ms, until the matching documents arrive or
2 s pass, so it never flickers back.

Presence: on the board call `setPresence({ mosaic: puzzleId, mosaicActive: true })`; set `mosaicActive:
false` when paused or idle for 60 s; set `mosaic: null` on leaving. The partner chip shows when
`usePresence().online && state.mosaic === puzzleId`.

Channel traffic is best-effort and never needed for correctness: with every message lost, both boards still
converge through documents.

### 4.9 Comfort levels (each member's own, applied to their own drops and view)

| Lever | calm | rolling (default) | choppy |
|---|---|---|---|
| Snap tolerance `τ` | 30% of a cell | 22% | 16% |
| Homing into the frame | any group | groups with a border piece | groups with a border piece |
| Guide picture in the frame | on by default, 22% opacity | off by default, toggle shows it at 12% | none |
| Lid (whole picture on demand) | yes | yes | no |
| Join glow while dragging | yes | yes | no |

An unfinished surprise never shows a guide or lid at any level, for either partner's phone (the author sees
the lid only in the gallery after it is finished). Changing comfort takes effect on the next drop.

### 4.10 Edges filter [next]

A per-phone toggle. While on, a piece is hidden (not drawn, not pickable, not a snap target) when it is a
group of one, is not a border piece and nobody is holding it. Groups of two or more and all border pieces
stay. A hidden piece the partner picks up appears while held and hides again when dropped loose. The chip
shows the hidden count ("Edges · 30 hidden"). The filter resets to off when the board is left.

### 4.11 Stopwatch [next]

Chosen at creation only. It measures **time on the table**: wall-clock time during which at least one partner
is actively puzzling, counted once when both are.

- A phone is *active* when the board is visible, not paused, the puzzle is `active`, and a pointer event
  happened in the last 60 s.
- A phone *counts* when it is active and either the partner is not active on this board
  (`!(presence.online && state.mosaic === id && state.mosaicActive)`) or my seat is lower than theirs.
- While counting, accumulate frame time (each step clamped to 1000 ms) and flush with
  `db.inc('arcade-memory-mosaic.clocks', '<id>.<seat>', 'ms', delta)` every 10 s and on pause, hide and
  leave. Displayed time = both clock docs plus my unflushed remainder.
- At completion `elapsedMs` is frozen into the puzzle doc and offered as a joint record for its piece count
  (section 7). The HUD shows only the joint total, never a per-partner time.

### 4.12 Surprise gifts [next]

- **Draft.** While being prepared, the gift exists only as the author's **private** document
  `drafts/gift-<seat>` (one draft per member). Nothing reaches the partner's phone.
- **Send.** "Wrap and send" writes, in one batch: the puzzle doc with `gift: { to, wrap, helper: false }`,
  the note doc, and the deletion of the draft; then one `gift` notification.
- **Hidden picture.** For the recipient until `done`: lobby and board show the parcel instead of a
  thumbnail; no guide, no lid; the title shows as "A surprise from <Author>" even if the author named it
  (the name appears after completion). The pieces themselves are of course the picture, revealed as it grows.
- **The note** is kept by the honour system, as `docs/PLATFORM.md` section 7 prescribes for hidden game
  information: it is an ordinary shared document that the recipient's UI neither reads nor renders until the
  puzzle is `done`. A truly author-private note could only be revealed by the author's phone, and the reveal
  must happen the instant the last piece clicks even if the author is asleep. The draft, where secrecy from
  an idle glance at the partner's lobby matters, is the private document.
- **Who solves.** The recipient. The author's board is view-only (they see pieces move live and the progress
  line) until the recipient turns on "Let <Author> place pieces too" (`gift.helper = true`, `db.merge`),
  which either can later turn off. The author's own joins then count in the tally like any other.
- **Opening.** The first time the recipient opens the board the parcel unwraps (600 ms), `gift.openedAt` is
  set (`db.merge`) and the gift notification is cleared.
- No stopwatch on gifts. A gift counts toward the six active puzzles. The author can take it back, and the
  recipient can take it off the table, with the usual confirm (the note is deleted unread).

### 4.13 Limits, removal, versions

- At most **6 active puzzles** per Raft (checked against the local cache at creation; a rare race to 7 is
  harmless). The gallery is unlimited.
- **Removing a puzzle** (active or finished, either partner, `confirmDialog`): delete the puzzle doc, its
  note, clocks, seen and visit markers, and every doc in its board collection in batches of at most 100.
  Call `blobs.remove(blobId)` only if `source.owned` is true and no other puzzle doc references that blob.
  A blob that arrived by `?blob=` belongs to Memories and is never removed here.
- **"Puzzle it again"** creates a new puzzle from the same source with a new seed; for a photo it reuses the
  blob id and copies `owned`.
- **Late writes.** A phone that was offline while the puzzle was removed may still send joins, a caption or a clock
  tick. A `puzzles` document without a `source`, `crop`, `cols`, `rows` and `status` is ignored everywhere; stray board
  documents of a removed puzzle are never read.
- Title 40 characters, caption 140, note 280; trimmed; empty title falls back to the scene title or
  "Mosaic · <formatDay(createdAt)>".

### 4.14 Sprites and memory

Each piece is drawn once into an atlas; the board then only calls `drawImage`. Never `clip()` per frame.

- Sprite box per piece: `(CW + 72) × (CH + 72)` units (a fixed 36-unit margin covers tabs, jitter and rim).
- Scale `q` (pixels per unit) = `min(crop.w / PW, sqrt(6,000,000 / (N × (CW + 72) × (CH + 72))), 4)`. This
  caps all sprites together at 6 megapixels (24 MB) whatever the count: about 4 px per unit at 12 pieces and
  about 1.45 at 96 (a 145 px cell).
- **Texture:** decode the picture with an `Image` element (`await img.decode()`), draw the `crop` rectangle
  into one canvas of `round(PW × q) × round(PH × q)` pixels (at most about 2 megapixels). It is used to cut
  sprites, as the guide, as the lid and for the finish cross-fade. The module never reads pixels back
  (`getImageData`, `toDataURL`, `toBlob`), so a cross-origin photo cannot break it.
- **Atlases:** sprite cells of `ceil((CW + 72) × q) × ceil((CH + 72) × q)` pixels packed row-major into
  canvases no larger than 2048×2048 (well under the iOS single-canvas area limit). `atlasLayout(N, sw, sh)`
  is pure and tested. 96 pieces → 2 atlases; 12 pieces → 3.
- **Cutting a sprite:** translate to its cell, `clip(piecePath scaled by q)`, draw the texture offset so the
  piece's home region lands in the cell, restore; then stroke the path twice for a rim: 1.25 px dark at 35%
  and, clipped inside, 1 px light at 30% offset up-left (a soft bevel). 8 pieces per animation frame.
- **Failure:** if a canvas context comes back null or drawing throws, release everything, halve the budget to
  3 megapixels and try once more; then show the "not enough memory" state.
- **Release:** on leaving the board set every atlas and the texture to `width = height = 0` and drop the
  references (this is what actually frees canvas memory on iOS).
- **Rendering:** render on demand. Redraw only when the board, view, a hold, a glow or an animation changes.
  A full frame is one `drawImage` per visible piece (cull against the view). Only held groups of 12 pieces
  or fewer get a drop shadow (`shadowBlur 12`, offset 6); nothing else uses canvas shadows.

---

## 5. Data model

### 5.1 Collections

| Collection | Doc id | Visibility | Writes |
|---|---|---|---|
| `arcade-memory-mosaic.puzzles` | `newId()` | shared | plain `set`/`merge`; **compare-and-set** for `active → done` only |
| `arcade-memory-mosaic.b.<puzzleId>` | `e<edge>`, `h<piece>`, `a<piece>-<seat>` | shared | plain `db.batch`; links are never deleted while the puzzle exists |
| `arcade-memory-mosaic.notes` [next] | `<puzzleId>` | shared, hidden by the UI until `done` | set once at send |
| `arcade-memory-mosaic.drafts` [next] | `gift-<seat>` | **private to the author** | `set` with `{ private: true }`, deleted at send |
| `arcade-memory-mosaic.clocks` [next] | `<puzzleId>.<seat>` | shared | `db.inc` only |
| `arcade-memory-mosaic.seen` | `<puzzleId>.<seat>` | shared | plain `set`, once |
| `arcade-memory-mosaic.visits` | `<puzzleId>.<seat>` | shared | plain `set` on leaving the board |

One board collection per puzzle keeps a finished puzzle's few hundred tiny docs out of every other screen:
the lobby and gallery load only `puzzles`. The board loads `b.<puzzleId>` with `useCollection`.
Upper bound per puzzle: `N` effective links, a handful of redundant ones, `2N` anchors; each under 100 bytes.

### 5.2 Shapes

```ts
export const RULES_VERSION = 1;
export type Seat = 0 | 1;
export type PieceCount = 12 | 24 | 48 | 96;
export type SceneId = 'lantern-raft' | 'tide-pool' | 'kelp-nap' | 'storm-kite' | 'shell-shelf' | 'night-cove';
export type WrapId = 'kelp-stripe' | 'shell-dot' | 'wave-line';

export type PictureSource =
  | { kind: 'photo'; blobId: string; w: number; h: number; owned: boolean }   // owned: uploaded by this module
  | { kind: 'scene'; sceneId: SceneId };                                      // logical size 900 x 1200

export interface PuzzleDoc {
  v: number;                    // RULES_VERSION at creation
  title: string;
  source: PictureSource;
  crop: { x: number; y: number; w: number; h: number };   // source pixels
  cols: number; rows: number;   // cols * rows is 12, 24, 48 or 96
  ch: number;                   // cell height in table units, 80..125 (cell width is always 100)
  seed: number;                 // uint32
  by: Seat;                     // creator
  status: 'active' | 'done';
  stopwatch: boolean;
  gift?: { to: Seat; wrap: WrapId; helper: boolean; openedAt?: number };
  // written by the single compare-and-set at completion:
  doneAt?: number; doneBy?: Seat; tally?: [number, number]; elapsedMs?: number;
  caption?: string;             // gallery caption, either partner, plain merge
}

// board collection arcade-memory-mosaic.b.<puzzleId>
export interface EdgeLinkDoc { e: number; by: Seat; t: number }                // id `e${e}`
export interface HomeLinkDoc { h: number; by: Seat; t: number }                // id `h${h}`
export interface AnchorDoc   { p: number; ox: number; oy: number; n: number; t: number; by: Seat }  // id `a${p}-${by}`

export interface NoteDoc  { text: string; by: Seat }
export interface DraftDoc { source?: PictureSource; count: PieceCount; title: string; note: string; wrap: WrapId }
export interface ClockDoc { ms: number }
export interface SeenDoc  { at: number }
export interface VisitDoc { t: number }        // now() when this member last left the board

// channel arcade-memory-mosaic.live (ephemeral)
export type LiveMsg =
  | { t: 'grab' | 'drag'; p: string; n: number; g: number; ox: number; oy: number }
  | { t: 'drop'; p: string; n: number; g: number; ox: number; oy: number; snapped: boolean }
  | { t: 'cancel'; p: string; n: number; g: number };
```

### 5.3 Write recipes

- **Create:** `db.set(puzzles, id, doc)`. No board docs. Then the "started" notification (section 7).
- **Drop:** the batch from 4.6 (1 to 4 operations).
- **Finish:** 4.7 (optional home link in a plain batch, then the compare-and-set merge).
- **Leave the board:** `db.set(visits, '<id>.<seat>', { t: now() })`; flush the clock; clear presence.
- **Catch-up on open:** effective joins with `by !== mySeat` and `t >` my visit doc's `t`.
- **Device-only preferences** via `useMySetting`: `arcade-memory-mosaic.liftHigh` (boolean),
  `arcade-memory-mosaic.guide` (`'auto' | 'on' | 'off'`), `arcade-memory-mosaic.cutLines` (boolean). Zoom
  and pan are not stored; a board opens at "fit the table".

---

## 6. Content needed

All of it is original, written fresh, and lives in `content.ts` and `scenes/`.

### 6.1 Cove scenes

Structure: `interface SceneDef { id: SceneId; title: string; draw(ctx: CanvasRenderingContext2D, w: number,
h: number): void }`. Each is a 3:4 portrait drawn entirely with canvas paths and gradients in a logical
900×1200 space scaled to `w × h`, using `rng('<sceneId>')` for speckles so it is identical every time.
**v1 ships at least 3; the target is all 6.** About 100–140 lines each.

Art direction for a picture that makes a good jigsaw: no flat area larger than one 8×12 cell (sky and water
are banded gradients with stars, birds, ripples or foam on top); a different dominant hue in each third;
strong diagonals that cross cell boundaries; one clear focal subject off-centre; storybook shapes with soft
outlines. Scenes use their own fixed palette (they are pictures, not UI) and must read well in both themes.

| id | Title | What is drawn |
|---|---|---|
| `lantern-raft` | Lantern Raft at Dusk | Two otters floating paw in paw beside a little raft with a paper lantern; banded sunset sky, first stars, the lantern's reflection broken by ripples, kelp fronds leaning in from the lower corners |
| `tide-pool` | Tide Pool Morning | A top-down pool ringed by pebbles: sea stars, anemones, a hermit crab, sleepy urchins, concentric ripple rings, a trail of paw prints across wet sand to one corner |
| `kelp-nap` | Kelp Forest Nap | Underwater: tall kelp ribbons, slanted light shafts, small fish in loose schools, rising bubbles; at the surface an otter wrapped in a kelp strand, asleep |
| `storm-kite` | Storm Kite | A windy beach: a striped kite with a long zigzag tail crossing the whole sky, layered clouds, a lighthouse on a cliff with its beam, three bands of surf |
| `shell-shelf` | The Shell Shelf | A driftwood shelf indoors: rows of collected shells, two jars of sea glass, a propped postcard, a string of small lights, a window corner with rain |
| `night-cove` | Night Cove | A night sky of invented constellations joined by fine lines (an otter, a shell, an anchor), mirrored in dark water with a glowing wake curling through |

### 6.2 Completion headlines

Pool of at least 12; one picked with `rng(puzzleId)` so both phones show the same line. Tone: warm, short,
a little witty, about the two of them rather than about skill. Examples:

- "Every piece home."
- "That's the whole picture."
- "Look what you two made. Again."
- "Last piece in. Paws up."
- "Nothing left on the table but the good part."
- "Put together, piece by piece. Sounds familiar."
- "The table's clear and the wall's fuller."
- Solo finish variant pool (at least 4): "All done. <Name> gets to see it whole."

### 6.3 Surprise note placeholders [next]

Rotating placeholder in the note field, at least 8. They prompt, they never put words in a mouth, and they
assume nothing about the couple. Examples:

- "What were you thinking when this was taken?"
- "Tell them why you picked this one."
- "The part of this day they might not know."
- "One thing you'd do again exactly the same."
- "What you'd say if you were sitting next to them right now."
- "Where should the two of you go next?"

### 6.4 Title placeholders

At least 6, rotating: "That windy afternoon", "The good bench", "Breakfast, eventually", "Before the rain",
"Somewhere with stairs", "The long way round".

### 6.5 Wrap papers [next]

Three code-drawn tiling patterns used for the parcel thumbnail and the unwrap animation: `kelp-stripe`
(diagonal green and cream stripes), `shell-dot` (small scallop shapes on coral), `wave-line` (wavy lines on
deep teal). Each is a function `(ctx, w, h) => void`, about 25 lines.

### 6.6 How to play (`howTo`, 4 steps)

1. "Drag a piece. It rides above your finger so you can see where it's going."
2. "Let go near a neighbour and it clicks. Joined pieces move as one."
3. "Edge pieces click into the frame. Pinch to zoom, drag the sand to look around."
4. "It's one table for both of you. Leave it half done; it will be here."

### 6.7 Microcopy

Toasts and labels, all in the arcade voice (section 8 of the overview). Fixed strings:
"<Name> joined 9 pieces while you were away." · "<Name>'s got that one." · "Wrapped and on its way." ·
"Taken off the table." · "Saved on this phone. It'll catch up." · "Tap where it should go." ·
confirm for removal: title "Take this mosaic off the table?", body "The pieces go back in the box for both of
you. The photo itself stays where it was." (gift from the partner: "This is a surprise from <Name>. The note
goes with it, unread.")

---

## 7. Rewards, notifications, activity-feed moments, stats

All grants go through `arcade-kit` (`rewardMoment`), which maps to platform rewards and its daily caps. The
once-only effects below run on the phone that wins the completion compare-and-set (4.7); each passes the puzzle id as
its `key`. The kit pays personal Shells only to the phone that calls it, so the two rows marked "own phone" are
claimed by each member when their phone shows the finish sequence (3.4), however much later that is.

| Event | Call | Notes |
|---|---|---|
| My first effective join of the Raft day in this game | `rewardMoment('run.first-of-day', { gameId })` | a few Shells; the kit limits it to once per member per game per day |
| Mosaic finished, both partners have at least one join, or it is a surprise | `rewardMoment('coop.milestone', { gameId, key: id })` | the Pearl moment; "together" is real here |
| Mosaic finished by one partner alone (no surprise) | `rewards.grant({ feature, reason: 'mosaic-finished', shells: 5 (12 or 24 pieces) or 10 (48 or 96), key: 'arcade-memory-mosaic:done:<id>' })` | own phone: only the partner who made all the joins claims it, not one who was watching. No Pearl: Pearls are for together. This is the one direct platform grant; switch to a kit moment if the kit owner adds one |
| Surprise finished [next] | `rewardMoment('gift.solved', { gameId, key: id })` | own phone: Shells for author and solver alike, each claimed by their own phone |
| Any finish | `recordOutcome({ gameId, kind: 'coop', key: id })` | fills the Kelp Tug "together" meter |
| Any finish | `submitCoopRecord(gameId, 'finished', <number of done puzzles>, 'higher')` | "Mosaics finished: 7" on the records wall |
| Finish with stopwatch [next] | `submitCoopRecord(gameId, 'time-<count>', elapsedMs, 'lower')` | one joint record per piece count; `record: true` shown in the finish card |
| Any finish | `stats.record(feature, { result: 'done', vs: bothJoined ? 'partner' : 'solo', mode: 'p<count>', key: id })` | once, by the finishing phone |

**Notifications** (event-driven only; never a reminder to come back):

| Event | `notify.partner` |
|---|---|
| A shared mosaic is started | `kind: 'info'`, title "<Name> tipped out a new mosaic", body "48 pieces on the table.", link `/p/<id>`, key `arcade-memory-mosaic:new:<id>` |
| A surprise is sent [next] | `kind: 'gift'`, title "<Name> left you a surprise mosaic", body "48 pieces. There's no lid to peek at.", link `/p/<id>`, key `arcade-memory-mosaic:gift:<id>`; cleared when opened |
| Finished while the partner is not on the board | `kind: 'info'`, title "Your mosaic is finished" (surprise, to the author: "<Name> finished your surprise"), link `/gallery/<id>`, key `arcade-memory-mosaic:done:<id>` |

There is no "pieces were added" notification and no nudge button.

**Activity feed:**

- Finish (always posts): `activity.post({ feature, text: 'finished a 48-piece mosaic' (both joined: 'finished
  a 48-piece mosaic together'; surprise: 'finished a surprise mosaic from <Author>'), icon: '🧩',
  link: link(feature, '/gallery/<id>'), together: bothJoined || isGift, key: 'arcade-memory-mosaic:done:<id>'
  })`. The feed API takes no image today; the link opens the gallery detail with the picture. If the activity
  service gains an image field, pass the blob id (never for an unfinished surprise).
- Routine (at most one per puzzle per day): when a member leaves the board having made at least 3 effective
  joins that visit and the partner was not on the board, post `text: 'added a few pieces to a mosaic'`, key
  `arcade-memory-mosaic:progress:<id>:<raftDay>`. No counts, no times.
- Starting a surprise posts nothing.

**Stats tracked** (platform stats and kit records only): mosaics finished, finished together, joint best
time per piece count. Nothing about when or how long either partner puzzled is exposed.

---

## 8. Juice and delight

- **Pick up:** 90 ms lift with a 1.03 scale, `sfx.play('tap')`, `haptics.tap()`. A shadow appears under small
  held groups.
- **Join:** the merged group pulses 1.00 → 1.04 → 1.00 in 160 ms; a puff of 8–12 particles in my member
  colour runs along the joined edge (`createParticles`); `sfx.play('place', { pitch })` where the pitch rises
  one pentatonic step per 4 pieces in the resulting group (capped at an octave); `haptics.light()`.
- **Home into the frame:** the same, plus a brief rope-glow on the frame side it touched and `sfx.play('pop')`.
- **Partner's join while I watch:** the same pulse and puff in their colour at 40% volume, no haptic.
- **Loose drop:** a 60 ms settle (scale 1.03 → 1.00), no sound.
- **Locked touch:** 3-frame wobble of the partner's held group; their avatar on it bounces.
- **Catch-up glow:** 1.5 s warm outline on groups the partner grew while I was away.
- **Milestones:** when the border is complete (all border pieces placed) a rope-glow circles the frame once
  and a toast says "Edges done." At 50% joined the HUD otter claps once. No interruptions beyond that.
- **Finish:** section 3.4. Otters hold paws, which is the app's namesake gesture.
- **Unwrap** [next]: paper tears diagonally with `sfx.play('whoosh')`, pieces tumble out to their scatter
  slots over 500 ms.
- **HUD otter:** my otter sits in the HUD corner; sleeps while I am idle for 60 s, perks up when the partner
  arrives ("<Name> is here"), cheers on a join.
- Every sound has a visual twin (pulse, puff, glow); haptics never carry information. All effects go through
  `@/core/fx` and respect its preferences; with reduced motion, glides and pulses become instant and
  particles are skipped.

---

## 9. Accessibility and settings

- **No drag required:** tap to move (3.3) covers every action; "Fit", "+" and "−" cover zoom; "Put down"
  deselects. All tool-row and overlay controls are real buttons with labels, 44 px or larger.
- **Not colour alone:** the partner's hold has a rim and their avatar pinned to it; my selection has a rim and
  a dashed inner line. The join glow is paired with a short dashed outline of the target.
- **Low vision:** zoom to a 140 px cell; "Lift pieces higher"; the guide and lid at calm and rolling.
- **Motor:** comfort calm widens the snap to 30% and lets any piece home; fat-finger picking radius 16 px; no
  timing anywhere; nothing is lost by a stray release.
- **Screen readers:** the canvas has `role="img"` and a live label ("Mosaic, 31 of 48 pieces joined. Mara 19,
  Jo 12."), updated on each join, politely. A photo jigsaw is not solvable without sight and the spec does
  not pretend otherwise; everything around it (lobby, creation, gallery, notes, captions) is fully labelled.
- **Text scale** to 200%: HUD and tool row wrap to two lines before truncating; the playfield takes what is
  left, never less than 240 px tall (below that the tool row collapses into a single "Tools" sheet button).
- **Settings** live in the pause sheet (3.3) and the lobby's comfort picker. Sound, haptics and reduced
  motion are the platform's device preferences.
- **Inclusive copy:** gender-neutral, no assumptions about the photos or the couple; placeholders prompt
  without presuming a wedding, children, travel or a shared home.

---

## 10. Acceptance checklist

1. From the lobby, "Start a mosaic" with a Cove scene at 12 pieces opens a board with 12 loose pieces around
   an empty frame within 2 s, offline included.
2. Choosing a device photo uploads it, shows the cut preview with any trim note, and creates a board whose
   pieces together show exactly the previewed picture.
3. Opening `/f/arcade-memory-mosaic?blob=<id>` lands on the new-mosaic screen with that photo preselected.
4. All four counts work; for a 3:4 picture the grids are 3×4, 4×6, 6×8 and 8×12; a count is disabled with its
   caption when the photo is too small.
5. Neighbouring pieces interlock with no visible gap or overlap at any zoom; border pieces have flat outer
   edges; the same seed gives the same cut and scatter on both phones.
6. A dragged piece rides above the finger, glows when a join is available (not at choppy), snaps within the
   comfort tolerance, and the merged group then moves as one.
7. Border groups click into the frame at every comfort level; at calm any piece does; placed pieces cannot be
   picked up.
8. Tap to move performs every placement without dragging.
9. Pinch zoom, one-finger pan, double-tap, "Fit", "+" and "−" work; at 96 pieces the board holds 60 fps on a
   mid-range phone while dragging.
10. **Two phones, live:** A drags a piece; B sees it move within about 150 ms with A's colour rim and cannot
    pick it up; when A drops it onto a neighbour, B sees the join within about a second and both progress
    lines read the same number. If A's phone goes offline mid-hold, the piece is free on B's phone 5 s later.
11. **Two phones, async:** with B's app closed, A joins 5 pieces. B opens the board and sees the identical
    layout, a one-time glow on those groups and "A joined 5 pieces while you were away."
12. **Two phones, offline merge:** both go offline, each joins different pieces, both reconnect: every join
    from both survives, no group is torn or duplicated, and both tallies agree and sum to the progress number.
13. The last join plays the finish sequence on that phone at once; the puzzle flips to `done` exactly once;
    one Pearl-moment reward, one feed post and at most one notification are produced even when both phones
    see the completion together, and they name the partner who placed the last piece; the other partner sees the sequence once on their next visit.
14. Finished mosaics appear in the gallery with picture, date, piece count, tally and an editable caption;
    "Puzzle it again" starts a fresh cut of the same picture.
15. Removing a puzzle removes it from both phones and never deletes a photo that came from Memories.
16. Leaving and reopening a 96-piece board repeatedly does not grow memory (atlases are released); a failed
    sprite build falls back once and then shows the friendly state.
17. Unpaired, offline, picture-unavailable, unknown-id and older/newer rules-version states all show the
    copy in section 3 and a way forward. No horizontal page scroll at 360 px; both themes look right.
18. [next] Edges filter hides exactly the loose interior singles and shows the hidden count.
19. [next] A surprise: the draft is invisible on the partner's phone; after "Wrap and send" the recipient
    sees a parcel, never the picture or note; the author can watch but not move pieces until invited; on the
    last join the note unfolds on the recipient's phone even with the author offline.
20. [next] A stopwatch puzzle counts time once while both are puzzling, stops when both are idle or away, and
    offers a joint record for its piece count at the finish.

---

## 11. Build notes

**Size:** L (about 2,400 lines for [core], about 500 more for [next]).

### 11.1 Suggested files (`src/features/arcade-memory-mosaic/`)

| File | Contents | Lines |
|---|---|---|
| `feature.ts` | manifest: title "Memory Mosaic", tagline "A jigsaw cut from your own photos", icon 🧩, `needsPartner: false` | 15 |
| `App.tsx` | routes, deep-link redirects | 70 |
| `data.ts` | collection names, doc types, seat helper, create / drop / finish / remove writers | 190 |
| `logic/grid.ts` | `chooseGrid`, trim, minimum size | 80 |
| `logic/cut.ts` | vertices, edge indexing, tab curves, `pieceOutline`, `isBorder` | 230 |
| `logic/table.ts` | `makeTable`, `scatterOffsets`, clamp | 100 |
| `logic/board.ts` | union-find, `resolveBoard`, tally, completion, catch-up | 200 |
| `logic/drop.ts` | `planDrop` (snap candidates, merge set, write plan) | 170 |
| `logic/holds.ts` | live reducer, expiry, same-piece tie-break, message counter | 90 |
| `logic/view.ts` | zoom and pan maths, fit scales, edge-pan speed | 90 |
| `logic/budget.ts` | sprite scale `q`, `atlasLayout` | 60 |
| `logic/clock.ts` [next] | active / counting rules, accumulation | 50 |
| `render/sprites.ts` | texture, atlas building in slices, release | 180 |
| `render/draw.ts` | table, frame, guide, pieces, rims, glow, holds | 230 |
| `scenes/*.ts`, `scenes/index.ts` | Cove scenes | 120 each |
| `content.ts` | copy pools, how-to, placeholders, wraps | 130 |
| `live.ts` | channel hook, presence, throttled sender | 110 |
| `screens/Lobby.tsx`, `NewMosaic.tsx`, `Board.tsx`, `Finish.tsx`, `Gallery.tsx`, `GalleryDetail.tsx` | screens | 130 / 260 / 420 / 130 / 110 / 110 |
| `*.test.ts`, `e2e.play.mjs`, `README.md` | tests, two-phone scenario, notes | — |

Imports: `@/core/sdk`, `@/core/ui`, `@/core/fx`, `@/core/gamekit` (`GameCanvas`, `createInput` with its
pinch and drag gestures, `rng`, `createParticles`, tweens, `clamp`, `lerp`), `@/core/services`, `@/core/nav`,
`@/core/registry`, and `@/kits/arcade-kit` (`ArcadeLobby`, `ArcadeShell`, `Hud`, `ComfortPicker`,
`useComfort`, `usePartnerComfort`, `byComfort`, `rewardMoment`, `recordOutcome`, `submitCoopRecord`,
`useCoopRecord`, `newSeed`). Nothing from `arcade-board-kit`: the 48 px lift is a local constant with the
same value as that kit's `DRAG_LIFT_PX`. All of these exist in the published kit.

### 11.2 Pure-logic units that need unit tests

- **Shared-edge equality:** for every interior edge of 8×12, 12×8, 6×8 and 3×4 cuts over 50 seeds, the
  segment list on piece A's side, reversed, is strictly equal (`===` on every number) to piece B's side.
- **Cut determinism and shape:** same seed → identical edges; different seed → different; border sides are
  straight and lie exactly on the picture rectangle; edge indices are a bijection onto `0..E−1`;
  `edgePieces` and `pieceEdges` agree.
- **No self-touching:** sample each side of each piece at 24 points; samples of two different sides of one
  piece further than 10 units from their shared vertex are never closer than 4 units (200 seeds, `CH` at 80,
  100 and 125).
- **Grid choice:** the reference cases in 4.1 (3:4, 4:3, 1:1, 9:16, 3:1) give the stated grids; trim is
  centred and keeps the cell aspect within 0.8–1.25; `CH` in range; minimum-size gating.
- **Table and scatter:** free slots ≥ `N` for all sixteen candidate grids; every scattered piece lies inside
  the table and outside the frame rectangle; no two pieces share a slot; deterministic by seed.
- **Resolve and union-find:** groups from links; placed group at `(0, 0)`; anchor priority (`n`, then `t`,
  then `p`, then seat); a singleton without anchor uses scatter; draw order.
- **Merge idempotence and order independence:** shuffle and duplicate the link and anchor arrays 100 times →
  identical `Board`; applying a drop plan twice equals applying it once; two plans for different pieces
  commute; a stale single-piece anchor does not move a larger group.
- **Tally:** effective joins only; redundant links count for nobody; totals equal `N` on a finished framed
  board; attribution follows `(t, id)` order.
- **Snap:** tolerance boxes per comfort level, non-square cells included; frame eligibility (border piece,
  calm); nearest candidate and tie order; exact-offset extra merges; skip of held and hidden targets; clamp
  to the table; the under-2-units no-write rule; correct link ids (lowest edge between the two groups).
- **Completion:** `complete` exactly when one set holds all pieces; the auto-home link is planned only when
  needed.
- **Soft-lock expiry and holds:** active until 5000 ms after the last message, expired after; keep-alive
  extends; `drop` and `cancel` clear; stale counters ignored; same-piece tie-break by seat on both sides.
- **View maths:** fit scales, clamps, zoom about a point keeps that point fixed.
- **Budget:** `q` never exceeds the source or the cap; total sprite pixels ≤ budget; atlas cells never
  exceed 2048; all `N` sprites get distinct cells.
- **Clock** [next]: counts once when both are active (lower seat), stops when idle, clamps long frames.

### 11.3 Two-phone scenario (`e2e.play.mjs`)

In dev builds only (`import.meta.env.DEV`) the board exposes `window.__mosaic = { ready, pieceCenter(i),
homeCenter(i), joined(), groups() }` (client pixel coordinates), so the script can aim at canvas pieces.

1. A starts a 12-piece mosaic from the first Cove scene; B opens it from the lobby row. Both wait for
   `ready`. Screenshot.
2. A taps piece 0, then taps `homeCenter(0)`: both phones report `joined() === 1`.
3. A presses on piece 1 and drags it halfway without releasing: B's page shows the partner-hold marker
   (an element with `data-testid="partner-hold"` mirrored from canvas state) and B's tap on that piece does
   not select it. A releases at `homeCenter(1)`: `joined() === 2` on both. Screenshot.
4. B places the remaining border pieces by tap to move, then the two interior pieces; both phones show the
   finish headline, and the gallery on A lists the mosaic with the tally "A 2 · B 10". Screenshot.
5. A opens `/new`, sets a PNG through `setInputFiles` (generated buffer), picks 24, cuts: the board opens and
   `groups() === 24`.

### 11.4 Risks

- **Canvas memory at 96 pieces.** Handled by the 6-megapixel sprite budget, 2048-pixel atlases, scaling the
  source before cutting, a one-step fallback and explicit release (4.14). Prototype this first, on the oldest
  iPhone available. iOS limits both the area of one canvas and the total canvas memory of a page; this design
  stays near 40 MB in total.
- **Gesture ambiguity** between picking a small piece and panning. Mitigations: fat-finger picking, the 8 px
  threshold, pan only from empty table, the 150 ms pinch grace, tap to move as the fallback.
- **Small pieces at fit zoom** (about 22 px cells at 96). Expected: 48 and 96 are played zoomed in with edge
  pan; the "Fit" button and double-tap make hopping in and out quick.
- **Photos that vanish** (deleted in Memories). The board degrades to a clear state; nothing crashes.
- **Photo loading across origins.** Never read pixels back; load with a plain `Image`. If the production
  blob URL needs credentials that an `Image` cannot send, file a request to the data owner rather than
  working around it.
- **Clock skew offline.** Anchor and link times come from `now()`; a phone long offline may stamp slightly
  off. The `n`-first rule keeps this cosmetic.

### 11.5 v1 versus later

**v1 [core]:** photo, `?blob=` and Cove-scene sources (3 scenes minimum); 12 / 24 / 48 / 96; cut, scatter,
sprites; drag, tap to move, pan and zoom; snap, groups, frame; link-and-anchor persistence with offline
merge; live holds with soft locks and presence chip; tally; catch-up glow; comfort levels with guide and lid;
finish sequence with exactly-once effects; gallery with caption and "Puzzle it again"; removal; all states.

**[next], same session, in order:** edges filter; surprise gifts (private draft, wrap, hidden picture, note
reveal, watch-only author with helper switch); stopwatch with joint records; the remaining Cove scenes.

**[later]:** rotation mode (quarter-turn pieces); more than 96 pieces; piece trays and a "tidy the loose
pieces" sweep; a "show me one" hint at calm; adjustable crop before cutting; live cursors and emotes on the
board; a home-screen widget with the current mosaic's progress; pruning board documents of finished puzzles;
baking the placed group into one layer if profiling ever asks for it; scheduled delivery of a surprise for a
chosen day.

---

## 12. Changes

Corrections made after the kits landed; check these against code already written.

1. **Who finishes (4.7).** The phone of `doneBy` settles first; the other waits 10 s. Before, the two phones raced, so the
   feed could say the watcher finished it.
2. **Solo-finish Shells (7)** go to the partner who made the joins, from their own phone at the finish sequence. Before,
   the phone that won the race was paid. The key is unchanged.
3. **Surprises (7)** pay both partners because each phone claims `gift.solved`; one call pays one phone only.
4. **Keys** on every `rewardMoment` (except `run.first-of-day`), `recordOutcome` and `stats.record` call.
5. **Late writes (4.13)** to a removed puzzle are ignored.
