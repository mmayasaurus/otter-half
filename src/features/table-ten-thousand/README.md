# Ten Thousand (`table-ten-thousand`)

The public-domain dice race for two: throw six dice, set aside what scores, then bank the basket or roll what is left. A
throw with nothing to keep is a wave and empties the basket. First past the target gives the other one last turn.
Spec: `docs/specs/table/table-ten-thousand.md`.

## What is built

- Classic (to 5,000) and To 2,500, with a partner, apart or together, and practice against the Tide at three levels. Head
  Start of 500 points, five rules pages with pictures.
- Tapping one die of a set takes the whole set, tapping a die that scores nothing says why, and "Pick all that score" takes
  the lot. The partner sees the pick as dashed rings while it is being made.
- The basket adds up the sets by name and shows how rough the next throw is: a word and a wave for everybody, a percentage
  while hints are on.
- A roll is shown only once the server has it. Until then the old faces shake, for the eye and for a screen reader.
- Result card with turns, best turn and hot dice, busts beside what the odds promised, and moments of the winner.

## Files

| File | |
| --- | --- |
| `rules.ts` | the whole engine: scoring, picks, bust chances, last turn, playback frames, score lines, luck, moments. Pure |
| `bot.ts`, `bot.worker.ts` | what a basket and a throw are worth to the Tide |
| `content.ts` | every string |
| `View.tsx`, `Basket.tsx`, `demos.tsx`, `table.css` | the table, the basket card, the pictures of the rules, the few keyframes |
| `def.ts` | the wiring for `<TableGameScreen>` |
| `e2e.play.mjs`, `e2e.solo.play.mjs` | two phones; practice without a signal against each level |

The module stores nothing itself. Core keeps the match, its turns and the practice slot.

## Where it differs from the spec, and why

- **There is one rule spec, `target`.** The spec asks for none, but the shell passes on only rules that have a spec, so
  "To 2,500" would have been played to 5,000. It follows that Tweak and Our Rules offer "Play to".
- **"Roll the rest" with nothing picked is dimmed, not disabled.** It can be pressed and says what is missing.
- **Expected busts are a line of the luck report** ("Busts by the odds"), not its `expected` column. That column holds one
  text for both seats, and the card puts "me" on the left, so two numbers in it would swap owners on one phone.
- **The sea state waits for a pick.** Before one there is no next throw to describe.
- **A roll that is refused or held offline gives the pick back** as a bank, so that no roll goes off by itself later.
- **The rules pages show Classic values**; demos are not told the rules of a match.
- **On the last turn the track has no dashed gap** to the score to beat: `RaceTrack` has no such prop. The line above the dice
  names the number instead.
- **All moments belong to the winner**, because the feed adds them to a line that already names the winner.

## Not built

Later, as in the spec: To 10,000, an opening score, doubling fours, 500 for three pairs, Us vs the Tide and one phone for two.
The engine and its tests already take the target, the opening score and both scoring options.

## Checks

`node scripts/check.mjs table-ten-thousand`, `node scripts/play.mjs table-ten-thousand`, and for practice
`node scripts/play.mjs table-ten-thousand --unpaired --file src/features/table-ten-thousand/e2e.solo.play.mjs`.
