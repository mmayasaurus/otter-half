# Mancala (`table-mancala`)

The classic public-domain sowing game for two: six houses and a store each. Pick up a house, drop the pebbles one by one,
go again when the last one lands in your store, scoop when it lands in your own empty house.
Spec: `docs/specs/table/table-mancala.md`.

## What is built

- Classic (four pebbles) and Three pebbles; with a partner, apart or together, and practice against the Tide at three levels,
  offline too. Head Start of 2 or 4 pebbles, loser starts, four rules pages with pictures.
- Tap to sow, or hold any house on either row to see where its last pebble lands. Learners get lit rims, a star on houses
  that end in the store, one coach line at a time and, in practice, a warning about the house the Tide is after.
- Sowing, scooping and the final sweep are played pebble by pebble, with a chime that climbs through a chain and the partner's
  paw (or the Tide's wave) carrying the pebbles.
- Result card lines that add up to the stores, and seven moments ("Scooped 14 in one go").

## Files

| File | |
| --- | --- |
| `rules.ts` | the whole engine, `preview`, coach line, moments, score lines. Pure; also runs in the bot's worker |
| `steps.ts` | engine events to board-kit animation steps |
| `bot.ts`, `bot.worker.ts` | evaluation, move order and depths for the Tide |
| `content.ts` | every string |
| `View.tsx`, `board.tsx`, `Demo.tsx` | the table, the parts it shares with the rules pictures, the pictures |
| `def.ts` | the wiring for `<TableGameScreen>` |

The module stores nothing itself. Core keeps the match, its turns and the practice slot; a sowing is written as `1` to `6`.
`preview()` runs the real `apply()`, so chips, spoken labels, stars and coach lines cannot disagree with the rules.

## Where it differs from the spec, and why

- **Moments carry no name** ("Scooped 14 in one go"). `def.feats` is not given names, and the feed appends the line to one
  that already names the winner.
- **Learners see a lit rim instead of the kit's `legal` dot.** The dot sits in the middle of a heap and looks like one more
  pebble, on a board made for counting.
- **Spoken labels of the partner's houses also say where they would end**, so that a hold shows nothing a screen reader misses.
- **The lobby's blurb and empty state are the shell's and the catalog's**; `def` has no field for the spec's sentences.
- **"×3" floats as the chain's chime ends** rather than with it, because one commit is one animation run.
- The dry capture and the swap (engine only) have their own preview and refusal lines.

## Not built

- Riders `six-seeds` and `empty-capture`: the engine and its tests support both, but `src/kits/table-core-kit/catalog.ts` marks
  the presets `later`. To ship one: ask for that mark to go, then add the preset and the rule spec in `def.ts`.
- Later, as in the spec: swap after the first move (engine done, no button), Us vs the Tide, one phone for two, and stepping
  through a finished match.

## Checks

`node scripts/check.mjs table-mancala` and `node scripts/play.mjs table-mancala` (two phones: a whole match, rematch, a
chain made while the partner is away with a reload and an undo in it, Catch-up, a held sowing, offline practice).
