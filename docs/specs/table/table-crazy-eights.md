# Crazy Eights — `table-crazy-eights`

| | |
|---|---|
| Kind | feature (routed at `/f/table-crazy-eights`) |
| Size | M (about 900 lines of module code plus tests) |
| Build wave | 2 |
| Depends on | `table-core-kit`, `table-shell-kit`, `table-bot-kit`, `table-cards-kit`, `@/core/fx`, `@/core/ui` |
| Catalog row (in core) | `crazy-eights`, hands, luck, 5–20 min, async B, weight 2, floor 6, hidden information |
| Genre | the traditional shedding game for a standard 52-card deck |

Names in examples: **Sam** is seat 0 on phone A, **Robin** is seat 1 on phone B. Cards are written as codes
(`7H` = seven of hearts, `TS` = ten of spades). "Tide" is the app's name for the computer player.

Numbers marked *measured* come from a throwaway prototype of exactly these rules, played by simple bots
(section 4.13). They are guidance for tuning, not promises about how two people play.

---

## 1. Summary and fantasy

Match the top card by suit or number, get rid of your hand first, and keep an eight up your sleeve for the
moment nothing fits. It is the card game most people already half remember from a kitchen table, so nobody has
to study before the first hand.

For the couple it is the easy one on the shelf: quick turns, a little plotting, and small reversals that are
fun to watch from both sides. The heart of it is the eight. You lay it down, choose the suit, and your partner
finds out whether you have just done them a favour.

**The first 30 seconds.** Seven cards fan out in your hand, and the ones you can play sit a little higher than
the rest. Tap one, tap again, and it lands on the pile with a soft click. Your partner's fan shows one card
fewer going the other way. No reading needed.

**After a month.** The interest comes from four places: reading each other ("you always draw on clubs"), the
long arc of a game to 100, where one hand holding two eights can turn everything around, the running
head-to-head and feats kept by the table, and three levels of Tide for solo evenings. The Action Cards twist
and house-rule toggles (later, section 11.6) add variety without a new game to learn.

---

## 2. Modes and two-player model

### 2.1 Modes

| Mode | v1 | Notes |
|---|---|---|
| Partner, by turns | yes | Each turn is a short visit: draw if needed, play a card, done. |
| Partner, live | yes | The same match, with both phones open. Moves land as they are made. |
| Solo against the Tide | yes | Ripple, Swell, Surge. Works fully offline. |
| One phone, two players | later | Needs `'tabletop'` in the shell's `SHELL_MODES`. Because hands are hidden, the shell's `Curtain` covers the table between turns. The engine and View need no change. |
| Us vs the Tide (team) | never | Two people sharing one hidden hand would have to pass cards through chat. |
| Head Start | none | The catalog lists none. Luck already evens things out. |

### 2.2 Choosing a length: be honest about it

One turn is one card, so a game to 100 is a long companion by turns. *Measured* with two Swell bots:

| Preset | Hands (average) | Turns **each** (median; one game in ten goes past) | Commits (median) | Good for |
|---|---|---|---|---|
| **Quick**: single hand | 1 | 12; 28 | 37 | a day of dipping in and out |
| To 50 (Our Rules) | 3.6 | 51; 96 | 163 | a live quarter of an hour, or a slow week |
| **Classic**: to 100 | 7.2 | 107; 167 | 345 | an evening side by side, or a slow-burn match |

The preset blurbs say this in plain words (section 6.2). Classic stays the default preset, because it is the
traditional game, and Quick sits directly beneath it.

### 2.3 Who sees what

| | Phone A (Sam) | Phone B (Robin) |
|---|---|---|
| Own hand | faces | faces |
| Partner's hand | backs and a count | backs and a count |
| Stock | back and a count | same |
| Pile, suit to follow, scores, cards drawn this turn | visible | visible |
| A card Robin draws | a back flies to Robin's fan | the face |
| When a hand ends | both see the cards left over, face up | same |
| When the match ends | the full deal can be checked (Fair Shake) | same |

The full state is sealed inside the shared match document. Components and the bot receive only `viewFor`. As
everywhere on the Driftwood Table this is an honour system, and the shell adds the standard honour line to the
rules sheet.

### 2.4 Two phones, moment by moment

| Moment | Phone A (Sam) | Phone B (Robin) |
|---|---|---|
| Sam starts a match | New-match sheet, Partner, Classic or Quick, **Start**. First match: a random first player. Later: whoever lost the last one starts. | The match appears in the lobby. If Robin starts, "your turn" is sent. |
| Sam's turn, a card fits | Tap a lifted card, press **Play** (or tap it again). It flies to the pile. "Robin's go." | One "your turn" notification. |
| Sam changes their mind | **Take it back** works until Robin has seen the move. Nothing was revealed by an ordinary play. | The row quietly goes back to "Sam's go". |
| Sam has nothing to play | Presses the stock ("Draw · 3 left"). The card turns over in Sam's hand. Each draw is committed at once and cannot be undone. | If watching live: a back flies to Sam's fan and the count goes up. |
| Third draw, still nothing | The pass happens by itself in the same write (unless Sam switched automatic moves off). Caption: "Three draws and no match. Over to Robin." | "Your turn." |
| Robin opens the match later | "Robin's here" appears on their otter | Catch-up replays Sam's visit, at most five steps: draw, draw, draw, then the play or the pass. Then "Your go". |
| Robin plays an eight | Sam sees the eight land and the badge flip to the named suit: "Robin names spades." | Picks a suit from four large buttons, then **Play** (or taps the suit again). |
| Robin is down to one card | Robin's fan shows a "Last card" tag and the otter gives a double knock. | The same tag on their own hand. |
| Robin goes out | Robin's last card lands, Sam's remaining cards turn over one by one while the points count up. | The same, then "Sam deals the next hand." |
| Next hand | Sam (who did not win) presses **Deal the next hand** and plays the first card in the same visit. | Catch-up: result of the hand (if unseen), the deal, Sam's first play. |
| Someone reaches the target | Result card with a line per hand. | Same card, same words. |

Core does all writes: a compare-and-set on `table-crazy-eights.matches/{id}` plus one turn document in the same
batch. If two writes race (two tabs, one member), one wins, the other gets `stale`, and the shell re-reads and
clears or retries the proposal. This module never writes documents.

### 2.5 When the partner is away or offline

- **Partner away.** Nothing is lost by waiting: no clock, no auto-play of real choices, no nagging. The match
  sits in the lobby as "Robin's go". Solo practice and other matches stay open.
- **Partner's phone offline.** They see the last synced position. Their hand can be sorted and studied. A play
  is held by the shell ("You're offline. Your move is safe here…") and sent on reconnect if the match has not
  moved.
- **Draws need the server.** A draw is a commit, so offline it is held like any other move and nothing is shown.
  Online, core hands over my own batch before the write has landed (Shell §4.7), so the drawn card travels face
  down and turns over only once `session.busy` is false. A lost write never shows a card.
- **Unpaired, or on a plane.** Solo against the Tide runs entirely on the device.

---

## 3. Screens and flows

The shell owns the route, lobby, new-match sheet, turn bar, menu, rules sheet, Our Rules, Catch-up chrome and
the result card. This module supplies one View with four table states, plus texts. Nothing scrolls except the
hand itself in the rare case of more than 20 cards.

### 3.1 Lobby and new-match sheet (shell)

- **Purpose:** resume a match, or start one.
- **Supplied by us:** presets, one Our Rules choice (length), rules pages, bot levels.
- **Empty:** the shell's standard empty state with **Practise against the Tide**.
- **Loading, error, unpaired:** shell.

### 3.2 The table (`phase: 'play'`)

- **Purpose:** see what must be followed, and play or draw.

Budget at 360 × 640: 328 px wide and about 436 px high inside the shell's frame.

| Row | Height | Content |
|---|---|---|
| Partner | at most 64 | `OpponentHand` with name and count, "Last card" tag at one card |
| gap | 8 | |
| Centre | 132 | Stock (left) · pile (middle, `md` card with up to two earlier cards peeking out) · suit badge (right) |
| Table line | 24 | One sentence saying what fits: "Follow hearts, or play any seven." |
| Tools | 44 (56 with the suit picker) | **Draw** or **Pass** on one side, the hand's sort button on the other |
| gap | 8 | |
| My hand | 87 (one row, up to 10) or 133 (two rows, 11 to 20) | `Hand` |

The worst case, two hand rows with the suit picker open, is 425 px plus 4 px paddings: it fits. On taller
phones the spare space goes above and below the centre row. With the left-handed comfort setting the Draw or
Pass button and the sort button swap sides.

**Elements**

- **Stock.** `Pile faceDown` with its count. The pill under it reads "Draw · 3 left", then "2 left", "1 left".
  Tapping the stock or the pill draws. When the stock is empty but can be reshuffled, the pile area shows an
  empty outline and the pill reads "Shuffle and draw". When nothing can be drawn, the pill is disabled and
  reads "No more cards".
- **Pile.** `Pile fan={3}` showing the most recent cards. It is also a target: with a card lifted, tapping the
  pile plays it.
- **Suit badge.** 48 px, always present: the suit's shape, filled, with its name underneath ("Hearts"). After
  an eight it grows to 56 px, gains a ring and reads "Hearts, named by Robin".
- **Table line.** From `followLine(view)` (section 6.4). It is the plain-language twin of the badge.
- **Hand.** Playable cards sit 6 px higher and at full strength; the others are dimmed. The order is the
  member's own (`useHandOrder`, initial sort by suit). The newest card carries the kit's "new" mark.
- **Counts.** Both hands' counts are always visible, mine as a small "7 cards" next to the sort button.
- **Pass.** Appears in place of Draw only when passing is legal.

**Interactions**

| I do | Result |
|---|---|
| Tap a card that fits | It lifts. The pile glows as a target. |
| Tap it again, tap the pile, or drag it up 48 px | It is played (exact rule below). |
| Tap a card that does not fit | It lifts a little and settles back; the caption gives the reason (section 6.5). Never an error sound. |
| Tap a lifted eight, or lift one | The tools row becomes the suit picker (3.3). |
| Tap Draw | `propose({ t: 'draw' }, { direct: true })`. The card leaves the stock face down and turns over once `session.busy` is false. |
| Tap Pass | `propose({ t: 'pass' }, { direct: true })`. |
| Tap the table background | Lowers the lifted card and calls `cancel()`. |
| It is not my turn | Cards can still be lifted and rearranged (`Hand disabled`). A second tap gets the shell's "It's Robin's go at the moment." |

**How a tap becomes a move.** The shell's confirm policy differs by situation, and in the live case the *first*
`propose` commits, so the View must not call it on a mere lift. It computes the same policy the shell will,
by asking `ViewProps.policyFor(m)`:

| Policy | On lift | On second tap, tap on the pile, or drag-up |
|---|---|---|
| `preview` (by turns) | `propose(m)`; the shell shows **Play** | `propose(m)` again; the shell commits if at least 350 ms have passed. With the "always confirm" comfort setting only **Play** commits. |
| `instant-undo`, `instant` (live, solo) | local lift only | `propose(m)`; commits |
| `explicit` (my last card) | `propose(m)`; the shell shows **Play** with "Can't be taken back" | nothing more: only **Play** commits. Caption: "Last card. Press Play to lay it down." |

A single exported helper, `tapPlan(policy, isLifted)`, returns `'lift' | 'lift+propose' | 'propose' | 'use-play-button'`
and is unit-tested, so the behaviour is written down once. An eight that still needs a suit never proposes on
lift; it opens the picker.

**States**

| State | What shows |
|---|---|
| Loading | Two grey card outlines and an empty fan (shell's skeleton area; no spinner over cards). |
| Catch-up | The held earlier position animates forward; hand is not interactive. |
| Committing | My played card flies as soon as `playing` arrives, while the write is in flight. Never animate before `playing`. A drawn card stays face down until `session.busy` is false. |
| Offline | The held card stays lifted with the shell's banner. |
| Rejected as stale | The card settles back; the shell explains. |
| Error in the View | The shell's error boundary. |
| Hand above 20 cards | The kit's sideways scroll (possible but rare: the largest hand *measured* with the default rule was 21). |

### 3.3 Suit picker (inline)

- **Purpose:** name the suit an eight asks for.
- **Where:** it replaces the tools row, so the hand stays visible while choosing.
- **Elements:** four buttons, each 76 × 56 px with 8 px gaps (328 px in total), in `SUIT_DISPLAY` order. Each
  shows the suit's shape at 24 px, its name, and how many cards of that suit I would still hold, eights not
  counted ("Hearts · 3"). The suit I hold most of gets a thin ring only when learner hints are on.
- **Interactions:** in every policy the first tap calls `propose({ t: 'play', card, suit })`. Live, that plays
  it. By turns, the chosen button stays pressed, the shell shows **Play**, and tapping the same suit again also
  plays it. Tapping another suit replaces the choice. Tapping the eight again, or the background, closes the
  picker.
- **Naming the same suit** that is already in force is allowed.
- **An eight as my last card** has no picker: it is simply the last card.

### 3.4 Between hands (`phase: 'between'`)

- **Purpose:** enjoy the result of the hand, then deal.
- **Elements,** in place of the centre row and the tools row:
  - Heading: "Robin takes hand 3" or "Hand 3 was a tie".
  - The leftover cards as small faces that turn over, with a running count: "8♠ 50 · K♦ 10 · 3♣ 3 = 63".
    In a counted hand both hands are shown, each with its total.
  - `RaceTrack` to the target, with this hand's step animated.
  - For the member who deals: the primary button **Deal the next hand** (in the View, `direct: true`).
    For the other: "Sam deals the next hand."
- **Why the loser deals.** The hand ends on the winner's play, so the turn passes to the other person anyway.
  They deal and then play first, all in one visit. No extra waiting.
- **Offline:** the deal is held like any move.
- This screen never appears in Quick, where the result card follows directly.

### 3.5 Result (shell's card)

Supplied: `scoreLines` (one per hand), `luck`, `feats`. The leftover cards of the final hand are animated in
the View first; `onPlayed()` is called when they have been counted, so the card does not cover the moment.

### 3.6 Rules sheet

Six pages (section 6.3) with small live demos built from the same components.

---

## 4. Rules and mechanics

### 4.1 Rule options

```ts
export interface CrazyRules {
  length: 'single' | '50' | '100';        // v1 choice
  draw: 'three' | 'one' | 'until';        // v1: always 'three'; toggle later
  actions: boolean;                       // v1: always false; twist later
}
export const CLASSIC: CrazyRules = { length: '100', draw: 'three', actions: false };
```

`setup` fills any missing key from `CLASSIC`, so matches made before a toggle ships keep working.

### 4.2 The deal

For hand number `h` (1, 2, 3 …), with `starter` the seat that plays first:

1. `cur = fork(root, 'hand' + h)`. The root cursor from `setup` is stored and never advanced, so every hand's
   shuffle depends only on the match seed and the hand number.
2. `deal(cur, freshDeck(), [7, 7])`. `hands[0]` of the result goes to the **starter**.
3. Turn up the start card: while the top of the stock is an eight, take it off and insert it at index
   `Math.floor(stock.length / 2)` (length after removal), then look again. Count the eights moved.
   The deck is already random, so a fixed place is as fair as a random one, and it uses no extra numbers.
4. That card starts the pile. `suit` is its suit, `named` is false. An action card turned up here has no effect.

The stock then holds 37 cards. First hand: `starter = ctx.firstSeat`. After a won hand the seat that did **not**
win starts. After a tied hand, the seat that did not start the tied one.

### 4.3 What fits

`fits(state, card)` is true when any of these holds:

- the card is an eight;
- its suit is the suit to follow (`state.suit`);
- its rank equals the top card's rank, **unless** the top card is an eight with a named suit (`state.named`).

After an eight, therefore, only the named suit or another eight fits. The printed suit of the eight counts for
nothing.

### 4.4 A turn

On my turn I do one of the following. Draws keep the turn; a play or a pass ends it.

| Move | Legal when | Effect |
|---|---|---|
| Play a card | it fits | Goes on the pile. `suit` becomes its suit. |
| Play an eight | always | As above, and `suit` becomes the one I name. With one card left no suit is named. |
| Draw | something can be drawn, and I have drawn fewer than three cards this turn | Top of the stock joins my hand. Allowed even if something fits. |
| Pass | see below | Turn passes. |

"Something can be drawn" (`canDraw`) means: the stock is not empty, or the pile has cards beneath its top and
fewer than two reshuffles have happened in this hand.

**Passing.** Exactly one of Draw and Pass is ever on offer, apart from the case where neither is:

| Situation | Offered |
|---|---|
| fewer than three draws so far and `canDraw` | Draw |
| three draws used | Pass (even if something fits) |
| not `canDraw`, and I drew at least one card this turn | Pass (even if something fits) |
| not `canDraw`, I drew nothing, nothing fits | Pass |
| not `canDraw`, I drew nothing, something fits | neither: I must play |

**Automatic pass.** `forced(state, seat)` returns the pass when it is the *only* legal move. It never returns a
draw or a card. Core then adds it to the same batch if the member's `autoForced` setting is on.

### 4.5 When the stock runs out

- The reshuffle happens **at the moment a card is needed**, not when the last card leaves:
  `recycle(cur, pile)`, which keeps the top card. `suit` and `named` do not change. Events: `reshuffle`, then
  `draw`.
- At most **two reshuffles per hand**. After that nobody can draw, and you play on with what you hold.
- A pass made with nothing to draw and no draws this turn is a **dry pass**. Any play, and any other pass,
  resets the count. **Two dry passes in a row stop the hand** and the cards are counted (4.6).

The limit guarantees that a hand ends. *Measured* between Swell bots, there were 0.13 reshuffles per hand
and about one hand in a thousand was stopped by a count, so most couples will rarely meet it.

### 4.6 Ending a hand and scoring

| Card left in hand | Points |
|---|---|
| Eight | 50 |
| Ten, jack, queen, king | 10 |
| Ace | 1 |
| Other cards | their number |

- **Going out.** The moment a hand is empty, that player wins the hand and scores the total of the other hand.
  Ending on an eight is allowed. The last card needs no special announcement and there is no penalty of any kind.
- **Counted hand.** Both totals are compared. The lower one wins and scores the **difference**. Equal totals:
  nobody scores.

### 4.7 Ending the game

After each hand, in this order:

1. `length: 'single'`: over. Higher score wins; level (only after a tied count) is a draw.
2. Someone has reached the target (50 or 100): they win. Both cannot reach it at once, as only one scores.
3. Twelve hands have been played: the higher score wins, level is a draw.
4. Otherwise `phase` becomes `'between'` and the next starter is to move, with the single legal move `next`.

`outcome`:

| Case | Value |
|---|---|
| Single hand, went out | `{ kind: 'win', winner, reason: 'went out first', margin }` |
| Single hand, counted | `{ kind: 'win', winner, reason: 'had the lighter hand', margin }` |
| Target reached | `{ kind: 'win', winner, reason: 'first to 100', margin }` (or `'first to 50'`) |
| Twelve hands | `{ kind: 'win', winner, reason: 'ahead after twelve hands', margin }` |
| Level | `{ kind: 'draw', reason: 'level on points' }` |

`margin` is the difference in scores. `scores(state)` returns `state.scores` at all times.

### 4.8 Engine interface

```ts
export type CrazyMove =
  | { t: 'play'; card: CardId; suit?: Suit }      // suit: exactly when card is an eight and not my last card
  | { t: 'draw' }
  | { t: 'pass' }
  | { t: 'next' };                                // deal the next hand
```

| Function | Behaviour |
|---|---|
| `id`, `version` | `'table-crazy-eights'`, `1` |
| `toMove(s)` | `null` when `phase` is `'over'`, else `s.turn` |
| `legalMoves(s, seat)` | `[]` for the other seat. Order: plays by ascending card id (an eight gives four moves, suits in `SUITS` order, or one move if it is the last card), then draw, then pass. In `'between'`: `[{ t: 'next' }]`. Uses only the seat's own hand and public fields, so it gives the same answer on `viewFor(s, seat)`. |
| `apply(s, m, seat)` | Pure. Throws `IllegalMoveError(explainIllegal(…))` for anything not in `legalMoves`. |
| `outcome(s)` | 4.7 |
| `viewFor(s, seat)` | 4.9 |
| `reveals(s, m)` | `true` for draw, pass and next, and for a play when it is my last card. `false` for any other play. |
| `forced(s, seat)` | The pass if it is the only legal move, else `null` |
| `encode(m)` / `decode(t)` | `p:7H`, `p:8S>H` (names hearts), `d`, `x`, `n`. Longest: 6 characters. Suit letters `S H D C`. |

Why an ordinary play does not "reveal": the person making it learns nothing new, so taking it back before the
partner has looked is harmless. A draw shows a hidden card, and going out exposes the other hand; neither can
be undone. A pass can end the hand, so it is treated the same way.

The encoded move is readable by both members. It never contains a drawn card: a draw is just `d`.

### 4.9 Masking

`viewFor(s, seat)` returns a copy in which:

- `hands[other]` becomes the same number of `HIDDEN`;
- `stock` becomes the same number of `HIDDEN`;
- `eights[other]` (used only by the luck report) becomes `-1`.

For `'spectator'` both hands and both `eights` are masked. Once `phase` is `'over'`, nothing is masked.
Everything else is public. Cards left over at the end of a hand are public through `log`. `viewFor` applied
twice gives the same result as once. Cursors stay as they are: core's contract does not treat them as hidden,
and the bot kit replaces them before a bot sees the view.

### 4.10 Events

| Event | Fields | Notes |
|---|---|---|
| `play` | `seat, card, suit, left` | `suit`: the named suit for an eight, else `null`. `left`: cards remaining. |
| `last` | `seat` | Follows a play that leaves exactly one card. |
| `reshuffle` | `count, times` | Cards in the new stock; first or second time. |
| `draw` | `seat, nth, stock, secret: { card }` | `secret` reaches only that seat. |
| `pass` | `seat, dry` | |
| `hand` | `hand, winner, why, points, left, scores` | `left` is a pair of card lists, public. |
| `deal` | `hand, starter, start, buried` | `start`: the start card. `buried`: eights moved. |

Orders within one commit: `play` then `last` or `hand`; `reshuffle` then `draw`; `pass` then `hand`. `setup`
emits nothing; the View animates the first deal from the position.

### 4.11 Golden vectors (computed with core's published shuffle, to be copied into the tests)

**Deals.** Seed string as given, rules `CLASSIC`, seat 0 first. Hands in the order received.

| Seed | Seat 0 | Seat 1 | Start card | Next draws, first to last |
|---|---|---|---|---|
| `otter` | TH 7C JC 5C 7H 9S TD | 5D 8D 7S 8S 2D KC 3H | JS | 4H 9C 6D KD AC |
| `cove` | AD JH 8H 8D 8C TS 9S | 2H KC QS TD 3C 5H 4D | 4C | 3D 6C KD TH 9D |
| `tide` | 5H 8C 9S 8S 5D 6H JC | 2C 2D KC KH 5S QC 6S | AD | 5C 8D QH KD JH |
| `shell44` | KC 3H 8S 5S KH 2H 7C | 9D TH JD TC 8H 9C 4S | 7S, after burying 8D at stock index 18 | KS 2C 2D JS AS |

After the `otter` deal the cursor is `{ seed: 'otter/hand1', n: 51 }`. With seat 1 first, the two hands swap
and nothing else changes.

**Whole single hands.** Rules `{ ...CLASSIC, length: 'single' }`, seat 0 first. `0` and `1` are the seats.

1. `otter`: `0 p:JC, 1 p:KC, 0 p:7C, 1 p:7S, 0 p:7H, 1 p:3H, 0 p:TH, 1 p:8S>D, 0 p:TD, 1 p:5D, 0 p:5C,
   1 p:8D>D, 0 d, 0 d, 0 d, 0 p:6D, 1 p:2D`. Seat 1 goes out; seat 0 holds 9S 4H 9C; scores `[0, 22]`.
2. `cove`: `0 p:8H>S, 1 p:QS, 0 p:TS, 1 p:TD, 0 p:AD, 1 p:4D, 0 p:8D>S, 1 d, 1 d, 1 d, 1 x, 0 p:9S, 1 d, 1 d,
   1 p:9D, 0 p:8C>H, 1 p:TH, 0 p:JH`. Seat 0 goes out; seat 1 holds 2H KC 3C 5H 3D 6C KD; scores `[39, 0]`.
3. `tide`: `0 p:5D, 1 p:5S, 0 p:5H, 1 p:KH, 0 p:6H, 1 p:6S, 0 p:9S, 1 d, 1 d, 1 p:8D>C, 0 p:JC, 1 p:QC,
   0 p:8S>S, 1 d, 1 d, 1 d, 1 x, 0 p:8C`. Seat 0 goes out **on an eight** with no suit named; seat 1 holds
   2C 2D KC 5C QH KD JH; scores `[49, 0]`.

**Built positions.** Seat 0 to move, `length: 'single'`, no draws this turn, no reshuffles unless stated.

| # | Position | Expect |
|---|---|---|
| P1 | hands `4S 9D` / `KC 2C`, stock empty, pile `3H 7C TC QC 5H`, follow hearts | Only `d` is legal. After it: one reshuffle, pile `5H`, stock 3, hand 0 has one of 3H 7C TC QC, still seat 0's turn, still hearts. |
| P2 | hands `4S 9D` / `KC 2C`, stock empty, pile `5H` | Only `x`. Then seat 1 has only `x`. After both: counted 13 against 12, seat 1 wins, scores `[0, 1]`. |
| P3 | as P2 with seat 1 holding `KC 3S` | After both passes: 13 against 13, scores `[0, 0]`, a draw. |
| P4 | hands `4S 9H` / `KC 2C`, stock empty, pile `2S 3S 5H`, **two** reshuffles already | Only `p:9H`: no draw, no pass. |
| P5 | hand 0 `4S 8C`, pile `3H 8H`, diamonds named | Four plays of 8C and `d`. 4S does not fit. An eight on an eight is fine. |
| P6 | hand 0 `8C`, hand 1 `KC 8D 4S AS`, pile `3H` | `p:8C` (one move, no suit) and `d`. Playing it wins 65. |

### 4.12 The Tide (bot)

`ruleBased` with a scored list, so the bot kit applies its standard slips and noise and the level card stays
truthful. It gets the masked view: it does not see the other hand or the stock. All inputs are public or its
own cards. For the acting seat, with `rest` = my hand without the played card:

```
going out                      100000
pass                           −100        draw  0        next  0
ordinary card                  300 + hi × points(card) × (partner has 3 cards or fewer ? 3 : 1)
an eight                       eight + (partner has 2 cards or fewer ? late : 0)
every play also gets           + keep × (cards in rest of the suit now to follow, eights not counted)
                               − unseen × (cards of that suit, except the eight, neither in my hand nor on the pile)
                               + dry × (1 if state.wants[partner] is that suit)
```

| Level | `hi` | `eight` | `late` | `keep` | `unseen` | `dry` | Slip rate, noise, span |
|---|---|---|---|---|---|---|---|
| Ripple | 0 | 180 | 0 | 8 | 0 | 0 | 0.25, 60, default |
| Swell | 2 | 60 | 240 | 20 | 0 | 0 | 0.10, 25, 250 |
| Surge | 2 | 60 | 240 | 25 | 6 | 60 | 0.02, 6, 80 |

In words: Ripple plays whatever fits and is easy with its eights. Swell keeps eights back, sheds expensive
cards and stays in the suit it holds most of. Surge also counts suits and remembers what you last drew on, and
will sometimes draw rather than spend an eight.

Disclosures shown on the level cards: Ripple "Spends its eights freely.", Swell "Saves its eights.", Surge
"Counts suits and remembers what you drew on.", all levels "Never sees your cards or the stock."

`wants[seat]` is public information kept in the state: the suit in force when that seat last began to draw,
cleared when that seat plays a card that leaves that same suit in force, and at each deal.

*Measured* over 5,000 single hands per pairing: Surge beat Ripple 76 %, Swell beat Ripple 72 %, Surge beat Swell
55 %. In games to 100, skill adds up: Surge beat Swell in 69 %, and Ripple won only 2 to 8 % against the other
two. Ripple still beat random play in 80 % of single hands. The prototype imitated the bot kit's slips, so
repeat the measurement with the kit's `selfPlay` and accept 65–85 %, 60–80 % and 50–62 % for the three
single-hand pairings.

### 4.13 Bounds, and where the numbers come from

- **Per hand:** at most 135 draws (37, then two reshuffles of at most 49), 149 plays, 135 passes that follow a
  draw, 150 dry passes and one deal: **570 commits**. Twelve hands: under 7,000. Use `maxCommits: 7000` in the
  fuzz test. The longest random game to 100 *measured* was about 3,500 commits.
- **State size:** the largest *measured* was 1.9 KB, storing only the loser's leftover cards. With both hands in `log`
  expect under 4 KB. The contract allows 16 KB.
- **Fairness:** the player who starts a hand won 50 to 52 % of the hands between equal bots, so no
  compensation is needed.
- **Commit floor.** In v1 a natural finish always gives both seats at least 6 own commits: the winner needs
  seven plays, so the other seat has had at least six turns. This matches the catalog floor of 6 exactly, so
  every finished match counts.
- The prototype ran 1,000 to 5,000 games per bot setting and checked on every move that all 52 cards were
  present exactly once and that a legal move existed.

---

## 5. Data model

### 5.1 State

```ts
import type { SeedCursor, Seat } from '@/kits/table-core-kit';
import type { CardId, Suit } from '@/kits/table-cards-kit';

export interface HandResult {
  hand: number;                               // 1-based
  winner: Seat | null;                        // null: tied count
  why: 'out' | 'count';
  points: number;
  last: CardId | null;                        // the card the winner went out on
  left: [CardId[], CardId[]];                 // what each seat still held
  drew: [number, number];                     // cards each seat drew in this hand
  reshuffles: number;
}

export interface CrazyState {
  rules: CrazyRules;
  root: SeedCursor;                           // from setup; never advanced
  cur: SeedCursor;                            // this hand's stream; advanced by deal and recycle
  phase: 'play' | 'between' | 'over';
  handNo: number;
  starter: Seat;
  turn: Seat;                                 // in 'between': who deals
  hands: [CardId[], CardId[]];                // in the order received; the View sorts
  stock: CardId[];                            // top = last element
  pile: CardId[];                             // top = last element
  suit: Suit;                                 // the suit to follow
  named: boolean;                             // the top card is an eight and `suit` was chosen
  drawn: number;                              // draws in the current turn
  dryPasses: number;                          // 0, 1
  reshuffles: number;                         // in this hand, at most 2
  wants: [Suit | null, Suit | null];          // 4.12
  drew: [number, number];                     // this hand
  eights: [number, number];                   // eights received in the whole match; masked for the other seat
  owed: number;                               // later: pending twos. Always 0 in v1
  scores: [number, number];
  log: HandResult[];
}
```

All later rules fit this shape, so adding them needs no version bump and no migration.

### 5.2 Documents

This module creates no collections and no documents of its own.

| Collection | Written by | Use here |
|---|---|---|
| `table-crazy-eights.matches/{id}` | core | shared; compare-and-set; `table.game` holds the sealed state |
| `table-crazy-eights.turns/{matchId}.{nnnn}` | core | one per commit: encoded move and events, private parts sealed for their seat |
| `table-crazy-eights.solo/{memberId}.main` | core | private; practice position |
| `table-core-kit.*` | core | index, Our Rules, comfort, results |

Example turn, as Sam plays the eight of spades and names diamonds:

```json
{ "n": 8, "seat": 0, "move": "p:8S>D",
  "events": [{ "t": "play", "seat": 0, "card": 7, "suit": "diamonds", "left": 3 }] }
```

A draw is stored as `"move": "d"` with the card only in the sealed `secret`.

### 5.3 Local, unsynced

- The arrangement of my hand: the cards kit keeps it under `useHandOrder('crazy-eights:' + matchId + ':' + handNo, …)`.
- Lifted card and open suit picker: React state, dropped on unmount.
- No live channel use beyond the shell's presence. **No ghosts**: showing a considered card would leak it.

### 5.4 Conflicts

| Case | Result |
|---|---|
| The same member on two devices plays twice | The second compare-and-set fails; the shell re-reads, the proposal is dropped if no longer legal |
| Draw pressed twice quickly | `session.busy` disables the button; a repeated write with the same base is stale and does nothing |
| Partner takes back a play while I am opening the match | Shell's cross-fade to the earlier position |
| Unknown future rule key | `normalizeRules` drops it; missing keys get defaults |

---

## 6. Content needed

All text lives in `content.ts`. Tone: warm, plain, a little playful, never crowing. No "you lost", no blame for
bad luck, no exclamation marks on the partner's good fortune.

### 6.1 Quantity

| Item | v1 |
|---|---|
| Presets | 2 |
| Our Rules choices | 1 |
| Rules pages | 6, four with a demo |
| Table lines | 7 patterns |
| "Why not" lines | 9 |
| Event sentences | 13 |
| Coach lines | 4 |
| Luck headlines | 5 |
| Feats | 4 |

### 6.2 Presets and Our Rules

| id | kind | Title | Blurb | Rules |
|---|---|---|---|---|
| `classic` | classic | Classic to 100 | "Seven hands or so. Lovely side by side, a slow burn by turns." | `CLASSIC` |
| `quick` | quick | Single hand | "One hand, winner takes it. The one for busy days." | `length: 'single'` |

Our Rules, one choice, `length`: "How long?" with "One hand", "To 50", "To 100".

`presets` lists only what works. The `action` preset is added when the twist ships.

### 6.3 Rules pages (final text; each body is at most 320 characters)

1. **Match the card**: "You each start with **seven cards**. On your turn, play one that matches the top of the pile:
   • the same **suit**, or
   • the same **number or picture**.
   The first to empty their hand wins the hand."
   Demo: pile 7♥, hand 7♣ 2♥ K♠; the first two lift.
2. **Eights are wild**: "An **eight** goes on anything. Lay it down and name the suit that comes next. The badge
   beside the pile shows it. Until someone follows, only that suit or another eight will do."
   Demo: 8♣ on 5♥, badge turns to diamonds.
3. **Drawing**: "Nothing fits, or saving something? Draw, **up to three cards** a turn, and play as soon as you
   like. After three, play or pass. Once you have seen a card it is yours, so a draw can't be taken back."
   Demo: two draws, then a play.
4. **When the stock runs out**: "The pile is shuffled into a new stock and the top card stays. This happens at
   most **twice** a hand. After that nobody draws. If you both pass in a row with nothing to draw, the hand
   stops and you count your cards."
5. **How scoring works**: "Whoever goes out scores what the other still holds:
   • eight **50**
   • ten, jack, queen, king **10**
   • ace **1**
   • the rest, their number
   If a hand is counted, the lower total wins the difference."
   Demo: 8♠ K♦ 3♣ adds up to 63.
6. **The next hand**: "Whoever didn't win the hand deals the next one and plays first. Reach the target and the
   game is yours. After **twelve hands** the higher score wins, target or not. Going out on an eight is
   perfectly fine."

### 6.4 Table lines (`followLine`)

| Situation | Line |
|---|---|
| Ordinary top card | "Follow hearts, or play any seven." |
| After an eight | "Robin named spades. Spades or an eight." |
| After my own eight, on the partner's turn | "You named spades." |
| Nothing fits, can draw | "Nothing fits. Draw a card." |
| Three draws used, something fits | "Play it, or pass." |
| Nothing to draw, something fits | "No cards left to draw. Play what you have." |
| Waiting | "Robin is following hearts." |

### 6.5 Why not (`explainIllegal`)

| Attempt | Line |
|---|---|
| Card fits neither suit nor rank | "That's a club. We're on hearts, or any seven." |
| After an eight | "Robin asked for spades. A spade or an eight will do." |
| After an eight, a card of the eight's printed suit | the same line as above |
| Eight without a suit | "Lovely. Which suit should come next?" |
| Fourth draw | "That's three cards this turn. Play one or pass." |
| Draw with nothing to draw | "The stock has run dry for this hand." |
| Pass while a draw is available | "You can still draw a card." |
| Pass while a play is required | "One of your cards fits, so that one has to go." |
| Anything else (fallback) | "That one's not on just now." |

### 6.6 Event sentences (`describe`)

| Event | Sentence |
|---|---|
| play | "Sam plays the seven of hearts." |
| play, an eight | "Sam plays the eight of spades and names diamonds." |
| last | "Sam is down to one card." |
| draw, the other seat | "Robin draws a card." |
| draw, with `secret` | "Robin draws the four of hearts." (reaches only Robin's phone) |
| reshuffle | "The pile is shuffled into a fresh stock." |
| pass | "Robin passes." |
| pass, dry | "Nothing to draw, so Robin passes." |
| hand, out | "Sam goes out and takes 63 points." |
| hand, counted | "Neither of you can move. Sam's hand is lighter by 7." |
| hand, tied | "Neither of you can move, and it's a tie. No points this time." |
| deal | "Hand 4. Robin starts on the jack of spades." |
| deal, eight buried | "… An eight came up first and went back into the stock." |

### 6.7 Coach lines, luck headlines, notes

- Coach, through a pure `coach(view, me)` (the shell shows a line when I hesitate and hints are on; `null` outside
  `play`). In this order: the second when I hold an eight and another card fits; the fourth when the partner has
  three cards or fewer; else the first or third by `view.pile.length % 2`: "Raised cards are the ones that fit." · "Saving an
  eight often pays off later." · "Naming the suit you hold most of is a good habit." · "Tens and pictures cost
  the most if you're caught with them."
- Luck headlines: "The eights shared themselves out fairly." · "The eights had a favourite tonight." ·
  "Hardly an eight in sight." · "Robin's otter was up to its elbows in the stock." · "A thoroughly ordinary shuffle."

### 6.8 Originality

The game itself is traditional and in the public domain. Use a standard deck drawn by our own cards kit. Never
use a four-colour numbered deck, coloured wild cards, symbols for skip or reverse, a required shout at one card,
or any name, layout or phrase from a commercial matching game. Rules text above is written for Otter Half.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

The module calls no platform service. It supplies `scoreLines`, `luck` and `feats`; core does the rest once per
match.

### 7.1 Rewards (weight 2)

| Event | Shells (each partner) | Pearls (couple) | Bond XP |
|---|---|---|---|
| Partner match finished, any result, both at the floor of 6 | 8 | none | 10 |
| First finished partner match of this game (passport stamp) | 10 | 1 | 20 |
| Solo game finished | 1, at most 5 a day across the table | none | none |

The winner gets nothing extra. Long and short games pay the same, so nobody has a reason to choose Classic for
the Shells. A match called off below the floor pays nothing and records no result.

### 7.2 Notifications

- One "your turn" when the turn passes to the partner, from core, keyed per match so several collapse into one.
  Draws keep the turn and send nothing.
- After a hand ends the other member's "your turn" covers dealing too.
- One quiet inbox item when the match is over. Nothing for reactions, last cards or reshuffles.

### 7.3 Activity feed

One line per finished, rewarded partner match, with the first feat marked for the feed. Examples:

- "finished Crazy Eights — this one goes to Robin, 104 – 71 · went out on an eight"
- "finished Crazy Eights — this one goes to Sam, 39 – 0"

Never for solo games, single hands within a match, or matches called off.

### 7.4 Feats

Pure function `featsOf(final)`, using only `final.log`, so no turn history has to be loaded. Order = priority.

| id | Condition | Line | Feed |
|---|---|---|---|
| `eight-out` | a hand was won with an eight as the last card | "went out on an eight" | yes |
| `big-catch` | a hand was won by going out for 50 points or more | "caught 63 points in one hand" (the largest) | yes |
| `twice-round` | a hand used both reshuffles | "went twice through the stock" | no |
| `clean-hand` | a hand was won by going out with no cards drawn by the winner | "went out without drawing a card" | no |

`seat` is the hand's winner. Each feat is reported at most once per seat and match. *Measured* between equal Swell
bots, 3 % of hands ended on an eight and 5 % were worth 50 or more. A clean hand came up in 21 %, too common for the
feed, so it is only a small line on the result card.

### 7.5 Score lines and luck report

- **Score lines:** one per hand, "Hand 3", with the points under the winner and a dash under the other, and the
  leftover cards in `cards` for a hand won by going out. In Quick there is a single line, "Cards left over".
- **Luck report:** "Cards drawn" (from `log[].drew`), "Eights received" (from `eights`), with
  `expected` = cards received × 4 / 52, one decimal, as in "about 1.4 and 1.1". Headline choice: a gap of three or more
  eights gives "had a favourite"; two or fewer eights in total over at least 40 cards received gives "hardly an
  eight"; one player drawing at least twice as many cards and at least 10 more gives the "up to its elbows"
  line; an eights gap of 0 or 1 gives "fairly"; otherwise "ordinary".

### 7.6 Stats

Kept by core from result records: played, wins each, draws, last played, feats, solo record per level. The
length is stored with the rules, so Quick and Classic can be told apart. No streaks, no ratings.

---

## 8. Juice and delight

Sounds and haptics go through `@/core/fx`. Times are at 1× and scale with the member's speed. Card motion uses
`useCardAnimator` with zones `hand`, `opp`, `stock`, `discard`.

| Moment | Motion | Sound | Haptic |
|---|---|---|---|
| First deal of a hand | 14 cards dealt alternately, overlapped, about 1.2 s; the start card flips. In later visits the hand is simply there. | `cardSfx.shuffle()`, then the flip | `light` on my last card |
| An eight comes up as the start card | It peeks out, shakes its head and slides into the middle of the stock, 500 ms | `whoosh`, volume 0.4 | none |
| Lift a card | 18 px, 120 ms; the pile glows | `cardSfx.lift()` | `tap` |
| Play a card | Flies to the pile with a random-looking but fixed tilt (from the card id, ±6°), 280 ms | `cardSfx.land()` | `light`, mine only |
| Matching by rank | The two ranks blink together once | `match`, volume 0.4 | none |
| Play an eight | Lands with a slow half-turn; the suit's shape blooms from the card and shrinks into the badge, 450 ms | `whoosh`, then `pop` | `medium`, mine only |
| Draw | Card slides from the stock and turns over in my hand, 300 ms; if it fits, it hops once | `flip`; `pop` if it fits | `light` |
| Third draw without a match | The card settles, 500 ms pause to read it, then the caption about passing | none | none |
| Partner draws | A back slides to their fan; the count ticks up | `slide`, volume 0.4 | none |
| Reshuffle | The pile gathers itself, wobbles and hops across to the stock, 700 ms | `cardSfx.shuffle()` | `light` |
| One card left | Double knock beside the fan; the "Last card" tag drops in | `tick` twice, 120 ms apart | `medium` on the other phone when live |
| My last card, waiting for **Play** | The card floats 4 px up and down above the pile | none | `tap` |
| Going out | The card lands with 120 ms of stillness, then the leftover cards turn over one by one, 180 ms each, and the total counts up (capped at 2 s) | `place`, then `coin` rising by 0.04 per card | `success` for the winner |
| Two eights caught in one hand | The count pauses for a beat on each fifty | `coin`, pitch 1.3 | none |
| Race track | The marker hops to the new score, 400 ms | `pop` | none |
| Match over | The shell's result and celebration | shell | shell |

Details worth having: the Tide takes its thinking beat from the bot kit and never hurries a last card. Partner
moves are always shown in full, even when the partner's card is the one you were hoping to play on.

Reduced motion or speed off: every flight becomes a 150 ms cross-fade, no wobbles, no floating, counts appear
at their final value. All information is still in the caption.

**Animation order.** The View keeps a `shown` state. On `playing` it runs the steps with
`{ gapMs: 250, quiet: true }`, then sets `shown`, calls the animator's `release()` and `onPlayed()` together.
Nothing moves before `playing` arrives. For my own commit that is at once, before the write has landed: a played card
flies, a drawn one stays face down until `session.busy` is false. If the watchdog ends the batch first, finish the
flip as View state.

---

## 9. Accessibility and settings

- **Colour is never the only sign.** Suits always have their shape and, on the badge and picker, their name.
  Playable cards are raised as well as undimmed. The four-colour and large-index comfort settings are offered
  (`comfort: { cards: CARD_OPTIONS }`).
- **Targets.** Draw, Pass, sort, suits and Deal are at least 44 px high. In the fan each card shows at least
  the kit's minimum strip; two rows from 11 cards on.
- **Dragging is optional.** Every play works with taps, and `comfort.drag: false` turns drag-up off.
- **Screen reader labels.**
  - Card: "Seven of hearts, fits" or "Two of clubs, does not fit".
  - Stock: "Draw a card. 24 in the stock, 2 draws left this turn."
  - Badge: "Suit to follow: spades, named by Robin."
  - Suit button: "Name hearts. You hold 3."
  - Partner's hand: "Robin's hand: 5 cards, face down."
- **Live region.** The `describe` sentences, once each. My own draw is announced with its name on my phone only.
- **Focus.** After a play, focus moves to the table line; opening the picker focuses its first button; Escape
  or the background closes it.
- **Text size.** At 130 % text the table line may wrap to two lines; the partner row then shrinks its cards.
- **Time.** No timers. The automatic pass can be switched off with the existing "play forced moves for me"
  comfort setting; the Pass button then appears.
- **Themes.** Semantic tokens only; checked in light and Night Cove.
- **Settings of its own:** none. Speed, confirm style, card back, left hand and learner hints come from the
  table's comfort sheet.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs table-crazy-eights` passes, with the tests of section 11.3.
2. The four golden deals, three golden hands and six built positions of 4.11 give exactly the listed results.
3. In 300 random single hands and 40 random games to 100, `fuzzSelfPlay` finishes every game within
   `maxCommits: 7000`, with all 52 cards present exactly once in hands, stock and pile after every move.
4. An eight can be played on anything, asks for a suit unless it is the last card, and afterwards only the
   named suit or an eight fits, including when the eight's printed suit is a different one.
5. Draw is offered at most three times a turn. After a third card that does not help, the turn passes without
   another tap. With automatic moves off, a Pass button appears instead.
6. With an empty stock, drawing reshuffles the pile beneath its top card and keeps the named suit. After two
   reshuffles no more draws are offered. Two dry passes in a row lead to a count.
7. Scoring matches the table in 4.6. A match to 100 ends the moment someone reaches it; Quick ends after one hand.
8. **Two phones, by turns.** A starts Quick. The mover plays a card; the other phone receives one "your turn",
   opens the match, sees the card land in Catch-up and can answer. Counts agree on both phones after every move.
9. **Two phones, secrecy.** At no point does phone B's page contain an element, attribute or label naming a card
   in A's hand or in the stock, before the hand ends. A draw by A shows on B only as a back and a new count.
10. **Two phones, live.** With both in the match a play commits on the second tap and appears on the other phone
    without a reload. The 3-second Undo is offered after an ordinary play, never after a draw or a last card.
11. By turns, a play can be taken back until the partner has seen it. The hand and the suit to follow return exactly.
12. After a hand in a longer game both phones show the leftover cards, the points and the race track. Only the
    member who did not win sees **Deal the next hand**; after pressing it they can play at once.
13. Offline, a chosen card is held and sent on reconnect. A draw shows no card until the server has accepted it.
14. A solo game at each level starts, plays and finishes with the network off. Closing and reopening the app
    resumes it.
15. The bot is given only the masked view, and never throws in 200 self-played hands per level.
16. At 360 × 640 nothing scrolls sideways and the whole table fits with 7, 10, 11 and 20 cards in hand, and
    with the suit picker open, in both themes.
17. With reduced motion there are no flights, and every event is still readable in the caption.
18. With a screen reader, a full turn (hear what fits, choose an eight, name a suit, play) can be done without
    sight of the screen.
19. The result card lists every hand, a feat when earned, and the luck report; one feed line appears; both
    members get 8 Shells once, even if both phones open the result at the same moment.
20. No "action" preset or draw toggle is visible in v1, and nothing in the UI resembles a commercial
    colour-matching deck.

---

## 11. Build notes

### 11.1 Size and files

```
src/features/table-crazy-eights/
  feature.ts        manifest                                                             ~22
  App.tsx           default export: <TableGameScreen def={def} />                         ~6
  def.ts            TableGameDef wiring, bot connection                                  ~60
  rules.ts          pure engine, viewFor, encode/decode, explainIllegal, scoring        ~260
  rules.test.ts     vectors, positions, laws, fuzz                                      ~260
  report.ts         scoreLines, luck, featsOf                                            ~70
  report.test.ts                                                                         ~70
  View.tsx          table, animation of events, tap handling                            ~270
  Between.tsx       hand result, race track, deal button                                 ~80
  SuitPicker.tsx    four buttons, suit badge, suit shapes                                ~90
  tapPlan.ts        policy → tap behaviour (3.2), with tapPlan.test.ts                   ~45
  bot.ts            scored list, levels, disclosures; bot.test.ts                       ~140
  bot.worker.ts     serveBot(botSpec)                                                     ~3
  content.ts        all text, presets, rules pages, followLine                          ~170
  e2e.play.mjs      two-phone scenario                                                  ~110
  README.md         what is built, deviations, known gaps, later list
```

`feature.ts`:

```ts
import { defineFeature } from '@/core/registry';
export default defineFeature({
  id: 'table-crazy-eights',
  title: 'Crazy Eights',
  tagline: 'Match the suit or the number. Eights are wild.',
  icon: '🃏',
  load: () => import('./App'),
  keywords: ['cards', 'eights', 'suit', 'match', 'shedding'],
  order: 122,
  needsPartner: false,
  shelf: 'cards',
  models: ['versus', 'async-turns'],
  minutes: [5, 20],
  soloPlay: 'stand-in',
  offlineSolo: true,
});
```

`def.ts` in outline:

```ts
export const def: TableGameDef<CrazyState, CrazyMove, CrazyEvent, CrazyRules> = {
  game,
  ruleSpecs: [LENGTH_CHOICE],
  presets: PRESETS,                                   // classic, quick
  rulesPages: PAGES,
  View,
  bot: {
    connect: () => connectBot(
      () => new Worker(new URL('./bot.worker.ts', import.meta.url), { type: 'module' }), botSpec),
    levels: ['ripple', 'swell', 'surge'],
    card: (level) => levelCard(botSpec, level), lines: TIDE_LINES,
  },
  scoreLines, luck: (_turns, final, names) => luckOf(final, names), feats: (final) => featsOf(final), coach,
  comfort: { cards: CARD_OPTIONS, looks: [{ key: 'cardBack', label: 'Card backs', options: CARD_BACK_OPTIONS }] },
  layout: { multiStep: false, primaryLabel: 'Play', ownSounds: true },
};
```

`rules.ts` and `bot.ts` import only pure functions, so that they load in the worker and in node tests. If the
cards kit's public entry pulls React into the worker bundle, ask its owner for a pure entry. Do not copy the
card model into this module.

### 11.2 Suggested order of work

1. `rules.ts` with its tests, up to a green fuzz run.
2. `content.ts`, `def.ts`, `App.tsx` and a plain View without animation: a playable match.
3. Bot and solo. This is the fastest way to feel the game.
4. Suit picker, between-hands screen, `tapPlan`.
5. Animation, sound, reduced motion.
6. Reports, e2e, screenshots in both themes, README.

### 11.3 Pure logic that needs tests

- Vectors and positions of 4.11, using `replay` and hand-built states.
- Contract laws through `fuzzSelfPlay`, with these invariants: 52 distinct cards; `named` only when the top card
  is an eight; `drawn` at most 3; `reshuffles` at most 2; `legalMoves(viewFor(s, seat), seat)` equals
  `legalMoves(s, seat)`; no unmasked card id of the other hand or the stock anywhere in `viewFor`.
- `reveals` and `forced`: true and non-null exactly in the listed cases; `forced` never returns a draw or a play.
- `encode` / `decode` round trip for all 52 plays, all sixteen eight-and-suit pairs, and `d`, `x`, `n`.
- Events: a draw's card appears only in `secret`; order of events as in 4.10.
- Ending: target exactly reached, target passed, twelve-hand limit, tie after a single hand, next starter in
  each case.
- `followLine`, `explainIllegal`: every row. Every rules page: title at most 32 characters, body at most 320.
- `featsOf`, `luckOf`, `scoreLines` on made-up logs. `tapPlan` for all four policies.
- Bot: takes a winning card; Swell and Surge keep an eight when another card fits; names the suit held most;
  never fails on a masked view; the level order with `selfPlay` stays inside the bands in 4.12.
- `catalogEntry('table-crazy-eights').hidden` is true and `game.viewFor` exists.

### 11.4 `e2e.play.mjs` outline

The deal is random, so the script reads the position. The View's root element carries `data-testid="ce-table"`,
`data-phase`, `data-hand-no` and `data-legal`, the last with the encoded legal moves for the viewer
(empty when it is not their turn). It holds only the viewer's own cards.

1. A opens New match, Partner, Single hand, Start. `shot('new-match')`.
2. B opens the match. Exactly one of the two pages has a non-empty `data-legal`. `shot('deal')`.
3. Loop, at most 150 moves: on the mover's page choose the first ordinary play, else an eight with its first
   suit, else draw, else pass. Perform it through the real controls: tap the card, then **Play** or a second tap.
   After each move wait until both pages show the same counts.
4. After every draw, and every fifth move: collect the mover's hand codes and check that none of them appears
   in the other page's `data-tc-card` attributes or labels.
5. The first time an eight is played: `shot('suit-picker')`, and check the badge text on both pages.
6. When the match ends: both pages show the same result heading and score; `shot('result')`. If 150 moves are
   used up, use **Call it** and note it in the output. This is not a failure.
7. On A: practise against the Tide on Ripple; play one turn; expect the Tide to answer within 5 seconds.

### 11.5 Risks, assumptions and fallbacks

| Topic | Assumption | If it is not so |
|---|---|---|
| Shell spec | Complete now. `CARD_BACK_OPTIONS` in `def.ts` is this module's own mapping of the cards kit's `CARD_BACKS` to `{ id, label, swatch }`. | Follow the shell's types where they differ. |
| Root file | `App.tsx`, as PLATFORM section 5 requires. | PLATFORM wins. |
| Suit shapes | The cards kit draws suits but exports no stand-alone suit shape. | Use an exported one if added. Otherwise draw four small original SVG paths in `SuitPicker.tsx`. |
| Confirm policy | The shell exposes it as `ViewProps.policyFor(m)` (Shell §11.5). | Call core's `confirmPolicy` with the same inputs. |
| Many commits | A game to 100 has a median of about 345 commits in simulation, hence as many turn documents. The shell does not read history per commit (Shell §11.5). | Raise it with the shell's owner if a long match slows down. This module needs no history for its own reports. |
| Drawing over a slow network | Each draw is a round trip. | The button is disabled while busy and the card waits face down. Never show a face early. |
| Automatic pass after the third draw | Core adds it to the same batch and marks it as automatic. | If it arrives as a separate commit, nothing changes for the View. |
| Very large hands | Two rows hold 20 cards. | The kit scrolls. Hands above 20 need the later "draw until" rule or very unlucky play. |

### 11.6 v1 and later

**v1 (must ship):** Classic to 100, to 50 and single hand; the full draw, pass, reshuffle and count rules;
scoring across hands; partner play by turns and live; solo with three levels, offline; suit picker, between-hands
screen, table line, reasons; feats, score lines and luck report; reduced motion, screen reader support; tests
and e2e.

**Later, in this order.** The rules below are complete, so that nobody has to design them again.

1. **Action Cards** (`actions: true`, preset `action`, "Action cards": "Twos, jacks and aces wake up."):
   - **Two:** the other player owes two cards. They may answer with any two, whatever its suit, which passes on the sum (four,
     six, eight). Otherwise they press **Take 4** (move `d`), receive the cards as one commit, and then have
     their normal turn, with three draws. While cards are owed nothing else can be played, not even an eight.
     Uses `owed`. If too few cards are left to draw, they take what there is.
   - **Jack:** the other player is skipped, so you go again.
   - **Ace:** reverses direction, which for two players is the same as a skip. You go again.
   - A last card has no action effect. A start card has none either.
   - *Measured*, a single hand takes about as long as Classic, but one seat may get as few as 2 commits.
     **The floor of 6 would leave such matches unpaid.** Ask core for a per-preset floor of 2 before shipping.
2. **Draw toggle** ("How many draws?"): "Up to three" (default), "Just one, then pass", "Until something fits".
   - *One:* as the default with a limit of 1. Hands are worth less: 37 % of simulated games to 100 hit the
     twelve-hand limit, so offer this one with "One hand" and "To 50" only.
   - *Until:* drawing is allowed only while nothing fits; there is no pass until nothing can be drawn. Hands grow
     large (up to 28 cards in simulation), so test the scrolling hand first.
3. **One phone, two players,** once the shell enables it.
4. **Hints** in solo ("What would Surge do?"), through the bot kit.
5. Small extras: a choice of table line on or off, a history of the current hand's plays under the pile.

**Not planned:** a penalty for not announcing the last card, timers, stakes, more than two players.

### 11.7 Numbers in one place

| Constant | Value |
|---|---|
| `HAND_SIZE` | 7 |
| `MAX_DRAWS` | 3 |
| `MAX_RESHUFFLES` | 2 per hand |
| `DRY_PASSES_TO_STOP` | 2 |
| `MAX_HANDS` | 12 |
| Targets | 50, 100 |
| Points | eight 50; ten, jack, queen, king 10; ace 1; others face value |
| Eight buried at | `Math.floor(length / 2)` of the stock |
| `BIG_CATCH` | 50 |
| Fuzz `maxCommits` | 7000 |
| Commit floor (core) | 6 |
| Drag-up distance | 48 px (cards kit) |

## Changes

Quality pass after the kits were built (rules, state, move codes and Tide weights are unchanged; the four deals and three whole hands of
4.11 were recomputed with the built kits and match):

- Animation starts with `playing`, which core delivers before the write lands; a drawn face waits for `session.busy` to clear.
- `tapPlan` takes its policy from `ViewProps.policyFor`.
- `def.ts`: `coach`, `ownSounds`, `CARD_OPTIONS`, card backs, `bot.card`, `bot.lines`; `luck` takes `names`.
