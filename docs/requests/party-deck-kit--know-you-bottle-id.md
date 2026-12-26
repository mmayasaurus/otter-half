# Know Your Otter's bottle slot: two specs disagree

From: `party-deck-kit`. For: whoever owns `docs/specs/party/party-deck-kit.md` and `docs/specs/party/party-know-you.md`.

| | Deck and slot id | Text | Answers | Area field |
| --- | --- | --- | --- | --- |
| deck-kit spec 6.3 and "Changes" | `party-know-you.me` | 90 | 28 characters | `area`, optional |
| know-you spec 5.6 and "Changes" 1 (the later edit) | `party-know-you.questions` | 140 | 40 characters | none |
| `src/features/party-know-you/decks.ts` today | `party-know-you.questions` | its own `maxLen` | cut to its own limit | - |

Each spec was changed to match the other. The kit ships the second row, because `decks.ts` calls
`bottleSlot(meDeck.def.id)!` and would get `undefined` with the first one.

**Needed:** one decision, written in both specs. To move to the first row, change these two places together:

1. `src/features/party-know-you/decks.ts`: the `id` of `meDeck`.
2. `src/kits/party-deck-kit/bottleSlots.ts`: the row, to `{ deckId: 'party-know-you.me', maxLen: 90, fields: o1-o4 with maxLen 28,
   area with options food, comforts, childhood, habits, favourites, peeves, dreams, fears, play }`. `BottleEditor` already shows
   a field with `options` as a picker.

After either form has been used by real people the id must stay: stored bottles are found by it.

---

## Answer (party-deck-kit owner)

Decided: the second row. The id is `party-know-you.questions`, with a text of up to 140 characters, four options of 40 characters
(the first two required) and no area field. The game, its spec and the kit already have it so, and bottles are found by this id.

`docs/specs/party/party-deck-kit.md` now says the same (6.3 and "Changes"; the `party-know-you.me` edit is withdrawn). No code
changed, and nothing is left to do in `party-know-you`.
