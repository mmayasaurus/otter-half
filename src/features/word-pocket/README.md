# The Pocket (`word-pocket`)

The album of every odd word the two of you dig up, and of the made-up ones you vouch for. There are no definitions: you
write what you say a word means. Spec: `docs/specs/word/word-pocket.md`.

## What is built

The spec's v1 core and everything under "v1 then".

- **Finds** (`/`, `/starred`, `/blank`, `/letter/:ch`): verdict strip, today's stone, shared count with the way to the next
  milestone, filters, four sort orders with sticky headings, stars and twin stars, dots for what is new, 40 cards at a time.
- **Word page** (`/w/:word`, `/w/:word/edit`): current meaning, the line before it, where the word came from, the editor.
- **Vouches** (`/vouches`, `/vouches/new`): the kit's inbox, my open asks, the words of this Raft, those passed on, and
  putting a word forward.
- **League** (`/league`): days both played, co-op bests, head to head, longest word, most-played game, odd facts, shelf.
- **Today** (`/today`): turns, gifts and news from word games, the two daily puzzles, four more games.
- **Home widget**: the stone, and how many words wait for a verdict.

## Where things are

| Path | What |
|------|------|
| `logic/` | Pure rules with unit tests; `fixtures.ts` is for tests only |
| `content.ts` | Every string, screen-reader lines included |
| `store.ts` | The live album (`usePocketData`, handed down as `usePocket`) and every write |
| `moments.ts` | Once-only shared moments (`word-pocket.marks`), with their IO passed in |
| `tabs/`, `WordPage.tsx`, `MeaningSheet.tsx`, `ProposeSheet.tsx`, `Ceremony.tsx` | Screens |
| `Frame.tsx`, `parts.tsx`, `art.tsx`, `pocket.css` | Frame of the tabs, shared pieces, drawings; classes start with `wpo-` |
| `e2e.play.mjs`, `e2e.many.play.mjs` | The two-phone scenario; 1,500 words (run it with `--file`) |

Data: `word-pocket.notes/<word>` (merged, each member writes only their own line and star), `word-pocket.marks/<id>`
(created once). Settings: `word-pocket.sort`, `.seenAt`, `.milestoneSeen`. Vouches, finds and their rewards belong to
`word-kit`; nothing here pays or posts them.

## Choices and small deviations

- A new line's time is `max(now(), time of the line on top + 1)`, so a phone with a slow clock still ends up on top.
- `VouchInbox` has no heading of its own when it is empty, so the tab adds "Waiting for you" (spec 11.5).
- With no lexicon entry at all, Vouches shows only its empty state, without the kit's empty line above it.
- The editor opens only for a word that is in the Pocket; `/w/<other>/edit` shows the read-only or "not here" page.
- The counter counts code points, not UTF-16 units; typing stops at 140.
- An open sheet owns a step of the phone's history. `useSheetRoute` waits until it is gone before it replaces the address,
  or Back would reopen the sheet.
- The milestone ceremony waits 0.7 s, because the album may arrive in two parts, and never covers the first how-to.
- My own lines are signed with my name, not "you": both of you read the same book.

## Later (spec 11.7)

Search; handicap settings; a yearly word recap; "Who said it?"; reactions on a meaning; a printable dictionary; a page of words
hidden in Kelp Code and named rafts; a longest-word record across games.
