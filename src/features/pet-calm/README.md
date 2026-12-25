# Still Water (`pet-calm`)

Small, private, offline ways to settle: paced breathing, a sense-by-sense sweep of the room, gentle muscle release,
quiet sound, and "In the Lee", a plain shelf for rough moments. Spec: `docs/specs/pet/pet-calm.md`.

## What is built (v1)

| Route | Screen |
|---|---|
| `/` | Menu: intent and length filters, recently used first, In the Lee (last row, or pinned) |
| `/breath`, `/breath/go` | All five patterns with their basis labels; one session on the calm kit's pacer |
| `/sweep` | Sense Sweep: 5, 4, 3, 2, 1 trays, Swap (remembered), Skip, Back |
| `/unknot` | Unknot: four or seven stops, squeeze or notice, hands-free or step by step |
| `/sound` | Listen: Swell and Drizzle on Kelp |
| `/lee/tide` | Let the tide take it: a field that is never stored |
| `/done` | One calm end for every tool: `CareToast`, Again, take it back, hand-offs, one suggestion |

Deep links, `from`, `item` and Lee mode follow section 3.0 of the spec.

## How it fits together

- `logic/` is pure and tested: menu, query parameters, counting (`careFor`), sweep, unknot, outbox, links.
- `store.ts` owns device memory and the one way a session ends (`useRunner`): `begin` leaves a note, `finish` logs
  at most once, moves to Done, and adds the entry id to the address when the log answers.
- `bridge.ts` holds every assumption about other modules.
- **Nothing here is synced.** The only shared effect is `logCare`. All other state is in `pet-calm.*` device prefs.
- **The vent text lives in `screens/Tide.tsx` state and nowhere else.** Please do not add a draft restore. The play
  script searches storage and all traffic for it.
- Lee and vent sessions are forced to *Just me* in `careFor`, not in the screens.

## Choices the spec leaves open, and small deviations

- `/done` also carries the variant (`seconds`, `stops`) and `early=1`, so "Again" and the quiet ending survive a
  reload.
- A Lee session started from a care item that my partner can see is logged **without** that item. The Cove engine
  logs an item's entry at the item's own share level, which would break "always just you".
- `CareToast` is drawn once by `App.tsx`, not in a slot on Done, so a session that ends on the way out is still
  shown on the next screen.
- The Lee's water line and the "In the Lee" glyph are plain SVG; the pebble ticks use `sfx.tone` because the kit's
  tick has one pitch.
- `useQuery` in `bridge.ts` uses wouter's `useSearch`: `useNav()` has no query yet (`docs/requests/pet-pockets--nav-query.md`).

## Known gaps

- **Presence.** The module reports the coarse "in the Cove", but core presence also carries the exact route. Until
  `docs/requests/pet-cove-kit--presence-coarse.md` is settled, a screen that reads the raw route could tell more.
- **Forage** has launch rows for five of the eight tools; the other three are pinned as plain tick goals
  (`docs/requests/pet-calm--launch-rows.md`).
- **"Breathe with {partner}"** appears by itself once Tandem (`pet-rituals`) is in the build.

## Later

Stage 2: the three small pauses, "Both of us, this phone", a share dial for one session, and "Send as a favourite"
(waits for `docs/requests/pet-calm--favourite.md`; the link builder and the receiving banner are ready).
Then: the sound mixer and more soundscapes, a three-tray sweep, a bedtime Unknot read aloud for two.
