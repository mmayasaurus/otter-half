# pet-pockets: Pockets and Chirps

Ten otter calls whose meanings belong to the couple, a pocket for notes, coupons and wrapped things, and a comfort jar of
kind words. Spec: `docs/specs/pet/pet-pockets.md`.

## What is built (all of v1)

- **Home** `/`: both otters on the water, pocket bulge and tray (three at most, never a count), the ten-call palette,
  live and replayed calls, Quiet water chip, answer ring, rainy-day release, the "What goes in?" sheet.
- **Paper** `/slip`, `/open/p.<id>`: notes and coupons, six wraps, a draft kept for a day, tap or slow untie, one optional
  thank-you, cashing in. **Wrapped things** use the goods kit's `GiftSheet` and `GiftReveal` (`/open/g.<id>`).
- **Kept drawer** `/kept`, **Comfort jar** `/jar`, **Call meanings** `/meanings`, **Settings** `/settings`.
- **Home widget** with the status line and three quick calls.
- One private `kindness` care entry a day for the giver, with undo.

## Where things are

| Path | |
| --- | --- |
| `logic/` | pure rules and their tests: chirps, parcels and tray, jar draw, kept order, kindness, text cleaning |
| `content/` | meaning ideas, openers, coupon ideas, otter lines, prompts, every interface string |
| `act/` | the writes: calls and meanings, paper, jar, drawer and housekeeping |
| `data.ts` | collection names, typed hooks, the private `me` document |
| `context.tsx` | the kindness entry with its toast, and the bundle on its way across the scene |
| `ui/useReel.ts` | incoming calls: queue, cursor, captions, clearing the bundled notice |
| `ui/useClearNotices.ts` | clears the inbox items of whatever the tray shows |
| `screens/`, `ui/` | screens and drawn pieces |

## Checks

`node scripts/check.mjs pet-pockets` for types and unit tests. Two scenarios: `e2e.play.mjs` (the main flow) and
`edges.play.mjs` (limits, no signal, a pile of unheard calls, a gift on to the Holt), the second with
`node scripts/play.mjs pet-pockets --file src/features/pet-pockets/edges.play.mjs`.

## Deviations from the spec, and why

- The scene is a little taller than 16:9 (1.55:1), so a caption fits under two 120 px otters.
- Tucking in: the paper folds and the wrapped bundle slides across. The tie does not draw itself, because the stroke lives
  inside the goods kit's art.
- A released rainy-day gift opens by itself once per device. After "Keep it for later" it waits in the tray.
- Inbox notices are cleared when they turn up in the inbox, not once per id and mount: a notice travels behind the thing
  it announces, and a single early clear would leave it standing (`ui/useClearNotices.ts`, `ui/useReel.ts`).
- Quiet water's four choices stand in two columns on a phone (`.pk-quiet`): the core control would cut their words
  (`docs/requests/pet-pockets--segmented-four-long.md`).
- The palette falls below five calls a row when large text needs the room.
- `GiftReveal` gets `onUse` only when every item in the gift has an installed place to go.

## Known gaps

- Paper is not in the goods kit's pocket, so `pet-cove`'s own pocket tray does not show it (spec 11.3). The notification,
  the home card and this module's tray do.
- The bundled call notice relies on the platform's one-an-hour throttle per key.

## Later (spec 11.4)

Timed and rainy-day paper with the care-parcel composer, the nudge menu, tending the partner's otter, the sheltering reply
card, exercise pointers. The document shapes in `types.ts` already carry their fields.
