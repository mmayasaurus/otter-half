# Kettle Stops (`rpg-campfire`)

The camp on every Adventure expedition: a vignette by the fire, one useful job each, what the two jobs turn into, a few
lines of banter, and one question from the Kettle that both partners answer under a lid. Spec:
`docs/specs/rpg/rpg-campfire.md`.

## Routes

| Route | Screen |
|---|---|
| `/f/rpg-campfire/r/:runId` | One camp: settle, actions, outcome, Kettle, banked. The permanent address of that night. |
| `/f/rpg-campfire/evening/:runId` | The Kettle alone, after a Mooring Festival (a finished `tieup` run). |
| `/f/rpg-campfire` | The Kettle shelf: under the lid, kept evenings, the camp book. |
| `/f/rpg-campfire/night/:runId` | One kept evening. |

## Files

| File | Holds |
|---|---|
| `types.ts` | document shapes |
| `camp.ts`, `deal.ts`, `adapt.ts`, `keep.ts`, `shelf-view.ts`, `gain-text.ts`, `say.ts` | the rules, pure |
| `campfire.ts` | every write, with its dependencies passed in; tested with two fake phones |
| `useNight.ts` | the only file that uses the kits' hooks for a night; runs `campfire.ts` with the app's data layer |
| `Camp.tsx`, `Actions.tsx`, `Outcome.tsx`, `Kettle.tsx`, `forms.tsx`, `Shelf.tsx`, `Evening.tsx` | screens |
| `content/` | 60 Sparks, 60 Embers, 15 results, whistle lines, fallback camp, banked lines, banter with Fray |
| `strings.ts` | every other word |

## Data

`rpg-campfire.nights/{runId}` (shared, compare-and-set), `rpg-campfire.answers/{runId}.{memberId}` (shared, written by its
author only) and `rpg-campfire.drafts` (private). Other modules may read the first two under the spec's two rules: show
text only when both answers exist, and list an evening only when both have `keep === 'keep'`.

Everything that may happen once hangs on a compare-and-set that one phone wins: creating the night (`ifRev: 0`),
settling the jobs, `lidAt` (which counts `rpg.kettle` and writes the Yarn line) and `rpg.finishRun`.

## Decisions and deviations from the spec

- **Paws** are raised to 3, never lowered: a party with a Knack may hold 4. The "Paws back to 3" chip shows only when
  they went up.
- **The shared Pearl comes when the fire is banked**, not when the lid lifts: `jointAct('run.<id>')` on an open run makes
  the kit refuse `finishRun` for good. See `docs/requests/rpg-campfire--joint-before-finish.md`. A lid that lifts after
  the stop is finished pays at once, as the spec says.
- **Banter with Fray.** The packs' banter is written for two speaking heroes and Fray never speaks. While Fray holds the
  second place, six exchanges of this module are used, with Fray's half as stage directions.
- **Banter variants** that share a line (one per Temperament) count as one exchange for "not heard yet".
- **Questions that were dealt and passed** are avoided while unseen ones remain, then come back; the spec removes only
  answered ones. A chapter's own question wins on every second night whichever depth has its turn.
- **"Pass the kettle"** folds the question away and leaves "Bank the fire" as the main button, instead of finishing the
  run itself: passing must write nothing.
- **With the keyboard open**, "Seal it" is repeated in the footer beside "Bank the fire", so it is never covered.
- **Settling for an absent partner** waits until they have been away from this fire for 2.5 seconds, so a reload does not
  hand their job to their usual one.
- **A stop off the path** has no supplies to change; it gives "Good company" and the usual XP.
- **"Bank the fire" turns primary at the Kettle**; before that it is a quiet button.
- **After the fire is banked** the picture shows the partner if they took part or answered, and Fray otherwise.
- **Lodgers:** nobody can say yet who lives at the Ropewalk, so vignettes for lodgers stay out of the pool (spec 11.4).
- **Burning** sends sparks up from the buttons; the answer cards themselves belong to the kit's panel and do not curl.
- **A finished camp without a night** (banked before one could be written) still gets one when somebody opens it, so the
  Kettle can ask. Its jobs are not settled afterwards.

## Known gaps

- Not tried on a real phone: the layout with the on-screen keyboard open, text at 200 percent, a screen reader.
- The hub's Kettle row reads this module's answers; the two have not been run together in one scenario.

## Later

Deep Coals; packed meals from `rpg-galley`; legend seeds that go on across nights; questions from lodgers and choosing one
of two names; Hearth level effects.

## Checks

```bash
node scripts/check.mjs rpg-campfire
node scripts/play.mjs rpg-campfire            # two phones; add --w 360 --theme dark
```
