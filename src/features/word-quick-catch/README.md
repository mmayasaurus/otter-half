# word-quick-catch: Quick Catch

A letter washes up with six categories. Each partner fills a net in secret whenever they have a minute; once both nets
exist they open side by side and each partner judges the other: **Accept** or **Really?** Three rounds make a cast.
**Clash** pays for different answers, **Same Net** for matching ones.

Spec: `docs/specs/word/word-quick-catch.md`. Kits: `word-kit` (stems), `word-play-kit` (tiles, timer, how-to, settings),
`word-duo-kit` (strict sealed rounds, reveal card, waiting panel, rewards).

## Where things are

| Path | What |
|------|------|
| `config.ts`, `types.ts` | constants (4.1), documents and view types (5) |
| `logic/answers.ts` | tidying, "is it on the letter", the all-letter bonus, same / look the same / different |
| `logic/score.ts` | round and cast scoring, tiers, practice score, keeper feed text |
| `logic/draw.ts` | letters by weight, the category pool, drawing 3 × 6 |
| `logic/phase.ts` | round phases, the next action, marks, the home card's `glance` |
| `logic/custom.ts` | rules for a category of our own |
| `data/packs.ts` | 310 categories in seven packs (loaded lazily) |
| `data/strings.ts` | all copy, linted by `@/core/copy` |
| `store.ts` | every read, write, notification and reward; `useCast(id)` is the one view of a cast |
| `App.tsx` | routes, and `Keeping`: one headless component per open cast |
| `parts/` | shared pieces; `parts/next.tsx` holds the words, label and handler of "what to do next" |
| `screens/` | one file per screen; `Play.tsx` is shared by casts and practice |
| `e2e.play.mjs` | a whole Clash cast on two phones |
| `e2e.more.play.mjs` | Same Net, no clock, clock running out unattended, own categories, keepers, letting go, practice |

Run the second scenario with `node scripts/play.mjs word-quick-catch --file src/features/word-quick-catch/e2e.more.play.mjs`.

## Data

Collections `word-quick-catch.games | .sealed | .runs | .sheets | .marks | .stars | .cats`, exactly as in the spec. `runs`
documents are private on every write. After a net has been handed in, `store.ts` refuses further draft saves for that
round (`closing`), because a late merge would bring the run back as a shared document.

`logic/` is pure. Scores are derived from both nets, both sheets and the marks until the cast is wrapped; after that
`final` in the cast document is the only truth.

## Differences from the spec, and why

- **The curtain shows "6 of 6 answers" without the seconds.** 3.4 (d) asks for "in 58 s", while 2 and 6.3 say the
  time a partner took is never reported. The rule won. `ms` is still stored in the net.
- **Background work runs for every open cast from `App.tsx`**, not only on the Lobby and Cast screens, so an expired
  round, a missing stamp or a wrap-up is dealt with on any screen of the module. A wrap-up that gets no answer is
  retried after 15 seconds as well as on the next visit.
- **An appeal starts from a button in the challenged answer** instead of a tap on the row: the row already expands its
  category on a tap, and a button says what it does.
- **The round sheet is six stacked rows of two cells**, not a strict table: at 360 px a five-column table cuts answers.
- **After Really? the stepper stays on the category** and offers "Fine, I'll allow it" and Next, so the eyebrow gets
  its moment and a slip is one tap to fix.
- **`reallys` in `final` counts the challenges still standing when the cast is wrapped**; withdrawn ones are forgiven.
- **When nothing else is left, a recently used category may come back.** With one small pack on, excluding recent ones
  could leave fewer than 18 to draw from.
- **Practice leaves the Us pack out until there are two of you.**

## Not in v1 (the spec's "later" list)

Live mode, a lightning round, answer memory, auto-wrap of forgotten casts, opt-in and seasonal packs, gifted categories,
and a fair-play handicap.
