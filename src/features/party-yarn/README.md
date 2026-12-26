# Sea Yarn (`party-yarn`)

A story written in turns, one or two sentences at a time. You see a sliver of what came before, two dice nudge every
line, one turn around the middle gets a twist. When it is told, both of you name it blind, and it is bound into a book on
a shared shelf. Spec: `docs/specs/party/party-yarn.md`.

## What is built

All of v1:

- **Lobby**: "Your line" (oldest first), "Needs a title", "Folded over", "Becalmed", the bookshelf, the bottles row, the
  opener shelves, comfort and the four rules.
- **New yarn**: 8, 12 or 20 turns, three visibility rules, three dealt openers from any shelf with a shuffle, corked
  partner bottles, a blank page, quiet.
- **Yarn screen**: writing (sliver, twist, dice, one free pass, draft), folded, title, loose pages, vote, binding with its
  summary, drifted. "Here" and "writing" travel over a channel when both of you are in the same yarn.
- **Book**: the manuscript with its margin of dice, stamps, removal, and `ReadAloudBook`.
- **Opener bottles**, **quick starts** and the **Moonpath** launch with its hand-back.
- Content: 100 openers on six shelves, 40 twists, 60 dice (32 drawn for this game), the small banks. Linted by
  `content/content.test.ts`.

## Where things are

| Path | What |
|---|---|
| `logic/` | pure rules with tests: turns, slivers, dice, titles, views, books, reward slots |
| `game.ts`, `store.ts` | the Match kit; `store.ts` is the only file that uses its hooks and actions |
| `data.ts` | every other document of this module, including sending a line |
| `hooks/useYarnFlow.ts` | everything a yarn's screen knows, and which view that makes |
| `hooks/useBind.ts` | one book from two phones |
| `hooks/useChores.tsx` | rewards and tidying, mounted on every screen; all of it may run twice |
| `testing/raft.ts` | an in-memory Raft for `App.test.tsx` |

Four rules hold it together:

1. **Line first, turn second.** `sendLine` stores the text, waits for the server to have it, and only then plays the move.
   A line document counts only when the match has reached its turn; one that is ahead is a send in progress.
2. **The book replaces the lines.** It is never built from half of them (`useBind` loads the collection first), and loose
   lines are deleted only once the book is confirmed.
3. **A yarn is gone when `meta.drifted` is set**, also after its book was removed. Never use the kit's `resign`: it names
   who left.
4. **Card ids are row numbers.** Append to the content files; never reorder or reuse.

Under "last line" and "last five words" the screen hides earlier lines, but the data is shared. That is an honour system,
not encryption.

## Different from the spec, and why

- **Notices** use the Match kit's `notice` option, which did not exist when the spec was written: a told yarn says "Name it
  before you read it." instead of offering a rematch, a drifted one names nobody.
- **`paid` on a book** marks whose finish has run. Play Kit forgets its receipts after 45 days, and the shelf is for good;
  without the mark an old book would be paid again.
- **"New" on the shelf** needs a second setting, `party-yarn.opened`: with the date alone, opening one book would clear the
  badge of the others.
- **A title step that Play Kit has put away** (30 untouched days) cannot be opened again under its fixed id, so a second
  one with the suffix `.r` takes over.
- **The lobby never binds.** It says "Ready to bind."; the yarn's own screen does it, so the moment is not missed.
- **Changing a stamp's kind on the same line** goes through "Take it back"; the kit's tray locks once a stamp is given.
- The hooks of spec 11.1 are cut a little differently (`data.ts` holds what `useLines` was to be).

## Known gaps

- If my partner closes a told yarn alone before I sealed a title, my half is sealed as a skip in the background. Play Kit
  may then tell them that "both titles are in", although the book is already on the shelf.
- A book that was removed from the shelf is gone for good, but the Shells it paid stay paid.
- The Shell toast shows Play Kit's internal reason; see `docs/requests/party-deep-dive--reward-reasons.md`.

## Later

A doodle per chapter, a three-act mode, a book as a picture, editing a stitched title, a sequel that starts from a last
line, season shelves, more openers, dice and twists, and an anniversary nudge for old books.

## Checking it

```bash
node scripts/check.mjs party-yarn
node scripts/play.mjs party-yarn
node scripts/play.mjs party-yarn --w 360 --h 740 --theme dark
```
