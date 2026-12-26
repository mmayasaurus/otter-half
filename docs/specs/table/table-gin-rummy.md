# Gin Rummy — `table-gin-rummy`

| | |
|---|---|
| Kind | feature |
| Size | L (about 1,770 lines plus 550 of tests and scripts) |
| Priority | 1 |
| Route | `/f/table-gin-rummy` |
| Kits | `table-core-kit`, `table-shell-kit`, `table-bot-kit`, `table-cards-kit` |
| Code | `src/features/table-gin-rummy/` |
| Binding inputs | `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/table/_overview.md` (**Overview §n**), the four kit specs (**Core §n**, **Shell §n**, **Bot §n**, **Cards §n**), `docs/research/table--classic-games-catalog.md` §4.2 and §6.4 |

Gin rummy is a traditional public-domain game under its generic name. The deck, table, copy and scoring sheet are
our own. Nothing here imitates a particular app, casino or printed score pad, and there is no gambling frame.

Four choices in this spec go beyond the architect's brief or read a kit rule narrowly. They are flagged where they
appear and collected in 11.5: a **One hand** preset (2.4), one-tap draws that are final and an unseen discard that
is not (both 4.8), and a cap of 24 deals that guarantees every match ends (4.7).

---

## 1. Summary and fantasy

Ten cards each, one drawn, one let go, and a hand that slowly turns from rubble into three neat little families.
Then somebody raps on the driftwood and both hands go face up. Gin Rummy is the card game couples play for
decades because it asks for very little and remembers a lot: one of you never lets a seven go, the other always knocks too soon.

The table does the fiddly part. Melds arrange themselves, your unmatched total is always on show, lay-offs are
found for you, and every point is written out in a line you can check. What is left is the part that belongs to
the two of you: what to take, what to let go, and when to knock.

**The first thirty seconds.** Cards riffle out alternately and turn face up as they land. Your hand gathers
itself: any meld you were dealt slides together under a small bracket, and a plain number says how far you have to
go ("Unmatched 41"). One card sits face up in the middle with one question under it: take it, or pass?

**After a month.** You know each other's habits, and the game rewards that. A record builds up, house rules get a
name, a gin is a story in the feed, Surge remembers what you picked up, and a single hand fits in the gap between
two messages.

---

## 2. Modes and two-player model

Versus, turn-based, hidden hands. Both hands and the stock are sealed state on the honour table (Overview §3.5).

### 2.1 Modes

| Mode | v1 | Notes |
|---|---|---|
| `partner` | yes | Async by default; the same match turns live when both are in it. |
| `solo` | yes | Against the Tide at Ripple, Swell or Surge. Fully offline. Shell slot `main`. |
| `tabletop` (one phone) | when the kits switch it on | `TABLE_CAPS.tabletop` is false in core v1. The View reads only `me` and `view`, so it needs no change; the shell's `Curtain` covers each hand-over. |
| `team` | never offered | Hidden hands. Core offers team mode only for games without `viewFor`. |

### 2.2 One turn is one visit

A turn is **two commits by the same seat**: a draw (reveals a card, final) and then a discard or a knock. The seat
flips only after the second, so the partner gets exactly one "your turn" per visit. Nothing about the first
commit needs the other phone: the next stock card was fixed when the hand was dealt.

### 2.3 What each partner sees

Sam is seat 0, Robin is seat 1. Robin is away.

| Moment | Sam's phone | Robin's phone |
|---|---|---|
| Sam opens the match | Catch-up plays Robin's last turn: a **card back** flies from the stock to Robin's hand, or the face-up discard does; then Robin's discard lands. Then "Your go". | — |
| Sam taps **Stock** | Committed at once by compare-and-set. The card flies into Sam's hand face up with a "new" dot; melds regroup; the total updates. | Nothing yet. No notification: the seat has not flipped. |
| Sam closes the app here | On return the drawn card is still in hand and Sam still has a card to let go. | Robin sees "Sam's go" and Sam's hand as 11 backs. |
| Sam lifts K♣ | The card rises, the total previews what is left, the turn bar offers **Lay it down**. Local only: never written, never sent. | Nothing, even if Robin is in the match. |
| Sam lays it down | K♣ lands on the pile. "Robin's go", with **Take it back** until Robin looks. | One "your turn" item. |
| Robin opens the match | **Take it back** disappears once Robin's Catch-up has finished. | Two steps: "Sam draws from the stock", "Sam lets the K♣ go". Then Robin's go, with K♣ on offer. |
| Sam knocks | The showdown plays on Sam's phone at once, Robin's lay-offs included, then the hand panel, then the next deal. | Catch-up plays the same showdown from Robin's side, then the same panel. |
| Both in the match | Commits arrive in about a second and animate without Catch-up chrome. A discard has already been confirmed with **Lay it down**, so it is final once it lands: the other phone sees it at once. | The same. |

**No ghosts.** A considered discard would leak a card. Core and the shell already switch ghosts off for games with
`viewFor`; this module must not send anything on a channel itself.

**Races.** Only one seat may act at any moment, so two phones can never both move legally. Two devices of the
same member can: compare-and-set lets one draw land, the other gets `stale` and shows the newer position. The card
is the same either way.

### 2.4 When the partner is away

- **Their go:** look over your hand, re-sort, regroup, look back through the pile (3.6), take back an unseen discard,
  or play the Tide. The screen says "Robin's go. We'll let you know when it's yours." Nothing counts the days.
- **I am offline:** the cached position is readable and the hand can be arranged. A draw or discard is held by the shell
  with its own banner. Solo works in full.
- **Match length is honest.** Measured with a reference bot, one hand is about 14 discards in total (one hand in ten
  is over by 7, one in ten passes 25). That means:

| Preset | Hands (average) | Goes each (average) | Good for |
|---|---|---|---|
| One hand | 1 | 8 | a day apart |
| To 50 | 4 to 5 | about 35 | a long evening, or a slow week |
| Classic, to 100 | about 9 | about 70 | the sofa, or a match that keeps you company for a season |

  Because Classic is long when played apart, v1 adds **One hand** beside the two presets in the brief. It is a data
  entry, not extra engine work. Preset blurbs state the length so nobody is surprised.

---

## 3. Screens and flows

The shell supplies the route, lobby, new-match sheet, header, turn bar, Catch-up, move log, rules sheet, comfort
sheet and result card. This module supplies `def` and `View`. All states in Shell §4.15 apply unchanged.

### 3.1 Lobby and new-match sheet (shell)

- Presets in order: **Classic**, **To 50**, **One hand** (6.3). Our Rules shows the four specs of 4.2.
- Head Start is offered by the shell only to the trailing partner of a lopsided run.
- Not paired: practice and rules work; the partner card is a `PartnerGate`.

### 3.2 The table (`View`)

One column, no page scroll. Heights at 360 px wide; the shell gives about 436 px of View at 360 × 640.

| Region | Height | Contents |
|---|---|---|
| Far side | 60 px | `<OpponentHand count name zone="opp">` with the numeral. |
| Middle | 126 px | `<Pile label="Stock" zone="stock" faceDown>` and `<Pile label="Discard" zone="discard">`, centred, 24 px apart. Left corner: **Last hand** (after the first finished hand). Right corner: **Look back** (once the pile has two or more cards or anyone has taken a discard). Both are 44 px text buttons. |
| Strip | 44 px | Left: the unmatched total. Right: one control: **Pass**, **Knock**, or **Arrange**. |
| Hand | up to 195 px | `<Hand zone="hand" groups sortButton>`; ten cards in one row, eleven in two rows (kit layout). |

`layout = { multiStep: true, minViewPx: 425, primaryLabel: 'Lay it down', ownSounds: true }`. `multiStep` is used because it makes
lift-then-lay behave the same whether or not the partner is present (4.8). If `--table-view-h` is under 425 px,
the piles use `size="sm"` and the middle region shrinks to 96 px. Nothing is ever clipped or scrolled.

`comfort.leftHanded`: the strip's two halves swap; the hand mirrors itself (kit).

### 3.3 What the View shows in each phase

| Phase, my go | Piles | Strip control | Caption (when hints are on) |
|---|---|---|---|
| `offer` | Discard glows, action "Take". Stock is disabled. | **Pass** | "Take it if it helps. Passing costs nothing." |
| `draw` | Both glow: "Draw", "Take". | **Arrange** | "One from the stock, or the one you can see." |
| `draw` after both passed | Only the stock glows. | **Arrange** | "You both passed, so this one comes from the stock." |
| `shed` | Neither glows. The discard pile is a target once a card is lifted. | **Knock** if eligible, else **Arrange** | "Now let one go." |
| `shed`, gin possible | as above | **Gin!** (same control, `accent`, one gentle pulse) | none |

Off turn, both piles are inert and the strip shows **Arrange**. During playback every control is disabled. When the
match is over the strip is empty and the middle and hand regions are replaced by the final showdown (3.5).

**Unmatched total.** Always a numeral with a word, never a bar alone.

| Situation | Text |
|---|---|
| 10 cards | "Unmatched 23" |
| 11 cards, nothing lifted | "Unmatched 23 at best" (lowest total any legal discard would leave) |
| 11 cards, a card lifted | "Unmatched 27 without the 4♣" |
| Total within the knock limit | the same text plus " · can knock", in `text-good` |
| Total is 0 | "All matched" |

The number describes the arrangement on screen. With my own grouping (3.4) it can be higher than the best, and
then the button **Tidy (12)** appears next to it, showing the better total.

### 3.4 Interactions

**Draw.** One tap on a pile. `propose({ t: 'draw' }, { direct: true })`, `propose({ t: 'take' }, { direct: true })` or
`propose({ t: 'pass' }, { direct: true })`. Each commits at once and is final.

**Discard.**

1. Tap a card: it lifts. If it is a legal discard the View calls `propose({ t: 'discard', card })`. The turn bar shows
   **Lay it down** and **Undo**.
2. Tap the lifted card again, tap the discard pile, or press **Lay it down**: the discard commits. The first two call
   `propose` with the same move; the shell applies its 350 ms guard and the member's "always confirm" setting.
3. Tap another card: the lift moves. **Undo** lowers it.
4. Drag a card up: same as step 1. It becomes the proposal and the turn bar confirms it.

The lifted card is **derived from `proposed`**, not kept twice: `selected = proposed && 'card' in proposed ?
[proposed.card] : localLift`. `localLift` exists only for planning when a proposal is not possible (off turn, or
before drawing). Do not use the kit's `useHandSelection` here; it clears its selection before calling `onPlay`,
which would lower a card the shell is still holding. Clear `localLift` when the hand's cards change.

The card just taken from the pile cannot be let go this turn: it is dimmed, and tapping it calls `why`.

**Knock.** The control appears when at least one legal discard leaves a total within the limit.

1. Tap **Knock**: the View picks the first `knock` in `knockOptions` (4.4), lifts that card, brackets the melds, sets the
   other cards slightly apart, and proposes the knock. The control becomes **Not yet**.
2. The strip reads "Knock with 6". The turn bar shows **Lay it down** with the shell's note "Can't be taken back".
3. Tap a different card: if it leaves a total within the limit, the knock is re-proposed with that card. If not, knocking
   switches off, the card becomes an ordinary discard proposal, and `why` says "Letting the 4♣ go leaves 14. Ten or
   less to knock."
4. **Not yet** calls `cancel()`.

Only the turn bar button commits a knock. A second tap on the card never does (Shell §4.6, `explicit`).

**Arrange.** A local mode for people who see their hand differently.

- `Hand` switches to `multi`; tapping lifts several cards.
- **Make a meld** is enabled when `meldKind(lifted)` is not null. It forms that group. Cards leave any group they were
  in, and an old group that is no longer a meld dissolves into loose cards.
- **Split** is enabled when every lifted card is in one group; it dissolves that group.
- **Tidy** returns to automatic grouping. **Done** leaves the mode.

Grouping is device-local React state for the current hand, and is never synced: how you see your hand is private. A
new card joins the loose cards; a manual group survives until one of its cards leaves. After a reload grouping is
automatic again. If I knock with my own groups they are the melds that go on the table (4.4).

**Sort** is the kit's button and orders the loose cards. `useHandOrder(matchId + '.' + me, cards)` remembers it on the
device.

### 3.5 The showdown and the hand panel

A knock's events play in the View in at most 2.5 s at 1× (8), then `onPlayed()` is called.

**The hand panel** then covers the View area (not the turn bar, header or menu). It is local UI, not a shell sheet.

- **Rule for opening:** keep `shownNo` in a ref, initialised on mount to `view.last?.no ?? 0`. When `playing` is null, `phase`
  is not `'catchup'`, the match is not over, and `view.last` has a higher `no`, open the panel and set `shownNo`. This one
  rule covers my own knock, a Catch-up, a skipped Catch-up, and a knock followed by further commits in the same run.
  A reload does not reopen it; **Last hand** does.
- **Contents, top to bottom:** headline (6.4); both hands as `<MeldRow size="sm" owner>` with the unmatched cards in `loose` and
  laid-off cards marked `fresh`; the itemised score; `RaceTrack` to the target with the previous scores; who deals next.
- **Button:** **Deal me in** when the panel opened by itself, **Back to the table** when opened from **Last hand**.
- Closing it with **Deal me in** plays the opening deal of the new hand once, as decoration (4.9). My `hand` region stays
  covered until then, so the new hand arrives in the right order.

Itemised score, Sam's and Robin's columns side by side, rows only when they apply:

| Row | Example |
|---|---|
| Unmatched cards | 4 · 19 |
| Laid off | — · 9♦ (−9) |
| Left | 4 · 10 |
| Difference | 6 |
| Undercut bonus / Gin bonus | 25 |
| Points | 6 |

"Unmatched cards" is what the final arrangement leaves **before** lay-offs, "Left" is after. "Difference" and "Points" appear in
the column of whoever scored. Scroll inside the panel if text is scaled up.

**The last hand.** When the knock ends the match the panel does not open. The View keeps the final showdown on the table: both
sides' `MeldRow`s, far side on top. The shell raises its result card over the lower part with `scoreLines` and `luck`; **Look
at the board** returns to the showdown.

### 3.6 Look back

A platform `Sheet`: the current hand's discard pile in order, newest first, as `CardChips` rows of eight, then "Robin picked up:
7♥ 8♥" and "You picked up: …" listing only cards still in that hand. All of it is public already (it is in the move log).
A pile may be browsed because a match can last weeks; nobody should lose for forgetting a card from Tuesday.

### 3.7 States

| State | What shows |
|---|---|
| Loading, missing, error, offline, shelved | the shell |
| New match, my go | The opening deal plays once per mount if the hand is untouched (`turns === 0`, `passes === 0`, `phase` is not `'shed'`), then `offer`. |
| New match, their go | The deal plays, then "Robin's go. We'll let you know when it's yours." The hand can be arranged. |
| Washed-out hand | Caption "Nobody knocked, so that hand is washed out. Fresh cards." The deal plays; no panel; scores unchanged. |
| Called off or agreed draw | The View stays non-interactive in the last position. `session.outcome` can be set while `view.phase` is not `'over'`: read `ViewProps.phase`, never assume a `last` hand exists, and never draw a showdown that did not happen. |

---

## 4. Rules and mechanics

### 4.1 Cards, melds, values

- One 52-card deck, no jokers. `CardId`s and helpers from the cards kit with its default options.
- Value: `pipValue`. Ace 1, 2 to 10 face value, jack, queen, king 10. **Ace is low only:** A-2-3 is a run, Q-K-A is not.
- A **set** is three or four cards of one rank. A **run** is three or more consecutive cards of one suit. A card is in at most one meld.
- **Unmatched** cards (traditionally deadwood) are the cards in no meld. User-facing copy says "unmatched"; the rules sheet
  introduces the traditional word once.

### 4.2 Rules and presets

```ts
export interface GinRules {
  target: 1 | 50 | 100 | 150;
  ginBonus: 20 | 25;
  undercut: 10 | 20 | 25;
  upcard: 'offer' | 'open';
}
```

| Key | Kind | Label | Options | Default | Help |
|---|---|---|---|---|---|
| `target` | choice | Play to | 1 "One hand", 50, 100, 150 | 100 | "First to reach it after a hand wins." |
| `ginBonus` | choice | Bonus for gin | 20, 25 | 25 | "On top of your partner's unmatched cards." |
| `undercut` | choice | Bonus for an undercut | 10, 20, 25 | 25 | "For matching or beating a knock." |
| `upcard` | choice | First card | `offer` "Offered to each of you", `open` "Straight in" | `offer` | "Straight in skips the passing: whoever goes first takes it or draws." |

| Preset id | Kind | Rules |
|---|---|---|
| `classic` | classic | `{}` |
| `quick` | quick | `{ target: 50 }` |
| `one-hand` | quick | `{ target: 1, upcard: 'open' }` |

Catalog correction for core (Core §6.1 lets a game spec correct its own row): add `one-hand` "One hand" (kind `quick`) after
`quick`, and list `oklahoma` and `straight` only once they ship (11.6). `id: 'quick'` stays as it is.

### 4.3 State, moves, events

```ts
export type Phase = 'offer' | 'draw' | 'shed' | 'over';

export interface GinState {
  rules: GinRules;
  base: SeedCursor;                       // never advanced; deal n uses fork(base, 'deal-' + n)
  no: number;                             // deal number from 1, washed-out hands included
  dealer: Seat; turn: Seat; phase: Phase;
  passes: 0 | 1 | 2;                      // passes on this hand's first upcard
  turns: number;                          // discards made in this hand
  hands: [CardId[], CardId[]];            // SECRET per seat
  stock: CardId[];                        // SECRET; last element is the top
  discard: CardId[];                      // public; last element is the top
  took: CardId | null;                    // card taken from the pile this turn; may not be discarded; public
  picked: [CardId[], CardId[]];           // cards taken from the pile and still in that hand; public
  limit: number;                          // most unmatched points allowed to knock: 10 in v1
  mult: 1 | 2;                            // 1 in v1
  score: [number, number];
  lines: HandLine[];                      // one per finished deal; public
  last: Showdown | null;                  // newest scored hand, in full; public
  tally: [Tally, Tally];                  // SECRET per seat until the match is over
  end: { winner: Seat | null; reason: 'target' | 'worn-deck' } | null;
}
export interface Tally { open: number; deals: number; draws: number; helped: number }
export interface HandLine { no: number; how: 'knock' | 'undercut' | 'gin' | 'void'; by: Seat | null; to: Seat | null; points: number }
export interface Showdown {
  no: number; how: 'knock' | 'undercut' | 'gin'; by: Seat; to: Seat;
  melds: [CardId[][], CardId[][]];        // by seat, as laid down, before lay-offs
  loose: [CardId[], CardId[]];            // by seat, unmatched before lay-offs
  laid: { card: CardId; meld: number }[]; // the other player's cards onto melds[by], in order
  left: [number, number];                 // by seat, unmatched total after lay-offs
  diff: number; bonus: number; mult: 1 | 2; points: number;
  before: [number, number];               // scores before this hand
}

export type GinMove = { t: 'pass' } | { t: 'take' } | { t: 'draw' }
  | { t: 'discard'; card: CardId } | { t: 'knock'; card: CardId; melds?: CardId[][] };

export type GinEvent =
  | { t: 'pass'; seat: Seat }
  | { t: 'take'; seat: Seat; card: CardId }
  | { t: 'draw'; seat: Seat; left: number; secret?: { card: CardId } }   // core strips `secret` for the partner
  | { t: 'discard'; seat: Seat; card: CardId }
  | { t: 'knock'; seat: Seat; card: CardId; gin: boolean; total: number }
  | { t: 'show'; show: Showdown }
  | { t: 'score'; seat: Seat; how: 'knock' | 'undercut' | 'gin'; points: number; score: [number, number] }
  | { t: 'void'; no: number }
  | { t: 'deal'; no: number; dealer: Seat; up: CardId }
  | { t: 'over'; winner: Seat | null; score: [number, number]; reason: 'target' | 'worn-deck' };
```

The state is under 4 KB of JSON at its largest, before sealing. Hands are kept in dealt order plus additions; display order is
the View's business and must never influence the state.

**Encoding.** `p`, `t`, `d`, `x:KC`, `k:KC`; a knock with chosen melds is `k:KC|7D8D9D|4S4H4C`. Codes are `cardCode`. The encoded
draw is a bare `d`, so a turn document never holds a hidden card. The longest knock (three melds, ten cards) is 27 characters.

### 4.4 The engine (`rules.ts`)

**`setup(rules, seed, { firstSeat, headStart })`.** `base = seed`, `dealer = otherSeat(firstSeat)`, scores 0–0. With a head start
`plus-20` and a target above 1, that seat starts on 20. Then `dealHand(1)`.

**`dealHand(no, dealer)`.**

1. `d = deal(fork(base, 'deal-' + no), freshDeck(), [10, 10])`. `d.hands[0]` goes to the **non-dealer**, `d.hands[1]` to the dealer.
2. `up = drawTop(d.stock)`; the drawn card starts the discard pile; 31 cards remain in the stock.
3. `turn = non-dealer`; `phase = rules.upcard === 'offer' ? 'offer' : 'draw'`; `passes`, `turns` 0; `took` null; `picked` empty.
4. For each seat add `bestMelds(hand, pipValue).total` to `tally.open` and 1 to `tally.deals`.

**`toMove`** is `null` when `end` is set, else `turn`.

**Legal moves** for the seat to move:

| Phase | Moves |
|---|---|
| `offer` | `take`, `pass` |
| `draw` | `draw`; and `take`, unless both have passed and no card has been discarded yet (`passes === 2 && turns === 0`) |
| `shed` | `discard` for every card in hand except `took`; `knock` for each of those cards whose removal leaves `bestMelds(rest, pipValue).total <= limit` |

`legalMoves` lists knocks without `melds`. A knock carrying `melds` is also accepted by `apply` if it passes the checks below; it is
the one move that is legal without being listed, and this is safe because the shell skips its list check for `multiStep` games.

**`apply`:**

- **`pass`** (offer): `passes += 1`. After the first pass `turn` goes to the dealer, still in `offer`. After the second, `turn` goes to the
  non-dealer in `draw`. Event `pass`.
- **`take`**: top discard moves to the hand; `took = card`; add it to `picked[seat]`; `phase = 'shed'`. Event `take`.
- **`draw`**: `drawTop(stock)`; the card joins the hand; `took = null`; `phase = 'shed'`. `tally.draws += 1`, and `tally.helped += 1` if the best total
  over all 11 possible discards is lower than the total before drawing. Event `draw` with `left = stock.length` and `secret: { card }`.
- **`discard`**: reject `took`. Remove the card (also from `picked`), push it to the pile, `took = null`, `turns += 1`. Event `discard`. Then:
  - if `stock.length <= 2` or `turns >= 60`: the hand is **void**. Push `{ how: 'void', by: null, to: null, points: 0 }`, event `void`, go to *next deal*
    with the **same dealer**;
  - otherwise the other seat is to move in `draw`.
- **`knock`**: reject `took`. `rest = hand − card`. If `melds` is given: every meld must pass `meldKind`, use only cards of `rest`, and share
  none. If not given, `melds` is `bestMelds(rest, pipValue).melds`. The value of the cards in no meld must be `<= limit`. Then resolve the showdown.

**Showdown.** Let K be the knocker, D the other seat, `k` K's unmatched total. The knocking discard is not part of any hand.

| Case | D's arrangement | Result |
|---|---|---|
| `k === 0`: **gin** | `bestMelds(handD)`; **no lay-offs** | K scores `d + ginBonus` |
| `k > 0`, `d > k` | `bestMeldsAfterLayoffs(handD, meldsK)`; `d` is after lay-offs | K scores `d − k` |
| `k > 0`, `d <= k`: **undercut** | as above | D scores `k − d + undercut` |

`points = (diff + bonus) × mult`. Gin cannot be undercut, even by a hand that is also fully matched. Lay-offs go only onto the
knocker's melds, never the reverse, and are always applied for D in the way that leaves D the lowest total. `loose[D]` holds D's
unmatched cards before lay-offs (`deadwood` plus the laid cards). Events in order: `knock`, `show`, `score`, then `over`, or `deal`.

**Next deal.** The match ends (`phase = 'over'`) when

1. the seat that just scored has `score >= rules.target`: reason `target`, that seat wins; or
2. this was deal 24 (`no === MAX_DEALS`): reason `worn-deck`, the higher score wins, level scores are a draw.

Otherwise deal `no + 1`. **Whoever scored the hand deals the next one**, so the other partner goes first. This matches the table's
"loser starts" habit, and after an ordinary knock it means the match passes naturally to the partner. After an undercut the
knocker goes first again, still in the same visit.

**`outcome`**: null until `end`; a win is `{ kind: 'win', winner, reason, margin: |score difference| }`, a level worn-out deck is
`{ kind: 'draw', reason: 'worn-deck' }`. **`scores`** is `score`.

**`knockOptions(state, seat)`** (exported helper): the `knock` moves sorted by total ascending, then by the discarded card's value
descending, then by id. The View and the bot both use it.

### 4.5 What each seat may see

`viewFor(s, viewer)` returns a copy in which, until `phase === 'over'`:

- `hands[x]` is `maskZone`d unless `x === viewer`; `stock` is masked for everyone;
- every field of `tally[x]` is `HIDDEN` unless `x === viewer`;
- a `'spectator'` sees neither hand and neither tally.

Everything else is public. `took` is public because it only ever names a card taken from the pile. Once over, nothing is masked.
`last` shows both hands of a **finished, knocked** hand; a washed-out hand is never shown. `eventFor` is not defined: core's default
rule strips `secret` for everyone but the seat that drew.

The View finds its own newly drawn card in `e.secret?.card`, and uses `HIDDEN` when `secret` is absent, so the partner's draw flies as a back.

### 4.6 Things people ask about (each is a unit test)

| Question | Answer |
|---|---|
| All 11 cards are matched after I draw | You must still let one go. One meld always has a spare end card, so gin is always available. No extra bonus in v1. |
| I can knock but do not want to | Just discard. Nothing forces a knock, including at zero. |
| My knock leaves exactly 10 | Allowed. |
| Both end on the same total | Undercut: the knocker needed to be lower. |
| Can I let go the card I just took? | No. A card drawn from the stock may be let go at once. |
| Both pass the first card | The non-dealer draws from the stock. The passed card can be covered but not taken by them on that turn. |
| The dealer takes the first card after a pass | The dealer lets one go and play continues with the non-dealer, who may take that discard. |
| Two cards are left in the stock | After that turn's discard the hand is washed out. The same turn can still end in a knock. |
| Head Start with One hand | Ignored: there is nothing to race to. |
| Can a Head Start alone win? | No. Only a hand that scores can end the match. |

### 4.7 Why a match always ends

Taking discards does not shrink the stock, so two stubborn players could trade cards for ever. A hand is therefore washed out at 60 discards
(the reference run's longest natural hand was 35), and a match is settled after 24 deals (the longest natural match to 150 took 22).
Hard bound: 24 × (2 + 60 × 2) = 2,928 commits, so tests use `maxCommits: 3000`. Neither limit is likely to be met by people; each has
a line of copy in case.

### 4.8 Confirming and undoing

`reveals(s, m)`:

| Move | `reveals` | Effect in the shell |
|---|---|---|
| `draw` | true | explicit; the pile commits it with `direct: true`; never undoable |
| `take`, `pass` | true | the same one-tap, final behaviour |
| `discard` | false | preview, then lay it down; **Take it back** until the partner has looked. No undo chip when both are there: the shell starts the chip only for one-tap commits |
| `discard` when `stock.length <= 2` or `turns >= 59` | true | a fresh hand follows, so it needs the button and is final |
| `knock` | true | needs the button; final |

Two notes on Core §4.1 rule 7. `take` and `pass` uncover nothing by themselves; they are marked true so that all three draw-phase
choices are single labelled taps with one rule to learn, at the cost of not offering undo. A plain discard shows the partner one of my
cards, so read to the letter rule 7 would make it final too; it is marked false because undoing it never gives the **mover** new knowledge, and once the partner has looked it is gone. Both
readings work from the masked view, which is what the shell passes in.

`forced` is not defined. The only compulsory move (the stock draw after two passes) is a card arriving, and people like to turn over
their own cards.

### 4.9 Playing events

Zones: `stock`, `discard`, `hand` (mine), `opp`. Follow Shell §3.5: `view` is the position before the commit while `playing` is set.
Use `usePlayEvents(playing, onPlayed, run)` with the kit's `useCardAnimator(comfort.speed)`, call `anim.release()` in a layout effect when
`view` changes, and pass `quiet: true` for anything that is not my own commit.

| Event | Animation |
|---|---|
| `pass` | the upcard dips 4 px; the passer's side shows "Pass" for 500 ms |
| `take` | `{ t: 'draw', card, from: 'discard', to: 'hand' or 'opp' }` |
| `draw` | `{ t: 'draw', card: secret?.card ?? HIDDEN, from: 'stock', to: 'hand' or 'opp' }` |
| `discard` | `{ t: 'discard', card, from: mine ? { zone: 'hand', card } : 'opp', to: 'discard' }` |
| `knock` … `score` | the showdown, 8 |
| `void` | both hands and the pile `collect` towards the stock, 350 ms |
| `deal` | nothing during playback. The View plays `dealAnims` from its own state when the panel closes (or straight after a `void`), as decoration that blocks no input for longer than 1.6 s and can be tapped away. |

The commit that ends a hand has three or four events (`knock`, `show`, `score`, then `deal` or `over`; or `discard`, `void`, `deal`). For four, the
shell's watchdog allows 1,500 + 4 × 350 = 2,900 ms at 1×, so the showdown is budgeted at 2.5 s.

### 4.10 Messages

`describe(e, names)`; N is the acting name, O the other. Cards are written with `cardShort`.

| Event | Line |
|---|---|
| `pass` | "N passes on it." |
| `take` | "N takes the 7♥." |
| `draw` | "N draws from the stock." with " 9 left." added when `left <= 9` |
| `discard` | "N lets the K♣ go." |
| `knock` | "N knocks with 6." or "N knocks. That's gin!" |
| `show` | with lay-offs: "O lays off 7♥ and 8♥." Without: "Cards on the table." |
| `score` | knock "N scores 32." · gin "N scores 46 for gin." · undercut "Undercut! N scores 30." |
| `void` | "Nobody knocked. That hand is washed out." |
| `deal` | "N deals hand 4. The 5♣ is up." |
| `over` | "N gets there first, 104 to 81." or "The deck is worn out. N finishes ahead, 88 to 74." or "… level at 60." |

The draw line never names the card, on either phone: the move log can be read over a shoulder.

`IllegalMoveError` reasons and `explainIllegal(s, attempt, seat)` (attempt is a `GinMove`) share these lines:

| Case | Line |
|---|---|
| Any card or knock before drawing | "Draw first, then let one go." |
| Any pile after drawing | "You've drawn already. Now let one go." |
| Stock during the offer | "The first card is on offer. Take it or pass." |
| Taking after both passed | "You both passed on that one. This draw is from the stock." |
| Letting go the card just taken | "You just picked that one up. Let a different one go." |
| Knock too high | "That leaves 14. Ten or less to knock." |
| Bad chosen melds | "Those groups don't all match up. Tap Tidy and try again." |
| Not your go, or over | core's own messages |

### 4.11 The Tide (`bot.ts`)

`ruleBased` returning a **scored list**, so the kit's slips and noise apply. 100 units is five points, so **one point is 20 units**. The policy
sees only the masked view: its hand, the pile, `picked[other]`, counts and scores.

**Offer and draw.** Let `t0 = bestMelds(hand).total`, and `tTake` the lowest total after adding the upcard and removing any other card.
`fits` is true if an arrangement reaching `tTake` has the upcard in a meld.

- `take`: `fits ? 60 + 20 × (t0 − tTake) : −160`
- `pass` or `draw`: `0`

**Shed.** For each legal discard `c` with `total(c) = bestMelds(hand − c).total`:

- `discard c`: `−20 × total(c) − dangerWeight × danger(c)`
- `knock c`: `(total(c) === 0 ? 2000 : total(c) <= knockAt(stock.length) ? 600 : −600) − 20 × total(c)`

`danger(c)`: a cheap guess at how useful `c` is to the other hand. A card the Tide can place (own hand, pile) weighs 0; any other card
weighs 1, or 4 if `usesPicks` and it is in `picked[other]`. Sum the products of the two missing cards over the three possible sets with `c` and
every run of three containing `c`; cap at 12.

| | Ripple | Swell | Surge |
|---|---|---|---|
| `blunderRate` | 0.25 | 0.12 | 0.02 |
| `blunderSpan` | 200 | 200 | 60 |
| `evalNoise` | 60 | 40 | 6 |
| `dangerWeight` | 0 | 3 | 8 |
| `usesPicks` | no | no | yes |
| `knockAt(stock)` | 10 | 10 | 10 with 18 or more left, 7 with 10 to 17, 5 below that |

`thinkMs` keeps the kit's defaults. `disclosures`: Ripple "Ripple forgets which cards you picked up, and never worries about what it hands you." · Swell
"Swell forgets which cards you picked up." · Surge "Surge remembers what you picked up from the pile, as you can." `hint` stays on for solo if the shell
offers it.

Measured with a throwaway reference implementation of these numbers, matches to 50: Surge beat Swell in 78 % of 500, Swell beat Ripple in 72 % of 300,
Surge beat Ripple in 92 % of 300. Treat them as evidence that the ladder has real steps, not as targets to the point.

### 4.12 Head Start

One option: `{ id: 'plus-20', label: 'Starts with 20 points', apply: () => ({}) }`; `setup` does the work from `ctx.headStart`.

---

## 5. Data model

This module **writes no documents and opens no channels**. Core stores everything.

| Collection or channel | Shape | Private | Write |
|---|---|---|---|
| `table-gin-rummy.matches/{matchId}` | `TableMatchDoc` with `table.game: Sealed<GinState>`; `lastRun.events` and `back.game` are sealed too | no, masked (honour table) | compare-and-set, every commit |
| `table-gin-rummy.turns/{matchId}.{nnnn}` | `TurnDoc`, `move` as encoded in 4.3 | no | in the same batch as its commit |
| `table-gin-rummy.solo/{memberId}.main` | `SoloDoc` with a plain `GinState` | **yes** | optimistic set; works offline |
| `table-core-kit.index`, `.results`, `.rules` | core's shapes; `scores` is the match score | no | core |
| `table-core-kit.live.<matchId>` | nothing from this game | — | — |

Private and sealed platform documents are deliberately not used for hands: the partner's phone must be able to resolve a knock while I am away.

Device-local only: hand order (the kit, through `@/core/prefs`), manual groups, lifted cards, `shownNo`. None of these may reach a document or channel,
because an arrangement gives away melds.

`GinState` has no version field; bump `game.version` (starts at 1) when a shape or rule changes. Adding a rule key later must treat a missing key as its default.

---

## 6. Content needed

All strings live in `content.ts` as plain data. Tone: a kitchen table after dinner. Warm, dry, brief; never gloating; no casino words.

### 6.1 Rules pages (final copy, six pages)

| # | Title | Body | Demo |
|---|---|---|---|
| 1 | What you're after | "Ten cards each. Match them into **sets** (three or four of a rank) and **runs** (three or more in a row, one suit). Whatever is left over is unmatched, or deadwood if you're feeling traditional. Less is better." | Ten loose cards gather into two melds and four strays. |
| 2 | Your go | "Draw one: the hidden card from the stock, or the one you can see. Then let one go. You can't hand back the card you just picked up." | Stock to hand, hand to pile, looping. |
| 3 | The first card | "At the start, one card is turned up. Whoever goes first may take it or pass, then the dealer may. If you both pass, the first player draws from the stock." | The upcard with a Pass on each side. |
| 4 | Knocking | "Unmatched cards adding up to **10 or less**? Knock. You both lay your cards down, and your partner may add strays to your melds. Lower total scores the difference." | A knock, two lay-offs, the sum. |
| 5 | Gin and undercuts | "Nothing unmatched at all is **gin**: a bonus of 25, and no strays may be added. But if your partner's total matches or beats your knock, that's an **undercut**, and the points and a bonus are theirs." | Two small score cards. |
| 6 | How scoring works | "Aces count 1, face cards 10, the rest their number. Aces are low: A-2-3 runs, Q-K-A doesn't. First to 100 wins. If only two cards are left in the stock, the hand is washed out and dealt again." | `RaceTrack` moving from 40 to 72. |

Pages 5 and 6 state the default numbers; the match header chips show any house rules. The shell adds the honour line to the last page. Demos use small
fixed hands with `MeldRow`, `Pile` and `PlayingCard`; static under reduced motion.

### 6.2 Coach lines (eight; the captions in 3.3 are separate)

The builder writes eight, each at most 70 characters, one idea each, none telling a player which card to choose. They reach the shell through
`def.coach(view, me)`, a pure function that shows a line when I hesitate for six seconds. It returns `null` in `offer`, and otherwise
`COACH[(view.no * 2 + (view.phase === 'shed' ? 1 : 0)) % 8]`; the shell limits it to once per position
and three per match. The captions of 3.3 are the View's own text and stay on screen. Examples:

1. "Face cards are heavy. If a pair of kings hasn't grown by mid-hand, let them go."
2. "Middle cards make the most runs. Sevens have many friends."
3. "Taking a face-up card tells your partner something. So does leaving it."
4. "An early knock at nine often beats a late one at two."
5. "Look back shows what's gone. No need to remember Tuesday."

### 6.3 Presets, tile, catalog

| Item | Text |
|---|---|
| Classic | "To 100, knock at 10. A long, friendly game." |
| To 50 | "The same rules, half the road." |
| One hand | "A single hand decides it. About eight goes each." |
| `feature.ts` | title "Gin Rummy", tagline "Draw, discard, and know when to knock.", icon "🃏", keywords `['cards', 'gin', 'rummy', 'knock', 'melds', 'deck']` |

### 6.4 Hand headlines

Twenty-four in total: six each for a knock, an undercut, a gin and a washed-out hand (the last set replaces the caption in 3.7). At most 48 characters, `{w}`
is who scored and `{l}` the other partner. Every line must read well on **both** phones and laugh with the pair, never at one of them. The line is chosen by
`nextInt(fork(base, 'line-' + no), 6)`, so both phones show the same one. Examples:

| Kind | Lines |
|---|---|
| knock | "{w} knocks, and the table listens." · "Tidy work, {w}." |
| undercut | "{l} knocked. {w} was already home." · "Never knock on a quiet door." |
| gin | "Gin! Every card spoken for." · "{w} left nothing on the driftwood." |
| washed out | "Nobody blinked. Fresh cards." · "The stock ran dry before the nerve did." |

### 6.5 Feats

| id | Condition | Line | Feed |
|---|---|---|---|
| `gin` | the winner scored at least one gin | "Gin in hand 3" (the first) | yes |
| `double-gin` | one seat scored two or more gins (replaces `gin`) | "Gin, twice over" | yes |
| `undercut` | any undercut | "Undercut in hand 2" | no |
| `comeback` | the winner once trailed by 40 or more; not in One hand | "Came back from 46 behind" | yes |
| `photo-finish` | target 50 or more and margin of 5 or less | "Five points in it" | no |
| `whisker` | a hand scored exactly 1 point | "Won a hand by a single point" | no |

`featsOf(final)` is pure and derives everything from `lines` and `score`. When the winner had a Head Start, `comeback` counts from the 0–20 start.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

This module calls no platform service. It gives core `scores`, `outcome`, `feats`, `scoreLines` and `luck`.

- **Rewards** (weight 3, floor 6 commits each, paid once by core): a finished partner match pays **12 Shells to each partner** and 15 Bond XP, win, lose or
  draw. The first ever adds the passport stamp (10 Shells each, 1 Pearl, 20 XP). Solo: 1 Shell, at most 5 a day. A One hand match that ends within two
  turns each falls under the floor and pays nothing; the result card simply shows no reward line. Platform daily caps cover repeated short matches.
- **Notifications:** core's "Your turn in Gin Rummy", once per seat flip, body "Sam made a move · 43 – 28". Not after the draw half of a turn, and not when
  the knocker starts the next hand. No hand, card or total ever appears in a notification.
- **Feed:** core's one line per finished partner match with the first `feed: true` feat, for example "finished Gin Rummy — this one goes to Sam, 104 – 81 ·
  Gin in hand 3". Single hands, washed-out hands and solo games never post.
- **Stats:** core's plays, wins, draws, best score, first or second mover, Head Start apart, solo by level.
- **`scoreLines(final)`:** one row per scored hand, "Hand 3 · gin", points in the scorer's column and "–" in the other; washed-out hands are left out. With
  more than eight rows the oldest merge into "Hands 1–4" with their sums. With a Head Start the first row is "Head Start". For One hand, show the rows of the itemised score instead.
- **`luck(turns, final, names)`** reads the unmasked `final.tally` and ignores `turns`; `names` fills the headline:

| Line | Values | Expected |
|---|---|---|
| Unmatched when dealt, average | `round(open / deals)` | "about 57" (mean of 20,000 seeded deals: 56.6) |
| Stock draws that helped | "11 of 18" | none |

  Headline: compare the dealt averages; a gap under 6 gives "The deck was even-handed." and otherwise "The deck was kinder to Sam." Returns null for a match with no scored hand.

---

## 8. Juice and delight

All through `@/core/fx`; durations at 1×.

| Moment | What happens |
|---|---|
| Deal | Kit riffle, then 20 cards alternate out 70 ms apart; mine turn up as they land, then slide into groups. A dealt meld gets a soft bracket and one quiet `match`. |
| A card that fits | When a drawn card completes or extends a meld, the group closes around it in 180 ms with `sfx.play('match', { volume: 0.5 })`. Only on my phone, only for my cards. |
| The number falls | "Unmatched" rolls down over 250 ms. Crossing the limit turns it `good` with a small `tick`. Never a sound when it goes up. |
| **The knock** | The signature. The knocker's card lands, then two low raps (`sfx.tone(150, 0.07)`, 140 ms apart), `haptics.medium()` twice for the knocker, and the whole table area dips 3 px on each rap like a real plank. |
| Showdown (≤ 2.5 s) | The card lands 200 ms, raps 300 ms. The knocker's hand opens into melds, 450 ms. The other hand opens, 450 ms. Lay-offs fly one by one, 180 ms each and squeezed to at most 500 ms in all, each with a `place` and a glow on the meld it joins. The two totals settle, 350 ms. Points float up on the scorer's side with `floatText`. |
| Gin | A slow shine crosses the three melds; `sfx.play('success')`; otherwise the same length. |
| Undercut | After the totals settle, a 250 ms pause, then the points slide from the knocker's side to the other. `sfx.play('whoosh')`. No sting for the knocker. |
| Washed out | The cards are swept back like a small wave; `sfx.play('splash', { volume: 0.5 })`. |
| Match won | The shell's confetti and sounds. The showdown stays on the table. |

- **Otters.** The shell's turn bar and Catch-up show both otters. This module adds one touch: a small paw print, in the knocker's colour with their stable pattern, fades in where the raps fell and stays until the next deal.
- **Postcards** ride on the discard through the shell: "Don't say I never give you anything."
- **Restraint.** The app never says a discard was poor, never shows what the stock would have given, and never replays "what if".
- Speed scales all of it. With speed off or reduced motion there are no flights, dips or shines: the showdown appears laid out with a cross-fade and the raps are sound and haptic only.

---

## 9. Accessibility and settings

- **Never colour alone.** Suits are shapes (kit); melds are bracketed and spaced; laid-off cards carry the "new" mark; "can knock" is words; whose melds is a solid or dotted bar.
- **Real controls.** Piles, strip buttons, cards, panel and Look back are buttons of at least 44 px (hand cards follow the kit's strip rule). Names: "Stock, 24 cards. Draw.", "Discard, 6 cards, top card seven of hearts. Take.", "Knock with 6".
- **Groups are spoken.** A visually hidden summary beside the hand: "Two melds: seven, eight, nine of diamonds; three fours. Unmatched: king of clubs, two of spades. Total 12." It updates on demand (it is focusable text, not a live region) so it does not chatter.
- **Live region.** The shell reads each `describe` line once. Opening the hand panel moves focus to its headline; closing returns it to the hand.
- **No drag needed.** Everything works by tap and by keyboard: arrow keys in the hand, Enter to lift, Tab to **Lay it down**.
- **Text at 200 %.** The strip wraps to two lines and the piles shrink; the panel scrolls inside itself.
- **No timers.** Nothing in this game is timed.
- **Settings.** No settings of its own. `def.comfort = { cards: CARD_OPTIONS, looks: [{ key: 'cardBack', label: 'Card backs', options: from CARD_BACKS }] }`. Large index gives 9 cards a row at 360 px, so a 10-card hand uses two rows; check that layout too.
- **Privacy.** On my phone my hand is visible to anyone beside me; the one-phone curtain is the shell's job. Screen-reader names for the partner's cards are "face down".

---

## 10. Acceptance checklist

1. `node scripts/check.mjs table-gin-rummy` is clean and every test in 11.3 passes.
2. The golden deals (11.3) match on every run, and all seven showdown vectors S1 to S7 give the listed kind, totals and points.
3. For 7♠ 7♥ 7♦ 8♦ 9♦ K♣ the hand groups the diamond run and shows 24 unmatched, not 27.
4. Opening: the non-dealer can only take or pass; then the dealer can; after two passes the non-dealer can only draw from the stock. With "Straight in" nobody is asked to pass.
5. The card just taken is dimmed, cannot be discarded or used as the knocking discard, and tapping it explains why.
6. **Knock** appears exactly when a legal discard leaves 10 or less, shows the total, needs **Lay it down**, and cannot be undone. Lifting a card that leaves more than 10 switches it off with a reason.
7. With my own grouping, a knock lays down exactly the groups I made; invalid or overlapping groups are refused by the engine.
8. The itemised rows add up to the points on screen for a knock, a knock with lay-offs, an undercut with equal totals, and a gin, and both phones show the same figures and headline.
9. When a discard leaves two cards in the stock the hand is washed out, scores do not change, and the same dealer deals again.
10. The first partner to reach the target after a hand wins; a 20-point Head Start is applied once, never ends a match by itself, and is ignored in One hand.
11. **Two-phone scenario.** Sam starts a One hand match while Robin's app is closed. The first mover draws: their hand has 11 cards and the other phone has received nothing new. They discard: exactly one "your turn" item arrives. It opens the match on Catch-up, which shows a card back leaving the stock and then the discard. They play on until someone knocks. Both phones show the same showdown and result, one result record exists, and each partner is paid the same Shells once.
12. **No leaks.** At every step of scenario 11 before the knock, no `data-tc-card` on Robin's page equals a card in Sam's hand that was not taken from the pile, and the reverse; `session.view` on each phone has only `HIDDEN` for the other hand and the stock; turn documents contain `d` for stock draws; no channel message is sent.
13. Killing and reopening the app after a draw shows the same drawn card with the discard still to make.
14. A discard can be taken back until the partner's Catch-up has finished, and the partner then never learns of it. A draw, take, pass or knock shows "Can't be undone".
15. After a knock in a longer match the panel appears once on each phone, **Deal me in** deals the next hand, and a reload does not reopen it. Skipping Catch-up still shows the panel. **Last hand** reopens it any time.
16. Solo works in airplane mode at all three levels, resumes mid-turn after a reload, and the Tide's decisions use only its masked view (a test changes my hidden cards and gets the same choice).
17. At 360 × 640, 390 and 430 px wide, in both themes, an 11-card hand, both piles, the strip and the turn bar are all visible with no scrolling and no clipped index. Checked by screenshot, also with large index.
18. With reduced motion, or speed off, nothing flies or shakes and every step still completes. With sound and haptics off the knock is still clear on screen.
19. A match that is called off, shelved, or drawn by agreement mid-hand does not crash the View or reveal the partner's hand on the table.
20. The game can be played from draw to knock with a keyboard alone, and each committed move is announced once.

---

## 11. Build notes

### 11.1 Files

| File | Contents | Lines |
|---|---|---|
| `feature.ts` | manifest: `load: () => import('./App')`, `shelf: 'cards'`, `models: ['versus', 'async-turns']`, `minutes: [5, 30]`, `soloPlay: 'stand-in'`, `offlineSolo: true`, `needsPartner: false` | 25 |
| `App.tsx` | `<TableGameScreen def={def} />` | 6 |
| `def.ts` | wiring, the only file that creates the worker; `bot` also has `card: (l) => levelCard(botSpec, l)` and `lines: TIDE_LINES` | 80 |
| `rules.ts` | types, engine, `knockOptions`, encode and decode, describe, explain | 420 |
| `showdown.ts` | `resolveShowdown(handK, handD, meldsK, limit, rules, mult)`, pure | 90 |
| `summary.ts` | `featsOf`, `scoreLinesOf`, `luckOf`, `itemise(show)` | 130 |
| `grouping.ts` | manual groups: make, split, reconcile after a hand change; totals for the strip | 90 |
| `View.tsx` | layout, phases, proposals, playback | 330 |
| `HandPanel.tsx`, `ShowdownTable.tsx`, `LookBack.tsx` | 3.5, 3.6 | 240 |
| `demos.tsx` | six rules demos | 110 |
| `bot.ts`, `bot.worker.ts` | 4.11; two-line worker | 120 |
| `content.ts` | all copy | 130 |
| tests, `e2e.play.mjs`, `README.md` | | 550 |

`rules.ts`, `showdown.ts` and `bot.ts` run in the worker: they may import only the pure helpers of the cards and core kits. If a kit's index pulls React into the
worker chunk, use the bot kit's fallback and file the request described in Bot §11.

**Build order:** `showdown` with vectors, `rules` with fuzz, `bot` with self-play, then the View without animation, the showdown and panel, grouping, playback, demos, two phones.

Data attributes for the e2e script: `gin-strip`, `gin-total`, `gin-pass`, `gin-knock`, `gin-panel`, `gin-deal-in`, `gin-lookback` as `data-testid`; cards carry the kit's `data-tc-card`.

### 11.2 `bestMelds` cost

`legalMoves` in `shed` needs one `bestMelds` per card, so up to 11. That is small, but the session, the View and the bot all ask. Memoise the last few hands inside
`rules.ts` by sorted card ids, and wrap View calls in `useMemo`. Never cache on the state object.

### 11.3 Tests

**Golden deals.** Computed with the built `seed.ts` of the core kit and `deck.ts` and `melds.ts` of the cards kit. `setup(classic, { seed: 'gin-1', n: 0 }, { firstSeat: 0 })`:

| | Cards in dealt order | Unmatched |
|---|---|---|
| Seat 0 (non-dealer) | QH JD 4S QS 6C 2H 7D 6S 7S 9C | 71 |
| Seat 1 (dealer) | TH KH 5S 3S 3C KD 7C 5H 2S 9H | 64 |
| Upcard, then the next stock cards | JH, then KS AH 4H QC | 31 left |

Seed `gin-2`, same call: seat 0 `8D AD QD KS 4S 9H QC 6C 7S 7D` (72), seat 1 `2D TS JD JS KD QH 6H QS KH 8S` (56), upcard `AS`, next `9C 9S 7H AH`.
On `gin-1`, moves `p`, `p`, `d` give seat 0 the K♠ with 30 cards left, and `t` in place of `d` throws.

**Showdown vectors** (knocker's ten cards after the discard; gin 25, undercut 25). Also checked with the built cards kit. Compare laid-off cards as a set,
not in order:

| # | Knocker | Other hand | Laid off | Totals after | Result |
|---|---|---|---|---|---|
| S1 | AS 2S 3S 7H 7D 7C TD JD QD 4C | 8H 8S 8C KD KS KC 9D 2H 3H 5C | 9D | 4 · 10 | knocker 6 |
| S2 | 4H 5H 6H 9S 9D 9C JC QC KC 3D | 7H 8H 9H 3H 2C 2D 5S 6S QD QS | 7H 8H 9H 3H | 3 · 35 | knocker 32; the 7-8-9 run is better laid off than kept |
| S3 | 4H 5H 6H 9S 9D 9C 2C 3C 4C 8D | 3S 3D 3H TS TD TH 7H 8H 2S 6S | 7H 8H | 8 · 8 | level totals: undercut, other hand 25 |
| S4 | 4H 5H 6H 9S 9D 9C 2C 3C 4C 5D | 3S 3D 3H TS TD TH 7S 7D 7C 5C | 5C | 5 · 0 | undercut, other hand 30 |
| S5 | AS 2S 3S 4H 4D 4C 9D TD JD QD | 4S 8D 5H 5C 5D KH QH JH 7C 2C | none allowed | 0 · 21 | gin, 46 |
| S6 | 8D 9D TD KS KH KC AC 2C 3C 4S | 5S 5H 5D 6D 7D QC QS QH 2H 2S | 7D 6D | 4 · 4 | level totals: undercut, other hand 25. Its own best grouping would have left 14 |
| S7 | as S5 | 8D 7D 6D 5S 6S 7S 2H 2D 2C AH | none allowed | 0 · 1 | gin, 26; a nearly perfect hand cannot undercut |

"Totals after" is knocker · other hand, after lay-offs.

**Further unit tests:**

- `rules`: every row of 4.6; each phase's legal moves (4.4); `encode` and `decode` round-trip for all five move kinds and for a knock
  with chosen melds; a chosen arrangement above the limit, overlapping, or containing the discarded card throws.
- `upcard: 'open'`: the first position is `draw`, `take` is legal at once, and no `pass` is ever listed.
- Next deal: the scorer deals after a knock, a gin and an undercut; the dealer stays after a washed-out hand; deal n is the same whatever happened in deals 1 to n − 1.
- Ends: `target`, `worn-deck` with a leader, `worn-deck` level; Head Start on 50, 100, 150 and One hand; `ginBonus` and `undercut` options.
- `viewFor`: idempotent; no unmasked card of the other hand or stock for either seat or a spectator; tallies masked until over; `legalMoves(viewFor(s, seat), seat)` equals `legalMoves(s, seat)`.
- `reveals`: the table in 4.8, including the discard that empties the usable stock and the 60th discard.
- `grouping`: make, split, a card leaving a group, a group too small dissolving, a drawn card arriving, `Tidy`.
- `summary`: rows of the itemised score for S1 to S7; each feat's boundary (39 and 40 behind, margin 5 and 6); merged score lines past eight hands; both phones choose the same headline.
- `describe`: non-empty for every event, and the masked `draw` line equals the unmasked one.
- `hidden` in the catalog equals "defines `viewFor`".
- **Fuzz:** `fuzzSelfPlay` with 30 matches, `maxCommits: 3000`, over Classic and One hand. Uniformly random players almost never knock (6 hands in 300 in
  the reference run), so this mostly exercises washed-out hands and the 24-deal end. Scoring is covered by 100 matches to 50 played bot against bot
  (Swell). Invariant for both: 52 distinct cards across hands, stock and pile while a hand is in play, and `score` equal to the Head Start plus the sum of `lines`.
- **Bot:** changing hidden cards does not change a decision; the danger score never reads a masked card; with `selfPlay`, over 100 matches to 50, Surge wins
  at least 80 % against Ripple and at least 60 % against Swell. Keep the seeds fixed so the test cannot flake.

### 11.4 `e2e.play.mjs` outline

1. Page A creates a partner match with **One hand**; B stays on Home. `shot('new-match')`.
2. The mover M is the page with a **Draw** action on the stock; call the other O. If M is B, open the match there first.
3. M draws. Expect 11 `[data-tc-card]` in M's hand and no notice for O. Reload M: the same 11 cards, still to discard.
4. M lifts a card: the total reads "without the …", the turn bar shows **Lay it down**. `shot('lift')`. M lays it down.
5. O opens the match from the notice. Catch-up shows two steps. Collect every `data-tc-card` in O's page and check none was in M's hand, apart from the discard. `shot('their-go')`.
6. Loop, at most 60 goes: draw from the stock; press `gin-knock` if it is there, otherwise lift the first playable card; **Lay it down**.
   Naive play can wash hands out, so repeat across deals until someone knocks, or give the scenario a fixed seed if core's scenario helpers allow it.
7. Expect the same showdown, points and result on both pages. `shot('showdown')`, `shot('result')`.
8. A starts practice at Ripple, plays two goes with the network off, reloads, and finds the same hand. `shot('solo')`.

Take every shot at 360 px wide in both themes. Use the shell's roles and labels as shipped for its own controls.

### 11.5 Assumptions about the kits, and what to do if one is wrong

The core, bot and cards kits are built; read their READMEs first. The shell spec is now complete, and its §11.5 grants what this game needs: the `names`
argument of `luck`, `coach`, `ownSounds`, card comfort options, and `propose(m, { note })`.

| Assumption | If it does not hold |
|---|---|
| The shell skips its `session.legal` check for `layout.multiStep` (Shell §4.6 step 2), and core's `play` relies on `apply` to refuse moves. Needed only for a knock with chosen melds. | List each distinct arrangement within the limit as its own `knock` move, at most six per discard, in a fixed order. |
| `primaryLabel` replaces **End turn** for `multiStep` games (Shell §4.6 table). | Accept "End turn"; nothing else changes. |
| A discard may have `reveals: false` (4.8). This is the narrow reading of Core §4.1 rule 7. | Return true for `discard`. The card then needs **Lay it down** every time and cannot be taken back. Drop checklist item 14's first sentence and 2.3's **Take it back** rows. |
| `propose(m, { direct: true })` commits an `explicit` move at once. | The pile proposes and the turn bar confirms. One extra tap a turn. |
| Core strips `secret` for everyone but `event.seat`, and seals state, events and the undo copy. | Stop: this is the game's privacy. Raise it with core before going further. |
| The new-match sheet lists `def.presets`, so `one-hand` works before its catalog row is added. | Ship it as a chip in Our Rules ("Play to: One hand"). |
| Core shows my own move before the write has landed (Shell §4.7) and takes it back if it is lost. | For a stock draw, fly the card face down and turn it over once `session.busy` is false; for a knock, hold the raps until then. A lost write then shows nothing that was not earned. If the watchdog ends the batch first, finish the flip as View state. |
| The commit floor is 6 each, so very short One hand matches pay nothing. | No change; the reward line comes from core. |
| `TABLE_CAPS`: one-phone off; ghosts, shuffle checking and Oops (asking to take back a seen move) on. | The module reads none of them. Ghosts stay off because the game defines `viewFor`. |

**Risks.**

1. **Leaking a hand** is the worst bug here. The likely routes are a `describe` line, an event without `secret`, a zone given as `{ zone: 'opp', card }`, `Tidy` totals
   shown for the wrong seat, and logging. Checklist item 12 and the `viewFor` tests guard them.
2. **Room at 360 × 640.** The View needs 425 of about 436 px. Build the static layout with eleven cards first, before any animation.
3. **Playback against state.** The new hand exists in `session.view` as soon as the knock commits. Render from the shown state until `onPlayed`, then keep the
   hand covered until the panel closes, or the next cards will flash behind the showdown.
4. **Match length** in async. If couples abandon Classic, make **To 50** the preselected preset for a match started while the partner is away; that is the shell's choice, not a rule change.

### 11.6 Scope

**v1 (one session):** the full hand flow with the opening offer; automatic and manual grouping; knock, gin, undercut, lay-offs; itemised hand panel and
result; Classic, To 50, One hand and the four house rules; Head Start; partner async and live; solo at three levels, offline; Look back; feats and luck lines; six rules
pages; tests and the two-phone script.

If time runs short, cut in this order: rules demos to static pictures, Look back's "picked up" rows, manual grouping (automatic only), the paw print. Never cut the
itemised score, lay-offs, privacy tests or solo.

**Later:**

- **Oklahoma** (`oklahoma`): the first upcard sets the knock limit (face cards 10, an ace means gin only); a spade doubles the hand. `limit` and `mult` are already in the state.
- **Straight Gin** (`straight`): `limit` 0, no knocking above zero.
- **Big gin:** all eleven cards matched without a discard, 31 points in place of the gin bonus.
- **Club scoring:** 100 for the match, 20 or 25 for each hand won, doubled for a shutout. A final sheet, not a change to hands.
- **One phone** when the kits offer it, checked with the curtain between turns.
- **Fair Shake replay** of any finished hand, both sides open, stepping through draws.
- Deadwood habits across matches ("Robin knocks at 6 on average"), shown only when both have opted in.

## Changes

Quality pass after the kits were built (nothing in the rules, state or move codes changed):

- `luck` takes `names`; coach lines go through `def.coach`; `layout.ownSounds`; `bot.card` and `bot.lines`; `comfort.cards: CARD_OPTIONS`.
- 11.5: brought up to date with the built kits; a drawn card or a knock is not shown face up while the write is in flight.
- The deals and showdown vectors of 11.3 are unchanged.
