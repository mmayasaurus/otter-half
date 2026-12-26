# Sand Sketches (`arcade-sand-sketches`)

Number clues hide little pictures in the sand. Trace them alone from a book of 120, share one grid from two phones,
draw a picture and leave it wrapped as a puzzle for your partner, or uncover a fresh pattern against the clock.
Spec: `docs/specs/arcade/arcade-sand-sketches.md`.

## What is built

| Route | Screen |
| --- | --- |
| `/` | Lobby: the main action (back to our sketch, unwrap, or the next picture), the shore, the modes |
| `/pack`, `/play/:id` | The Sketchbook: ten pages of twelve pictures, solo play |
| `/together`, `/board/:id` | Sketch Together: one grid from two phones, live or hours apart; Half the Clues with pings |
| `/draw`, `/draw/wrap`, `/gift/:id` | Draw one: ink editor, fairness badge, fixes, title, note, ribbon, unwrapping, reply |
| `/pattern` | Tide Pattern (`pattern10`): free, daily and sealed runs, with the clues covered while the clock stands still |
| `/gallery`, `/gallery/:key` | Everything uncovered, with paw prints for shared boards |

Also a home-screen `Widget`, and `?mode=`, `?daily=` and `?challenge=` links.

- `logic/` is pure and tested: clues, line solver, strokes, clue marks, slips and Sniff, shared-grid merge, drawing
  check and repairs, pattern generator, gift wrapping, layout. `content/pack.test.ts` proves every picture solvable.
- `data/settle.ts` finishes boards, gifts and pages exactly once, from whichever phone gets there, also after a lost
  connection. `App.tsx` mounts its sweeper.
- `data/store.ts` holds every other read and write. `useDebouncedSave` writes the first change at once and then at
  most every two seconds, because a write that starts while the page is being closed can be lost.
- `board/SketchBoard.tsx` draws the grains on a canvas; clue numbers and controls are ordinary elements.
- In development `window.__ss` offers `fill`, `peek` and `draw` for the two-phone scenario. Production has none of it.

Changing the order of random draws in `logic/pattern.ts` changes every seed: raise `RULES_VERSION` with it.

## Where it differs from the spec

- The run detail is `{ Depth: rounds }`, not `{ depth: rounds }`: the kit prints the key as it is.
- After a daily or sealed run the kit's button reads "Dip again, just for fun" instead of "Dip again on a fresh
  pattern". It does start a fresh pattern; the kit has no prop for the words.
- Leaving a free Tide Pattern after ten seconds asks the kit's question about an unsaved score, although the attempt
  is kept. The kit's `saved` prop would also drop the line saying a comfort change counts from the next dip, which is true here.
- Files are grouped a little differently from the suggestion in 11.2 (`ui/`, `editor/`, `screens/`).

## Known gaps

- A page that is killed outright (a hard reload, not the back button or switching apps) can lose the last two seconds of
  solo strokes: the browser drops a write that starts while the page is closing.

## Later

15×15 pictures with zoom, coloured clues, passes for split clues, gifts at other sizes, two-grain repairs, a Sniff that
settles one grain, keeping a Tide Pattern in the gallery, stickers of uncovered pictures, seasonal pages.
