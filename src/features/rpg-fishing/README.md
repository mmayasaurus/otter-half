# rpg-fishing: Line Fishing

One thumb, one line. Hold to cast, take when the bobber goes under, then hold and let go to keep the line in a drifting band.
Eighteen fish and three oddities at three spots, one Catch Book for two, two pegs with a remark, and a small crate of ingredients a day.
Spec: `docs/specs/rpg/rpg-fishing.md`.

## What is built

| Part | Where |
| --- | --- |
| The rules of a cast and a reel, without React or a clock | `logic/phases.ts`, `logic/reel.ts`, `logic/cast.ts`, numbers in `logic/tuning.ts` |
| Who has met whom, sizes, what a landing writes | `logic/book.ts`, `logic/size.ts`, `logic/land.ts` |
| Fish, spots, every line of text | `content/` |
| Reading, writing, presence, preferences | `state/useFishing.tsx`, `state/settings.ts` |
| Parcels, joint acts, codex repair: safe to repeat, tried again with signal | `state/chores.ts` |
| Screens: Quay, water, Catch Book, a fish's page, remark and settings sheets | `ui/` |
| The canvas (`drawWater.ts`), where things stand (`scene.ts`), sound and touch (`cues.ts`), fish as SVG (`FishArt.tsx`) | `ui/` |

Collections are `rpg-fishing.records`, `.tackle` and `.crates`, as in section 5 of the spec. Settings and "already claimed" marks are
device preferences. The game steps at a fixed rate and React hears about it only when words, phase or pose change.

`App.tsx` opens with Greenhush (`ch1`); each spot opens with its own island. Unknown ids go back to the Quay or the book.

## Working on it

Development builds only: `/f/rpg-fishing/dev/seed` (`?tie=ch0,ch1&to=/book`) makes a campaign and a Tender, `/f/rpg-fishing/dev/fish`
shows every fish, and at the water `window.__fishing` has `advance(steps, held | 'auto')`, `next(speciesId)` and `state()`.

## Differences from the spec

- **"Cast again" is the thumb button**, right under the landing card. A second one inside the card would be the same button twice.
- **The status strip is not itself the live region.** A hidden one repeats it at most once a second, so a screen reader can keep up.
- `flying` is a phase of its own inside the game. It looks and reads like waiting.
- After the last tell there is the usual 0.6 s gap before the take. If the very first cast is passed up twice it still ends quietly, and the next
  cast is the arranged Harbor Dab again.
- The fish that swings up is a page element, not canvas, so it is the same drawing as in the book.
- A joint act counts as claimed only once its receipt is on the phone. Until then it is asked for again.

## Later

Section 11.2 of the spec: two on one line (live, one reels and one steadies), partner bait with its ten species (`rpg-fishing.bait`), errands
that return each oddity to its owner, and the seven spots of the remaining islands, which are content only.
