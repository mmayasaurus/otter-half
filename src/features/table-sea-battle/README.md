# Sea Battle — `table-sea-battle`

Two fleets at anchor in the fog. Hide five boats, throw three pebbles a go, find the other fleet first. Partner matches (apart or
together) and practice against the Tide, all through `TableGameScreen`. Spec: `docs/specs/table/table-sea-battle.md`.

| File | What is in it |
| --- | --- |
| `fleet.ts` | what a valid fleet is; moving, turning, dealing one at random. Pure |
| `rules.ts` | the engine: anchoring, volleys, Last Reply, Head Start, codes, `viewFor`, `sampleVolleys`, feats. Pure |
| `bot.ts`, `bot.worker.ts` | the Tide's heat map and its three levels. It is given the masked view and nothing else |
| `content.ts` | every sentence, the 40 boat names, the rules pages |
| `View.tsx` | which face is showing, aiming, the chart switch, the banner, the otter that peeks over the edge |
| `Anchor.tsx` | arranging: taps, drag, keys, Shuffle and Turn |
| `Waters.tsx` | one chart, the strip of boats under it, the small charts on the rules pages |
| `usePlayback.ts` | plays a volley one pebble at a time, with sound and haptics |
| `art.tsx` | boats, fog, pebbles, splashes, the crew that rows ashore with its teapot |
| `def.ts` | the wiring, score lines, coach lines |
| `dev/` | a bench: every face on one page, without the shell. Also used by `View.test.tsx`. Never part of the app |

## Good to know

- **Hidden means absent.** `viewFor` replaces the position and name of a boat that is still afloat with `HIDDEN`, and the chart draws
  no element for it. There is nothing to find in the DOM, in a label or in `session.view`. A loose hit does not say which boat it
  belongs to. The bot gets the same view.
- **A volley reveals something, so it is final.** The shell shows "Can't be taken back" and nothing appears until the server has it.
- **`legalMoves` is a sample.** There are up to 41,664 volleys; `multiStep` makes the shell leave the check to the engine.
- **The arrangement is proposed all the time**, so *Drop anchor* works at once. It is only proposed again when it changed. An
  unfinished arrangement survives leaving the match, not a reload: a reload deals a new one.
- **Move codes:** `p` and five times two base-36 digits and a direction; `f` and two base-36 digits for each pebble.

## Differences from the spec

- `art.tsx`, `usePlayback.ts` and `dev/` are extra files, to keep `View.tsx` readable.
- The board kit adds "hit", "miss" and "lined up" to a cell's label by itself. Some labels therefore say it twice in different words
  ("splash, miss").
- Pebbles in hand are drawn solid on top of the board kit's pale ghosts, which were hard to count on fog.
- The otter that peeks over the edge appears on both charts: always the one whose waters these are.
- After the end, a row under the strip lists the five boat names.

## Later (spec 11.6)

1. No touching, then Salvo.
2. Big chart with single shots.
3. One-phone mode, when core and the shell allow it.
4. Harbour log.
5. Name your own fleet.

## Checking it

`node scripts/check.mjs table-sea-battle`, `node scripts/play.mjs table-sea-battle` (about three minutes once it has a browser). All
faces at once: `node scripts/shot.mjs /src/features/table-sea-battle/dev/demo.html --w 360 --full`, with `?play=1` for a volley.
