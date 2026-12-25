# `us-board` — Drift Board

Feature · size **L** · priority 1 · depends on `us-common-kit` (plus `@/core/*`, `@dnd-kit/core`, `idb-keyval`).
Binding context: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/us/_overview.md`, `docs/specs/us/us-common-kit.md`.
Where this spec names a kit or platform signature, the owner's `index.ts` / `docs/api/*.md` wins; keep the
behaviour, rename to match.

Manifest: `id: 'us-board'`, `title: 'Drift Board'`, `tagline: 'Doodles, notes and photos, pinned for each other'`,
`icon: '📌'`, `order: 16`, `needsPartner: false`, `widget: () => import('./Widget')`, keywords
`['doodle', 'draw', 'note', 'sticky', 'photo', 'pinboard', 'fridge', 'sketch']`, `shelf: 'creative'`,
`models: ['shared-state', 'realtime']`, `minutes: [1, 10]`, `soloPlay: 'full'`, `offlineSolo: true`, tags
`['drawing', 'photos']`, `quickActions` "Pin a note" (`/f/us-board/note/new`) and "Doodle note"
(`/f/us-board/gift`), description "The fridge door of your raft. Pin a note, a photo or a wobbly drawing, or draw
on the same page together."

---

## 1. Summary and fantasy

The Drift Board is the fridge door of the Raft: a tall plank of driftwood where the two of you pin sticky notes,
doodles and photos for each other. It asks almost nothing (a scribble takes five seconds) and gives back the
warmest thing a couples app can give: opening it and finding that your partner left something there for you.

When both of you are on the same doodle your strokes appear on each other's paper as you draw; when you are
not, the doodle simply collects layers, one visit at a time. When the board gets crowded either of you can let
the tide take it: everything drifts to an archive, the board is clean again, and nothing is ever lost.

---

## 2. Modes and two-player model

Model: **one shared canvas of independent documents.** Every pinned thing is its own document and every pen
stroke is its own document, so two people can rearrange and draw at the same moment and no write ever replaces
another person's work. Realtime is an extra layer of liveliness on top; all durable state is in documents.

| Part | Both here | Partner away (offline, busy, asleep) | Me offline |
|---|---|---|---|
| Board | A pin, move, resize or unpin by one partner shows on the other phone within about a second. The partner's avatar glows in the header while they are on the board. | Everything I pin waits as a gift: next time they open the board it wiggles once and carries a "new" dot until they have looked at it. One coalesced inbox line per burst. | Notes, doodles, moves, resizes and unpins all work (optimistic, queued, `SyncWave` on the item). Photos need a connection to upload. |
| Doodle pad | Each stroke lands on the other phone when the pen lifts. With the live layer on (4.9) the stroke is visible while it is being drawn and the partner's pen tip is shown. | Draw alone; they find the new ink later and can add their own layer. | Strokes commit locally and sync later; they slot into the doodle by the time they were drawn. |
| Doodle note | The partner's board shows a wrapped card in "Drifted in for you" within about a second. | Same card, waiting at the top of their board for whenever they surface. | Sending queues; the note goes out on reconnect. |
| Wash the board | The tide animation plays on both phones; both get "Bring it back" for 24 hours. | They open a clean board with one line telling them who let the tide in and a link to what drifted off. | Not available (it is one atomic server write); the button says so. |
| Daily prompt (later) | Both draw; the two drawings open side by side. | Draw yours; theirs joins it when they do. It opens by itself the next day. | Works; pairs up on sync. |

Not paired yet (`usePartner() === null`): the whole board works for one person; the empty-state line reads
"They'll find these when they climb aboard." The **Doodle note** tile renders `PartnerGate`. No notifications
are sent and nothing is marked "new".

Never shown to either partner: whether or when a pin, gift or doodle was seen or opened; "last on the board";
how long anything has gone unlooked-at. "New" dots are per person and stored where the other cannot read them.
Presence is shown only positively (a glow while they are here) and is switched off entirely while someone is
drawing a doodle note, because that is a surprise.

### Two-phone timeline for the core loop

| Step | Phone A (Ari) | Phone B (Sam) |
|---|---|---|
| 1 | **＋ → Note**, types "Soup's in the fridge", picks Coral, **Pin it**. The note drops onto the board with a small bounce. | (elsewhere) inbox line "Ari pinned a note". |
| 2 | — | Opens the board: the note wiggles once and shows a coral "new" dot; after 1.5 s in view the dot fades. |
| 3 | **＋ → Doodle**, draws a bowl. | The doodle card appears with a pencil badge, "Ari is drawing here". Sam taps **Join**. |
| 4 | Sam's strokes appear on Ari's paper as they are drawn, with Sam's pen tip and tiny otter. | Draws steam over the bowl. Both phones: Pearl burst, "You drew together". |
| 5 | Later: **＋ → Doodle note**, draws a heart, **Send to Sam**. | Top of the board: "Drifted in for you", a wrapped card. Tap: the kelp ribbon unties, the doodle opens. |
| 6 | Weeks later: **⋯ → Let the tide take it**, confirms. A wave sweeps the board clean. | The same wave plays; toast "Ari let the tide take the board" with **Bring it back**. |

---

## 3. Screens and flows

Routes (all under `/f/us-board`). Every route restores from the URL after a reload.

| Route | Screen |
|---|---|
| `/` | Board (3.1) |
| `/list` | List view of the same items (3.2) |
| `/note/new` | Note editor (3.4) |
| `/note/:id` · `/doodle/:id` · `/photo/:id` · `/sticker/:id` | Board (or the wash page, if the item was washed) with that item's viewer open (3.5). These are the `UsRef` routes. |
| `/doodle/:id/draw` | Doodle pad on a shared doodle (3.6) |
| `/gift` | Doodle pad in doodle-note mode (3.7) |
| `/archive` | Archive: washed boards and recently unpinned (3.9) |
| `/wash/:id` | One washed board (3.9) |
| `/prompt` | Daily doodle prompt (later; 4.13) |

Unknown paths and unknown kinds redirect to `/`. An item id that does not exist or was purged: toast "That one
has drifted away for good" and redirect to `/`.

### 3.1 Board (`/`)

Purpose: see everything pinned, find what is new, rearrange, add.

Layout: `Screen title="Drift Board" scroll={false} padded={false}`; the board owns its scroll container.

- **Header actions:** the partner's `Avatar` (24 px) with a "here now" ring while `usePresence()` reports them on
  the board (no label otherwise, and no avatar when they are not here); a Board / List toggle `IconButton`
  ("Show as list"); a `Menu` (⋯): **Archive**, **Let the tide take it**, **Settings**.
- **Drifted in for you** (only while I have unopened doodle notes): a strip pinned under the header with up to
  three wrapped cards (kelp ribbon, tag "from {partner}") and "+n" if more. Tap one: 3.8.
- **The board:** a vertically scrolling surface drawn as driftwood planks (CSS gradients and one inline SVG
  grain pattern using `bg-surface-2`, `border-line`, `text-ink-3`; two rope loops at the top). Items are
  absolutely positioned elements. Each item is held by a small **sea-glass pin** in the pinner's member colour.
- **Items:**
  - *Note:* a square of one of six soft colours, real text sized to fit (4.3), slight tilt.
  - *Doodle:* a paper card (4:5) rendered from its strokes, optional caption strip underneath. While the partner
    is drawing in it: a pencil badge and the line "{partner} is drawing here".
  - *Photo:* an instant-print style card: cream frame, the photo, a wider bottom strip with the caption in
    `font-display` italic.
  - *Sticker:* a kit `Sticker`, no card.
  - Corner badges: a coral **new dot** (with the hidden text "new from {partner}"), a `SyncWave` while the item's
    document is pending, a small ribbon on doodle notes, and up to two reaction emoji (mine, the partner's).
- **Interactions:**
  - Tap an item → viewer (3.5).
  - Touch-drag on the board, including on an item, scrolls the board.
  - Long-press an item (220 ms; it lifts, scale 1.06, `shadow-pop`, `haptics.tap()`) → drag to move; near the
    top or bottom edge the board auto-scrolls. On drop the item stays **selected**.
  - Selected item: a round resize handle at its bottom-right corner (drag to resize), pinch with two fingers
    anywhere on the board to resize, and the **arrange bar** (3.3). Tap empty board or **Done** to deselect.
  - **＋** `Fab` (bottom right, above the safe area) → Add sheet.
  - **"n new ↓ / ↑" chip** (bottom centre) while new-to-me items exist outside the viewport; tap scrolls to the
    nearest one. Accessible name "{n} new pins from {partner}, jump to the next".
- **Add sheet** (bottom `Sheet`, five tiles, 2 columns): **Note** 📝, **Doodle** ✏️, **Photo** 📷, **Sticker** ✨,
  and, full width and tinted `bg-accent-soft`, **Doodle note for {partner}** 🎁 "Draw it and send it in one go".
  - *Photo* opens the system picker (`<input type="file" accept="image/*">`), then a sheet with the preview, a
    caption `TextField` (≤ 60 chars, optional) and **Pin it** (`loading` while uploading).
  - *Sticker* opens the kit's `StickerGrid`; choosing one pins it and closes.
  - *Doodle* creates the doodle item and opens `/doodle/:id/draw`.
- **Board full** (60 items): the four regular tiles are disabled with the line "The board is full. Unpin
  something, or let the tide take it." The doodle-note tile stays enabled (4.2). At 48 items a dismissible
  chip appears above the Fab: "Getting crowded. Let the tide take it?"

States:
- *Empty:* `EmptyState` over the planks, icon 📌, title "A clean board", body "Pin a note, a doodle or a photo.
  {partner} sees it next time they look." (unpaired: "They'll find these when they climb aboard."), actions
  **Pin a note** and **Doodle something**. Directly after a wash the title is "Fresh as low tide" with the
  link "See what drifted off" (→ `/wash/:id`).
- *Loading:* cached items render at once. Only when `useCollection` reports `loading` (milliseconds) show three
  `Skeleton` cards at fixed spots. Doodle cards show their cached thumbnail, or blank paper with a pencil glyph
  until their strokes have loaded.
- *Offline:* one quiet banner "Offline. Pins will sync when you're back." Nothing is disabled except the Photo
  tile's **Pin it** ("Photos need a connection. Yours stays here until you're back.") and the wash action.
- *Errors:* a failed photo upload keeps the sheet open with the toast "That photo didn't make it. Try again?".
  Rejected writes roll back and surface through the platform's global toast.

### 3.2 List view (`/list`)

The same items as a plain list, for screen readers, large text and anyone who prefers it. `Screen
title="Drift Board"` with the same header actions. Rows (`ListRow`), newest `freshAt` first: kind emoji, title
(note text, caption, "A doodle", "A photo", sticker label), subtitle "{name} · {formatDay(pinnedAt)}", a
"new" `Badge` when new to me, `SyncWave` when pending. Tap → viewer. Beside each row, as a sibling and never
inside it (a `ListRow` with `onClick` is a button), its `Menu`: **Bring to front**,
**Move to the top**, **Unpin**. The Fab and Add sheet are the same. Empty state as 3.1. Being listed here with
the row in view for 1.5 s marks an item seen exactly like the board does.

### 3.3 Arrange bar (button alternative to every drag)

A bar docked above the bottom safe area while an item is selected. All buttons are ≥ 44 px with text labels for
assistive tech: **← ↑ ↓ →** (nudge 40 board units; press and hold repeats every 120 ms), **Smaller** / **Bigger**
(width × 0.88 / × 1.12, clamped), **Tilt** (steps through 0°, 3°, 6°, −6°, −3°), **To front**, **Unpin**,
**Done**. With a hardware keyboard: arrow keys nudge, `+` / `-` resize, `Delete` unpins, `Escape` deselects.
The bar is also reachable without any long-press: viewer → **Arrange**.

### 3.4 Note editor (`/note/new`, and **Edit** on my own note)

`Screen title="New note"` (or "Edit note") with a sticky footer.

- A large square note (min(100% − 32 px, 340 px)) that *is* the `TextArea`: text is typed straight onto it and
  resizes by the same fit rule as on the board (4.3). Label "Your note". Limit 140 characters; a counter
  appears at 120. Placeholder rotates per open (6.3).
- Six colour swatches (radio group "Note colour"; each swatch has its name as label and a tick when chosen).
  The last colour I used is preselected.
- Footer: **Pin it** (primary; disabled while the trimmed text is empty) or **Save**. `useKeyboardInset()` keeps
  the footer above the keyboard.
- Back with unsaved text: `confirmDialog` "Leave this note unpinned?" **Keep writing** / **Leave**.
- At the item cap: the route shows the "board is full" line and no editor.

### 3.5 Item viewer (bottom `Sheet`, about 85% height)

Opened by tapping an item, by a deep link, or from the list.

- The item at full width: the note (text scales with the user's font size here), the doodle on its paper, the
  photo uncropped, or the sticker at 160 px.
- Line: "Pinned by {name} · {formatDay(pinnedAt)}"; for a doodle note "A doodle note from {name}"; for a doodle
  with ink from both, "Drawn by you two".
- Caption (doodles and photos): shown under the item; a pencil `IconButton` ("Edit caption") turns it into a
  `TextField` (≤ 60 chars). Either partner may edit; last save wins.
- `ReactionRow` and `ThreadButton` from the common kit on the item's ref (5.8).
- Actions: doodle → **Draw on it** (primary; "Join {partner}" while they are in it); my own note → **Edit**;
  **Arrange** (closes the sheet, selects the item, scrolls it into view); **Keep in Driftwood** (toggle, 7.4);
  `Menu` (⋯): **Share in Chat** (only if `canHandoff('us-chat', 'compose')`), **Unpin**; for a washed or
  unpinned item, **Pin back on the board** instead of Arrange and Unpin.
- Opening the viewer marks the item seen.
- Unpin: the sheet closes, toast "Unpinned" with **Undo** (6 s).

### 3.6 Doodle pad (`/doodle/:id/draw`)

Full-screen, no page scroll (`Screen scroll={false} padded={false}`, `touch-action: none` on the canvas).

- **Top bar:** **Done** (left; tick icon, label "Done drawing"); title "Doodle"; a partner chip while they are in
  the same doodle (`Avatar` + "drawing with you"); `Menu` (⋯): **Caption**, **Clear the page**,
  **Wave {partner} over** (the kit's `WaveButton` with `about` = this doodle; hidden while they are here),
  **Unpin this doodle**.
- **Paper:** a 4:5 sheet centred in the space between the bars: width = min(viewport width − 16 px, available
  height ÷ 1.25), `rounded-card`, `shadow-card`. Before the first stroke a faint hint sits on the paper:
  "Draw anything. {partner} will find it."
- **Tool bar** (bottom, thumb zone), two rows:
  1. **Undo**, **Redo**, three width dots (**Fine**, **Medium**, **Bold**; radio group "Line width"), **Eraser**
     (toggle).
  2. Six pen swatches, 44 px (radio group "Pen colour"). The chosen one is raised, ringed and ticked.
  Pen and width are remembered per person (`us-board.prefs`).
- **Room left:** from 270 live strokes a chip reads "{n} strokes of room left". At 300 drawing stops and a card
  over the tool bar says "This page is full. Undo a little, or start a fresh doodle." with **New doodle**.
- **States.** Loading: strokes render from the local cache at once. Offline: banner "Offline. Your ink will sync
  later."; nothing is disabled. If this doodle is washed or unpinned by the partner while I draw: banner "This
  doodle drifted to the archive. Keep drawing, or pin it back." with **Pin it back**.
- **Done:** commits and returns to the board scrolled to the doodle. A doodle I created in this visit with no
  strokes is removed silently.

### 3.7 Doodle note pad (`/gift`)

The same pad with these differences:

- Title "Doodle note for {partner}". Nothing reaches the partner until I send: strokes live in a local draft.
- Presence is hidden for the whole visit: `setPresence({ usBoard: null })`. The shell reports only "in Drift
  Board", never the sub-path, so do not call `setPresenceRoute` (the shell owns it).
- Above the tool bar: a one-line `TextField` "Add a few words (optional)" (≤ 60 chars) and the primary button
  **Send to {partner}**, disabled until there is at least one visible pen stroke.
- **Done** is replaced by **Close**. Closing with ink on the paper keeps the draft: the next visit to `/gift`
  opens it with a chip "Picked up where you left off" and **Start over**.
- After sending: my own otter does a small splash, toast "Sent. It's waiting at the top of {partner}'s board.",
  and I land on the board, where the doodle sits in the top band with its ribbon.

### 3.8 Opening a doodle note (recipient)

Tap a wrapped card in "Drifted in for you" (or the wrapped item on the board, or the inbox deep link): the kelp
ribbon unties (600 ms), the card flips, the viewer opens with the doodle and the line "A doodle note from
{partner}". The item is now seen for me. Closing the viewer scrolls the board to the doodle, which wiggles
once. From then on it is an ordinary doodle that either of us can draw on. The sender is never shown whether
or when this happened.

### 3.9 Archive (`/archive`) and washed board (`/wash/:id`)

**Archive** (`Screen title="Archive"`):
- *Washed boards*, newest first. Each row: a miniature of the board as it was (3 to 5 of its items drawn as tiny
  cards, tilted), the label ("3 – 25 Dec 2026"), "14 pins". Within 24 hours of the wash the row carries
  **Bring it back**.
- *Recently unpinned* (collapsible `Section`, 30 days): rows like the list view with **Pin back**.
- Empty: `EmptyState` icon 🌊, title "Nothing has drifted off yet", body "When the board gets crowded, let the
  tide take it. Everything lands here."

**Washed board** (`Screen title={label}` with subtitle "Taken by the tide · {formatDay(at)}"):
- The board exactly as it was, at the same layout, read-only: no dragging, no arrange bar. Tap an item → viewer
  with **Pin back on the board**.
- Footer within 24 hours: **Bring the whole board back** (primary) and a `Countdown` "for another {h} h".
  Afterwards the footer is the line "Single pins can still go back on the board. Open one to pin it back."

### 3.10 Letting the tide take the board

**⋯ → Let the tide take it** → `confirmDialog`: title "Let the tide take the board?", body "All {n} pins drift
to the archive and the board starts fresh. You can bring it back for 24 hours, and single pins any time.",
**Let it go** / **Not yet**. On confirm: the wave animation (8), then the empty board, and a toast "The tide
took it" with **Bring it back**. Disabled with a helper line when the board is empty ("Nothing to wash yet") or
I am offline ("The tide needs a connection").

### 3.11 Settings (sheet) and Widget

Settings: **Toolbar side** (segmented: Right-handed / Left-handed; mirrors the pad's undo and eraser cluster),
**Line smoothing** (segmented: Off / Gentle / Strong; 4.6), **Show today's doodle prompt** (switch; later). All
per person, saved on change.

Widget (`Widget.tsx`, light: reads `us-board.items` only, never stroke collections): the newest item that is
new to me, as a mini card (note text, photo thumbnail, or the doodle's cached thumbnail, else a pencil glyph)
with "From {partner}"; otherwise my newest pin with "On the board"; otherwise "Pin something for {partner}".
Tapping opens the item's route or `/`.

---

## 4. Rules and mechanics

All timestamps are `now()`; "today" is `day.today()`; random choices use `rng(seed)` from the game kit with the
seed stated, so layout and tilt are reproducible in tests.

### 4.1 Board geometry

- **Board units.** The board is always 1,000 units wide; `scale = containerWidthPx / 1000`. Item positions and
  sizes are stored in units, so both phones show the same arrangement whatever their width.
- **Item box.** `x, y` are the centre; `w` is the width; the height follows from the kind:

  | Kind | Default `w` | Min | Max | Height | Tilt at creation |
  |---|---|---|---|---|---|
  | note | 340 | 220 | 640 | `w` | −4° … +4° |
  | doodle | 400 | 240 | 800 | `1.25 w`, plus `0.14 w` when it has a caption | −3° … +3° |
  | doodle note | 460 | 240 | 800 | as doodle | −3° … +3° |
  | photo | 400 | 240 | 800 | `0.05 w` frame + image + `0.20 w` strip; image height = `0.9 w ÷ a` with `a = clamp(pw / ph, 0.8, 1.25)` (`object-fit: cover`) | −5° … +5° |
  | sticker | 180 | 110 | 420 | `w` | −10° … +10° |

  Tilt is `rng(itemId).int(lo, hi)` in whole degrees.
- **Clamps.** `x ∈ [80, 920]`, `y ∈ [80, H − 80]`: a pin can hang over an edge but can never be lost.
- **Board height.** `H = clamp(max(2400, maxBottom + 600), 2400, 9000)` where `maxBottom = max(y + h / 2)` over
  the items on the board. While dragging at the bottom edge the board grows locally in steps of 500 up to
  9,000; the growth persists through the dropped item's `y`.
- **Stacking.** Items paint in ascending `z`. `z = now()` when pinned, on drop after a move, and on **To front**.
- **Placement** (`findSpot`): target point = for a doodle note `(500, 60 + h / 2)`; otherwise the centre of the
  pinner's viewport, `(500, (scrollTop + 0.4 × viewportHeight) / scale)`. Candidates, in order: the target
  jittered by `rng(itemId)` (x ± 140, y ± 60), then twelve points on two rings around it (radius 190 and 380,
  every 60°, starting angle from the rng). Clamp each. Take the first whose centre is ≥ 150 units from every
  other board item's centre; if none qualifies take the candidate with the largest minimum distance.
- **Move.** On drop: `db.merge(items, id, { x, y, z: now() })` with the clamped centre. Resize: `{ w }`.
  Tilt: `{ rot }`. Arrange-bar nudges apply locally at once and are written 400 ms after the last press, or on
  **Done**. Moves, resizes and tilts never change `freshAt` and never notify.
- **Resize handle.** `w' = clamp(w0 × d1 / d0, min, max)` where `d` is the distance from the item's centre to
  the pointer at drag start and now. Pinch: `w' = clamp(w0 × pinch.scale, min, max)`.
- **Auto-scroll while dragging.** Within 72 px of the scroll container's top or bottom edge: scroll at a speed
  proportional to depth, up to 900 px/s.
- **Two people at once.** Different items never conflict. The same item: fields merge independently (one moves,
  one resizes: both hold); the same field: last write wins. While I am dragging or have an item selected with
  unsent nudges, incoming remote values for that item's `x, y, w, rot` are ignored until my write goes out.

### 4.2 Items

- **Cap.** At most 60 items on the board (`!deletedAt && !washId && !off`). Regular pins are refused at 60;
  doodle notes are accepted up to 65 so a gift never bounces. At most 20 photos; the twenty-first is refused
  with "Twenty photos is this board's limit. Unpin one, or let the tide take it."
- **Who may do what.** Either partner may move, resize, tilt, bring to front, caption, react to, comment on and
  unpin any item, and draw on any doodle. Only a note's author edits its text and colour.
- **Unpin** = soft delete: `{ deletedAt: now(), deletedBy: me }`. Undo and **Pin back** clear both fields
  (`null`) and, if the old spot is now within 150 units of another item's centre, re-place with `findSpot`.
  Unpinned items stay in "Recently unpinned" for 30 days, then are purged (4.12).
- **Freshness.** `freshAt` / `freshBy` record the last *content* change: pin, note text or colour edit, caption
  edit, new ink, pin back. They drive "new" dots (4.4) and nothing else.
- **Photos.** `blobs.upload(file, { maxEdge: 1600 })` first, then the item document with `blob`, `pw`, `ph`.
  If the upload rejects, no item is written. `rate_limited` → "That's a lot of photos for one day. Try again
  tomorrow."; `too_large` → "That photo is too big to pin, or your photo space is full."; anything else → the
  toast in 3.1.
- **Stickers.** `{ kind: 'sticker', sticker: id }` with an id from the kit's `STICKERS`. Unknown ids render the
  kit's fallback glyph.

### 4.3 Note text fit

The note's font size is a fraction of its width, chosen by trimmed length `n`, with line-height 1.2, padding
`0.08 w`, centred, `overflow: hidden`:

| `n` | font size |
|---|---|
| ≤ 20 | `0.170 w` |
| 21 – 50 | `0.120 w` |
| 51 – 90 | `0.095 w` |
| 91 – 140 | `0.078 w` |

Text is real DOM text (`<p>`), selectable in the viewer, never drawn to a canvas. Line breaks typed by the
author are kept (at most 6; extra ones collapse to spaces). Colours are semantic tokens (6.1); text is `text-ink`.

### 4.4 "New" dots and the wiggle

An item is **new to me** when `freshBy !== me.id`, `freshAt > seen.upTo` and `freshAt > (seen.at[id] ?? 0)`,
where `seen` is my per-person synced setting `us-board.seen = { upTo: number, at: Record<itemId, number> }`
(default `{ upTo: 0, at: {} }`). Washed, unpinned and `off` items are never new.

- **Wiggle.** The first time in a session a new-to-me item is ≥ 60% inside the viewport it wiggles once
  (±5°, two swings, 450 ms). An item that arrives live while the board is open drops in (8) and then wiggles.
- **Seen.** An item becomes seen when it has been ≥ 60% inside the viewport for 1,500 ms without a break, when
  its viewer opens, or when I draw on it. `markSeen(seen, items, id)`:
  1. `at[id] = item.freshAt`.
  2. `upTo = max(upTo, now() − 30 days)`, but never past an item still new to me: with `m` = the smallest
     `freshAt` among those, `upTo = max(old upTo, min(now() − 30 days, m − 1))`.
  3. Remove every `at` entry whose item is missing or has `freshAt ≤ upTo`.
  `upTo` never jumps to the newest pin: something drawn offline yesterday and synced today carries yesterday's
  `freshAt`, and it must still arrive as new (and a doodle note still wrapped).
  The setting is written at most once every 2 s (trailing).
- **Doodle notes** that are new to me render wrapped (on the board and in the strip) so scrolling past does not
  open the present. A wrapped item is seen only by opening it (3.8), not by being in view.
- The dot fades over 400 ms when the item becomes seen. There is no unread number on the board; the hub tile's
  badge is the platform's, driven by the inbox line.

### 4.5 The doodle sheet and pens

- Logical paper: 1,000 × 1,250 units, origin top left. All stroke coordinates are in these units.
- Pens: six fixed pigments (6.2). Widths: **Fine 6**, **Medium 14**, **Bold 30** units. Eraser widths: 18, 42, 90.
- The eraser is a stroke painted in the paper colour. It hides whatever lies under it, either person's ink,
  and like any stroke it can be undone by whoever made it, which brings the hidden ink back. Erasing is
  therefore never destructive.
- Rendering a stroke: `lineCap` and `lineJoin` round. One point: a filled circle of the stroke's width. Two
  points: a line. More: `moveTo(p0)`, then for each interior point `quadraticCurveTo(p[i], mid(p[i], p[i+1]))`,
  then `lineTo(last)`.
- In Night Cove the paper and photo cards get `filter: brightness(0.9)`; pigments are not theme tokens, because
  a drawing is content and must look the same on both phones (the one sanctioned exception to "tokens only",
  confined to `inks.ts`).

### 4.6 Capturing and committing a stroke

1. **Input.** Pointer events on the canvas; only the first pointer that goes down draws, others are ignored
   until it lifts (palm safety). Use `getCoalescedEvents()` where available. Convert to paper units and clamp
   to the sheet. Drop a sample closer than 2 units to the last kept one. A press with no movement is a dot.
2. **Smoothing while drawing** (setting; default Gentle): each kept point is `lerp(previous, raw, k)` with
   `k` = 1 (Off), 0.6 (Gentle), 0.35 (Strong).
3. **Raw cap.** At 4,000 kept points the stroke commits and a new one starts from its last point without the
   pen lifting.
4. **On lift: simplify** with Ramer–Douglas–Peucker, `ε = 1.5` units. While the result has more than 200
   points multiply `ε` by 1.6 and repeat (at most 8 rounds); if still over, keep 200 evenly spaced points
   including the first and last.
5. **Encode.** `q = round(v × 3)` per coordinate (so `x` ≤ 3,000 and `y` ≤ 3,750), each as two characters of the
   alphabet `A–Z a–z 0–9 - _` (value = 64 × first + second), `x` then `y`, points concatenated: 4 characters a
   point, at most 800 characters a stroke. Decoding returns `q / 3`.
   Vectors: `[(0,0)]` → `"AAAA"`; `[(1000,1250)]` → `"u46m"`; `[(500,625)]` → `"XcdT"`;
   `[(0,0),(1000,1250)]` → `"AAAAu46m"`.
6. **Commit.** `db.set('us-board.ink.' + doodleId, newId(), { by, at, pen, w, p })`: a plain optimistic write,
   offline-safe. A system-cancelled touch (`pointercancel`) discards the stroke instead.
7. **Item stamp.** After my first commit of a visit, then at most every 15 s, and on **Done**:
   `db.merge(items, doodleId, { freshAt: now(), freshBy: me.id })`.

### 4.7 The stroke list: order, cap, undo, redo, clear

Documents in a doodle's ink collection are pen strokes, eraser strokes and clear markers. `strokes.ts` derives
everything from the list sorted by id (ids are time-sortable and sort identically on both phones):

- `visible(docs)`: drop documents with `h: true`; find the last remaining clear marker; return the strokes
  after it. This is what is painted, in order.
- **Late arrivals.** A stroke drawn offline carries the id from when it was drawn, so on sync it slots into
  that place in the order: it reads as a layer underneath whatever was drawn after it.
- **Cap.** `visible(docs).length ≤ 300` (erasers count). The pad refuses new strokes at 300. If both phones
  push past it while racing or offline, nothing is dropped: the doodle simply holds a few more and both pads
  show "full". A second hard limit of 900 documents in the collection (including hidden and cleared ones)
  shows the same "full" card.
- **Undo** (mine only): the target is my newest non-hidden document at or after the last active clear marker
  (a clear marker of mine can itself be the target). `db.merge(coll, id, { h: true })`. Disabled when there is
  no target. It is derived from documents, so it works across visits and devices.
- **Redo:** an in-memory stack of ids I hid in this visit; `db.merge(coll, id, { h: null })`. Drawing a new
  stroke empties the stack and `db.del`s those hidden documents.
- **Clear the page:** `db.set(coll, newId(), { by, at, k: 'clear' })`. If any visible stroke is the partner's,
  first `confirmDialog`: "Clear the whole page? That clears {partner}'s ink too. Undo brings it all back."
  **Clear page** / **Keep drawing**. Otherwise no dialog, just the toast "Page cleared" with **Undo**.
- **Tidy on Done:** `db.del` my documents with `h: true` in this collection.

### 4.8 Drawing together (documents only; always on)

- **Who is where.** On the board: `setPresence({ usBoard: 'board' })`. In a pad: `setPresence({ usBoard: 'doodle:' +
  id })`. On leaving the feature, or in `/gift`: `setPresence({ usBoard: null })`. "Partner is here" means
  `usePresence().online && state.usBoard === 'doodle:' + id`.
- The pad subscribes to the ink collection; a partner stroke appears when its document arrives (within about a
  second of the pen lifting), painted straight onto the committed bitmap if its id is newer than everything
  painted, otherwise through a full repaint (4.10).
- **Pearl.** After every stroke that commits or arrives, each phone evaluates `bothDrewToday`: the doodle has at
  least one visible pen stroke (not an eraser) by each member whose `day.key(at)` equals `day.today()`. When it
  first turns true and `hasMoment('board.drew-together', today)` is false, call
  `moment('board.drew-together', { key: today, about: ref })`, then on a phone that is in the pad: `celebrate
  ('pearls')`, both otters high-paw in the top bar for 1.6 s, toast "You drew together". It does not have to be
  live: a layer each on the same local day counts. Once per Raft per day (the kit's key guarantees it).

### 4.9 Live layer (in-progress strokes and pen tip)

Build after everything in 4.8 works; the feature is complete without it.

Channel `us-board.live`, used only while the partner is in the same doodle. Messages (best-effort, ≪ 16 KB):

```ts
type LiveMsg =
  | { t: 's'; d: string; sid: string; pen: PenId | 'eraser'; w: 1 | 2 | 3; p: string }  // points added since last send
  | { t: 'e'; d: string; sid: string; id: string }                                      // committed as document `id`
  | { t: 'x'; d: string; sid: string };                                                 // cancelled or undone before commit
```

- **Sender.** `sid` is 6 random base-36 characters per stroke. While the pen is down, every 60 ms send the kept
  points gathered since the last send (same encoding, at most 64 points a message; `pen` and `w` are repeated
  in every message so a dropped first message does not matter). On commit send `e` with the document id
  (generated before the `db.set`). On cancel send `x`.
- **Receiver.** Keep `remote: Map<sid, { pen, w, pts }>` for messages whose `d` is the open doodle; paint these
  on the live layer above the committed bitmap. On `e`, hold the preview until a document with that id is in
  the collection, then paint it into the bitmap and drop the preview in the same frame (no flicker). Drop a
  preview on `x`, when its document does not arrive within 5 s of `e`, or 4 s after its last `s`.
- **Pen tip.** At the last received point of an active remote stroke: a 10-unit ring in the partner's member
  colour plus their 20 px `Avatar` offset up and to the right. It fades over 1.2 s after `e` or `x`.
- Nothing here is stored. If either phone drops, 4.8 carries on unchanged.

### 4.10 Painting and performance

- Two canvases stacked: **committed** (every visible stroke) and **live** (my in-progress stroke, remote
  previews, pen tips). Backing store = CSS size × `min(devicePixelRatio, 2)`.
- Committed: append-only fast path (a stroke newer than all painted ones is drawn on top, O(1)); anything else
  (undo, redo, clear, a late stroke that sorts earlier) marks it dirty and it is repainted from `visible()`
  once, on the next frame.
- Live: repainted every frame only while something is live; otherwise the loop renders nothing (`createLoop`
  with a dirty flag; no React state changes per pointer event).
- Budgets on a mid-range phone: pen-to-ink within one frame; a live frame ≤ 2 ms; a full repaint of 300 strokes
  ≤ 40 ms; 60 fps while drawing and while dragging items.
- **Board cards.** A doodle card loads its ink collection only while within 1.5 viewport heights of the view
  (`IntersectionObserver`), paints at card size, and never has more than 12 canvases mounted. Dragging mutates
  `style.transform` through a ref; React renders once on drop. Photos are `<img loading="lazy"
  decoding="async">` with explicit width and height.
- **Thumbnail cache** (build after 4.8): after painting a card, store a PNG blob in `idb-keyval` under
  `us-board.thumb.<itemId>` with `sig = <visible count> + ':' + <last visible id>`. Next time show the cached
  image immediately, load the collection, and repaint only if the signature differs. Keep the 40 most recent.

### 4.11 Doodle note (gift)

- The pad at `/gift` uses a local stroke store with the same interface as the synced one: an array in memory,
  mirrored to `idb-keyval` key `us-board.draft.gift` (`{ strokes, caption, at }`) 500 ms after each change.
  Undo, redo, clear, the 300 cap and simplification behave identically; nothing is written to the server and
  nothing is sent on any channel.
- **Send:** 1. `id = newId()`; 2. write the visible strokes with fresh, ascending `newId()`s to
  `us-board.ink.<id>` in `db.batch` chunks of at most 100 `set` operations; 3. *last*, `db.set(items, id,
  { kind: 'doodle', gift: { to: partner.id }, w: 460, … })` placed by `findSpot` in the top band, so an item
  never exists without its ink; 4. delete the local draft; 5. effects in section 7. All plain writes: it works
  offline and goes out on reconnect.
- For the recipient the item is wrapped while new to them (4.4). For the sender it shows normally at once, with
  the ribbon. The ribbon stays on the card for good as the mark of a gift.

### 4.12 Wash, undo, pin back, housekeeping

- **Wash** (needs the server): with `st = db.get('us-board.state', 'main')`, `washId = newId()` and `eligible`
  = every item on the board,
  ```ts
  db.batch([
    { op: 'merge', coll: 'us-board.state', id: 'main',
      patch: { epoch: (st?.data.epoch ?? 0) + 1, lastWashId: washId, lastWashAt: now() }, opts: { ifRev: st?.rev ?? 0 } },
    { op: 'set', coll: 'us-board.archive', id: washId, data: washDoc },
    ...eligible.map(it => ({ op: 'merge', coll: 'us-board.items', id: it.id, patch: { washId, washedAt: now() } })),
  ]);
  ```
  One atomic batch (at most 67 operations). `ConflictError` (the partner washed first): toast "{partner} just
  let the tide in. The board is already fresh." `OfflineError`: toast "The tide needs a connection."
- Items that reach the server after the wash (a pin made offline, a doodle note in flight) carry no `washId`
  and simply appear on the fresh board.
- **Label:** `washLabel(from, to)` from the earliest `pinnedAt` and the wash time, by local day: same day
  "25 Dec 2026"; same month "3 – 25 Dec 2026"; same year "28 Nov – 3 Dec 2026"; otherwise both with years.
- **Bring it back** (either partner, while `now() < wash.at + 24 h` and `undoneAt` is unset): one batch that
  merges `{ undoneAt: now(), undoneBy: me.id }` into the wash document with `ifRev` = its revision, and
  `{ washId: null, washedAt: null }` into every item still carrying that `washId`. Items return to exactly
  where they were; anything pinned since stays. `ConflictError` here means the partner already did it: ignore.
- **Pin back** (any time, any washed item): `{ washId: null, washedAt: null, z: now(), freshAt: now(),
  freshBy: me.id }` plus a `findSpot` position. Refused at the item cap with the "board is full" line.
- The wash page's item count and miniature are derived from the items that still carry the `washId`; a wash
  whose items have all been pinned back, or that was undone, disappears from the archive list.
- **Seen from the other phone.** When a wash document by the partner arrives while the board is open, play the
  wave and show the toast with **Bring it back**. If it arrived while I was away: on next open, one dismissible
  line at the top of the fresh board, "{partner} let the tide take the board · See what drifted off".
- **Housekeeping** (once per local day per device, on board mount, guard `localStorage['us-board.swept']`; each
  step independent and idempotent). Run it only while `useConnection()` says online and not syncing, and call
  `await db.load(coll)` on a doodle's ink before judging it: an unloaded collection must never look empty.
  1. Items with `deletedAt` older than 30 days: delete every document in their ink collection (chunks of 100),
     `blobs.remove` their `blob` and `keepBlob` **unless a keepsake still shows that id** (look through
     `useKeepsakes({ includeHidden: true })` photos; a photo kept in Driftwood outlives its pin), then delete
     the item.
  2. Doodles I created more than 1 hour ago that have no documents in their ink collection: delete the item.
  3. In ink collections I have loaded: delete my `h: true` documents older than 24 h; where an active clear
     marker is older than 24 h, delete the documents before it and then the marker.
  4. Wash documents with `undoneAt` older than 30 days, or with no remaining items: delete.

### 4.13 Daily doodle prompt (later; specified so it can be picked up without redesign)

- One prompt per local day: `PROMPTS[perm[dayNumber mod PROMPTS.length]]`, `perm = rng(space.id + '.prompts')
  .shuffle(indices)`, `dayNumber` = days from 2026-01-01 to my local day. No repeat for 120 days.
- `/prompt` shows the prompt, **Draw it** (opens a pad on a new doodle with `off: true` and `prompt: { day,
  id }`), and two frames side by side, mine left. Finishing writes `us-board.prompts/<day>.<memberId>`.
- **Courtesy seal.** The partner's frame shows "{partner}'s is in" face down until I have finished mine, the
  author taps **Show {me} now** on theirs, or the local day has passed. It never blocks anything.
- After both are open: **Pin both to the board** clears `off` on the two doodles and places them side by side.
- Entry points: a card at the top of the Add sheet, and the settings switch. Never a system reminder.

---

## 5. Data model

Shared collections unless stated. All writes are plain optimistic `set` / `merge` / `del` except the two
batches marked **CAS**. No private or sealed documents: the only secret is an unsent doodle note, and that never
leaves the device.

### 5.1 `us-board.items` — one document per pinned thing (id `newId()`)

```ts
type NoteColor = 'sand' | 'coral' | 'kelp' | 'pearl' | 'moss' | 'sun';
interface ItemBase {
  x: number; y: number; w: number;        // board units; x, y are the centre
  rot: number;                            // degrees
  z: number;                              // stacking; epoch ms of the last pin / move / to-front
  by: MemberId; pinnedAt: number;
  freshAt: number; freshBy: MemberId;     // last content change (4.2)
  caption?: string;                       // ≤ 60 chars; doodles and photos
  washId?: string; washedAt?: number;     // set by a wash; cleared by undo / pin back
  deletedAt?: number; deletedBy?: MemberId;   // unpinned (soft)
  off?: true;                             // exists but is not on the board (prompt drawings)
}
type Item = ItemBase & (
  | { kind: 'note'; text: string; color: NoteColor }                      // text 1–140 chars
  | { kind: 'doodle'; gift?: { to: MemberId }; prompt?: { day: LocalDay; id: string }; keepBlob?: BlobId }
  | { kind: 'photo'; blob: BlobId; pw: number; ph: number }
  | { kind: 'sticker'; sticker: string });
```

About 0.2–0.4 KB each. The collection also holds washed items; at 60 per wash it stays in the low thousands
for years.

### 5.2 `us-board.ink.<doodleItemId>` — one collection per doodle, one document per stroke (id `newId()`)

```ts
type PenId = 'ink' | 'kelp' | 'coral' | 'sun' | 'lagoon' | 'plum';
type InkDoc =
  | { by: MemberId; at: number; pen: PenId | 'eraser'; w: 1 | 2 | 3; p: string; h?: true }   // p: 4 chars a point, ≤ 800
  | { by: MemberId; at: number; k: 'clear'; h?: true };
```

A typical stroke is 150–350 bytes; a full doodle (300 strokes) is 50–250 KB and is loaded only while visible.
Only a stroke's author sets or clears `h` or deletes it; housekeeping may delete anything behind an old clear.

### 5.3 `us-board.archive` — one document per wash (id `newId()`)

```ts
interface WashDoc {
  at: number; by: MemberId;
  from: number;                           // earliest pinnedAt among the washed items
  n: number; kinds: { note: number; doodle: number; photo: number; sticker: number };   // as washed (display fallback)
  height: number;                         // board height H at wash time, for the read-only page
  undoneAt?: number; undoneBy?: MemberId;
}
```

### 5.4 `us-board.state` — id `main`

```ts
interface BoardState { epoch: number; lastWashId?: string; lastWashAt?: number }
```

Exists only to serialise washes. **CAS:** the wash batch (`ifRev` on this document) and the undo batch
(`ifRev` on the wash document). Nothing else in the module uses compare-and-set.

### 5.5 `us-board.prompts` (later) — id `<LocalDay>.<memberId with non id-safe chars as _>`

```ts
interface PromptEntry { day: LocalDay; by: MemberId; promptId: string; doodleId: string; doneAt: number; shown?: true }
```

### 5.6 Per-person and per-device state

| Where | Key | Shape |
|---|---|---|
| `useMySetting` (synced to my devices, not readable by my partner) | `us-board.seen` | `{ upTo: number; at: Record<string, number> }` |
| `useMySetting` | `us-board.prefs` | `{ pen: PenId; w: 1 \| 2 \| 3; noteColor: NoteColor; hand: 'right' \| 'left'; smooth: 0 \| 1 \| 2; promptCard: boolean }` |
| `idb-keyval` | `us-board.draft.gift` | `{ strokes: InkDoc[]; caption: string; at: number }` |
| `idb-keyval` | `us-board.thumb.<itemId>` | `{ sig: string; png: Blob; at: number }` |
| `localStorage` | `us-board.swept` | `LocalDay` |
| `sessionStorage` | `us-board.burst`, `us-board.newDoodle` | notification burst (7.2); id of the doodle created in this visit |

### 5.7 Ephemeral traffic

- Presence key `usBoard`: `'board' | 'doodle:<id>' | null` (4.8).
- Channel `us-board.live`: `LiveMsg` (4.9). Nothing else. Item drags are not streamed in v1.

### 5.8 Refs and shared-kit data

`UsRef` for an item: `{ module: 'us-board', kind: item.kind, id, title, emoji }` with title = the note's first
40 characters, or the caption, or "A doodle" / "A photo" / the sticker label; emoji 📝 ✏️ 📷 ✨. For a wash:
`{ module: 'us-board', kind: 'wash', id: washId, title: 'Drift Board, ' + label, emoji: '🌊' }`. The routes in
section 3 serve every kind. Reactions, comments, keepsakes, waves and moments are written only through
`us-common-kit`; this module writes nothing outside `us-board.*`.

---

## 6. Content needed

Everything below is original and ships as small data files in the module.

### 6.1 Note colours (6, complete)

| id | Label | Token |
|---|---|---|
| `sand` | Sand | `bg-shell-soft` |
| `coral` | Coral | `bg-accent-soft` |
| `kelp` | Kelp | `bg-primary-soft` |
| `pearl` | Pearl | `bg-pearl-soft` |
| `moss` | Moss | `bg-good-soft` |
| `sun` | Sunbeam | `bg-warn-soft` |

### 6.2 Paper and pens (complete; the only raw colour values in the module, in `inks.ts`)

Paper: `#FBF4E4`. Pens:

| id | Label | Value |
|---|---|---|
| `ink` | Deep ink | `#26343B` |
| `kelp` | Kelp | `#1E7C6B` |
| `coral` | Coral | `#E5634A` |
| `sun` | Sunbeam | `#E8A31C` |
| `lagoon` | Lagoon | `#3A8BCB` |
| `plum` | Plum | `#8A5BB8` |

### 6.3 Small copy (complete for v1)

| Where | Text |
|---|---|
| Note placeholders (rotate; 8) | "Something they should know…" · "A tiny thank-you…" · "Don't forget…" · "Today I noticed…" · "Proud of you for…" · "Dinner idea:" · "Out of the blue:" · "Later, let's…" |
| Pad hint | "Draw anything. {partner} will find it." |
| Gift sent | "Sent. It's waiting at the top of {partner}'s board." |
| Gift strip | "Drifted in for you" |
| Gift viewer | "A doodle note from {partner}" |
| Partner drawing | "{partner} is drawing here" · button "Join" |
| Drew together | "You drew together" |
| Board full | "The board is full. Unpin something, or let the tide take it." |
| Crowded chip | "Getting crowded. Let the tide take it?" |
| Wash toast (mine / theirs) | "The tide took it" · "{partner} let the tide take the board" |
| Wash race | "{partner} just let the tide in. The board is already fresh." |
| Undone | "Back on the board, right where it was." |
| Offline | "Offline. Pins will sync when you're back." · "Offline. Your ink will sync later." · "The tide needs a connection." |
| Unpaired | "They'll find these when they climb aboard." |

Copy never says "waiting", "still", "yet" or "haven't" about a partner, and never "shells" for anything.

### 6.4 Daily doodle prompts (later; 120)

Structure: `{ id: string; text: string; about: 'partner' | 'us' | 'me' | 'silly'; secs: 60 | 120 }` in
`content/prompts.ts`. Mix: about 35% partner, 20% us, 20% me, 25% silly. Tone: playful, zero drawing skill
assumed, answerable in a minute, fine when apart, kind about the partner. Never about bodies or looks, never a
ranking or comparison, no assumptions about home, money, family, faith or drinking. Each is a noun phrase or an
instruction, under 60 characters. Examples:

1. Draw your partner as a vegetable.
2. The view from your favourite seat.
3. Your otter's dream breakfast.
4. A map of your day, with one treasure marked.
5. The two of you as a pair of mismatched socks.
6. The weather inside your head right now.
7. A machine that fixes this week's most annoying problem.
8. Your partner's laugh, as a shape.
9. The snack you would smuggle onto the Raft.
10. Start with one loop. Turn it into something.

### 6.5 Stickers

None of our own: the board uses the common kit's `STICKERS` (12 in v1) as they are.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

### 7.1 Rewards and feed (only through `moment()` from `us-common-kit`)

| When | Call | Effect (kit table) |
|---|---|---|
| I leave the pad from a doodle I created in this visit with ≥ 1 visible stroke; or I send a doodle note | `moment('doodle.pinned')` | 1 Shell + 1 Bond XP, first 3 a day; raises the Raft number `doodles` |
| I pin a note, photo or sticker | `moment('board.pinned')` | 1 Shell, first 3 a day, no feed line |
| Both partners have ink in the same doodle on one local day (4.8) | `moment('board.drew-together', { key: today, about: ref })` | 1 Pearl + 3 Bond XP once per Raft per day; feed line "drew together on the Drift Board" |

Reward-silent: moving, resizing, unpinning, captions, adding ink to an existing doodle (beyond the Pearl),
washing, undoing. Note text and captions never appear in the feed. When the daily prompt
is built, file `docs/requests/us-board--moments.md` for `board.prompt-pair` (1 Pearl + 3 XP keyed by day, feed
"drew the same doodle prompt").

### 7.2 Notifications (`notify.partner`, feature `'us-board'`; none quote note text or captions)

| Event | kind | Title | Link | Key |
|---|---|---|---|---|
| Pin burst (notes, doodles, photos) | `gift` | see below | the item's route, or `/` for several | `us-board:pins:{me.id}:{burstStart}` |
| Doodle note sent | `gift` | "{me} left you a doodle" | `/doodle/{id}` | `us-board:gift:{id}` |
| I added ink to a doodle that already existed (on **Done**, ≥ 1 new stroke) | `gift` | "{me} added to a doodle" | `/doodle/{id}` | `us-board:ink:{id}` |
| Wash | `info` | "{me} let the tide take the board" | `/wash/{washId}` | `us-board:wash:{washId}` |
| Wash undone | `info` | "{me} brought the board back" | `/` | same key (replaces the line) |

- **Bursts.** A burst is a run of my pins with less than 2 minutes between consecutive ones
  (`sessionStorage['us-board.burst'] = { start, last, note, doodle, photo }`). Each pin updates the counts and
  re-sends the notification under the burst's key, so the inbox holds one line that grows:
  one pin → "{me} pinned a note" / "a doodle" / "a photo"; several of one kind → "{me} pinned 3 notes";
  mixed → "{me} pinned 4 things on the Drift Board". Stickers are counted in "things" but a burst of only
  stickers sends nothing. A doodle joins the burst when I leave the pad with at least one stroke (the same
  moment `doodle.pinned` fires), never when the empty doodle is created.
- **Skipped** when the partner is on the board right now (pin burst), or in the same doodle (added ink): they
  are watching it happen.
- **Cleared.** Opening the board calls `notify.clear` for the partner's pin-burst keys I can see in `useInbox`;
  opening an item clears its `gift` / `ink` key.
- Never sent: anything about items not being looked at, reminders to draw, moves, resizes, unpins.

### 7.3 Stats

Raft totals only, through the kit: `doodles` (from `doodle.pinned`). No per-person counts, no `stats.record`,
no streaks.

### 7.4 Keepsakes

- **Keep in Driftwood** (viewer toggle, `useIsKept(ref)`): `keep({ kind: item.kind === 'doodle' ? 'doodle' :
  'memory', day: day.key(item.pinnedAt), title: ref.title, by: bothDrew ? 'both' : item.by, source: ref,
  photos })`; toggling off calls `unkeep(ref)`. `photos` is the photo's blob; for a doodle, when online, a
  1,000 px PNG of the sheet (`canvas.toBlob` → `blobs.upload`), stored as `keepBlob` on the item so it uploads
  once; offline the doodle is kept without a picture.
- **Wash:** `keep({ kind: 'memory', day: today, title: 'Drift Board, ' + label, body: '{n} pins: {a} doodles,
  {b} notes, {c} photos', by: 'both', source: washRef, photos: first 6 photo blobs }, { auto: true })`.
  **Bring it back** calls `unkeep(washRef)`.

---

## 8. Juice and delight

- **Pin drop.** A new item falls in from 24 px above, scale 1.15 → 1 with a small tilt overshoot (280 ms),
  `sfx.play('place')`, `haptics.light()`. The sea-glass pin lands 80 ms later with a glint. My own otter peeks
  over the top edge of the board for 1 s when I pin.
- **Lift and drop.** Lift: scale 1.06, `shadow-pop`, `haptics.tap()`. Drop: settle with a 3° wobble,
  `sfx.play('place', { volume: 0.5 })`.
- **Wiggle** for new pins (4.4); the new dot breathes slowly until seen.
- **Drawing.** No sound per stroke. Undo and redo: `sfx.play('slide', { volume: 0.4 })`. Changing pen: the
  swatch hops. Clear: the ink slides off the bottom of the sheet (300 ms), `sfx.play('whoosh')`.
- **Partner's pen.** Their ring and tiny otter ride the stroke; when they join, their avatar slides into the
  top bar with `sfx.play('pop')`.
- **Drew together.** `celebrate('pearls')`, `sfx.play('pearl')`, `haptics.success()`, both otters high-paw.
- **Doodle note.** Sending: the sheet folds into a small card that floats up and off the top, `sfx.play
  ('splash', { volume: 0.5 })`. Opening: the ribbon unties, the card flips, `sfx.play('pop')`, a small
  `celebrate('hearts')`, `haptics.success()`.
- **The tide.** A foam-edged wave (inline SVG path) sweeps down the board in 1.4 s; each item drifts sideways,
  turns a little and fades as the edge passes it, 40 ms apart; `sfx.play('splash')` then `'whoosh'`,
  `haptics.medium()`. The planks keep a wet sheen that dries over 1.2 s. **Bring it back** plays it in
  reverse at double speed.
- **Empty board.** An otter floats at the bottom holding a blank note; tapping it opens the note editor.
- Everything goes through `@/core/fx`, so sound, haptic and motion preferences are honoured.

---

## 9. Accessibility and settings

- **Notes are real text.** Each board item is a focusable element in DOM order newest first, with an accessible
  name: "Note from {name}: {text}", "Doodle by {name}: {caption or 'no caption'}", "Photo from {name}:
  {caption or 'no caption'}", "Sticker: {label}", prefixed "New. " when new to me.
- **Doodles take an optional caption**, which is their text alternative; the viewer invites one ("Add a caption
  so it can be read aloud") when a doodle has none.
- **Every drag has a button.** Move, resize, tilt, bring to front and unpin are all in the arrange bar (3.3),
  reachable from the viewer without a long-press, and from the list view's row menu. Pen, width, eraser, undo,
  redo and clear are labelled buttons and radio groups. Drawing itself has no non-pointer alternative; a
  person who cannot draw can pin notes, photos and stickers and can caption and react to doodles.
- **List view** (3.2) is a complete alternative to the spatial board.
- **Colour is never the only signal.** New = dot plus text; chosen pen and note colour = ring plus tick plus
  name; who pinned = pin colour plus the "Pinned by" line; partner present = ring plus the chip text.
- **Text size.** Text on board cards is sized by card geometry and does not follow the system font scale (a
  documented exception: the board is a picture of the arrangement). The viewer, list view, editor and every
  control scale to 200% without clipping.
- **Reduced motion** (`useReducedMotion()`): no wiggle, drop, ribbon or wave; items and washes cross-fade in at
  most 120 ms; the new dot is static; pen tips do not fade, they vanish.
- Touch targets ≥ 44 px, including the resize handle (44 px hit area around a 20 px knob) and pen swatches.
- Visible focus rings on items and tools; `Escape` closes sheets and deselects.
- **Settings** (3.11): toolbar side, line smoothing, prompt card. Sound, haptics, quiet hours and notification
  classes are the platform's. There is no setting that reveals what the other person has or has not looked at.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs us-board` is clean and the unit tests in 11.3 pass.
2. A note (text, one of six colours, slight tilt), a doodle and a photo with a caption can each be pinned,
   opened, moved by long-press drag, resized by the corner handle and by pinch, and unpinned with Undo.
3. Every arrange action works without dragging: from the viewer's **Arrange** and from the list view, an item
   can be nudged, resized, tilted, brought to the front and unpinned using buttons only.
4. An item can never be positioned with its centre outside `x ∈ [80, 920]`, `y ∈ [80, H − 80]`; the board
   grows to at most 9,000 units; at 360 px width nothing scrolls sideways.
5. Notes render as DOM text with the fit rule of 4.3, and a screen reader reads "Note from {name}: {text}".
6. The pad offers six pens, three widths, eraser, undo, redo and clear; a stroke of 1,000 raw points is stored
   as one document of at most 200 points (≤ 800 characters); the codec reproduces the four vectors in 4.6.
7. Undo hides only my own newest stroke, works after leaving and reopening the pad, and undoing my eraser
   stroke brings the hidden ink back; **Clear the page** followed by Undo restores every stroke.
8. At 300 visible strokes the pad refuses more and shows the "full" card; undoing one frees room.
9. With phone A offline, A draws three strokes on a doodle while B draws two; after A reconnects both phones
   show all five strokes in the same order and no stroke was replaced.
10. **Two-phone scenario** (`e2e.play.mjs`): A pins a note; B's board shows it within 2 s with a "new" dot, and
    the dot is gone after B has had it in view for 2 s, while A's board never shows any seen state. A creates a
    doodle and draws; B sees the card with "{A} is drawing here", taps **Join**, and B's stroke appears on A's
    paper within 2 s of B lifting the pen. The shared wallet gains exactly one Pearl from `board.drew-together`, and drawing
    more does not grant another that day.
11. Doodle note: A draws at `/gift` and B's phone receives nothing until A taps **Send**; then B sees a wrapped
    card under "Drifted in for you", opening it shows the doodle, and after closing it sits at the top of the
    board with a ribbon. Closing `/gift` with ink and returning restores the draft.
12. Wash: with five items pinned, A confirms **Let the tide take it**; both boards are empty within 2 s,
    `/archive` lists one wash with five pins, and `/wash/:id` shows them in their old layout, read-only.
13. **Bring it back** within 24 hours restores all five items at their old positions on both phones and removes
    the wash from the archive list; with the clock moved past 24 hours the button is gone, and a single item
    can still be pinned back from its viewer.
14. Two washes fired at the same moment from both phones produce exactly one wash document with items; the
    other phone shows the "already fresh" toast. Wash is disabled offline with its helper line.
15. An unpinned item appears under "Recently unpinned" and can be pinned back; housekeeping removes it, its ink
    collection and its blob after 30 days (test with an injected clock), but keeps a blob a keepsake still uses.
    A pin made offline and synced after newer pins were seen still shows its "new" dot.
16. Notifications: three pins inside two minutes produce one inbox line reading "pinned 3 …"; a doodle note
    produces "left you a doodle"; no notification is sent for a pin while the partner is on the board; no
    notification or feed text ever contains note text or a caption.
17. Offline: notes, doodles, strokes, moves and unpins all work with the network off and show `SyncWave`; the
    photo **Pin it** button and the wash action explain that they need a connection; on reconnect the partner
    receives everything.
18. Not paired: the board, notes, doodles, photos and archive work; the doodle-note tile shows `PartnerGate`;
    nothing is marked new and nothing notifies.
19. Performance on a mid-range phone profile: drawing holds 60 fps with 300 strokes on the sheet, a full
    repaint takes ≤ 40 ms, and dragging an item on a 60-item board holds 60 fps (measured with the loop's
    `stats` and a Playwright trace).
20. Both themes: no raw colour values outside `inks.ts`; with reduced motion on there is no wiggle, ribbon or
    wave; no console errors; no requests other than `/api`; nothing written outside `us-board.*`.

---

## 11. Build notes

### 11.1 Size and order

L, about 2,800 lines. Build in this order; each step leaves a working module.

1. Types, pure logic and tests (`layout`, `codec`, `simplify`, `strokes`, `seen`, `wash`, `burst`).
2. Board with notes: pin, viewer, move, resize, arrange bar, unpin, seen dots, list view.
3. Doodle pad on the synced stroke store; doodle cards on the board; presence chip; the Pearl.
4. Photos. Doodle note (local store, send, wrapped arrival).
5. Wash, archive, undo, pin back, housekeeping. Notifications, moments, keepsakes, widget, e2e.
6. If time remains, in this order: stickers on the board; the live layer (4.9); the thumbnail cache; the
   keepsake PNG.

### 11.2 Suggested files

```
feature.ts                 the manifest at the top of this spec
App.tsx                    routes, useUs(), presence, housekeeping trigger                 ~120
types.ts                   Item, InkDoc, WashDoc, LiveMsg, prefs                           ~90
inks.ts                    paper, pens, widths (the only raw colours)                      ~40
layout.ts                  sizes, clamps, boardHeight, findSpot, noteFontSize, tilt        ~170  + layout.test.ts
codec.ts                   encodePoints, decodePoints                                      ~50   + codec.test.ts
simplify.ts                rdp, simplifyStroke (≤ 200 points)                              ~80   + simplify.test.ts
strokes.ts                 visible, liveCount, undoTarget, bothDrewToday, signature        ~110  + strokes.test.ts
seen.ts                    isNew, markSeen                                                 ~60   + seen.test.ts
wash.ts                    planWash, planUndo, canUndo, washLabel, kindCounts              ~110  + wash.test.ts
burst.ts                   nextBurst, burstTitle                                           ~60   + burst.test.ts
store.ts                   item writes (pin, move, unpin, pinBack), effects of section 7   ~200
inkStore.ts                StrokeStore interface; synced and local (idb draft) versions    ~170
housekeeping.ts            4.12                                                            ~90
paint.ts                   drawStroke, paintAll, paintIncremental (canvas only, no React)  ~120
Board.tsx                  surface, scroll, drag (dnd-kit), selection, new chip            ~330
BoardItem.tsx              note / doodle / photo / sticker cards, badges                   ~220
DoodleCard.tsx             lazy ink load, card canvas, thumbnail cache                     ~110
ArrangeBar.tsx  AddSheet.tsx  ItemViewer.tsx  NoteEditor.tsx  ListView.tsx                 ~520
Pad.tsx                    canvases, loop, pointer capture, tool bar                       ~330
live.ts                    channel sender and receiver (4.9)                               ~110
GiftPad.tsx  GiftStrip.tsx                                                                 ~160
Archive.tsx  WashPage.tsx  TideWave.tsx  SettingsSheet.tsx  Widget.tsx                     ~380
content/copy.ts  content/prompts.ts (later)
e2e.play.mjs  README.md
```

Drag on the board: `@dnd-kit/core` `useDraggable` with a pointer sensor using a 220 ms delay and 8 px tolerance
(free positioning, built-in auto-scroll and keyboard dragging). Check its current docs before use. The pad uses
`GameCanvas` and `createLoop` from the game kit, and its input with `coalesced: true`, which delivers every batched
sample as its own `move` (`docs/api/gamekit.md`).

### 11.3 Pure-logic units that need unit tests

- `codec`: the four vectors; round trip within 1/3 unit; clamping of out-of-range input; empty input.
- `simplify`: 50 collinear points → 2; an L of collinear runs → 3; a 1,000-point circle of radius 300 → ≤ 200
  points with no original point further than 6 units from the result; a single point stays a single point.
- `strokes`: order by id; hidden strokes excluded; clear marker hides earlier strokes and hiding the marker
  restores them; cap counting; undo target (mine only, not before an active clear, a clear of mine is a
  target); `bothDrewToday` ignores erasers, hidden strokes and other days; a late low-id stroke sorts under.
- `layout`: size and position clamps for every kind; `boardHeight` floor, growth and ceiling; `findSpot` is
  deterministic per seed, stays inside the clamps, keeps 150 units clear when room exists, and puts a doodle
  note in the top band; `noteFontSize` at 20 / 21 / 50 / 51 / 90 / 91 / 140 characters; photo aspect clamp.
- `seen`: new-to-me rules; `markSeen` compaction (entries older than 30 days are folded into `upTo`; one older
  item still new → `upTo` stops below it); an item whose `freshAt` is a day older than pins already seen is still
  new; washed and unpinned items are never new.
- `wash`: plan contains the CAS merge, the wash document and one merge per eligible item only; `canUndo`
  boundary at exactly 24 h; undo plan touches only items still carrying the id; `washLabel` in its four forms.
- `burst`: gap under and over 2 minutes; titles for one, several of a kind, mixed, stickers only.

### 11.4 Platform assumptions (keep them in `store.ts` / `inkStore.ts`; verify against `docs/api/*.md`)

| Assumption | Used for | If it does not hold |
|---|---|---|
| A collection can be created on first write with a dynamic name (`us-board.ink.<id>`, ≤ 80 chars) and is live once loaded | per-doodle ink | Shard by the doodle's creation month, `us-board.ink.<YYYY-MM>`, with a `d` field and an in-memory index |
| `db.batch` without `ifRev` is optimistic and offline-safe | sending a doodle note | Sequential `db.set` calls, item last |
| `db.merge` with `null` removes a key | undo of wash, redo, pin back | Write `0` / `false` and treat falsy as unset |
| `notify.partner` with a repeated `key` replaces the earlier inbox line | growing pin-burst line | Send one notification per burst, 20 s after its last pin or on leaving the board |
| `usePresence().state` carries keys set with `setPresence` | drawing-here chip | Chip falls back to "a stroke by the partner in the last 20 s" |
| `useMySetting` values are not delivered to the partner's phone | private "new" dots | Keep `seen` in `localStorage` (per device) |
| `newId()` sorts by creation time identically on both phones, including ids minted offline | stroke order | Sort by `at`, then id |
| `US_MOMENTS` contains `doodle.pinned`, `board.pinned` and `board.drew-together` | rewards | None: all three are in the kit's table |

### 11.5 Risks

- **Scroll versus drag.** The board must scroll from anywhere and still let an item be picked up. The 220 ms
  long-press is the whole answer; test it on a real touch profile early, and never let a tap, a scroll and a
  lift fire together.
- **Many small collections.** One collection per doodle keeps board loads light but is the least certain
  platform assumption; the fallback in 11.4 changes only `inkStore.ts`.
- **Stroke volume.** A heavy doodle is a few hundred documents. Never load ink for off-screen cards, the
  archive list or the widget.
- **Eraser is paint.** It relies on the paper being one flat colour. Any future textured or coloured paper must
  switch to true compositing.
- **Wash is honour-system.** Washed items stay in the shared collection; "nothing is ever lost" depends on no
  code path hard-deleting anything except housekeeping step 1 (30 days after an explicit unpin).
- **Privacy of seen state.** Reviewers should reject any change that writes "seen" or "opened" into a shared
  document, or that shows the sender anything derived from it.

### 11.6 v1 and later

**v1 (must ship):** the board with notes, doodles and photos (pin, open, move, resize, tilt, front, unpin, undo,
cap); "new" dots and wiggle with private seen state; list view and arrange bar; the doodle pad (six pens, three
widths, eraser, undo, redo, clear, one document per stroke, simplification, cap) with document-based drawing
together, the presence chip and the Pearl; doodle note with local draft, send and wrapped arrival; wash,
archive, 24-hour undo, pin back, recently unpinned, housekeeping; notifications, moments, keepsake toggle and
wash keepsake; widget; settings; the two-phone play script.

**v1 if time remains (in order):** stickers on the board; the live layer (in-progress strokes and pen tip);
the thumbnail cache; the keepsake PNG for doodles.

**Later:** the daily doodle prompt (4.13, 6.4); live preview of the partner dragging an item; stickers and text
on doodles; replay of a doodle being drawn (the stroke order and `at` times already allow it); more papers;
zoom and pan in the pad; two-finger rotate on the board; saving a doodle or a washed board as an image;
sharding washed items into per-wash collections once the item collection passes a few thousand documents.

---

## Changes

Critic pass. Check these if you have already coded them:

- `markSeen`: `upTo` advances only to 30 days ago, so late-syncing offline pins and gifts still arrive as new (4.4, 11.3).
- Presence key renamed `board` → `usBoard`; no `setPresenceRoute` anywhere (3.7, 4.8, 5.7).
- Housekeeping runs only online and synced, loads ink before judging it empty, and never removes a photo a keepsake still shows (4.12).
- `board.pinned` is in the kit's table: call it plainly (7.1). A new doodle joins the pin burst on leaving the pad (7.2).
- List-view row menus are siblings of the row (3.2). Pen input uses `coalesced: true` (11.2). Upload limits and manifest fields added.
