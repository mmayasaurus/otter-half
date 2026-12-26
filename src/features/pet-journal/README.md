# Reed Notes (`pet-journal`)

A private notebook among the reeds: one small question, one line, done. A page is mine alone until I hand it over, and
once a week both of us set out three good things that open together. Spec: `docs/specs/pet/pet-journal.md`.

## What is built

All of v1 (spec 11.5): Home with three questions and quiet days, seven shelves with 150 questions, the three composers
with tags and drafts, care logging with undo, page view, edit and delete, preview, showing and taking back, replies with
questions and answers, Three Good Tides complete (day, seal, 24-hour opening, late joining, just for me, reveal, Pearl,
past weeks, Dip a paw), the reed bed as calendar and list, Settings, the Home card, the Together row and the deep links.

| Where | What |
|---|---|
| `logic/` | Pure and unit-tested. `show.ts` plans every write a partner can see of a page (`buildShown` is a whitelist), `rounds.ts` decides rounds, seals and openings, `weeks.ts` ISO weeks, `pick.ts` the questions, `params.ts` the deep links, `reeds.ts` the drawing, `pages.ts` drafts and pages. |
| `store.ts` | Hooks and actions over the SDK: runs the plans, replies, delete-all, and the tidying on open. |
| `settle.ts` | Opens my sealed sets when they are due and pays the Pearl. Runs in the app and in the Home card. |
| `care.ts` | One care entry per finished piece, always at `me`, and the note about it. |
| `drafts.ts` | Unfinished writing: on this device only, for thirty days. |
| `query.ts` `three.ts` `rows.ts` `today.ts` | The address and where "Done" goes; the three questions; documents read defensively; the Together row. |
| `content/` | The question bank (loaded on its own), shelves, tell-me-more questions, closing lines, nudges, tags, gestures. |
| `ui/` `screens/` `Widget.tsx` | Drawings, composer, page, replies, cards, reveal; the screens; the Home card. |

Data: `pet-journal.pages.<YYYY-MM>` (private), `pet-journal.shown` (copies), `pet-journal.replies`, `pet-journal.rounds`
(sealed, shared or private), `pet-journal.prefs` (the Good Tides day). Private settings: `seenLeftAt`, `openedLeft`,
`seenRound`, `paidRound`, `seenPawAt`.

## Privacy, in one place

- A page is a private document and is never revealed. Showing writes a copy without tags, time, care id or kept replies;
  taking back deletes the copy and its replies. The preview draws the very object that would be written.
- Nothing says that somebody has not written, has written privately, or has not read. No counts, no read receipts.
- Notices, the feed line, the Home card and the Together row never contain anything that was written.
- The tidying on open only ever takes visibility away, and only once `db.refresh` confirmed that this phone is current.

## Deviations from the spec

- **The dial is the core `SegmentedControl` with the kit's words.** `ShareDial` offers "Make this my usual" on a shown
  page, which this module never honours. Request: `docs/requests/pet-journal--share-dial.md`.
- **A page's month travels in the link** (`?m=YYYY-MM`) because `idTime` is not exported by the SDK; an old page opened
  from a bare link is found by walking back month by month. Request: `docs/requests/pet-journal--id-time.md`.
- **A page I opened leaves "Left for you" by itself** (`openedLeft`), so the others stay in the tray; the spec only has
  the one marker `seenLeftAt`. `seenPawAt` keeps a gesture from playing twice.
- **A set kept just for me can also be edited and taken out.** The spec names this only for sealed sets.
- **"Start" opens the Good Tides screen**, whose first card asks for the day and leads to writing.
- **"Delete all my pages" needs a connection**, so that nothing stays behind on the server unnoticed.
- **An overdue set without a connection** says "These open as soon as this phone is online" instead of a time in the past.
- **Below the tied bundles nothing is shown** until the reveal is over: replies or "Take mine back" would give it away.

## Known gaps

- A goal my partner can see is ticked at the goal's own level (spec 4.1, the kit's rule): they then see that goal done,
  never that or what I wrote. `docs/requests/pet-checkin--care-share-wins.md` asks the kit for a stricter rule.
- The 24-hour opening is covered by unit tests with a mocked SDK (`settle.test.ts`, `rounds.test.ts`); the two-phone
  scenario covers only the opening by both sets.
- Swiping between months works on the calendar; the chevrons do the same for everybody else.

## Later

Stage 2 of the spec, in this order: Pebble Flip and its partner card, Rinse, search in the reed bed, On this day, Pass a
question. After that: photos on a page, a cover behind a device lock, export, a yearly keepsake of Good Tides, my own
questions on a shelf, answering the same question side by side.
