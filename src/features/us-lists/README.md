# `us-lists` — Lists

Groceries, to-dos, checklists and packing lists for two. Spec: `docs/specs/us/us-lists.md` (section numbers below
refer to it).

## What is built

Everything in the v1 scope of section 11.6: the four kinds, shared or "Just me"; quick add with our own history first,
Recents and pasted lists; name-derived grocery ids so the same thing from both phones is one row (with "great minds");
13 sections with remembered moves and a per-list order; the forgiving tick in both styles, Clear basket, auto-sweep;
staples; Tide Run (last call, live progress, cheers, landing, lapse and double-start repair); flares; Dibs; repeating
to-dos with idempotent completion, undo and a thank-you stamp; saved templates, trip snapshots, scaled packing; Undo
everywhere and the 30-day drawer; digests; the `add-items` handoff; the home card.

| Where | What |
|---|---|
| `logic/` | Pure rules and planners (batch operations in, no React, no clock). Unit tests beside them |
| `actions.ts` | Every write. Reads the cache, calls a planner, sends the batch, then moments and notices |
| `hooks.ts` | Derived views over the collections, and the context (`me`, `partner`, `today`, `act`) |
| `screens/`, `components/` | The screens of section 3. `SortableRows` is the one drag layer; `Snackbar` the one undo |
| `content/` | Section map, packing words and packs, starters, every rotated line |
| `testing/fake.ts`, `App.test.tsx` | The real screens over an in-memory data layer, two people sharing one store |
| `e2e.play.mjs` | The two-phone scenario |

Links: `/list/:id`, `/item/:id`, `/done/:id`, `/run/:id`, and `/list/groceries` for the seeded grocery list.

## Deviations, and why

- **Item route.** `/list/:id/item/:itemId` opens the sheet and then leaves `/list/:id` in the address bar. An open sheet
  already owns a history entry for the back gesture; a route of its own on top meant pressing back twice.
- **Private runs pay nothing.** `moment('list.run-landed')` always writes a feed line, and nothing from a private list
  may reach the feed (section 7), so a private run is counted quietly. Asked for in
  `docs/requests/us-lists--moment-without-feed.md`.
- **Keep it in place** applies to groceries and checklists. Finished to-dos always move to the Done block, which is
  built from completions, or they would be listed twice.
- **Dragging into an empty section** is not possible, because empty sections are not drawn. The Section field in the row
  sheet does it. To-dos are reordered only inside Whenever; the other groups are ordered by date.
- **Swiping between packing panes** works on the trip line and the tabs. On a row, a swipe means Remove.
- **"I've got this" on a to-do row** is hidden when the to-do is already mine. The row sheet still offers it.
- **Renaming a private grocery** keeps a private history id with the owner's tag (section 11.5).

## Known gaps

- Settling folds the rows and bumps the basket; there is no item flying along an arc into the icon, and letting go of a
  claim has no wave goodbye (section 8).
- Safari has no scroll anchoring, so `components/keepPlace.ts` does it by hand. It has not been tried on a real iPhone.

## Later

As in section 11.6: aisle order learned from runs, "Might be low?", notes sealed to a row, custom sections, moving rows
between lists, "morning of" packing, dated to-dos on the Calendar, reminders once web push exists.
