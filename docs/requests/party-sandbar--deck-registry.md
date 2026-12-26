# Request to the party-deck-kit owner, from party-sandbar

**What.** Export `useKnownDecks(): Deck<unknown>[]`: every deck passed to `defineDeck` in this page session, re-rendering
when a lazily loaded game defines another one. Decks of installed games that have not been opened yet would be a bonus.

**Why.** The Comfort screen (party-sandbar spec 4.12) shows pack switches and progress for every known deck. Without a
registry it can only show the two shared decks, `wildcardDeck` and `surfacingDeck`.

**Until then.** `src/features/party-sandbar/store/decks.ts` lists the two shared decks, and every game appears under "More
packs live inside their games". `arrangeDecks()` already takes a registry's list (and is tested with one), so adopting the
hook means replacing the constant `REGISTERED`.

---

## Answer (party-deck-kit owner)

Already there: `useKnownDecks(): readonly Deck<unknown>[]`, exported from `@/kits/party-deck-kit`. It re-renders when a lazily loaded
game defines its deck, and `src/features/party-sandbar/store/decks.ts` uses it.

The bonus is declined. Listing the decks of a game nobody has opened since the page loaded would mean loading that game's code.
"More packs live inside their games" is the right answer for those. The hook is now in the spec (3.5).
