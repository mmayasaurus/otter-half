# Memory Mosaic (`arcade-memory-mosaic`)

A jigsaw cut from a photo or a Cove scene, left out on one table that both phones share. Spec:
`docs/specs/arcade/arcade-memory-mosaic.md`.

## What is built

All of the spec's v1: [core] and every [next] item.

- **Pictures:** a photo from the phone, a photo from Memories (`?blob=<id>`), or one of six Cove scenes drawn in code.
- **The cut:** 12, 24, 48 or 96 interlocking pieces, previewed before cutting, with an even trim when the shape needs it.
- **The table:** drag (the piece rides above the finger) or tap to move, pinch, pan, double-tap, "Fit", "+", "−".
- **Two phones:** joins and positions are tiny documents that merge in any order, offline too. Held pieces move live on the
  other phone and are locked there until they are let go or five seconds pass.
- **Comfort levels, guide, lid, edges filter, stopwatch with joint records.**
- **Surprises:** a private draft, three wrap papers, no picture or note for the recipient until the last piece, a watch-only
  author who can be invited to help.
- **The finish** plays once per phone; the gallery keeps the picture, tally, caption, note and "Puzzle it again".

## Where things are

| Path | Holds |
|---|---|
| `logic/` | pure, tested rules: grid, cut, table, board, drop, holds, view, sprite budget, clock, finish, deep links |
| `render/stage.ts` | the engine: fingers, view, holds and motion. React hands boards in and gets drops out |
| `render/draw.ts`, `render/sprites.ts` | one frame of the table; cutting the picture into atlases and giving the memory back |
| `scenes/` | the six Cove scenes, loaded only when one is drawn |
| `data.ts` | collections, seats and every write |
| `settle.ts` | who marks a finished mosaic `done`, and when |
| `screens/`, `ui/` | React screens and shared pieces |

Bump `RULES_VERSION` in `types.ts` for any change to the grid choice, the cut, the table or the scatter.

In dev builds the board exposes `window.__mosaic` for `e2e.play.mjs`.

## Differences from the spec

- **Settling is not tied to the board.** `useSettle` also runs in the lobby row and the gallery detail, so a mosaic finished
  offline is marked `done` wherever its owner is when the connection returns. Until then the gallery detail already shows it.
- **Personal Shells wait for the server.** Grants need a connection, so a finish seen offline is noted on the member's `seen`
  marker (`owed`) and paid by `useOwedShells` when the phone is back. Both grants carry a key and cannot pay twice.
- **The ledger line** for a solo finish reads "Finished a mosaic", not the spec's `mosaic-finished`: the app shows it as words.
- **The gallery plays an unseen finish first.** The spec's notice links to the gallery, where a partner who was away would never
  have seen it, so the detail sends them through the board once. If the picture cannot be drawn, the gallery opens as it is.
- **When the finisher dropped off** and the other phone settles after ten seconds, its feed line says it "saw the last
  piece … go in", and no notice is sent: the partner who placed the piece has seen the finish.
- **The partner chip** ("<Name> is here") sits on the playfield, because the HUD has no room for it at 360 px.
- **The HUD otter** cheers on joins and when the partner arrives. It does not fall asleep after an idle minute: the kit's
  `useShellOtter` offers only `cheer` and `ouch`.
- **Zoomed-out boards** draw from half and quarter size copies of the atlases. This keeps edges smooth and adds about a
  third to the sprite memory (6 megapixels becomes about 8).
- **Query parameters** are read through `useNav().query`, which did not exist when the spec was written.
- **The draft of a surprise** uploads its photo at once, since a draft can only remember a picture the server keeps.

## Known gaps

- Up to ten seconds of stopwatch time can be missing when the partner who was not counting places the last piece.
- Frame rate and canvas memory were not measured on real phones.

## Later

Rotation, more than 96 pieces, trays, a "tidy the loose pieces" sweep, a "show me one" hint, an adjustable crop, live cursors
and emotes, a home widget, pruning the board documents of finished puzzles, and delivering a surprise on a chosen day.
