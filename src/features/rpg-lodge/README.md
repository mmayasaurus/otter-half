# rpg-lodge: The Ropewalk

The shared base of the Adventure, at `/f/rpg-lodge`. One rope shed per Raft: six stations the couple builds up with
what came loose on their travels, a door with coat pegs for errands, a spare bunk after every tied harbor, and a beam
with everybody's names in it. Reached from the hub (`listed: false`). Spec: `docs/specs/rpg/rpg-lodge.md`.

## What is built

| Path | Screen | Files |
|---|---|---|
| `/` | The shed: Marigold's line, the scene, dockets on the door, who is in or out, the spare bunk, the six stations | `Shed.tsx`, `Errands.tsx` |
| `/s/:stationId` | Station sheet: now and next, the pile, steppers, plaque, "Use it" | `StationSheet.tsx`, `Plaque.tsx`, `hop.ts` |
| `/errands/:slot` | Errand board | `Errands.tsx` |
| `/docket/:timerId` | One docket, the same paper on both phones | `Docket.tsx` |
| `/bunk/:chapterId` | Two sealed picks, one lodger; one tap when alone | `Bunk.tsx` |
| `/lodgers`, `/lodgers/:id` | Who lives here | `Lodgers.tsx` |
| `/beam` | Every finished level as a notch | `Beam.tsx` |
| over `/` | The ceremony of a new level, once per phone | `Ceremony.tsx` |

- `model.ts` holds every rule as plain functions; `deeds.ts` holds every action without React; `adapters.ts` is the only
  file that knows how content is shaped; `lodge.tsx` gathers what the screens read.
- `strings.ts` and `chatter.ts` hold every sentence. `strings.test.ts` lints all of it.
- Shared state lives in `rpg-save`. Own data: `rpg-lodge.seen/{memberId}` (private: levels, dockets and lodgers already
  shown) and the device preference `rpg-lodge.pending` (a contribution whose answer never came).

## Things worth knowing

- **A lost signal.** `rpg.contribute` answers `offline` also when only the answer got lost. The note is kept then, and the
  same key is asked again when the signal returns and before any other contribution. A key is never paid twice.
- **Dockets are computed, not stored.** After a claim the finds are worked out again from the timer with `resolveTimed`,
  so an opened docket reads the same on both phones and without a signal.
- **Who tells.** Only the phone whose claim landed writes the Yarn line and the digest notice. The feed line of a new
  level belongs to `rpg-save`.
- **A ceremony follows the seen document.** After a reload that document can show an older self until the waiting write is
  back on top of it, so a ceremony that turns out to be watched takes itself down.
- **The first visit** starts from what is there. Nothing old is celebrated; an errand nobody opened is on the door.

## Deviations from the spec

- `deeds.ts`, `lodge.tsx`, `bits.tsx`, `hop.ts` and `lodge.css` are extra files; the spec put their content in `App.tsx`,
  the sheets and `model.ts`.
- The spec's fallbacks for missing kit functions (C1 to C4, S1 to S3) are not here: the kits ship all of them.
- A level made only of leftovers has no plaque. The beam shows it with "From what was left over", and with the time of
  the plaque before it, because `useStations()` does not expose `builtAt`.
- `ErrandDef` has no description, so the six lines are in `strings.ts`. An errand without one shows none.
- "And?" also steps back through what a lodger said earlier, because each has one line per warmth.
- Pick lists of chapters 4 to 6 work too. Those lodgers use the general lines.

## Known gaps

- "Use it" buttons appear as soon as the other feature is registered. The stove and the plots also need chapter 2 tied.
- The effect of a station level is up to the feature named in section 4.2 of the spec. Here it is only a sentence.
- Loading and error states come from `RpgNotice`. `shed.test.tsx` renders the shed without content and without plans; the
  loading notice has no test of its own.

## Later

Stores with Bosun Thistle, the Hearth shelf of settled Snarls, lodger perks, art for levels 4 and 5, a festival dressing,
choosing your own send-off line, a note in the coat pocket, pair chatter, chatter for chapters 4 to 6, regional errands
with their own dockets, a scrapbook of favorite dockets.

## Development

- `/f/rpg-lodge/dev/seed` makes a campaign and a Tender, ties the harbor and fills the satchel.
  `?with=part,bench,later,bunk,out,back` adds something to look at, `&to=/s/hearth` (or `docket`) opens a screen.
- `/f/rpg-lodge/dev/quick?s=40` offers an errand that takes 40 seconds.
- `node scripts/check.mjs rpg-lodge` and `node scripts/play.mjs rpg-lodge`.
