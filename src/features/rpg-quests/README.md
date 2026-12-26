# rpg-quests: The Slate

The side work of the Adventure: **Odd Jobs** that are often done before they are asked for, **errands** for islanders, and
**Tending**, short visits to islands whose line is tied. Shared state, parallel solo, with a few two-part forms. Route
`/f/rpg-quests`. Spec: `docs/specs/rpg/rpg-quests.md`.

## What is built

| Part | Where |
| --- | --- |
| The Slate: strip with weekday and both doodles, flags, jobs, pair form, on the go, asking, my partner's side, folder | `Slate.tsx`, `Jobs.tsx`, `JobRow.tsx`, `PairForm.tsx` |
| Drawing three jobs a day, nine at most, the page rule, swaps, the pair form | `draw.ts` |
| Counting from the Yarn, receipts and counters. No other feature reports anything | `evidence.ts` |
| Errands: every authored step kind, halves, "one finds it, the other returns it", paying materials, handing in | `errands.ts`, `Errand.tsx` |
| Flags: two up, two a week, 56 days of rest, one digest line | `tending.ts` |
| The margin (16 doodles) and the folder | `Margin.tsx`, `doodles.tsx`, `Folder.tsx` |
| Every write, payout first with a fixed key, slate second | `actions.ts` |
| All reads and the chores of a visit | `context.tsx` |
| The only file that knows how packs are shaped | `normalize.ts` |
| Every sentence, linted as a table | `strings.ts`, `lines.ts` |

Documents: `rpg-quests.board/{memberId}` (one writer, its owner) and `rpg-quests.pair/now` (compare-and-set only). Errands and flags
are quest documents of `rpg-save`. `contract.test.ts` holds what the hub may read.

## Development routes (absent from production)

- `/dev/seed` campaign, Tender and a tied harbor. `?with=busy` adds a morning of work and an errand under way, `?fx=1` the practice
  shoal, `?to=/folder` opens a screen.
- `/dev/morning` writes one entry of nearly every kind for this member; `/dev/finish/:runId` ends an open run well;
  `/dev/day/:n` moves this tab n days.

## Differences from the spec, and why

- `BoardDoc.swaps` is new: a swapped job stays away for twelve draws even when `recent` is relaxed (acceptance item 9).
- The overflow menu is on rows that are not ready. A ready job cannot be swapped, so its menu would hold nothing.
- While an errand is under way its giver repeats the request instead of the current step, which stands on the rope right below.
- Flags share one compact card form: island, title and button in one line, the voice line with "About a minute." under it.
- A pair form whose job has left the content altogether is replaced without a payout: nobody can tell whether a half was in. When
  only the module behind it is gone, a form with a half in it counts as complete, as specified.
- `chapter.unsaid.later` and `finale.latePaw` have no field in `ChapterDef`; `normalize.ts` reads them if they come and knows the two ids
  until then (`docs/requests/rpg-pack-deeps--unsaid-later-and-late-paw.md`). "Did not take part" is read from the Yarn of the last knot.
- `sys-unsaid` is written by nobody so far, so the two-page scene stays in the footer once chapter 8 is tied.

## Known gaps

- Jobs about traders and caches are not drawn: those stops leave no line in the Yarn (`docs/requests/rpg-quests--trader-cache-yarn.md`).
- No cooking jobs: the engine has no such goal (`docs/requests/rpg-quests--cook-goal.md`). Fishing jobs appear with `rpg-fishing`.
- Entries in the folder open the Yarn once `rpg-chronicle` is in the build.
- No shipped pack uses "one finds it, the other returns it" or a step with its own reward; both are covered by unit tests only.

## Later, in this order

The Weekly Sandbar, Old Knots, Far Lines with bunting, Pair Knack re-picks and region-bound jobs, an errand as a two-page keepsake,
answering a doodle with a doodle.
