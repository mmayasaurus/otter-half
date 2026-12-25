# Sea Glass Voyage (`arcade-seaglass-voyage`)

A swap-match campaign on one chart the two of you sail together. Either partner clearing a level opens the next for
both; each earns their own stars; a level both have cleared gets a gold pin. Also hosts the catalog variant `tide15`.

Spec: `docs/specs/arcade/arcade-seaglass-voyage.md`.

## Routes

| Route | Screen |
|---|---|
| `/` | Lobby. Arcade links (`?daily`, `?challenge`, `?mode`) are turned into the right screen here |
| `/map`, `/map?focus=n` | The chart |
| `/level/:n`, `/level/:n?play=1` | Intro, play, out of moves, outro. `play=1` goes straight to the saved board |
| `/rescue/:rid` | A shared board: helping, watching the replay, moored, drifted |
| `/tide`, `/tide?daily=…`, `/tide?challenge=…` | Tide 15 |

## Layout

- `logic/` — pure rules with unit tests: levels, stars, chart and ledger, attempts, rescues, Tide 15.
- `content/` — islands, tips and every line of copy, with length and wording tests.
- `data/store.ts` — the only file that touches the document SDK or the reward, inbox, feed and stat services.
- `screens/` — the interface. `useBoard.ts` runs a board on screen; `level/`, `map/` and `rescue/` hold the parts.
- `Widget.tsx` — home card: the next level and whether a board is waiting.

## Data

| Collection | Id | Written |
|---|---|---|
| `.progress` | `L00037.<member>` | by that member only |
| `.map` | `chart` | compare-and-set, only ever raised |
| `.rescues` | new id | created plainly; returned, cancelled and drifted by compare-and-set |
| `.attempts` | `<member>.voyage`, `<member>.tide.<ctx>`, `<member>.help` | private to the member |

What is open is always derived from the progress documents, so an offline clear opens the next level at once. The
`map` document exists only so that shared effects happen once.

## Differences from the spec, and why

- **Out of moves, pass:** passing from the "Tide's out" sheet keeps the sheet open so "Dip again" is still one tap away.
- **Quicker replay** shortens the paw marker and the pauses. The glass itself moves at the kit's one speed.
- **`AttemptDoc.runId`** is stored with a Tide 15 board so a reload can never count a run twice.
- **`?play=1`** was added so a reload in the middle of a level lands on the board and not on the intro.
- **The voyage so far** (stars, three-star counts, islands, plus the hint and replay switches) is a sheet opened from
  the lobby and from the chart's pill; the kit's lobby has no settings slot of its own.
- **Mixed versions of the rules** in a daily follow the arcade kit: both results show and nobody is named ahead.
- The kit's catalog calls the variant "Fifteen-move tide" on its own screens; this module calls the mode "Tide 15".

## Known gaps

- The otters share a rope when both boats are at one level; they do not hold paws.
- The chapter card shows both otters side by side without a high-five pose. The shared otter has no such pose.

## Later

Island story snippets, weekend pair levels, two-hand co-op levels, a tow after running out of moves, live cheering,
gifted helpers and partner-made levels, a voyage log of islands and rescue notes.

## Checks

```bash
node scripts/check.mjs arcade-seaglass-voyage
node scripts/play.mjs arcade-seaglass-voyage
```

In development builds the board screens expose `window.__sgv` (`autoplay`, `peek`) for the scenario. Production builds
do not contain it.
