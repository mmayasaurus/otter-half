# table-liars-dice — Liar's Dice

Two woven cups, five (or three) dice each, and bids about dice nobody can see. Spec: `docs/specs/table/table-liars-dice.md`.

## What is built (all of v1)

- **Rules** (`rules.ts`): one pure `TableGame`. The bid ladder with wild ones, lifts, the die that is set aside, deals that depend
  on match, round and seat only, the mask for the other cup, why-not sentences, log lines, move codes. Classic (five dice) and
  Three dice each, Head Start. The twists **Spot on** and **No wilds** are complete in the engine and tested, but nobody can reach them yet.
- **Two people**: at the same time or one bid at a time. A bid is previewed, then **Make this bid**; it can be taken back until it
  has been seen. A lift takes two taps and cannot be taken back.
- **The table** (`View.tsx`): shake gate, picker that only builds legal bids, ladder peek, this round's bids, three lines of table
  talk (partner only), reveal, recap.
- **Alone**: the Tide at three levels, offline, with hint and undo.
- **Result card**: dice left, good lifts, the "Tall tales" report in the luck slot, feats.
- **Rules sheet**: four pages with small scenes.

## Files

| File | What it holds |
|---|---|
| `feature.ts`, `App.tsx`, `def.ts` | manifest, screen, all the wiring |
| `rules.ts` | the rules. No React; runs in the Tide's worker |
| `report.ts` | Tall tales, score lines, feats, from the final tallies |
| `content.ts` | every word, as data |
| `talk.ts` | which three lines are offered. It knows match and round only, never the dice or the bid |
| `bot.ts`, `bot.worker.ts` | how the Tide weighs a bid; its worker |
| `View.tsx`, `cups.css` | layout, shake gate, arming, focus; motion |
| `useReveal.ts` | plays one commit, stage by stage, from the commit's own events |
| `parts/` | bubble, picker, lift button, recap, cup, badges, popover, rules scenes |
| `dev/` | `demo.html`: every face without the shell; `?play=b5.4` repeats a lift |
| `*.test.ts(x)` | vectors, laws, fuzz runs, the Tide, words, the View in a simulated DOM |
| `e2e.play.mjs` | two phones, a whole match with a known outcome. `--unpaired`: practice alone |

## Things to know

- **The other cup.** `view.cups[other]` is face down until the match is over. The reveal and the recap use `cup` events and `view.last`.
  Never unmask, label, key or log anything else. `View.test.tsx` compares the whole page for two different hidden cups.
- **The gate** is `shakenRound` in the View and nothing else. While it is closed a bid is acknowledged to the shell but not drawn.
- A practice game always has the same `matchId`, so the View is keyed by match, seed words and seat. Without the seed words a new
  practice match would skip its first shake.
- The reveal must stay under the shell's 3,600 ms for six events. It is at most 2,950 ms at normal speed.

## Where it differs from the spec

- **Extra files**: `useReveal.ts`, `talk.ts`, `cups.css`, `parts/Marks`, `parts/Peek`, `parts/Demo`, `dev/`.
- **"Next steps up"** in 3.4 gives "three 5s, three 6s, two 1s, four 2s" as an example. By the rank formula in 4.3 (and the
  conversion table) four 2s to four 6s come before two 1s. The peek follows the formula.
- **Status lines** "Say what you think…" and "Do you believe it?" stand in the bubble, not in the shell's caption strip, where they
  would push away "Taken back" and the like.
- **Tall tales** has four lines, because the result card shows no more: "Bids made" and "Tall ones" became "Tall bids: 3 of 8".
- **Roomy phones** (from 388 × 760) get larger dice and a larger cup.
- **The Tide's suggestion** is written in the bubble ("The Tide would bid four 2s."), because no single control can carry it.
- **Table talk** takes three equal tiles in one row, so all three can be read at 360 px without sliding.
- **The Tide's strength**, measured with the bot kit's own humanizer (600 to 800 classic matches a pair, standard error about 2 points):
  Swell beats Ripple 59 %, Surge beats Swell 53 to 55 %, Surge beats Ripple 67 %. The spec's estimate was 65, 57 and 73.
  Its numbers were kept: Surge wins more without bluffs (73 % against Ripple), but the bluffing is the fun of it.

## Known gaps

- A line of table talk arrives as the shell's postcard, which lies over the lower edge of the table for up to six seconds. On a small
  phone that covers Lowest raise and Lift the cups until it is tapped away or goes by itself.
- If you attach a line of table talk and then rewrite it through the shell's "Add a postcard", the tile still looks chosen. The
  latest text is what is sent.

## Later, in order

1. **No wilds** preset and toggle (engine done, no new screens).
2. **Spot on** preset, toggle, button, rules page (engine, log lines, recap words and feat done).
3. One phone for two, once the kits switch it on.
4. The dice kit's own cup lift instead of our SVG.
5. A round-by-round replay from the result card.
