# Deep Dive (`party-deep-dive`)

A short stack of conversation cards that starts in the shallows, goes only as deep as both partners privately said they
were up for, and always comes back up on something light. Spec: `docs/specs/party/party-deep-dive.md`.

## What is built

All of the spec's v1.

| Where | What |
| --- | --- |
| `content/` | 360 core cards (90 per depth, `core` chunk), 40 Warm cards (`warm.warm` chunk, only asked for at heat cap 2), follow-ups, notes |
| `logic/` | pure and tested: `arc` (depth per slot), `plan` (documents and decisions), `view` (what a phone shows), `history` (exchanges, Keep this, purge), `ponder` |
| `deck.ts` | the deck definition and the bottle slot's wording |
| `data.ts` | every write of the module, as plain functions; collection names and id helpers |
| `hooks.ts` | `useDive` (one session as one object, with its `view`), `useDecks`, `useOurs`, `useExchanges`, `useLive` |
| `visit.ts` | the one notice at the end of a visit |
| `screens/`, `parts/` | the screens and their pieces; `screens/Session.tsx` turns the current view into a screen and acts on it |
| `e2e.play.mjs` | two phones: acceptance item 20, then a deeper tide, a swap, a drift, the talking overlay and a Moonpath stage |

What a session screen shows is always `viewOf(documents)`. The only local state is the card just sealed, which stays in
view until "Next card" or until it pops.

## Deviations from the spec

- **`depthForSlot` answers `'S'` before it looks at the limit**, and the ahead limit does not apply once `surfaceNow` is
  set. Otherwise "Surface now" could not reach the closing card before both picks were in.
- **`changePlan` in `data.ts`** aborts a compare-and-set that is no longer called for instead of returning `undefined`, so
  that the caller learns whether its change was the one that counted.
- **Dive cards at night** lie in water darker than the page. The spec's `bg-primary` is the brightest colour of Night Cove.
- **A phone asks the server before it deals** (`clearToDeal`): one opened from its cache would otherwise deal past a reveal
  that is waiting, and use up the card the tide offer was for.
- **The tide offer sits above "Next card"** in the footer, not under the reveal: moving on counts as staying, so nobody
  can miss the offer below the fold.
- **At very large text** (about 170% and up) the answer pad and the buttons follow the card instead of staying at the bottom.
- **A Moonpath stage that cannot be joined** (no signal) offers "Try again" and "Back to your evening" instead of leaving.
- **The tagline sits in the picture on Home**, not in the header, where it would be cut off on a phone.
- **Entries are `{ k, c }`**; the `null` for a skip is the play kit's own `answer: null`.
- **Drafts carry `c`, the card id**, so words written for a swapped card never turn up under the new one.
- **A bottle deeper than the slot allows floats back** (`deck.skip`): nobody is taken deeper than they said by a bottle.
- **Purging** cannot ask the play kit whether a session is "missing" (there is no such call), so it goes by the plan and by
  age: a missing plan gets a day to arrive; plans, picks and votes go after 45 days without a change.
- **The soft pop** for Swim, Dive and Warm reveals is not possible yet: `RevealStage` plays its own pop. Stamps are left
  out on those cards as specified.
- **The bottle glyph** appears with the name after the reveal (`PromptCard from`); the eyebrow before it is text only.
- **Soundings** shows 60 exchanges at a time, adds more while scrolling and lets the browser skip rows that are off screen
  (`content-visibility`), instead of a windowed list: its rows have very different heights.
- **Resting cards in Soundings** keep the couple's own words, closed behind "Tap to open", under "A card that's resting".
- **Home has one extra row**, "Back at the surface. One last look.", when the app was closed between the last reveal and the
  Summary; and `resumable` dives are listed too.

## Known gaps

- `partnerState` "thinking" and the talking overlay travel on an ephemeral channel: both are best effort.
- A partner who is offline cannot deal the next card (compare-and-set needs the server); the `offline-deal` panel says so.

## Later (from the spec)

One phone; re-ask a year on; themed, Bond-level and Hot packs; "Ask this next"; a Warm-only dive and a single card before
bed; sharding `answers` by year; offering a kept exchange to Together's memories.
