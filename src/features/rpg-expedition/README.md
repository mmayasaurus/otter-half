# rpg-expedition: the node map

The trail two Tenders climb row by row. Each stop opens a run that a sibling feature plays (`rpgLinks.run(run)`); this module draws the road,
decides nothing twice, and plays the two quiet kinds itself: Barnaby's stall and the cache. Spec: `docs/specs/rpg/rpg-expedition.md`.

## Routes under `/f/rpg-expedition`

| Path | Shows |
|---|---|
| `/` | whichever chart matters now, drawn in place (`resolveEntry`), or "No chart unrolled" |
| `/e/:id`, `/e/:id/brief`, `/e/:id/summary` | Briefing on a first visit, Map, Summary |
| `/r/:runId` | trader and cache runs; every other kind is sent on to its own feature |
| `/dev` | development builds only: a practice chart, and a stop finished without playing it |

## Where things are

- `logic/`: pure and tested. `flow.ts` is the only file that knows every state of the road (entry, dock, button, follow-ups); `adapt.ts` is
  the only one that reads pack fields that may be spelled differently.
- `data.ts`: every write. An effect either phone may notice is claimed in `rpg-expedition.trips` first and done second.
- `road.tsx`: joins the kits' hooks with this module's documents into one object, `Road`, which all screens read.
- `useOpening.ts`: what a tap on the map does. `screens/`: what it looks like.

## Documents

`rpg-expedition.trips`, `.waymarks`, `.stalls`, `.caches`, `.kitlog`: see `logic/types.ts`. **Read contract:** `rpg-hub` may read `trips.follow` (node id
→ run id of the stop's second half). `rpg-gear.packs/{memberId}` is read here and never written.

Presence key `rpg-expedition.map` holds the expedition whose chart is open. Channel `rpg-expedition.look` shows which stop the other one is reading; it is
silent while a fork is undecided, where it would give a pick away.

## Different from the spec, and why

- `trips.claims` also holds two notes, `full.<row>` and `tide.<runId>`, so that the other phone can say that the Tether had no room and that there were
  supplies to lose. `caches.took` holds who chose which basket: the run itself does not keep it.
- "A roll of 12 or more" is `band: 'flourish'` in the engine, so that is what the highlight looks for.
- A regroup keeps no Yarn details, so the "closer than it looks" highlight only comes from an untangling that was won.
- The stall skips a material that is already on the table when it fills up to four goods.
- After a reveal the outcome line stays on the dock while the run is open, so a phone that comes late reads the same sentence.
- The Waymarks button floats over the chart instead of sitting in the header, where it squeezed the title at phone width.
- A note that opens on arrival unfolds by itself for its reader; the author, who knows what it says, only sees the open tag. The phone that opened the
  stop waits with walking in until the note is put away.
- The practice chart belongs to chapter 90. The paying side of `rpg-save` only loads chapters up to the campaign's own, so the practice cache
  hands out what you picked and none of its loot table. Real chapters do load there; `data.test.ts` covers a cache with loot.
- `/dev` has no Ashore switch and no clock: Ashore is a platform setting, and "Let the wait pass" moves the stored times instead.

## Known gaps

- Packing is two writes in `rpg-save`. On one phone every caller shares the load in flight, but an app closed after the supplies went aboard and
  before that was noted can load the same pockets again (at most 9 of a kind). `docs/requests/rpg-expedition--after-a-stop.md`, point 3.
- Follow-ups have a `free` origin: a chained untangling starts with Tether 0 and without the expedition's buffs.

## Later

Fork and reunite · "a good story" as payment · ingredients as part payment · penciled picks further up · Waymarks from earlier legs on Tending maps ·
a picture of a finished chart to share · weather over the map.
