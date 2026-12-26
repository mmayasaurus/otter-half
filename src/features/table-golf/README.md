# Golf (`table-golf`)

Six cards each, face down. Draw or take, swap or throw back, match columns, close at the right moment. Fewest strokes over
one, three or nine holes wins. Spec: `docs/specs/table/table-golf.md`.

## What is built

| File | What it holds |
|---|---|
| `rules.ts` | The engine as a `TableGame`, plus `stepView` (plays one event on a masked position) and `finishedHole` |
| `report.ts` | Hole card lines, result breakdown, feats, luck, the coach's line |
| `content.ts` | Every word on the screen, the presets, house rules and rules pages |
| `bot.ts`, `bot.worker.ts` | The Tide: Ripple, Swell, Surge. It sees what its seat sees |
| `def.ts` | Wiring for the table shell |
| `View.tsx` | The table: what a tap means, what is drawn where |
| `Cards.tsx`, `Strip.tsx`, `HoleCard.tsx`, `demos.tsx` | A grid of six and the piles, the info strip, the card between holes, the rules pictures |
| `usePlayback.ts`, `useCount.ts` | Plays a commit event by event and deals a new hole; a number on its way to another |
| `dev/` | `demo.html` shows every face without the shell: `node scripts/shot.mjs "/src/features/table-golf/dev/demo.html?only=place,last"`, `?play=10` loops one commit |

The module writes no documents. It keeps one device preference, `table-golf.holes-seen` (which hole cards were put away).

Two things to know before changing it:

- The commit that ends a hole has already dealt the next one, so the end can only be shown from its events. That is what
  `stepView` is for: folding a commit's masked events over the view before it gives the view after it, and a test holds it to that.
- Face-down cards are hidden from their owner too (`HIDDEN`). The one private card is `held`.

## Deviations from the spec

- **Own grid and pile buttons** instead of `CardGrid` and a tappable `Pile`: the spec's names ("Draw from the stock, 27 cards.
  This can't be undone."), row gap, `aria-pressed` and arrow keys are not available on the kit's (the fallback in 11.4).
- **The count sits in the pile's badge**, not in its label ("Draw" with a 27 on it).
- **`report.ts`** is split from `rules.ts`, so the engine stays readable.
- **The coach** gets no names from the shell, so its closing line says "They're showing…". It does not advise matching a two,
  or a king that gains nothing.
- **"The other side is next"** is nameless when the engine refuses a move; the table itself uses the name.
- **A luck row** is called "Kings and twos" when there are no jokers in the deck.
- **The Below sea level feat** follows the lowest score of the match.
- **Two turned cards** flip 70 ms apart (the kit's stagger) rather than 120.

## Known gaps

- At 200 % text the labels under the piles are not dropped; they stay at their size.
- The "pair of twos" remark is once per visit to a match, not once per match across reloads.

## Later (from the spec)

One-phone mode; a sudden-death hole for level matches; four-card and nine-card layouts; stepping through a finished match; a
lifetime count of holes at sea level.
