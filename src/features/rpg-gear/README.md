# rpg-gear: Kitbag and Workbench

What each Tender wears and carries, parcels and gifts between the two of them, the Workbench, and the shared Stores.
Built from `docs/specs/rpg/rpg-gear.md` (v1 scope). Routes: `/`, `/slot/:slot`, `/partner`, `/item/:uid`, `/tidy`,
`/bench`, `/bench/:recipeId`, `/stores`.

## Where things are

| Path | What |
|---|---|
| `copy.ts` | every word, note starters, Bosun Thistle's lines; `copy.test.ts` runs all of it through the domain lint |
| `logic/adapt.ts` | the only file that knows content shapes: names, prices, yields, Twins, recipes, unknown items |
| `logic/bag.ts` | the tray, badges, sorting and filters, "same haul", which things are spare, the 45 and 60 nudges |
| `logic/compare.ts` | the difference lines, from the engine's `deriveStats` with the partner's gear included |
| `logic/craft.ts` | recipe order, stock checks, the seed of a made item |
| `logic/delivery.ts` | giving materials: a two-step saga with a journal, resumable from any point |
| `useGearState.ts` | joins the kit's hooks with this module's three collections; prunes, sweeps and resumes |
| `gear-context.ts`, `actions.ts`, `local.ts` | what screens read; one change at a time; device-local preferences |
| `screens/`, `parts/`, `gear.css` | the interface; every class starts with `gear-` |

## Data

Reads and changes items, materials and heroes only through `@/kits/rpg-save`. Its own collections:

- `rpg-gear.seen/{memberId}`: private. What I opened, pinned and celebrated.
- `rpg-gear.deliveries/{id}`: written by the giver, deleted by the receiver on opening (or by the giver after 30 days).
- `rpg-gear.packs/{memberId}`: up to three supply ids. **Shared read contract for `rpg-expedition`** (spec 4.10); this
  module is the only writer, and nothing is spent here.

## Choices that differ from the spec, or that it left open

- **Twins show one sentence.** The spec asks for the Twin's line and a separate bonus sentence; content has one field,
  `line`, which is the bonus sentence. It is shown once.
- **An unopened parcel is not in the grid.** The spec does not say. Showing it there would give the surprise away, so the
  slot counts leave it out too, and Tidy and the bench picker skip it.
- **The partner's bag filters slots in place**, without an address of its own; the spec gives it only `/partner`.
- **"New" dots go out** when the Bag is left after at least 0.9 seconds, so a quick pass through does not clear them.
- **The offline banner waits 2.5 seconds** while the phone still believes it has a network, so a socket that is merely
  opening does not flash it. A change tried in that window is refused by the kit and nothing is queued.
- **Unknown items** use the compact card, because the full card would have to name a slot nobody knows.
- **One line of Bosun Thistle a day**, picked by the local day, as the spec's formula says.

- **With only parcels waiting**, the empty-bag message and the filters stay away until something has been unwrapped.

## Known gaps

- At 200 percent text the two comparison columns stay side by side (spec 9 wants them stacked). They belong to
  `ItemCard` in `rpg-ui`; nothing is cut off, but long names break inside words.
- The 60 frames a second with 80 items has not been measured on a real phone. Cells are memoised and use
  `content-visibility`; there is no windowing.
- Not covered by an automated test: the extra line at Workbench 5 as it is really paid, and the helper line during a
  battle.

No requests to other modules were needed.

## Later (not built, by the spec's own split)

Two-key crafts: +4, +5 and Storied recipes, with their shared tray and reveal (spec 3.10 and 4.12). Packing presets.
Nothing on screen hints at them.
