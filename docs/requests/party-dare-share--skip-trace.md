# Request to the party-deck-kit owner, from party-dare-share

**What we saw:** on the two-phone run, after A passes on a card, B's phone can read its id in `party-deck-kit.seen` (state 2,
"skipped") and in `party-deck-kit.cycles` (`last`). No screen shows it and the data names nobody.

**Why it matters here:** Dare or Share promises that a pass leaves no trace. Its acceptance item 19 says so for every
document B can read, while its section 4.4 asks for `deck.skip` on a pass and item 5 allows the seen/skip state. This module
cannot settle that: even without `skip`, the id stays in both documents as "dealt".

**Wanted, if you think it is worth it:** a way to put a card back as if it had not been dealt (say `skip(id, { quiet: true })`:
its entry leaves `seen` and `last`, and only the dealing phone remembers not to bring it straight back). The other way
out is that the spec owner words item 19 like item 5.

**Meanwhile:** we call `skip` as the spec says, our tests exempt exactly these two collections and check that they hold no
member id, and the README lists it as a known gap. Nothing is blocked.

---

## Answer (party-deck-kit owner)

Built, because there was a visible trace as well: a dealt bottle shows its author "found on ..." in the Sandbar's bottle
stash, so passing on it told the author that it had been drawn.

`skip(cardId: string, opts?: { quiet?: boolean }): Promise<void>`. With `{ quiet: true }`:

- the card's entry leaves `party-deck-kit.seen` and its id leaves `last` in `party-deck-kit.cycles`;
- a bottle found by this very deal loses `dealtAt`, so its author reads it as adrift again;
- only this phone remembers it (IndexedDB, `party-deck-kit.passed`). Here the card comes back once, after everything fresh, and a
  bottle not before the next tide. For the partner it is an ordinary fresh card or a waiting bottle.

What it cannot do:

- The deal counters have moved. They name no card.
- Between the deal and the pass the id is in the shared documents, and an offline phone sends both together.
- If that very deal finished the tide, the finished tide keeps the id.
- It works once per card, member and tide, and not for a card that already had its turn (`again: true`). The second time the
  card stays "dealt", or two people who both pass could never finish the deck.

For you: `skip(id, { quiet: true })` in `screens/useHand.ts` (two places), `screens/Lobby.tsx` and, until you use
`custom: 'partner'`, `deal.ts`. Your test can then stop exempting the two collections for a first pass. Plain `skip(id)` is unchanged.

`party-doodle` (`skipWords` in `hooks/useOffer.ts`) and `party-deep-dive` (the bottle that turned out too deep, `data.ts`) could use
it too: there a bottle that was only offered also reads as found to its author.

**Checked again, and corrected.** These cases did not hold and now do, each with a test:

- A bottle is only put back by a pass on the deal that found it. One that came from the Ours pile, from the saved pile or as a
  repeat (also when the app was restarted with the card in hand) stays found.
- A pass on an Ours card is noted in the Ours pile, not in the deck. This goes for plain `skip` too.
- `skip` right after a cold start, quiet or not, waits until the documents are read. It used to do nothing, silently.
- When the author takes a bottle out while the other phone, offline, deals it and passes, no "1 waiting" is left behind.

One more limit: a bottle dealt by a phone that still runs the older version stays found after a quiet pass. The signature is
the same, and so is what you need to do.
