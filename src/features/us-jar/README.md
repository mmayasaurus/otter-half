# Sea-Glass Jar (`us-jar`)

Small, specific thank-yous. Each note becomes a piece of sea glass; some are read straight away, some wait for jar
day, and every piece that has been turned over joins one mosaic that belongs to both people and only ever grows.
Spec: `docs/specs/us/us-jar.md`.

## What is built

All of the spec's v1 (11.7): the composer (24 starters, quick and three-part modes, care currents, read now or jar day,
a draft kept on the phone, the `new-thanks` handoff), Home (vessel, For you, tucked-in line, Just landed, mosaic card,
Yours in the jar), chips from "I saw that" stamps, jar day alone or side by side, the together Pearl and the solo
Shells, reactions, reply chips and threads, twelve panes, the list view, favourites, settings and the home card.

| File | What it holds |
|---|---|
| `App.tsx`, `context.tsx` | One read of the shared documents, the route table, `useJar()` |
| `Home.tsx`, `Composer.tsx`, `Pour.tsx`, `Mosaic.tsx`, `SettingsSheet.tsx`, `Widget.tsx` | The screens |
| `PieceCard.tsx`, `Glass.tsx`, `JarVessel.tsx`, `Pane.tsx`, `jar.css` | A piece, the jar and the panes, drawn as SVG |
| `jarDays.ts`, `pieces.ts`, `pour.ts`, `mosaic.ts`, `pile.ts`, `compose.ts`, `glass.ts` | The rules, pure and unit-tested |
| `content/` | Starters, panes, replies and all other words |
| `App.test.tsx`, `testing/fake.ts` | The real screens over an in-memory store |
| `e2e.play.mjs` | Two phones, start to finish |

It writes `us-jar.openings` (one document per pour day) and `us-jar.kept` (one per favourite). Thanks, reactions,
threads, rewards and notifications all go through `us-common-kit`.

Good to know:

- A piece addressed to me and not turned over must never show its words, current or subject. The kit hands the text of
  an *openable* note over early, so this is up to the screens. `App.test.tsx` checks the markup.
- The kit's `useThanks()` does not say when it is still loading. `settled` in `App.tsx` waits a moment before an unknown
  `/note/:id` counts as unknown and before `/pour/today` picks a day.
- Closing a piece's sheet waits 260 ms before it changes the address, so the sheet can leave the browser history first.

- A phone closed right after sending can start again with the used handoff still in its cache for a moment. If a
  handoff vanishes within `STALE_MS` of being found, `Composer.tsx` lets go of its subject and current again.
- The jar's glass gets a firmer outline (`GLASS_EDGE`) than loose pieces, because pale on pale disappears.
- `node scripts/play.mjs us-jar` ends with a 360 px run, one phone in Night Cove and one with reduced motion.

## Differences from the spec

- Tapping a tile replaces `/mosaic` with `/note/:id` instead of adding to the history, so Back never walks through
  every piece I looked at.
- "Our mosaic" on Home shows the pane in progress, which can be an empty outline right after a pane is finished.

## Known gaps

- No undo and no "Take it back": the kit has no such call yet (`docs/requests/us-jar--take-back-thanks.md`).
- A piece opened offline and synced late can move later tiles by one cell (accepted in the spec, 11.6).

## Later (spec 11.7)

1. Kinds of care we have noticed: the same pieces regrouped by care current, without numbers.
2. Resurfacing a note from this time in an earlier year, at most once a week.
3. Undo and take-back, once the kit has it.
4. One-phone jar day, a printable pane, choosing "about" in the composer, time-of-day light on the mosaic.
