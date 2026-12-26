# Dominoes — `table-dominoes`

The traditional two-hand Draw game with a double-six set, and its Block twin: one winding chain, two racks. Partner matches (apart
or together) and practice against the Tide, all through `TableGameScreen`. Spec: `docs/specs/table/table-dominoes.md`.

| File | What is in it |
| --- | --- |
| `tiles.ts` | the 28 tiles, their ids, pips and names (written "6-4", spoken "six-four"). Pure |
| `rules.ts` | the engine: deal, lay, draw, pass, jams, scoring, Head Start, codes, `viewFor`, feats, luck, score lines; `step` for playback. Pure |
| `layout.ts` | where every tile of the chain lies, the size that fits, rack and region sizes. Pure |
| `bot.ts`, `bot.worker.ts` | the Tide: one lay at a time, from the masked view and nothing else |
| `content.ts` | every sentence: rules pages, log, why-not lines, 36 round headlines, presets, card and strip texts |
| `View.tsx` | the regions, picking, the opponent strip, the action strip, what is remembered between rounds |
| `Chain.tsx`, `Rack.tsx`, `Tile.tsx`, `RoundCard.tsx`, `Demos.tsx` | the parts. `RoundCard.tsx` also has the sheet with all rounds |
| `usePlayback.ts` | plays a commit event by event, with sound and haptics |
| `def.ts` | the wiring, presets, Our Rules, coach lines |
| `dev/` | a bench: every face on one page, without the shell. Also used by `View.test.tsx`. Never part of the app |

## Good to know

- **Hidden means absent.** `viewFor` replaces the other hand and the boneyard with `HIDDEN`; backs are drawn from counts. A draw's
  faces travel in the event's `secret`, which core gives to the drawer only.
- **The round card hangs on `rounds`, not on an event** (`seenRound` in `View.tsx`). It stays until it is dismissed, also when the
  other side has already dealt and led. While it is open, later commits are taken over silently and the finished chain stays.
- **Only transforms move.** A chain tile is always 26 × 52 px and gets scaled and turned; the chain shrinks within a round and never
  grows back. Rack tiles that were just drawn keep their place for 600 ms, then sort themselves in.
- **A move that ends the round** is not shown before the server has it. The proposed tile stays in its slot meanwhile.
- **Move codes:** `24L`, `6R`, `d`, `p`, `n` (deal). Any change of the rules bumps `version` in `rules.ts`.

## Differences from the spec

- **The golden vectors V1, V2 and V4 contradict the text of 4.3 and 4.4.** Their "first legal move" takes tiles in the order they
  were received (as dealt, then as drawn), while the text wants hands sorted by id and moves by ascending id. The engine follows the
  text. With the vectors' own order, all nine come out exactly as printed, move by move; `rules.test.ts` tracks that order for itself.
- 10.13 asks for twenty tiles on the line and thirteen in the rack. The set has 28, so no match can get there; the bench shows it
  anyway, with a few tiles twice.
- The `lay` event has an extra `first: true` on an empty table, so that the log can say "leads the 6-4" instead of "on the left".
- The feat `one-pip` looks at the pips, not at the points, so it also works when a jam scores the whole hand.
- A phone that opens the match on a finished round keeps the card as well when the other side deals. By the letter of 3.5 it would
  vanish.
- The shell has one line for a Head Start and no help text, so its three sizes are in the label.
- **Tide strength, measured with the real bot kit** (200 matches to 100 each): Surge beats Ripple 86 %, Surge beats Swell 82 %, Swell beats
  Ripple 70 %. The spec had 91, 82 and 68 with a stand-in.
- "Your tiles" keeps its place in the action strip while hints are on; the hint is its second line.
- The otter that cannot look is whoever is drawing, on both phones. The Tide has no paws and is spared.
- `usePlayback.ts`, `Demos.tsx`, `dev/`, `View.test.tsx`, `e2e.helpers.mjs` and `e2e.block.play.mjs` are extra files.

## Later (spec 11.7)

1. One-phone play, when the kits ship tabletop mode and its curtain. No engine change.
2. Drag a tile to an end.
3. All Fives, as its own project: it needs a branching line.

## Checking it

`node scripts/check.mjs table-dominoes` · `node scripts/play.mjs table-dominoes` ·
`node scripts/play.mjs table-dominoes --file src/features/table-dominoes/e2e.block.play.mjs` (a whole Block match).
All faces at once: `node scripts/shot.mjs /src/features/table-dominoes/dev/demo.html --w 360 --full`, with `?only=card,crowded` for
some of them and `?play=draw`, `theirs`, `lay` or `out` for one commit over and over.
