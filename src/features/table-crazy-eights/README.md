# table-crazy-eights — Crazy Eights

One deck, seven cards each. Follow the suit or the rank; an eight goes on anything and names the next suit. Whoever empties
their hand scores what the other still holds. Spec: `docs/specs/table/table-crazy-eights.md`.

## What is built (all of v1)

- **Rules** (`rules.ts`): one pure `TableGame`. Up to three draws a turn, two reshuffles a hand, the count after two dry passes,
  games to 50 and 100 and a single hand, a mask that hides the other hand, the stock and drawn cards.
- **The table** (`View.tsx`): both hands, stock, pile, the suit badge and one plain sentence about what fits. Tap to lift, then a
  second tap, the pile, a drag upwards or **Play**, whichever the situation asks for. An eight opens four suit buttons.
- **Between hands** (`Between.tsx`): the leftover cards turn up one by one with a running total, then the race. Whoever did not
  win deals. After the match the same picture is the board to look at.
- **Alone**: practice against the Tide at three levels, without a connection, with its hint.
- **Rules sheet** (six pages, four little tables), learner lines, score lines, luck report, four feats, card backs.

Documents, notices, take-back, Catch-up, Shells, stats and the result card belong to the table kits. This module writes nothing.

## Files

| File | What it holds |
|---|---|
| `feature.ts`, `App.tsx`, `def.ts` | manifest, screen, wiring |
| `rules.ts` | the rules and move codes. No React; runs in the Tide's worker |
| `content.ts`, `lines.ts` | every word; the table line and the learner lines |
| `report.ts` | score lines, luck report, feats |
| `tapPlan.ts` | what a tap means under each confirm policy |
| `View.tsx`, `SuitPicker.tsx`, `Between.tsx`, `crazy.css` | the table |
| `usePlayback.ts`, `reveal.ts` | what moves when, event by event; the timing of the count |
| `demos.tsx` | the pictures of the rules sheet |
| `bot.ts`, `bot.worker.ts`, `connect.ts` | how the Tide judges a card; its worker; its patience before a deal |
| `*.test.ts(x)` | golden deals and hands, laws, fuzz runs, the Tide's strength, the View in a simulated DOM |
| `dev/demo.html` | the View without the shell, in 360 × 436 boxes: `node scripts/shot.mjs /src/features/table-crazy-eights/dev/demo.html --w 360 --full`. `?only=ten,twenty` picks scenes, `?play=eight` repeats one commit (`play`, `eight`, `draw`, `shuffle`, `out`) |
| `e2e.play.mjs`, `e2e.helpers.mjs` | two phones; `--unpaired` plays a hand against each level of the Tide without a connection |

## Where it differs from the spec

- **`namedBy`** is one more field of the position. "named by Robin" cannot be told from the other fields after a pass.
- **The Draw button sits in the tools row**, not as a pill under the stock; the stock itself is a button too. The spec names both
  places, and there is only room for one at 360 × 640.
- **Raised cards.** The cards kit dims what does not fit but cannot raise what does. `View.tsx` sets the CSS property `translate`
  on the kit's `[data-hand-index]` elements (the kit only uses `transform`). If the kit changes that attribute, cards stop
  rising and nothing else happens.
- **The count is capped at 1.25 s** instead of 2 s, because the shell waits a limited time for a commit to be shown.
- **An eight lands like any other card**; the slow half-turn is not something the kit's flights can do. The suit still blooms
  from the pile into the badge. The pile does not wobble before a reshuffle.
- **Luck report:** the card shows my own number first, so a pair in the "Usual" column could be read the wrong way round. Expected
  eights are a line of their own, with a number for each.
- **A single hand** has one score line, "Cards left over", which shows how many cards were left, not points.
- **The Tide waits 4.2 s before it deals**, or its deal would cover the count.
- **A hint is shown** (a sentence and a raised card), although the spec lists hints as later: the shell offers the button for
  every game with a Tide.
- **A wrong card** answers with the shell's quiet tap sound.

## The Tide, measured

Share of decided single hands over 1,000 self-played games: Surge beats Ripple 79 %, Swell beats Ripple 75 %, Surge beats Swell 55 %.

## Known gaps

- Screen readers hear "playable" and "not playable right now" for each card in the kit's words, not in ours.
- The first deal is shown once per phone and match (remembered on the phone). A phone that joins later finds the hand there.

## Later (spec 11.6)

Action cards, the "How many draws?" choice, one phone for two, hints in the voice of a chosen level, a history of the hand under
the pile. None of it is visible or half-built.
