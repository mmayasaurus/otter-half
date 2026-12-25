# arcade-sand-sketches — Sand Sketches

Kind: feature · Size: L · Priority: 1 · Depends on: `arcade-kit`, `arcade-board-kit`
Route: `/f/arcade-sand-sketches` · Catalog variant hosted here: `pattern10` (ms, lower is better)
Binding references: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/arcade/_overview.md`.

Originality: picture logic is a traditional public-domain puzzle (genre words in UI: "picture logic",
"sketch"). Everything else is written fresh for this module: the sand presentation, the tool names (Trace,
Pebble), the Cove pixel pictures, the gift flow with its validator and repair, Half the Clues, the copy.
Never name or imitate another product, in UI or in code comments.

Kit and platform names have been checked against the published kits; section 11.4 records the bindings and section
12 lists what changed.

Vocabulary used strictly throughout:

- **Grain** — one cell of the grid.
- **Trace** — fill a grain (a groove drawn in wet sand). **Pebble** — mark a grain as certainly empty.
- **Mask** — the true picture as bits (1 = traced). **Clues** — the run lengths derived from the mask.
- **Line** — one row or one column.
- **Line-solvable** — the built-in line solver completes the whole grid from the clues with no guessing.
  A line-solvable puzzle has exactly one solution. Nothing else is ever shipped, generated or gifted.
- **Given** — a grain revealed before play starts (gifts only, added by the repair step).
- **Slip** — a grain in the wrong state: traced where the mask is empty, or pebbled where the mask is traced.
- **Comfort** — the player's own, openly shown `arcade-kit` setting (`calm` · `rolling` · `choppy`).

---

## 1. Summary and fantasy

The tide has gone out and left a clean stretch of sand. Numbers along the edge say how long the grooves in
each row and column are; trace the right grains and a small coloured picture of Cove life surfaces: a
scallop, a sailboat, an otter afloat. It is slow, exact, satisfying logic with no guessing, ever.

It is built for two in three ways. Any picture can be opened as **one grid that both of you trace**, live with
cursors or hours apart, each paw print tinted in its owner's colour. Either of you can **draw a picture for the
other**: the app checks that it can be solved by pure logic, suggests the gentlest fix if it cannot, wraps it,
and the solver uncovers the drawing, its title and a note. And in **Half the Clues** one of you holds the row
numbers and the other the column numbers, so the only way through is to talk. Everything you uncover lands in
one shared gallery.

---

## 2. Modes and two-player model

| Mode (mode id) | Model | What it is |
|---|---|---|
| **The Sketchbook** (`pack`) | solo | 120 bundled pictures in ten themed pages. Any of them can be played alone, any time, offline. |
| **Sketch Together** (`together`) | async persistent co-op, live co-op when both are on the board | Any Sketchbook picture, or a fresh generated pattern, as one shared grid. |
| **Draw One for Me** (`gift`) | async gift | Paint a 10×10 picture, add a title and a note; the partner receives a wrapped puzzle. |
| **Tide Pattern** (`pattern10`) | solo · async same-seed duel · Daily Dip | A seeded, generated, symmetric 10×10 pattern against the clock. |
| **Half the Clues** (`split`) | live co-op on a persistent board | One partner sees only row clues, the other only column clues. Priority "next" (section 11.6). |

There is no versus mode other than the timed Tide Pattern duel, and no mode needs the platform Match kit or
Live kit: shared grids are one synced document plus a realtime channel.

**What each partner sees and does**

- **Sketchbook.** Only my phone is involved. My half-finished grids are private documents; my partner sees
  that a picture is uncovered only after I finish it (a small avatar dot on the tile, never the picture
  itself until they have uncovered it too).
- **Sketch Together.** Both phones show the same grid. A stroke I finish appears on my partner's phone within
  about a second. While both of us are on the board I also see their cursor (a paw marker on the grain they
  last touched) and a ghost of the stroke they are dragging right now. My traces carry my colour and hatch,
  theirs carry theirs. Either of us can undo our own strokes. When the last grain falls into place both
  phones play the reveal. Comfort is personal: each phone applies its own owner's comfort, so one of us may
  see slips ripple while the other does not.
- **Draw One for Me.** The author's phone has the editor; the draft is a private document, so the partner
  sees nothing at all until it is sent. The receiver's phone gets a wrapped gift: clues and givens only.
  Solving happens on the receiver's phone alone. The author sees "wrapped" or "uncovered", nothing in
  between. On solving, the receiver sees the picture in the author's colours, the title and the note; the
  author gets a notification and an optional one-line reply.
- **Tide Pattern.** Each phone plays the same seed separately. Results are sealed and compared by
  `arcade-kit` (blind challenge or the Daily Dip).
- **Half the Clues.** Same shared grid as Sketch Together, but my phone draws only the clues on my axis.
  Each of us can ping any row or column with one of five emotes. Clue greying, Sniff and auto-pebbling work
  only on the axis I can see.

**When the partner is away, offline, or not yet joined**

- The Sketchbook and Tide Pattern are fully playable alone and offline (content is bundled, the generator
  runs on the phone, writes are queued).
- A shared grid is persistent. I can trace on it alone; my strokes are plain optimistic merge writes that are
  queued offline and merge grain by grain with whatever my partner did meanwhile (section 4.9). Cursors and
  pings simply do not appear.
- I can draw a gift, keep it as a draft, or send it; it waits wrapped on my partner's shore with no expiry
  and no reminders. I can solve a gift offline; the reveal works at once and the bookkeeping settles on the
  next connection.
- Half the Clues is designed for both present, but the board persists: the start sheet says "Sam isn't
  around right now. Start it and leave the grains you're sure of, or save it for later." Nothing blocks.
- Not paired yet (`usePartner() === null`): Sketchbook and Tide Pattern work. The Sketch Together, Draw One
  for Me and Half the Clues cards render inside `PartnerGate`.

---

## 3. Screens and flows

Routes inside the feature (all restorable from the URL):

| Path | Screen |
|---|---|
| `/` | Lobby (`<ArcadeLobby>`) |
| `/pack` | The Sketchbook. Optional `?page=<setId>` scrolls to that page. |
| `/play/:puzzleId` | Solo play of a Sketchbook picture |
| `/together` | Sketch Together hub: open boards, start a new one |
| `/board/:boardId` | A shared grid (Sketch Together or Half the Clues) |
| `/draw` | Gift editor (my draft) |
| `/draw/wrap` | Title, note and ribbon; send |
| `/gift/:giftId` | Receiver: wrapped → solve → reveal. Author: status view. |
| `/pattern` | Tide Pattern. Optional `?daily=<raftDay>` or `?challenge=<id>` |
| `/gallery` | Shared gallery. `/gallery/:itemKey` opens one picture. |

Deep-link parameters on the feature root (module contract rule 2): `?daily=<raftDay>` and `?challenge=<id>`
redirect (replace) to `/pattern` with the same parameter; `?mode=pack` → `/pack`, `?mode=together` and
`?mode=split` → `/together` (split preselects the Half the Clues toggle), `?mode=gift` → `/draw`,
`?mode=pattern10` → `/pattern`; `?match=` is ignored (no Match kit modes).

`/pattern` reads its launch with `useArcadeLaunch('arcade-sand-sketches', RULES_VERSION)`. `state: 'play'` starts or
resumes the attempt; every other state (already dipped, past day, another game, spent, closed, older rules, unknown)
renders the kit's `<LaunchNotice>`. Keep the query while the attempt is open, so a reload resumes it, and call
`launch.clear()` only when leaving.

### 3.1 Lobby (`/`)

- `<ArcadeLobby gameId="arcade-sand-sketches" modes hero extras howTo describeComfort />`.
- **Hero** — `ShoreStrip`: a 96 px strip of sand with the last three uncovered pictures as small coloured
  tiles half-buried at the tide line, and a primary button that is, in order of precedence: "Unwrap Sam's
  sketch" (a gift waits for me) · "Back to our sketch" (an open shared board) · "Next sketch · Shell Shelf 4"
  (my next uncovered Sketchbook picture).
- **Mode cards** (in this order):
  1. `pack` — "The Sketchbook", blurb "120 pictures in the sand · 37 uncovered", model `solo` → `/pack`.
  2. `together` — "Sketch Together", blurb "One grid, two paws", model `async-coop` → `/together`.
  3. `gift` — "Draw One for Sam" (partner's name; "Draw One for Me" before pairing), blurb "Paint a picture,
     we check it's fair, they uncover it", model `async-coop` → `/draw`.
  4. `pattern10` — "Tide Pattern", blurb "A fresh 10×10 against the clock", model `async-duel` → `/pattern`.
  5. `split` — "Half the Clues", blurb "You hold the rows, they hold the columns", model `live-coop`, badge
     "Best together" → `/together?split=1`.
- **Extras**
  - `OnTheShore` panel, shown only when it has rows:
    - "A sketch from Sam, tied with kelp ribbon · 10×10, gentle" → `/gift/<id>` (wrapped gift for me).
    - "Our sketch · Shell Shelf 4 · 8×8" with a presence dot when the partner is on that board →
      `/board/<id>`. Split boards read "Half the Clues · you hold the rows".
    - "Your sketch for Sam is still wrapped" with a **Take back** text button (my sent, unsolved gift).
    - "Your drawing for Sam, unfinished" → `/draw` (my private draft; only I see this row).
  - `GalleryStrip`: the six most recently uncovered pictures as 48 px thumbnails and "Gallery" → `/gallery`.
- The kit lobby also renders bests for `pattern10`, open challenges, today's dip entry, the comfort picker and
  how-to-play.
- `describeComfort` strings (a prop of `ArcadeLobby`):
  - calm: "Slips ripple the moment you make them" · "Sniff: your otter points at a line worth a look"
  - rolling: "No ripples while you work" · "Tide check shows slips when you ask"
  - choppy: "No slip checking and no Sniff" · "Finished clues still fade"
  - shared footer line: "Comfort is yours alone. On a shared grid each of you sees your own setting; Tide
    Pattern times show the comfort they were set at."

States: loading — cached data renders at once, no spinner. Empty — a new Raft shows "Next sketch · Pebbles 1"
and no extras. Offline — a small "offline, your sketches will sync" chip from `useConnection()`.

### 3.2 The Sketchbook (`/pack`)

Purpose: browse the ten pages, see what each of us has uncovered, start any picture alone or together.

- A vertical scroller of ten **pages** (sets). Each page: a header (page title, size chip such as "8×8",
  "7 of 12 uncovered" counting pictures uncovered by me or together) and a 4-column grid of 12 tiles (tile =
  `(width − 16 − 3 × 8) / 4`, about 76 px at 360).
- **Tile states** (a real `<button>`, label read to screen readers in brackets):
  - untouched: sand tile with the picture number and size ("Shell Shelf 4, 8 by 8, not started").
  - in progress (I have a private work document): the same tile with a progress ring, grains traced over
    grains in the mask.
  - shared board open: two small otter heads in the corner.
  - uncovered by me: the coloured thumbnail (`PackedBoardPreview`-style, drawn from the art data).
  - uncovered together: the thumbnail with a small rope-knot badge.
  - uncovered only by my partner: still a sand tile (no spoiler) with my partner's avatar dot.
- Titles are hidden until I have uncovered the picture (alone or together); before that the tile shows only
  its number. Page titles are always visible. **All pages are open from the start**; nothing is gated.
- Tapping a tile opens the **picture sheet** (`Sheet`): size, grade (gentle · standard · deep), status lines
  ("You uncovered this", "Sam has uncovered this one"), and buttons **Sketch it** (solo, primary; "Keep
  going" when in progress, "Smooth and redraw" when I already uncovered it), **Sketch it together** (opens or
  creates the shared board `s.p-<puzzleId>`), **Half the Clues** (sizes 8 and up; board `h.p-<puzzleId>`).
  The two-player buttons sit inside `PartnerGate` when unpaired.

States: content is bundled, so there is no loading or error state beyond a missing-chunk retry
(`EmptyState`, "The Sketchbook didn't open. Try again." with a retry button).

### 3.3 The sketch board (shared component, used by every play screen)

`<SketchBoard>` draws the grid and clue gutters and owns all grid input. Props (sketch):

```tsx
<SketchBoard
  size={10}
  clues={Clues}
  showAxis={'both' | 'rows' | 'cols'}       // split boards hide one axis
  cells={Uint8Array}                         // CellState per grain: 0 empty, 1 traced, 2 pebbled
  owners?={Uint8Array}                       // shared boards: 0 none, 1 seat 0, 2 seat 1
  locked={ReadonlySet<number>}               // givens
  slips?={ReadonlySet<number>}               // grains to draw with a ripple (calm, or during a Tide check)
  tool={'trace' | 'pebble'}
  disabled?={boolean}
  partner?={{ cursor?: number; band?: { cells: number[]; to: CellState }; color: string }}
  pings?={Ping[]}
  highlight?={{ axis: 'row' | 'col'; index: number }}      // Sniff or a tapped clue header
  onStroke={(stroke: Stroke) => void}        // committed on pointer up
  onLive?={(live: { cursor: number; band?: number[] }) => void}   // throttled, for the channel
  onHeaderTap?={(axis: 'row' | 'col', index: number) => void}
/>
```

**Layout** (portrait, computed from the puzzle; `W` = container width − 16, `H` = playfield height):

- `kR` = the largest number of runs in any row clue, `kC` = the same for columns (both at least 1).
- Clue step and font by size: 5×5 → 18 px step, 15 px font · 8×8 → 15 / 13 · 10×10 and 12×12 → 13 / 11.
  A two-digit clue takes `step + 5` px in a row gutter.
- Row gutter width `gW` = the widest row clue (sum of its entries' widths) + 6. Column gutter height
  `gH = kC × (step + 1) + 6`. Shared and split boards add a 10 px label rail outside each gutter (rows
  numbered 1–12, columns lettered A–L, 9 px `ink-3`). A hidden axis collapses to a 28 px rail that shows
  only the label.
- `cell = floor(min((W − gW) / size, (H − gH) / size, 48))`, never below 22 (reached only by 12×12 with a
  five-run row clue on a shared board at 360 px). The board is centred horizontally.
- A heavier guide line every 5 grains (every 4 on 8×8). Row clues are right-aligned against the grid, column
  clues bottom-aligned. An empty clue shows "0".
- Grains are drawn on one `<canvas>` (render on demand, DPR-aware) using `drawSandCell` for the base; clue
  numbers are real DOM text so they stay crisp and readable by assistive technology.

**Grain looks**

| State | Look |
|---|---|
| empty | smooth dry sand |
| traced | a rounded groove of darker wet sand; on shared boards a 2 px inner rim in the painter's member colour and a faint hatch, `╱` for seat 0 and `╲` for seat 1 (colour is never the only signal) |
| pebbled | a small grey pebble centred on the grain; on shared boards a dot of the painter's colour beside it |
| given, traced | a groove with a tiny shell set into it; cannot be changed |
| given, empty | a pebble with a ring around it; cannot be changed |
| slip | the grain's normal look plus two concentric ripple rings and a short wavy underline |

**Clue looks**: normal `ink`; a clue number that is certainly placed fades to `ink-3` (rule in 4.4); a whole
finished line fades and gains a small tick at the gutter edge; under calm and rolling, a line with no empty
grains left whose runs do not match its clue gets a wavy underline on its clue (no wavy underline under
choppy).

**Below the board** (thumb zone, bottom to top):

- **Tool bar**: a two-segment `SegmentedControl` **Trace | Pebble** (each segment 56 px tall, icon plus
  word), **Undo** and **Redo** icon buttons, and the comfort action: **Sniff** (calm), **Tide check**
  (rolling) or nothing (choppy). A setting mirrors the bar for left-handed play.
- **Line reader**: one line of large text (17 px, scales with the system font size) for the line under my
  finger or the last grain I touched: "Row 4 · 3 1 2    Column G · 5". On a split board the hidden axis
  reads "Column G · Sam's".

**Input** (rules in 4.3): tap a grain, or drag along one row or one column. While dragging, the active row
and column are tinted, their clues are bold, and a bubble 48 px above the finger (`DRAG_LIFT_PX`) shows the
number of grains in the stroke when it is 2 or more. Tapping a clue header highlights that line and puts its
clue in the line reader; on shared boards it also opens the ping popover (3.6).

**Cursor pad** (setting, off by default): a D-pad plus **Trace** and **Pebble** buttons (all 48 px) replace
drag input; a cursor ring moves grain by grain and the two buttons apply the stroke rule to the cursor grain.
Hardware arrow keys, Space (trace) and X (pebble) do the same whenever the board has focus.

### 3.4 Solo play (`/play/:puzzleId`)

- `<ArcadeShell gameId hud howTo settings>` with `<Hud objective={…} />`: "Shell Shelf 4 · 8×8" and
  "23 of 31 grains" (31 = the sum of the row clues). No timer in the Sketchbook.
- Body: `<SketchBoard>` with my private work grid. Opening a picture I have a work document for resumes it.
- **Solved**: input locks and the reveal plays (4.6). The outro card shows the picture in colour at 4 px
  per grain minimum 160 px wide, the title in `font-display`, the page progress ("Shell Shelf · 7 of 12"),
  any Shells granted, and buttons **Next sketch** (primary: my next uncovered picture on this page, else on
  the next page with one), **Sketchbook**, **Gallery**.
- Pause sheet rows (`settings`): Smooth it over (clear my grid, with confirm), auto-pebble toggle, show
  line reader toggle, cursor pad toggle, mirror tool bar toggle.
- `howTo` steps: (1) "Numbers are grooves" — each number is a run of traced grains, in order, with at
  least one empty grain between runs. (2) "Trace and Pebble" — trace what must be there, pebble what cannot.
  (3) "Drag along a line" — strokes lock to a row or column and count as you go. (4) "No guessing" — every
  picture here can be finished by logic alone.

States: unknown `puzzleId` → `EmptyState` "That sketch isn't in the book." with a button to `/pack`.

### 3.5 Sketch Together hub (`/together`)

- **Open boards** list (up to 4): thumbnail of the current grid (traced grains only, both tints), source
  ("Shell Shelf 4" or "Tide pattern"), "Half the Clues · you hold the rows" where relevant, partner presence
  dot, and a row menu with **Smooth it over** (delete for both, with confirm).
- **Start something** card: a Half the Clues `Switch`, and two buttons: **Pick from the Sketchbook** (→
  `/pack`, where the picture sheet's two-player buttons do the rest) and **Surprise pattern** (creates a
  board from a fresh `generatePattern(newSeed())`).
- Starting a Half the Clues board first asks, in a `Sheet`: "Who reads the rows?" with **I do** / **Sam
  does** (default: the opposite of my last split board).
- With 4 boards open, the start card reads "Four sketches are already in the sand. Finish or smooth one to
  start another."

Empty state: `EmptyState` with two otters and one stick: "Nothing in the sand yet. Pick a picture and trace
it together, at the same time or hours apart."

### 3.6 Shared board (`/board/:boardId`)

- `<ArcadeShell>` with HUD objective "Our sketch · Shell Shelf 4" and "23 of 31 grains"; `<AvatarPair>` with
  the partner's presence. When the partner is on this board a chip reads "Sam is here".
- Body: `<SketchBoard>` fed from the board document, with `owners`, the partner's cursor and stroke ghost,
  and pings.
- **Ping popover** (opens from a clue header or a label rail; shared and split boards): five emote buttons
  (44 px): 👀 "look here" · ✅ "this one's done" · ❓ "not sure" · 🧹 "clear this" · 💛 "nice". Sending shows
  the emote bouncing at that line's header and a soft band across the line for 2.5 s on **both** phones. When
  the partner is not on the board the popover says "Sam isn't on this board right now" and the emotes are
  disabled.
- **Split boards** additionally show a banner under the HUD: "You hold the rows. Sam holds the columns." and
  hide the other axis (3.3). After the reveal both axes are shown.
- **Solved**: both phones play the reveal; the outro shows the picture, the title (Sketchbook source) or
  "Tide pattern" (generated source), a **See our paw prints** toggle that re-tints each traced grain by who
  traced it, rewards, and buttons **Another together**, **Gallery**.
- Pause sheet rows: the solo rows plus "Show who traced what" (default on).

States: board not found or deleted → "This sketch was smoothed over." with a button to `/together`. Board
whose Sketchbook picture id is unknown to this app version → "This sketch washed away with an update." with
**Smooth it over**. Offline → the kit chip; strokes still apply locally.

### 3.7 Gift editor (`/draw`)

Purpose: paint a 10×10 picture and get it to a state the validator accepts.

- A 10×10 sand canvas (cell = `floor((width − 32) / 10)`, 32 px at 360) with freehand painting: every grain
  the finger passes takes the current ink; no axis lock.
- **Ink row**: six ink swatches with glyphs (coral, teal, amber, cobalt, moss, slate; `SEA_TOKENS`) and an
  eraser. Any ink counts as "traced"; inks only matter for the reveal.
- **Tools row**: Undo, Redo, **Mirror** toggle (paints the left–right mirror grain too), **Clear** (confirm).
- **Idea chip**: "Need an idea?" shows a drawing prompt (6.3); tapping again shuffles. **Use this** pins the
  prompt to the gift so it shows at the reveal; it is optional.
- **Fairness badge** under the canvas, recomputed 250 ms after the last edit (4.7):
  - fewer than 8 traced grains: "A few more grains and we can check it."
  - fewer than 8 empty grains: "Leave a little sand showing."
  - line-solvable: "Fair: solvable with no guessing · gentle" (or standard, deep) with a tick.
  - stuck: "Needs a nudge: 4 grains can't be worked out" with a **See fixes** button; the unresolved grains
    get a dashed outline on the canvas.
- Footer button **Wrap it** (primary), enabled only when the badge says fair (directly, or through givens).
- **Repair sheet** (`Sheet`, from See fixes): "Looking for the gentlest fix…" for up to a second, then:
  - up to three **one-grain fixes**, each a 100 px preview with the changed grain circled: "Add one grain at
    row 3, column B" or "Brush away the grain at row 5, column E". Tapping applies it to the drawing.
  - one **keep-my-picture fix** when it needs at most 8 givens: "Keep it exactly. Reveal 2 grains for Sam
    before they start." Tapping stores the givens; they show as shell and ring markers on the canvas.
  - if neither exists (rare): "This one needs more than a nudge. Longer strokes and fewer scattered grains
    solve best." with **Keep drawing**.
  - Any later edit to the picture clears stored givens and re-validates.
- The draft autosaves to my private draft document (debounced 2 s, flushed on leave). One draft per member.

States: a draft exists → it loads. Unpaired → the screen works; **Wrap it** sits in `PartnerGate`.

### 3.8 Wrap and send (`/draw/wrap`)

- Shows the picture small, then `TextField` **Title** (required, 1–24 characters, placeholder "Give it a
  name"), `TextArea` **Note** (optional, up to 240 characters, placeholder "A few words for when they
  uncover it"), a row of four **ribbons** (kelp ribbon, shell paper, star net, driftwood box; cosmetic), and
  the fairness line ("Fair · standard · 2 grains revealed").
- **Send to Sam** (primary): creates the gift document, deletes the draft, notifies the partner, plays the
  send animation, returns to the lobby with a toast "Wrapped and left on Sam's shore."
- If my partner already has 5 wrapped gifts from me waiting: the button is disabled and reads "Sam's shore
  is full (5 waiting). This one keeps as a draft."

### 3.9 Gift (`/gift/:giftId`)

- **Receiver, wrapped**: the wrapped parcel in its ribbon, "A sketch from Sam", size and grade, and
  **Unwrap** (primary). Unwrapping is local (it creates my work document); nothing is sent to the author.
- **Receiver, solving**: `<ArcadeShell>` plus `<SketchBoard>` with the gift's clues and givens. HUD
  objective "From Sam · 10×10". Same comfort actions as solo.
- **Receiver, uncovered**: the reveal in the author's inks, then the title, the pinned prompt if any
  ("Prompt: something from our week"), and a note card "Sam wrote:" with the note. Below: `TextField` "Say
  something back" (optional, up to 80 characters) with **Send**, and buttons **Draw one back**, **Gallery**.
- **Author**: the picture, title, note, and a status line "Wrapped, waiting on Sam's shore" or "Uncovered
  by Sam" with their reply if any. While wrapped: **Take back** (confirm; deletes the gift and clears its
  notification).
- States: gift deleted while the receiver is on it → "Sam took this one back to touch it up." and the work
  document is removed. Unknown id → `EmptyState` with a button to the lobby.

### 3.10 Tide Pattern (`/pattern`)

- Inside `<ArcadeShell wakeLock>` with `<Hud timerMs objective="10×10 · Tide pattern" />`. Pass the
  shell `context`; it draws the challenge banner or the daily strip itself.
- **Cover**: the board is hidden behind a sand cover: "Tap to uncover the clues. The clock starts when you
  do." (or "Tap to keep going · 1:12 so far" when resuming). Clues are never visible while the clock is
  stopped: the pause sheet and the visibility pause both restore the cover.
- **Play**: `<SketchBoard>`; the HUD timer counts active time.
- **Solved**: reveal in the pattern's two colours, then `<ResultsScreen result outcome onRetry onExit
  canChallenge={false} extra={<PatternCard />} />`. The kit's own challenge button also offers a chase, which here would
  mean solving a picture already seen, so `PatternCard` holds a **Send it sealed** button (free runs, paired) that calls
  `createChallenge` with `style: 'blind'` and this run as `first`, and says so kindly when the kit answers `too-many`.
  `onRetry` starts a fresh free pattern in under 300 ms (also from a daily or challenge result, where it reads "Dip
  again on a fresh pattern").
- Free play keeps one resumable attempt; **Dip again** discards it. A daily or challenge already answered
  shows the kit's result view instead of the board.

### 3.11 Gallery (`/gallery`, `/gallery/:itemKey`)

- Filter chips: **All · Together · Gifts · Mine · Sam's**. A 3-column grid of coloured thumbnails, newest
  first, each with a small badge: rope knot (together), ribbon (gift), none (solo).
- "Sam's" shows Sketchbook pictures only my partner has uncovered as covered sand tiles with their avatar
  (no spoiler); tapping one opens the picture sheet from 3.2.
- Detail: the picture large, title, date (`formatDay`), who ("Uncovered together", "Drawn by Sam, uncovered
  by you"), for gifts the note and reply, for shared boards the **paw prints** toggle, and **Sketch it
  again** (solo replay) for Sketchbook pictures.
- Empty state: "Nothing uncovered yet. The first picture is five grains wide." with a button to `/pack`.

---

## 4. Rules and mechanics

Constants (`logic/constants.ts`):

| Name | Value | Meaning |
|---|---|---|
| `RULES_VERSION` | `1` | Bump when the pattern generator or the solver's results change |
| `SIZES` | `5, 8, 10, 12` | Grid sizes (square only) |
| `PACK_MAX_RUNS` | 5×5: 3 · 8×8: 4 · 10×10: 4 · 12×12: 5 | Most runs allowed in one line of a Sketchbook picture |
| `GIFT_SIZE` | `10` | |
| `GIFT_MIN_TRACED`, `GIFT_MIN_EMPTY` | `8`, `8` | |
| `GIFT_MAX_GIVENS` | `8` | |
| `TITLE_MAX`, `NOTE_MAX`, `REPLY_MAX` | `24`, `240`, `80` | Characters |
| `GIFTS_WAITING_MAX` | `5` | Unsolved gifts from one author |
| `OPEN_BOARDS_MAX` | `4` | Shared and split boards together |
| `UNDO_MAX` | `100` | Strokes kept per screen visit |
| `SAVE_DEBOUNCE_MS` | `2000` | Private work and draft saves |
| `VALIDATE_DEBOUNCE_MS` | `250` | Editor fairness badge |
| `LIVE_MIN_INTERVAL_MS` | `100` | Cursor and stroke-ghost messages |
| `CURSOR_FADE_MS` | `4000` | Partner cursor fades when idle |
| `PING_MIN_INTERVAL_MS`, `PING_SHOW_MS` | `800`, `2500` | |
| `CHECK_SHOW_MS`, `SNIFF_SHOW_MS` | `2000`, `3000` | |
| `PATTERN_MAX_ATTEMPTS` | `40` | |
| `PATTERN_FILL` | `38 … 68` | Traced grains allowed in a pattern |
| `PATTERN_ROUNDS` | `3 … 9` | Solver rounds allowed in a pattern |
| Grade bands | gentle ≤ 3 · standard 4–6 · deep ≥ 7 | By solver rounds |

### 4.1 Puzzle definition and clue derivation

- A puzzle is a square grid of `size × size` grains with a **mask** (`Uint8Array`, 1 = traced). Grain index
  `i = row × size + col`, row 0 at the top, column 0 at the left.
- `runsOf(bits)` returns the lengths of maximal runs of 1s, in order. An all-empty line gives `[]`.
- `cluesOf(mask, size)` returns `{ rows: number[][], cols: number[][] }`: `runsOf` of every row (left to
  right) and every column (top to bottom).
- **Solved** means: for every row and every column, `runsOf` of the traced grains equals the clue. Pebbles
  play no part. Because every puzzle is line-solvable, this is equivalent to "traced set equals the mask";
  a unit test asserts the equivalence on every bundled picture.

Worked example (Sketchbook "Heart", 5×5):

```
. # . # .      rows: [1 1] [5] [5] [3] [1]
# # # # #      cols: [2] [4] [4] [4] [2]
# # # # #
. # # # .
. . # . .
```

### 4.2 The line solver

Knowledge per grain: `0` unknown, `1` traced, `2` empty.

**`solveLine(clue: number[], line: Uint8Array): Uint8Array | null`** — returns the line with every grain
set that has the same value in **all** arrangements of the clue consistent with the known grains, or `null`
when no arrangement is consistent. It must be exact (not just the simple-overlap heuristic). Reference method,
for a line of `n` grains and `m` runs:

1. `pre[i][j]` (0 ≤ i ≤ n, 0 ≤ j ≤ m): the first `i` grains can hold exactly the first `j` runs.
   `pre[0][0] = true`. `pre[i][j]` is true when either (a) grain `i−1` is not traced and `pre[i−1][j]`, or
   (b) `j > 0`, `L = clue[j−1]`, `s = i − L ≥ 0`, grains `s … i−1` contain no known-empty grain, and either
   `s = 0` with `j = 1`, or grain `s−1` is not traced and `pre[s−1][j−1]`.
2. `suf[i][j]`: grains `i … n−1` can hold exactly runs `j … m−1`; the mirror image of step 1, with
   `suf[n][m] = true`.
3. If `pre[n][m]` is false, return `null`.
4. Grain `k` **can be empty** when it is not known-traced and some `j` has `pre[k][j]` and `suf[k+1][j]`.
5. Grain `k` **can be traced** when some run `j` and start `s ≤ k < s + L` exist such that grains
   `s … s+L−1` contain no known-empty grain; the left side fits (`s = 0` and `j = 0`, or grain `s−1` not
   traced and `pre[s−1][j]`); and the right side fits (`s + L = n` and `j = m−1`, or grain `s+L` not traced
   and `suf[s+L+1][j+1]`).
6. A grain that can be traced but not empty becomes `1`; empty but not traced becomes `2`; both stays `0`.

Any equivalent exact method is acceptable; the unit test compares against brute-force enumeration for every
clue of every line length up to 8.

**`solveGrid(size, clues, givens?): SolveResult`** — propagation in order-independent **rounds**:

1. Start with all grains unknown, then apply the givens.
2. One round: take a snapshot of the grid. Run `solveLine` on every row and every column **against the
   snapshot**. Collect every newly determined grain. If any line returns `null`, or two lines determine
   different values for one grain, the result is `contradiction`.
3. If the round determined nothing, stop. Otherwise apply the new grains, count the round, and repeat.
4. Result: `solved` (no unknown grain left) or `stuck` (with the list of unknown grain indexes, ascending).
   Both carry `rounds` (rounds that determined something) and `firstRound` (grains determined in round 1).

```ts
export type Know = 0 | 1 | 2;
export interface Given { i: number; v: 1 | 2 }
export type SolveResult =
  | { status: 'solved'; grid: Uint8Array; rounds: number; firstRound: number }
  | { status: 'stuck'; grid: Uint8Array; unknown: number[]; rounds: number; firstRound: number }
  | { status: 'contradiction' };
export function gradeOf(rounds: number): 'gentle' | 'standard' | 'deep';
```

Facts the rest of the spec relies on:

- If `solveGrid` returns `solved` from the clues (plus givens), that grid is the **only** solution, because
  every step was forced. Uniqueness is therefore proved by the same call; no search is ever needed.
- Line solving is monotone: starting from any slip-free partial grid, propagation still reaches the full
  solution. This is what makes Sniff (4.5) always able to find a line unless the grid is complete.
- A 10×10 solve takes well under a millisecond on a phone; it is safe to call on every edit.

### 4.3 Strokes

```ts
export type CellState = 0 | 1 | 2;            // empty, traced, pebbled
export type Tool = 'trace' | 'pebble';
export interface Stroke { cells: number[]; from: CellState; to: CellState }
export interface Change { i: number; before: CellState; after: CellState }
```

- **Target rule.** A stroke is defined by its first grain. `from` = that grain's state at pointer down.
  `to = strokeTarget(tool, from)`: if `from` is empty, `to` is the tool's state (trace → traced, pebble →
  pebbled); if `from` is traced or pebbled, `to` is empty, whichever tool is selected. In words: touching
  sand applies the tool, touching anything else clears it.
- **Same-state rule.** A stroke changes only grains whose state equals `from`, and sets them all to `to`.
  Dragging a trace across existing pebbles leaves the pebbles alone, and the reverse. Givens never change.
- **Axis lock.** While the pointer is still over the first grain the stroke is that one grain. The first
  time the pointer is over a different grain, the axis locks for the rest of the stroke: `row` when
  `|Δcol| ≥ |Δrow|`, otherwise `col`. From then on the stroke is the inclusive range from the first grain to
  the pointer's projection on that line, clamped to the grid (the pointer is captured, so leaving the board
  keeps the stroke alive).
- **Rubber band.** The range follows the finger both ways: dragging back shortens it and the grains it no
  longer covers return to their pre-stroke look. Nothing is written until pointer up.
- **Commit.** On pointer up, `applyStroke(cells, locked, stroke)` produces the list of `Change`s, evaluated
  against the grid **as it is at that moment** (on a shared board the partner may have changed grains during
  the drag; grains that no longer equal `from` are skipped). An empty change list writes nothing.
- **Auto-pebble** (setting, default on): after a stroke that traced or cleared grains, for each line that
  contains a changed grain: if that line's traced runs now equal its clue and it still has empty grains,
  those grains become pebbles. These changes join the same stroke for undo and for the shared write. On a
  split board only lines on my visible axis are considered.
- **Cancel.** `pointercancel`, a second finger, or the app going to the background discards the stroke.
- **A stroke that starts on a given** does nothing (a two-frame nudge of the shell, no sound).
- **Undo and redo** act on my own strokes only, newest first, up to `UNDO_MAX`, for the current screen visit.
  Undo sets each changed grain back to `before` **only if it still holds `after`**; redo is the mirror. On a
  shared board this means my undo never tramples a grain my partner has since changed.
- **Solved lock.** Once the grid is solved, input is disabled.
- Multi-touch never zooms or scrolls the board (the kit's game surface prevents it).

### 4.4 Clue greying

`clueMarks(clue, lineStates): { done: boolean[]; lineDone: boolean; lineOff: boolean }` uses only the
player's grid and the visible clue, never the mask, so it is identical at every comfort level.

- `lineDone` — `runsOf(traced grains) equals clue`. All numbers fade and the line gets a tick.
- Otherwise numbers fade one by one from each end: walk from the start of the line while grains are not
  empty-sand (that is, each is traced or pebbled). Each complete run met on the way (a maximal traced run
  that ends at a pebble or the edge) is matched to the next clue from the left: if the lengths are equal
  that clue is `done`, if not, stop. Stop at the first empty-sand grain. Repeat from the end of the line
  matching clues from the right. A clue matched from both sides is simply `done`.
- `lineOff` — the line has no empty-sand grain and `lineDone` is false. Shown as a wavy underline under calm
  and rolling only.
- A clue of `[]` (shown "0") is `lineDone` when the line has no traced grain.

### 4.5 Comfort levels

| | calm | rolling | choppy |
|---|---|---|---|
| Slips | ripple as soon as the stroke commits | hidden | hidden |
| Tide check | — (not needed) | button; unlimited | — |
| Sniff | button; unlimited | — | — |
| `lineOff` underline | shown | shown | hidden |
| Clue greying, auto-pebble, undo | yes | yes | yes |

- `slipsOf(cells, mask)`: grains traced where the mask is 0, or pebbled where the mask is 1. The mask comes
  from the bundled art, from the board document (patterns), or from `solveGrid(clues, givens)` (gifts).
- **Tide check** (rolling): a thin wave sweeps the board; every current slip ripples for `CHECK_SHOW_MS`.
  With no slips: toast "All good so far." It changes nothing on the grid.
- **Sniff** (calm): if there are slips, the otter says "Something's off where the ripples are." and the
  slips pulse. Otherwise run `solveLine` on every line I can see, using my grid as knowledge (traced → 1,
  pebbled → 2, sand → 0), and count the grains each line would newly determine. Pick the line with the most;
  ties go to rows before columns, then to the lower index. First tap: that line and its clue glow for
  `SNIFF_SHOW_MS` and the line reader says "Row 4 has something to give." A second tap while my grid is
  unchanged adds the count: "3 grains in row 4 can be settled." Sniff never says which grains or what they
  are. On a split board with nothing certain on my axis: "Nothing certain in your rows right now. Ask Sam
  about a column."
- Comfort never changes a puzzle, its clues or its rewards. On Tide Pattern the comfort used is recorded
  with the time and shown openly by the kit; there are no time penalties.
- Each phone applies its own owner's comfort, including on shared and split boards.

### 4.6 Solving and the reveal

- The solved test (4.1) runs after every committed stroke and after every incoming change to a shared board.
- **Reveal sequence** (identical on both phones of a shared board, each starting when that phone sees the
  solved grid): 0 ms input locks · 0–300 ms pebbles fade out · 300–1100 ms a wave crosses the board from the
  top-left corner, 40 ms per anti-diagonal; as it passes, each traced grain blooms from wet sand into its
  picture colour and each empty grain takes the picture's paper colour · 1200 ms the title rises in
  `font-display` · 1500 ms the outro buttons appear. Under reduced motion: one 200 ms cross-fade.
- **Colours**: Sketchbook pictures use the palette letters of their art (6.1). Gifts use the author's inks.
  Patterns use two sea tokens chosen by seed: `pair = PATTERN_PAIRS[seed % 5]`, and a traced grain at
  `(row, col)` takes `pair[(min(row, 9 − row) + min(col, 9 − col)) % 2]`, which gives concentric rings that
  respect every symmetry.

### 4.7 Validating and repairing a drawing (gifts)

```ts
export type Validation =
  | { kind: 'thin' }                                   // fewer than GIFT_MIN_TRACED traced grains
  | { kind: 'full' }                                   // fewer than GIFT_MIN_EMPTY empty grains
  | { kind: 'fair'; rounds: number; grade: Grade }     // line-solvable (with the given givens, if any)
  | { kind: 'stuck'; unknown: number[] };
export function validatePicture(mask: Uint8Array, size: number, givens?: Given[]): Validation;

export interface FlipFix { kind: 'flip'; i: number; to: 0 | 1 }
export interface GivensFix { kind: 'givens'; cells: Given[] }
export function suggestRepairs(mask: Uint8Array, size: number):
  { flips: FlipFix[]; givens: GivensFix | null };     // flips: at most 3
```

`validatePicture` = the two count checks, then `solveGrid(size, cluesOf(mask), givens)`.

`suggestRepairs` (called only for a `stuck` picture; `U` = its unknown grains):

1. **One-grain fixes.** For every grain `i` (all 100): flip it, derive clues, `solveGrid`. Keep the flips
   that give `solved` and still pass the two count checks. Sort by:
   (a) Chebyshev distance from `i` to the nearest grain of `U`, ascending (0 = inside the stuck area);
   (b) tidiness: 0 when the flip removes a grain with at most one traced orthogonal neighbour or adds a
   grain with at least one traced orthogonal neighbour, otherwise 1;
   (c) index, ascending. Return the first three.
2. **Givens.** Greedy: while the puzzle is stuck, for each currently unknown grain `u` compute how many
   grains remain unknown after adding `u` (with its true value) to the givens and propagating; add the `u`
   that leaves the fewest (ties: lowest index). Then prune: from the last-added given to the first, drop it
   if the puzzle is still solved without it. Return the set sorted by index, or `null` when it has more
   than `GIFT_MAX_GIVENS` entries.
3. Presentation order: if the givens fix has exactly one grain it is listed first (it keeps the picture
   intact); otherwise the one-grain fixes come first.

Applying a flip that adds a grain uses the ink of the nearest traced orthogonal neighbour (first found in
the order up, left, right, down), or the current ink when there is none.

Worked example. This 5×5 boat is **not** line-solvable: rows `[1] [2] [3] [5] [3]`, columns
`[1] [2] [5] [4] [2]`, and four grains stay unknown (row 3 columns B and E, row 5 columns B and E), because
the sail and the hull can both shift one grain sideways and still match every clue.

```
. . # . .          one-grain fix: add the grain at row 3, column B
. . # # .          . . # . .
. . # # #    →     . . # # .
# # # # #          . # # # #
. # # # .          # # # # #
                   . # # # .
```

`suggestRepairs` returns flips "add row 3 column B", "add row 5 column E", "remove row 3 column E" (in that
order) and the givens fix "reveal row 3 column B (empty)". Because the givens fix has one grain it is offered
first.

Work is spread so the editor never stutters: validation runs synchronously (it is under a millisecond);
`suggestRepairs` runs when the repair sheet opens, in slices of at most 8 ms using `setTimeout`.

### 4.8 The pattern generator (`pattern10`)

`generatePattern(seed: Seed): Pattern` is pure and integer-only so both phones produce the same puzzle. `R`
is the platform RNG `rng(seed).fork('pattern')`; `R.int(a, b)` is inclusive at both ends. The draws happen in
exactly this order.

```ts
export type Symmetry = 'mirror' | 'flip' | 'turn' | 'quad';
export interface Pattern { size: 10; mask: Uint8Array; clues: Clues; sym: Symmetry; rounds: number;
  attempts: number; fallback: boolean }
```

`orbit(sym, i)`, for grain `(r, c)`: `mirror` adds `(r, 9−c)`; `flip` adds `(9−r, c)`; `turn` adds
`(9−r, 9−c)`; `quad` adds all three. Returned as ascending indexes without duplicates.

For attempt 1 to `PATTERN_MAX_ATTEMPTS`:

1. `sym = ['mirror', 'mirror', 'flip', 'turn', 'quad'][R.int(0, 4)]`.
2. **Scatter.** For `i` from 0 to 99: if `i` is the smallest index of its orbit, draw
   `v = R.int(0, 99) < 50 ? 1 : 0` and set every grain of the orbit to `v`. Call the result `g0`.
3. **Smooth once.** For every grain count the traced grains of `g0` in its 3×3 neighbourhood, itself
   included, off-grid counted as empty: 5 or more → traced; 2 or fewer → empty; otherwise keep `g0`'s value.
4. **Shape check.** Traced count within `PATTERN_FILL`, and at most 2 "flat" lines (a row or column that is
   entirely traced or entirely empty). If it fails, go to the next attempt.
5. **Solve.** `solveGrid`. While the result is `stuck` and fewer than 4 repairs have been made: pick
   `u = unknown[R.int(0, unknown.length − 1)]`, flip its value and write the new value to its whole orbit,
   re-run the shape check (failing it abandons the attempt), and solve again.
6. **Accept** when the result is `solved` and `rounds` is within `PATTERN_ROUNDS`.

If no attempt is accepted, return `FALLBACK_PATTERNS[seed % FALLBACK_PATTERNS.length]` with
`fallback: true` (six bundled patterns, 6.4). In a prototype of exactly this procedure over 20,000 seeds,
none needed the fallback, the worst seed took 18 attempts, the mean was 2.2, and one call cost under a
millisecond; rounds spread from 3 to 9 with a median of 4–5.

**Tide Pattern run rules**

- Seed: free play `newSeed()`; daily `useDaily(raftDay).seed`; challenge `useChallenge(id).seed`.
- The clock counts **active** milliseconds: it starts when the cover is tapped and stops whenever the cover
  is up (pause sheet, `visibilitychange`, leaving the screen). The attempt (grid, active time, seed, rules
  version) is saved to a private work document, so backgrounding or closing the app never loses a run and
  never costs time.
- The run ends when the grid is solved. `score = durationMs = floor(active ms)` at the commit of the solving
  stroke.
- `submitRun({ gameId: 'arcade-sand-sketches', variantId: 'pattern10', seed, rulesVersion: RULES_VERSION,
  score, durationMs, comfort, context, detail: { depth: rounds } })`. No ghost.
- There is no way to "lose": an unfinished pattern is simply unfinished. Leaving is never recorded.
- A daily or challenge attempt is resumable until the kit closes it (day end; challenge expiry at 3 days);
  it cannot be restarted from scratch. A saved attempt whose `rv` differs from `RULES_VERSION` is discarded.
- A challenge whose `rulesVersion` differs from `RULES_VERSION` is shown by the kit as drifted; this screen
  then offers free play.

### 4.9 Shared grids: merge rules

A shared board keeps its grains in **one document** as a sparse map, so that two phones editing at once merge
grain by grain instead of overwriting each other (the reason it is a map and not a packed string; packed
strings are used everywhere a grid has a single writer).

- Key: `cellKey(i) = i.toString(36).padStart(2, '0')` (`'00'` … `'3z'`). Value: a `CellCode`:
  `1` traced by seat 0 · `2` traced by seat 1 · `3` pebbled by seat 0 · `4` pebbled by seat 1. An empty
  grain has **no key**.
- Seat: `seatOf(memberId)` = the member's index in `useSpace().members` (0 for the Raft's first member, 1
  for the second). It is stable for the life of the Raft.
- A committed stroke becomes one JSON merge patch on the board document:
  `db.merge(BOARDS, id, { cells: { '0a': 1, '0b': 1, '1k': null } })` where `null` removes a key (empty
  grain). It is a plain optimistic write: instant locally, queued offline.
- Resulting behaviour, which the unit tests pin down with a pure `applyCellPatch(cells, patch)`:
  - patches that touch different grains commute: both survive in either order;
  - two patches on the same grain: the one the server applies last wins, for that grain only;
  - a `null` after a value removes it; a value after a `null` sets it; patching an absent `cells` creates it.
- `toGrid(cells, size)` gives the `CellState` grid and the `owners` grid for `<SketchBoard>`.
- **Creation.** Board ids are deterministic (5.3), and the header is written with a plain `db.merge`
  whose content is the same whichever phone writes it (except `startedBy`, which is cosmetic), so both
  partners tapping "Sketch it together" at once end up on one board.
- **Completion** is settled with compare-and-set so its once-only effects fire once:
  `updateIf(BOARDS, id, cur => cur && !boardDone(cur) && isSolved(cur) ? done(cur) : null)` (a `db.update` that
  writes nothing on `null`; 11.4), where
  `done` sets `status: 'done'`, `doneAt: now()`, `final` (the mask, packed 1 bit per grain), `by` (who traced
  each mask grain, packed 2 bits per grain) and empties `cells`. The phone whose update made the change runs
  the effects in section 7. Any phone that opens a solved-but-open board tries the same update.
- A board is finished when `status` is `done` **or** `final` is present. A phone that opened the same picture offline
  can send its header (`status: 'open'`) after the board was finished; `final` wins, so the picture never reopens.
- A finished board is rendered from `final` and `by`; `cells` is ignored from then on, so a late offline
  patch cannot disturb a finished picture.
- A board document without `source` or `size` (a late stroke on a board that was smoothed over) is ignored everywhere
  and does not count toward `OPEN_BOARDS_MAX`.
- **Offline finish.** If I place the last grain while offline, my phone plays the reveal at once and the
  settle waits. If, when we reconnect, my partner's queued strokes have made the merged grid unsolved, the
  board simply reopens with a toast: "The tide moved a few grains while you were apart. Nearly there."
- **Live extras** (only while both are on the board; nothing is stored): cursor, stroke ghost and pings
  travel on the channel (5.6). They are decoration; the document is the truth.

### 4.10 Gifts: wrapping

- A sent gift carries `clues` and `givens` in the clear (the solver needs them) and one **wrapped payload**
  holding the title, note, ink grid and pinned prompt. The payload is scrambled with a key derived from the
  mask, so it is unreadable in the raw document and can only be opened with the solved grid in hand. This is
  about delight and about never flashing a note early through a rendering slip; it is not security
  (PLATFORM's honour system applies: the clues determine the mask).
- `wrapPayload(payload: GiftPayload, mask: Uint8Array): string` and
  `unwrapPayload(wrapped: string, mask: Uint8Array): GiftPayload | null`:
  1. `key` = 32-bit FNV-1a (offset `0x811c9dc5`, prime `0x01000193`) over one byte per grain, `0x31` for
     traced and `0x30` for empty, in index order. If the key is 0 use `0x9e3779b9`.
  2. Keystream: xorshift32 from `key` (`x ^= x << 13; x ^= x >>> 17; x ^= x << 5`, all as uint32); each step
     yields the byte `x & 0xff`.
  3. Bytes = UTF-8 of `JSON.stringify(payload)`, XORed with the keystream. Output `'w1.'` + base64url.
  4. `unwrapPayload` reverses this and `JSON.parse`s inside a `try`; any failure returns `null`, and the
     reveal then shows the picture in a single ink with the title "A sketch from Sam" and no note.
- Who unwraps: the author at any time (their phone derives the mask with `solveGrid(clues, givens)`); the
  receiver's phone only once its own grid is solved, or the gift's `status` is `solved`.
- **Solving a gift** settles with compare-and-set: `status: 'wrapped' → 'solved'`, `solvedAt: now()`. The
  phone that makes the change (always the receiver's) runs the effects in section 7. Offline, the reveal
  still plays and the settle waits for a connection.
- The reply ("Say something back") is a plain `db.merge` of `reply` (trimmed, at most `REPLY_MAX`).
- **Take back** is a `db.del` with `ifRev` (it fails harmlessly with "Sam just uncovered it!" if the gift
  was solved meanwhile).

### 4.11 Half the Clues

- The board document has `mode: 'split'` and `rowsSeat` (0 or 1). `showAxis` for my phone is `'rows'` when
  `seatOf(me) === rowsSeat`, otherwise `'cols'`. Hiding is by the honour system: the document does not
  restrict anything.
- Allowed sources: Sketchbook pictures of size 8, 10 and 12, and generated patterns.
- Everything else is the shared board of 4.9, with these differences: clue greying, `lineOff`, auto-pebble
  and Sniff apply to my visible axis only; Tide check and calm ripples work as usual; after the reveal both
  axes show.
- Pings: `axis`, line `index`, emote `0–4`. At most one ping per `PING_MIN_INTERVAL_MS` per phone; extra
  taps are ignored. A ping is shown on the sender's phone immediately and on the partner's on arrival, for
  `PING_SHOW_MS`. Pings are available on ordinary shared boards too.

### 4.12 Edge cases

- **Unpaired.** Solo modes work; two-player entry points render `PartnerGate`; `seatOf(me)` is 0.
- **Both partners finish the same Sketchbook picture alone.** Two solve documents coexist (one per member).
  It does not count as "together"; only a shared board writes the `us` solve.
- **A picture already uncovered by me is opened as a shared board.** Allowed; the sheet notes "You've
  already uncovered this one."
- **Shared board for a picture that already has a `done` board.** The sheet offers the gallery entry instead
  of a new board; pictures are sketched together once (solo replays stay available).
- **Board deleted while I am on it.** The screen shows the "smoothed over" state; my undo stack is dropped.
- **Two of my own devices.** Work and draft documents are last-write-wins; acceptable.
- **Daily rollover mid-run.** The run is still submitted with its own `raftDay`; the kit decides whether it
  counts. Stale `t-d-*` work documents older than two Raft days are deleted when the lobby mounts.
- **Clue "0" lines** start with nothing greyed and become `lineDone` immediately (no traced grains); with
  auto-pebble on, they are pebbled by the first stroke that touches them, not before.
- **Rapid strokes on a shared board** each produce their own small merge; there is no batching window to
  wait for.
- **Reduced data.** A board document with all 144 grains set is about 1.2 KB; a gift is under 2 KB.

---

## 5. Data model

All collections are namespaced `arcade-sand-sketches.*`. Ids use only `[A-Za-z0-9._-]`.

### 5.1 Overview

| Collection | Document id | Visibility | Write style |
|---|---|---|---|
| `.solves` | `<puzzleId>.<memberId>` or `<puzzleId>.us` | shared | plain `db.set`, written once (never overwritten) |
| `.work` | `<memberId>.<workKey>` | **private** to the author | plain `db.set`, debounced; `db.del` when done |
| `.boards` | `<s or h>.<source>` (5.3) | shared | header: plain `db.merge`; strokes: plain `db.merge` on `cells`; completion: `db.update` (compare-and-set); removal: `db.del` |
| `.gifts` | `newId()` | shared (payload wrapped) | create: plain `db.set`; solve: `db.update` (compare-and-set); reply: plain `db.merge`; take back: `db.del` with `ifRev` |
| `.drafts` | `<memberId>` | **private** to the author | plain `db.set`, debounced; `db.del` on send |
| `.ledger` | `book` (single document) | shared | `db.update` (compare-and-set) only |

Channel: `arcade-sand-sketches.live` (ephemeral; 5.6). Presence: `setPresence({ ssBoard: <boardId> | null })`.

### 5.2 Solves and private work

```ts
interface SolveDoc {
  puzzle: string;               // Sketchbook puzzle id
  by: MemberId | 'us';
  at: number;                   // now() of the first solve; later replays do not rewrite the document
  board?: string;               // 'us' only: the board id, for paw prints
}

type WorkKey =
  | `p-${string}`               // Sketchbook picture: p-<puzzleId>
  | `g-${string}`               // gift: g-<giftId>
  | 't-free' | `t-d-${string}` | `t-c-${string}`;   // Tide Pattern: free, daily <raftDay>, challenge <id>

interface WorkDoc {             // private; id `<memberId>.<workKey>`
  key: WorkKey;
  size: number;
  cells: string;                // packCells(states, 2): 0 empty, 1 traced, 2 pebbled
  startedAt: number;
  // Tide Pattern only
  seed?: number;
  rv?: number;                  // RULES_VERSION when the attempt began
  runId?: string;               // newId() at the start; passed to submitRun
  activeMs?: number;
}
```

- Created with `{ private: true }`. Saved at most once every `SAVE_DEBOUNCE_MS`, and flushed on pause,
  `visibilitychange`, route change and solve. Deleted when the puzzle is solved or smoothed over.
- No solve document records how long a picture took, how many checks or Sniffs were used, or any attempt
  count.

### 5.3 Boards

```ts
type BoardSource =
  | { k: 'pack'; id: string }                       // Sketchbook picture
  | { k: 'pattern'; seed: number; mask: string };   // generated; mask packed 1 bit per grain

type CellCode = 1 | 2 | 3 | 4;   // traced by seat 0, traced by seat 1, pebbled by seat 0, pebbled by seat 1

interface BoardDoc {
  v: 1;
  mode: 'shared' | 'split';
  source: BoardSource;
  size: number;
  rowsSeat?: 0 | 1;              // split only
  startedBy: MemberId;           // cosmetic
  startedAt: number;
  status: 'open' | 'done';
  cells: Record<string, CellCode>;   // sparse; see 4.9. Empty object once done.
  // set by the completion update
  doneAt?: number;
  final?: string;                // packCells(mask, 1)
  by?: string;                   // packCells(owner per grain, 2): 0 not traced, 1 seat 0, 2 seat 1
}
```

- Id: `s.` (shared) or `h.` (split) followed by the source: `p-<puzzleId>` or `t-<seed in base 36>`.
  Examples: `s.p-shelf-04`, `h.t-1k2j3h`.
- A pattern board stores its mask so that it never depends on the generator version. A Sketchbook board
  looks its picture up by id; shipped pictures are never edited (6.1).
- Removing a board ("Smooth it over") is a `db.del` by either partner, after a confirm.

### 5.4 Gifts and drafts

```ts
type RibbonId = 'kelp' | 'shell' | 'star' | 'driftwood';

interface GiftPayload {          // lives only inside `wrapped`
  t: string;                     // title, 1..24 chars
  n: string;                     // note, 0..240 chars
  c: string;                     // packCells(ink per grain, 3): 0 empty, 1..6 ink index
  p?: string;                    // pinned prompt text
}

interface GiftDoc {
  v: 1;
  from: MemberId;
  to: MemberId;
  size: 10;
  clues: { rows: number[][]; cols: number[][] };
  givens: Given[];               // 0..8
  grade: 'gentle' | 'standard' | 'deep';
  ribbon: RibbonId;
  wrapped: string;               // wrapPayload(...)
  status: 'wrapped' | 'solved';
  sentAt: number;
  solvedAt?: number;
  reply?: string;                // from the solver, up to 80 chars
}

interface DraftDoc {             // private; id `<memberId>`
  inks: string;                  // packCells(ink per grain, 3)
  givens: Given[];
  title: string;
  note: string;
  ribbon: RibbonId;
  prompt?: string;
  updatedAt: number;
}
```

The draft is truly private (`{ private: true }`): the partner cannot tell a gift is being made. The sent gift
is a shared document; only the wrapped payload hides its content (4.10).

### 5.5 Ledger and settings

```ts
interface LedgerDoc { v: 1; pages: Record<string, number>; }   // setId → now() when the page was completed
// absent document === { v: 1, pages: {} }
```

Raised only through `db.update`. A page is complete when each of its 12 pictures has a solve document by
either member or `us`. `useSettle()` (mounted in `App.tsx`) checks this whenever solves change and, when a
page is complete and missing from the ledger, adds it; the phone whose update added it runs the page effects
(section 7). `useSettle()` also retries pending board and gift completions and removes stale work documents.

| Key (`useMySetting`) | Default | Meaning |
|---|---|---|
| `arcade-sand-sketches.autoPebble` | `true` | Pebble the rest of a line whose runs match its clue |
| `arcade-sand-sketches.lineReader` | `true` | Show the large-text line reader |
| `arcade-sand-sketches.cursorPad` | `false` | Cursor pad instead of drag input |
| `arcade-sand-sketches.mirrorBar` | `false` | Tool bar mirrored for the other hand |
| `arcade-sand-sketches.showPaws` | `true` | Tint and hatch by who traced, on shared boards |
| `arcade-sand-sketches.lastRows` | `false` | Whether I read the rows on my last split board |

Comfort is stored by `arcade-kit` (`useComfort`), not here.

### 5.6 Channel messages (ephemeral, best effort)

```ts
type LiveMsg =
  | { t: 'at'; b: string; c: number }                               // my cursor grain on board b; -1 = left
  | { t: 'band'; b: string; cells: number[]; to: CellState }        // my stroke in progress; [] = ended
  | { t: 'ping'; b: string; ax: 'r' | 'c'; i: number; e: 0 | 1 | 2 | 3 | 4 };
```

`at` and `band` are sent at most once per `LIVE_MIN_INTERVAL_MS`, and only while `usePresence().state.ssBoard`
equals this board. Messages for another board id are ignored. Nothing here is ever needed for correctness.

---

## 6. Content needed

### 6.1 The Sketchbook (`content/pack/*.ts`) — 10 pages × 12 pictures = 120

```ts
export type PaletteKey = 'a' | 't' | 'c' | 'v' | 'm' | 'p' | 'b' | 'r' | 's' | 'y' | 'k' | 'w';
export type PaperKey = 'sand' | 'sea' | 'sky' | 'night';
export interface PuzzleSrc { id: string; title: string; art: readonly string[]; paper?: PaperKey }
export interface PageDef { id: string; title: string; blurb: string; size: 5 | 8 | 10 | 12 | 'mixed';
  puzzles: readonly PuzzleSrc[] }
```

- `art` is `size` strings of `size` characters. `.` is an empty grain; any palette letter is a traced grain
  in that colour. Palette: `a` amber · `t` teal · `c` coral · `v` violet · `m` moss · `p` pearl · `b` cobalt
  · `r` rose · `s` slate · `y` sun (the ten `SEA_TOKENS` fills) plus `k` ink (deep slate-navy, for eyes and
  outlines) and `w` foam (warm white). `paper` colours the empty grains at the reveal (default `sand`).
- Puzzle ids are `<pageId>-<two digits>` (`shelf-04`). **A shipped picture is never edited**; to change one,
  retire the id and add a new one.

Pages (titles are ours; subjects are a guide, the builder may swap subjects within a theme):

| # | Page id · title | Size | Subjects |
|---|---|---|---|
| 1 | `pebbles` · Pebbles | 5×5 | heart, drop, star, little fish, leaf, moon, key, paw print, wave, bow, mushroom, anchor |
| 2 | `tideline` · Tide Line | 5×5 | shell, boat, flag, sun, cup, cherry, kite, bell, arrow, crown, house, umbrella |
| 3 | `shelf` · Shell Shelf | 8×8 | scallop, whelk, cowrie, clam, sand dollar, limpet, conch, mussel, starfish, urchin, oyster with pearl, hermit crab home |
| 4 | `kelp` · Kelp Forest | 8×8 | kelp frond, bubble string, seahorse, darting fish, anemone, crab, jelly, sea snail, eel, coral twig, shrimp, sea star |
| 5 | `harbour` · Harbour | 8×8 | rowing boat, sailboat, buoy, anchor, small lighthouse, crossed oars, lantern, crate, rope knot, pennant, net float, pier post |
| 6 | `otter` · Otter Days | 10×10 | afloat, face, holding a shell, two holding paws, diving, pup on a belly, waving, kelp scarf, cracking a clam, tail up, nose to nose, in a rowing boat |
| 7 | `weather` · Weather | 10×10 | sun, cloud, rain, storm cloud, rainbow, snowflake, gust, umbrella, fog bank, sunrise on water, shooting star, puddle boots |
| 8 | `picnic` · Raft Picnic | 10×10 | teacup, kettle, sandwich, pear, cake slice, candle, basket, flask, cherries, mug, biscuit, jam jar |
| 9 | `night` · Night Cove | mixed: six 10×10, six 12×12 | lantern, owl, moon and star, tent, campfire, firefly jar · lighthouse beam, moonlit boat, sleeping otters, constellation, night heron, bonfire raft |
| 10 | `tides` · Big Tides | 12×12 | whale, lighthouse, tall ship, octopus, sea turtle, big crab, otter pair with a heart, treasure chest, breaking wave, island, anglerfish, raft with a flag |

Totals: 24 at 5×5, 36 at 8×8, 42 at 10×10, 18 at 12×12.

Rules every picture must pass (enforced by `content/pack.test.ts`):

1. Correct dimensions; only `.` and palette letters; unique id; title 2–22 characters, sentence case.
2. **Line-solvable**: `solveGrid(size, cluesOf(mask))` returns `solved` and the solved grid equals the mask.
3. No line has more runs than `PACK_MAX_RUNS[size]`.
4. Traced share between 30% and 88% of the grid.
5. No two pictures share a mask.
6. Subjects are our own drawings of everyday things and sea life: no logos, no characters or mascots from
   anywhere else, no text in the art.

When a picture fails rule 2 the test prints its unknown grains and the top `suggestRepairs` flips, so the
artist can fix it in seconds. Within a page, order the pictures roughly from fewer to more solver rounds.

Tone: plain, friendly nouns ("Scallop", "Kettle", "Two noses"). Recognisable at thumbnail size beats detail.

Ten original examples, all verified line-solvable with the reference solver (rounds in brackets):

```ts
{ id: 'pebbles-01', title: 'Heart', art: [            // rounds 4
  '.r.r.',
  'rrrrr',
  'rrrrr',
  '.rrr.',
  '..r..' ] },

{ id: 'pebbles-04', title: 'Little fish', paper: 'sea', art: [   // rounds 2
  '.tt.t',
  'ttttt',
  'tkttt',
  'ttttt',
  '.tt.t' ] },

{ id: 'shelf-01', title: 'Scallop', art: [            // rounds 3
  '..cccc..',
  '.cwccwc.',
  'ccwccwcc',
  'ccwccwcc',
  'ccwccwcc',
  '.cccccc.',
  '..cccc..',
  '.aaaaaa.' ] },

{ id: 'kelp-06', title: 'Crab', paper: 'sea', art: [  // rounds 4
  'r......r',
  'rr....rr',
  '.r....r.',
  '.rrrrrr.',
  'rrkrrkrr',
  'rrrrrrrr',
  '.rrrrrr.',
  'r.r..r.r' ] },

{ id: 'harbour-02', title: 'Sailboat', paper: 'sky', art: [   // rounds 3
  '...k....',
  '...kw...',
  '...kww..',
  '...kwww.',
  '...kwwww',
  '...k....',
  'aaaaaaaa',
  '.aaaaaa.' ] },

{ id: 'otter-01', title: 'Afloat', paper: 'sea', art: [       // rounds 4
  '..aaa.....',
  '.aakak....',
  '.aapaa....',
  '..aaaaaaa.',
  '.aappppaaa',
  '.aappppaaa',
  '.aaaaaaaa.',
  '..aaaaaa..',
  'bbb.bb.bbb',
  'b.bbbbbb.b' ] },

{ id: 'picnic-10', title: 'Mug', art: [               // rounds 3
  '..s..s....',
  '...s..s...',
  '..s..s....',
  '..........',
  'ccccccc...',
  'cccccccccc',
  'ccccccc..c',
  'cccccccccc',
  'ccccccc...',
  '.ccccc....' ] },

{ id: 'night-03', title: 'Moon and star', paper: 'night', art: [   // rounds 7 (deep)
  '...yyy....',
  '..yyy.....',
  '.yyy....y.',
  '.yyy...yyy',
  '.yyy....y.',
  '.yyyy.....',
  '.yyyyy....',
  '..yyyyyyy.',
  '...yyyyy..',
  '..........' ] },

{ id: 'tides-02', title: 'Lighthouse', paper: 'night', art: [      // rounds 2
  '.....yy.....',
  'yyy.yyyy.yyy',
  '....kkkk....',
  '....wwww....',
  '....rrrr....',
  '....wwww....',
  '...rrrrrr...',
  '...wwkkww...',
  '...rrkkrr...',
  '..ssssssss..',
  '.ssssssssss.',
  'bbbbbbbbbbbb' ] },

{ id: 'tides-01', title: 'Whale', paper: 'sky', art: [             // rounds 8 (deep); five runs in the last row
  '......b.b...',
  '.......b....',
  '............',
  '...bbbbbb...',
  '..bbbbbbbb.b',
  '.bbkbbbbbbbb',
  'bbbbbbbbbbbb',
  'bbbbbbbbbb.b',
  'wwwwwwbbb...',
  '.wwwwww.....',
  '............',
  't.tt.tt.tt.t' ] },
```

A drawing that looks fine and still fails is normal (the boat in 4.7 is one); that is what the test is for.

### 6.2 Page blurbs — 10, one line each

Examples: Pebbles "Five grains wide. A good place to start." · Shell Shelf "What the tide left on the
windowsill." · Harbour "Things that float, and things that hold them still." · Otter Days "A day in the life,
mostly horizontal." · Big Tides "Twelve by twelve. Bring tea."

### 6.3 Drawing prompts (`content/prompts.ts`) — 40

One short line each, second person or noun phrase, PG, no assumptions about home, money, family or ability.
A "prompt of the day" is `prompts[seedFrom(day.today(), 'ss-prompt') % 40]`; shuffle steps through the list.

Examples:

1. "Something from our week"
2. "What I'd cook for you tonight"
3. "The view from where I am right now"
4. "A thing that made me think of you"
5. "Where we should go next"
6. "Your favourite snack, badly drawn"
7. "The weather in my head today"
8. "An inside joke in a hundred grains"
9. "The first thing I noticed about you"
10. "Something small I'm looking forward to"

### 6.4 Fallback patterns (`content/fallbackPatterns.ts`) — 6

Six hand-checked symmetric 10×10 masks as `#`/`.` strings, each passing the shape check and line-solvable
with 3–9 rounds (a unit test asserts all three). Example (mirror symmetry, 48 traced, rounds 5):

```
....##....
...####...
#..####..#
.########.
##########
...####...
...####...
##..##..##
##......##
..........
```

### 6.5 Short lines (`content/copy.ts`)

About 60 short strings, warm and specific, never scolding. Examples:

- Solved (solo): "Uncovered." · "There it is." · "The tide approves."
- Solved (together): "Two paws, one picture." · "Drawn by both of you."
- Gift sent: "Wrapped and left on Sam's shore."
- Gift received card: "A sketch from Sam, tied with kelp ribbon."
- Gift solved, to author: "Sam uncovered “Our tent”."
- Tide check, clean: "All good so far."
- Sniff: "Row 4 has something to give." · "Column G is worth a look."
- Slips under calm, first time only: "A ripple means that grain isn't right yet. No harm done."
- Shared board, partner arrives: "Sam's here."
- Smooth it over confirm: "Smooth this sketch over? The sand forgets everything."

Ribbon names: kelp ribbon · shell paper · star net · driftwood box.

---

## 7. Rewards, notifications, activity-feed moments, stats

**Rewards** (all through `rewardMoment`; amounts and daily caps belong to the platform). Personal Shells go only to the
phone that makes the call, so for boards and gifts **each partner's phone claims its own share**, with the same key,
the first time it sees the finished board or gift: on its screen, or from `useSettle()` for ones finished since this
member's private setting `arcade-sand-sketches.collectedAt`.

| Moment | When | Who triggers it |
|---|---|---|
| `run.first-of-day` | Any picture uncovered: Sketchbook, shared board, gift (the kit pays it once per game per day) | The solving phone |
| `coop.win`, key `<boardId>` | A shared or split board is completed (first of the day gives a Pearl) | Each partner's phone |
| `gift.solved`, key `<giftId>` | A gift is uncovered (Shells for author and solver) | The receiver's phone after its compare-and-set succeeds; the author's phone when it next sees the gift solved |
| `coop.milestone`, key `page-<setId>` | A Sketchbook page is completed between the two of you (one grant for the couple) | The phone whose ledger update added the page |
| Tide Pattern | Everything inside `submitRun` (first of day, personal best, daily, challenge) | The kit |

No reward depends on comfort, on speed in the Sketchbook, or on who traced more. Replaying a picture grants
nothing beyond the day's first-run Shells. Completing a shared board also calls
`recordOutcome({ gameId, kind: 'coop', key: '<boardId>' })` so it fills the Kelp Tug "together" meter.

**Notifications** (event-driven only; every one has a key so it is sent once and can be cleared)

| Event | To | Title / body | Kind | Key | Cleared when |
|---|---|---|---|---|---|
| Shared board started | partner | "Mara started a sketch for two" / "Shell Shelf 4 · 8×8. Trace whenever you like." | `nudge` | `…:board:<id>` | the partner opens the board, or it is done or deleted |
| Split board started | partner | "Mara set up Half the Clues" / "You hold the columns." | `nudge` | `…:board:<id>` | same |
| Shared board finished while the partner is not on it | partner | "Your shared sketch is uncovered" / the title | `info` | `…:board-done:<id>` | opened |
| Gift sent | receiver | "Mara left a sketch in the sand for you" / "Tied with kelp ribbon · 10×10, gentle." | `gift` | `…:gift:<id>` | solved or taken back |
| Gift uncovered | author | "Sam uncovered “Our tent”" / the reply when one is added, else "It's in the gallery now." | `info` | `…:gift-solved:<id>` | opened |

`…` is `arcade-sand-sketches`. Links use `link('arcade-sand-sketches', …)` to `/board/<id>`, `/gift/<id>` or
`/gallery/<itemKey>`. There are no reminders about unfinished boards or unopened gifts, ever. Challenge and
daily notifications come from the kit.

**Activity feed** (`activity.post`, text is a predicate)

- Gift uncovered, always posts, `together: true`, key `…:gift:<id>`: "uncovered Mara's sand sketch “Our
  tent”", link to its gallery entry (which shows the picture and the note).
- Page completed, always posts, `together: true`, key `…:page:<setId>`: "filled the Shell Shelf page of the
  Sketchbook, together".
- Routine, at most one per Raft day, key `…:day:<day>`; whichever happens first that day: "uncovered
  “Scallop” in the Sketchbook" or "finished the sketch “Lighthouse” together".
- Tide Pattern result cards are posted by the kit.
- Feed text never mentions time taken (outside the kit's own result cards), checks, Sniffs or attempts.

**Stats** (`stats.record('arcade-sand-sketches', …)`)

- Sketchbook solve: `{ result: 'done', vs: 'solo', mode: 'pack' }`.
- Shared or split board completed: `{ result: 'done', vs: 'partner', mode: 'together', key: 'board:<boardId>' }` (settling phone).
- Gift sent: `{ result: 'done', mode: 'gift-drawn' }`; gift uncovered: `{ result: 'done', vs: 'partner',
  mode: 'gift-uncovered' }`.
- Joint records via `submitCoopRecord`: `pictures-together` (count of `us` solves plus done pattern boards),
  `gifts-uncovered` (solved gifts in both directions), `pages-filled`.
- Derived in the feature with no extra storage: pictures uncovered per partner, together count, gifts drawn
  per partner, pages filled.

---

## 8. Juice and delight

- **Tracing.** Each grain added to a stroke gives a soft `sfx.play('slide')` with pitch rising one step of
  the board kit's ladder per grain (`chainSemitone`) and `haptics.light()`; the groove draws with a 90 ms
  ease so a long stroke looks dragged, not stamped. Pebbles land with `sfx.play('place')` and a two-frame
  bounce. Clearing is a quiet `sfx.play('tap')`.
- **Stroke counter.** The bubble above the finger ticks up with the stroke and turns to a tick mark the
  instant the stroke completes a clue number in that line.
- **Line done.** The clue fades, a tick pops at the gutter, `playChainPop(n)` where `n` is the number of
  lines finished so far in this sitting, so a run of finished lines climbs a scale.
- **Slips (calm).** Two ripple rings spread once from the grain and a wavy underline stays; no buzzer, no
  red. `sfx.play('error', { volume: 0.4 })` once per stroke at most.
- **Sniff.** My HUD otter leans in and its nose points down the chosen line; the line shimmers once.
- **Tide check.** A thin wave line crosses the board with `sfx.play('splash', { volume: 0.5 })`.
- **Reveal.** The wave of 4.6 with `sfx.play('whoosh')`, colours blooming to a rising arpeggio
  (`sfx.tone`), then `sfx.play('success')` and `celebrate('shells')`. A Pearl fires `celebrate('pearls')`
  and `floatText('+1', …)`.
- **Shared board.** The partner's cursor is a small paw in their colour that pads from grain to grain; their
  stroke ghost is a translucent band. When they arrive, their otter peeks over the top edge of the board for
  a second. On the reveal both otters high-five in the HUD.
- **Pings.** The emote bounces on the line header, a soft band sweeps the line, `sfx.play('pop')`.
- **Gifts.** Sending: the drawing folds into a parcel, the ribbon ties itself, and a small wave carries it
  off the top of the screen. Unwrapping: tug the ribbon (tap) and the paper falls away to bare sand. The
  note card slides up after the title with a half-second hold, so the picture gets its moment first.
- **Gallery.** Thumbnails sit slightly tilted like photos pinned to driftwood; new ones arrive with a pin
  tap. Paw prints cross-fade between picture colours and the two member tints.
- **Otter cameos.** HUD otter cheers on each finished line of 5 or more grains, dozes after 40 s without a
  stroke (never a prompt to hurry), and looks sympathetic for a moment on a slip under calm.
- Every sound has a visual twin; haptics never carry information; all motion respects `useCalmEffects()` and
  reduced motion (ripples become a static ring, the reveal a cross-fade, bounces are dropped).

---

## 9. Accessibility and settings

- **No drag required.** Every grain responds to a tap, the cursor pad gives 48 px controls for every action,
  and hardware keys work (arrows, Space, X, Z for undo, Shift+Z for redo).
- **Small grains.** The 12×12 board reaches 22–23 px grains at 360 px. Mitigations built in: axis lock,
  rubber-band strokes with a counter, the tinted active row and column, the line reader, undo that is always
  one tap away, and the cursor pad.
- **Text size.** Clue numbers in the gutters are sized for the grid and do not scale; the line reader does
  (up to 200%) and always shows the clues for the active row and column. All other text is ordinary UI text.
- **Colour.** Partner tints always come with a hatch direction and a corner dot; slips are rings and a wavy
  line, never a colour change alone; clue greying is paired with a tick for finished lines; editor inks are
  sea tokens with glyphs. Pictures are colour art by nature; every picture has its title as a text label.
- **Screen readers.** The board container is focusable with a label such as "Picture logic grid, 8 by 8, 23
  of 31 grains traced". With the cursor pad or keys, a polite live region announces the cursor grain: "Row
  3, column E, empty. Row clue 2 1. Column clue 4." Clue headers are buttons labelled "Row 3, clue 2 1,
  finished". Tiles, sheets and toolbars are real buttons with labels.
- **Reduced motion and calm effects** as in section 8.
- **Handedness.** The mirror-bar setting swaps the tool toggle and the undo cluster.
- **Never timed, except by choice.** Only Tide Pattern has a clock, and it stops whenever the board is
  covered.
- **Settings** (pause sheet, section 5.5): auto-pebble, line reader, cursor pad, mirror tool bar, show who
  traced what. Sound, haptics and reduced motion come from the device preferences through `@/core/fx`.
- **Copy** is gender-neutral, PG, and never comments on speed, slips or who did more.

---

## 10. Acceptance checklist

1. `solveLine` matches brute-force enumeration for every clue of every line length 1–8 with random known
   grains, and returns `null` exactly when no arrangement fits.
2. Every bundled Sketchbook picture passes all six content rules; the test fails loudly, naming the picture
   and its unresolved grains, if one does not. All 120 exist in ten pages of twelve.
3. `generatePattern` returns a symmetric, shape-checked, line-solvable 10×10 with 3–9 rounds for 2,000
   consecutive seeds, is deterministic for a given seed, and never hits the fallback in that sample.
4. In solo play a drag locks to a row or column, rubber-bands both ways, shows the grain count, changes only
   grains in the first grain's state, and commits on release; undo and redo restore exactly.
5. Clue numbers fade per the rules in 4.4; a finished line gets its tick; auto-pebble fills the rest of a
   finished line and is undone together with the stroke that caused it.
6. Calm shows a ripple on a slip immediately and offers Sniff, which names a line and never a grain;
   rolling offers Tide check; choppy shows neither. Changing comfort mid-puzzle takes effect at once.
7. Solving a Sketchbook picture plays the colour reveal, shows the title, writes my solve document, grants
   the first-run Shells once per day, and the tile and gallery show it. My partner's Sketchbook shows an
   avatar dot on that tile, not the picture.
8. Closing and reopening the app mid-puzzle restores my grid; my partner cannot see my work documents.
9. **Two phones, shared grid.** A opens "Sketch it together" on a picture; B gets the notification and sees
   the board in the lobby. With both on the board, each sees the other's cursor and stroke ghost; a stroke by
   A appears on B within about a second with A's tint and hatch. A and B stroke different rows at the same
   moment and both strokes survive. B's undo does not remove a grain A changed afterwards.
10. **Two phones, completion.** When the last grain is placed both phones play the reveal; each
    partner gets the `coop.win` Shells once and the couple gets one Pearl at most; the picture appears in the gallery as "together" with working paw prints; the board
    leaves the open list on both phones.
11. **Two phones, offline merge.** A goes offline, traces three grains, B traces others; when A reconnects
    both grids are identical and contain every stroke.
12. **Two phones, gift.** A paints a picture; the badge reports fair or stuck within a quarter second. With
    the 4.7 boat drawn, the repair sheet offers the listed fixes and applying one makes the badge fair. A
    adds a title and note and sends; B sees a wrapped gift with no title, note or picture anywhere (including
    the feed and gallery); A's draft was never visible to B. B solves it and sees A's colours, title and
    note; A gets the "uncovered" notification; the gift is in both galleries; the feed has one post.
13. The gift's title and note do not appear in readable form in the gift document before it is solved, and
    `unwrapPayload` with the right mask returns exactly what was wrapped.
14. Tide Pattern: the clues stay covered until the first tap and whenever the clock is stopped; backgrounding
    the app pauses the clock and loses nothing; solving submits a `pattern10` run in milliseconds with the
    comfort recorded; "Dip again" starts a new pattern within 300 ms.
15. `?daily=<raftDay>` and `?challenge=<id>` open Tide Pattern on the kit's seed, and both phones get the
    identical puzzle for the same seed; the kit's sealed reveal shows both times.
16. Half the Clues (when built): each phone shows only its own axis; a ping sent by A bounces on B's board
    within a second; greying and Sniff ignore the hidden axis; the reveal shows both.
17. Unpaired Raft: Sketchbook and Tide Pattern work; two-player entry points show `PartnerGate`; no errors.
18. At 360 px wide, in both themes, a 12×12 board with a five-run clue fits without horizontal scroll, the
    tool bar sits in the thumb zone, and every control outside the grid is at least 44 px.
19. No console errors, no network requests other than `/api`, nothing written outside
    `arcade-sand-sketches.*` and the kit's own collections; `node scripts/check.mjs arcade-sand-sketches`
    and `node scripts/play.mjs arcade-sand-sketches` pass.

---

## 11. Build notes

### 11.1 Size and order

Size L, at the top of the band: roughly 2,600–3,000 lines of code and tests, plus about 1,300 lines of
picture data. Build in this order; stop cleanly after any step and list what is missing in `README.md`:

1. Pure logic with tests: clues, solver, strokes, clue marks, slips and Sniff, merge, wrap, validate and
   repair, pattern generator.
2. `<SketchBoard>` and solo play on the first two pages (write those 24 pictures first).
3. Tide Pattern with `submitRun`, daily and challenge links.
4. Shared boards: document, strokes, completion settle, then the live channel.
5. Gifts: editor, validator badge, repair sheet, wrap, receive, reveal.
6. Gallery, lobby extras, `useSettle`, rewards, notifications, feed, stats.
7. The remaining eight pages of pictures (whole pages at a time; a page is shipped only when all twelve of
   its pictures pass the test).
8. Half the Clues.

### 11.2 Suggested files

```
src/features/arcade-sand-sketches/
  feature.ts            manifest: id, title 'Sand Sketches', tagline 'Picture logic in the sand, for two', icon '🏖️'
  App.tsx               routes, deep-link redirects, mounts useSettle()
  README.md, e2e.play.mjs
  logic/constants.ts
  logic/clues.ts        runsOf, cluesOf, maskOfArt, isSolved
  logic/solver.ts       solveLine, solveGrid, gradeOf
  logic/play.ts         strokeTarget, lockAxis, strokeCells, applyStroke, autoPebble, undo/redo helpers
  logic/marks.ts        clueMarks, slipsOf, sniff
  logic/shared.ts       cellKey, applyCellPatch, strokePatch, undoPatch, toGrid, seatOf, doneBoard
  logic/validate.ts     validatePicture, suggestRepairs
  logic/pattern.ts      orbit, generatePattern, patternColours
  logic/wrap.ts         wrapPayload, unwrapPayload
  logic/layout.ts       board layout from size, clues and container
  logic/*.test.ts       next to each file
  data/store.ts         collection names and ids, hooks (useWork, useBoard, useGifts, useGallery), writes, useSettle
  data/live.ts          channel send/receive, presence, throttling
  content/pack/index.ts, content/pack/<pageId>.ts (10 files), content/pack.test.ts
  content/prompts.ts, content/fallbackPatterns.ts, content/copy.ts
  render/palette.ts     picture pigments and papers (the only raw colours in the module)
  render/cells.ts       groove, pebble, given, ripple, tint and hatch drawing
  render/Thumb.tsx      coloured thumbnail from art, inks or a packed mask
  board/SketchBoard.tsx, board/ClueGutter.tsx, board/ToolBar.tsx, board/LineReader.tsx, board/CursorPad.tsx,
  board/Reveal.tsx, board/PingPopover.tsx
  screens/Lobby.tsx, ShoreStrip.tsx, OnTheShore.tsx
  screens/PackScreen.tsx, PictureSheet.tsx, PlayScreen.tsx
  screens/TogetherScreen.tsx, BoardScreen.tsx
  screens/DrawScreen.tsx, RepairSheet.tsx, WrapScreen.tsx, GiftScreen.tsx
  screens/PatternScreen.tsx
  screens/GalleryScreen.tsx, GalleryItem.tsx
```

Kit types are imported only from `@/kits/arcade-kit` and `@/kits/arcade-board-kit`. No other feature is
imported.

### 11.3 Pure-logic units that need unit tests

- **Clue derivation**: `runsOf` on empty, full, single and alternating lines; `cluesOf` on the Heart example
  (exact arrays from 4.1); `isSolved` true for the mask, false one grain off, unaffected by pebbles.
- **Line solver**: the brute-force comparison of checklist item 1; hand cases: a clue equal to the line
  length fills it; `[]` empties it; `[3]` in 5 fixes only the middle grain; a known traced grain at an edge
  completes its run and pebbles the neighbour; contradiction returns `null`.
- **Propagation**: Heart solves in 4 rounds; the 4.7 boat is `stuck` with exactly the four listed unknowns;
  givens are respected; a grid with conflicting givens returns `contradiction`; result is independent of the
  order lines are visited within a round.
- **Strokes**: the target table (2 tools × 3 start states); axis lock including the exact diagonal tie
  (`row`); clamping outside the grid; same-state rule over mixed lines; givens untouched; commit against a
  grid that changed during the drag; auto-pebble on and off; undo and redo with the "only if still `after`"
  rule.
- **Clue marks**: greying from the left, from the right, both; stop at the first sand grain; mismatched run
  stops greying; `lineDone` with and without pebbles; `lineOff`; the `[]` clue.
- **Slips and Sniff**: slips for both kinds; Sniff picks the line with the most decidable grains with the
  documented tie-breaks; reports slips first; on a slip-free partial grid of a bundled picture always finds a
  line unless solved; axis-restricted Sniff can return "nothing certain".
- **Merge of simultaneous grid edits**: `applyCellPatch` commutes for disjoint grains; same-grain patches
  resolve to the later one for that grain only; `null` removes; `strokePatch` followed by `applyCellPatch`
  equals `applyStroke` on the state grid; `undoPatch` skips grains changed by the other seat; `toGrid`
  round-trips states and owners; `doneBoard` packs `final` and `by` correctly.
- **Repair suggestions**: the boat returns the three flips of 4.7 in order and the single given; every
  returned flip really makes the picture line-solvable; the givens fix solves and is minimal under pruning
  (removing any one given leaves it stuck); more than 8 givens returns `null`; `thin` and `full` verdicts.
- **Pattern generator always solvable**: checklist item 3; plus each symmetry really holds for its `sym`,
  the traced count and flat-line limits hold, `clues` equals `cluesOf(mask)`, and the six fallback patterns
  pass the same checks.
- **Wrap**: round trip for ASCII, accented text and emoji; a wrong mask returns `null` or a different
  payload, never throws; output contains none of the title's or note's words.
- **Layout**: no size and clue combination produces a grain under 22 px at 360 px wide or overflows the
  width.
- **Content**: `content/pack.test.ts` as in 6.1.

**Dev-only test seam** for `e2e.play.mjs`: when `import.meta.env.DEV`, the play, board, gift and pattern
screens register `window.__ss = { fill(opts?: { leave?: number }): Promise<void>, peek(): { solved: boolean;
traced: number; total: number } }`, and the editor registers `window.__ss.draw(art: string[]): void`. `fill`
applies the mask row by row through the same `onStroke` path a finger uses, optionally leaving the last
`leave` grains for a real tap. It is not present in production builds.

### 11.4 Bindings to the kits and platform (checked)

1. **Sketchbook, shared-board and gift solves are not catalog variants**, so they do not go through
   `submitRun` or `<ResultsScreen>`; the reveal and outro replace them and rewards go through
   `rewardMoment`. Only `pattern10` uses `submitRun`. This is the one deliberate departure from module
   contract rule 1.
2. `db.merge` applies JSON merge patch semantics to nested objects exactly as PLATFORM section 7 states
   (nested keys merge, `null` removes a key), both optimistically and on the server, and queued offline
   patches are applied in order on reconnect. The whole shared-grid design rests on this.
3. To make `db.update(coll, id, fn)` write nothing, throw a private marker error inside `fn` and catch it outside
   (`updateIf` in `data/store.ts`). The caller then knows whether its own call made the change.
4. `useSpace().members` has a stable order for the life of the Raft (used for seats). If it does not, sort
   by `joinedAt`, then `id`.
5. `packCells` / `unpackCells` round-trip exactly for 1, 2 and 3 bits per cell.
6. `drawSandCell` gives a usable dry-sand base; grooves, pebbles, tints and ripples are drawn by this module.
   If the kit's sand cell does not suit a paint surface, draw the base here too.
7. `rng(seed).fork(label).int(min, max)` is inclusive at both ends and identical on every device. If the
   platform RNG differs, wrap it once in `logic/pattern.ts`; the draw order in 4.8 is what matters.
8. `rewardMoment('run.first-of-day')` de-duplicates per game per day inside the kit. `gift.solved` and `coop.win` pay
   only the member whose phone calls them (section 7).
9. `notify.clear(key)` clears an inbox item for the Raft whichever partner calls it.
10. `<ArcadeShell>` covers the playfield while paused and reports visibility pauses through
    `onPausedChange`, so the Tide Pattern cover can follow it.
11. Launch parameters come from `useArcadeLaunch`; this module never touches `window.location`.
12. Semantic token colours for canvas drawing come from `useThemeColors` in `@/core/gamekit`. Picture pigments and papers in `render/palette.ts` are fixed art
    colours, the same in both themes, drawn only inside picture tiles and reveals.

Requests for other owners (file under `docs/requests/` when building, per PLATFORM rule 1):

- `arcade-kit` owner: the `saved` prop of `docs/requests/arcade-sand-sketches--shell-saved-play.md`. Pass it on the
  Sketchbook, shared-board and gift screens once it exists.

The `pattern10` catalog row exists (180 s, par 420 s to 90 s). Attempts are saved, so give each Tide Pattern work document
a `runId` when it starts and pass it to `submitRun`: a repeat after a crash then counts once.

### 11.5 Risks

- **Touch accuracy on 12×12.** The main product risk. The rubber-band stroke, counter, line tint, line
  reader and cursor pad are the answer; prototype the board on a real 360 px phone before anything else in
  step 2. If 12×12 still feels cramped, ship 12×12 pictures with clue rows capped at four runs.
- **Drawing 120 valid pictures.** Budget real time: about one in three first drafts fails the solver (four
  of the fifteen drafted for this spec did). The test's repair hints make fixes quick. Ship whole pages only.
- **Merge semantics.** If nested merge patches do not behave as assumed, fall back to one field per grain at
  the top level of the document (`c00` … `c3z`); nothing else changes.
- **Kit changes.** All kit contact goes through `data/store.ts`, `screens/PatternScreen.tsx` and
  `render/cells.ts`, so a renamed export changes a handful of lines.
- **Offline completion.** Reveal from derived state, settle later, reopen gracefully (4.9). Do not gate the
  reveal on the network.
- **Canvas plus DOM alignment.** Gutters are DOM, grains are canvas; compute one layout object and position
  both from it, and re-run it on resize and font load.
- **Repair cost on slow phones.** Up to a few hundred solver calls; keep it sliced and off the edit path.

### 11.6 v1 versus later

**v1 — must have:** line solver and validator; `<SketchBoard>` with strokes, undo, clue greying and comfort
levels; the Sketchbook with all ten pages; shared boards with grain-level merge, cursors and completion;
gifts with the fairness badge, repair, wrapping and reveal; the gallery; Tide Pattern for free play, the
Daily Dip and blind challenges; all rewards, notifications, feed posts and stats listed for these; the
line reader and cursor pad.

**v1 — next (specified above; build in the same session if time allows, in this order):** Half the Clues
with pings; pings on ordinary shared boards; the gift reply line; the Mirror tool and pinned prompts in the
editor; a small home-screen `Widget` ("A sketch from Sam is waiting").

**Later:**

- 15×15 pictures with pinch zoom and a magnifier.
- Multi-colour puzzles (coloured clues), using the ink palette the editor already has.
- Async split-clue passes: each partner marks what their axis alone proves, then swaps.
- Gifts at 5×5 and 12×12; two-grain repair suggestions; a gentle third Sniff level that settles one grain.
- Keeping a Tide Pattern in the gallery with a name of your own.
- Uncovered pictures as stickers for the Cove and for chat.
- Seasonal extra pages for the Sketchbook.

---

## 12. Changes

Corrections made after the kits landed; check these against code already written.

1. **Both partners are paid (7, acceptance 10)** for a shared board and for a gift, each by their own phone. `data/settle.ts`
   already does this; keep it.
2. **`final` means finished (4.9)**, and half-made board documents are ignored. Already coded.
3. **Tide Pattern (3, 3.10, 5.2)** is not built yet at the time of writing: launch through `useArcadeLaunch` and
   `<LaunchNotice>`, `context` on the shell, `runId` in the work document, and sealed challenges only, from the module's
   own button with `canChallenge={false}`.
4. **`db.update` that writes nothing (4.9, 11.4)** throws a marker error. Returning `undefined` **deletes the document**:
   as first written, the losing phone would have deleted the finished picture. `data/store.ts` already has it right.
