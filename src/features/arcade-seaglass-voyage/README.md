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

- `logic/` — pure rules with unit tests: levels, Open Sea charting, stars, chart and ledger, attempts, rescues, Tide 15.
- `content/` — islands, tips and every line of copy, with length and wording tests.
- `data/store.ts` — the only file that touches the document SDK or the reward, inbox, feed and stat services.
- `screens/` — the interface. `useBoard.ts` runs a board on screen and says what its HUD may show; `level/`, `map/` and `rescue/` hold the parts.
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
- **Open Sea levels are calibrated here.** The kit's `generateLevel` returns a first guess at the moves and `[0, 0, 0]`
  for the stars, so every clear would have been worth three stars. `logic/openSea.ts` plays 32 quick bot boards to fit
  the moves and 32 more for the star marks (the way the kit's own build script treats the bundled levels, only smaller). All of
  it follows from the level number, so both phones agree without storing anything. It runs a few boards per frame; the
  level screen says "Charting…" while it does, and the chart and the outro start on the next level early.
- **Open Sea numbering:** the kit counts places from 0, so level `n` is `generateLevel(n - 1, sgSeed('sgv-open-sea', n))`.
- **Moves pill:** the kit's own wording says "swaps". The rest of the game says "moves", so the pill does too.
- **`saved` on the shell:** voyage boards and free Tide 15 boards save themselves, so leaving asks nothing. Daily and
  challenge dips keep the shell's question, which says that the dip will be waiting.
- **Tide 15 `detail`** uses the keys `Best move` and `Longest chain`: the arcade kit prints the keys as labels.
- **Taking a returned board** asks first when another begun board would be replaced, and also when the board that went out
  has been sailed on since it came back: even one newer move counts (`takeBackLoses`).
- **Goals, score and stars wait for the glass.** The rules resolve a move at once, so the numbers are fed from the last board
  at rest (`Board.hud`, `logic/hud.ts`); only the move count and the current's countdown change right away.
- **A returned board leads the level's intro:** "Watch what they did" is the main button, "Resume" stands beside "Start fresh".
- **Boards waiting** sit in the lobby's `hero`, right under "Sail on", when they want something from me. My own board that is
  still out stays in `extras`.
- **A new dip over a begun free one** (from results, a finished link or "Start over") asks by the same three-move rule as the
  levels, and its address becomes `/tide`, so a reload lands on that board and not on the finished link.
- **Finishing an island** puts its card straight under the stars and leaves out the outro's otter and line, so the card fits
  a 360 x 740 screen.
- **Saved boards** are written at most every two seconds, and at once when the board is paused, left or the page is hidden or
  closed (`useBoardSaver`), so an app that is swiped away loses no move.
- The kit's catalog calls the variant "Fifteen-move tide" on its own screens; this module calls the mode "Tide 15".

## Known gaps

- The otters share a rope when both boats are at one level; they do not hold paws.
- On the chapter card the otters hold paws across the water instead of a high-five. The shared otter has no such pose.
- If sending a finished free dip fails for a reason other than being offline, starting another dip gives that score up.

## Later

Island story snippets, weekend pair levels, two-hand co-op levels, a tow after running out of moves, live cheering,
gifted helpers and partner-made levels, a voyage log of islands and rescue notes.

## Checks

```bash
node scripts/check.mjs arcade-seaglass-voyage
node scripts/play.mjs arcade-seaglass-voyage          # spec acceptance item 20
node scripts/play.mjs arcade-seaglass-voyage --keep --file src/features/arcade-seaglass-voyage/e2e.more.play.mjs
```

The second scenario covers clearing offline, taking a lent board back early, passing a level, replacing a begun board,
the Open Sea, the free dip after a finished link, a Tide 15 challenge, a returned board that was sailed on since, and the
day's dip.

In development builds the board screens expose `window.__sgv` (`autoplay`, `nudge`, `peek`) for the scenario. Production builds
do not contain it.
