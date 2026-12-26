# `table-cards-kit` — Playing-Card Kit

Kind: kit · Size: L · Priority 1 · Depends on: `table-core-kit` (and the platform: `@/core/ui`, `@/core/fx`,
`@/core/prefs`, `@/core/sdk` for the dev sandbox only).
Lives in `src/kits/table-cards-kit/`, public entry `index.ts`. No manifest, no route, no synced collections
in production.

Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/table/_overview.md` (sections 3.4, 3.5, 3.7,
4.5, 8) and the research notes `table--classic-games-catalog.md` (Catalog §4, §6.2, §6.4, §6.9) and
`table--digital-tabletop-ux.md` (UX §1.10, §1.11, §6, §7.3). Where the overview's sketch in 4.5 and this file
differ, this file is the refined contract: every name in the sketch is kept with the same meaning, and
everything added here is optional for callers.

Alignment notes for the builder:

- From `@/kits/table-core-kit` this kit imports exactly: `HIDDEN`, `shuffled`, the types `SeedCursor`, `Seat`
  and `Comfort`, and the hook `useComfort`. Nothing else. Core is built; its
  `index.ts` and `README.md` are the reference for names.
- "Synthesized sounds from the Game kit" means `sfx` and `haptics` from `@/core/fx` (PLATFORM section 10).
  The kit never touches WebAudio or `navigator.vibrate` itself.
- Motion uses the installed `motion` package (`import { motion } from 'motion/react'`). Look up its current
  API with the Context7 tools before using layout animations.
- The kit knows no game. It contains no rule of gin, golf, cribbage or any other game. Meld search and the
  cribbage counters live here only because several games share them (overview 5.1).

---

## 1. Summary and fantasy

This is the deck in the driftwood drawer: one pack of cards with a kelp-weave back, a hand you can fan with
one thumb, a stock that gets visibly thinner, and a discard pile you can both see. Every card game on the
Driftwood Table is built from these parts, so a lifted card, a glowing pile and a "new" dot mean the same
thing in Gin Rummy, Golf, Crazy Eights and Cribbage, and either partner can sit down at any of them without
relearning the table.

For two people it does one more important thing: it makes hidden hands feel fair and calm. Your phone shows
your cards and the backs of your partner's. Their draw from the stock arrives as a face-down card sliding
into their hand; their discard arrives face up. Nothing waits for the other phone, so a turn taken at
breakfast and answered at midnight still plays like cards on a real table.

---

## 2. Modes and two-player model

A kit has no modes of its own. It supplies the pieces each session mode in overview 3.3 needs, and it
defines how hidden cards are handled on two phones.

### 2.1 What the kit provides for each mode

| Need | What the kit provides | Who supplies the data |
|---|---|---|
| Seeded deal, identical on both phones | `freshDeck`, `deal`, `recycle` on a core `SeedCursor` | The game's `setup` and `apply`, run by core |
| "I see mine, not yours" | `maskZone`, `maskWhere`, `HIDDEN`; components that draw `HIDDEN` as a card back | The game's `viewFor`; core passes components only the masked view |
| My hand in the thumb zone | `Hand`, `useHandSelection`, `useHandOrder` | The viewer's own cards from the masked view |
| My partner's hand | `OpponentHand` (backs and a numeral) | A count, or a masked array's length |
| Shared piles | `Pile` (stock, discard), `MeldRow`, `CardGrid` | Public zones from the view |
| Catch-up of the partner's turn | `useCardAnimator` and `CardAnim` steps between named zones | The game's view maps `TableEvent`s to steps |
| One-phone mode | `rotated` on `OpponentHand`, `CardGrid`, `MeldRow`; the curtain itself is the shell's | The tabletop session from core |
| The Tide (bot) | Pure helpers only (`bestMelds`, `discardOptions`, `layoffs`, counters). Bots get the masked view | The game's `bot.ts` |

### 2.2 The honour table, exactly

The domain's trust model (overview 3.5) is implemented by core (`Sealed<S>` in the match document). This kit
adds three rules that every card game follows.

1. **Sealed zones.** Both hands, the stock order and any face-down cards are part of the sealed engine state
   in the shared match document. The kit never reads or writes documents. It receives arrays.
2. **Masking keeps the count.** A zone the viewer may not see is replaced by an array of the same length
   filled with `HIDDEN`. Counts are public (as at a real table); identities are not. No component accepts a
   "real id plus a hide flag" for a card the viewer may not see: if the id reaches a component, it is public
   to that viewer.
3. **Order is private too.** How a partner arranges their hand can reveal their melds. Hand order, sort mode
   and lifted cards are device-local state (`@/core/prefs` and React state). They are never written to a
   synced document and never sent on a channel.

Standard visibility for the zones a card game has (games apply this in `viewFor`):

| Zone | Owner sees | Partner sees | Spectator (curtain, result replay before the end) |
|---|---|---|---|
| A hand | faces | backs, count | backs, count |
| Stock | back, count | back, count | back, count |
| Discard pile | top card (or the fan the game allows) | the same | the same |
| Face-down table cards (Golf grid, a crib) | back | back | back |
| Face-up table cards, melds | faces | faces | faces |
| Everything, after the match is over | faces | faces | faces (Fair Shake reveal) |

### 2.3 Two phones, step by step

Partners are Sam (seat 0) and Robin (seat 1) in a draw-and-discard game. Robin is offline.

1. Sam opens the match. Core unseals the state, runs the game's `viewFor(state, 0)` and hands the view to the
   game's `View`. Sam's `Hand` shows ten faces. `OpponentHand` shows ten backs and the numeral 10. The stock
   `Pile` shows a back and "31". The discard `Pile` shows the 7♥.
2. Sam taps the stock. This reveals information, so the view calls the session with the draw move and core
   commits it with compare-and-set. Until the server has answered, `session.busy` is true, hand and piles are disabled and
   nothing of the card is shown. The drawn card was fixed when the hand was dealt (it is the last
   element of the sealed `stock` array), so no new randomness is used and nothing needs Robin's phone. If
   Sam's phone is offline, the commit is refused by core (`reason: 'offline'`) and the pile shows no change;
   arranging and sorting still work.
3. Once the commit has landed, the animator on Sam's phone flies the card from `stock` to `hand`, face up, and `useHandOrder` marks it
   "new". Sam drags it into place (local), lifts the K♣ and taps the discard pile. The view proposes the
   discard; core commits it.
4. Robin opens the app at midnight from the "your turn" notification. Catch-up hands Robin's view the two
   events. Robin's view plays them through the same animator: a **back** flies from `stock` to `opp` (Robin
   may not see what Sam drew), then the K♣ flies face up from `opp` to `discard`. Then Robin's hand unlocks.
5. If both are in the match at once, the same commits arrive within about a second and animate the same way.
   The only live extra the kit supports is `OpponentHand thinking`, a small wobble with no position in it
   (section 3.7).

Simultaneous phases (`toMove === 'both'`, for example choosing two cards to turn up in Golf or crib discards)
are ordinary commits from each phone. Core retries the losing compare-and-set; the kit's components simply
re-render from the new view. A selection a partner has made but not committed is local and survives a
re-render because `useHandSelection` keys on card ids.

### 2.4 When the partner is away

Nothing in this kit waits for the partner. Deals, draws, flips and reshuffles are all functions of the sealed
state and the seed cursor. Solo practice against the Tide and one-phone mode use the same components with
views from core's solo and tabletop sessions, and work fully offline.

---

## 3. Public API

Everything below is exported from `@/kits/table-cards-kit`. Nothing else is importable.

### 3.1 Card model

```ts
export type CardId = number;          // 0..51 standard cards, 52 and 53 jokers, HIDDEN (-1, from core) = face down
export type Suit = 'spades' | 'hearts' | 'diamonds' | 'clubs';
export { HIDDEN } from '@/kits/table-core-kit';

export const SUITS: readonly Suit[];            // id order: spades, hearts, diamonds, clubs
export const SUIT_DISPLAY: readonly Suit[];     // fan order: spades, hearts, clubs, diamonds (colours alternate)
export const JOKER_A = 52;                      // "sun joker"
export const JOKER_B = 53;                      // "moon joker"

export function cardId(suit: Suit, rank: number): CardId;     // rank 1 = ace .. 13 = king
export function suitOf(c: CardId): Suit;                      // RangeError for jokers and HIDDEN
export function rankOf(c: CardId): number;                    // 1..13; RangeError for jokers and HIDDEN
export function isStandard(c: CardId): boolean;               // 0..51
export function isJoker(c: CardId): boolean;                  // 52 or 53
export function isHidden(c: CardId): boolean;                 // c === HIDDEN
export function colourOf(c: CardId): 'red' | 'black';         // hearts and diamonds are red; jokers: A red, B black
export function sameRank(a: CardId, b: CardId): boolean;      // false if either is not standard
export function sameSuit(a: CardId, b: CardId): boolean;
export function isAdjacentRank(a: CardId, b: CardId, o?: { wrap?: boolean }): boolean;   // wrap: king and ace touch
export function pipValue(c: CardId): number;                  // ace 1, 2..10 face value, J Q K 10, jokers 0

// names and notation
export function rankLabel(rank: number): string;              // 'A' '2' .. '10' 'J' 'Q' 'K'
export function cardName(c: CardId): string;                  // "seven of hearts", "sun joker", "face-down card"
export function cardShort(c: CardId): string;                 // "7♥", "10♠", "A♦", "★", "☆", "▮" for HIDDEN
export function cardCode(c: CardId): string;                  // "7H", "TS", "AD", "X1", "X2", "??"
export function parseCards(text: string): CardId[];           // "7S 7H 7D 8D 9D KC"; also accepts "10" and ♠♥♦♣
export function formatCards(cards: CardId[]): string;         // inverse of parseCards, space separated codes
```

Id layout: `id = suitIndex * 13 + (rank - 1)` with suits in `SUITS` order.

| Suit | Ids | Ace | King |
|---|---|---|---|
| spades | 0–12 | 0 | 12 |
| hearts | 13–25 | 13 | 25 |
| diamonds | 26–38 | 26 | 38 |
| clubs | 39–51 | 39 | 51 |

`parseCards('7S 7H 7D 8D 9D KC')` returns `[6, 19, 32, 33, 34, 51]`.

### 3.2 Decks, deals and piles

```ts
export function freshDeck(o?: { jokers?: 0 | 1 | 2; ranks?: number[] }): CardId[];
export function deal(cur: SeedCursor, deck: CardId[], hands: number[]):
  { hands: CardId[][]; stock: CardId[]; cur: SeedCursor };
export function topOf(pile: CardId[]): CardId | undefined;                    // the last element
export function drawTop(pile: CardId[], n?: number): { drawn: CardId[]; rest: CardId[] };   // drawn[0] was on top
export function recycle(cur: SeedCursor, discard: CardId[], o?: { keepTop?: number }):
  { stock: CardId[]; discard: CardId[]; cur: SeedCursor };
export function removeCards(from: CardId[], cards: CardId[]): CardId[];       // RangeError if a card is absent
```

**Pile convention (binding for every card game): the top of a pile is its last element.** Drawing pops,
discarding pushes.

### 3.3 Sorting and masking

```ts
export function sortHand(cards: CardId[], by: 'suit' | 'rank', o?: { aceHigh?: boolean }): CardId[];
export function compareCards(a: CardId, b: CardId, by: 'suit' | 'rank', o?: { aceHigh?: boolean }): number;
export function maskZone(cards: CardId[], visible: boolean): CardId[];                  // copy, or all HIDDEN
export function maskWhere(cards: CardId[], isVisible: (c: CardId, i: number) => boolean): CardId[];
```

### 3.4 Melds and counting (pure)

```ts
export interface MeldOptions {
  aceHigh?: boolean | 'both';        // false (default): A-2-3 only. true: Q-K-A only. 'both': either, never K-A-2
  min?: number;                      // shortest run, default 3
  sets?: boolean; runs?: boolean;    // which meld kinds count, both default true
}
export interface MeldResult { melds: CardId[][]; deadwood: CardId[]; total: number }

export function meldKind(cards: CardId[], o?: MeldOptions): 'set' | 'run' | null;
export function findSets(cards: CardId[]): CardId[][];
export function findRuns(cards: CardId[], o?: { aceHigh?: boolean | 'both'; min?: number }): CardId[][];
export function bestMelds(cards: CardId[], value: (c: CardId) => number, o?: MeldOptions): MeldResult;
export function layoffs(deadwood: CardId[], onto: CardId[][], o?: MeldOptions):
  { laid: { card: CardId; meld: number }[]; left: CardId[]; melds: CardId[][] };
export function bestMeldsAfterLayoffs(cards: CardId[], onto: CardId[][], value: (c: CardId) => number, o?: MeldOptions):
  MeldResult & { laid: { card: CardId; meld: number }[] };
export function discardOptions(cards: CardId[], value: (c: CardId) => number, o?: MeldOptions):
  (MeldResult & { card: CardId })[];                       // best first: what is left after discarding `card`

// cribbage counters
export function fifteens(cards: CardId[]): CardId[][];     // every subset of 2+ cards whose pipValue sums to 15
export function pairsIn(cards: CardId[]): CardId[][];      // every two cards of equal rank
export function runsIn(cards: CardId[]): CardId[][];       // every run of the longest length >= 3, suits ignored
```

### 3.5 Look and style

```ts
export type CardSize = 'sm' | 'md' | 'lg';                 // 40x56, 62x87, 84x118 CSS px
export interface CardStyle {
  back: string;                      // a CARD_BACKS id; unknown ids fall back to CARD_BACKS[0]
  fourColour: boolean; largeIndex: boolean;
  leftHanded: boolean; drag: boolean; speed: Comfort['speed'];
}
export function useCardStyle(): CardStyle;                 // from core's useComfort(), unless a provider overrides
export function CardStyleProvider(p: { value: Partial<CardStyle>; children: ReactNode }): JSX.Element;
export interface CardBack { id: string; name: string; blurb: string }
export const CARD_BACKS: readonly CardBack[];              // 'kelp-weave' (default), 'scallop', 'night-swell'
export const CARD_OPTIONS: { fourColour: boolean; largeIndex: boolean };   // which comfort toggles this build honours
```

Mapping from `Comfort`: `back = cardBack`, `fourColour = fourColourSuits`, `largeIndex`, `leftHanded`, `drag`,
`speed`. The provider is for rules-sheet demos, the gallery and tests; games never need it.

### 3.6 `PlayingCard`

```ts
export function PlayingCard(p: {
  id: CardId;                        // HIDDEN draws the back
  size?: CardSize | number;          // default 'md'; a number is a width in px (height = round(width * 1.4))
  selected?: boolean;                // lifted 18 px with a ring
  dimmed?: boolean;                  // 45 % opacity: not playable right now
  glow?: boolean;                    // pulsing ring: a suggested or legal target
  onTap?(): void;                    // renders a <button>; without it a non-interactive image
  // additions
  faceDown?: boolean;                // draw the back even though the id is known (used by the animator)
  flip?: boolean;                    // default true: animate when the card turns over
  mark?: 'new' | 'pair';             // small corner badge with a text alternative
  back?: string;                     // override the member's card back (previews)
  label?: string;                    // replaces the default accessible name
  anchor?: { zone?: string; slot?: number };   // data attributes for the animator (section 3.12)
}): JSX.Element;
```

### 3.7 `Hand` and `OpponentHand`

```ts
export function Hand(p: {
  cards: CardId[];                   // display order, left to right
  selected?: CardId[];               // lifted cards (controlled)
  playable?: CardId[];               // if given, every other card is dimmed
  onTap?(c: CardId): void;
  onPlay?(c: CardId): void;          // second tap on a lifted card, or drag-up
  onReorder?(cards: CardId[]): void; // enables drag-to-reorder, nudge buttons and the sort button's effect
  sortButton?: boolean;
  groups?: CardId[][];               // meld groups shown first, bracketed
  // additions
  multi?: boolean;                   // several cards may be lifted; second tap lowers instead of playing
  disabled?: boolean;                // not my turn, or animating: cards can be lifted and arranged, not played
  newest?: CardId | null;            // shows the 'new' mark
  size?: 'md' | 'lg';                // default 'md'
  overflow?: 'rows' | 'scroll';      // default 'rows'
  sortMode?: 'suit' | 'rank' | 'manual'; aceHigh?: boolean;   // what the sort button shows and applies
  onSort?(by: 'suit' | 'rank'): void;                          // if absent: onReorder(sortHand(cards, by))
  zone?: string;                     // animator zone name, default 'hand'
  label?: string;                    // accessible name, default "Your hand"
}): JSX.Element;

export function OpponentHand(p: {
  count: number;
  // additions
  name?: string;                     // "Robin" -> "Robin's hand: 10 cards, face down"
  revealed?: CardId[];               // at a showdown: draw these faces instead of backs
  thinking?: boolean;                // gentle wobble of the middle back; carries no position
  rotated?: boolean;                 // one-phone mode: turned 180 degrees
  zone?: string;                     // default 'opp'
}): JSX.Element;

export function useHandSelection(o: {
  mode?: 'single' | 'multi';         // default 'single'
  playable?: CardId[];
  cards: CardId[];                   // selection is pruned when a card leaves the hand
  onPlay?(c: CardId): void;
  onIllegal?(c: CardId): void;       // tapped twice but not playable: call the shell's why()
}): { selected: CardId[]; onTap(c: CardId): void; onPlay(c: CardId): void; clear(): void; lifted: CardId | null };

export function useHandOrder(key: string, cards: CardId[], o?: { initial?: 'suit' | 'rank' | 'manual'; aceHigh?: boolean }): {
  ordered: CardId[]; mode: 'suit' | 'rank' | 'manual';
  setOrder(next: CardId[]): void;    // a manual arrangement; mode becomes 'manual'
  sortBy(by: 'suit' | 'rank'): void;
  newest: CardId | null;             // the single card added since the last change, for about 4 s
};
export function reconcileOrder(prev: CardId[], cards: CardId[], mode: 'suit' | 'rank' | 'manual', aceHigh?: boolean): CardId[];
```

### 3.8 `Pile`, `MeldRow`, `CardGrid`, `CardChips`

```ts
export function Pile(p: {
  top?: CardId; count: number; label: string;
  faceDown?: boolean;                // a stock: draw the back whatever `top` is
  fan?: number;                      // show up to this many cards from `cards`, fanned
  onTap?(): void; glow?: boolean;
  // additions
  cards?: CardId[];                  // the ids for a fan; the last element is the top
  action?: string;                   // pill under the pile and part of the accessible name: "Draw", "Take"
  disabled?: boolean; size?: 'sm' | 'md'; zone?: string;      // zone defaults to the label in kebab-case
}): JSX.Element;

export function MeldRow(p: {
  melds: CardId[][]; owner?: Seat; onMeldTap?(i: number): void;
  // additions
  highlight?: number[];              // melds that glow as lay-off targets
  fresh?: CardId[];                  // cards that get the 'new' mark (just laid off)
  loose?: { cards: CardId[]; label: string };   // an unmatched group drawn after the melds, dimmed, with its label
  size?: 'sm' | 'md'; rotated?: boolean; zone?: string; label?: string;
}): JSX.Element;

export function CardGrid(p: {
  rows: number; cols: number; cards: CardId[];   // row-major; HIDDEN = face down
  onTap?(i: number): void; marks?: Record<number, 'pair' | 'new'>;
  // additions
  selectable?: number[];             // cells that pulse as legal choices; others ignore taps
  selected?: number | null;
  size?: CardSize | 'fit';           // default 'fit': as large as the container allows, at most 'lg'
  rotated?: boolean; zone?: string; label?: string;
}): JSX.Element;

export function CardChips(p: { cards: CardId[]; wrap?: boolean }): JSX.Element;   // inline text chips "7♥ 8♥ 9♥" for score lines
```

### 3.9 Motion

```ts
export type ZoneRef = string | { zone: string; slot?: number; card?: CardId };
export type CardAnim = {
  t: 'deal' | 'draw' | 'play' | 'discard' | 'flip' | 'collect' | 'bounce';
  card: CardId;                      // HIDDEN flies as a back
  from: ZoneRef; to: ZoneRef;
  // additions
  faceUp?: boolean;                  // override the default face rule (section 4.9)
  stagger?: boolean;                 // start 70 ms after the previous step started, instead of after it ended
};
export function useCardAnimator(speed: Comfort['speed']): {
  run(a: CardAnim[], o?: { gapMs?: number; quiet?: boolean }): Promise<void>;
  skip(): void;                      // finish everything now; the pending run() resolves
  release(): void;                   // remove landed cards from the layer (call with the state swap)
  busy: boolean;
  layer: ReactNode;                  // render once inside the table container
};
export function dealAnims(from: ZoneRef, to: { zone: string; cards: CardId[] }[]): CardAnim[];   // round-robin, staggered
export const cardSfx: { shuffle(): void; lift(): void; land(): void };
```

### 3.10 Dev gallery

```ts
export function CardsGallery(): JSX.Element;    // every component in every state, plus the two-phone sandbox (section 10)
```

### 3.11 Usage: rules side

```ts
// table-<game>/rules.ts (shape only; the rules are the game's own)
import { freshDeck, deal, drawTop, maskZone, removeCards, topOf, type CardId } from '@/kits/table-cards-kit';

interface State { hands: [CardId[], CardId[]]; stock: CardId[]; discard: CardId[]; cur: SeedCursor; turn: Seat; over: boolean }

function setup(rules: Rules, seed: SeedCursor, ctx: { firstSeat: Seat }): State {
  const d = deal(seed, freshDeck(), [10, 10]);
  const up = drawTop(d.stock);
  return { hands: [d.hands[0], d.hands[1]], stock: up.rest, discard: up.drawn, cur: d.cur, turn: ctx.firstSeat, over: false };
}

function viewFor(s: State, seat: Seat | 'spectator'): State {
  return {
    ...s,
    hands: [maskZone(s.hands[0], s.over || seat === 0), maskZone(s.hands[1], s.over || seat === 1)],
    stock: maskZone(s.stock, s.over),
  };
}
```

Moves written to turn documents are readable by both partners. A move must never carry a hidden card id:
encode "draw from the stock" as a bare token and let replay derive the card. Use `cardCode` for public cards
(`'x:KC'` for "discard the king of clubs").

### 3.12 Usage: view side

```tsx
import { Hand, OpponentHand, Pile, useCardAnimator, useHandOrder, useHandSelection, topOf } from '@/kits/table-cards-kit';

function View({ view, me, session, interactive, playing, onPlayed, propose, why, comfort }: ViewProps<State, Move, Ev>) {
  const { run, skip, release, busy, layer } = useCardAnimator(comfort.speed);
  const order = useHandOrder(session.matchId, view.hands[me]);
  const free = interactive && !busy && !session.busy;
  const drawing = free && canDraw(view, me);
  const draw = (from: 'stock' | 'discard') => propose({ t: 'draw', from }, { direct: true });
  const discard = (c: CardId) => propose({ t: 'discard', card: c });
  const sel = useHandSelection({
    cards: order.ordered, playable: free ? legalDiscards(view, me) : [],
    onPlay: discard, onIllegal: () => why('Draw first, then let one go.'),
  });

  // `view` is the position BEFORE the events in `playing`. Landed cards stay on the layer; the cleanup runs in the same
  // commit that brings the next position, before the browser paints, so nothing flickers.
  useLayoutEffect(() => {
    if (!playing) return;
    let live = true;
    void run(toAnims(playing, me), { gapMs: 250, quiet: true }).then(() => { if (live) onPlayed(); });
    return () => { live = false; skip(); release(); };
  }, [playing]);

  return (
    <div className="relative flex h-full flex-col">
      <OpponentHand count={view.hands[1 - me].length} name={session.seats[1 - me].name} />
      <div className="flex flex-1 items-center justify-center gap-6">
        <Pile label="Stock" faceDown count={view.stock.length} action={drawing ? 'Draw' : undefined}
              glow={drawing} onTap={drawing ? () => draw('stock') : undefined} />
        <Pile label="Discard" zone="discard" cards={view.discard} count={view.discard.length}
              onTap={!free ? undefined : () => (sel.lifted != null ? sel.onPlay(sel.lifted) : draw('discard'))} />
      </div>
      <Hand cards={order.ordered} selected={sel.selected} playable={free ? legalDiscards(view, me) : undefined}
            onTap={sel.onTap} onPlay={sel.onPlay} onReorder={order.setOrder} sortButton
            sortMode={order.mode} onSort={order.sortBy} newest={order.newest} disabled={!free} />
      {layer}
    </div>
  );
}

// event -> steps. In the partner's copy of a stock draw `secret` is gone, so it flies as a back.
function toAnims(events: Ev[], me: Seat): CardAnim[] {
  return events.map((e) => {
    const mine = e.seat === me;
    if (e.t === 'draw') return { t: 'draw', card: e.card ?? e.secret?.card ?? HIDDEN, from: e.from, to: mine ? 'hand' : 'opp' };
    /* 'discard' */     return { t: 'discard', card: e.card, from: mine ? { zone: 'hand', card: e.card } : 'opp', to: 'discard' };
  });
}
```

**Hidden cards in events.** A card that only one seat may see goes into `event.secret`: a stock draw is
`{ t: 'draw', seat, from: 'stock', secret: { card } }`, a draw from the discard pile `{ t: 'draw', seat, from: 'discard', card }`. Core
removes `secret` for the other seat (Core 4.1 rule 9). Do not look the drawn card up in `view` while `playing` is set: that is
still the position before the draw.

---

## 4. Rules and mechanics

### 4.1 Model

- A deck is an array of distinct `CardId`s. One standard pack plus up to two jokers is supported. Two packs
  shuffled together are not (ids would repeat); helpers de-duplicate their input and tests cover that they do.
- `freshDeck()` returns ids ascending: spades A to K, hearts, diamonds, clubs. `ranks` filters to the listed
  ranks in every suit (for example `[1, 9, 10, 11, 12, 13]` gives 24 cards). `jokers` appends 52, then 53.
- `suitOf` and `rankOf` throw `RangeError` for jokers and `HIDDEN`. That is deliberate: a masked card reaching
  rules code is a bug, and a thrown error in a unit test finds it. Components never call them on `HIDDEN`.
- `cardName`: rank words are ace, two, three, four, five, six, seven, eight, nine, ten, jack, queen, king;
  the pattern is "<rank> of <suit>"; lower case. `HIDDEN` is "face-down card".
- `cardCode` rank characters: `A 2 3 4 5 6 7 8 9 T J Q K`; suit characters `S H D C`. `parseCards` splits on
  whitespace and commas, is case-insensitive, accepts `10` for `T` and the glyphs ♠ ♥ ♦ ♣, and throws
  `SyntaxError` naming the bad token.

### 4.2 Dealing

`deal(cur, deck, hands)`:

1. `[S, cur2] = shuffled(cur, deck)` from core. The input deck is not modified.
2. Cards are dealt from the top (the end of `S`), one at a time, round-robin starting with `hands[0]`,
   skipping a hand that already has its number. The j-th card dealt is `S[S.length - 1 - j]`.
3. `stock` is what remains of `S` (its last element is the next card to be drawn).
4. Returns the new cursor. Throws `RangeError` if the hand sizes add up to more than the deck.

Same cursor and deck always give the same deal on every phone. The game decides which seat is `hands[0]`.

`recycle(cur, discard, { keepTop = 1 })` keeps the top `keepTop` cards as the new discard pile and returns the
rest shuffled as a new stock with the advanced cursor. If nothing is left to shuffle it returns an empty stock
and the cursor unchanged (the game then applies its own "nothing to draw" rule).

`drawTop(pile, n = 1)` returns up to `n` cards, `drawn[0]` being the card that was on top, and never throws on
a short pile.

### 4.3 Sorting

- By suit: suits in `SUIT_DISPLAY` order (spades, hearts, clubs, diamonds, so colours alternate in two-colour
  decks), ranks ascending inside a suit. By rank: ranks ascending, ties in `SUIT_DISPLAY` order.
- `aceHigh` places aces after kings. Default is ace low.
- Jokers come after all standard cards (52 before 53). `HIDDEN` entries come last and keep their count.
- Returns a new array; stable for equal keys.

| Input | Call | Result |
|---|---|---|
| K♣ 2♥ A♠ 7♦ 2♠ | `sortHand(x, 'suit')` | A♠ 2♠ 2♥ K♣ 7♦ |
| same | `sortHand(x, 'suit', { aceHigh: true })` | 2♠ A♠ 2♥ K♣ 7♦ |
| same | `sortHand(x, 'rank')` | A♠ 2♠ 2♥ 7♦ K♣ |
| same | `sortHand(x, 'rank', { aceHigh: true })` | 2♠ 2♥ 7♦ K♣ A♠ |

### 4.4 Masking

`maskZone(cards, visible)` returns a copy when `visible`, otherwise `cards.length` copies of `HIDDEN`.
`maskWhere` does the same per card (a Golf grid with some cards turned up). Neither mutates its input.

### 4.5 Sets and runs

- A **set** is 3 or 4 standard cards of one rank. A **run** is `min` or more standard cards of one suit with
  consecutive ranks. Jokers are never part of a meld in v1 (no wild cards); they are always deadwood.
- Ace handling in runs: default ace low only (A-2-3 is a run, Q-K-A is not). `aceHigh: true` makes the ace
  rank 14 only (Q-K-A is a run, A-2-3 is not). `'both'` allows either end; K-A-2 is never a run.
- `findSets(cards)` returns **every** candidate: for a rank held three times, the one set; for a rank held
  four times, the four-card set and all four three-card subsets (5 candidates).
- `findRuns(cards)` returns every contiguous sub-run of length `min` or more. Five consecutive cards of a suit
  give 6 candidates (three of length 3, two of length 4, one of length 5).
- Output order is deterministic: each set in `SUIT_DISPLAY` order, each run ascending in run order (so Q K A
  under ace high), candidates sorted by length, then by their first card id.
- `meldKind(cards)` returns `'set'`, `'run'` or `null` for one group of cards (order does not matter).
- Input containing `HIDDEN` throws `RangeError`.

### 4.6 `bestMelds`

Finds the collection of pairwise disjoint candidate melds that leaves the lowest `total`, where `total` is the
sum of `value(c)` over the cards in no meld.

- Algorithm: collect candidates from `findSets` and `findRuns`; index the cards; depth-first over the lowest
  unassigned card: either it stays deadwood, or it joins one candidate that contains it and touches no used
  card. Keep the best leaf. Memoise on the used-card bitmask. Exact for any hand; must run in under 5 ms for
  14 cards on a mid-range phone (it is called on every render of a rummy hand).
- Tie-breaks, in order: lowest `total`; fewest deadwood cards; fewest melds; then the lexicographically
  smallest list of melds (melds as sorted id arrays, ordered by first id). The result never depends on input
  order.
- Output: `melds` ordered by lowest rank then suit; each meld in the order of 4.5; `deadwood` sorted by rank.

`discardOptions(cards, value)` returns one entry per card: `bestMelds` of the hand without that card, sorted
by `total` ascending, then by the discarded card's `value` descending, then by id. Games use it for "can I
knock" checks, auto-arrange and bot discards.

### 4.7 `layoffs` and `bestMeldsAfterLayoffs`

- A three-card set accepts the fourth card of its rank. A four-card set accepts nothing.
- A run accepts the card of its suit one rank below its lowest card or one above its highest, as often as that
  keeps being true, under the same ace option as 4.5.
- `layoffs(deadwood, onto)` repeats passes over `deadwood` in the given order until a pass lays nothing. In
  each pass a card that fits is laid at once, **runs before sets**, lowest meld index first. Preferring runs
  can only help (a card laid on a run may open the next card; a card laid on a set opens nothing), so the
  result is the largest possible lay-off for that deadwood. `laid` lists the placements in the order made;
  `melds` returns `onto` with the laid cards added, each meld in order; `left` keeps its input order.
- `bestMeldsAfterLayoffs(cards, onto, value)` searches the same tree as `bestMelds`, but scores each leaf by
  the value left after `layoffs(leafDeadwood, onto)`. It answers "how should the other hand be arranged when
  it may lay off on these melds", which can differ from that hand's own best melding (Catalog §6.4).
  `deadwood` and `total` are after lay-offs. Tie-breaks as in 4.6.

### 4.8 Cribbage counters

Pure combinatorics; the scores per combination and all pegging rules belong to `table-cribbage`.

- `fifteens(cards)`: every subset of two or more cards whose `pipValue` sum is 15, ordered by subset bitmask.
- `pairsIn(cards)`: every pair of equal rank (three of a kind gives 3 pairs, four gives 6).
- `runsIn(cards)`: suits ignored, ace low only. Take the greatest L of 3 or more for which some L cards have L
  distinct consecutive ranks; return every such combination of length L (and none shorter).
- Inputs of up to 8 cards; more throws `RangeError`.

### 4.9 Card rendering

Sizes and geometry (CSS px). Aspect 5:7, corner radius 9 % of the width.

| Size | Card | Rank glyph | Suit pip in index | Index column | Smallest readable strip |
|---|---|---|---|---|---|
| `sm` | 40 × 56 | 13 px | 9 px | 16 px | 18 px |
| `md` | 62 × 87 | 17 px | 12 px | 22 px | 28 px |
| `md`, large index | 62 × 87 | 22 px | 15 px | 28 px | 34 px |
| `lg` | 84 × 118 | 22 px | 16 px | 28 px | 34 px |

- **Index.** Top-left corner, 4 px inset: the rank label above the suit pip. It is the only part of a card
  that must be readable when overlapped. Rank glyphs are Nunito weight 800 with tabular figures; "10" is
  squeezed to the column width with `textLength`. When `leftHanded` is on, the index is drawn in the
  top-right corner instead (the fan overlaps the other way, section 4.10). `lg` cards also carry the index
  upside down in the opposite bottom corner.
- **Suits are shapes first.** Four original SVG paths (a spade, a heart, a diamond, a club) drawn by the
  builder, never font glyphs, so they look the same on every phone. Two-colour deck: spades and clubs dark,
  hearts and diamonds red. Four-colour option: each suit also gets its own hue.
- **Centre.** Number cards: one large suit shape (42 % of the card width) with the rank numeral small beneath
  it at `lg` only. Aces: the suit shape at 56 % inside a thin ring. Court cards: a rounded medallion holding
  the letter J, Q or K in Fraunces and one small motif above it: **J an oar, Q a scallop shell, K a lantern**.
  No human figures, no mirrored court art, nothing that resembles any commercial deck. Jokers: a five-armed
  starfish, solid for the sun joker (52) and outlined for the moon joker (53), index glyph ★ or ☆.
- **Card object palette.** Cards are objects, not app chrome, so they keep a paper look in both themes. These
  values live in one file (`palette.ts`) and are the only raw colours in the kit; everything around the cards
  (labels, counts, pills, toolbars) uses semantic tokens.

| Part | Light theme | Night Cove |
|---|---|---|
| Face | `#FFFDF6` | `#F1E9D8` |
| Edge | `#D9CFBC` | `#B9AE98` |
| Dark suits (spades, clubs) | `#22313A` | `#22313A` |
| Red suits (hearts, diamonds) | `#C8402F` | `#B93A2B` |
| Four-colour diamonds | `#1F6FB5` | `#1B63A3` |
| Four-colour clubs | `#2E7D4F` | `#27704A` |

  Every suit colour must reach 4.5:1 against the face in both themes; the builder checks this in a unit test
  with a small contrast function and adjusts a value if one misses.
- **Backs.** Three original designs in v1, each symmetric under a half turn so orientation says nothing:

| Id | Name | Design |
|---|---|---|
| `kelp-weave` | Kelp Weave | Deep teal ground, a lattice of crossing kelp ribbons in two lighter teals, cream inner border. Default. |
| `scallop` | Scallop Row | Warm sand ground, rows of small fan shells in coral outline, coral inner border. |
| `night-swell` | Night Swell | Navy ground, lantern-gold wave lines, and two small paw prints touching at the centre. |

  Backs are built once per id as an SVG data URI and applied as a CSS background (no `<pattern>` ids to
  collide). Each member sees their own chosen back on every card on their phone.
- **States.** `selected`: translate up 18 px, scale 1.04, a 2 px ring in the `primary` token. `dimmed`: 45 %
  opacity. `glow`: a 2 px `accent` ring that pulses (1.6 s loop; steady under reduced motion). `mark: 'new'`:
  a 10 px filled dot at the corner opposite the index, with the text alternative "just drawn". `mark: 'pair'`:
  a small link glyph, text alternative "paired".
- **Flip.** When a mounted card changes between hidden and shown (its `id` becomes or stops being `HIDDEN`, or
  `faceDown` toggles), it turns over in 280 ms: scale X 1 to 0, swap content, 0 to 1, with a 6 px lift. No flip
  on first mount, or when `flip` is false. Reduced motion: a 120 ms cross-fade.
- **Accessible name.** `cardName(id)`, plus ", lifted" when selected and ", not playable right now" when
  dimmed. With `onTap` the root is a real `<button>`.

### 4.10 Hand layout and input

Layout is computed by a pure function (`layoutHand`, unit tested) from the container width W (measured with a
`ResizeObserver`), the card width C (62 for `md`), the smallest strip m (28, or 34 with large index), and the
number of cards n.

- `strip = clamp((W - C - 8 * groupGaps) / (n - 1), m, C + 6)`; the row is centred. Up to five `md` cards sit
  side by side with 6 px between them; beyond that they overlap.
- `perRow = floor((W - C) / m) + 1`.

| Screen width | W (12 px side padding) | `perRow` | `perRow`, large index |
|---|---|---|---|
| 360 | 336 | 10 | 9 |
| 390 | 366 | 11 | 9 |
| 430 | 406 | 13 | 11 |

- n ≤ `perRow`: one row. A gentle arc is applied: card i is rotated by `(i - (n - 1) / 2) * min(2, 14 / (n - 1))`
  degrees and dropped by `0.35 * degrees²` px. No arc under reduced motion or when n is 1.
- `perRow` < n ≤ 2 × `perRow` and `overflow: 'rows'`: two flat rows. The back (upper) row holds the first
  `ceil(n / 2)` cards, the front row the rest, 46 px lower, so the back row shows its top 46 px (index and a
  44 px tall touch strip). If `groups` are given and a group boundary lies within two cards of the midpoint,
  the split moves to that boundary.
- Otherwise (`overflow: 'scroll'`, or more than two rows' worth): one flat row with a fixed 34 px strip that
  scrolls sideways inside the hand's own box, with faded edges and scroll snapping. The page itself never
  scrolls sideways. The first time a member meets a scrolling hand, a one-line hint appears under it.
- **Overlap direction.** Normally each card covers the right part of the card before it, leaving left strips
  and top-left indexes visible. With `leftHanded`, the fan is mirrored: each card covers the left part of the
  card after it, indexes move to the top-right corner, and the toolbar moves to the left side.
- **Groups.** When `groups` is given, the display order is the groups in the given order followed by the
  remaining cards in `cards` order. Each group gets 8 px of extra space before the next and a thin bracket
  under its cards. In two rows the back row has its brackets above the cards: below, they would run across the faces of
  the front row. Reordering then applies to the ungrouped cards only.
- **Hit areas.** A card's tap area is its visible strip at full card height (at least 28 × 87 px; the last
  card is fully exposed). Z-order follows the fan, so a touch always goes to the card whose strip is under the
  finger. A lifted card keeps its place in the z-order.

Input (overview 3.7: tap-tap first, drag as an accelerator):

1. **Tap** a card: `onTap(c)`. With `useHandSelection` in single mode this lifts it and lowers any other.
2. **Second tap** on a lifted card: if `onPlay` exists, the hand is not `disabled`, and `playable` is absent or
   contains the card, `onPlay(c)` fires (and `onTap` does not). Otherwise `onTap(c)` fires; the hook lowers
   the card, or calls `onIllegal` if the card was not playable. In `multi` mode a second tap always lowers.
3. **Tap a pile** while a card is lifted: the game wires `Pile.onTap` to `sel.onPlay(sel.lifted)`.
4. **Drag** (only if the member's `drag` comfort setting is on): movement under 10 px is a tap. Past 10 px the
   direction locks to the dominant axis.
   - Mostly upward: play-drag. The card follows the finger, drawn 24 px above the touch point. Released 48 px
     or more above where it started: `onPlay(c)` under the same conditions as a second tap. Otherwise it
     springs back in 180 ms and nothing fires.
   - Mostly sideways, with `onReorder`: reorder-drag. Neighbours slide apart to show the gap; on release
     `onReorder(next)` fires with the new order. Dropped where it started: nothing fires.
   - A drag never also counts as a tap.
5. **Without drag:** when exactly one card is lifted and `onReorder` exists, the toolbar shows two 44 px
   buttons, "Move card left" and "Move card right", each moving the lifted card one place.
6. **Sort button** (`sortButton`): one 44 px button in the hand's toolbar. It applies suit order if the
   current `sortMode` is not `'suit'`, otherwise rank order, by calling `onSort(by)` or, without it,
   `onReorder(sortHand(cards, by, { aceHigh }))`. Its label names what it will do: "Sort: suits" or
   "Sort: ranks".
7. **Disabled:** lifting, arranging and sorting still work (planning while waiting is half the fun);
   `onPlay` never fires.
8. **Keyboard:** the hand is one tab stop with roving focus. Left and Right move between cards, Enter or Space
   taps, Alt+Left and Alt+Right move the focused card.

`useHandSelection` rules: selection holds card ids; any id no longer in `cards` is dropped on the next render;
`lifted` is the single selected card in single mode, else `null`; `onPlay` clears the selection first, then
calls the caller's `onPlay`.

`useHandOrder(key, cards)`:

- Keeps a per-device order for one hand. `key` is usually the match id (add the seat in one-phone mode).
- `reconcileOrder(prev, cards, mode)` is pure: cards no longer held are dropped; in `'manual'` mode new cards
  are appended at the right end; in `'suit'` or `'rank'` mode the whole hand is re-sorted.
- First use starts in `o.initial` (default `'suit'`). `setOrder` switches to `'manual'`. `sortBy` switches to
  that mode and sorts.
- `newest` is set when exactly one card was added since the previous value, and clears after 4 s or on the
  next change.
- Persistence: `setPref('table-cards.order.' + key, { mode, ids })`. An index pref keeps at most 24 keys; the
  least recently used is removed. Nothing is synced.

### 4.11 `OpponentHand`, `Pile`, `MeldRow`, `CardGrid`

**OpponentHand.** A centred row of `sm` backs with strip `min(16, (W - 40) / (count - 1))`, never more than 13
backs drawn, and always a numeral badge with the true count. `count` 0 renders the text "No cards".
`revealed` replaces the backs with those faces (strip 18 px so indexes read), flipping one after another
60 ms apart. `thinking` wobbles the middle back by ±3° every 1.2 s (steady dot instead under reduced motion).
Accessible name: "<name>'s hand: <count> cards, face down", or the card names when revealed.

**Pile.**

- Stock (`faceDown`): a back with thickness. One card: flat. 2 to 9: one offset layer behind. 10 or more: two
  layers. A numeral badge at the bottom corner always shows `count`.
- Face-up pile: the `top` card. With `fan` and `cards`, up to `fan` cards are drawn left to right with a 14 px
  strip, the top one last and fully visible.
- `count` 0: a dashed outline the size of a card with a faint paw print and the label. It stays tappable if
  `onTap` is given and it is not `disabled`.
- The label sits under the pile in `text-ink-2`. `action` adds a pill ("Draw") that is the non-colour cue for
  a legal pile; `glow` adds the pulsing ring.
- The whole pile is one button of at least 62 × 87 px. Accessible name: "<label>, <count> cards" plus
  ", top card <name>" for a face-up pile and ". <action>." when given.

**Pile.** Pass the ids with `cards` rather than `top` alone: the kit then shows the card beneath while the top one flies
away, and blank paper otherwise. A pile that is switched off by the very tap of a keyboard user stays focused, spoken as
unavailable, until the focus moves on.

**MeldRow.** Each meld is an overlapped group (strip 18 px at `sm`, 26 px at `md`) in the order given. Groups
are separated by 10 px and wrap onto further lines 6 px apart. `owner` draws a 3 px bar under each group:
solid for seat 0, dotted for seat 1 (a pattern, not only a colour). `highlight` gives those groups the glow
ring and makes them the only tappable ones; `onMeldTap(i)` fires with the meld index. `loose` draws one more
group after the melds at 60 % opacity with its text label above it.

**CardGrid.** `rows × cols` cells, row-major, 8 px gaps. `'fit'` sizes cards to
`min(84, floor((W - 8 * (cols - 1)) / cols))` px wide. A cell holding `HIDDEN` draws a back; when a cell's id
changes from `HIDDEN` to a card it flips. `selectable` cells pulse and are the only ones that respond to
taps; without `selectable`, all cells respond if `onTap` exists. `selected` lifts that cell. `marks`: `'pair'`
draws the link mark on the cell (and, when two marked cells share a column, a bracket joining them); `'new'`
draws the dot. Each cell is a button named "row r, column c: <card name>".

All four accept `rotated` (where listed) to turn 180° for the far side of a one-phone table.

### 4.12 Animator

**Zones.** A zone is any element with `data-tc-zone="<name>"`. The kit's components set it from their `zone`
prop (defaults: `hand`, `opp`, the pile label in kebab-case, `melds`, `grid`). Inside a zone, card slots carry
`data-tc-slot="<i>"` and visible cards `data-tc-card="<id>"`; a zone marks where its next card would land with
`data-tc-land`. Names must be unique inside one table container. A game with two grids names them itself
(`grid-me`, `grid-them`).

**Resolving a `ZoneRef`** (relative to the layer's parent, which must be `position: relative` and contain
every zone): `{ zone, card }` is the element showing that card; `{ zone, slot }` is that slot; a bare name is
the zone's landing marker, or its centre if it has none. Positions are taken from element centres, so a
rotated zone resolves correctly. A reference that cannot be resolved makes that one step a no-op. As `from`, a bare
name first means the step's own card in that zone if it can be seen there, or the back on top of a stock; that card
hides at take-off, so it is never seen twice.

**Meld rows.** A step to the bare zone of a `MeldRow` lays a new meld; a step to `{ zone, card }` lays off on the meld that
card belongs to. The row opens room before the flight, and each card lands where it will be drawn. Send the cards of a
new meld in the order the meld will show them.

**A step.** A card-sized clone is drawn in the layer at the source and moved to the destination, scaling
between the two card sizes. If the source was a specific card or slot, that element is hidden for the rest of
the run. When the clone lands it stays in the layer until `release()` (or the next `run`), because the real
card only appears when the view swaps to the new state.

| `t` | Time at 1× | Movement | Face shown in flight | Sound |
|---|---|---|---|---|
| `deal` | 220 ms | ease-out | back; turns up in the last 40 % if the card is known and `faceUp` is not false | `slide`, quiet, small random pitch |
| `draw` | 300 ms | ease-in-out | face if the card is known | `slide` |
| `play` | 300 ms | ease-out, 4 % overshoot, small squash on landing | face | `place` |
| `discard` | 280 ms | ease-out, rests at a random ±4° | face | `place`, lower pitch |
| `flip` | 280 ms | in place at `from` (`to` is ignored) | back to face, or face to back if `faceUp` is false | `flip` |
| `collect` | 350 ms | ease-in, shrinks to 60 % and fades at the end | as it was | `whoosh` |
| `bounce` | 420 ms | out for 200 ms, shakes, returns | face | `error`, quiet, with `haptics.light()` |

- Default face rule: a step shows the face only if `card !== HIDDEN`. `faceUp` overrides it either way (a
  known card dealt face down to a grid uses `faceUp: false`).
- Order: steps run one after another with `gapMs` (default 80) between them. A step with `stagger` starts
  70 ms after the previous step **started**.
- Speed: 0.5× doubles every time, 2× halves them, `'off'` uses no clones at all: `run` resolves on the next
  tick and plays one `place` sound.
- Reduced motion: no travel. The clone fades in at the destination over 150 ms; flips cross-fade.
- `quiet` (use it for Catch-up and the Tide's moves): no haptics, sounds at 60 % volume.
- `skip()`: every running and queued step jumps to its end, and the promise `run` returned resolves at once.
- `busy` is true from `run` until its promise resolves.
- The promise never rejects. On unmount it resolves and nothing more is drawn.
- `dealAnims(from, to)` builds the opening deal: one `deal` step per card, round-robin across the listed
  zones in order, all `stagger`ed.

**The contract with a view:** `run` the steps of `playing`, call the shell's `onPlayed()` when the promise resolves, and call
`release()` only when the next position arrives (3.12). The shell gives the new `view` after `onPlayed`, not before, so a
release in the promise handler would show the old position for a frame. The cleanup
also calls `skip()`, so the shell's tap-to-skip and its watchdog end a run cleanly.

---

## 5. Data model

**Synced collections owned by this kit in production: none.** The kit never calls `db`, `notify`, `rewards`,
`activity` or `stats`, and opens no channel.

Where card data lives (owned by core and the games; listed so builders agree on shapes):

```ts
// Inside the game's engine state, sealed by core in the Match kit document (overview 3.6).
// Recommended zone shapes; a game may add more zones of the same kinds.
interface CardZones {
  hands: [CardId[], CardId[]];       // sealed; masked per seat by viewFor
  stock: CardId[];                   // sealed; last element is the top; masked for everyone until the match ends
  discard: CardId[];                 // public; last element is the top
  cur: SeedCursor;                   // advanced by deal() and recycle() only
}
```

- Sizes: a full 52-card state is about 150 bytes of JSON before sealing. Turn documents hold one short move
  string each (section 3.11); never a hidden card id.
- Compare-and-set: every commit, by core. A draw is a commit that reveals information: it commits at once and
  is never undoable (overview 3.4). Lifting, arranging, sorting and choosing meld groups are local and never
  committed.
- Private documents: none here. (Solo practice state is core's private document.)
- Ephemeral channel traffic: none sent by the kit. A game that uses core's `sendGhost` in a hidden-hand game
  may send only public targets ("considering the discard pile"); it must never send which hand card is
  lifted. `OpponentHand thinking` is driven by "a ghost exists", nothing more.

Device-local preferences written through `@/core/prefs` (not synced, never visible to the partner):

| Key | Value | Purpose |
|---|---|---|
| `table-cards.order.<key>` | `{ mode: 'suit' \| 'rank' \| 'manual'; ids: number[] }` | hand arrangement per match |
| `table-cards.order._keys` | `string[]`, most recent first, at most 24 | pruning old arrangements |
| `table-cards.hint.scroll` | `boolean` | the scrolling-hand hint has been shown |

Dev gallery only (never reachable in a production build):

```ts
// table-cards-kit.sandbox/demo   — the two-phone sandbox in CardsGallery
interface SandboxDoc { hands: [CardId[], CardId[]]; stock: CardId[]; discard: CardId[]; cur: SeedCursor;
                       seats: [MemberId, MemberId]; turn: 0 | 1; drew: boolean }
// every change is db.update (read, change, compare-and-set); the gallery renders maskZone'd views per member
```

---

## 6. Content needed

The kit ships art and a small set of strings. All of it is original and written by the builder.

**Art (drawn in code as SVG):**

| Item | Quantity | Notes |
|---|---|---|
| Suit shapes | 4 paths | Our own outlines, slightly rounded to match the app's chunky look. Must stay distinct at 9 px. |
| Rank glyphs | 13 labels | Text in Nunito 800; no custom lettering needed. |
| Court medallion and motifs | 1 frame + 3 motifs | Oar (J), scallop shell (Q), lantern (K). Each motif fits a 16 × 16 box at `md`. |
| Ace ring | 1 | Thin ring around the large suit shape. |
| Jokers | 2 | Solid and outlined starfish. |
| Backs | 3 in v1 | Section 4.9. |
| Empty-pile slot | 1 | Dashed outline with a faint paw print. |

The 54 faces are composed from these parts by one function; nothing is hand-drawn per card.

**Later back designs** (names and one-line briefs for a follow-up; not built in v1): Tide Chart (pale blue
depth contours), Sea Glass (frosted green tiles), Lighthouse Stripe (cream and coral bands), Driftwood Grain
(warm wood lines), Moon Jelly (lilac bells on navy), Postcard (stamp frame with a wavy cancel mark).

**Strings** (about 30; tone is warm and plain; no exclamation marks in labels). Examples:

| Where | Text |
|---|---|
| Card name | "seven of hearts", "ace of spades", "sun joker", "face-down card" |
| Card state suffixes | ", lifted" · ", not playable right now" |
| Hand name | "Your hand, 10 cards" |
| Opponent hand name | "Robin's hand: 10 cards, face down" |
| Stock pile name | "Stock, 31 cards. Draw." |
| Empty pile | "Stock, empty" |
| Discard pile name | "Discard, 6 cards, top card king of clubs" |
| Sort button | "Sort: suits" · "Sort: ranks" |
| Nudge buttons | "Move card left" · "Move card right" |
| New-card mark | "just drawn" |
| Scrolling-hand hint (shown once) | "Big hand. Slide it sideways to see the rest." |
| Back names and blurbs | "Kelp Weave — the house deck" · "Scallop Row — sandy and bright" · "Night Swell — for late games" |

Strings live in one file (`text.ts`) so the copy can be reviewed in one place.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

None. The kit grants no Shells, Pearls or Bond XP, sends no notifications, posts nothing to the feed and
records no stats. All of that belongs to the core result pipeline (overview 5.2), fed by each game's `feats`
and `scoreLines`.

What the kit contributes to those moments:

- `CardChips` and `cardShort` so a game's score lines and feats can show the cards that scored
  ("Run 7♦ 8♦ 9♦").
- `formatCards` for the stock order a game hands to the shell's Fair Shake card after the match.
- The pure helpers games use to detect feats (a hand with zero deadwood, a maximum cribbage hand). The names
  and thresholds of feats are the games' own.

---

## 8. Juice and delight

- **The deal.** Cards leave the stock one at a time, 70 ms apart, alternating between the two hands, with a
  quiet riffle (`cardSfx.shuffle()`: five `slide` sounds 45 ms apart, rising in pitch) before the first one.
  Your own cards turn face up as they arrive and settle into the arc.
- **Lift.** A lifted card rises 18 px with a soft shadow and a `haptics.tap()`; lowering is silent.
- **Landing.** A played card overshoots by 4 %, squashes a little and gives `haptics.light()` and a `place`
  sound. Discards come to rest slightly askew, so the pile looks used.
- **Flip.** Turning a card lifts it 6 px at the midpoint with the `flip` sound.
- **Arranging.** When a hand is sorted or a card is added, cards glide to their new places in 180 ms (layout
  animation), never jump. A new card carries its dot for 4 s.
- **A thinning stock.** The stock's layers drop away at 9 cards and at 1, and the last card wobbles once when
  it becomes the last.
- **Glow.** Legal piles and lay-off targets breathe slowly instead of flashing.
- **Otter touches.** The paw print in an empty slot; the two touching paws on the Night Swell back. The
  partner's otter itself belongs to the shell's turn bar and Catch-up, not to this kit.
- **Restraint.** No confetti here, no sound on every tap, and nothing that celebrates a win: the game and the
  shell's result card decide what a moment is worth.

All sound and haptics go through `@/core/fx`, so the device preferences apply. Haptics fire only for the
member's own actions, never during Catch-up or bot moves (`quiet`).

---

## 9. Accessibility and settings

Settings. The kit has no settings screen. It honours the member's comfort settings from core, changed in the
shell's Comfort sheet:

| Comfort field | Effect here |
|---|---|
| `cardBack` | Back design on every card on this phone. |
| `fourColourSuits` | Each suit gets its own hue as well as its shape. |
| `largeIndex` | Bigger rank and suit in the corner; hands fit fewer cards per row. |
| `leftHanded` | Mirrored fan, index in the top-right corner, toolbar on the left. |
| `drag` | Off: no drag gestures at all; the nudge buttons and tap-tap do everything. |
| `speed` | Animator timing, including off. |

`CARD_OPTIONS` tells the shell which of `fourColour` and `largeIndex` this build honours, so the Comfort sheet
never shows a toggle that does nothing.

Accessibility rules the kit guarantees:

- Suits are told apart by shape in every mode; colour is an addition. Seat ownership in `MeldRow` is a solid
  or dotted bar. Selection is lift plus ring; "not playable" is dimming plus the accessible-name suffix;
  "legal pile" is the action pill plus the ring.
- Every interactive part is a real `<button>` with a spoken name (section 6). Counts are always numerals.
- Buttons are at least 44 px. Overlapped hand cards are the one exception in width (28 px strip at full card
  height). The two-tap pattern makes a slip cheap: a wrong lift is fixed by tapping the right card, and
  nothing is committed by a single tap.
- Everything drag can do has a tap or button path (section 4.10, items 2, 3, 5 and 6) and a keyboard path.
- Reduced motion (`useReducedMotion()` from `@/core/fx`): no flights, arcs, wobbles or pulses; fades instead.
- Text scaling: labels, counts and pills are real text and scale to 200 %. Card indexes are part of the card
  drawing and do not scale with text size; `largeIndex` is the remedy, and the gallery shows both.
- Visible focus ring on cards and piles; focus order follows the visual order (mirrored when left-handed).
- The move log and its live region belong to the shell. `cardName` gives games the words for `describe`.

---

## 10. Acceptance checklist

Pure logic (all verified by unit tests):

1. `freshDeck()` returns 52 distinct ids in ascending order; `{ jokers: 2 }` returns 54 ending in 52, 53;
   `{ ranks: [1, 9, 10, 11, 12, 13] }` returns 24. `cardId('hearts', 7)` is 19; `suitOf(51)` is clubs and
   `rankOf(51)` is 13; `suitOf(HIDDEN)` and `rankOf(52)` throw `RangeError`.
2. `parseCards('7S 7H 7D 8D 9D KC')` is `[6, 19, 32, 33, 34, 51]`, and `formatCards` round-trips all 54 ids.
3. `deal(cur, freshDeck(), [10, 10])` gives two hands of 10 and a stock of 32 that together are the full deck
   with no repeats; the same cursor gives the same result; the returned cursor differs from the input; a
   golden snapshot for one fixed seed is recorded in the test and never changes; asking for more cards than
   the deck holds throws.
4. `sortHand` produces the four orders in the table in section 4.3, puts jokers after standard cards and
   `HIDDEN` last, and does not mutate its input.
5. `maskZone(x, false)` has the same length as `x` and contains only `HIDDEN`; `maskZone(x, true)` equals `x`
   and is a different array.
6. `findSets` returns 1 candidate for three of a rank and 5 for four; `findRuns` returns 6 candidates for
   3♠ 4♠ 5♠ 6♠ 7♠; Q♥ K♥ A♥ is a run only with `aceHigh: true` or `'both'`; A♥ 2♥ 3♥ is not a run with
   `aceHigh: true`; K♥ A♥ 2♥ is never a run.
7. `bestMelds` with `pipValue` returns exactly:

   | Hand | Melds | Deadwood | Total |
   |---|---|---|---|
   | 7♠ 7♥ 7♦ 8♦ 9♦ K♣ | 7♦ 8♦ 9♦ | 7♠ 7♥ K♣ | 24 |
   | 5♠ 5♥ 5♦ 5♣ 6♣ 7♣ 2♦ | 5♠ 5♥ 5♦ and 5♣ 6♣ 7♣ | 2♦ | 2 |
   | 3♠ 4♠ 5♠ 6♠ 7♠ 5♥ 5♦ | 3♠ 4♠ 5♠ 6♠ 7♠ | 5♥ 5♦ | 10 |
   | 3♠ 4♠ 5♠ 6♠ 7♠ 8♠ 5♥ 5♦ | 5♠ 5♥ 5♦ and 6♠ 7♠ 8♠ | 3♠ 4♠ | 7 |
   | A♠ 2♠ 3♠ 4♥ 4♦ 4♣ 9♦ 10♦ J♦ Q♦ | three melds | none | 0 |
   | Q♥ K♥ A♥ (default options) | none | all three | 21 |

   and gives the same answer for every permutation of the input (tested on shuffled copies).
8. `layoffs([6♦, 5♦, 10♦, K♦, 2♣], [[7♦ 8♦ 9♦], [K♠ K♥ K♣]])` lays 6♦, 5♦ and 10♦ on meld 0 and K♦ on meld 1,
   in that order, and leaves 2♣. `layoffs([9♦, 8♦], [[9♠ 9♥ 9♣], [10♦ J♦ Q♦]])` lays both on meld 1 and
   leaves nothing (runs before sets).
9. `bestMeldsAfterLayoffs(5♠ 5♥ 5♦ 6♦ 7♦ Q♣, [[8♦ 9♦ 10♦]])` returns the set 5♠ 5♥ 5♦, lays off 7♦ then 6♦,
   and totals 10, while `bestMelds` on the same hand keeps the run 5♦ 6♦ 7♦ and totals 20.
10. `layoutHand` gives `perRow` 10, 11 and 13 at widths 336, 366 and 406 (9, 9 and 11 with large index),
    chooses one row for 10 cards at 336, two rows of 6 and 5 for 11, and scroll for 21.
11. `reconcileOrder` keeps a manual order when a card leaves, appends a new card at the right in manual mode,
    and re-sorts in suit mode.
12. If the counters are built: (5♥ 5♦ 5♠ J♣ + 5♣) has 8 fifteens and 6 pairs; (7 7 8 8 9) has 4 fifteens,
    2 pairs and 4 runs of three; (4 4 5 6 6) has 4 fifteens, 2 pairs and 4 runs of three; (A 2 3 4 5) has
    1 fifteen and 1 run of five; (2 4 6 8 10) has none of anything.

Components (gallery, screenshots at 360 and 430 px wide, both themes):

13. A 10-card hand at 360 px shows every index fully; an 11-card hand shows two rows with every index
    readable; nothing scrolls the page sideways. "10" fits its index column.
14. Tapping a card lifts it; tapping another moves the lift; tapping the lifted card calls `onPlay` once when
    it is playable and never when the hand is `disabled`; dragging a card up 48 px calls `onPlay` once;
    dragging sideways reorders; with the drag setting off, the two nudge buttons reorder instead.
15. With `leftHanded`, the fan is mirrored, indexes are in the top-right corner and stay readable.
16. A `HIDDEN` id draws the chosen back in `PlayingCard`, `Pile`, `CardGrid` and `OpponentHand`; changing a
    grid cell from `HIDDEN` to a card plays the flip; under reduced motion it cross-fades.
17. `run()` resolves after its steps; `skip()` resolves a running `run()` at once with the cards at their
    destinations; with speed `'off'` it resolves on the next tick and draws no clones; a step that names a
    missing zone does not throw.
18. Every interactive element has an accessible name from section 6; the hand is operable with the keyboard
    alone.

Two phones (`node scripts/play.mjs table-cards-kit`, using the sandbox in `CardsGallery`):

19. A presses "Deal". Both phones show their own 7 cards face up, the other hand as 7 backs with the numeral
    7, the stock with "37" and the same discard top card. The scenario reads the `data-tc-card` attributes on
    B's phone and asserts that none of A's hand ids appear anywhere in B's page, and the reverse.
20. A taps the stock: A's hand has 8 cards and shows the "new" mark; B's phone shows A's hand as 8 backs and
    the stock as "36" within two seconds, and still shows none of A's ids. A lifts a card and taps the
    discard pile: both phones show that card on the discard pile. A sorts and reorders their hand: nothing on
    B's phone changes. B then draws and discards the same way. Both phones tapping the stock at the same
    moment end with exactly one card drawn by whoever's turn it is.

---

## 11. Build notes

### 11.1 Size and shape

L, about 2,600 lines without tests. One engineer, one focused session. Build the pure layer first (it is the
part other engineers are waiting to import), then the card drawing, then the zones, then motion.

### 11.2 Suggested files

| File | Contents | Lines |
|---|---|---|
| `index.ts` | The public exports of section 3, nothing else | 60 |
| `types.ts` | `CardId`, `Suit`, `CardSize`, `CardStyle`, `CardAnim`, `ZoneRef`, `MeldOptions`, `MeldResult` | 80 |
| `model.ts` | ids, suits, ranks, predicates, `pipValue` | 120 |
| `text.ts` | `cardName`, `cardShort`, `cardCode`, `parseCards`, `formatCards`, all UI strings | 130 |
| `deck.ts` | `freshDeck`, `deal`, `topOf`, `drawTop`, `recycle`, `removeCards` | 90 |
| `sort.ts` | `sortHand`, `compareCards`, `maskZone`, `maskWhere` | 70 |
| `melds.ts` | `meldKind`, `findSets`, `findRuns`, `bestMelds`, `layoffs`, `bestMeldsAfterLayoffs`, `discardOptions` | 280 |
| `counting.ts` | `fifteens`, `pairsIn`, `runsIn` | 80 |
| `palette.ts` | the card object colours, the contrast check helper | 60 |
| `art/suits.tsx`, `art/faces.tsx`, `art/backs.ts` | suit paths, face composition, back data URIs, `CARD_BACKS` | 380 |
| `style.tsx` | `useCardStyle`, `CardStyleProvider`, `CARD_OPTIONS` | 60 |
| `PlayingCard.tsx` | the card, its states and flip | 200 |
| `handLayout.ts` | `layoutHand` (pure) | 120 |
| `Hand.tsx` | fan, rows, scroll, pointer handling, toolbar, keyboard | 380 |
| `useHandSelection.ts`, `useHandOrder.ts` | the two hooks and `reconcileOrder` | 170 |
| `OpponentHand.tsx`, `Pile.tsx`, `MeldRow.tsx`, `CardGrid.tsx`, `CardChips.tsx` | zones | 480 |
| `animator.tsx`, `zones.ts`, `sfx.ts` | `useCardAnimator`, zone lookup, `dealAnims`, `cardSfx` | 380 |
| `Gallery.tsx` | `CardsGallery` with the two-phone sandbox | 220 |
| `e2e.play.mjs` | the scenario of checklist items 19 and 20 | 80 |
| `README.md` | API with examples, deviations, the later list | — |

### 11.3 Pure-logic units that need unit tests

`model.test.ts` (ids, predicates, errors), `text.test.ts` (names, codes, parse and format round-trip, bad
tokens), `deck.test.ts` (deal properties, golden snapshot, recycle, drawTop on short piles), `sort.test.ts`
(the table in 4.3, jokers, `HIDDEN`, masking), `melds.test.ts` (checklist items 6 to 9, permutation
invariance, a 14-card hand under 5 ms, a 2,000-hand random check that `bestMelds` never returns overlapping
melds and that `total` equals the sum of `deadwood` values), `counting.test.ts` (item 12),
`handLayout.test.ts` (item 10, groups, mirrored), `handOrder.test.ts` (item 11), `palette.test.ts` (contrast).
Component behaviour (item 14, 16, 17) gets happy-dom tests with the first-line comment
`// @vitest-environment happy-dom`.

### 11.4 Risks

| Risk | Mitigation |
|---|---|
| No route to show a kit's gallery for the two-phone run | Solved: the scenario uses the kit's own page, `/src/kits/table-cards-kit/dev/demo.html?tab=phones`. |
| Events carrying hidden card ids reach the partner's view | Hidden ids only in `event.secret`, which core removes for the other seat (3.12). Each hidden game tests it with core's `maskEvents`. |
| The shell's result card has `BreakdownLine.cards` but cannot import this kit | Games render card text with `cardShort` into the line's label, or pass `CardChips` as children where the shell allows. Raise with the shell owner; do not import across kits. |
| Overlapped cards mis-tapped | Strip never under 28 px, hit area is the visible strip, two-tap play, nothing commits on one tap. Test on a real 360 px viewport. |
| Clone and real card both visible for a frame | `release()` in the layout-effect cleanup that comes with the new position (3.12); the source element is hidden during flight. Covered by a happy-dom test that counts visible elements per card id after a run. |
| SVG text baseline differs between browsers | Position rank glyphs by cap height with explicit `dominant-baseline`, and check both sizes in screenshots. |
| Hand order leaks through sync | Order is stored only with `@/core/prefs`. A test asserts the kit's production code imports nothing from `@/core/sdk` outside `Gallery.tsx`. |
| `bestMelds` called every render | Memoise per hand in the caller with `useMemo`; the function itself is under 5 ms at 14 cards. |

### 11.5 v1 and later

**v1 (must ship):** the card model and notation; `freshDeck`, `deal`, `drawTop`, `recycle`, `removeCards`;
`sortHand`, `maskZone`, `maskWhere`; `findSets`, `findRuns`, `meldKind`, `bestMelds`, `layoffs`,
`bestMeldsAfterLayoffs`, `discardOptions`; `PlayingCard` with two-colour suits, standard index, three backs,
face-down state and flip; `Hand` (one row, two rows, scroll, tap-tap, drag-up, reorder, nudge buttons, sort
button, groups, multi-select, left-handed mirror), `useHandSelection`, `useHandOrder`; `OpponentHand`; `Pile`;
`MeldRow`; `CardGrid`; `CardChips`; `useCardAnimator` with `deal`, `draw`, `play`, `discard`, `flip` and
`collect`; `dealAnims`; `cardSfx`; the gallery, tests and README.

**Also built:** four-colour suits, the large index (both `CARD_OPTIONS` are true) and the cribbage counters `fifteens`,
`pairsIn` and `runsIn`.

**Later:**

- The `bounce` step for Speed (the type already allows it; until built, `run` treats it as a no-op).
- More backs (section 6), and backs as Cove items when the Cove exposes goods.
- Press-and-hold to magnify a card above the hand.
- Wild jokers in meld search; two-pack decks.
- A trick area and trick-winner helper, for the trick-taking games in the backlog (overview 9).
- A fanned discard that can be picked up from any depth (Rummy 500).
- A platform sealed-set draw, if the platform adds one: the kit's arrays and components do not change.

### 11.6 Changes

**26 December 2026 (review; the kit is built, and its components need no change).** Games copied from the old example should check
items 1 to 3.

1. **Hidden cards travel in `event.secret`** (3.12). The rule "never put the id in an event" is gone: `view` is still the old
   position while a draw is played, so the id cannot be found there.
2. A stock draw is proposed with `{ direct: true }`: the pile's pill names the action, and no extra Play button appears.
3. The example releases the flying cards when the new position arrives. Before, the old position could show for a frame.
4. Nothing of a drawn card is shown before the server has the draw (2.3).
5. Four-colour suits, the large index and the cribbage counters are built; the demo page replaces the dev route.
6. As built: a fanned pile shows 27 px of each lower card at `md`; dimmed cards are washed with the page colour instead of made
   transparent; brackets in a grouped hand are flat.
