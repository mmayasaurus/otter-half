# Dates (`us-dates`)

Date Deck & Uncharted: swipe date ideas in secret, keep the ones you both want, let the jar settle a tie, stamp the
good ones in a shared passport. Spec: `docs/specs/us/us-dates.md`.

## What is built

All of the spec's v1 (11.6): the deck in handfuls of twelve with chips, undo and a twist on many cards; matches with a
banner, a sheet, one notification and a reward; the private "My yeses" sheet with floating a shortlist and the Passed
tab; the Yes pile with sorting, tucking away and "Do it again"; ideas of your own; the Date Jar with sealed orders,
overlap, tide, solo and no-overlap results, reshakes and shelving; pencilling in, with the Calendar when it is there;
"did it happen?"; stamps with one line and one photo each, two paw prints, firsts, off-the-feed; the Passport; keepsakes.

**The deck ships with 160 cards**, 16 in each of ten categories (`content/dates.ts`, a chunk of its own).

| File | What it holds |
|---|---|
| `App.tsx`, `context.ts` | Routes; one read of everything, `useDates()` |
| `watchers.ts` | Matches, rewards, the jar's housekeeping, the one notice about matches I completed |
| `store.ts`, `refs.ts` | Every write and notification; what other modules can point at |
| `logic/` | Dealing, pile and rounds, drawing and results, stamps and hub cards, deck validation. Pure and unit-tested |
| `screens/`, `components/`, `dates.css` | The screens and the drawings |
| `copy.ts`, `content/dates.ts` | Words and cards |
| `App.test.tsx`, `testing/` | The real screens and kits over an in-memory store |
| `e2e.play.mjs` | Two phones, start to finish |

Good to know:

- Votes and jar orders are only touched through `useBlindMatch` and `useSealedPair`. Never put a count, an order or a
  "from the deck" marker on screen: each would tell one partner something about the other's private answers.
- The result of a draw is derived (`drawPhase`), never written. Do not cache it in the draw document.
- `planIdFor(cardId)` moves on as soon as a stamp exists. A sheet that stamps must keep the id it was opened with.
- A card id is never reused or renumbered. To take a card out, set `retired: true`.

## What the privacy promise does not cover

- **Floating shows my yes.** Whoever gets a shortlist knows I said yes to those cards. Their answers stay private: a
  card that does not match may be a no, a later, or not reached yet.
- **"No overlap" says something.** It tells each of us that the other did not number our choices. This is inherent.
- The kit keeps both sealed orders on both phones once a draw is decided. This module never shows the other one.

## Differences from the spec

- A plan that only exists because of a direct stamp has no `day` (section 5 says so, 4.9 step 1 says the opposite).
  Nothing was planned, and a day there would show up as a plan again if the stamp were removed.
- Changing a chip deals a new handful at once. The spec freezes the handful until "Deal 12 more", which would make the
  chips look broken. Cards already answered are not dealt again.
- A match counts as "mine to announce" only when it appears within 1.5 seconds of my own yes, so two phones never
  both announce it. The notice also goes out when the app is put away, not only when the Deck is left. A yes given on
  the Idea screen is announced the same way.
- `/jar` opens on the result while it is current. "Change the settings" leads to the controls, where the result is
  shown as "Tonight's pick".
- Without a partner the jar asks for an order and then goes with the top pick directly; there is nothing to seal.
- The otter over the deck leans after the card as a whole. `OtterAvatar` has no way to move only the eyes.
- One card (`d003`) has a shorter first line than the spec's example, which was over the 88 character limit.

## Known gaps

- If an event is moved inside the Calendar, the day pencilled here does not follow. "Change day" fixes it by hand.
- Closed and expired draws stay in `us-dates.draws` (a few hundred bytes each).
- If a photo is uploaded and the app is killed before "Stamp it", that photo stays in the Raft's photo space.

## Later

- **Uncharted** (phase 2): a second deck of firsts with home, outdoor and apart variants, its sea chart, and
  "Something new" in the jar. Fully specified in 4.13, 6.2 and 3.6.
- Up to 24 cards per category; category glyphs drawn by hand; a home-screen widget; a day that follows the Calendar;
  shaking the phone; dealing that leans towards what the two of you match on.
