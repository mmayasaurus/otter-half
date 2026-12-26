# Drift Board (`us-board`)

The fridge door of the raft: one tall plank where two people pin notes, doodles, photos and stickers, draw on the
same page together, leave each other wrapped doodle notes, and let the tide take the lot. Spec:
`docs/specs/us/us-board.md`.

## What is here

| Route | File | |
| --- | --- | --- |
| `/`, `/note/:id`, `/doodle/:id`, `/photo/:id`, `/sticker/:id` | `Board.tsx`, `ItemViewer.tsx` | the plank, with a pin open over it for the longer paths |
| `/list` | `ListView.tsx` | the same pins as rows |
| `/note/new`, `/note/:id/edit` | `NoteEditor.tsx` | writing straight onto the note |
| `/doodle/:id/draw` | `DoodlePad.tsx`, `Pad.tsx`, `live.ts` | the shared page |
| `/gift` | `GiftPad.tsx` | a doodle note, on this phone until it is sent |
| `/archive`, `/wash/:id` | `Archive.tsx`, `WashPage.tsx` | what drifted off |

- **Logic without React**, each with unit tests: `codec` (points as text), `simplify`, `strokes` (order, undo, caps),
  `layout` (geometry, placement, limits, note type), `seen`, `wash`, `burst` (one growing inbox line), `live`,
  `housekeeping`.
- **State**: `context.tsx` (what every screen shares), `store.ts` (every write and what follows from it), `inkStore.ts`
  (one stroke interface over synced documents or a local draft), `boardUi.ts` (device memory: scroll, what to reveal).
- **Drawing**: `paint.ts` paints strokes; `Pad.tsx` holds two stacked canvases. Pointer moves only mark a canvas dirty.
- **Moving pins**: `gestures.ts`, plain listeners on the scroll container; the pin's `transform` follows the finger and
  React renders once on drop.

Collections: `us-board.items`, `us-board.ink.<doodleId>`, `us-board.archive`, `us-board.state`. Settings:
`us-board.seen`, `us-board.prefs`, `us-board.tide` (the last wash line I dismissed). Presence key: `usBoard`. Channel:
`us-board.live`. On the device: `us-board.draft.gift`, `us-board.thumb.*` (IndexedDB), `us-board.swept`,
`us-board.cheered`, `us-board.burst`, `us-board.newDoodle`, `us-board.toldDoodle` (web storage).

## Where it differs from the spec, and why

- **Own long-press drag instead of a drag library.** The same finger scrolls, lifts, resizes and pinches on one
  surface; `gestures.ts` needs about 200 lines and no React state while moving.
- **A new pin avoids covering others.** `findSpot` keeps the spec's candidates (plus a third ring at 570 units) and its 150-unit distance, but among those that
  qualify it takes the one that hides least instead of the first: 150 units still let a photo lie across a note's words.
  It also keeps the whole pin on the board, not just its centre: only a finger hangs a pin over the edge.
- **A viewer link puts the board under itself first** (`OpenLink` in `App.tsx`), so "back" from a pin is always the board.
- **The pad's options are a sheet, not a menu**, because the wave button brings its own sheet and cannot live in a menu.
  "Done" is both the back arrow (named "Done drawing") and a button at the top right.
- **The note editor uses a bare `textarea`**, not the kit's `TextArea`: the text has to follow the note's own type sizes.
- **`us-board.tide` and `us-board.cheered`** are extra keys: one remembers a dismissed wash line, the other keeps the
  "You drew together" cheer to once a day per phone.
- **Putting the app away counts as leaving.** When the pad goes into the background, what is on the page is told and paid for
  at once (and only once), because a phone that goes into a pocket may never come back to "Done".
- A second person's wash that lands while the confirmation is open gives the same "already fresh" toast as losing on the server.
- A doodle keeps at least 320 px of backing store on its card, so the kept picture also serves the Home card.

## Known gaps

- Drawing has no alternative without a pointer (as the spec says): captions, notes, photos and stickers do.
- Frame rates (60 fps while drawing with 300 strokes, and while dragging on a board of 60 pins) have not been measured on a
  real phone. The scenario only prints how long a full repaint of 300 strokes takes: 215 to 420 ms on the shared, busy build
  machine (software canvas, no GPU), against the spec's target of 40 ms on a phone. A new stroke is added on top without a
  repaint; undo, the eraser's undo, a clear and a stroke that syncs in late do repaint.

## Later

As in spec 11.6: the daily doodle prompt (4.13, 6.4) with its settings switch and Add-sheet card; streaming pin drags live;
stickers and text on doodles; replay of a doodle; more papers; zoom in the pad; two-finger rotate; saving a doodle or a
washed board as an image; washed pins in collections of their own once there are a few thousand.

## Checking it

`node scripts/check.mjs us-board`, then `node scripts/play.mjs us-board` (also with `--theme dark --w 360`, `--unpaired`,
`--reduced-motion`). It takes both phones through the main flows, offline included, up to a full page
and a full board; `--unpaired` is a short run on one phone. The Home card and the 24-hour and 30-day limits are not in it (the
limits have unit tests).
