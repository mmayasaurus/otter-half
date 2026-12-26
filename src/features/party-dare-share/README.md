# Dare or Share (`party-dare-share`)

One of you picks Share or Dare, gets a card, answers or does it, and hands the turn over. Passing is free, unlimited and
never shown to the other. A game lasts until somebody taps "That's enough". Spec: `docs/specs/party/party-dare-share.md`.

## What is built

All of the spec's v1 (section 11.6).

| Where | What |
| --- | --- |
| `content/` | 200 shares, 170 core dares, 30 props dares; 36 Warm shares and 24 Warm dares in chunks of their own, only asked for at heat cap 2 |
| `game.ts` | the Match kit game: state, `applyMove`, constants, `cleanText` |
| `deal.ts` | which cards may come (`dealFilter`), the deal with its fallbacks (`drawCard`), ways to finish a card, the otter's choice |
| `textCheck.ts` | the word, line and emoji rules of text dares |
| `view.ts` | which screen a game is on, lobby lists, reward tier, summary line, what to tidy (`settlePlan`) |
| `decks.ts` | the two deck definitions and the bottle wording |
| `matchApi.ts` | the only file that touches the Match kit's hooks |
| `store.ts` | every write besides moves: cards in hand, "enough" signals, stamps and photos, finishing, tidying |
| `launch.ts` | one game per Moonpath step, whichever phone gets there first |
| `live.ts` | the "is choosing" hint; never which card, never how many |
| `model.ts`, `memory.ts`, `lines.ts` | document shapes, what one visit remembers, host lines |
| `screens/`, `parts/` | the screens and their pieces |
| `testing/raft.ts` | two phones in memory, for `App.test.tsx` |

**A pass is never shown, counted or sent.** The card in hand is one private document that is replaced in place, and this module
writes nothing else until the card is played. Any new write on a pass breaks the promise of this game. The deck kit's own
tally is the exception, see Known gaps.

## Browser scenarios

`node scripts/play.mjs party-dare-share` plays spec item 19. Three more, with
`--file src/features/party-dare-share/scenarios/<name>.play.mjs`: `photo` (photos, saying it out loud, bottles, the three-game limit),
`warm` (the two-sided switch, resting it mid-game, fenced topics) and `launch` (a Moonpath step on both phones).

## Deviations from the spec

- **`config.deal`** keeps a launch's moods and minutes with the game, so that both phones deal by them for all six cards.
- **"Set up a game first"** is a small link under "Deal the first card" in the empty lobby; otherwise the first game could
  not have a Warm deck, a setting or another starter.
- **A dare with both props and a seated alternative** shows both lines. The spec describes one or the other.
- **A photo that is ready but not sent has no "Change it"**: it is uploaded already, and it leaves by itself.
- **More files than suggested** (`launch.ts`, `model.ts`, `memory.ts`, `parts/`), to keep `store.ts` and `Turn.tsx` readable.

## Kit requests

- `docs/requests/party-dare-share--partner-bottles.md`: deal only my partner's bottles. Until then my own is skipped and
  the deal repeated without bottles.
- The Match kit has no way for the otter who is not to move to end a game. "That's enough" is therefore a small signal
  document, and the next phone that may move closes the match. Lists go by `isWrapped`, not by the kit's status.

## Known gaps

- **Acceptance item 19 is not met to the letter.** It wants no trace of a pass in any document the partner can read. Two shared
  documents of the deck kit do hold the ids of passed cards: `party-deck-kit.seen` (every dealt card, and that a skipped one
  waits to come back) and `party-deck-kit.cycles` (the last 20 dealt). That is how the couple never gets a card twice, spec
  4.4 asks for `deck.skip`, and item 5 allows it. No screen shows it and the data names nobody, but somebody who reads the
  synced data with developer tools could work it out. The tests hold everything else to "no trace". Asked for in
  `docs/requests/party-dare-share--skip-trace.md`.
- The reward toast at the end shows the play kit's own reason code ("party.finish.standard"). The kit writes it; already asked for
  in `docs/requests/party-deep-dive--reward-reasons.md`.
- The "is choosing" hint is best effort: it travels on a live channel and is gone after a while.
- A photo needs a connection to be sent; offline the screen says so and the words-only way stays open.

## Later (from the spec)

One phone; a Hot pack; timed dares; a gallery of dare photos and "keep this photo"; themed and seasonal packs; a home
widget; dares that dress up your otter; asking old shares again a season later; a "last card" wrap; bottle fields for a
text rule or "apart only".
