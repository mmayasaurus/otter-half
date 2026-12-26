# The Shelf

`us-shelf`, at `/f/us-shelf`: what the two of you want to watch, read, hear and play, a private swipe to choose tonight's,
and two sealed verdicts afterwards. Spec: `docs/specs/us/us-shelf.md`. Built: all of its v1.

## What is here

| Address | Screen |
| --- | --- |
| `/`, `/going`, `/done` | The shelf: now card, plank, tabs, filters, rows |
| `/new` | The same with the Add sheet open (it stays open between titles; several pasted lines go up at once) |
| `/item/:itemId` | One title: where it stands, the verdicts, last time |
| `/tonight` | Tonight?: set up, swipe, overlap or none, picked |
| `/night/:nightId`, anything else | Redirects to `/tonight` and `/` |

## Where things live

- Pure and unit-tested: `logic/items` (states, matching, twins, order, now card), `logic/night` and `logic/live` (rounds;
  `live` is all the home screen loads), `logic/verdict`, `logic/cover` (what a drawn cover looks like).
- `actions.ts`: every write, reward and notification. `shelf.tsx`: the one place that reads the collections and joins them.
- `copy.ts`: every bank of words. `copy.test.ts` counts them, looks for doubles and runs the app's copy lint.
- `components/Cover.tsx` draws; `shelf.css` moves. `components/Verdict.tsx` is the area around the seal kit's clams.
- `App.test.tsx` runs the real screens, kits and services over the in-memory Raft in `testing/raft.ts`.

## Data

| Where | What |
| --- | --- |
| `us-shelf.items/<id>` | One title. `<id>-p` is a personal copy made from a recommendation |
| `us-shelf.nights/<id>` | One Tonight? round |
| `us-shelf.votes`, `us-shelf.ratings` | Only through the seal kit (`useBlindMatch`, `useSealedPair(s)`) |
| my settings `us-shelf.*` | filter, sort, lastKind, tonight, hushed, hushedRecs, backSeen, visitAt |
| space setting `us-shelf.feedTitles` | May the feed name titles? |

## Different from the spec, and why

- "Just me so far" on something still on Want also moves it to On the go. Written as specified it would have stayed on
  Want, offering "Start it" to somebody who has seen it.
- When exactly one thing fits, starting it writes a round that is already decided, so the other phone also reads "Tonight:".
- "Put up another anyway" marks the new one as different from its namesake at once; otherwise Great minds would ask again.
- Taking a recommendation onto my pile also hushes it for me, so taking that copy down later does not bring the card back.
- The kind chips of Tonight? are only the kinds that have something waiting.
- After the last swipe the stack stays for 0.4 s, so that the last card is seen flying off; "Undo my last card" is then
  offered on the next screen.
- A title kept off the feed leaves a line that opens the shelf itself: the activity service gives every line some link.

## Known gaps

- Unsending a verdict clears my partner's note about it, but a push already on their lock screen stays there.
- Two phones that pick different titles while both are out of range put both on the go (spec 4.5 accepts this).

## Later

Phase 2 (spec 4.9, 4.10): progress markers, spoiler-safe notes, Press play. After that: a home widget.
