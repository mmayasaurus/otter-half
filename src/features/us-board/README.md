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
`us-board.cheered`, `us-board.burst`, `us-board.newDoodle` (web storage).

## Where it differs from the spec, and why

- **Own long-press drag instead of a drag library.** The same finger scrolls, lifts, resizes and pinches on one
  surface; `gestures.ts` needs about 200 lines and no React state while moving.
- **A viewer link puts the board under itself first** (`OpenLink` in `App.tsx`), so "back" from a pin is always the board.
- **The pad's options are a sheet, not a menu**, because the wave button brings its own sheet and cannot live in a menu.
  "Done" is both the back arrow (named "Done drawing") and a button at the top right.
- **The note editor uses a bare `textarea`**, not the kit's `TextArea`: the text has to follow the note's own type sizes.
- **`us-board.tide` and `us-board.cheered`** are extra keys: one remembers a dismissed wash line, the other keeps the
  "You drew together" cheer to once a day per phone.
- A doodle keeps at least 320 px of backing store on its card, so the kept picture also serves the Home card.

## Known gaps

- Drawing has no alternative without a pointer (as the spec says): captions, notes, photos and stickers do.
- If the app is closed in the middle of a brand-new doodle, the drawing is on the board but the inbox line and the reward
  for it are not sent.

## Later

The daily doodle prompt (spec 4.13) with its settings switch and Add-sheet card; streaming pin drags live.
