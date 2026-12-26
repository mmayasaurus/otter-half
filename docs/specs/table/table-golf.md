# Golf — `table-golf`

Kind: feature · Size: M · Priority: 1 · Depends on: `table-core-kit`, `table-shell-kit`, `table-bot-kit`,
`table-cards-kit`
Route: `/f/table-golf` · Folder: `src/features/table-golf/` · Domain overview: `docs/specs/table/_overview.md`
(cited as **Overview §n**) · Research: Catalog §4.7.

Precedence: where this file and a kit's own spec or `docs/PLATFORM.md` disagree on a call name or a prop, the
kit and the platform win; the rules, shapes, numbers and copy here still hold. Section 11.4 lists every kit
assumption with its fallback.

Originality: this is the traditional six-card game played with a standard deck, under its generic name. Several
commercial games use numbered or coloured cards on the same idea. We copy none of their names, card faces,
values, colour bands or scorecards, and we use no golf-brand look: no greens, flags, tees or club names in the
art. Ours is a tide-pool table: cards laid in the sand, "sea level" for zero.

Sample names: **Sam** (phone A) and **Robin** (phone B). A **stroke** is a point, and fewer is better.
Numbers marked *(sim)* come from a throwaway reference implementation of section 4 and the bot in 4.13. They
guide tuning and are not requirements.

---

## 1. Summary and fantasy

Six cards lie face down in the sand in front of each of you, and nobody knows what they are, not even their
owner. Turn by turn you swap mystery cards for better ones, chasing the lowest total and hoping for the lovely
moment when two of a kind line up in a column and wash each other away to nothing. The first to turn over a
sixth card closes the hole, and the other gets exactly one last turn to answer.

It suits two people because a turn is one small decision with a small surprise in it, and because your
partner's grid is right there to groan about. The first thirty seconds: you pick any two cards to turn up, and
you already have an opinion about both. After a month it is the timing that keeps you: when to close, what not
to leave on the pile, and whether a queen is worth keeping because another might come.

---

## 2. Modes and two-player model

Versus. Two seats, a shuffled deck, hidden cards. The turn-up at the start of each hole is simultaneous
(`toMove = 'both'`); everything after it alternates.

| Mode (`TableMode`) | Seats | v1 | When the partner is away |
|---|---|---|---|
| `partner` | Sam vs Robin, two phones | yes | Async turns: play, leave, a nudge brings the other back. The same match turns live by itself when both are in it. |
| `solo` | me vs the Tide | yes | Fully offline, three levels, never posted to the feed. |
| `tabletop` (one phone) | Sam and Robin on one device | when `TABLE_CAPS.tabletop` is on; no game code changes | Not applicable. |
| `team` | none | never | Hidden cards and a single score make a shared seat pointless. |

- **No curtain on one phone.** Neither player knows their own face-down cards, so there is nothing to hide
  when the phone changes hands. The one private card, a freshly drawn one, belongs to whoever holds the phone.
  The acting seat's grid is always at the bottom.
- **No clocks.** A match never times out. Either partner may put it on the Back Shelf.
- **Who starts.** Hole 1: core's `first: 'loser-starts'`. Later holes: the seat that did **not** play the last
  turn leads (4.8).

### 2.1 What each partner sees

| Moment | The one acting | The other phone |
|---|---|---|
| Turn-up (both at once) | Own six pulse; pick two, press Play; they flip. | The same task, in either order. Sam's two show on Robin's phone as soon as Sam commits. |
| Drawing | Tap the stock: the card flips up and sits, lifted, over the stock. | Live: a card back lifts off the stock; caption "Sam drew a card." Its face is never shown. |
| Placing | Tap one of six, confirm; the old card goes face up to the pile. | The drawn card lands face up in Sam's grid; the replaced card goes to the pile. |
| Throwing back | Tap the pile; choose a face-down card to turn up, or leave them down. | The card lands on the pile; the turned card flips. |
| Closing | Before confirming: "This closes the hole. Robin gets one last turn." | Banner: **Last turn. Make it a good one.** |
| Hole over | Everything flips, columns wash out, the hole card shows both totals. | The same, live or in Catch-up. |

### 2.2 Sync

Everything goes through `session.play`; the module writes no documents, opens no channels and sends no ghosts
(a hidden-information game never does).

- Every commit is core's compare-and-set batch on the match document. The full state is sealed there
  (`game: Sealed<GolfState>`), so the devtools-curious see a blob, and the View only ever receives
  `viewFor(state, me)`. This is the domain's honour table: sealed, not cryptographically hidden.
- **Drawing is its own commit.** The draw is saved before the face is shown, so closing the app or losing
  signal cannot buy a second look. On return the drawn card is still waiting.
- **Turn-up race.** Both may commit at the same revision. Core retries the loser against the fresh state;
  a turn-up depends only on its own grid, so the retry is always legal and nobody sees an error.
- **Notifications** fire when the turn passes, not per commit: a draw followed by a swap is one nudge.

### 2.3 When the partner is offline or away

Your turn is saved and your partner gets one nudge. The lobby meanwhile offers practice against the Tide, the
rules and a new match. If **you** are offline in a partner match, the shell holds your move ("Your move is safe
here and will be played when you're back"); a held draw shows no card, because the reveal happens only after
the commit succeeds. Unpaired members can play solo; partner entries sit behind the shell's `PartnerGate`.

**Round trips.** A hole takes about 12 to 13 turns between the two of you *(sim, Swell against itself)*, so
three holes is a many-day async match or a 15-minute live one. The new-match blurb for Single hole says so.

---

## 3. Screens and flows

`App.tsx` renders `<TableGameScreen def={def} />`. The lobby, new-match sheet, frame, turn bar, Catch-up, move
log, rules, Our Rules, comfort and result card are the shell's. This module supplies the `View`, its hole card,
and the data in `def`.

### 3.1 Lobby and new match (shell, from our data)

- Presets in order: Classic, Single hole, Full nine, Jokers (6.3).
- Our Rules sheet: the four rule specs in 4.10.
- Head Start: "Starts five strokes under".
- Tide levels: Ripple, Swell (default), Surge.
- Empty, loading, missing, version-mismatch and error states are the shell's. The `View` mounts only for a
  readable position.

### 3.2 The `View`

```
┌────────────────────────────────────────────┐
│ ‹  Golf                                  ⋯ │ shell header
│ [Classic]                                  │ shell chips
│                                            │
│  ┌──┐┌──┐┌──┐        ┌────┐   ┌────┐       │
│  │7♠││▒▒││▒▒│        │ ▒▒ │   │ 9♦ │       │ top band, 118 px:
│  └──┘└──┘└──┘        │ ▒▒ │   │    │       │ partner's grid (sm) and
│  ┌──┐┌──┐┌──┐        └────┘   └────┘       │ the two piles (md)
│  │7♦││▒▒││2♥│       Draw 27    Pile        │
│  └──┘└──┘└──┘                              │
│  Hole 2 of 3   ·   Showing 5 · theirs −2   │ info strip, 44 px
│      ┌─────┐ ┌─────┐ ┌─────┐               │
│      │ 6♥  │ │ 5♦  │ │ 8♦  │               │
│      └─────┘ └─────┘ └─────┘               │ my grid ("fit", up to lg)
│      ┌─────┐ ┌─────┐ ┌─────┐               │
│      │ 6♠  │ │ ▒▒▒ │ │ 8♥  │               │ columns 1 and 3 bracketed
│      └─────┘ └─────┘ └─────┘               │
│ Your go. Draw, or take the 9 of diamonds.  │ shell caption
│ Sam 17            ·            Robin 9     │ shell turn bar (match totals)
│ [ Undo ]                         [ Play ]  │
└────────────────────────────────────────────┘
```

**Sizing.** `H = var(--table-view-h)`.

- Top band: 118 px. Partner's `CardGrid size="sm"` (3 × 40 + 2 × 6 = 132 px wide, 2 × 56 + 6 = 118 px high) at
  the left; stock and pile (`md`, 62 × 87, 12 px apart) at the right, each with a 14 px label under it.
  132 + 136 leaves 60 px between them at a 328 px content width.
- Info strip: 44 px. Gaps: 8 px above and below it.
- My grid: card height `h = clamp(72, floor((H − 118 − 44 − 16 − 6) / 2), 118)`, width `round(h / 1.4)`,
  6 px row gap, 8 px column gap, centred. Wrap `CardGrid size="fit"` in a box of exactly that size.
- `H = 436` gives 118 px cards (all fits in 420). `H = 328` gives 72 × 51 px cards, still above 44 px.
- With `comfort.leftHanded` the piles go left and the partner's grid right. My grid never mirrors.

**Elements**

| Element | Details |
|---|---|
| Partner's grid | `CardGrid`, zone `grid-them`, not tappable, not rotated: columns read the same way as mine. Label "Robin's cards". |
| Stock | `Pile faceDown`, zone `stock`, label `Draw {count}`. Glows on my go when nothing is held. |
| Pile | `Pile` face up, zone `pile`, label "Pile". Glows on my go. While I hold a card its label reads "Throw it back". |
| Held card | My drawn card, zone `held`, drawn `md` over the stock, raised 12 px with a stronger shadow, label "Drawn". For the partner's draw the same place shows a card back. |
| Lifted pile card | When I tap the pile with nothing held, its top card rises 12 px and shows a selection ring. Local state only. |
| Info strip | Left: "Hole 2 of 3" (absent for a single hole). Right: "Showing 5 · theirs −2" from `showing()`. Replaced by the last-turn banner, the sunset line or the throw-back choice, in the order of 3.4. |
| My grid | `CardGrid`, zone `grid-me`, `marks` 'pair' on both cells of a matched column and 'new' on the cell changed by the newest commit, `selectable` per 3.3. |
| Hole card | 3.5. |

The strip shows this hole only; the shell's turn bar shows the match totals, which include what is showing
(4.7). In hole 1 without a Head Start they are equal.

### 3.3 Local interaction state

```ts
type Pick =
  | { k: 'none' }
  | { k: 'up'; cells: number[] }          // turn-up: 0 or 1 cell chosen (the second one proposes)
  | { k: 'lift' }                         // pile card lifted, waiting for a cell
  | { k: 'throw' };                       // held card on its way back, waiting for a flip choice
```

`Pick` is per phone, never synced, and resets to `none` when the commit number, `interactive` or `playing`
changes. The stage is derived from `view`: `turn-up` (my grid has no card up), `choose` (`held === null`),
`place` (`held !== null`).

| Stage | Tap | Result |
|---|---|---|
| turn-up | a cell | Select it. Tapping it again clears it. The second different cell calls `propose({ t: 'up', cells })` with the cells sorted. With two proposed, tapping a selected cell calls `cancel()` and keeps the other one. |
| choose | stock | `propose({ t: 'draw' }, { direct: true })`: commits at once. |
| choose | pile | `Pick = lift`; my six become selectable. Tap the pile again to put it down. |
| choose, lifted | a cell | `propose({ t: 'take', cell })`. Another cell moves the proposal. |
| choose, nothing lifted | a cell | `why("Draw a card or take the pile first.")`; both piles pulse once. |
| place | a cell | `propose({ t: 'swap', cell })`. Another cell moves the proposal. |
| place | pile | If the only throw-back is `flip: null` (last turn): propose it. Otherwise `Pick = throw`. |
| place, throwing | a face-down cell | `propose({ t: 'toss', flip: cell })` |
| place, throwing | **Leave them down** in the strip (absent with `mustFlip`) | `propose({ t: 'toss', flip: null })` |
| place, throwing | **Keep it** in the strip, or the held card | Back to `place`. |
| place, throwing | a face-up cell | `why("That one's already up. Pick a face-down card, or keep the one you drew.")` |
| place | stock | `why("You've already drawn. Place it, or throw it back.")` |
| not my go | anything | The shell's own line. |

**Confirming.** The policy follows from `reveals` (4.9).

- `draw` is a labelled control with one meaning (accessible name "Draw from the stock. This can't be undone."),
  so it may commit directly.
- A reveal (`up`, any move onto a face-down card, a throw-back that turns a card, any move that ends the hole)
  is shown as a proposal, with the shell's **Play** and the note "Can't be taken back". As a shortcut the
  proposed cell itself carries the label "Tap to place" (or "Tap to turn up"); tapping it at least 350 ms after
  the proposal sends the same move with `{ direct: true }`. The turn-up has no shortcut; it uses Play.
- Anything else (moving a card onto a face-up one, or throwing back with nothing turned) follows the member's
  comfort: preview then Play when async, instant with a 3-second undo when live, solo or on one phone.

**While proposed** the incoming card is drawn at 60 % size overlapping the top corner of the target cell, the
target keeps its own face or back, and the strip shows the effect: "Showing 21, would be 13" when the target is
face up; "Swaps a mystery card for the 6" when it is face down. A proposal that would close adds the closing
warning (3.4). The strip never hints at what lies under a face-down card.

### 3.4 Strip priority

The info strip shows the first that applies:

1. Throwing back: "Turn one up?" with **Leave them down** and **Keep it** (44 px buttons).
2. My proposal turns my last card: "This closes the hole. {partner} gets one last turn."
3. Last turn, mine: **"Last turn. Make it a good one."** on an accent band with a wave edge.
4. Last turn, theirs: "{partner} has one last turn."
5. A proposal's effect (3.3).
6. Six turns or fewer until sunset (4.6): "Sunset in {n} turns."
7. Hole number and showing totals.

The last-turn banner is unmistakable by more than colour: text, a wave edge, a 2 px accent outline around the
grid that still has to play, and a shell sound when it first appears.

### 3.5 The hole card

A panel over the `View` (not a route or a platform sheet) shown when a hole ends and another follows.

| Part | Content |
|---|---|
| Title | "Hole 1" |
| Two grids | Both final grids, `sm`, face up, matched columns bracketed and dimmed, each with its hole total beneath as a large numeral. |
| Line | One line from 6.4, chosen by the rule there. |
| Totals | "Sam 5 · Robin 1", or "So far: Sam 17 · Robin 9" from hole 2 on. |
| Button | "On to hole 2" (primary, full width, 48 px). |

Rules:

- It opens when `view.holes.length` is greater than the number of holes this phone has already dismissed for
  this match, and nothing is playing. If several are unseen, only the newest shows, plus the running totals.
- "Dismissed" is a per-device preference: `getPref` / `setPref` from `@/core/prefs`, key
  `table-golf.holes-seen`, value `{ [matchId]: number }`, keeping the 20 most recently written matches. In solo
  the count is in memory only and starts at the holes already finished when the screen mounted.
- While it is open the table behind it stays on the finished hole and taps on the table do nothing.
- Dismissing it runs the deal animation for the new hole (8), then shows the current position.
- If batches arrive while it is open (your partner has already turned up two), the View applies them without
  animation and calls `onPlayed()` at once. Dismissing the card deals and then shows the current position.
- The final hole has no hole card; the shell's result card takes over, with one line per hole.
- It traps focus, and Escape or the back gesture dismisses it.

### 3.6 Playback

The View keeps `shown: GolfState`, starting from `view`. For each batch it runs the events through
`stepView(shown, event)` (a pure reducer in `rules.ts`), animating each, and calls `setShown`, `release()` and
`onPlayed()` together at the end. When `playing` is null and nothing is running, `shown = view`; an undo
cross-fades in 150 ms. The hole's end is played from the events, because by then `view` after the commit is
already the next hole.

Time budget at speed 1: the finishing commit has at most seven events (`toss`, `flip`, `sunset`, `reveal`,
`reveal`, `score`, `deal`), and the shell's watchdog allows `1500 + 350 × events`. Turning the remaining cards
is staggered at 70 ms, `score` takes 500 ms, and `deal` takes 0 ms in playback, so the worst case is about 2.4 s.

### 3.7 States

| State | What the View shows |
|---|---|
| My turn-up | My six pulse. Caption "Turn up any two of your cards." |
| I'm done, partner isn't | My two are up. Status from the shell: "Yours is in. Sam's is still to come." |
| My go | Piles glow. |
| I left mid-turn | The held card is waiting over the stock, exactly as left. |
| Partner's go | No glow; partner's grid outlined. |
| Offline hold | The proposal stays drawn; shell banner. |
| Finished | Both grids face up with brackets. Strip: "Hole 3: 5 to 1". |
| Called off or shelved | Non-interactive. Do not assume `view.over` is set: read `session.outcome` and `phase`. |

### 3.8 Flows

**A. Async.** Sam and Robin each turn up two whenever they look in. Sam starts: draws, gets a 6, puts it on a
face-down card, and the 7 underneath goes to the pile. Robin gets one nudge, "Your turn in Golf". Robin's
Catch-up plays a card back lifting, then landing as the 6, then the 7 sliding to the pile. Robin plays.

**B. The end of a hole.** Sam turns the sixth card; Robin gets the banner. Robin's last turn ends the hole:
everything flips, the hole card appears, Robin taps "On to hole 2" and turns up two in the same visit. Sam later
watches the finish, reads the same hole card, turns up two and leads hole 2, all in one visit.

**C. Live.** Same match. Moves arrive within about a second. A card back hovers while the other decides.

**D. Solo.** My turn, a short beat, the Tide's draw and its choice. Works in airplane mode.

---

## 4. Rules and mechanics

### 4.1 Setup of a hole

- Deck: `freshDeck()` (52), or `freshDeck({ jokers: true })` (54). A fresh full deck is shuffled for every hole.
- Cells are numbered row by row: `0 1 2` on top, `3 4 5` below. **Columns** are `{0,3}`, `{1,4}`, `{2,5}`.
- The deal for hole `h` (1-based): `deal(fork(root, 'hole-' + h), deck, [6, 6])`. `hands[0]` is **always seat
  0**, whoever starts; the k-th card dealt to a seat goes to cell k.
- `drawTop(stock)` gives the first pile card. The stock then holds 39 cards (41 with jokers).
- All twelve grid cards start face down.

`root` is the cursor handed to `setup`. It never advances: each hole uses its own fork, so a hole's cards do not
depend on how earlier holes were played.

### 4.2 Turn-up

Both seats, in any order, turn up exactly two different cells of their own grid in one move. `toMove` is
`'both'` until one has done it, then the other seat, then the hole's `starter`.

### 4.3 A turn

Either:

- **Take the pile:** the top pile card replaces any one of your six (`take`). One commit. A card taken from the
  pile must be placed; it cannot be thrown back.
- **Draw from the stock** (`draw`), one commit, then one of:
  - **Place it** (`swap`): it replaces any one of your six.
  - **Throw it back** (`toss`): it goes on the pile, and you may turn up one of your face-down cards.

In every replacement the new card lies face up and the old card goes face up on the pile, whether or not it was
face down before. Replacing a face-up card is allowed.

### 4.4 Closing and the last turn

- When a turn leaves all six of a seat's cards face up, and nobody has closed yet, that seat **closes**.
- The other seat then has exactly **one** full turn. A take, or a draw plus its placement or throw-back.
- In the last turn a throw-back turns nothing up (`flip` must be `null`): every card is about to be revealed
  anyway, so the choice would mean nothing.
- After it all cards turn up and both grids are scored. Turning a sixth card in the last turn has no extra
  effect. The closer plays no further turn.

### 4.5 Scoring

| Card | Strokes |
|---|---|
| Ace | 1 |
| Two | −2 |
| Three to ten | face value |
| Jack, queen | 10 |
| King | 0 |
| Joker | −2 |

- **Two cards of the same rank in one column make that column 0**, replacing their own values.
- That includes a pair of twos: two twos in a column are worth 0, not −4. Two twos in *different* columns keep
  their −2 each. This is the game's one trap, and the rules page and the strip both show it.
- Jokers have no rank. Two in a column do not match and score −4.
- Pairs side by side, or in different columns, count for nothing special.
- A hole's score is the sum of the three columns: from −6 (three twos over three kings) to 60, or down to −10
  with jokers. Nothing is clamped.

`cardStrokes(c)`, `columnStrokes(a, b)`, `gridStrokes(cells)` and `showing(cells, up)` are exported from
`rules.ts` and are the only place scoring lives. `showing` counts face-up cards only; a column with one card up
counts that card.

### 4.6 Sunset

A hole cannot run forever: at most **36 turns** in total, 18 each.

- If turn 36 ends and nobody has closed (including on turn 36), the sun sets: all cards turn up and are scored.
- If turn 36 itself closes the hole, the other seat still gets the last turn (turn 37).

At most 37 cards can leave a stock of 39, so **the stock never runs out and there is no reshuffle rule**. The
longest hole between two Tides was 28 turns *(sim, about 10,000 holes)*, so most couples will rarely see it. It
appears in the strip only from six turns out, and in one sentence of the rules.

### 4.7 Match score and outcome

- A match is `rules.holes` holes. The match total is the sum of a seat's holes plus its Head Start.
- `scores(s)` = match total so far **plus** `showing` for the current hole. After the last hole it is the final
  total. **Lower is better.**
- Lowest total wins: `{ kind: 'win', winner, reason: 'fewest', margin, value: <winner's total> }`.
- Equal totals: `{ kind: 'draw', reason: 'level' }`. About 2 % of three-hole matches *(sim)*. No tie-break.

### 4.8 Who leads

Hole 1: `ctx.firstSeat`. Every later hole: the seat that did not play the last turn of the hole before, which is
normally the closer. This lets one visit finish a hole and set up the next, saving a round trip each time.
Leading is a small edge: the leader wins about 53 % of holes against 43 %, with 4 % level, and the seat that
starts a three-hole match wins about 52 % of matches *(sim, Swell against itself)*. Loser-starts covers the rest.

### 4.9 Types

```ts
import type { SeedCursor, Seat, TableEvent } from '@/kits/table-core-kit';
import type { CardId } from '@/kits/table-cards-kit';

export interface GolfRules {
  holes: 1 | 3 | 9;
  jokers: boolean;
  mustFlip: boolean;
  closersRisk: boolean;
}

export type GolfMove =
  | { t: 'up'; cells: [number, number] }        // ascending
  | { t: 'draw' }
  | { t: 'take'; cell: number }
  | { t: 'swap'; cell: number }
  | { t: 'toss'; flip: number | null };

export interface HoleRecord {
  strokes: [number, number];                    // after closer's risk
  grids: [CardId[], CardId[]];
  closer: Seat | null;                          // null = sunset
  starter: Seat;
  turns: number;
  risk: Seat | null;                            // seat that took the +5
}

export interface GolfState {
  rules: GolfRules;
  root: SeedCursor;                             // { seed, n: 0 }, never advanced
  bonus: [number, number];                      // Head Start
  holes: HoleRecord[];                          // finished holes
  hole: number;                                 // current hole, 1-based; stays at the last one when over
  starter: Seat;
  turn: Seat;                                   // meaningful once both have turned up
  grids: [CardId[], CardId[]];                  // 6 each
  up: [boolean[], boolean[]];
  stock: CardId[];                              // top = last
  pile: CardId[];                               // top = last; every card in it is public
  held: CardId | null;                          // drawn by `turn`, not yet placed
  closer: Seat | null;
  turns: number;                                // completed turns this hole
  over: boolean;
}

export type GolfEvent = TableEvent & (
  | { t: 'up'; seat: Seat; cells: [number, number]; cards: [CardId, CardId] }
  | { t: 'draw'; seat: Seat; secret?: { card: CardId } }
  | { t: 'swap'; seat: Seat; cell: number; card: CardId; out: CardId; from: 'stock' | 'pile';
      wasDown: boolean; pair: boolean }
  | { t: 'toss'; seat: Seat; card: CardId }
  | { t: 'flip'; seat: Seat; cell: number; card: CardId; pair: boolean }
  | { t: 'close'; seat: Seat }
  | { t: 'sunset' }
  | { t: 'reveal'; seat: Seat; cells: number[]; cards: CardId[] }
  | { t: 'score'; hole: number; strokes: [number, number]; totals: [number, number]; risk: Seat | null }
  | { t: 'deal'; hole: number; starter: Seat; first: CardId });
```

State is under 1 KB for three holes and about 1.5 KB for nine. `version: 1`.

### 4.10 Rules a couple can change

| Key | Kind | Default | Label | Help |
|---|---|---|---|---|
| `holes` | choice 1 / 3 / 9 | 3 | "Holes" | "Totals add up. Nine is a long evening, or a long month." |
| `jokers` | toggle | off | "Jokers in the deck" | "Two of them, worth two under. They never match, not even each other." |
| `mustFlip` | toggle | off | "Always turn one up" | "Throw back a drawn card and you must turn up one of your own. Quicker holes." |
| `closersRisk` | toggle | off | "Closer's risk" | "Close a hole without strictly the lowest score and it costs five extra." |

- `mustFlip`: `toss` with `flip: null` is illegal except in the last turn.
- `closersRisk`: after scoring, if there is a closer and the closer's strokes are **greater than or equal to**
  the other's, add 5 to the closer. Never applies at sunset.

### 4.11 The engine (`rules.ts`)

| Member | Behaviour |
|---|---|
| `id`, `version` | `'table-golf'`, `1` |
| `setup(rules, seed, ctx)` | `root = { seed: seed.seed, n: 0 }`; `bonus = [0, 0]`, with −5 for `ctx.headStart.forSeat` when `optionId === 'five-under'`; deal hole 1 with `starter = ctx.firstSeat`. |
| `toMove(s)` | `null` if over; `'both'` if neither has turned up; the seat that has not, if one has; else `turn`. "Has turned up" = any cell of that grid is up. |
| `legalMoves(s, seat)` | Turn-up: 15 pairs in ascending order. Otherwise, with nothing held: `draw`, then `take` 0–5. With a card held: `swap` 0–5, then `toss null` (unless `mustFlip` and not the last turn), then `toss` for each face-down cell (none in the last turn). `[]` when the seat may not act. |
| `apply` | 4.12. Copies; never mutates. |
| `outcome`, `scores` | 4.7 |
| `viewFor(s, viewer)` | If over: `s`. Otherwise every face-down cell in **both** grids is `HIDDEN`, the whole stock is `HIDDEN`, and `held` is `HIDDEN` unless `viewer === turn`. `null` stays `null`. Counts stay. You never see your own face-down cards. |
| `reveals(s, m)` | `true` for `up`, `draw`, a `toss` with a flip, a `take` or `swap` onto a face-down cell, and any move that ends the hole (the last turn, or turn 36 with nobody closing). Uses only `up`, `closer` and `turns`, so it gives the same answer on a masked view. |
| `eventFor` | Not defined: only `draw.secret` is private and core strips it. |
| `forced` | Not defined: there is always a choice. |
| `explainIllegal`, `describe`, `encode`, `decode` | 4.14 |

`legalMoves(viewFor(s, seat), seat)` equals `legalMoves(s, seat)`: legality never depends on a hidden card.

### 4.12 `apply`, step by step

**`up`**: set both flags; emit `up`. If this completes the phase, `turn` is already `starter`.

**`draw`**: move the top of the stock to `held`; emit `draw` with `secret: { card }`. The turn is not over.

**`take` / `swap`**: `card` = the top of the pile, or `held`. `out` = the card in the cell. Put `card` in the
cell, set it up, push `out` on the pile, clear `held`; emit `swap` with `wasDown` (its flag before) and `pair`
(the column is now two face-up cards of one rank). Then end the turn.

**`toss`**: push `held` on the pile, clear it, emit `toss`. If `flip` is a cell, set it up and emit `flip`. Then
end the turn.

**End of turn**, in this order:

1. `turns += 1`.
2. If `closer !== null`, the hole is over.
3. Else if all six of the mover's cards are up: `closer = mover`, emit `close`. The hole goes on for one turn.
4. Else if `turns >= 36`: emit `sunset`; the hole is over.
5. If the hole is not over: `turn` = the other seat. Done.

**End of hole:** for seat 0 then seat 1, if any cells are face down, emit `reveal` with those cells and cards.
Score both grids, apply closer's risk, push the `HoleRecord`, emit `score` with the new match totals. If that was
the last hole: `over = true`, every flag up, `held = null`. Otherwise deal hole `h + 1` with
`starter = turn = other(mover)`, reset `up`, `closer`, `turns` and `held`, and emit `deal`.

A hole takes at most `2 + 37 × 2 = 76` commits, so `maxCommits = 76 × rules.holes`.

Illegal moves throw `IllegalMoveError` with the matching sentence from 6.5.

### 4.13 The Tide

`ruleBased` with a **scored list**, so the kit's slips, noise and thinking beat apply. 100 units = 5 strokes
(`score = strokes × 20`). It sees only `viewFor(state, seat)`. All of it is arithmetic; a decision takes a few
milliseconds.

**Unseen cards.** Swell and Surge count, for each rank, the cards not visible to them: the full deck minus the
whole pile, every face-up grid card and their own held card. Ripple does not count: it always assumes a fresh
deck. `mu` = the average strokes of an unseen card (5.46 for a fresh deck), `N` = how many are unseen.

**Expected strokes of a grid**, `E(cells, up, L, cap, w)`, where `L` is roughly how many turns are left, `cap`
limits what an unknown card is feared to cost (it can still be replaced), and `w` weighs the hope of a match:

```
m = min(mu, cap)
hope(card) = joker ? 0 : 1 − (1 − min(1, 1.6 × unseen[rank] / N)) ^ L
column, both known, same rank:   0
column, both known, x = a + b:   x − w × max(0, x) × max(hope(a), hope(b))
column, one known, x = a + m:    x − w × max(0, x) × hope(a)
column, both unknown:            2 × m
```

Constants: `cap = 4.8` (no cap in the last turn); `w = 0.6` for Swell and Surge, 0 for Ripple.
`L0 = clamp(1.6 × faceDown + 1, 1, 6)`, or 0 in the last turn. `base = E(now, L0)`.

**Value of a resulting grid** (in strokes, higher is better):

- `V = base − E(after, max(0, L0 − 1))`, plus **0.8** for progress if a face-down card was turned (not in the
  last turn).
- If the move closes, Swell and Surge use `V = base − gridStrokes(after)` instead, without the 0.8. Surge adds
  `clamp(0.5 × (oppE − 1 − gridStrokes(after)), −4, 4)`, where `oppE = E(partner's grid, L = 2, cap 4.8, w 0.3)`:
  close when ahead, wait when behind.

**Moves:**

| Move | Score in strokes |
|---|---|
| `up` | 0, or −10 for two cells in one column (two columns give more to work with) |
| `take c`, `swap c` | `V(after) + feed(out)`; `feed` is 0 when `out` is still hidden |
| `toss null` | `−0.1 + feed(held)` (0 instead of −0.1 in the last turn) |
| `toss f` | the average of `V` over every unseen rank for that cell, weighted by count, `+ feed(held)` |
| `draw` | the average over every unseen rank of the best legal follow-up with that card |

`feed(card)` (Surge only, not in the last turn): `−0.35 × max(0, gain − 2)`, where `gain` is the most the card
could lower the partner's `E` (L = 1, w = 0) by replacing any of their cells. Surge does not hand you the match
you are waiting for.

**Levels:**

```ts
levels: tuneLevels({
  ripple: { blunderRate: 0.20, blunderSpan: BLUNDER_ANY, evalNoise: 45 },
  swell:  { blunderRate: 0.10, blunderSpan: 60,          evalNoise: 25 },
  surge:  { blunderRate: 0.02, blunderSpan: 30,          evalNoise: 6 },
})
```

Measured over three-hole matches *(sim)*:

| Pairing | Matches | Wins | Average strokes a hole |
|---|---|---|---|
| Swell v Ripple | 600 | 87 % to 12 % | 6.3 to 13.0 |
| Surge v Swell | 600 | 72 % to 27 % | 6.1 to 9.2 |
| Surge v Ripple | 500 | 94 % to 5 % | 6.9 to 15.8 |

`disclosures`: Ripple "Ripple doesn't keep track of which cards have gone."; Surge "Surge counts the cards you
can both see, and minds what it leaves on the pile."

### 4.14 Text codes and log lines

`encode`: `up` → `u` + both digits (`u14`); `draw` → `d`; `take` → `t` + cell; `swap` → `s` + cell; `toss` → `x`
or `x` + cell. `decode` accepts exactly those and throws on anything else. No code carries a card, so nothing
hidden reaches a turn document.

`describe(e, names)`, with `N` the seat's name and cards written by `cardName`:

| Event | Line |
|---|---|
| `up` | "N turned up the {card} and the {card}." |
| `draw` | "N drew a card." With `secret` present: "N drew the {card}." |
| `swap`, from stock | "N placed the {card} and let go of the {out}." |
| `swap`, from pile | "N took the {card} from the pile and let go of the {out}." |
| either, with `pair` | the same plus " That's a matching column." |
| `toss` | "N threw back the {card}." |
| `flip` | "N turned up the {card}." plus the matching-column sentence when `pair` |
| `close` | "N closed the hole. One last turn for {other}." |
| `sunset` | "The sun set on this hole. Cards up." |
| `reveal` | "N's last cards: {cards}." |
| `score` | "Hole {h}: {name0} {a}, {name1} {b}." plus " Closer's risk: five more for {name}." |
| `deal` | "Hole {h}. {starter} leads once you've both turned up two." |

---

## 5. Data model

**This module owns no collections.** Core stores everything, under this game's id:

| Collection | Visibility | Contents |
|---|---|---|
| `table-golf.matches/{matchId}` | shared, state sealed | Match-kit envelope, core's `table` payload, `game: Sealed<GolfState>` |
| `table-golf.turns/{matchId}.{nnnn}` | shared | One per commit: the encoded move, no hidden card |
| `table-golf.solo/{memberId}.main` | private to its author | Solo state |

Core's own index, rules, comfort and results collections apply as usual. The state is `GolfState` (4.9), the
moves `GolfMove`, and the write path core's compare-and-set batch (2.2). Realtime: core's presence only.

Per device, not synced: `table-golf.holes-seen` in `@/core/prefs` (3.5).

Fair Shake: from the revealed seed anyone can re-deal every hole with
`deal(fork({ seed, n: 0 }, 'hole-' + h), deck, [6, 6])` and replay the moves to the same totals.

---

## 6. Content needed

All in `content.ts`, plain data. About 90 strings. Tone: Overview §8. Text in quotes is final unless marked
"builder writes".

### 6.1 Rules pages (six; bodies at most 320 characters)

| # | Title | Body | Demo |
|---|---|---|---|
| 1 | Six in the sand | "You each get six cards, face down, three across and two deep. Nobody knows what they are, not even you. Turn up any two to begin. **Fewest strokes wins.**" | two cards of a small grid flip, loop |
| 2 | Your turn | "• **Take the pile card** and swap it for any of your six.\n• Or **draw**. Then swap the card in, or throw it back and turn up one of yours if you like.\nThe card you replace goes on the pile, face up." | a draw, then a swap, loop |
| 3 | How scoring works | "Aces are 1. Threes to tens count as they look. Jacks and queens are 10. **Kings are 0** and **twos are −2**. Add up all six cards. A matched column adds nothing." | seven cards with their strokes under them |
| 4 | Matching columns | "Two of the same rank, one above the other, wash each other out: the column is 0. Lovely with queens. Less lovely with twos, which were worth −4 and are now worth nothing. Keep twos apart." | queens match and clear; then two twos |
| 5 | The last turn | "Turn up your sixth card and you close the hole. The other one gets exactly one more turn, then everything is turned over and counted. If nobody closes in eighteen turns each, the sun sets and you count anyway." | the last card flips, the banner appears |
| 6 | Holes and who leads | "A match is three holes unless you choose otherwise, and the totals add up. Whoever didn't play the last turn leads the next hole. Level at the end is a draw, and a good excuse for another." | a two-column card with three rows |

The shell adds the honour line and the Tide line to the last page.

### 6.2 Strip and coach lines

Strip copy is in 3.3 and 3.4. Coach lines go to the shell as `def.coach = coachLine`. The shell shows one when I hesitate for
six seconds, once per position and at most three times a match, so `coachLine` keeps no counters:

1. "Turn up two in different columns. It gives you more to work with." (turn-up)
2. "The {card} on the pile would match your column. That's a zero." (the pile's rank equals a face-up card whose
   column partner is not already matched)
3. "An unknown card is worth about five and a half on average. A six is no treasure." (first draw)
4. "A pair of queens beats a lone king and a three."
5. "{partner} is showing {n} with {k} cards still down. Close if you like your chances."
6. "Whatever you let go of, {partner} may pick up."
7. Builder writes two more in this voice: one about twos in one column, one about closing early.

`coachLine(view, me)` is pure and looks only at face-up cards and my own held card. First match: 1 in the turn-up; 2 while
nothing is held and its condition is true; 5 when I have one card down and `showing` less than my partner; 3 in my first turn of a hole;
otherwise one of 4, 6, 7 and 8 by `view.turns % 4`.

### 6.3 Presets, Head Start, manifest, catalog

| id | kind | Title | Blurb | Rules |
|---|---|---|---|---|
| `classic` | classic | "Classic" | "Three holes. Totals add up, fewest wins." | `{}` |
| `quick` | quick | "Single hole" | "One hole, a dozen or so turns. Best when you're far apart." | `{ holes: 1 }` |
| `full-nine` | twist | "Full nine" | "Nine holes. A long game to keep going between you." | `{ holes: 9 }` |
| `jokers` | twist | "Jokers" | "Two jokers in the deck, each worth two under." | `{ jokers: true }` |

- Head Start: `{ id: 'five-under', label: 'Starts five strokes under', apply: () => ({}) }`.
- `feature.ts`: title "Golf", tagline "Six hidden cards. Fewest strokes wins.", icon "🏖️",
  keywords `['golf', 'cards', 'six', 'low', 'strokes', 'hidden']`, `shelf: 'cards'`,
  `models: ['versus', 'async-turns']`, `soloPlay: 'full'`, `offlineSolo: true`.
- Catalog text for core: blurb "Swap mystery cards for better ones. Matching columns vanish."

### 6.4 Hole card lines (about 24; two to four per case)

First matching case, from the final grids and strokes. Names are used, never "you". Within a case with `n` lines, both phones
pick the same one with `nextInt(fork(view.root, 'line-' + hole), n)` (the core kit exports no hash).

| Case | Examples |
|---|---|
| Someone has three matched columns | "Three matching columns. {name}'s sand is spotless." |
| Someone finished below 0 | "{name} finished below sea level." |
| Someone finished on 0 | "Dead calm. {name} lands exactly at sea level." |
| Level | "Level. The tide couldn't choose." |
| The closer had more strokes | "{closer} closed, {other} had an answer." |
| Decided by 1 | "One stroke in it." |
| Both over 20 | "Rough water for everyone. Fresh cards coming." |
| Sunset | "The sun set before anyone closed." |
| Otherwise | "{name} takes the hole.", "That one goes to {name}." |

The builder writes the rest in the same voice: about the cards and the water, never about someone playing badly.

### 6.5 Why-not lines

- "You've turned up your two. Waiting on {partner} now."
- "Pick two different cards."
- "Draw a card or take the pile first."
- "You've already drawn. Place it, or throw it back."
- "A card from the pile has to be placed."
- "That one's already up."
- "House rule: throw one back, turn one up."
- "Last turn: just throw it back. Everything's about to be turned over."

### 6.6 Feats and luck headlines

Feats are in 7.4. Luck headlines (used by `luck`, 7.5): "The stock was kind to {name}.",
"{name} drew the heavy cards and carried them well.", "The deck played fair tonight."

---

## 7. Rewards, notifications, feed, stats

The module calls no platform service. `scoreLines`, `feats` and `luck` are its only inputs to core's pipeline.

### 7.1 Rewards (weight 2, core's formula)

| Event | Each partner | Couple |
|---|---|---|
| Partner match finished, any result, both at or past the commit floor | 8 Shells | 10 Bond XP |
| First finished partner match of Golf (Table Passport) | 10 Shells | 1 Pearl, 20 Bond XP |
| Solo game finished | 1 Shell, at most 5 a day across the table | none |

The winner earns nothing extra. Full nine pays the same as Classic: length is its own reward, and core has no
per-preset weight.

**Request to core (catalog row):** change Golf's `minCommitsEach` from 6 to **5**. The shortest possible complete
hole is one turn-up and four takes each, 5 commits a seat, so a floor of 6 would leave a real Single hole
unpaid. Five still blocks an instant "Call it".

### 7.2 Notifications

Core's "Your turn in Golf", once per seat flip, body "Sam made a move · 17 – 9". While both still have to turn
up, a commit by one nudges the other once. Nothing is sent for draws, holes ending or reactions.

### 7.3 Feed

Core's line when a partner match finishes ("finished Golf — this one goes to Sam, 12 – 19") plus the first
feed-worthy feat. Never for solo, called-off matches or single holes within a match.

### 7.4 Feats (`featsOf(final)`, pure; in this order)

| id | When | Line | Feed |
|---|---|---|---|
| `spotless` | a grid with three matched columns | "Three matching columns in one hole" | yes |
| `below-sea-level` | a hole under 0 strokes | "Finished a hole below sea level ({n})" | yes |
| `sea-level` | a hole on exactly 0, not `spotless` | "A hole at sea level" | yes |
| `calm-match` | a match of 3 or more holes totalling 9 or fewer without a Head Start | "{n} strokes over {holes} holes" | yes |
| `last-word` | the last turn turned a losing hole into a winning one | "Answered on the last turn" | no |
| `one-stroke` | match won by 1 | "By a single stroke" | no |

One entry per id and seat; for a repeated feat keep the lowest hole. `last-word` compares the replying seat's
`showing` before its last turn, from the turn records, with the closer's final strokes; skip it if the records
are not available.

About 18 % of holes between two Swells end at zero or below *(sim)*, so `sea-level` is a regular small joy and
`spotless` a rare one.

### 7.5 Score lines and luck

- `scoreLines`: "Hole 1" `[5, 1]` and so on, "Hole 2 (closer's risk)" when it applied, and "Head Start"
  `[-5, 0]` when set. The shell adds the totals row.
- `luck(turns, final, names)`: over all cards drawn from the stock (each `swap` with `from: 'stock'`, and each `toss`):
  "Cards drawn" as counts, "Average drawn" to one decimal, expected "5.5" ("5.2" with jokers), and
  "Kings, twos and jokers" as counts. Headline by the gap in averages: 1.0 or more, the first line in 6.6 for the
  lower seat; under 1.0, "The deck played fair tonight."; the second line when the higher-average seat won.
  `null` if either drew fewer than four.

### 7.6 Stats

Recorded by core: played, wins, draws, head-to-head, Head Start games apart, solo by level. **Request to core:**
Golf's score is better when lower. Either pass `best: 'low'` with `mode` set to the preset id so totals of
different lengths never mix, or record no score for this game. Until then, no screen may show a Golf "best".

---

## 8. Juice and delight

Everything through `useCardAnimator`, `cardSfx` and `@/core/fx`, scaled by the comfort speed.

| Moment | Motion | Sound and haptic |
|---|---|---|
| New hole | 12 cards dealt face down in turn (`dealAnims`, staggered 70 ms, `faceUp: false`), then the first pile card flips | quiet slides |
| Turn-up | Both cards flip, 120 ms apart | `flip`; light tap |
| Draw | Card leaves the stock, flips on the way (mine) or stays a back (theirs), settles raised over the stock | `slide` |
| Swap | New card flies to the cell; the old one flips if it was down and slides to the pile | `place`, then a lower `place` |
| **Matching column** | The two cards lean toward each other, a small wave runs down the column, the bracket draws itself, and the showing total counts down to its new value | `match`; medium haptic for the owner. This is the signature moment: 600 ms, never skipped except by speed "off". |
| A pair of twos | The same wave, then the strip shows "−4 becomes 0. Oh well." once per match | `match`, lower |
| A two or king turned up | A small glint | `pop` |
| Closing | The outline moves to the other grid; the banner washes in from the side | a shell chime; `haptics.medium()` for the one who still plays |
| Hole ends | Remaining cards flip in a stagger, matched columns dim, both totals count up from 0 in 500 ms | flips, then `success` |
| Match ends | The shell's result card and celebration | shell |

Otters: the shell's turn bar shows both. This module needs no new art. The table uses semantic surfaces with a
faint sand grain; there is no green baize and no flag.

Reduced motion: cards fade in place, brackets and totals change at once, the banner appears without sliding.

**What keeps it fresh.** The couple's own reading of each other (who closes early, who hoards queens), feats that
name rare holes, four rule sets, and hole cards that never say the same thing twice in a row.

---

## 9. Accessibility and settings

- **Never colour alone.** Suits follow the cards kit's four-colour and large-index options. Matched columns have
  a bracket, the last turn has text and an outline, selected cells have a ring and a raised position.
- **Names.** Cells: "Your cards. Row 1, column 2: 5 of diamonds, 5 strokes", "…: face down",
  "…: queen of hearts, matched, 0 strokes". Stock: "Draw from the stock, 27 cards. This can't be undone." Pile:
  "Pile, 9 of diamonds. Take it" or "Throw back the 6 of hearts". Selected cells use `aria-pressed`.
- **Keyboard.** Tab order: stock, pile, strip buttons, my grid (arrow keys move within it), the shell's bar.
  Everything works without the tap-again shortcut.
- **Spoken log.** `describe` lines go to the shell's polite live region. The strip is `aria-live="polite"`; the
  last-turn banner is announced once.
- **Targets.** My cells are at least 51 × 72 px, piles 62 × 87, strip buttons 44 px high.
- **200 % text.** The strip may wrap to two lines and my grid shrinks to its 72 px minimum. Labels under the
  piles are dropped before anything overlaps; their accessible names stay.
- **Settings.** `def.comfort = { cards: CARD_OPTIONS }` shows the card toggles. There are no game-specific settings.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs table-golf` passes: types, unit tests in 11.3, all four fuzz runs.
2. Traces G1 to G3 (11.3) reproduce every listed card, score, closer and next starter.
3. A column of two equal ranks scores 0, including two twos; twos in different columns score −2 each; two jokers
   in a column score −4.
4. A seat's sixth face-up card gives the other seat exactly one turn, after which the hole is scored. The closer
   gets no further turn, and a throw-back in the last turn offers no flip.
5. `viewFor` hides all face-down cards from **both** seats, including their owner, the whole stock, and the
   partner's drawn card. No turn document and no `describe` line shown to the partner names a card that is not
   face up.
6. A draw cannot be undone, and reloading right after it shows the same card still held.
7. Moving a card onto a face-down cell, turning a card, and any move that ends a hole need an explicit confirm
   and show "Can't be taken back". Replacing a face-up card async is previewed and can be undone until the
   partner has seen it.
8. **Two phones.** Sam starts a Single hole while Robin's app is closed. Both turn up two, in either order and
   also at the same moment, without an error on either phone. They play on: each turn sends one nudge at most;
   Robin's Catch-up shows Sam's draw as a card back and then the card landing. One of them closes; the other sees
   the last-turn banner. After that turn both phones show the same result card, totals and winner; each partner
   gets 8 Shells once; one feed line is posted.
9. In a three-hole match the hole card appears once per phone after holes 1 and 2, survives a reload if not yet
   dismissed, never returns once dismissed, and does not block the partner's next moves.
10. The seat that did not play the last turn leads the next hole.
11. After 36 turns with nobody closed the hole is scored; the stock is never empty at any point in any fuzz run.
12. A Head Start of five shows −5 from the first screen, in the running total and on the result card.
13. The lower total wins everywhere: headline, laurel, head-to-head, feed line. Equal totals are a draw.
14. Solo works in airplane mode at all three levels. The Tide never plays an illegal move, and over 200 matches
    each Surge beats Swell at least 60 % of the time and Swell beats Ripple at least 75 %.
15. At 360 × 640, in both themes, both grids, both piles, the strip and the bar are visible with no scrolling;
    with a 328 px View area my cards are still at least 51 px wide.
16. With reduced motion nothing flies; with speed "off" a whole Tide turn resolves without animation.
17. The whole game can be played with a keyboard and a screen reader, and every action is announced once.
18. Offline during a partner match: a proposed move is held and sent on reconnect; a held draw shows no card.
19. A called-off or shelved match renders without errors while `view.over` is false.
20. The module writes no documents, calls no platform service except `prefs` and `fx`, and imports only
    `@/core/*`, its four kits and its own files. No commercial game's name or look appears anywhere.

---

## 11. Build notes

### 11.1 Size and files

About 950 lines plus 350 of tests. One engineer, one focused session, given working kits.

```
src/features/table-golf/
  feature.ts      manifest                                                              ~18
  App.tsx         <TableGameScreen def={def} />                                          ~5
  def.ts          wiring only                                                           ~70
  rules.ts        types, scoring, engine, stepView, featsOf, luckOf, scoreLines        ~330
  rules.test.ts   traces, scoring table, edge cases, fuzz                              ~260
  bot.ts          E, V, feed, move scores, level tuning, botSpec                       ~170
  bot.test.ts                                                                           ~90
  bot.worker.ts   serveBot(botSpec)                                                      ~3
  View.tsx        layout, Pick state, strip, playback                                  ~260
  HoleCard.tsx    the between-hole panel and its seen counter                           ~90
  content.ts      all copy                                                             ~130
  demos.tsx       five small rules demos                                                ~90
  e2e.play.mjs    two-phone scenario                                                    ~90
  README.md
```

Build order: `rules.ts` with its tests, `bot.ts`, `def.ts` with a plain View, then the strip, playback, hole card
and demos.

### 11.2 `def.ts` essentials

```ts
export const def: TableGameDef<GolfState, GolfMove, GolfEvent, GolfRules> = {
  game, ruleSpecs: RULE_SPECS, presets: PRESETS,
  headStarts: [{ id: 'five-under', label: HEAD_START_LABEL, apply: () => ({}) }],
  rulesPages: PAGES, View,
  bot: {
    connect: () => connectBot(
      () => new Worker(new URL('./bot.worker.ts', import.meta.url), { type: 'module' }), botSpec),
    levels: ['ripple', 'swell', 'surge'],
    card: (level) => levelCard(botSpec, level), lines: TIDE_LINES,
  },
  scoreLines, luck: luckOf, feats: featsOf, coach: coachLine,
  layout: { flipForSeat1: false, multiStep: false, cellPx: 72, primaryLabel: 'Play', minViewPx: 328, ownSounds: true,
            bothStatus: 'Turn up two. {name} can too.' },
  comfort: { cards: CARD_OPTIONS },
};
```

### 11.3 Unit tests

**Golden traces.** Rules classic, `firstSeat: 0`. Cards are `cardCode`s, cells 0 to 5. Produced by a reference
implementation of core's seed stream (which matched core's own `shuffled` vector) and of section 4. If a trace
fails at the deal, check the fork label (`hole-1`), the deck order (`freshDeck()` = 0…51) and that seat 0 is dealt
first, before suspecting the rules.

**G1**, seed `golf-gold-25`. Closer beaten, two matched columns.

- Seat 0: `7D 5D QH TH 4C TC`. Seat 1: `KD 8C 8H 2H KH 9D`. Pile `9C`. Next off the stock: `6H 6S 8D AH 2S 4D`.
- Moves: `0:u12 1:u34 0:d 0:s0 1:d 1:s5 0:d 0:s2 1:d 1:s5 0:t3 1:d 1:s2 0:t5 1:d 1:x 0:d 0:s4 1:t1`
- `showing` after `0:s2`: 19 and 4. After `0:t3` (sixes match): 13. After `0:t5` (eights match): 5.
- `0:s4` closes. End: `6H 5D 8D 6S KS 8H` = **5**, `KD 4C 2S 2H KH AH` = **1**; closer 0, 10 turns.
- Hole 2 is led by seat 0: `2C TH JH 5D 7D JS`, `4H AC 6D QD AD 7S`, pile `TD`.
- With `closersRisk`: 10 and 1.

**G2**, seed `golf-gold-7`. A level hole.

- Seat 0: `AS 9H 4D 4C 9S 5S`. Seat 1: `6S 3C 3D JD 6C 2D`. Pile `5C`.
- Moves: `0:u03 1:u15 0:d 0:x2 1:d 1:x3 0:t1 1:d 1:s3 0:d 0:s5 1:d 1:s4 0:d 0:s1 1:t0 0:d 0:s4 1:d 1:s2`
- End: `AS KS 4D 4C AH AC` = **11**, `5D 3C 4S KH AD 2D` = **11**; closer 0, 10 turns. The aces in cells 0, 4 and
  5 are in three different columns and do not match.
- With `closersRisk`: 16 and 11 (level is not strictly lowest).
- As a Single hole without the risk rule: a draw, reason `level`.

**G3**, seed `golf-gold-28`. A matched column on the last move before closing, and a plain throw-back to finish.

- Seat 0: `9H AD AS 7D 9C JC`. Seat 1: `TS AC 8C 6C 9S 8S`. Pile `4H`.
- Moves: `0:u25 1:u05 0:d 0:s5 1:d 1:s0 0:d 0:s3 1:t3 0:d 0:x1 1:d 1:s1 0:t4 1:d 1:x 0:d 0:s0 1:d 1:x`
- End: `4S AD AS 4D AC KS` = **1**, `7S 5H 8C 7D 9S 8S` = **14**; closer 0. Hole 2: `JH 3C TS AC 5S 4H`,
  `4D 4S 7C AD TH 9C`, pile `TD`.

**G4**, sunset. Seed `golf-gold-25`, both `u01`, then 36 turns of `d x`. 74 commits, `closer: null`, strokes 46
and 23, seat 0 leads next.
**G5**, closing on turn 36. As G4, but seat 1 throws back with flips `x2 x3 x4 x5` on turns 30, 32, 34 and 36.
Seat 1 closes, seat 0 plays turn 37 (`d x`), 76 commits, same strokes, seat 1 leads next.
**G6**, shortest hole. Seed `golf-gold-28`, Single hole, both `u01`, then seat 0 `t2 t3 t4 t5` alternating with
seat 1 `t0` four times. 10 commits, 5 each; strokes 30 and 26; seat 1 wins by 4.
**G7**, jokers. Seed `golf-jokers-1`: `KC X2 QD 7D 3D 3C`, `7C JD QH AC JH JC`, pile `AS`, stock 41 (`X2` = 53).

**Scoring table** (`gridStrokes`, cells row by row):

| Grid | Strokes | Why |
|---|---|---|
| `QS QH QD QC 5S 5H` | 30 | first column matches (0), then 10 + 5 and 10 + 5; queens side by side do nothing |
| `2S 5H 9D 2H 5C 9S` | 0 | three matched columns |
| `2S 2H KD KS KH 2D` | −6 | no column matches |
| `AS 3H TD KC JC QS` | 34 | tens and court cards do not match each other |
| `X1 4H 4D X2 4S KD` | 0 | two jokers −4, matched fours 0, four and king 4 |

**Also:** `showing` with one card of a column up; `legalMoves` counts (15; 7; 7 plus face-down cells; 7 in the
last turn; 6 plus face-down with `mustFlip`); wrong seat, `swap` without a held card, `draw` with one held, and a
flip of a face-up cell all throw; both orders of the turn-up give the same state; `viewFor` is idempotent and
masks as in 4.11; `reveals` agrees on the full and the masked state; codes round-trip; Head Start; every
`describe` line is non-empty; `stepView` folded over a commit's events up to `score` matches the engine's grids;
`featsOf` on G1 (none for `sea-level`) and on hand-built final states for each feat.

**Fuzz:** `fuzzSelfPlay(game, { games: 300, rules, seed: 'golf-fuzz', maxCommits: 76 * holes, invariant })` for
classic, jokers, and `mustFlip` with `closersRisk`; 100 games for nine holes. Invariant: every card of the deck is
in exactly one place; the stock is not empty; `held` is null in the turn-up; at most 37 turns a hole; no closer
without six cards up. In the reference run random play reached 113 commits over three holes and met sunset in
about 2 % of holes.

**Bot:** at noise 0, takes a pile queen that matches a lone face-up queen; in the last turn picks the move with
the lowest expected total; at noise 0, never throws back a king while it has an unmatched face-up ten-stroke card; the same view with
different hidden cards gives the same move; level order as in checklist item 14.

**`e2e.play.mjs`:** create a Single hole; both turn up cards 1 and 2 at the same moment; then loop: whoever has
the go draws and places on their first face-down card (reading `data-cell` and `data-down` on the cells), with a
check that the other page shows the new face and never showed the held one. Expect the banner once, the result
card on both, equal totals on both. Screenshots: turn-up, held card, proposal, banner, result. Then one solo turn
against Ripple. A three-hole run may stop at the first hole card, dismiss it on one phone and check it remains on
the other.

### 11.4 Kit assumptions and fallbacks

| Assumption | If it does not hold |
|---|---|
| `propose(m, { direct: true })` commits a reveal immediately. | Drop the tap-again shortcut; draws then need Play as well. |
| A `Pile` can carry a glow, a label and a tap while another card is drawn over it. | Draw the held card as a `PlayingCard` in the View, positioned over the stock. |
| `CardGrid` accepts `fit` inside a fixed box and exposes slots for the animator. | Pass the computed numeric width, or lay out six `PlayingCard`s in a CSS grid with the kit's zone attributes. |
| The solo session runs `'both'` phases and asks the bot for its part. | Report it to core; do not special-case it here. |
| Core shows my own move before the write has landed (Shell §4.7) and takes it back if it is lost. | On a draw or a reveal, move the card face down and turn it over once `session.busy` is false. If the watchdog ends the batch first, finish the flip as View state. |
| `ctx.headStart` is `{ forSeat, optionId }`. | Follow core's type. |
| Result copy and laurel come from `outcome.winner`, never from the higher number. | Report it to the shell; the engine's `outcome` is right. |

### 11.5 Risks

- **Low score wins** in a domain where most games count up. Search every place a score is compared (7.6).
- **The end of a hole** packs a reveal, a score and a new deal into one commit. Test it in Catch-up, live, with
  Skip pressed, and with the partner's next batch arriving while the hole card is open.
- **Leaks.** The one private card is `held`. Check the turn documents, the log, the notification and the
  accessible names, not only the picture.
- **Taps per turn.** Draw, choose, confirm is three. If it feels slow in play, the fix is the tap-again shortcut's
  clarity, not removing the confirm on reveals.

### 11.6 v1 and later

**v1:** full hole and match flow, last turn, sunset, all scoring; partner (async and live) and solo at three
levels; hole card; the four presets and four rule specs (they are parameters of one engine); Head Start; feats and
luck; six rules pages; tests, two-phone script.

If time runs short, cut in this order: luck report, rules demos (keep the text), `closersRisk`, `last-word`.

**Later:** one-phone mode when core enables it; a sudden-death extra hole for level matches; four-card (two by
two, peek at two, then cards stay hidden) and nine-card (three by three, three of a kind in a line) layouts, each
as a new `layout` rule with a version bump; a finished-match step-through; a "holes at sea level" lifetime count.

## Changes

Quality pass after the kits were built (rules, state, move codes and traces are unchanged; the deals of G1 to G3 and G7 were
recomputed with the built kits and match):

- Hole card lines are picked with core's `nextInt(fork(...))`, because the kit exports no hash.
- `def.ts`: `coach`, `bot.card`, `bot.lines`, `ownSounds`, `bothStatus`, `CARD_OPTIONS`; `luck` takes `names`.
- 11.4: a drawn or turned card shows its face only once the write has landed.
- Still open with core: a commit floor of 5 and "lower is better" for this game's score (7.1, 7.6).
