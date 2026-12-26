# pet-holt: The Holt

The den of the two otters: a nook each, the commons for both, and every piece of decor, keepsake and blanket the couple
owns put where they like it. Spec: `docs/specs/pet/pet-holt.md`.

## What is built (all of v1)

- **Den** `/`: the cutaway with both nooks and the commons, plaques, both otters (same seats on both phones), crates,
  paw flags on what the partner brought in, a line of caption, a way straight to things that still need a spot.
- **Rooms** `/room/mine`, `/room/theirs`, `/room/commons`: close up, and with `?edit=1` the arranging view with its drawer.
  Drag, or tap to pick up and tap or **Place for me** to put down. Left, right, up, down, flip, forward and back, put
  away with Undo, to the commons, to my nook, take home, put a partner's move back for 24 hours.
- **Shelf and rail** (`?shelf=`), **pieces list** (`?list=1`: everything without a drag), **links** `/?place=<ownedId>`
  and `/?item=<ownedId>`.
- **Plans** `/plans/mine`, `/plans/commons`: save, rename, put up in one batch, "Before ..." plan, delete.
- **Two phones**: live holds, one winner for a shared piece, two things on one spot sort themselves out, one feed line per
  session and day, one offer to show the partner, the first-arrangement reward.
- **Settings**: den sounds, flags, feed line.

## Where things are

| Path | |
| --- | --- |
| `logic/` | pure rules and their tests: rooms, fitting and snapping, moves and permissions, plans, crates, seats, flags |
| `content/` | captions, bubbles, plan names, provenance lines, every interface string |
| `store/den.tsx` | the one store: reads, every write, session wrap-up, hop repair, in-use repair |
| `store/` | live channel, crates, plans, last visit, "read from the server yet?" |
| `ui/useDrag.ts` | the drag: one element moves through a ref, React hears only about a new snap |
| `screens/`, `ui/` | screens and drawn pieces |
| `screens.test.tsx`, `testing/raft.ts` | the real screens over the real kits, on a Raft in memory |
| `e2e.play.mjs` | two phones: crates, dragging, a race, a hold, flags, put back, plans, reload, no signal |

Collections: `pet-holt.placements`, `.layouts`, `.builds`, `.me` (private). In-use tags go through the goods kit.

## Deviations from the spec, and why

- Holding a chest piece opens no menu. Tapping it shows the same choices in the bar above the drawer.
- **Undo** after "Put away" keeps the earlier arrival, so it raises no flag and no feed line.
- A claim without an answer goes back after 6 seconds with "The Raft is slow to answer", but the SDK keeps trying for a few
  seconds more. If the answer does come, the piece moves after all. Until then it cannot be picked up again.
- The time of my last visit is also kept on this phone (`@/core/prefs`): a page that is being closed may not get its last
  write out, and without it old things would be flagged again.
- `from=<moduleId>` is carried along but Back follows the browser history: after a cold link it goes to the den.
- `pet-holt.builds/moved-in` marks that the "moved in" feed line went out. Feed keys are remembered for two months only.

## Later (spec, not built)

The Cove Jar and its four builds, preview of things not owned yet, recent changes sheet, ambient sounds and the playable
xylophone, perches (otters reacting to decor), home widget.
