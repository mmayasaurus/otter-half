# rpg-chronicle: The Yarn (chronicle and codex)

The book of the Adventure, at `/f/rpg-chronicle`. Dabble writes down what two Tenders did; this module turns the shared
entries into sentences and never stores a sentence. Reached from the hub and by `rpgLinks.yarn(id)` (`listed: false`, no
widget). Spec: `docs/specs/rpg/rpg-chronicle.md`, v1 scope of its 11.6.

## What is built

| Path | Screen | Files |
|---|---|---|
| `/` | So Far: opener, one to three lines, up to four cards, "Turn the page" | `SoFar.tsx`, `useSeen.ts` |
| `/c` | Chapters, newest first | `Chapters.tsx` |
| `/c/:chapterId`, `/c/:chapterId/e/:entryId` | One chapter by outings, with filters and folds; the second form leads to a row | `Chapter.tsx` |
| `/c/:chapterId/s/:runId` | A scene: who picked what, checks, the pull, the party | `ScenePage.tsx` |
| `/splices`, `/splices/:id` | The pair's own Splices, then the table of 36 | `Splices.tsx` |
| `/settled`, `/settled/:family/:tier` | The cabinet of Loose Ends with rule cards and cousins | `Settled.tsx` |
| `/e/:id` | Finds the home of an entry and goes there | `App.tsx` |
| `/dev`, `/dev/to?at=/c&hearth=5` | Development builds only: the fixture book and its switches; the second form fills a new Raft and opens a page | `dev.tsx`, `fixture.ts` |

- `content/` holds every sentence, `logic/` every rule as plain functions, `sources.ts` everything read from elsewhere.
- Own data: `rpg-chronicle.seen/{memberId}`, private. It is the only document this module writes outside `/dev`.
- It reads `rpg-story.pages.<chapterId>` and `rpg-story.festivals` through tolerant readers (`logic/pages.ts`).

## Things worth knowing

- **A shipped line never changes.** Which line an entry gets depends on its id and time. Never edit or delete a line of
  `content/bank.ts`; add one with `since`, or give the old one `until`. A snapshot of 200 entries guards this.
- **A page holds still.** What arrives while somebody reads waits behind "Dabble has added something".
- **One line can be right.** A recap has at most 75 words, so long card lines leave room for a single tale line.
- **Toasts** are not mentioned, not even that one exists, until both are in.
- Look at a page: `node scripts/shot.mjs "/f/rpg-chronicle/dev/to?at=/settled&hearth=5" --wait 12000`.

## Deviations from the spec

- Dates use `formatDate` (a calendar day). `formatDay` says "Yesterday" and weekdays, which speaks of elapsed time.
- The Yarn kinds `path.taken` and `knack.picked`, which the kits also write, have lines too.
- "The line goes on from here." is above the newest chapter, because the list is newest first.
- Shelves without a single settled Loose End are folded behind "And some shelves with only dust." and open as "Some sort
  of ..."; spec 3.7 asks for both a collapsed line and the headers.
- The rule texts come from `behaviorRules` in `rpg-content` (request R4 is settled), not from the fallback in 6.4.
- For a pair with the same Calling the Splice says "One of you opens, the other finishes".
- So Far waits up to 1.5 s for the server, so that what the partner added is on the page and not behind the pill.
- Text that needs the content pack is a skeleton for at most 600 ms; rows are there at once.
- The address of a chapter that has not been reached leads back to the list.

## Known gaps

- "Read it" and "Read it again" open `rpg-story`, and an evening opens `rpg-campfire`. Without those modules the buttons
  are left out.
- A scene page whose `rpg-story` document is missing shows the entry's own pick and the note that the page got damp.

## Later (spec 11.6)

Cast, Stars, Legends, Numbers, the Keystone "Friends of the Unpaired", search across the Yarn, a printable chapter.
