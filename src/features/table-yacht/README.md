# Yacht Dice (`table-yacht`)

The public-domain five-dice game. Thirteen turns, up to three rolls each, thirteen drawers that are each filled once. Both
of you have your own card and your own dice and may play at the same time or days apart. Practice is turn about with the
Tide. Spec: `docs/specs/table/table-yacht.md`.

## What is built

- Classic, with a partner or against the Tide at three levels, also with no signal. Head Start of 20 points, five rules
  pages with pictures.
- Tap dice to hold them; every open drawer shows what the dice would pay; choosing a drawer and **Score it** are two steps.
- A bonus meter with a pace word, a chase line once the other card is full, short remarks on good and hopeless throws.
- The partner in one row at the top: total, drawers left, their dice. Their rolls and scores play there and never touch my
  dice, holds or choice. Both cards side by side with a turn ribbon and every roll.
- A roll is shown only once the server has it. Until then the old dice shake.
- My best card, private to me. Result card with four rows, luck and up to four kinds of moment.
- A finished card waits with a sleepy otter; on a tall phone two otters watch the dice over a ledge.

## Files

| File | |
| --- | --- |
| `points.ts`, `rules.ts` | what dice are worth; the engine, and `after()`, the position one event later, for playback. Pure |
| `story.ts` | chase, pace word, remarks, moment, score lines, feats, best card, coach lines. Pure |
| `bot.ts`, `bot.worker.ts` | the Tide: exact odds for one turn, plus what a drawer is worth when kept |
| `content.ts` | every string |
| `View.tsx` | the table: local holds and choice, playback, status line |
| `Drawers.tsx`, `PartnerStrip.tsx`, `BothCards.tsx`, `marks.tsx`, `demos.tsx`, `yacht.css` | its parts, the drawings, the pictures of the rules, the few keyframes |
| `best.ts` | `table-yacht.best/{member}`, private: the only document this module writes |
| `def.ts` | the wiring for `<TableGameScreen>` |
| `golden.ts` | three whole games for the tests |
| `dev.tsx` | `/f/table-yacht/dev/<scene>`: fixed states for `scripts/shot.mjs`; not in a build |

## Where it differs from the spec, and why

- **Remarks after a throw** ("All five in step, like ducklings.") are more than the spec's single line. They follow the
  seat's own turn, so nothing the partner does changes them. They come before "Pick a drawer for these.".
- **The moment line** about a bonus is used only when the winner has it, and lines about both cards only for full cards.
- **The very first card** gets "First card on the shelf", for which the document has an optional `first: true`. A practice
  slot always has the same match id, so there the dice seed tells one match from the next.
- **The Total is a button.** 3.3 says it is not, 3.4 says the sheet opens from it.
- **Rolls are fetched when the sheet opens**, not when the button is tapped: the button shows how many there are.
- **The strip says "7 left"** on narrow phones; a screen reader always gets the long form.
- **Drawer rows start at 50 px**, not 52, with 4 px gaps, so that everything fits 360 × 640 with two-line labels.
- **A roll is read out by the shell's own log.** The module adds the best open drawer and, after a score, the total.

## Not built

Riders in the spec: **Lower Deck** and **Duet**. The rules, their golden games and fuzz tests are in; there are no presets
and no screens for them. The shell passes on only rules that have a rule spec, so both need specs for `card` and `play`.

Later in the spec: the joker rule in Our Rules, other traditional cards with 12 or 15 drawers, passing one phone round.

`docs/requests/table-yacht--mode-in-setup.md` asks core for the mode of a match in `setup`; until then the Tide's first move
in practice is `{ t: 'turns' }`, which only sets the pace.

## Checks

`node scripts/check.mjs table-yacht`, `node scripts/play.mjs table-yacht`, and for practice
`node scripts/play.mjs table-yacht --unpaired --file src/features/table-yacht/e2e.solo.play.mjs`.
