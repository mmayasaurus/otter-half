# Fair Pick (`us-picks`)

Settles small decisions for two. Spec: `docs/specs/us/us-picks.md`.

## What is built

- **Hub** (`/`): open picks with the next thing to do, "Drifted off" for what lay untouched for 48 hours, six decks,
  "Ask the tide", our usuals, the last three answers.
- **Start screen** (`/new…`): typed options, dealt handfuls, saved sets, drafts handed over by other features, and
  "Ask again". An unsent form survives a reload (private slip, six hours).
- **Swipe**: secret votes with Yes, Maybe and No, live matches, undo with four seconds to think again, a sealed
  runoff, "you're both open to this", and "nothing crossed" with a fresh handful.
- **Strike-out**: either of you lists, the other strikes, the lister has the last word.
- **Tide**: coin, wheel, clam shuffle, best of three. The same answer on both phones, also when spun out of range.
- **Ways forward** in every waiting state, so no pick needs the other person to finish it.
- **Answer card**: one reveal per person, reactions, thread, chat and calendar where those features accept it.
- **Usuals**, **the log**, **decks** (194 original cards, any of which can be hidden for good), the `todayItem`,
  notices without the answer in them, and one Shell each for the first three picks of a day.

## Where things are

`logic/` is pure and tested. `data.ts` is the only place that writes; `runPick` is the guard for every contested move
(a move that is not allowed throws inside `db.update`, so it never writes or deletes). `watchers.tsx` resolves finished
halves, pays, and tidies. `content/` holds the decks, `parts/` the stages, `screens/` the routes.

## Deviations from the spec

- Three example cards of the spec were renamed: two were longer than the spec's own 28 characters, one used a brand name.
- The log shows 60 rows and "Show earlier ones" instead of a virtual list.
- The spec's `useBlindMatch` also stores votes for picks that are later deleted. The kit has no call to remove another
  deck's documents, so those small documents stay.

- A contested result (a match, a strike, a choice, a clam) is shown once the server has agreed to it, not at the first
  tap, so that nobody watches an answer that is then taken back. Coin and wheel need no such wait.
- A typed option has no emoji, so it shows its first letter.
- A question too long for the header is repeated in full under it.

## Privacy, honestly

- Your partner's screen never shows your noes, your maybes, how many cards you have done or your runoff order.
- Your noes and the difference between Yes and Maybe before you finish live in documents only your own phones receive.
  Your yeses, your sealed runoff order and, once your half is in, the list of what you were open to do reach your
  partner's phone. The app keeps them out of sight; somebody who takes the app's storage apart could find them.
- The strike-out list, the tide's answer and everything in the log are ordinary shared documents that both can read.
- When you both turn out to be open to something, the app does not say who said Maybe. If you said Yes yourself, you can
  work it out.
- The votes are private between the two of you, not encrypted: whoever runs the server could read them.

## Known gaps

- Home may fold its "today" block when a pick that waits for the partner is the only item in it. That is Home's rule
  (`docs/requests/us-tide-question--today-row.md`), not something this feature can change.

## Later

Ranking as a way of its own, the Paddle and the names bank (spec 4.13); weighted wheel slices; photos on options; a home
widget; a spin that starts on both phones at the same tick; seasonal cards; "add the shopping to Lists".
