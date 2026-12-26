# Rummy — `table-rummy`

| | |
|---|---|
| Kind | feature |
| Size | M (about 1,400 lines plus 480 of tests and scripts) |
| Priority | 3 |
| Route | `/f/table-rummy` |
| Kits | `table-core-kit`, `table-shell-kit`, `table-bot-kit`, `table-cards-kit` |
| Code | `src/features/table-rummy/` |
| Binding inputs | `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/table/_overview.md` (**Overview §n**), the four kit specs (**Core §n**, **Shell §n**, **Bot §n**, **Cards §n**) |
| Sibling to read first | `docs/specs/table/table-gin-rummy.md`: same kits, same table manners |

Basic rummy is a traditional public-domain game under its generic name. The deck, table, copy and scoring sheet are
our own. It uses ordinary playing cards, never numbered tiles or a branded deck, and has no gambling frame.

**Six choices here go beyond the architect's brief or settle something it left open.** Each is explained where it appears:

1. The turned-over discard pile is **shuffled**, and its top card stays where it is (4.5).
2. Taking the face-up discard is **final**, like a stock draw (4.8).
3. **Going rummy doubles** is off in Classic and on in its own preset (4.2). The brief gives it both as a base rule and as an on/off twist.
4. Classic to 100 is much longer than the catalog's 10 to 20 minutes (2.5). It stays as briefed, and a **One hand** preset is added beside it.
5. A house rule, **Bonus for going out** (off by default), roughly halves a long match (4.2).
6. A hand stops at 120 turns and a match at 60 deals, so every match provably ends (4.7).

---

## 1. Summary and fantasy

Rummy is the game where the table fills up. Nobody hides a finished hand until the end: you put your three sevens
down where both of you can see them, and a moment later your partner slides the fourth one on with a small, pleased
noise. By the end there is a little shoreline of cards between you that you built together while trying to beat each other.

It is the plainest and friendliest of the rummy family. Draw one, lay down what you have, tuck strays onto anything
on the table, let one go. The first to empty their hand scores whatever the other is still holding.

**The first thirty seconds.** Ten cards riffle out and turn face up. A run you were dealt slides together under a
small bracket, and a button already offers to lay it down. One tap: three cards land on the table and "In hand 53" rolls down to 44.

**After a month.** There is one question under every go, and couples answer it differently: lay it down now, or hold
it? Laid cards are safe, but they give your partner somewhere to put theirs. Held cards keep the secret, and might all
go down in one glorious turn, or might all still be in your hand when the other door shuts. You learn who hoards.

**How it differs from Gin Rummy.** Gin is played inside your hand and ends with a knock. Rummy is played on the table, and the
fun is in using each other's cards. If a design choice makes this game feel like Gin, it is the wrong one.

---

## 2. Modes and two-player model

Versus, turn-based, hidden hands. Both hands and the stock are sealed state on the honour table (Overview §3.5). Melds, the
discard pile, hand counts and scores are public.

### 2.1 Modes

| Mode | v1 | Notes |
|---|---|---|
| `partner` | yes | Async by default; the same match is live when both are in it. |
| `solo` | yes | Against the Tide at Ripple, Swell or Surge. Fully offline. Shell slot `main`. |
| `tabletop` (one phone) | when the kits switch it on | `TABLE_CAPS.tabletop` is false in core v1. The View reads only `me` and `view`, so it needs no change; the shell's `Curtain` covers each hand-over. |
| `team` | never offered | Hidden hands. |

### 2.2 One turn is one visit

A turn is **two commits by the same seat**:

1. **Draw**: the stock (reveals a card) or the top discard. One tap, final.
2. **End turn**: one composite move holding every meld, every lay-off and the discard. Everything is arranged on my phone first
   and nothing is sent until **End turn**.

The seat flips only after the second commit, so the partner gets exactly one "your turn" per visit.

### 2.3 What each partner sees

Sam is seat 0, Robin is seat 1. Robin is away.

| Moment | Sam's phone | Robin's phone |
|---|---|---|
| Sam opens the match | Catch-up plays Robin's last turn: a card back leaves the stock, any melds and lay-offs land one by one, the discard drops. Then "Your go". | — |
| Sam taps **Stock** | Committed at once. The card flies into Sam's hand face up with a "new" dot; groups re-form. | Nothing yet. No notification: the seat has not flipped. |
| Sam closes the app here | On return the drawn card is still there and the turn is still open. | "Sam's go", with Sam's hand as 11 backs. |
| Sam lays three sevens, tucks the 10♠ onto Robin's run, picks K♦ to let go | All three show on the table with a dashed "not sent yet" outline. **End turn** lights up. | Nothing, even if Robin is in the match. |
| Sam taps **End turn** | The outlines turn solid. "Robin's go", with **Take it back** until Robin looks. | One "your turn" item. |
| Robin opens the match | **Take it back** disappears once Robin's Catch-up has finished. | One replay: sevens down, 10♠ onto Robin's own run, K♦ away. Then Robin's go. |
| Sam's last card goes | The hand panel (3.6), then the next deal. | Catch-up plays the same finish, then the same panel. |
| Both in the match | Commits arrive in about a second and animate without Catch-up chrome. | The same. |

**No ghosts and no draft on the wire.** A half-built turn would leak a hand. Core and the shell switch ghosts off for games
with `viewFor`; this module must not send anything on a channel itself.

**Races.** Only one seat may act at a time, so two phones can never both move legally. Two devices of the same member can:
compare-and-set lets one draw land, the other gets `stale` and shows the newer position. The card is the same either way. If the
second commit is stale, the shell drops the proposal and my unsent arrangement returns to my hand (3.4).

### 2.4 When the partner is away

- **Their go:** look over your hand, re-sort, see what is gone (3.7), take back an unseen End turn, or play the Tide. The screen
  says "Robin's go. We'll let you know when it's yours." Nothing counts the days.
- **I am offline:** the cached position is readable. An End turn is held by the shell with its own banner. The draw needs the
  connection, because it must be committed before the card is shown. Solo works in full.
- **My unsent arrangement** lives only in View state. Leaving the screen puts the cards back in my hand. The drawn card is safe.

### 2.5 How long it really takes

Measured with a throwaway reference engine and the bot of 4.10 playing itself. Minutes assume 12 seconds a go, which is a guess.

| Preset | Hands (average) | Goes each (average) | Live, roughly |
|---|---|---|---|
| One hand | 1 | 11 to 14 | 5 minutes |
| Seven cards, to 25 | 5 to 7 | about 75 | half an hour |
| To 50 (Our Rules) | 13 | about 150 | an hour |
| Classic, to 100 | 18 to 26 | about 265 | an hour and three quarters |
| Classic with the bonus of 10 | 9 | about 135 | under an hour |

The reason is the rule itself: once a hand is down to a few cards, the points left to win are few. A finished hand was worth only 6 to
10 points between bots that shed high cards; looser players leave more behind, so people should finish somewhat faster. The preset
blurbs say plainly which game is short. Catalog correction for core: `minutes: [5, 30]`.

---

## 3. Screens and flows

The shell supplies the route, lobby, new-match sheet, header, turn bar, Catch-up, move log, rules sheet, comfort sheet
and result card. This module supplies `def` and `View`. All states in Shell §4.15 apply unchanged.

### 3.1 Lobby and new-match sheet (shell)

- Presets in order: **Classic**, **Seven cards**, **One hand**, **Going rummy doubles** (4.2, copy in 6.3). Our Rules shows the four specs of 4.2.
- No Head Start option (Overview): one lucky hand outweighs it. Not paired: practice and rules work; the partner card is a `PartnerGate`.

### 3.2 The table (`View`)

One column, no page scroll. The shell gives about 436 px of View at 360 × 640. Heights below follow from the built cards kit.

| Region | Height | Contents |
|---|---|---|
| **Top row** | 118 px | Left: `<Pile label="Stock" zone="stock" size="sm" faceDown>` and `<Pile label="Discard" zone="discard" size="sm">`, 8 px apart. Right (about 176 px): `<OpponentHand count name zone="opp">`, and under it two 44 px text buttons, **Last hand** (after the first finished hand) and **Look back**. |
| **The shore** | flexible: 100 px with 11 cards in hand, about 150 px with 10 or fewer | Two stacked rows: `<MeldRow zone="melds-far">` with the partner's melds, then `<MeldRow zone="melds-near">` with mine. A meld row is 67 px. |
| **Strip** | 44 px | Left: sort button (icon). Middle: "In hand 43". Right: one contextual button (3.4). |
| **Hand** | 174 px (two rows) or about 125 px (one row) | `<Hand multi zone="hand" groups newest onTap onPlay>` |

`layout = { multiStep: true, minViewPx: 410, ownSounds: true }`. The primary label stays the shell's default for `multiStep`, **End turn**.
`ownSounds` because the card animator plays the landing sounds.

- **Do not pass `sortButton` or `onReorder` to `Hand`.** Either one adds a 44 px toolbar and the hand grows to 218 px, which does not
  fit. The strip's button calls `sortBy` from `const order = useHandOrder(matchId + '.' + me, view.hands[me])`, alternating suits and ranks.
  The key has no deal number, so the choice lasts the whole match. Give the hook the **full** hand and filter afterwards
  (`cards={order.ordered.filter(inHandNow)}`): fed the drafted-down hand, it would mark every card I pick back up as new.
  Without `onReorder`, dragging a card up still works.
- **Why the shore fits.** A hand can only be 11 cards wide while I have laid nothing, so only the partner's row is showing. In about 4,000 measured hands
  there were never more than six melds, three a side. If a row wraps (long runs, large text), the shore scrolls inside itself,
  with a soft fade at the cut edge, and scrolls a glowing target into view. The page never scrolls.
- **Whose is whose.** Kit owner bar: solid for seat 0, dotted for seat 1, plus the row's position (theirs above, mine below). A row's
  `aria-label` is "Robin's melds" or "My melds". A meld belongs to whoever laid it for ever; tucking a card on changes nothing.
- **Empty shore:** one line, "Nothing down yet." in `text-ink-3`. It disappears for good with the first meld.
- `comfort.leftHanded`: the top row and the strip swap halves; the hand mirrors itself (kit).

### 3.3 What the View shows in each phase

| Phase, my go | Piles | Strip button | Caption (when `hints` is on) |
|---|---|---|---|
| `draw` | Both glow: "Draw", "Take". | none | "One from the stock, or the one you can see." |
| `play`, nothing arranged | Discard becomes a target once one card is lifted. | per 3.4 | "Lay down what you like, then let one go." |
| `play`, a card in my hand fits a meld on the shore | as above | per 3.4 | "Something in your hand fits the table." |
| `play`, one card left in hand | Discard glows | **Let it go** | "Last one. Let it go and you're out." |
| `play`, turn complete | the chosen card sits on the pile, dashed | **Change** | none; the turn bar offers **End turn** |

Off turn, both piles are inert, cards can be lifted but not laid, and the strip has no button. During playback every control is disabled.

**In hand.** The pip total of the cards still in my hand after what I have arranged: "In hand 43", then "All down!" at zero. It is
a word and a numeral, never a bar. The partner's total is never shown; their card count is.

### 3.4 Building a turn

My arrangement is a **draft**, local to the View:

```ts
interface Draft { melds: CardId[][]; lays: { card: CardId; meld: number }[]; out: CardId | null }
```

`handNow` = my hand minus every card in the draft. The shore shows `view.table` with the draft applied; drafted cards have a dashed
outline and the label "Not sent yet". A meld index counts `view.table` first, then `draft.melds`.

**The dashed outline is ours to draw:** `MeldRow` has no prop for it. `Shore.tsx` lays one absolutely positioned,
`pointer-events-none`, `aria-hidden` layer over the shore. In a layout effect (and on resize) it finds each drafted card by `[data-tc-card]` inside
the shore and draws one dashed `border-accent` box around each run of neighbouring drafted cards, with a single small "Not sent yet" pill
on the first box. Melds stay in their one `MeldRow` per side, so animator zones and `{ zone, card }` references keep working.

**The contextual button**, first match wins:

| Situation | Button | What it does |
|---|---|---|
| A discard is chosen | **Change** | Returns that card to my hand. |
| 2 or more cards lifted | **Meld** | Lays them if `meldKind` accepts; otherwise explains (below). |
| 1 card lifted | **Let it go** | Chooses it as the discard. |
| Nothing lifted, suggested groups exist | **Lay it down** or **Lay 2 melds** | Lays every suggested group. |
| Nothing lifted, draft not empty | **Pick up** | Returns everything to my hand. |
| Otherwise | none | |

**Suggested groups** are `bestMelds(handNow, pipValue).melds`, passed to `Hand` as `groups`, so they sit first under a bracket. They say
what *is* a meld, never what I *should* do: no nudge, no pulse, no warning when I hold one back.

**Gestures**

1. **Draw.** Tap a pile: `propose({ t: 'draw' }, { direct: true })` or `propose({ t: 'take' }, { direct: true })`. Commits at once.
2. **Meld.** Lift cards, tap **Meld**. An invalid group keeps its cards lifted, and `why` says what is wrong (4.9).
3. **Tuck on.** With cards lifted, every meld that would accept *all* of them glows (`highlight`). Tap it and they go on, in an order that
   works: for a run, nearest card first. Tapping a meld that does not glow calls `why`. The kit makes such a meld inert (a `span`, not a
   button), so the shore's wrapper has one `onClick`: when the target is not inside a `button` but is inside a `[data-tc-card]`, look up the meld
   holding that card and explain. With nothing lifted, omit `highlight`, or gesture 5 has nothing to tap.
4. **Let one go.** With one card lifted, tap the discard pile or **Let it go**. Dragging a card up does the same.
5. **Change my mind.** Tap a drafted meld to take it back; tap a meld carrying my drafted lay-offs to take those back. With an
   untouched shore, tapping does nothing.
6. **End turn**, from the turn bar. Tapping the discard pile again with the card already on it also ends the turn (the shell's
   350 ms guard applies), unless the turn is one that cannot be taken back.

**Settling.** Taking something back can strand a later lay-off: with 7-8-9♠ on the shore I tuck on 10♠, then J♠, then take the 10♠ back.
`settle(draft, view)` replays the melds, then the lay-offs in order, and drops any that no longer fit; dropped cards return to my hand.
When a drafted meld goes, higher meld indexes shift down by one. The function is pure and tested.

**When the turn is complete.** A draft is a legal End turn when a discard is chosen, or when `handNow` is empty. Then the View calls
`propose({ t: 'end', … })`; on any change it proposes again; if it stops being complete it calls `cancel()`. Compare by `moveKey` and never
propose the same move twice from an effect: a repeated `propose` commits.

**Clearing the draft: get this right.** `proposed` turns to `null` when I cancel, when the bar's **Undo** is pressed, *and* as soon as a commit
starts, before anyone knows whether it will land. So `proposed === null` alone says nothing. Use these two rules:

- **The position moved on.** Store `at = view.no + '.' + view.turns + '.' + view.phase` in the draft when its first card goes in. While rendering, a draft whose
  `at` differs from the current one counts as empty; a layout effect then really empties it, so a later **Take it back** does not bring the old one to
  life. This covers a commit that landed, and nothing is drawn twice for a frame.
- **The proposal was dropped.** Keep a ref `offered`: true when the View calls `propose({ t: 'end', … })`, false when it calls `cancel()` or the draft empties. In an effect on
  `[proposed, interactive]`: if `offered`, `proposed === null` and `interactive` is true, empty the draft. This covers the bar's **Undo**, and a stale or refused
  commit, where `proposed` went to `null` earlier, while `interactive` was still false.

While a commit is on its way `interactive` is false and neither rule applies, so the arrangement stays on the shore. When a commit fails for want of
signal the shell puts `proposed` back, so the draft stays too, ready for **Try again**.

**Cards that cannot go.** The card just taken from the pile may be laid down, tucked on or kept, but not let go in the same turn. It keeps the "new" mark
until the turn ends: `newest={view.took ?? order.newest}`, because the hook's own mark fades after four seconds. Choosing it as the discard calls `why`.

**The dead end.** I take 5♥ while holding only 5♠, and tuck the 5♠ on. Now 5♥ is my only card and may not go back. **End turn** stays
off and `why` says: "That leaves only the card you just picked up. Keep another one back." There is always a legal turn: every hand has at least one
other card after drawing.

### 3.5 Commit policy at a glance

| Turn | In the turn bar | Undo |
|---|---|---|
| Ordinary End turn | **End turn** and **Undo** | **Take it back** until the partner has looked |
| End turn that empties my hand, or uses up the stock | **End turn** with "Can't be taken back" | none |

In solo the Tide draws straight after my End turn, and a draw cannot be unwound, so **Take it back** is normally gone at once. That is as intended.

### 3.6 The hand panel

When a hand ends, its events play inside the time budget of section 8 (about 2 s at 1×), then `onPlayed()` is called. The **hand panel** then covers the
View area (not the turn bar, header or menu). It is local UI, not a shell sheet.

- **Rule for opening:** keep `shownNo` in a ref, initialised on mount to `view.last?.no ?? 0`. When `playing` is null, `phase` is
  not `'catchup'`, the match is not over, and `view.last` has a higher `no`, open the panel and set `shownNo`. This covers my own finish,
  Catch-up, a skipped Catch-up and several hands in one run. A reload does not reopen it; **Last hand** does.
  Work out "should be open" while rendering, not in a passive effect, or the next hand shows for a frame before the panel covers it.
- **Contents:** headline (6.4); the cards left over as `CardChips` (both hands if the stock ran out); the sum; `RaceTrack` to the
  target with the previous scores; who goes first next.
- **Button:** **Deal me in** when it opened by itself, **Back to the table** from **Last hand**. **Deal me in** plays the new deal once,
  as decoration. My hand stays covered until then, so the next cards never flash behind the panel.

| Row | Example (Sam goes out) |
|---|---|
| Left in hand | 0 · 22 |
| Went rummy, doubled | × 2 |
| Bonus for going out | + 10 |
| Points | 54 |

Rows appear only when they apply. When the stock ran out: "Left in hand 6 · 22", "Difference 16". Points stand in the column of whoever scored.

**The last hand** opens no panel. The shore stays on the table and the shell raises its result card with `scoreLines` and `luck`.

### 3.7 Look back

A platform `Sheet`: this hand's discards in order, newest first, as `CardChips` rows of eight, then "Robin picked up: 7♥ 8♥" and "You picked
up: …", listing only cards still in that hand. All of it is public already. After a turnover it starts with "The pile was shuffled back
in" and lists only what has been let go since, plus one line naming the cards that went back ("Somewhere in the stock: …", in rank order).
A match can last weeks, and nobody should lose for forgetting a card from Tuesday.

### 3.8 States

| State | What shows |
|---|---|
| Loading, missing, error, offline, shelved | the shell |
| New match | The deal plays once per mount if the hand is untouched (`turns === 0`, `phase === 'draw'`), then the draw, or "Robin's go. We'll let you know when it's yours." |
| Stock turned over | Caption "The stock ran out, so the pile goes back in. One more time round." |
| Reload mid-turn | My hand with the drawn card, an empty draft. |
| Called off or agreed draw | Last position, not interactive. `session.outcome` can be set while `view.phase` is not `'over'`: read `ViewProps.phase`, and never assume `last` exists. |

---

## 4. Rules and mechanics

### 4.1 Cards, melds, values

- One 52-card deck, no jokers. Card ids and helpers come from the cards kit with its default options.
- Value: `pipValue`. Ace 1, 2 to 10 face value, jack, queen, king 10. **Ace is low only:** A-2-3 is a run, Q-K-A is not.
- A **set** is three or four cards of one rank. A **run** is three or more consecutive cards of one suit.
- **Laying off** (user copy: "tuck on") adds one card to any meld on the table, whoever laid it: the fourth card of a three-card set, or the next card
  at either end of a run. A four-card set is full. Melds are never split, merged, moved or picked up again once sent.

### 4.2 Rules and presets

```ts
export interface RummyRules {
  cards: 10 | 7;
  target: 1 | 25 | 50 | 100;
  double: boolean;
  bonus: 0 | 10;
}
```

| Key | Kind | Label | Options | Default | Help |
|---|---|---|---|---|---|
| `cards` | choice | Cards each | 10, 7 | 10 | "Seven makes quicker, luckier hands." |
| `target` | choice | Play to | 1 "One hand", 25, 50, 100 | 100 | "First to reach it after a hand wins." |
| `double` | toggle | Going rummy doubles | | off | "Lay your whole hand down in one turn, with nothing down before, for double points." |
| `bonus` | choice | Bonus for going out | 0 "None", 10 "10 points" | 0 | "On top of what's left in the other hand. Makes a long match about half as long." |

| Preset id | Kind | Rules |
|---|---|---|
| `classic` | classic | `{}` |
| `quick` | quick | `{ cards: 7, target: 25 }` |
| `one-hand` | quick | `{ target: 1 }` |
| `rummy-doubles` | twist | `{ double: true }` |

Catalog correction for core (Core §6.1 lets a game spec correct its own row): add `one-hand` "One hand" (kind `quick`) after `quick`, and the
minutes of 2.5. `quick` "Seven cards" and `rummy-doubles` stay as they are.

Going rummy is rare on purpose: Surge against Surge managed it in about 1 hand in 200 with ten cards and 1 in 70 with seven. The rules sheet says
"now and then", never "often".

### 4.3 State, moves, events

```ts
export type Phase = 'draw' | 'play' | 'over';
export interface Meld { by: Seat; cards: CardId[] }          // cards always in sortHand(cards, 'rank') order

export interface RummyState {
  rules: RummyRules;
  base: SeedCursor;                       // never advanced; deal n uses fork(base, 'deal-' + n)
  no: number;                             // deal number from 1
  first: Seat; turn: Seat; phase: Phase;
  turns: number;                          // End turns made in this hand
  over: 0 | 1;                            // times the pile has been turned over in this hand
  hands: [CardId[], CardId[]];            // SECRET per seat
  stock: CardId[];                        // SECRET; last element is the top
  discard: CardId[];                      // public; last element is the top
  went: CardId[];                         // public: cards shuffled back at the turnover, in rank order; else []
  took: CardId | null;                    // discard taken this turn; may not be let go; public
  picked: [CardId[], CardId[]];           // cards taken from the pile and still in that hand; public
  table: Meld[];                          // public, in the order laid
  laid: [boolean, boolean];               // has this seat laid or tucked on anything this hand?
  score: [number, number];
  lines: HandLine[];                      // one per finished hand; public
  last: Reckoning | null;                 // newest finished hand in full; public
  tally: [Tally, Tally];                  // SECRET per seat until the match is over
  end: { winner: Seat | null; reason: 'target' | 'worn-deck' } | null;
}
export interface Tally { dealt: number; deals: number; draws: number; helped: number }
export interface HandLine { no: number; how: 'out' | 'rummy' | 'dry'; to: Seat | null; points: number; over: 0 | 1 }
export interface Reckoning extends HandLine {
  hands: [CardId[], CardId[]];            // what was left, by seat
  left: [number, number];                 // pip totals of those
  mult: 1 | 2; bonus: number;
  before: [number, number];               // scores before this hand
}

export type RummyMove = { t: 'draw' } | { t: 'take' }
  | { t: 'end'; melds: CardId[][]; lays: [card: CardId, meld: number][]; out: CardId | null };

export type RummyEvent =
  | { t: 'draw'; seat: Seat; left: number; secret?: { card: CardId } }   // core strips `secret` for the partner
  | { t: 'take'; seat: Seat; card: CardId }
  | { t: 'meld'; seat: Seat; cards: CardId[]; at: number }
  | { t: 'lay'; seat: Seat; card: CardId; at: number }
  | { t: 'discard'; seat: Seat; card: CardId }
  | { t: 'turnover'; seat: Seat; count: number }
  | { t: 'done'; seat: Seat; how: 'out' | 'rummy' | 'dry'; to: Seat | null; points: number; score: [number, number] }
  | { t: 'deal'; no: number; first: Seat; up: CardId }
  | { t: 'over'; winner: Seat | null; score: [number, number]; reason: 'target' | 'worn-deck' };
```

The reference engine's state stayed under 6 KB of JSON. The order of `hands` is dealt order plus additions; display order is the View's business and never influences the state.

**Encoding.** `d`, `t`, and `e:<out>|<melds>|<lays>` with `cardCode`s: `e:KD|7H7C7D|6S0,TS0` lets the K♦ go, lays three sevens and tucks 6♠ then 10♠ onto
meld 0. Parts may be empty: `e:9D||` is a bare discard, `e:|AS2S3S|` goes out without one. A stock draw is a bare `d`, so a turn document never holds a hidden
card. The longest move in the reference runs was 28 characters, over the 24 Core aims for and far under its limit of 200.

### 4.4 The engine (`rules.ts`)

**`setup(rules, seed, { firstSeat })`.** `base = seed`, scores 0–0, then `dealHand(1, firstSeat)`.

**`dealHand(no, first)`.**

1. `d = deal(fork(base, 'deal-' + no), freshDeck(), [cards, cards])`. `d.hands[0]` goes to `first`, `d.hands[1]` to the other seat.
2. `drawTop(d.stock)` gives the first discard. The stock then holds 31 cards (ten-card game) or 37 (seven).
3. `turn = first`, `phase = 'draw'`; `turns`, `over` 0; `took` null; `table`, `went`, `picked` empty; `laid` false.
4. For each seat add the hand's pip total to `tally.dealt` and 1 to `tally.deals`.

**`toMove`** is `null` when `end` is set, else `turn`.

**`apply`:**

- **`draw`** (phase `draw`): the top stock card joins the hand; `took = null`; `phase = 'play'`. `tally.draws += 1`, and `tally.helped += 1` if the card is not in
  `bestMeldsAfterLayoffs(hand, table).deadwood`. Event `draw` with `left` and `secret: { card }`.
- **`take`** (phase `draw`): the top discard joins the hand; `took = card`; add it to `picked[seat]`; `phase = 'play'`. Event `take`.
- **`end`** (phase `play`), all or nothing, in this order:
  1. `fresh = !laid[seat]`.
  2. **Melds**, in list order. Each must pass `meldKind` and use cards still in hand. Push `{ by: seat, cards: sortHand(cards, 'rank') }`. Event `meld`.
  3. **Lay-offs**, in list order. `meld` is an index into `table` *including the melds just laid*. The card must still be in hand and
     `meldKind([...meld, card])` must not be null. Re-sort that meld. Event `lay`.
  4. **Discard.** If `out` is a card: not `took`, still in hand; push it to the pile. Event `discard`. If `out` is null the hand must now be empty.
  5. Set `laid[seat]` if anything was melded or laid off; remove departed cards from `picked[seat]`; `took = null`; `turns += 1`.
  6. **Hand empty:** the hand is over, 4.6.
  7. **Stock empty:** turnover or dry, 4.5.
  8. **`turns >= 120`:** the hand is dry, 4.7.
  9. Otherwise `turn` flips and `phase = 'draw'`.

**Invariant:** in phase `draw` the stock and the discard pile each hold at least one card, so `draw` and `take` are always both legal.

**`legalMoves(s, seat)`** must be finite, but a turn can be arranged in a great many ways. It lists a useful, complete-enough set, and `apply` accepts any valid
composite whether listed or not. The shell skips its list check for `multiStep` games, and core's `play` relies on `apply`.

- Phase `draw`: `draw`, `take`.
- Phase `play`: for every card `c` in hand except `took`, in rank order, with `rest = hand − c`:
  - the bare discard of `c`;
  - `bestMeldsAfterLayoffs(rest, table)`: all its melds and lay-offs, then `c`, if there are any;
  - if that had melds: only the lay-offs of `bestMelds(rest).deadwood`, holding the melds back, then `c`, if there are any.
- Plus going out with no discard, if `bestMeldsAfterLayoffs(hand, table)` leaves nothing.
- Remove duplicates by encoding. The reference runs never listed more than 32 moves; computing them took 0.07 ms at the median and 1.7 ms at worst on a server CPU.

This always contains a move that goes out when one exists, which is what the Tide and the tests need.

**`outcome`**: null until `end`; a win is `{ kind: 'win', winner, reason, margin: |score difference| }`, a level worn-out deck is `{ kind: 'draw', reason: 'worn-deck' }`.
**`scores`** is `score`. **`forced`** is not defined: drawing is always a choice, and people like to let their own last card go.

**`viewFor(s, viewer)`**, until `phase === 'over'`: `hands[x]` goes through `maskZone` unless `x === viewer`; `stock` is masked for everyone; `tally[x]` fields are `HIDDEN`
unless `x === viewer`; a `'spectator'` sees no hand and no tally. Once over, nothing is masked. `eventFor` is not defined; core's default strips `secret`.

### 4.5 When the stock runs out

Checked at the end of a turn that did not empty the hand.

- **First time (`over === 0`) and the pile has two or more cards:** the top discard stays face up. The rest are shuffled into a new stock with
  `recycle(fork(base, 'turn-' + no), discard)`. `over = 1`, `went` = the shuffled-in cards in rank order. Event `turnover`. The partner draws as usual.
- **Otherwise the hand is dry** and ends at once: the lower pip total scores the difference. Level totals score nothing.

*Why shuffle, when the brief says "turned over"?* The move log and Look back show every discard in order. Without a shuffle, whoever scrolled back
would know each coming card and the other would not. The shuffle is fixed by the match seed, like the deal.

A turnover happened in 4 % to 15 % of measured hands, depending on how the Tide played, and a dry hand in 1 % to 5 %.

### 4.6 Scoring and the next deal

Let O be the other seat and `left[O]` the pip total still in O's hand.

| How | When | Points | To |
|---|---|---|---|
| `out` | my hand is empty | `left[O] + bonus` | me |
| `rummy` | my hand is empty and I had laid or tucked on nothing earlier in this hand | `left[O] × (double ? 2 : 1) + bonus` | me |
| `dry` | 4.5 or 4.7 | difference of the two totals; no bonus | the lower total, or nobody |

Going rummy may use lay-offs and a final discard; only the *earlier* turns must be empty. It is recorded as `rummy` even when it does not double, so
the headline and the feat still celebrate it. The bonus is never doubled.

Set `last`, push to `lines`, event `done`. The match then ends if the seat that just scored has `score >= target` (reason `target`), or if this was deal 60
(reason `worn-deck`: higher score wins, level is a draw). Otherwise deal `no + 1` with a `deal` event. **Whoever scored deals, so the other partner goes first.**
After a level dry hand the other seat than last time goes first.

*The seat does not always flip here.* If my End turn runs the stock dry and my partner has the lower total, they score and I go first again. Then `toMove` is still me, no "your turn"
is sent, and I may play on; my partner's next Catch-up holds the dry hand and my new turn together. The panel rule of 3.6 already handles this.

### 4.7 Why a match always ends

Taking discards never shrinks the stock, so two stubborn players could trade cards for ever. A hand is therefore called dry after 120 End turns
(longest seen in the reference runs with a 120-turn limit: 87) and a match is settled after 60 deals (longest natural match: 40). Hard bound: 60 × 120 × 2 = 14,400 commits,
so tests use `maxCommits: 14400`. People should never meet either limit; both have copy in case.

### 4.8 Confirming and undoing

`reveals(s, m)`, judged on the masked view as the shell does:

| Move | `reveals` | Effect |
|---|---|---|
| `draw` | true | one tap with `direct: true`; final |
| `take` | true | the same |
| `end` that leaves cards in my hand, with stock left and `turns < 119` | false | **End turn**; **Take it back** until the partner has looked |
| `end` that empties my hand, or with `stock.length === 0`, or with `turns >= 119` | true | needs the button; final |

`take` uncovers nothing by itself; making it final is a choice. Both piles then follow one rule ("a card you've drawn is drawn"), nobody can try a card on, watch
their groups re-form and put it back, and a partner in the match never sees a card leave the pile and return. `direct: true` commits either move at once, whatever `reveals` says. An ordinary End turn shows the *partner* my cards but never tells the *mover* anything new, so undoing it is
fair until the partner has looked. This is the same narrow reading of Core §4.1 rule 7 that Gin Rummy uses.

### 4.9 Messages

`describe(e, names)`; N is the acting name, O the other. Cards use `cardShort`.

| Event | Line |
|---|---|
| `draw` | "N draws from the stock." with " 6 left." added when `left <= 9`. Never names the card, on either phone. |
| `take` | "N takes the 7♥." |
| `meld` | "N lays down 7♥ 7♣ 7♦." |
| `lay` | "N tucks the 10♠ on." |
| `discard` | "N lets the K♦ go." |
| `turnover` | "The stock ran out. The pile goes back in." |
| `done` | out "N is out, and scores 22." · rummy "N goes rummy! 44 points." · dry "The stock is dry. N had less in hand and scores 16." or "The stock is dry, and it's level." |
| `deal` | "Hand 4. N goes first. The 5♣ is up." |
| `over` | "N gets there first, 104 to 81." or "The deck is worn out. N finishes ahead, 88 to 74." or "… level at 60." |

`whyNotMeld(cards): string | null` (pure, exported, used by the **Meld** button and `apply`), first match wins:

| Lifted | Line |
|---|---|
| fewer than 3 | "A meld needs at least three cards." |
| one suit, includes an ace and a king, and would be a run with the ace high | "Aces are low here. A-2-3 runs, Q-K-A doesn't." |
| one suit, not consecutive | "There's a gap in that run after the 5♠." (the card below the first gap) |
| anything else | "Three or four of a rank, or three in a row in one suit." |

Other reasons, shared by `IllegalMoveError` and `explainIllegal`:

| Case | Line |
|---|---|
| Laying or letting go before drawing | "Draw first, then lay down what you like." |
| A pile after drawing | "You've drawn already. Now let one go." |
| A tuck-on that does not fit | "The 9♦ doesn't fit there." |
| Fifth card on a set | "That set has all four already." |
| Letting go the card just taken | "You just picked that one up. Let a different one go." |
| Only the taken card left | "That leaves only the card you just picked up. Keep another one back." |
| No discard with cards left | "One more thing: let a card go." |
| A card used twice or not in hand | "One of those cards isn't in your hand any more. Have another look." |
| Not your go, or over | core's own messages |

### 4.10 The Tide (`bot.ts`)

`ruleBased` returning a **scored list**, so the kit's slips and noise apply. 100 units is five points: **one point is 20 units**. The policy sees only the masked view.

**Draw.** `t0 = bestMeldsAfterLayoffs(hand, table).total`. `tTake` is the lowest such total over hand plus top discard with one *other* card removed; `fits` is true if an
arrangement reaching it uses the taken card in a meld or lay-off. If hand plus discard goes down completely, `tTake = 0` and `fits` is true.

- `take`: `fits ? 60 + 20 × (t0 − tTake) : −160`
- `draw`: `0`

**End turn.** Let `R` be the cards left. If `R` is empty: `5000`, plus `500` when doubling is on and nothing was laid before. Otherwise the sum of

- `−20 × pips(R)`: heavy cards are a liability;
- `near × outs(R)`: for each pair in `R`, the cards that would complete a meld and are not in `R`, the pile or on the table (same rank: the rest of that rank; neighbours in suit: both ends;
  one apart: the middle);
- `−danger × risk(out)`: for the three possible sets with the discard and each run of three containing it, multiply the weights of the two missing cards, add up, cap at 12. A card in my hand, the pile
  or on the table weighs 0; any other weighs 1, or 3 if `picks` and it is in `picked[other]`;
- `−feed` if the discard would fit a meld already on the table;
- **holding back** (`hold`): only when doubling is on, I have laid nothing, this move lays nothing, and the other hand has 6 or more cards. If `f = bestMeldsAfterLayoffs(R, table)` has a meld
  and at most two cards left over, add `60 + 20 × (pips(R) − f.total)`.

| | Ripple | Swell | Surge |
|---|---|---|---|
| `near` / `danger` / `feed` | 15 / 0 / 0 | 15 / 3 / 40 | 30 / 5 / 80 |
| `picks` | no | no | yes |
| `hold` | no | no | yes |
| `blunderRate` / `blunderSpan` | 0.25 / 300 | 0.12 / 200 | 0.02 / 80 |
| `evalNoise` | 60 | 40 | 6 |

`thinkMs` keeps the kit's defaults. The policy tells levels apart by its `level` argument. `disclosures`: Ripple "Ripple never worries about what it hands you." · Swell "Swell forgets which cards you
picked up." · Surge "Surge remembers what you picked up from the pile, and may hold a hand back to go rummy when that counts double."

**Hint** (solo, the shell's lamp, `ViewProps.hint`). Draw or take: glow that pile. `end`: `say(hintLine(move, view))`, a pure function in `content.ts` that names
the first thing to do: "The Tide would lay three sevens and let the K♦ go." or "The Tide would keep its hand and let the K♦ go." Never copy it into the draft.

**Measured** with these numbers, 200 matches each, seven cards to 25 with doubling: Swell beat Ripple in 83 %, Surge beat Swell in 85 %. `near` of 30 beat 0, 15, 45 and 60 head to head. Holding back
won 52 % to 54 % of decided matches against the same bot without it. That is within chance for the sample, so treat it as character, not strength.

---

## 5. Data model

This module **writes no documents and opens no channels**. Core stores everything.

| Collection or channel | Shape | Private | Write |
|---|---|---|---|
| `table-rummy.matches/{matchId}` | `TableMatchDoc` with `table.game: Sealed<RummyState>`; the last run's events and the undo copy are sealed too | no, masked (honour table) | compare-and-set, every commit |
| `table-rummy.turns/{matchId}.{nnnn}` | `TurnDoc`, `move` as encoded in 4.3 | no | in the same batch as its commit |
| `table-rummy.solo/{memberId}.main` | `SoloDoc` with a plain `RummyState` | **yes** | optimistic set; works offline |
| `table-core-kit.index`, `.results`, `.rules` | core's shapes; `scores` is the match score | no | core |
| `table-core-kit.live.<matchId>` | nothing from this game | — | — |

Private documents are deliberately not used for hands in a partner match: the finishing phone must be able to count the other hand while its owner is away.

**Device-local only:** hand order (the kit, through `@/core/prefs`), lifted cards, the draft, `shownNo`. None may reach a document or channel.

`RummyState` has no version field; bump `game.version` (starts at 1) when a shape or rule changes. A rule key added later must treat a missing key as its default.

---

## 6. Content needed

All strings live in `content.ts` as plain data. Tone: a kitchen table after dinner. Warm, dry, brief; never gloating, no casino words, never "you lost".

### 6.1 Rules pages (final copy, five pages)

| # | Title | Body | Demo |
|---|---|---|---|
| 1 | What you're after | "Empty your hand first. Cards leave it in **sets** (three or four of a rank) and **runs** (three or more in a row, one suit). Aces are low: A-2-3 runs, Q-K-A doesn't." | A set and a run gather out of loose cards. |
| 2 | Your go | "Draw one: the hidden card from the stock, or the one you can see. Lay down any melds you like, or none. Then let one card go. You can't hand back the card you just picked up." | Stock to hand, meld to table, one to the pile, looping. |
| 3 | Tucking on | "Any card that fits a meld on the table can join it, on your go. **Whose meld it is doesn't matter.** Tuck the fourth seven onto theirs. They'll do the same to you." | 10♠ glides onto the far side's 7-8-9♠. |
| 4 | Going out | "No cards left? You're out, and you score what's still in the other hand: face cards 10, aces 1, the rest their number. Now and then someone lays a whole hand in one go. That's **going rummy**." | Last card leaves; the other hand opens and is counted. |
| 5 | When the stock runs dry | "The first time, the pile is shuffled back in. The second time, the hand stops, and whoever is holding less scores the difference. First to the target wins the match." | `RaceTrack` moving from 12 to 34. |

House rules show as chips in the match header; the rules sheet states the defaults. The shell adds the honour line to the last page. Demos use small fixed hands with `MeldRow`, `Pile` and
`PlayingCard`, and are static under reduced motion.

### 6.2 Coach lines

Eight, at most 70 characters, one idea each, none telling a player which card to choose. Examples:

1. "Laid cards are safe. They're also somewhere for your partner to tuck."
2. "Look at their melds too. Your stray might live over there."
3. "Kings are heavy to be caught with. So are secrets."
4. "Down to two cards? Neighbours have more ways out than strangers."
5. "Taking a face-up card tells your partner something."

### 6.3 Presets, tile, manifest

| Item | Text |
|---|---|
| Classic | "Ten cards, first to 100. A long, slow companion of a game." |
| Seven cards | "Smaller hands, first to 25. About half an hour together." |
| One hand | "Ten cards, one hand, done. A dozen goes each." |
| Going rummy doubles | "Classic, but laying it all down at once counts twice." |
| `feature.ts` | title "Rummy", tagline "Lay them down, tuck them on, go out first.", icon "🎴", keywords `['cards', 'rummy', 'melds', 'sets', 'runs', 'deck']` |

### 6.4 Hand headlines

Eighteen: six each for `out`, `rummy` and `dry`. At most 48 characters; `{w}` is who scored, `{l}` the other partner. Each must read well on **both** phones. Dry lines never use a name, because
nobody may have scored. The line is `nextInt(fork(base, 'line-' + no), 6)`, so both phones show the same one. Examples:

| Kind | Lines |
|---|---|
| out | "{w} is out. The table did half the work." · "Last card, soft landing. {w} is out." |
| rummy | "All of it, all at once. {w} goes rummy!" · "{w} was very quiet, and now we know why." |
| dry | "The stock ran dry before anyone did." · "Nobody blinked. Count them up." |

### 6.5 Feats

| id | Condition | Line | Feed |
|---|---|---|---|
| `rummy` | either seat went rummy | "Went rummy in hand 3" (the first) | yes |
| `comeback` | the winner once trailed by 40 % of the target or more; not in One hand | "Came back from 46 behind" | yes |
| `big-catch` | a hand scored 40 points or more | "Caught 44 points in one hand" | yes |
| `photo-finish` | target 50 or more, margin 5 or less | "Five points in it" | no |
| `second-tide` | the winner went out after a turnover | "Went out on the second time round" | no |

`featsOf(final)` is pure and derives everything from `lines` and `score`.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

This module calls no platform service. It gives core `scores`, `outcome`, `feats`, `scoreLines` and `luck`.

- **Rewards** (weight 2, floor 6 commits each, paid once by core): a finished partner match pays **8 Shells to each partner** and 10 Bond XP, win, lose or draw. The first ever adds the
  passport stamp (10 Shells each, 1 Pearl, 20 XP). Solo: 1 Shell, at most 5 a day. A One hand match over within two goes each falls under the floor and simply shows no reward line.
- **Notifications:** core's "Your turn in Rummy", once per seat flip, body "Sam made a move · 43 – 28". Not after the draw half of a turn. No hand, card or total ever appears in one.
- **Feed:** core's one line per finished partner match with the first `feed: true` feat, for example "finished Rummy — this one goes to Sam, 104 – 81 · Went rummy in hand 3". Single hands and solo never post.
- **Stats:** core's plays, wins, draws, best score, first or second mover, solo by level.
- **`scoreLines(final)`:** one row per scored hand, "Hand 3" or "Hand 3 · rummy" or "Hand 3 · stock dry", points in the scorer's column and "–" in the other. Classic can run past 20 hands, so with more than
  eight rows the oldest merge into "Hands 1–14" with their sums, leaving eight in all. For One hand, show the rows of 3.6 instead.
- **`luck(turns, final, names)`** reads the unmasked `final.tally`:

| Line | Values | Expected |
|---|---|---|
| Points dealt, average | `round(dealt / deals)` | 65 for ten cards, 46 for seven (340 ÷ 52 a card) |
| Stock draws that fitted | "11 of 18" | none |

  Headline: a gap under 6 in the first line gives "The deck was even-handed.", otherwise "The deck was kinder to Sam." (the lower average). Null if no hand was scored.

---

## 8. Juice and delight

All through `@/core/fx` and the kit's `useCardAnimator(comfort.speed)`; durations at 1×.

| Moment | What happens |
|---|---|
| Deal | Kit riffle, cards alternate out 70 ms apart, mine turn up as they land and slide into groups. At most 1.6 s; a tap skips it. |
| A card that fits | When a drawn card completes a group, the group closes around it in 180 ms with `sfx.play('match', { volume: 0.5 })`. Only on my phone. |
| **Laying a meld** | The cards leave the hand as one fan and touch down left to right, 60 ms apart, three rising `place` notes, `haptics.light()`. "In hand" rolls down. This is the game's basic pleasure and it happens the moment I tap **Meld**, before anything is sent. |
| **Tucking onto theirs** | The signature. The card slides in from the side it belongs on; the neighbours nudge 3 px and settle; one soft `pop`. On the partner's phone the same card slides onto *their* meld with my paw print beside it for 900 ms, in my colour and pattern. |
| One card left | Their single back stands up straight and sways once. Mine gets a slow glow. No alarm sound. |
| Turnover | The pile lifts, leaves its top card behind, and washes back into the stock, 500 ms, `sfx.play('splash', { volume: 0.5 })`. |
| Going out | The last card lands with `sfx.play('success')`; a beat; the other hand turns face up card by card (60 ms each) while the points count up beside it and float to the scorer. |
| Going rummy | Melds land one after another, 220 ms apart, each a note higher, then a shine runs along the whole shore. `haptics.success()` for the scorer. |
| Dry hand | Both hands open together; the difference slides to the lower side. No sting. |
| Match won | The shell's confetti and sounds. The shore stays on the table. |

- **Playing events.** Follow Shell §3.5: `view` is the position before the commit while `playing` is set. Use `usePlayEvents`, call `anim.release()` in a layout effect when `view` changes, and pass
  `quiet: true` for anything that is not my own commit.
- **My own End turn is already on the shore.** When the batch is mine, skip its `meld`, `lay` and `discard` events and animate only what follows them. After Catch-up or for the partner's batch, play them all.
- **Time budget.** The shell's watchdog (Shell §3.5 rule 4) allows 1,500 + 350 × events ms, divided by the speed, never more than 6 s; past it the View loses its last frames. Partner melds take 350 ms, lay-offs
  250 ms, a discard 250 ms, the count at the end at most 1,200 ms. The tightest case, `discard`, `done`, `deal`, then uses about 1.5 s of its 2.55 s. The new deal is not part of the batch: its flight starts
  from **Deal me in**, so `onPlayed()` does not wait for it.

| Event | Zones |
|---|---|
| `draw` | `stock` to `hand` or `opp`, card `secret?.card ?? HIDDEN` |
| `take` | `discard` to `hand` or `opp` |
| `meld` | `hand` or `opp` to `melds-near` or `melds-far` |
| `lay` | `hand` or `opp` to `{ zone, card }`, naming a card already in that meld |
| `discard` | `hand` or `opp` to `discard` |

- **Postcards** ride on End turn through the shell: "Thanks for the sevens."
- **Restraint.** The app never says a play was poor, never points out a meld I am holding back, never shows what the stock would have given.
- With speed off or reduced motion there are no flights, nudges or shines: cards cross-fade into place, and sounds and haptics carry the beat.

---

## 9. Accessibility and settings

- **Never colour alone.** Suits are shapes; groups are bracketed; whose melds is row plus solid or dotted bar; a tuck-on target has a ring *and* is the only tappable meld; unsent cards have a dashed outline *and* a label.
- **Real controls.** Piles, strip buttons, melds and panel buttons are at least 44 px in each direction; hand cards follow the kit's strip rule. Names come from the kit: "Stock, 24 cards. Draw.", "Run: seven of spades, …". A meld's name cannot carry its owner or what a tap does,
  so the row's `label` says whose melds they are ("Robin's melds") and, when cards are lifted, the View announces which melds take them: "Ten of spades fits one of Robin's melds."
- **Groups are spoken.** A focusable, visually hidden summary beside the hand: "One meld: three sevens. Others: king of diamonds, two of hearts. In hand 33." It is not a live region.
- **Live region.** The shell reads each `describe` line once. Local steps are announced briefly by the View: "Three sevens ready. Not sent yet." Opening the hand panel moves focus to its headline; closing returns it to the hand.
- **No drag needed.** All of it works by tap and by keyboard: arrows in the hand, Enter to lift, Tab to the strip button, the melds and **End turn**.
- **Text at 200 %.** The strip wraps to two lines, **Last hand** and **Look back** become icons with names, the shore and the panel scroll inside themselves.
- **No timers** anywhere.
- **Settings.** None of its own. `def.comfort = { cards: CARD_OPTIONS.fourColour || CARD_OPTIONS.largeIndex, looks: [{ key: 'cardBack', label: 'Card backs', options: from CARD_BACKS }] }`. Large index fits nine cards a row
  at 360 px, so ten cards need two rows; check that layout too.
- **Privacy.** Screen-reader names for the partner's cards say "face down".

---

## 10. Acceptance checklist

1. `node scripts/check.mjs table-rummy` is clean and every test in 11.3 passes, including both golden deals and vectors R1 to R16.
2. Drawing from either pile is one tap, final, and leaves the turn with me. Nothing can be laid before it.
3. Lifting three sevens and tapping **Meld** lays them; lifting Q♥ K♥ A♥ keeps them lifted and says aces are low; a run with a gap names the card before the gap.
4. With 10♠ lifted, only melds that accept it glow, on both sides of the shore. Tapping one tucks it on. A four-card set never glows.
5. 10♠ and J♠ lifted together can both go onto 7-8-9♠ with one tap. Taking the 10♠ back returns the J♠ too.
6. The card just taken can be laid or tucked on but not let go, and saying so names the reason. The dead end in 3.4 is refused with its own line.
7. **End turn** is off until a discard is chosen or the hand is empty. **Undo** in the bar puts every drafted card back.
8. Nothing drafted is ever visible on the other phone before End turn, live or not, and no channel message is sent.
9. Going out works by meld, by tuck-on and by discard. The panel's rows add up to the points on both phones, with doubling on and off and with the bonus.
10. Going rummy is recorded only when nothing was laid earlier in the hand; it doubles only with the rule on.
11. When the stock empties the first time, the top discard stays, the others form the new stock, and play goes on. The second time the hand ends and the lower total scores the difference; level totals score nothing.
12. **Two-phone scenario.** Sam starts a One hand match while Robin's app is closed. The first mover draws: 11 cards in hand, and the other phone has received nothing new. They lay or let go and tap **End turn**: exactly one "your turn"
    item arrives. It opens on Catch-up, which plays the turn in order. They play until someone goes out, with at least one card tucked onto the other's meld if one fits. Both phones show the same melds, points and result,
    one result record exists, and each partner is paid the same Shells once.
13. **No leaks.** At every step of scenario 12 before the end, no `data-tc-card` on Robin's page is a card in Sam's hand that was not taken from the pile, and the reverse; each `session.view` holds only `HIDDEN` for the other hand and the
    stock; turn documents contain `d` for stock draws.
14. Killing and reopening the app after a draw shows the same drawn card, an empty draft and an open turn.
15. A stale or refused End turn, and the bar's **Undo**, return every drafted card to the hand; an offline one keeps the arrangement. No card is ever drawn twice or missing for a frame.
    An ordinary End turn can be taken back until the partner's Catch-up has finished, and the partner then never learns of it. Draws, takes and the turn that ends a hand cannot.
16. In a longer match the hand panel appears once on each phone, **Deal me in** deals the next hand, a reload does not reopen it, and the next hand never flashes before it closes.
17. Solo works in airplane mode at all three levels and resumes mid-turn after a reload. Changing my hidden cards in a test does not change the Tide's decision.
18. At 360 × 640, 390 and 430 px, in both themes, an 11-card hand, both piles, one row of melds, the strip and the turn bar are visible with no page scroll and no clipped index. With three melds a side and eight cards in hand, every meld is
    visible or reachable by scrolling the shore only. Checked by screenshot, also with large index.
19. With reduced motion or speed off nothing flies and every step still completes. The whole turn can be played with a keyboard.
20. A match called off, shelved or drawn by agreement mid-hand does not crash the View or show the partner's hand.

---

## 11. Build notes

### 11.1 Files

| File | Contents | Lines |
|---|---|---|
| `feature.ts` | manifest: `load: () => import('./App')`, `shelf: 'cards'`, `models: ['versus', 'async-turns']`, `minutes: [5, 30]`, `soloPlay: 'stand-in'`, `offlineSolo: true`, `needsPartner: false` | 25 |
| `App.tsx` | `<TableGameScreen def={def} />` | 6 |
| `def.ts` | wiring, the only file that creates the worker | 75 |
| `rules.ts` | types, engine, legal moves, encode and decode, describe, explain, `whyNotMeld` | 390 |
| `draft.ts` | pure: add and remove melds, tuck on, `settle`, `targetsFor(cards)`, `toMove(draft)`, apply a draft to the shore | 130 |
| `summary.ts` | `featsOf`, `scoreLinesOf`, `luckOf`, `sumRows(last)` | 110 |
| `View.tsx` | layout, phases, gestures, proposals, playback | 330 |
| `Shore.tsx`, `HandPanel.tsx`, `LookBack.tsx` | 3.2, 3.6, 3.7 | 170 |
| `demos.tsx`, `content.ts` | five demos; all copy | 190 |
| `bot.ts`, `bot.worker.ts` | 4.10; two-line worker | 120 |
| tests, `e2e.play.mjs`, `README.md` | | 480 |

`rules.ts` and `bot.ts` run in the worker: import only the pure helpers of the cards and core kits there. If a kit index pulls React into the worker chunk, use the bot kit's fallback and file the request described in Bot §11.

**Build order:** `rules` with vectors and fuzz, `draft`, `bot` with self-play, then the static View with eleven cards at 360 × 640, gestures, hand panel, playback, demos, two phones.

`data-testid`s for the script: `rummy-act` (the strip's contextual button), `rummy-total`, `rummy-sort`, `rummy-panel`, `rummy-deal-in`, `rummy-lookback`. Cards carry the kit's `data-tc-card`.

`MeldRow` indexes are per row; the engine's are global. Keep the mapping in `Shore.tsx`, in one place. In a row, `highlight={[]}` still means "none tappable", so omit the prop only when melds should be inert as plain pictures.

### 11.2 Performance

`legalMoves` makes up to 12 arrangement searches. It is fast (4.4), but the session, View and bot all ask. Wrap View calls in `useMemo`; do not cache on the state object. The View needs `session.legal` for nothing except knowing it is my go.

### 11.3 Tests

**Golden deals**, computed with the built kits. `setup(rules, { seed, n: 0 }, { firstSeat: 0 })`:

| Seed, rules | Seat 0, dealt order (points) | Seat 1 (points) | Up | Next stock cards | Stock |
|---|---|---|---|---|---|
| `rummy-1`, classic | 2S 9C 8H TD 7D 3S 6C 3H 4S AC (53) | 6D AS AD 5S 8C 2D TC 2C 9S QS (54) | KD | 3C JC 9H 6S JD | 31 |
| `rummy-2`, seven cards | 9H QD 5H 4D 4H TC QC (52) | 3D AD 8D 8C 8H KC 2C (40) | 4S | KS QS JH AS 9S | 37 |

On `rummy-1` seat 0 is dealt the run 2♠ 3♠ 4♠, so "In hand" goes from 53 to 44 when it is laid.

**Turn vectors**, all checked with the reference engine. Seat 0 is in `play` with the hand shown; the other hand is K♠ Q♠ 2♣ (22 points); two cards are left in the stock; doubling is on; the bonus is off; nobody has laid anything, unless said.

| # | Hand · table | Move | Result |
|---|---|---|---|
| R1 | 7H 7C 7D 6S TS KD 2H · 7S 8S 9S | `e:KD\|7H7C7D\|6S0,TS0` | table 6-7-8-9-10♠ and three sevens; 2H left; not a reveal |
| R2 | TS JS 2H 3H · 7S 8S 9S | `e:2H\|\|TS0,JS0` | run to the J♠; 3H left |
| R3 | the same | `e:2H\|\|JS0,TS0` | refused: J♠ does not fit yet |
| R4 | 4D 5D 6D 7D KS 2H · empty | `e:KS\|4D5D6D\|7D0` | tucking onto a meld laid in the same turn; 2H left |
| R5 | AS 2S 3S 7H 7C 7D 9D TD JD QD KH · empty | `e:KH\|AS2S3S,7H7C7D,9DTDJDQD\|` | rummy, 44 |
| R6 | as R5 with KS for KH · KH KC KD | `e:\|AS2S3S,7H7C7D,9DTDJDQD\|KS0` | rummy without a discard, 44 |
| R7 | 7H 7C 7D KH · empty, laid earlier | `e:KH\|7H7C7D\|` | out, 22 |
| R8 | as R7, nothing laid, doubling off | the same | `rummy`, 22 |
| R9 | 5S 5H, took 5H · 6S 7S 8S | `e:\|\|5S0` | refused: only the taken card left |
| R10 | 5S 5H, took 5H · empty | `e:5H\|\|` | refused: just picked up |
| R11 | 9S KH, took 9S · 6S 7S 8S, laid earlier | `e:KH\|\|9S0` | out, 22: a taken card may be tucked on |
| R12 | 7H 2C 3C · 7S 7C 7D | `e:2C\|\|7H0` | set of four; a further card is refused as full |
| R13 | QH KH AH 2C · empty | `e:2C\|QHKHAH\|` | refused: aces are low |
| R14 | 2C 9D 4H · stock empty, pile 9H 3D KC 6C, `over` 0 | `e:9D\|\|` | turnover: pile is 9D alone, stock is the other four, `over` 1; a reveal |
| R15 | as R14 with `over` 1 | the same | dry, 6 against 22: seat 0 scores 16 |
| R16 | 2C 9D KH, other hand KS 2D · as R15 | the same | dry, 12 against 12: nobody scores, the other seat goes first |

Also: with the stock *and* pile empty before the discard, the hand is dry at once (one card cannot make a new stock); the 120th End turn is dry; a card in two melds is refused; 3♠ and 7♠ can both join 4-5-6♠ in one turn.

**Further unit tests**

- `encode` and `decode` round-trip for every listed move and for R1 to R16; `reveals` for each row of 4.8.
- `bonus` with `out`, `rummy` (doubled, then added) and `dry` (not added). Next first seat after each kind of finish. Both match ends. Deal n is the same whatever happened before it.
- `viewFor`: idempotent; hides the other hand, stock and tally; `legalMoves(viewFor(s, seat), seat)` equals `legalMoves(s, seat)`.
- `draft`: a draft made at another position counts as empty; `settle` drops a stranded lay-off and re-indexes after a drafted meld goes; `targetsFor` with one card, two chained cards, and two ends; a draft's `toMove` is accepted by `apply` for 500 random drafts.
- `whyNotMeld`: each row of 4.9, and null exactly when `meldKind` is not null.
- `summary`: each feat's boundary; merged score rows; both phones choose the same headline.
- **Fuzz:** `fuzzSelfPlay` with `maxCommits: 14400`: 40 matches of One hand and 40 of Seven cards with doubling (about 7 s and 16 s in the reference run; lower the second to 15 if the suite feels slow). Random play does go out here, so scoring is exercised. Invariant: 52 distinct
  cards across hands, stock, pile and table.
- **Bot:** 40 matches of Seven cards with doubling for each pair of neighbouring levels: the stronger wins at least 26. **Pass `maxCommits: 14400` to `selfPlay`**: its default of 500 cuts off long matches and counts them as unfinished. Fix the seeds.

### 11.4 `e2e.play.mjs` outline

1. Page A creates a partner match with **One hand**; B stays on Home. `shot('new-match')`.
2. The mover M is the page whose stock says **Draw**; the other is O. Open the match on M if needed.
3. M draws. Expect 11 `[data-tc-card]` in M's hand and no notice for O. Reload M: the same 11 cards.
4. If `rummy-act` offers to lay melds, press it and check that O's page shows no new meld. Lift a card, press `rummy-act` (**Let it go**), `shot('draft')`, press **End turn**.
5. O opens the match from the notice and Catch-up plays. Check that no `data-tc-card` on O's page was still in M's hand. `shot('their-go')`.
6. Loop, at most 125 goes: draw from the stock; press `rummy-act` while it offers to lay melds; for each hand card, lift it and tap a glowing meld if there is one; let the highest card go; **End turn**. The 120-turn limit guarantees an end. If a dry hand is level, keep going into the next.
7. Expect the same points and result on both pages. `shot('result')`.
8. A starts practice at Ripple, plays two goes with the network off, reloads, and finds the same hand. `shot('solo')`.

Take every shot at 360 px wide in both themes.

### 11.5 Assumptions, and what to do if one is wrong

The core, bot and cards kits were built when this was written; the shell kit was not, so shell behaviour is taken from its spec.

| Assumption | If it does not hold |
|---|---|
| The shell skips its `session.legal` check for `layout.multiStep` (Shell §4.6 step 2). **This game depends on it.** | Stop and file a request to the shell. Listing every arrangement is not practical. |
| `propose(m, { direct: true })` commits an `explicit` move at once. | The pile proposes and the turn bar confirms. One extra tap a turn. |
| The bar shows **End turn** disabled when there is no proposal. | The strip's button and captions already say what is missing; nothing else changes. |
| An ordinary End turn may have `reveals: false` (4.8). | Return true; drop checklist item 15's "can be taken back" sentence and the **Take it back** rows. |
| Core strips `secret` for all but `event.seat`, and seals state, events and the undo copy. | Stop: this is the game's privacy. Raise it with core. |
| Core accepts the `one-hand` preset once its row is added. | Ship it as a chip in Our Rules ("Play to: One hand") until the row lands. |
| A small `Pile` with an action label is about 117 px tall, and `Hand` without a toolbar 174 px for eleven cards. Worked out from the kit's source, not measured in a browser. | Measure first. If short of room, drop the pile's `label` text in favour of its action before shrinking anything tappable. |

**Risks**

1. **Leaking the draft or a hand** is the worst bug here. The likely routes are a `describe` line, an event without `secret`, a helpful live-region announcement about the *partner's* cards, and logging.
2. **Clearing the draft at the wrong moment** (3.4) makes cards jump. Build and test that state machine before any animation.
3. **Match length.** If couples abandon Classic, the first remedy is to switch the bonus on in that preset (one word of data, about half the length). That changes the brief's scoring rule, so it is the owner's decision.
4. **Two rummy games.** Keep the tile blurbs distinct: Gin is "know when to knock", this is "lay them down, tuck them on".

### 11.6 Scope

**v1 (one session):** the full turn with melds, tuck-ons and draft; going out, going rummy, turnover and dry hands; four presets and four house rules; hand panel and itemised result; partner async and live; solo at three levels, offline; Look back; feats
and luck lines; five rules pages; tests and the two-phone script.

If time runs short, cut in this order: rules demos to static pictures, the "Somewhere in the stock" line, the paw print, Look back's "picked up" rows. Never cut tuck-ons onto the partner's melds, the why-not lines, the privacy tests or solo.

**Later:**

- **The 500-point game:** thirteen cards, taking any card from a fanned pile with everything above it, points for what you lay down, and two jokers. A separate rule set and screen, not a toggle here.
- **Aces high or low** as a house rule (the kit's `aceHigh: 'both'`).
- **Rearranging**: borrowing from melds on the table, as some families play.
- **One phone** when the kits offer it, checked with the curtain between turns.
- **Fair Shake replay** of a finished hand with both sides open.
- **"The seven you gave me"**: a small line in the panel naming the partner's meld that took most of the winner's strays.

---

## Changes

After the first version, 26 December:

- `layout.ownSounds`; `luck` takes `names` (3.2, 7).
- How the View shows the Tide's hint (4.10).
