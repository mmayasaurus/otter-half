# Driftwood (Memories)

`us-memories`, at `/f/us-memories`: every keepsake the two of you make, on one long beach. Photos and notes kept on
purpose, things other corners of the app keep by themselves, and a vault for the jokes only you two get.
Spec: `docs/specs/us/us-memories.md`. Built: all of its v1 (section 11.5).

## What is here

| Address | Screen |
| --- | --- |
| `/`, `/only/:chip` | The timeline: strip, filter chips, month planks, jump sheet, cards |
| `/today` | Everything that washed back up today |
| `/new`, `/memory/:id/edit` | Keep or change a memory (up to six photos); the editor is for its author only |
| `/memory/:id`, `/laugh/:id`, `/keepsake/:kid` | One keepsake, whoever made it; `/keepsake/:kid/photo/:n` is the photo viewer |
| `/vault`, `/vault/add` | The Laugh Vault; the second opens with the field ready |
| `/tucked` | What either of you tucked away |

## Where things live

- Pure and unit-tested: `ids`, `logic` (days, months, echoes, resurfacing, titles, who may do what, side states).
- `outbox.ts`: photos waiting on this phone, with its I/O passed in; wired up in `hooks.tsx`. Offline it waits, at the
  day's upload limit it rests until tomorrow, a picture that will never fit fails at once. `photos.tsx` shrinks and shows.
- `store.ts`: every write and notification. `hooks.tsx`: the one join the screens read.
- A long beach stays quick because a card is drawn again only for its own news: `steady()` keeps unchanged keepsakes the
  same objects, and cards read `useCtx()`, not the whole `useDriftwood()`. `App.test.tsx` counts the drawings.
- `washed.ts`, `resurface.ts`: all the home card needs, so Home loads neither the seal kit nor the forms.
- `copy.ts`, `art.tsx`, `driftwood.css`: words, drawings, motion.
- `App.test.tsx` runs the real screens, kits and services over the in-memory Raft in `testing/raft.ts`.

## Data

| Where | What |
| --- | --- |
| `us-common-kit.keepsakes` (through `keep`, `unkeep`, `setMySide`) | The keepsakes themselves |
| `us-memories.meta/<kid>` | Author, thumbs and sizes of photos added here, where it started, the question both see |
| `us-memories.vault/<id>` | One laugh |
| `us-memories.recollections` (seal kit) | My line and yours, sealed until both are in |
| my settings `us-memories.showEchoes`, `us-memories.resurface` | The two switches |
| this phone: IndexedDB `us-memories.outbox.<raft>.<me>`; prefs `us-memories.strip`, `us-memories.ribbons`; session `us-memories.form` | Waiting photos; the day the strip was put away; ribbons already unrolled; an unsent form |

## Different from the spec, and why

- Weekday and month names are fixed English instead of the phone's language, so an English app does not mix two.
- "Both sides are in" comes before "Two sides" when a card's badge is chosen: each phone copies its own line onto the
  keepsake as soon as both are in, and the other's line must not show before I have opened the pair.
- The seal kit does not show me my own line while it is tucked in, so `SideBlock.tsx` shows it under the clams.
- The sealed side's button says "Unsend", the seal kit's word, not "Take it back".
- Opening a keepsake puts away my own notices about it one by one. `notify.clear` would empty the partner's inbox too.
- The outbox target carries the whole source ref, so a photo can land on a keepsake after a restart.
- The strip's "not today" is one stored value, not a key per day, so nothing piles up.

## Known gaps

- Photos on keepsakes from other modules have no thumbs, so their full picture is loaded, lazily.
- Deleting a memory cannot delete the partner's still-sealed line; it stays behind, unreferenced (spec 11.4).

## Later

Phase 2: Remember When and the Tide Log. After that: the scrapbook, export, zoom in the viewer.
