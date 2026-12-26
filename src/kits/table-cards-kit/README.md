# Playing-Card Kit (`table-cards-kit`)

A 52-card deck as plain numbers, the pure helpers a card game's rules need, and the touch components that show it:
one hand, one opponent's hand, piles, melds, a grid, and cards in flight. Import only from `@/kits/table-cards-kit`.

Gallery, no session needed: `http://127.0.0.1:5173/src/kits/table-cards-kit/dev/demo.html`
(`?tab=hand|table|cards|zones|phones`, `&theme=dark`, and for the hand `&cards=14&on=melds,left,large,four,multi,limited,nodrag`; `on=slow` for half speed). The Motion shelf on `tab=table` has every kind of flight. The `phones` tab is a two-phone sandbox and needs a Raft.

The kit owns no synced data, sends no notifications and grants nothing.

## Cards

A `CardId` is a number: `0..51`, `52` and `53` for the two jokers, `HIDDEN` (`-1`) for a card you may not see.
**The last element of a pile is its top.**

```ts
import { cardId, cardName, cardShort, deal, drawTop, freshDeck, parseCards, topOf } from '@/kits/table-cards-kit';

cardId('hearts', 7);               // 19
parseCards('7S 7H 7D KC');         // [6, 19, 32, 51] — handy in tests
cardName(19);                      // 'seven of hearts'
cardShort(19);                     // '7♥'

const d = deal({ seed: 'otter', n: 0 }, freshDeck(), [10, 10]);   // same cursor, same deal, on every phone
const up = drawTop(d.stock);
// d.hands[0], d.hands[1], up.rest (stock), up.drawn (discard), d.cur (store this for the next shuffle)
```

| Function | |
|---|---|
| `freshDeck({ jokers?, ranks? })` | ascending ids; shuffle by dealing |
| `deal(cur, deck, sizes)` → `{ hands, stock, cur }` | round-robin from the top; throws `RangeError` if the deck is too small |
| `drawTop(pile, n?)` → `{ drawn, rest }`, `topOf(pile)` | never throws; `drawn[0]` was on top |
| `recycle(cur, discard, { keepTop? })` → `{ stock, discard, cur }` | turns the discard pile into a new stock |
| `removeCards(from, cards)` | throws `RangeError` if one is missing |
| `suitOf`, `rankOf`, `colourOf`, `pipValue`, `sameRank`, `sameSuit`, `isAdjacentRank(a, b, { wrap? })` | `suitOf`, `rankOf`, `pipValue` throw on `HIDDEN`: a masked card reaching the rules is a bug |
| `isStandard`, `isJoker`, `isHidden`, `SUITS`, `SUIT_DISPLAY`, `JOKER_A`, `JOKER_B` | |
| `rankLabel`, `cardCode`, `parseCards`, `formatCards` | `cardCode(51)` is `'KC'`; codes round-trip |
| `sortHand(cards, 'suit' \| 'rank', { aceHigh? })`, `compareCards` | jokers after the cards, `HIDDEN` last |
| `maskZone(cards, visible)`, `maskWhere(cards, (c, i) => boolean)` | for `viewFor`: same length, no identities |

### Melds and counting

```ts
const r = bestMelds(parseCards('7S 7H 7D 8D 9D KC'), pipValue);
// { melds: [7♦ 8♦ 9♦], deadwood: [7♠ 7♥ K♣], total: 24 }
```

`MeldOptions` is `{ sets?, runs?, min?, aceHigh?: boolean | 'both' }`; aces are low by default. Jokers never meld.

| Function | |
|---|---|
| `bestMelds(hand, value, opts?)` | least deadwood, the same answer for any order of the hand |
| `layoffs(cards, onto, opts?)` → `{ laid: { card, meld }[], left, melds }` | runs before sets, chains |
| `bestMeldsAfterLayoffs(hand, onto, value, opts?)` | arranges the hand around the other side's melds |
| `discardOptions(hand, value, opts?)` | every discard with the total it leaves, best first |
| `findSets`, `findRuns`, `meldKind` | candidates, and the kind of one group |
| `fifteens`, `pairsIn`, `runsIn` | cribbage counters, up to 8 cards |

`bestMelds` takes well under 5 ms for 14 cards; still, wrap it in `useMemo`.

## Components

Each reads the member's Comfort settings itself (back, four colours, large index, left-handed, drag). Outside a
session wrap them in `<CardStyleProvider value={completeCardStyle}>`; a complete value never touches core.

```tsx
const order = useHandOrder(session.matchId, shown.hands[me]);
const sel = useHandSelection({
  cards: order.ordered,
  playable: interactive ? legal : [],
  onPlay: (card) => propose({ t: 'discard', card }),
  onIllegal: () => why('Draw first, then let one go.'),
});

<Hand cards={order.ordered} selected={sel.selected} playable={interactive ? legal : undefined}
      onTap={sel.onTap} onPlay={sel.onPlay} onReorder={order.setOrder}
      sortButton sortMode={order.mode} onSort={order.sortBy} newest={order.newest} disabled={!interactive || anim.busy} />
```

| Component | Props worth knowing |
|---|---|
| `Hand` | `overflow` `'rows'` (default) or `'scroll'`; `groups` are drawn first with a bracket (above the cards in the back row of two) and stay put; `multi` never plays on a tap; needs the full width of the screen, it brings its own 12 px padding |
| `OpponentHand` | `count` only, never ids; `revealed` at a showdown; `thinking`, `rotated` |
| `Pile` | `faceDown` for a stock (the top is never named or drawn); pass `cards` (the pile, or its last few) instead of `top` whenever you have them, so the card beneath shows while the top one is taken; switched off by a keyboard tap, it keeps the focus until that moves on; `fan` shows that many; `action` is the pill and part of the name; `glow` for a legal pile |
| `MeldRow` | `owner` 0 solid bar, 1 dotted; with `highlight`, only those melds can be tapped; `fresh`, `loose` |
| `CardGrid` | row by row, `HIDDEN` cells flip when they become known; `selectable`, `selected`, `marks` |
| `PlayingCard` | one card: `size` (`'sm' \| 'md' \| 'lg'` or px), `selected`, `dimmed`, `glow`, `mark`, `faceDown`, `flip`, `onTap` |
| `CardChips` | small cards inside a line of text |

Hand input: a tap lifts, a second tap plays, a drag up of 48 px plays, a drag sideways arranges, the arrow buttons
move the one lifted card. Keys: arrows, Home, End, Enter, Space, and Alt with an arrow to arrange. In a sliding hand a
sideways drag slides; the arrow buttons and keys arrange. When cards come or go under the finger, the drag lets go and
nothing is played. A finger that leaves the glass elsewhere ends the drag too. When the focused card is played, the focus moves to
its neighbour. In a sliding hand the dragged card is drawn above the hand, and a card that arrives out of sight is slid into view.

`useHandOrder(key, cards, { initial?, aceHigh? })` keeps the arrangement on this phone (`@/core/prefs`, 24 most
recent keys). In one-phone mode add the seat to the key. `reconcileOrder(prev, cards, mode, aceHigh?)` is its pure part.

## Motion

```tsx
const { run, skip, release, busy, layer } = useCardAnimator(comfort.speed);

// The shell's `view` is the position BEFORE the events in `playing`; the next one comes after onPlayed().
useLayoutEffect(() => {
  if (!playing) return;
  let live = true;
  void run(toAnims(playing, me), { gapMs: 250, quiet: true }).then(() => {
    if (live) onPlayed();
  });
  return () => {
    live = false;
    skip();
    release();   // in the commit that brings the next position: nothing doubled, nothing missing
  };
}, [playing]);

return <div className="relative">…zones drawn from `view`…{layer}</div>;   // relative, and around every zone
```

Landed cards stay on the layer until `release()`. **Don't release in the promise handler** under the shell: the old
position would show for a frame. `viewContract.test.tsx` runs this wiring. (A page without the shell that keeps the shown
position itself calls its own `setShown(next)` and `release()` together; see `SandboxTable.tsx`.)

```ts
// A stock draw is { t: 'draw', seat, from: 'stock', secret: { card } }; core removes `secret` for the other seat.
const drawStep = { t: 'draw', card: e.card ?? e.secret?.card ?? HIDDEN, from: e.from, to: e.seat === me ? 'hand' : 'opp' };
```

Take a drawn card from the event, never from `view`: that is still the position before the draw. Propose a stock draw
with `{ direct: true }`, and keep hand and piles disabled while `session.busy`.

A step is `{ t, card, from, to, faceUp?, stagger? }` with `t` one of `deal`, `draw`, `play`, `discard`, `flip`,
`collect`. A place is a zone name (`'stock'`, `'hand'`) or `{ zone, card }` / `{ zone, slot }`.
The card that takes off hides at its source, also when `from` is only the name of its zone: `from: 'discard'` is enough to take the
top discard. Zone names default to
`hand`, `opp`, `melds`, `grid`, and a pile's label in kebab-case; two grids need two names. `dealAnims('stock',
[{ zone: 'hand', cards }, { zone: 'opp', cards }])` builds an opening deal.

**Laying melds.** Send the cards of a new meld to the row in the order the meld will show them, staggered; send a lay-off to any card
of its meld. The row opens room first, so every card lands where `MeldRow` will draw it.

```ts
const meld = cards.map((card) => ({ t: 'play', card, from: { zone: 'hand', card }, to: 'melds', stagger: true }));
const layOff = { t: 'play', card, from: { zone: 'hand', card }, to: { zone: 'melds', card: anyCardOfThatMeld } };
```

The room closes with `release()`, like the landed cards. Melds in the order `bestMelds` and `layoffs` return match exactly.

- Real cards that end up somewhere else than where their copy landed (a drawn card sorted into the hand, a deal that is arranged)
  slide there in 180 ms after `release()`. Games need do nothing for it.
- `run` may be called in the commit that mounts the table. It looks the places up in a microtask, after the components have measured
  themselves.
- `run` never rejects: a step to a place that is not there is skipped, a new `run` finishes the old one, leaving the
  screen resolves it.
- An effect that starts a flight should depend on `playing` alone. A page of your own that depends on a document must
  keep the same object while its content is the same: an optimistic write delivers one twice and would restart the flight.
- A `HIDDEN` card flies as a back. Pass `quiet: true` for moves the member did not make.
- `cardSfx.shuffle() / lift() / land()` for a game's own moments.

## Do and don't

- Do mask in `viewFor` with `maskZone`. Don't put a hidden card's id in a move, a ghost or the open part of an event:
  it goes in `event.secret`.
- Don't sync hand order, sort mode or lifted cards. They can give a meld away.
- Do `import type` or import helpers freely in `rules.ts`: importing the kit touches no DOM.
- Don't build your own card: `PlayingCard` takes any width.

## Differences from the spec

- **Dimmed cards** (45 %) and the `loose` group (60 %) are washed with the page colour instead of made transparent, so
  the card underneath does not show through the fan.
- **Grouped hands are flat.** Brackets do not follow an arc. When space is short the gap between groups shrinks
  before any index is covered.
- **The arrow buttons** also show while dragging is on: whenever exactly one loose card is lifted and `onReorder` is given.
- **The `new` dot** in a fan sits on the top edge above the visible strip; the far corner would be covered.
- **A fanned pile** shows 27 px of each lower card (at `md`) instead of 14, which cut their indexes in half.
- **Rings and medallions** are smaller on large cards, so the index in the opposite corner stays clear of them.
- **Taking a card by its zone's name** hides that card, and cards on their way to a `MeldRow` get room there (spec 4.12 has neither).
- **Dealing into an empty hand** spreads the cards across the zone instead of stacking them on one point.
- **Retired arrangements** become `null` because `@/core/prefs` has no delete.
- **`bounce`** is accepted and does nothing, as planned for v1.
- Four-colour suits, the large index and the cribbage counters are built (`CARD_OPTIONS` says so).

Later, not built: `bounce`, more backs, press-and-hold to magnify, wild jokers, two packs, a trick area, picking up
from the middle of a discard pile.
