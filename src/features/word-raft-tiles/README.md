# Raft Tiles (`word-raft-tiles`)

The long crossword game for two: 11 × 11 cells, seven tiles each, no clock. Spec:
`docs/specs/word/word-raft-tiles.md`.

## What is built

The whole v1 scope of the spec, both the must-have list and the "then" list.

- **Versus**, **Build together** (one score, open racks, a par, four ratings) and **Solo** against the three visiting
  otters, which also works offline. Up to three shared games at once.
- The board with tap-then-tap, cursor typing and drag; blanks, shuffle, recall, swap, pass, resign, notes.
- The live preview of every word and its score, unknown words with the vouch prompt, and drafts that survive a reload.
- The arrival animation of a move (once per phone), equal final turns, the result card, rematch.
- The recap: worked out by whoever asks first, stored, the same on both phones.
- Lobby with whose turn it is, vouch requests, bests and the last ten finished games. How to play. Five settings.

## Where things are

| Path | What |
|------|------|
| `game/` | Pure logic and its tests: game definitions, draft reducer, views, solo, recap, names |
| `platform/` | The only files that talk to the Match kit, the dictionary and the reward services |
| `hooks/` | One `GameHandle` for all three modes, the draft, the drag, the arrival show, background work, device storage |
| `components/`, `screens/` | The interface; `components/raft.css` has the premium glyphs and the animations |
| `data/` | All copy, the names of rafts and the how-to steps |
| `dev/demo.html` | A bench with single moments of a recorded game, for `scripts/shot.mjs` (`?scene=draft`, `coop`, `won`, …) |

A game is stored as `{ seed, mode, rulesVersion, log }` and always replayed by `word-tiles-kit`. All rules, values, premiums
and otter names come from that kit.

## Testing

`node scripts/check.mjs word-raft-tiles` and `node scripts/play.mjs word-raft-tiles`. In development builds only,
`/new/<mode>/late` starts a recorded game near its end, and `window.__raftTiles.arrange(n)` lays out the n-th best play.

## Differences from the spec

- **Drafts, unsent notes and an unsent par live on the device** (`hooks/device.ts`), as does the marker for moves already
  watched.
- **The shell's header is 56 px**, not 48. The game still fits 360 × 640 without scrolling in all modes.
- **Notes have their own button** in the action row (Versus and Build).
- **Vouched words are announced by `word-play-kit`**; this module adds no line of its own.
- **Older solo games in "Finished" cannot be opened.** Only the latest one is still stored; the log row has the result.
- **Resigned games offer no recap** on the result card or in the menu.
- **The premium legend sits at the foot of the how-to sheet.**
- `PartnerGame` has no `pending` field: nothing needed it.

## Known gaps

- The Match kit has no hook for the text of its result item in the feed. Until it has one
  (`docs/requests/word-raft-tiles--match-feed-text.md`), whichever line arrives first is kept. There is only ever one.
- The frame rate of a drag was not measured on a real phone.

## Later

A daily best-move puzzle, partner hints and a shared live draft in Build, a live timed mode, the otter, par and recap in
a Web Worker, a handicap, a home widget, sharing a finished raft in the chat, other board layouts.
