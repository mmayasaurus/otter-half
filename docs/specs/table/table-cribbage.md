# Cribbage — `table-cribbage`

Kind: feature · Size: L · Priority: 2 · Depends on: `table-core-kit`, `table-shell-kit`, `table-bot-kit`,
`table-cards-kit`
Route: `/f/table-cribbage` · Folder: `src/features/table-cribbage/` · Domain overview:
`docs/specs/table/_overview.md` (cited as **Overview §n**) · File layout to copy:
`docs/specs/table/table-four-in-a-row.md` §11.2.

Precedence: where this file and a kit's own spec or `docs/PLATFORM.md` disagree on a call name or a prop, the
kit and the platform win. The rules, shapes, numbers and copy here still hold. Section 11.5 lists every kit
assumption with its fallback.

Originality: cribbage is a traditional game and is used under its generic name. All rules text, copy, the peg
display and the counting screen are our own. Do not imitate any existing app's board, artwork or wording.

Sample names: **Sam** (seat 0) and **Robin** (seat 1). **Dealer** owns the crib this deal; the other seat is
the **non-dealer**. Card codes are the cards kit's (`7H`, `TS`, `AD`).

Numbers marked † were measured by running a reference implementation of section 4 while this spec was written
(self-play samples of 700 to 1,200 matches per line, so percentages are good to about ±3 points). Everything in
the test tables of 11.4 is that implementation's exact output.

---

## 1. Summary and fantasy

Two otters, one driftwood peg track, six cards each. You both slip two cards into the crib, a card is turned,
and then you lay cards in turn on a running count that may not pass 31, pegging points for fifteens, pairs and
runs as you go. Then the hands are laid out and counted, and that is where most of the points are. First to 121
wins, on the spot, even in the middle of a hand.

Cribbage suits a couple because it chatters. Something small happens on nearly every card ("fifteen for two",
"well, *thirty-one* for two"), luck keeps the scores close, and there is real skill to grow into. The part
newcomers fear is the arithmetic, so the app does it and **shows its working**: every point in every hand is a
chip you can tap to see which cards made it. When you want the arithmetic back, switch on *Count it yourself*
and spot the points before the otter does.

**First thirty seconds.** Six cards riffle in. Two taps and a button send two cards to the crib. A card turns
over. You lay an eight on Robin's seven, the count rolls to **15**, a bell-like note rings, and your peg hops
two places. You have understood cribbage before reading a rule.

**After a month.** The choice of which two cards to give away never repeats (15 options on every deal, and the
right answer flips with whose crib it is). Couples start to read each other: who always hoards fives, who
always leads low. The head-to-head record, big-hand feats and the count-it-yourself habit give it a long tail,
and a 29 hand remains out there, about once in 216,580 hands.

---

## 2. Modes and two-player model

Versus, turn-based, hidden hands, seeded cards, sealed state (the honour table, Overview §3.5).

| Mode (`TableMode`) | v1 | Partner away |
|---|---|---|
| `partner` — Sam vs Robin on two phones | yes | Async turns. Best live or in short bursts (see below). |
| `solo` — me vs the Tide | yes | Fully offline, three levels, private, never in the feed. |
| `tabletop` — one phone, with the kit's `Curtain` between looks | later: the catalog allows it, but `TABLE_CAPS.tabletop` is false in the first core build | n/a |
| `team` | never: the game has hidden hands | n/a |

There are no clocks. A match can sit for a week, or go on the Back Shelf.

### 2.1 Being honest about async

Cribbage has many small turns. With good play a deal takes about **6.7 hand-overs** between the two of you†
(both seats together), so:

| Preset | Deals† (average, range) | Visits each if you are never online together† | Sitting together |
|---|---|---|---|
| To 61 | 4.7 (3–7) | about 16 | 8–12 min |
| Classic, to 121 | 9.1 (6–13) | about 30 | 15–30 min |

What this design does to keep it moving:

1. **Both crib discards happen in parallel** (`toMove === 'both'`). Whoever opens the app first just does theirs.
2. **"Go" plays itself.** A seat that cannot lay a card has exactly one legal move, so core adds it to the
   partner's commit (Overview §3: forced moves). The go never costs a visit.
3. **Your last card plays itself.** Same mechanism.
4. **The show is not a turn.** The commit that lays the last card counts all three hands, moves the pegs and
   deals the next six cards. Each partner reads the count when they next look, and can discard in that visit.
5. "To 61" is presented as the game for playing in bits (6.1) and is preselected (`defaultPresetId: 'quick'`) until the couple save Our Rules.

About 26 % of all moves are automatic†.

### 2.2 What each partner sees

| Moment | Sam's phone | Robin's phone |
|---|---|---|
| Discards (both to act) | Six cards. Picks two, presses **Lay it down**. Status: "Yours is in. Robin's is still to come." | "Your go. Sam's setting up too." Two face-down cards slide into the crib when Sam's arrive. Never which cards. |
| Second discard lands | The cut card turns over on both phones. A jack moves the dealer's peg 2. | Same, live within about a second, or in Catch-up. |
| Laying cards, together | Card flies up, count rolls, peg hops. | Same card arrives, same sound. |
| Laying cards, apart | Commits and leaves. | One "your turn". On opening, Catch-up replays each card since the last look, then unlocks the hand. |
| End of the deal | The show panel, itemised. **On to the next deal**. | Same panel when they open it. It waits for them, whatever Sam has done since. |
| Someone reaches the target | Play stops at that very point. Result card. | Same. |

**Offline.** Partner matches need a connection to commit; the shell holds the move and sends it on reconnect.
Reading the show, arranging the hand and claiming combinations in Count it yourself are local and work offline.
Solo works offline throughout.

**Never pressuring.** No copy mentions how long someone has taken. The Tide never taunts.

**Not paired yet:** solo works; partner entries are wrapped by the shell in `PartnerGate`.

---

## 3. Screens and flows

The lobby, new-match sheet, header, chips, turn bar, Catch-up, move log, rules sheet, result card and rematch
are all `TableGameScreen`. This module draws only the `View`: the table, the show panel and the count panel.

### 3.1 The table

Design size 328 px wide inside the shell's View area (about 436 px high on a 360 × 640 phone).

```
┌ RaceTrack ─ numerals, two pegs per side, 121 ┐  56
│ ▮▮▮▮  Robin 4            crib ▮▮▮▮  Sam's crib│  60   OpponentHand (sm) + crib stack + owner tag
│                                              │
│ [cut 9♥]      7♠ 8♦ 9♣            ( 24 )     │ 112   starter · cards of this count · COUNT WELL
│               earlier: 10♠ Q♥ (dimmed chips) │
│ caption line: "Run of three for 3"           │  20
│   ╭──╮╭──╮╭──╮╭──╮                           │
│   │4♦││7♥││8♣││K♠│   my Hand (lg)            │ 136
└──────────────────────────────────────────────┘
```

- **RaceTrack** (shell kit): `target`, `scores`, `previous` (the score before my partner's last commit, for the
  trailing peg), `names`. Numerals always show. For 121, `marks={[30, 60, 90]}`; for 61, `marks={[30]}`.
- **Crib stack**: up to four backs, tagged "Sam's crib" with the dealer's colour **and** the dealer's pattern.
  `aria-label` "Sam's crib, 3 cards, face down".
- **Cut card**: a back until both discards are in, then the face. Label "Cut card".
- **This count**: the cards since the last reset, oldest left, each with a small notch on the side of the
  seat that laid it. Up to eight cards can appear; overlap to fit 170 px. Cards from earlier counts of
  this deal collapse to a dimmed `CardChips` line.
- **Count well**: a 76 px round button, numeral in the display font (at least 34 px). Its job depends on state:

| State | Well shows | Tap |
|---|---|---|
| Not my turn | count | nothing |
| My turn, nothing lifted | count | `why("Pick a card first.")` |
| My turn, a legal card lifted | count, then "→ 23" beneath, and "+2" if it scores | plays it: `propose(m, { direct: true })` |
| I can only say go (`autoForced` off) | "Go" | `propose({ t: 'go' }, { direct: true })` |

  With a card lifted its accessible name is the whole action: "Lay the eight of diamonds, count 15, 2 points".

- **My hand**: cards kit `Hand` + `useHandSelection` + `useHandOrder('table-cribbage.' + matchId + '.' + dealNo, cards, { initial: 'rank' })`,
  `sortButton`, `size="lg"`. Order is device-local. When the View area is under 392 px high use `size="md"` and
  drop the caption; the layout then needs 328 px (`minViewPx: 328`).

### 3.2 Laying cards: exact interaction

All plays reveal information, so core's policy is `explicit` and nothing can be undone.

1. Tap a legal card: it lifts and the View calls `propose({ t: 'play', card })`. The turn bar shows **Lay it down**
   with "Can't be taken back". The well previews the new count and points.
2. Tap the lifted card again, drag it up, tap the well, or press **Lay it down**: it is played. The first three
   call `propose(m, { direct: true })`.
3. If `comfort.confirm === 'always'`, step 2's first three do nothing but re-propose; only the button commits.
4. Tapping another card moves the lift. Tapping empty table calls `cancel()`.
5. A card that would pass 31 is dimmed. Tapping it calls `why("That would make 34. The count stops at 31.")`.
6. If I hold several cards and exactly one fits, it is lifted and proposed for me (one tap to play). It is *not*
   auto-played; see 4.6 for why.

### 3.3 Discarding

`useHandSelection({ mode: 'multi' })`, two at most; lifting a third lowers the first. With two lifted the View calls
`propose({ t: 'crib', slots })`; with fewer, `cancel()`. The turn bar then shows **Lay it down** with "Can't be taken back", and
**Undo** puts the cards back. There is no second-tap shortcut here: tapping a lifted card lowers it. The caption above the hand
explains:

- none lifted: "Two for your crib." / "Two for Robin's crib. Nothing too nice."
- one lifted: "And one more."
- two lifted: "Keeping 5♥ 6♣ 7♦ 7♠."

Discards use the same `explicit` policy as every other move in this game (4.6, `reveals`), so there is one button and one rule to
learn, live or apart, and no undo race with the partner's discard. Two lifts and a labelled button are confirmation enough.

### 3.4 The show panel

Opens over the table when a deal has been counted that this phone has not acknowledged:
`view.show !== null && view.show.dealNo > seenDeal && !view.owes[me]`, where `seenDeal` is
`usePref('table-cribbage.seen.' + matchId, 0)`.

One screen, three blocks in counting order:

```
 The cut  9♥                                     Deal 4
 ───────────────────────────────────────────────
 Robin's hand         7♠ 7♥ 8♦ 8♣  + 9♥       24
   [fifteens ×4 · 8] [pairs ×2 · 4] [runs of 3 ×4 · 12]
 Sam's hand           …                         6
   [fifteens ×3 · 6]
 Sam's crib           …                         2
   [pair · 2]
 ───────────────────────────────────────────────
 Pegging this deal    Sam 4 · Robin 3
                [ On to the next deal ]
```

- Cards are 40 × 56 (`sm`); chips are real buttons, 32 px tall with 44 px hit areas. Each block is about 104 px, so
  the panel fits 436 px. On shorter areas the panel body scrolls inside itself, with the button pinned.
- **Tapping a chip** lifts and glows the cards of its first combination; tapping again steps to the next ("2 of 4")
  and wraps. It speaks: "Seven of spades and eight of diamonds, fifteen for 2".
- A zero block shows "Nothing at all" and, for a hand, the joke in 6.3.
- If the match ended during the show, later blocks are replaced by "Not needed: Robin was already home."
- **On to the next deal** sets `seenDeal`, closes the panel and deals the new six in (local animation, 700 ms).
- My next hand is already in `view`; it must not be visible behind the panel. Draw the table's hand zone empty
  while the panel is open.
- Re-open from a small "Last count" text button beside the cut card during the discard phase.

### 3.5 The count panel (Count it yourself)

Shown when `view.owes[me]`. It comes before the show panel and hides every total: `viewFor` gives this seat the
scores from before the show (4.8).

1. One set at a time. Non-dealer: "Your hand". Dealer: "Your hand", then "Your crib". Five `md` cards in a row
   (5 × 62 + 4 × 4 = 326 px), the cut card last with its tag.
2. Tap cards to select, press **Count these**. `claim()` (4.9) answers with everything that selection is worth: a chip
   appears, the points tick up, the cards bounce. A friendly line explains a miss (6.4). Nothing is ever lost.
3. **Next: your crib** or **That's all I see**. The last press commits `propose({ t: 'count', found }, { direct: true })`.
4. The pegs move, and the show panel opens with my missed combinations outlined and tagged "spotted by the otter".
   Header line: "You found 14 of 16." The engine has always awarded the full 16.

Claims in progress are kept in the pref `table-cribbage.count.{matchId}` as `{ dealNo, hand: string[], crib: string[] }`
so a locked phone loses nothing. Each partner counts only what they own; the partner's hands appear in the show
panel. Counting never waits for the partner, and a match that ends in the show has no counting step.

### 3.6 Flow of one deal

`deal → [count panel if I owe] → [show panel if unseen] → discard → (wait) → cut → lay cards → show → deal …`

### 3.7 States

| State | What is drawn |
|---|---|
| Loading, error, shelved, missing | the shell |
| Learner hints on, I hesitate for six seconds | one coach line (6.5) in the shell's caption |
| Empty lobby | shell; our blurb and the "To 61" preset are the invitation |
| Match over | final table with both remaining hands revealed; the last show panel (if any) is behind the result card and opens from **Look at the board** |

---

## 4. Rules and mechanics

### 4.1 Options

```ts
export interface CribRules { target: 121 | 61; countIt: boolean }
```

| Preset id | Title | Kind | Rules |
|---|---|---|---|
| `classic` | Classic | classic | `{ target: 121, countIt: false }` |
| `quick` | To 61 | quick | `{ target: 61, countIt: false }` |
| `count-it` | Count it yourself | twist | `{ target: 121, countIt: true }` |

`ruleSpecs`: `target` (choice, "Play to", 121 / 61, default 121) and `countIt` (toggle, "Count it yourself", default
false). They combine freely.

**Head Start:** one option, id `fifteen`, label "15 points in hand" (help: "8 in the short game"). `apply: () => ({})`;
`setup` reads `ctx.headStart` and starts `forSeat` on 15 (target 121) or 8 (target 61).

### 4.2 Cards, deal and cut

- Ace 1, 2–10 face value, J Q K 10 (`pipValue`). For runs the order is A 2 3 … 10 J Q K, ace low only.
- **The seat that "starts" (`ctx.firstSeat`) deals first and owns the first crib.** This is the better seat: with equal
  players the first dealer wins about 54 %† of matches. Core's default `loser-starts` therefore hands the loser a
  small kindness. The deal then alternates every deal.
- Deal *n* (from 1): `deal(fork(cur, 'deal' + n), freshDeck(), [6, 6])`. `hands[0]` goes to the **non-dealer**,
  `hands[1]` to the dealer. The cut card is the top of the stock (`topOf(stock)`). The cut is fixed at the deal and
  stays `HIDDEN` in every view until both discards are in. `cur` itself is never advanced.
- Each seat lays away two cards, making a crib of four that belongs to the dealer.
- When the second discard lands the cut is turned. If it is a jack, the **dealer** pegs 2 at once (`heels`). This can
  win the match.

### 4.3 Laying cards

- The non-dealer leads. Seats lay one card at a time. The **count** is the pip total since the last reset and may never
  pass 31. A seat that can lay a card must.
- A seat with cards but none that fit says **go**. A seat with no cards is simply skipped, with no go.
- After a go, the other seat keeps laying as long as it can. When neither can add a card, the seat that laid the
  **last** card pegs 1, and the count resets to 0.
- Making exactly 31 pegs 2, resets the count, and pegs nothing extra for the go.
- After any reset, the seat that did *not* lay the last card leads, unless it has no cards; then the other seat leads.
- The very last card of the deal pegs 1 (`last`) unless it made 31. Never both.

Points for a card just laid, over the cards of the **current count only** (nothing spans a reset), awarded in this
order with a win check after each item:

| Order | `why` | Rule | Points |
|---|---|---|---|
| 1 | `15` | the count is exactly 15 | 2 |
| 2 | `31` | the count is exactly 31 | 2 |
| 3 | `pair` | the last *k* cards laid share a rank, *k* ≥ 2 | *k*(*k* − 1): 2, 6, 12 |
| 4 | `run` | the largest *n* ≥ 3 such that the last *n* cards, in any order, are *n* different consecutive ranks | *n* |
| 5 | `go` or `last` | as above | 1 |

```ts
export function pegPoints(run: CardId[]): { count: number; fifteen: 0|2; thirtyOne: 0|2; pair: 0|2|6|12; run: number };
// run: for n = run.length down to 3: ranks of the last n are all distinct and max - min === n - 1 → n, stop
```

A pair needs the same **rank** (king with king, not king with queen). Pair and run can never both score on one card.

### 4.4 The show

When neither seat holds a card, hands are counted in strict order: **non-dealer's hand, dealer's hand, crib** (to the
dealer). Each set is the four kept cards (or the four crib cards) plus the cut card.

| Combination | Points |
|---|---|
| every different set of 2+ cards totalling 15 | 2 each |
| every pair of equal rank | 2 each (three alike = 6, four alike = 12) |
| every run of the longest length found, 3 or more | 1 per card, per distinct run |
| flush: all four hand cards of one suit | 4; or 5 if the cut matches. **A crib scores only the five-card flush.** |
| a jack among the four cards, of the cut card's suit (`nobs`) | 1 |

```ts
export type ComboKind = 'fifteen' | 'pair' | 'run' | 'flush' | 'nobs';
export interface Combo { kind: ComboKind; cards: CardId[]; pts: number }
export function showScore(four: CardId[], cut: CardId, crib: boolean): { pts: number; combos: Combo[] };
```

Five cards can contain only one longest run length, so `runsIn` is enough (4 4 5 6 6 is four runs of three). Combos are
listed in the order of the table. No hand can score 19, 25, 26 or 27.

### 4.5 Winning

The first seat to reach the target wins **immediately**, including on the cut, mid-play and part-way through the show.
Later awards in the same move are not made. Scores are clamped at the target. There are no draws.

`outcome` = `{ kind: 'win', winner, reason, margin: target − loser's score }`, `reason` one of `heels`, `play`, `go`, `last`,
`hand`, `crib` (`15`, `31`, `pair` and `run` all map to `play`).

### 4.6 The engine

```ts
export type CribMove =
  | { t: 'crib'; slots: [number, number] }   // indexes into my six in DEAL order, i < j
  | { t: 'play'; card: CardId }
  | { t: 'go' }
  | { t: 'count'; found: number };           // Count it yourself: points spotted, statistics only

export interface Tally { peg: number; hand: number; crib: number }
export interface ShowPart { who: Seat; kind: 'hand' | 'crib'; cards: CardId[]; pts: number }   // cards: the four

export interface CribState {
  v: 1; rules: CribRules; cur: SeedCursor; viewer: -1 | 0 | 1 | 2;     // -1 full state, 2 spectator
  dealNo: number; dealer: Seat; phase: 'toss' | 'play' | 'over'; turn: Seat | null;   // turn: 'play' only
  hand: [CardId[], CardId[]];       // unplayed, deal order
  kept: [CardId[], CardId[]];       // the four after discarding; [] before
  laid: [CardId[], CardId[]];       // crib cards per seat; [] or two
  cut: CardId;                      // HIDDEN in views until turned
  turned: boolean;
  pile: { c: CardId; by: Seat }[];  // every card laid this deal
  from: number;                     // index in pile where the current count begins
  goBy: Seat | null;                // who has said go in this count
  scores: [number, number]; head: [number, number];   // head: Head Start points
  tally: [Tally, Tally];
  show: { dealNo: number; dealer: Seat; cut: CardId; parts: ShowPart[]; max: [number, number];
          before: [number, number]; tallyBefore: [Tally, Tally] } | null;    // the last deal counted
  owes: [boolean, boolean];         // a count is due before the next discard
  over: { winner: Seat; reason: string } | null;
}
```

The largest state seen in 4,000 random matches was 0.8 KB†.

**Codes** (`encode`): `c:03` (slots 0 and 3), `p:7H`, `g`, `n:14`. Turn documents are plain text that both partners
could read, so a code must never contain a hidden card. That is why a discard is written as slots in deal order. If the
UI has sorted the hand, translate back to deal-order indexes before proposing.

**`toMove`.** `over` → `null`. `play` → `turn`. `toss` → a seat still has something to do if `owes[seat]` or `laid[seat]` is
empty; both → `'both'`, one → that seat.

**`legalMoves(s, seat)`** in this fixed order (tests depend on it):
- `toss`, owes: `count` for `found` 0 to `show.max[seat]`.
- `toss`, otherwise, not yet laid: the 15 slot pairs `01 02 03 04 05 12 13 … 45`.
- `play`, my turn: one `play` per card that fits, in `hand` order; if none fits, only `go`.

**`apply`**, in words:

1. `count`: clear `owes[seat]`; event `counted`. Points were already awarded.
2. `crib`: move the two cards to `laid`, copy the rest to `kept`; event `laid`. If both are in: `phase = 'play'`,
   `turned = true`, `turn = non-dealer`, event `cut`, and heels if a jack.
3. `go`: set `goBy = seat`; event `go`. If the other seat can lay, it is their turn. Otherwise finish the count (step 5)
   with the other seat as the last layer.
4. `play`: move the card, event `play`, award 15, 31, pair, run (win check each). Then: count 31 → reset (step 6).
   Else if the other seat has cards and `goBy === null` → their turn (they will lay or say go). Else if this seat can
   lay again → still their turn. Else finish the count with this seat as the last layer.
5. Finish the count: award 1 to the last layer (`last` if both hands are empty, else `go`), win check, then step 6.
6. Reset: `from = pile.length`, `goBy = null`. If anyone holds cards: event `reset`, turn to the other seat, or back to
   the same seat if the other has none. If nobody does: **the show** (4.4) with a `show` event and an award per part, win
   check after each; if nobody won, set `owes = [true, true]` when `countIt`, then deal with the dealer swapped.

**`forced(s, seat)`** returns the only legal move when it is `go`, or when it is a play and that card is the seat's
**last card**. It returns `null` when several cards are held but one fits: auto-playing it would tell the partner that
nothing else fitted, which a player is entitled to keep quiet. It returns `null` for `count` and `crib`.

**`reveals(s, m)`** is always `true`. Strictly, the first of the two discards reveals nothing, but treating it the same way gives every
move one policy (`explicit`): lift, see the button, press it. Under the other policies a discard would commit on the second lift
when both are present. The cost is that a discard has no free undo.

**`scores(s)`**: the full state returns `show.before` while anybody owes a count, so core's turn copy never spoils a count.
A masked view (`viewer !== -1`) returns `s.scores`, which `viewFor` has already prepared.

### 4.7 Events

Every event is safe for both seats. None carries a hidden card and none uses `secret`.

| Event | Fields | `describe` (`N` = name; card names from `cardShort`) |
|---|---|---|
| `deal` | `no, dealer` | "Deal 4. Sam's crib." |
| `laid` | `seat` | "Sam lays two away." |
| `cut` | `card` | "The cut is 9♥." |
| `play` | `seat, card, count` | "Robin lays 8♦. Count 15." |
| `score` | `seat, pts, why, at` | "Fifteen for 2." "Thirty-one for 2." "Pair for 2." "Three alike for 6." "Four alike for 12." "Run of four for 4." "Last card for 1." "One for the go." "Jack on the cut, 2 for Sam." Hands: see `show`. |
| `go` | `seat` | "Robin says go." |
| `reset` | — | "Count starts again." |
| `show` | `seat, kind, pts` | "Robin's hand: 24." "Sam's crib: nothing." |
| `counted` | `seat, found, of` | "Sam spotted 14 of 16." |

`score` events with `why` of `hand` or `crib` follow each non-zero `show` and return an empty line from `describe` (core
drops empty lines; if it does not, return "Now on 87."). `pts` in `score` is the amount actually
pegged after clamping; `pts` in `show` is the full value of the hand.

**Quiet counts.** With `countIt`, if the match is still going after the show, `apply` puts `quiet: true` on that deal's `show` events and on its
`hand` / `crib` `score` events. `describe` then says "Robin's hand is down." for `show` and returns an empty line for `score`, so the caption,
the log and Catch-up never give the answer away. The View skips quiet events in playback (no rows, no peg movement).

`explainIllegal`: over 31 → "That would make {n}. The count stops at 31."; go while holding a card that fits → "You've still
got one that fits."; crib without two cards → "Two cards for the crib."; wrong phase → "Not just yet."

### 4.8 Masking

`viewFor(s, seat)`; when `over` is set, everything is shown. Otherwise:

- the other seat's `hand`, `kept` and `laid` become arrays of `HIDDEN` of the same length (both seats' for a spectator);
- `cut` is `HIDDEN` unless `turned`; `cur` becomes `{ seed: '', n: 0 }`; `viewer` is set;
- `show` is fully visible: at the end of a deal those cards have been laid face up;
- if `owes[seat]`: `scores = show.before`, `tally = show.tallyBefore`, every `show.parts[i].pts = HIDDEN`. `show.max` stays because
  `legalMoves` needs it; **the UI must never print it.** Cards of the partner's hand stay visible in the data, but the count
  panel shows only mine.

Laws to test: idempotent; `legalMoves(viewFor(s, k), k)` equals `legalMoves(s, k)`; `toMove` unchanged by masking.

### 4.9 Claims (Count it yourself)

```ts
export function claim(sel: CardId[], set: { four: CardId[]; cut: CardId; crib: boolean }, done: string[]):
  { ok: true; add: Combo[] } | { ok: false; line: ClaimMiss };
export type ClaimMiss = 'nothing' | 'already' | 'longer-run' | 'flush-cut' | 'crib-flush';
```

`add` is every combo of `showScore` not yet in `done` that the selection names, so a 4 5 6 claims its fifteen and its run
together. A selection names:

- a **fifteen** or **run** if its cards are exactly that combo's cards;
- **every pair inside it** if all selected cards share a rank (three alike claims 6 at once);
- a **flush** if its cards are exactly the flush's cards;
- **nobs** if it is the matching jack alone, or that jack plus the cut card.

If `add` is empty, the first matching miss is reported: every named combo is in `done` → `already`; the selection is a run
shorter than the longest containing it → `longer-run`; four suited hand cards when the five-card flush exists → `flush-cut`;
four suited crib cards when the cut does not match → `crib-flush`; otherwise `nothing`. A combo's key is
`kind + ':' + sorted card codes`. `found` is the sum of claimed `pts` across the seat's sets, so it can never exceed `show.max`.

### 4.10 The Tide

`ruleBased` with scored lists, **20 units per cribbage point** so the bot kit's standard slips and noise apply. Input is the
masked view only.

**Discard.** For each of the 15 splits, `x` in points:

| Level | `x` |
|---|---|
| Ripple | value of the four kept cards alone: fifteens, pairs, runs. No cut, no flush. |
| Swell | exact average of `showScore(keep, c, false)` over all 46 unseen cut cards |
| Surge | Swell's value, **plus** `toss(a, b)` if the Tide deals, **minus** it if not |

`toss(a, b)` for ranks `a ≤ b`, `d = b − a`: `d = 0` 2.4, `d = 1` 0.9, `d = 2` 0.5; add 2.0 if the pips total 15; add 0.6 if the pips
total 5 and `d > 0`; add 1.6 for each card that is a five. (Fitted to a 20,000-sample average crib per rank pair; root mean
square error 0.43 points†.) 690 `showScore` calls take a few milliseconds.

**Laying.** For each legal card, start with the points it pegs now, plus `0.02 × pip` (shed big cards first). Swell and Surge,
while the partner still holds cards and has not said go: −1 if the count becomes 5 or 21; −1 for leading a five; +0.5 for
leading an ace to four. Surge also subtracts the expected reply: the average over unseen cards of what that card would
peg if it fits (0 if not), times `min(2, 0.7 × cards the partner holds)`. "Unseen" excludes its own six, the cut and every card
laid this deal.

**Count.** The Tide always reports `found = show.max`. It never pretends to miss.

`levels = tuneLevels({})`, the kit defaults. `disclosures`: Ripple "Doesn't think about the cut card or whose crib it is.";
Swell "Doesn't think about whose crib it is." Measured in the reference
implementation with the kit's default slip rates and noise, approximating the kit's slip picker (a random other move within 5 points)†:

| | to 121 | to 61 |
|---|---|---|
| Surge beats Ripple | 92 % | 81 % |
| Surge beats Swell | 72 % | 68 % |
| Swell beats Ripple | 79 % | — |

### 4.11 Edge cases

| Case | Behaviour |
|---|---|
| Both discard in the same second | Core retries the losing compare-and-set; the later one turns the cut. Both parts are independent, so nothing is lost. |
| Dealer on 119, cut is a jack | Dealer wins on the cut before a card is laid. `reason: 'heels'`. |
| Non-dealer on 119 and dealer on 119 at the show | Non-dealer counts first and wins with any 2. This is the classic heartbreak; the result line names it. |
| Partner's auto-go inside my commit | One batch: my card, "Robin says go", my turn again. No notification is sent. |
| `autoForced` off for me | The go is my own tap on the well. The match waits for it like any turn. |
| I open after the partner has discarded for the next deal | Catch-up plays the last cards, the show panel opens, then my discard. |
| Phone locked mid-count | Claims restore from the pref (3.5). |
| Match called or shelved with a hand unfinished | Shell and core. Hands are revealed only when a result exists. |

---

## 5. Data model

This module writes **no synced documents of its own**. Core stores everything.

| Collection / channel | Writer | Shape | Private | Write |
|---|---|---|---|---|
| `table-cribbage.matches/{id}` | core | `TableMatchPayload`, `game: Sealed<CribState>`, `rules: CribRules`, `presetId` | shared, sealed | **compare-and-set** on every commit, undo, shelve |
| `table-cribbage.turns/{matchId}.{n}` | core | `TurnDoc`, `move` = the code of 4.6, `events` of 4.7 | shared, plain | create; reactions merge |
| `table-cribbage.solo/{memberId}.main` | core | `SoloDoc`, `game: CribState`, `botLevel` | **private** to its author, cached offline | plain set |
| `table-core-kit.results/{matchId}` | core | `ResultRecord`, `feats` ids from 7.4 | shared | once |
| `table-core-kit.rules/table-cribbage` | core | Our Rules: `CribRules` | shared | merge |
| core's match channel | core | presence only. Hidden-information games send **no ghost**. | n/a | never stored |

Device-local prefs (`@/core/prefs`): `table-cribbage.seen.{matchId}` (number), `table-cribbage.count.{matchId}` (3.5), and the cards kit's
hand order. Delete the first two for a match when its result card is first shown.

Why the seal matters: both phones hold the full state, so the honour line in the rules sheet applies. Components receive
only `viewFor` output.

---

## 6. Content needed

All text lives in `content.ts`. Tone: a kind friend at the kitchen table. Short, dry, never crowing. No insults, no
"beaten", no "forfeit". Quantities: 3 preset blurbs, 1 head start label, 5 rules pages with demos, about 14 describe
templates, 6 discard captions, 8 zero lines, 5 claim lines, 5 coach lines, 9 feat lines, 4 luck headlines.

### 6.1 Presets

| Id | Blurb |
|---|---|
| `classic` | "First to 121. An evening's worth, or a slow week's." |
| `quick` | "First to 61. The one for playing in bits." |
| `count-it` | "You spot the points, the otter fills in the rest. No penalty for missing any." |

### 6.2 Rules pages (title ≤ 32 characters, body ≤ 320)

1. **Race to 121** — "You each get six cards. Keep four, and lay two away into the **crib**, a spare hand that belongs to the dealer. Then
   a card is cut, and it counts for everyone. • The dealer swaps every time. • First to the target wins on the spot." Demo: six
   cards, two slide to the crib.
2. **Laying cards** — "Take turns laying a card and adding it up. The count can't pass **31**. Can't fit one in? That's a **go**, and your
   partner carries on. • Last card before a restart: 1. • Exactly 31: 2." Demo: count well stepping 10, 20, 30, go.
3. **Points as you lay** — "• Make 15: **2** • Match the last card's rank: **2**, three alike **6**, four alike **12** • Make a run of three or more
   with the last cards, in any order: **1 each**." Demo: 7 8 9 7 with 2, 3 and 5.
4. **Counting the hands** — "Add the cut card to your four. • Every 15: **2** • Every pair: **2** • Every run: **1 a card** • All four one suit:
   **4**, or **5** with the cut • A jack in the cut card's suit: **1**. Tap any chip to see its cards." Demo: 7 7 8 8 + 9, chips cycling
   to 24.
5. **Who counts first** — "Non-dealer's hand, then the dealer's hand, then the crib. In a close race, that order decides it. • A jack on the cut
   gives the dealer 2. • The crib only scores a flush if all five match. • Whoever **starts** a match deals first, which is a small
   edge." Demo: two pegs near the end, the non-dealer's hops home.

### 6.3 The zero hand

A hand of 0 shows one of eight lines, picked by `(dealNo + seat) % 8`. 19 is impossible to score, which is the old joke.

- "Nineteen! (No hand can score nineteen. This one scored nought.)"
- "A hand of great natural beauty. No points."
- "The otter counted it twice, to be polite."
- "Four lovely cards that have never met."
- "Nothing at all. Impressive, in its way."

(The builder writes three more in the same voice.)

### 6.4 Claim lines

`nothing` "Nothing in that mix. Try another." · `already` "Got that one already." · `longer-run` "There's a longer run hiding in there." ·
`flush-cut` "The cut card matches too. Add it for five." · `crib-flush` "A crib needs all five in one suit."

### 6.5 Coach lines (learner hints)

The first three come from a pure `coach(view, me)`, `null` in every other position; the shell decides when to show one. The last two depend on
what is lifted or open on this phone, so the View says them with `ViewProps.say(line)`, once per match each, only while hints are on
(core's `useLearnerHints`). `coach` receives no names, so its lines use none.

- Discard, my crib: "It's your crib, so be generous to it. Pairs and fives are nice."
- Discard, their crib: "This crib is theirs. Try not to gift a five or a pair."
- Leading: "A four or lower is a safe start: nobody can make 15 from it."
- Count at 5 or 21 after my lifted card: "That leaves one a ten can finish."
- First show: "Tap a chip to see the cards behind it."

### 6.6 Result sub-lines

Our reason text for the shell's result copy, if it asks the game: `heels` "Won on the turn of a jack." · `play` "Pegged home mid-hand." · `go`,
`last` "Home by a single peg." · `hand` "Counted home." · `crib` "The crib brought it home." When the winner is the non-dealer, the reason is
`hand` and the loser needed no more points than their uncounted hand held: "Robin counted first, and that was that."

---

## 7. Rewards, notifications, activity-feed moments, stats

This module calls no platform service. It supplies `scoreLines`, `luck` and `feats`; core does the rest.

### 7.1 Rewards (weight 3)

| Event | Shells each | Pearls (couple) | Bond XP |
|---|---|---|---|
| Partner match finished, both seats at or past 10 own commits | 12 | — | 15 |
| First rewarded partner match of this game (Table Passport) | 10 | 1 | 20 |
| Solo game finished | 1, at most 5 a day across the table | — | — |

Winning pays nothing extra, and neither does counting well. Automatic moves do not count towards the floor. In 1,200 matches to 61 the
lowest number of own commits was 11†, so a full match should always be paid.

### 7.2 Notifications

One "your turn" per seat flip, sent, bundled and cleared by core. The discard phase counts as one flip for each seat. Nothing is sent
for automatic goes, reactions, counting or quiet matches. While both are in the match core suppresses them.

### 7.3 Activity feed

One line per finished partner match, plus the first `feed: true` feat. Never for solo, called-off or shelved matches.

### 7.4 Feats

From the turn records' `show`, `score` and `counted` events. `{n}` is a number, `{name}` a seat name.

| Id | When | Line | Feed |
|---|---|---|---|
| `perfect-29` | a hand shows 29 | "A 29. The best hand in the whole deck." | yes |
| `big-hand` | the best hand or crib shown is 20–28 | "{name} counted {n} in one go" | yes |
| `four-alike` | a `pair` award worth 12 in play | "Four alike while laying: 12 in one card" | yes |
| `photo-finish` | margin 1–3 | "Decided by {n}" | yes |
| `sharp-eyes` | `countIt`, at least 3 counts, and found equals the full value every time | "{name} never missed a point" | yes |
| `jack-home` | reason `heels` | "Won on the turn of a jack" | yes |
| `peg-out` | reason `play`, `go` or `last` | "Pegged home mid-hand" | no |
| `nineteen` | any hand of 0 | "Held a nineteen (that's nought)" | no |

Return them in this order. Expect a 20+ hand on about 1 % of hands† (roughly one match in five to 121).

### 7.5 Result card

`scoreLines`: "Laying cards" (`tally.peg`), "Hands" (`tally.hand`), "Cribs" (`tally.crib`), and "Head start" (`head`) only when used. They add up to the
final scores exactly.

`luck` (null for fewer than 3 deals): headline plus

| Line | Values | Expected |
|---|---|---|
| "Average hand" | mean of that seat's hand `show.pts`, one decimal | "about 8" |
| "Best hand" | highest | — |
| "Average crib" | mean of crib `show.pts` | "about 5" |
| "Jacks on the cut" | count | "1 in 13" |

Measured averages with careful play: hand 8.0, crib 4.7–4.9, 2.7 pegged per seat per deal†. Headline, from the difference in average hand:
2.0 or more "The deck was fond of {name} tonight."; 1.0–1.9 "The cards leaned {name}'s way, a little."; under 1.0 "The deck played it
straight down the middle."; and when the lower average won, "{name} did more with less." Hands reflect choices as well as luck, so
nothing here claims to separate the two.

### 7.6 Stats

Core's: played, wins each, form, record by who dealt first, Head Start apart, solo record per level apart. No streaks, no ratings.

---

## 8. Juice and delight

Through `@/core/fx` and the cards kit's animator. Times scale with `comfort.speed`.

| Moment | Motion | Sound | Haptic |
|---|---|---|---|
| New deal | `dealAnims`, six each, 700 ms in all | `cardSfx.shuffle()` | none |
| Lay two away | backs slide under the crib stack, stack squares itself, 300 ms | `slide` | `light` |
| The cut | card turns, 260 ms; both hands lean towards it 2 px | `flip` | none |
| Jack on the cut | gold ring, dealer's peg hops 2 | `coin` | `medium` for the dealer |
| Card laid | `play` animation, 320 ms; count numeral rolls | `place`, pitch `0.85 + count × 0.015`, so the count climbs like a scale | `light` for mine |
| Points while laying | the cards involved bounce, a "+3" floats to the scorer's peg, peg hops (`RaceTrack`'s own motion) | `match`, pitch up 6 % per point, cap 1.6 | `success` for the scorer only |
| Exactly 31 | well flashes a ring and empties like a tide pool, 350 ms | `levelup`, short | as above |
| Go | the speaker's otter in the turn bar gives a small shrug bubble "go", 300 ms | `pop`, pitch 0.8 | none |
| Show | rows appear one at a time, 500 ms each; numerals count up | one `tick` per combo | none |
| 20 or more | the row's five cards ripple; `celebrate('stars')` at 24+ | `win` at 24+ | `success` for the owner |
| 29 | confetti on **both** phones, and the panel gains a sea-glass border | `win` | `success` on both |
| A zero hand | the four cards look away from each other (±6°), then settle | `pop`, pitch 0.6 | none |
| A right claim | cards bounce, chip drops in | `coin` | `light` |

**Playback budget.** Everything in one batch must end inside the shell's watchdog (capped at 6 s). Budget: play 320, each score 350, go
300, reset 200, each show row 500. If a batch's sum exceeds 4.5 s, scale every step so it totals 4.5 s. The show panel is **View state
that outlives the batch**, never a long animation: `onPlayed` is called as soon as the last row is in.

**Reduced motion or speed "off":** cross-fades of 150 ms, no hopping pegs, no ripple, numerals change at once.

**Look.** Table surface and peg track from semantic tokens and the kits, both themes. Each side is a colour and a pattern. No new art is
needed beyond the count well (a CSS shell-shaped ring) and the crib tag.

---

## 9. Accessibility and settings

- **Never colour alone:** card notches by position, crib tag by name and pattern, turn by text and paw mark, scoring combos by lift and
  outline, "not playable" by dimming plus the accessible name "eight of clubs, would pass 31".
- **Real controls:** cards, well, chips and panel buttons are `<button>`s of at least 44 × 44 px hit area.
- **Focus order:** track, crib, cut, count, hand, well, then the turn bar. Opening a panel moves focus to its heading and traps it; closing
  returns focus to the hand.
- **Live region:** the shell announces `describe` lines. The panels announce their own totals once: "Robin's hand, 24. Your hand, 6. Your
  crib, 2."
- **Numerals:** pegs are never the only score. Count at least 34 px, hand totals at least 24 px.
- **Text size:** at 130 % the show panel scrolls inside itself; nothing truncates a number.
- **Comfort sheet:** `comfort: { cards: CARD_OPTIONS, looks: [{ key: 'cardBack', … }] }` turns on four-colour suits, large index and card backs. Honoured
  without extra code: confirm, speed, auto-forced, learner hints, left-handed.
- **No module settings of its own.** Count it yourself is a match rule, because both partners should be playing the same game.
- Sound and haptics follow the device preferences.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs table-cribbage` passes: types, and every vector and property in 11.4.
2. The exhaustive histogram test (V-all, 11.4) matches all 30 buckets over 12,994,800 hands.
3. New match offers Classic, To 61 and Count it yourself; the match header shows chips for anything changed from Classic.
4. **Two phones:** Sam starts a match to 61. Both phones show six cards and both can discard at once, in either order. Neither phone ever
   shows the partner's two cards: the DOM on Robin's phone contains no `data-card` for a hidden card before the show.
5. **Two phones:** the cut turns on both phones within two seconds of the second discard, and only then.
6. **Two phones:** a full deal is played alternately. After every commit both phones show the same count, cut, laid cards and scores.
7. When a seat cannot lay a card, its go happens without that phone being touched (`autoForced` on), and the turn returns to the other phone.
8. With `autoForced` off, the count well reads "Go" and one tap says it.
9. A card that would pass 31 is dimmed and explains itself in words when tapped.
10. Nothing commits on a single tap: a discard needs the bar's button, a card needs a second tap, the well or the button. The bar says
    "Can't be taken back" before each.
11. After the last card, one screen shows both hands and the crib with cards, chips and totals at 360 × 640 with no page scroll. Tapping
    each chip lifts exactly the cards that made those points.
12. Robin closes the app before the last card, and Sam finishes the deal and discards. When Robin opens it, Catch-up plays, the show panel
    for that deal opens, and Robin can then discard. The panel does not come back after it is dismissed.
13. The match ends at the exact point of reaching the target, mid-play and mid-show. Uncounted blocks say so, and the loser's peg does not
    move afterwards.
14. **Count it yourself:** no total, score or peg reveals the answer before I finish. Partial counts still score in full. Missed
    combinations are outlined afterwards. My partner's progress never blocks mine.
15. Solo works in aeroplane mode from start to result at all three levels. The Tide moves in the discard phase without waiting for me, or
    straight after me.
16. The result card's lines add up to the final scores, both partners receive the same reward once, and the feed gets one line.
17. Both themes and 360, 390 and 430 px widths have no horizontal scroll or overlapping cards, with eight cards in one count.
18. Reduced motion and speed "off" play a whole match with no movement and no stuck state. No batch reaches the shell's watchdog.
19. `fuzzSelfPlay` finishes 1,000 matches in each of the four rule combinations inside the `maxCommits` of 11.4.
20. `node scripts/play.mjs table-cribbage` passes on two real browsers with no console errors.

---

## 11. Build notes

### 11.1 Size and order of work

L, one focused session: about 1,150 lines of module code, 450 of tests, 100 of e2e. Build in this order, each step usable alone:
`score.ts` → `rules.ts` with fuzz → `content.ts`, `def.ts` and a plain View → bot → show panel → count panel → polish. If time runs short,
cut from the end of 11.7's v1 list, never from the rules or the tests.

### 11.2 Files

```
src/features/table-cribbage/
  feature.ts         manifest: icon '🪝', load: () => import('./App'), needsPartner: false              ~14
  App.tsx            <TableGameScreen def={def} />                                                       ~5
  def.ts             the only wiring point                                                               ~60
  score.ts           pegPoints, showScore, claim, comboKey, toss, keepValues (pure)                     ~190
  score.test.ts      hand, crib, pegging, claim vectors and the exhaustive histogram                    ~170
  rules.ts           TableGame: 4.6–4.8                                                                 ~290
  rules.test.ts      scripted deals, golden matches, masking laws, fuzz                                 ~230
  recap.ts           scoreLines, luck, feats (pure) + recap.test.ts                                 ~110 + 60
  View.tsx           table, playback, proposal logic                                                    ~260
  ShowPanel.tsx      3.4                                                                                ~130
  CountPanel.tsx     3.5                                                                                ~130
  bot.ts             botSpec (4.10) + bot.test.ts                                                    ~90 + 50
  bot.worker.ts      serveBot(botSpec)                                                                   ~3
  content.ts         every string, rules pages as data                                                  ~160
  e2e.play.mjs       11.6                                                                               ~100
  README.md          what is built, deviations, known gaps
```

`def.layout = { multiStep: false, cellPx: 48, primaryLabel: 'Lay it down', minViewPx: 328, ownSounds: true, bothStatus: "Your go. {name}'s choosing too." }`.
Also in the def: `defaultPresetId: 'quick'`, `coach`, `luck(turns, final, names)`, and in `bot` `card: (l) => levelCard(botSpec, l)` and `lines: TIDE_LINES`. `feature.ts`: title "Cribbage", tagline "Fifteen-two and a race
of pegs.", keywords `cards`, `peg`, `crib`, `fifteen`, `count`.

### 11.3 View state

Local state only: lifted cards, open panel, claims, `lastSlots` (which of my cards to animate into the crib after I propose). Derive the rest
from `view`. Use `usePlayEvents(playing, onPlayed, run)`; call the animator's `release()` when `view` changes. During playback `view` is the position
*before* the batch, so keep a small display fold: `count`, `cards` and `scores` advanced by each event. For my own `laid` event on another device (no
`lastSlots`), fly two backs.

Test hooks: `data-testid="count"` on the numeral, `data-card="7H"` on visible faces only, `data-playable` on legal hand cards, `data-testid="cut"`,
`"show-panel"`, `"count-panel"`.

### 11.4 Tests

**Hands** (`showScore`; four cards + cut)

| Cards | Cut | As | Points | Detail |
|---|---|---|---|---|
| 5H 5D 5S JC | 5C | hand | 29 | 8 fifteens, 6 pairs, nobs |
| 7S 7H 8D 8C | 9S | hand | 24 | 4 fifteens, 2 pairs, 4 runs of 3 |
| 4S 4H 5D 6C | 6S | hand | 24 | 4 fifteens, 2 pairs, 4 runs of 3 |
| 3S 3H 3D 9C | 3C | hand | 24 | 6 fifteens, 6 pairs |
| AS 2H 3D 3C | 2S | hand | 16 | 2 pairs, 4 runs of 3 |
| 6S 7H 8D 9C | 7S | hand | 16 | 3 fifteens, 1 pair, 2 runs of 4 |
| 5S 5H TD JC | JD | hand | 16 | 6 fifteens, 2 pairs |
| 4H 5H 6H 7H | 8H | hand | 14 | 2 fifteens, run of 5, flush 5 |
| TS JS QD KC | 5S | hand | 13 | 4 fifteens, run of 4, nobs |
| AS AH 2D 3C | KS | hand | 12 | 2 fifteens, 1 pair, 2 runs of 3 |
| AS 2H 3D 4C | 5S | hand | 7 | 1 fifteen, run of 5 |
| 9S TH JD QC | 8S | hand | 5 | run of 5 |
| 2S 4H 6D 8C | TS | hand | 0 | — |
| 2H 6H 8H KH | 4S | hand / crib | 4 / 0 | four-card flush |
| 2H 6H 8H KH | 4H | crib | 5 | five-card flush |

**V-all.** Over every four-card hand with every cut (12,994,800 cases) the number of hands per score 0–29 is exactly:

```
1009008 99792 2813796 505008 2855676 697508 1800268 751324 1137236 361224
388740 51680 317340 19656 90100 9168 58248 11196 2708 0
8068 2496 444 356 3680 0 0 0 76 4
```

Loop over the 2,598,960 five-card sets, cache the fifteen/pair/run part by the five ranks, and add flush and nobs for each choice of cut; this took
about 5 s of processor time. Put it behind a longer test timeout. It proves the scorer completely.

**Pegging** (`pegPoints` after each card, shown as `count:points`)

| Cards | Result |
|---|---|
| 7S 8S 9H 7D | 7:0 15:2 24:3 31:5 |
| 4S 4H 4D 4C | 4:0 8:2 12:6 16:12 |
| 8S 7H 7D 6C | 8:0 15:2 22:2 28:0 |
| 4S 6H 5D 4C | 4:0 10:0 15:5 19:3 |
| 6S 8H 7D 9C | 6:0 14:0 21:3 30:4 |
| 3S 2H AD 3C 2S AC | 3:0 5:0 6:3 9:3 11:3 12:3 |
| AS 2H 3D 4C 5S 6S 7H | 1:0 3:0 6:3 10:4 15:7 21:6 28:7 |
| TS JH QD AC | 10:0 20:0 30:3 31:2 |

**Scripted deals.** Build the state directly in phase `play` with seat 0 the non-dealer (N) and seat 1 the dealer (D), cut already turned. `/` is a reset.

| # | N · D · cut · crib | Start | Play and points | After |
|---|---|---|---|---|
| D1 go, then last | TS JH 4C 2D · QC KD 9S 8S · 3H · AS 6D 7C 5H | 0–0 | TS, QC, JH (N run 3), D go (N 1) / 9S, 4C, 8S, 2D, D go (N 1) / KD (D last 1). Show 8, 0, 7 | 13–8 |
| D2 31 with a run | 7S 8H 9C KD · 8S 7D 6C 2H · QH · AS 3D 4C JD | 0–0 | 7S, 8S (D 2), 9C (N 3), 7D (D 2 + 3) / KD, 6C, 8H, 2H (D last 1). Show 5, 7, 4 | 8–19 |
| D3 go, then the partner carries on | 7S 7H 7D 2C · 7C 4H 9S KD · JC · AS 3D 8H QD | 0–0 | 7S, 7C (D 2), 7H (N 6), 9S, N go (D 1) / 7D, 4H, 2C, KD (D last 1). Show 6, 0, 0 | 12–4 |
| D4 long runs, 31, then last | AS 2H 3C QD · 4H 5S 6D TC · 8C · 9S 9H JS KC | 0–0 | AS, 4H, 3C, 5S (D 3), 2H (N 2 + 5), 6D (D 6), QD (N 2) / TC (D last 1). Show 5, 7, 2 | 14–19 |
| D5 dealer wins mid-play | as D2 | 120–120 | 7S, 8S → D wins, `play` | 120–121 |
| D6 clamped win | as D2 | 118–100 | 7S, 8S (D 2), 9C → N wins, `play`; no more events | 121–102 |

Also assert the next deal's number and swapped dealer after D1–D4.

**Golden cards and matches** (seed cursor `{ seed: 'otter', n: 0 }`; pins the deal order)

| Deal | Non-dealer | Dealer | Cut |
|---|---|---|---|
| 1 | 8C AD KH TD 9D 8S | 2S TS 9S 5S JH 5D | AC |
| 2 | 3D 6S JC 9H 7D JH | QH 2H AH 8S 5C TS | 2D |
| 3 | TD 4S JD AS KS 5H | KH 7D AD 7S 4D AH | JS |

Policy "always `legalMoves[0]`, seat 0 first when both may move", first dealer seat 0, no auto-forced:

| Seed, rules | Commits (seat 0, seat 1) | Deals | Scores | Outcome | Tally peg / hand / crib |
|---|---|---|---|---|---|
| `otter`, 121 | 142 (70, 72) | 13 | 121–97 | seat 0, `hand` | 33/68/20 · 21/52/24 |
| `otter`, 61 | 78 (39, 39) | 7 | 61–57 | seat 0, `crib` | 16/38/7 · 14/27/16 |
| `kelp`, 121 | 154 (76, 78) | 14 | 121–108 | seat 0, `hand` | 30/70/21 · 28/44/36 |
| `pebble`, 61, `countIt` | 76 (39, 37) | 6 | 53–61 | seat 1, `hand` | 10/29/14 · 17/31/13 |

**Properties** (`fuzzSelfPlay`, 1,000 matches each; random play reached 184, 217, 100 and 118 commits†, so the caps are generous):
`maxCommits` 121: 320, 121 + `countIt`: 370, 61: 180, 61 + `countIt`: 210. Invariant after every move: scores never fall and never pass the target;
`scores[k] === head[k] + peg + hand + crib`; the 13 cards in play (both hands, both crib pairs, pile, cut) are all different; the current count is at most
31; exactly one of `toMove`, `outcome` is null; the masking laws of 4.8; `decode(encode(m))` equals `m`; `score` events add up to the change in scores.

**Others.** `toMove` through the toss phase in every order of count and discard. `forced`: go yes, last card yes, one fitting card of three no, count no. `reveals` is true for all
four move types. Heels at 119 wins. Head Start 15 and 8. `claim`: every row of 4.9, three alike gives 6, 4 5 6 gives 5. `feats`, `luck`,
`scoreLines` on the golden matches. Bot: every level returns only legal moves over 200 deals; Swell's discard equals a brute-force best average; with slips and noise set to 0, Surge
makes 31 whenever no other card pegs anything, and
leading from 5H 4C 9S KD (laid away AS JC, cut 8S, four cards opposite) Swell and Surge both choose 4C.

### 11.5 Kit assumptions and fallbacks

| # | Assumption | If not |
|---|---|---|
| A1 | The cards kit exports `fifteens`, `pairsIn`, `runsIn`. | Settled: they exist. Do not write your own. |
| A2 | Core's solo bot pump treats `toMove === 'both'` as the Tide's turn too. | Settled in core's `solo.ts`; checklist 15 still covers it. |
| A3 | `defaultPresetId: 'quick'` preselects "To 61" unless a link or saved Our Rules says otherwise (Shell §11.5). | Ship with the blurb of 6.1. |
| A4 | `propose(m, { direct: true })` commits under `explicit`. | Only the turn bar button plays a card. Slower, still correct. |
| A5 | Follow-up forced moves join the partner's commit, with their events in the same batch. | They arrive as separate commits when that phone opens. The rules do not change; visits go up. |
| A6 | `describe` may return an empty string to skip a line. | Use the fallback line of 4.7. |
| A7 | `RaceTrack` accepts `marks` and `previous`. | Omit them. |
| A8 | The first dealer's edge fits core's `loser-starts`. | Nothing to do: `ctx.firstSeat` decides. |
| A9 | While my own discard is still due, the shell does not animate the partner's (Shell §4.8). | Their two card backs are simply in the crib, and the caption says so. The commit that completes the pair animates normally. |

### 11.6 `e2e.play.mjs` outline

Deals are random, so the script reads the page rather than expecting fixed cards.

1. Pair two phones; A starts a To 61 match. `shot('deal')`.
2. On A lift two cards, press **Undo**, lift two again and press **Lay it down**. Expect A's status to say it is waiting, B's crib stack to count 2,
   and no `data-card` on B outside B's own six cards.
3. B lays two. Expect the same `cut` face on both. `shot('cut')`.
4. Loop: on the phone with a `data-playable` card, play the first one. After each, expect `count` to agree on both phones. Stop when `show-panel`
   appears on both. Fail after 20 steps. `shot('show')`.
5. Tap each chip of the first block; expect at least two lifted cards (one for nobs). Dismiss on both; expect six new cards each and the other
   name on the crib tag.
6. Reload B mid-deal; expect the same table and no show panel.
7. Start solo with Count it yourself at Ripple; play one deal; expect `count-panel`, no visible total, then the panel with "You found".
   `shot('count')`.

### 11.7 v1 and later

**v1, in build order:** complete rules at 121 and 61; sealed partner matches with parallel discards, automatic go and last card; solo at three levels;
itemised show with tappable chips; Count it yourself; Head Start; rules pages; feats, luck lines and score lines; sound and motion of section 8; tests and e2e.
If time runs out, ship without the `count-it` preset and toggle rather than with a rough one, and tell core's owner so the catalog hides it.

**Later:**

1. **Second look.** After the show, a button "Another way to keep it?" ranks my 15 splits by average value using `keepValues` (already written for Swell):
   "You kept 7.2 on average. Holding the 5 made 9.1." Private to me, never automatic.
2. Double games: value 2 when the loser is under 91 (or under 31 in the short game), with a kinder name than the traditional one.
3. One-phone mode with the curtain once `TABLE_CAPS.tabletop` is true: a curtain before each hand is shown, none during the show.
4. Claiming what your partner missed, as a mutual opt-in on top of Count it yourself.
5. A race to the *lowest* score, and the older five-card game to 61.
6. Cutting for the first deal as a small shared ritual.

### 11.8 Risks

- **The show panel and the playback queue.** The commit that ends a deal also deals the next one. If the panel is built as an animation, the watchdog will
  cut it off, or the new hand will flash behind it. Build it as state (3.4) and test Catch-up across two deals first.
- **Leaks.** Three places could reveal a hand: a card id in a discard code, an auto-played middle card, and the DOM. Slots, 4.6's `forced` rule and
  `viewFor` close them; checklist 4 guards them.
- **Spoilers in Count it yourself.** Turn bar scores, the peg track, the move log and Catch-up lines could all show totals. `viewFor` (4.8) covers
  the first two and quiet events (4.7) the rest. Check all four by eye.
- **Too many visits.** If async play still feels slow in use, the next lever is letting a partner queue a reply, not removing the go rules.
- **Scoring order bugs** look right most of the time. Do not refactor `apply` without V-all, D1–D6 and the golden matches green.

## Changes

Quality pass after the kits were built (rules, state and move codes are unchanged; hand scores, pegging runs, scripted deals and the four
golden matches of 11.4 were recomputed with the built kits and match):

- "To 61" is preselected through `defaultPresetId`.
- `def.ts`: `coach`, `ownSounds`, `bothStatus`, `CARD_OPTIONS`, `bot.card`, `bot.lines`; `luck` takes `names`.
- 6.5: three lines come from `coach`, two from the View; one line lost its name. 11.5: A1 to A3 settled, A9 added.
