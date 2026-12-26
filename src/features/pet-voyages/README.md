# pet-voyages — Voyages

Lookout Stack: spend Warmth, send an otter off for real hours, unpack a story, a find and one small question. A
partner can hop aboard with a paddle or nap in the bow, and two sealed replies open together.

Spec: `docs/specs/pet/pet-voyages.md`. Route `/f/pet-voyages`, with `/plan/:destinationId`, `/v/:voyageId`, `/log`.

## What is here

| Path | What |
|---|---|
| `logic/` | pure rules with tests: boarding and merging, phases, loot, replies and stand-ins |
| `content/` | every line of copy; `content.test.ts` checks slots, counts and the Cove's banned words |
| `data/actions.ts` | everything that writes. Three compare-and-set decisions (dock, settle, reveal), keyed follow-ups |
| `data/upkeep.ts` | housekeeping of the app and the widget: return notices, side care, unpaid seats, takeovers, reveals |
| `data/store.ts`, `places.ts`, `notices.ts`, `boarding.ts` | reads, safe lookups for unknown places, notice keys, the boarding hook |
| `parts/`, `screens/` | the look |
| `data/dev.ts`, `data/devtools.ts` | fast mode and the `window.__voyages` test handle, dev builds only |

## Trying it out

- `/f/pet-voyages?fast=1` in a dev build shortens every trip (a Paddle takes 9 s) and shows "Dev: warm up". The stored
  flag `pet-voyages.fast` may also hold a divisor, such as `60` for a 90 s Paddle; the scripts use that.
- `node scripts/play.mjs pet-voyages` runs the main two-phone story.
- `node scripts/play.mjs pet-voyages --keep --file src/features/pet-voyages/e2e.sides.mjs` runs the rarer paths:
  both launching at once, side care, the stand-in, the late reply, the kept postcard. It takes about four minutes.
- `node scripts/play.mjs pet-voyages --keep --unpaired --w 360 --theme dark --file src/features/pet-voyages/e2e.solo.mjs`
  is one person alone on the narrowest phone: the empty states, the widget, the whole solo trip.
- `/f/pet-voyages/dev-widget` (dev builds only) shows the home card at its real width and the boat in every pose.

## Where it differs from the spec, and why

- **Satchel words** sit in a line under the grid for the chosen tile instead of a long-press popover: easier to find,
  and it works with a keyboard. Items the kit opens later show how many tides together they need.
- **The Cove's first paddle** (`pet-cove`) sends an otter out without a berth here. While it lasts, the Lookout says
  where the otter is and offers no second trip.
- **Feed text** is worded as a predicate ("paddled home from … together") because the feed puts the subject in front.
- **Side care** only takes a count down once the care log has loaded, and never after the trip has settled, so a slow
  start cannot remove a find.
- **The kept seat** is also mentioned on the question card, not only on the finished page: somebody who unpacks late
  sees there first that their otter answered.
- **Older questions**: the Lookout and the widget list this month and the last one. Anything older is answered from
  the log, where the open voyage looks after itself (`useTendVoyage`).
- **Reasons on payments** are short phrases ("Back from a voyage") instead of `pet.voyage.*` codes: the shell reads them
  out in its toast.
- **The loot moment**: the shell announces a grant when it is paid, which is on the first card. The phone that paid
  therefore gets no second coin and Pearl burst on the satchel card (`docs/requests/pet-voyages--quiet-grants.md`).
- **The away picture** is 300 px tall instead of 240, so that the boat sits in the water above the route.
- **Earlier trips** in the log stops at the month before the Raft began, instead of after two empty months: nothing can
  be further down.
- **Story pace** offers "Beat by beat" and "All at once": the longer first label was cut off on a 360 px phone.
- **Tests** live in one `logic.test.ts` instead of four files.

## Known gaps

- Home never shows this widget today: `meta-home` mounts the first twelve widgets in registry order and this one is the
  fourteenth (`docs/requests/pet-voyages--home-widgets-out-of-reach.md`). It can be looked at under `/f/pet-voyages/dev-widget`
  in a dev build.
- On the phone that settles a trip, the shell's toasts give the Shells and the Pearl away before the satchel is
  unpacked. It needs the quiet grant asked for above.
- If a phone disappears between claiming a side find and handing it over, that one find is lost (accepted in the spec).
- A crash right after boarding, before the Warmth is taken, can end in a free trip (also accepted).

## Later

Specialties and tandem finds, picking up a paddle mid-trip, live boarding, satchel pairs, early recall, story cards as
images, log filters, relay voyages. None of these has a place in the interface yet.
