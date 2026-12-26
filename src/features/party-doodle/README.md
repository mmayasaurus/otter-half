# Doodle Drift (`party-doodle`)

Draw a secret word, let it float, and your partner watches the ink appear and has three guesses. One shared run, a
growing gallery, and live sets with wet ink. Spec: `docs/specs/party/party-doodle.md`.

## What is built

All of v1, including the "if time allows" list:

- **Lobby**: run strip, waiting doodles, doodles that came back, floating row (five at most), live sheet, settings.
- **Easel**: three words (easy, medium, hard), one reroll, own word, Draw or Describe, a pad with a 75 s, 150 s or no
  timer. The offer lives in a private document and the drawing on the device until "Send". Offline it is packed and
  leaves by itself.
- **Round**: replay or clue cards, letter blanks, three guesses, warm feedback, hints, "I'm stumped", take it back.
- **Doodle card**: word, drawing, verdict, points, run, stamp, heart (with a keepsake), rewards.
- **Gallery** by month with filters, **bottles**, **live sets** of 2, 4 or 6, **Moonpath** launch and hand-back.
- 600 words and the copy banks, linted by `content/content.test.ts`.

## Where things are

| Folder | What |
|---|---|
| `logic/` | pure rules with tests: the game, veil, matching, words, totals, live set, views |
| `store/` | documents: drafts, sending, rounds (the only file on the Match kit), settling, gallery, sets |
| `hooks/`, `screens/`, `ui/` | the interface |
| `content/` | word files and lines; row numbers are card ids and are never reused |

Three rules hold it together:

1. **The word is veiled.** `logic/secret.ts` is the only way to it. A guesser gets it only after the outcome;
   `screens/GuessView.test.tsx` checks the page. This is an honour system, not encryption.
2. **A round counts once.** `store/settle.ts` writes the gallery entry (`ifRev: 0`) and the totals in one batch. Nothing
   else may change the totals.
3. **A round pays each of us once.** `finishForMe` calls `finishPlay` on the first view of the result.

## Different from the spec, and why

- **Notices** use the Match kit's `notice` option, which did not exist when the spec was written: "Mia drew you a doodle",
  "Your doodle came back". They never tell the outcome. A dropped round and a finished live round send none.
- **A finished drawing opens as the finished picture** with "Play it back" (`ui/FinishedPage.tsx`). The kit's replay with
  `autoPlay={false}` starts on an empty page, which made a poor gallery card.
- **Resting words are let go on every lobby visit**; the rest of the housekeeping waits five minutes between two runs.

## Known gaps

- The Shell toast shows the play kit's internal reason ("party.finish.quick"). The fix belongs to the kit; see
  `docs/requests/party-deep-dive--reward-reasons.md`.
- A crash between the payment and the "seen" mark shows a result as new once more. It never pays twice.

## Later

Constraint cards, a write-draw-describe chain, finish my drawing, a letter rack, drawer reactions in live rounds, a solo
mode, alternates on bottles, sharing as a picture, more word packs, a home-screen widget.

## Checking it

```bash
node scripts/check.mjs party-doodle
node scripts/play.mjs party-doodle
```
