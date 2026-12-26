# Go Fish — `table-go-fish`

| | |
|---|---|
| Kind | feature (routed at `/f/table-go-fish`) |
| Size | S (about 640 lines of module code plus 160 of text, plus tests) |
| Build wave | 2, priority 3 |
| Depends on | `table-core-kit`, `table-shell-kit`, `table-bot-kit`, `table-cards-kit`, `@/core/fx`, `@/core/ui`, `@/core/sdk` (one setting) |
| Catalog row (in core, already written) | `go-fish`, hands, luck, 5–10 min, async B, weight 1, floor 4, modes P S 1, hidden information, twist `books` |
| Genre | the traditional asking game for a standard 52-card deck, in its two-player pairs form |

Names in examples: **Sam** is seat 0 on phone A, **Robin** is seat 1 on phone B. Cards are written as codes
(`7H` = seven of hearts, `TS` = ten of spades). "The Tide" is the app's name for the computer player.

Numbers marked *measured* come from a throwaway prototype of exactly the rules in section 4, run on core's real
seed stream and the real bot kit. They describe simple bots, not people. Numbers marked *estimate* were not measured.

---

## 1. Summary and fantasy

Ask your partner for a rank you hold. If they have it, they hand it over, you lay the pair and you ask again. If they
do not, you go fishing in the pool. Most pairs of the 26 takes it.

It is the gentlest card game on the shelf and the one that sounds most like the two of you talking. Under the
sweetness there is one real skill: every question gives something away. When Robin asks for sevens and gets none,
Robin is holding a seven, and Robin knows you heard.

**The first 30 seconds.** Five or so cards fan out, a pair or two already laid. You tap a seven and your otter leans
over with a speech bubble: "Any sevens, Robin?" You press **Ask**. Either Robin's otter says "Oh, fine. Take it." and
the card slides across, or it says "Go fish!" and a card comes up out of the tide pool with a splash.

**After a month.** It lasts because it is a memory game about one person. Each rank has its own little two-note call,
so you start to recognise Robin's kings by ear. The end always turns into a run of sure asks, the result card says how
many of each other's asks you remembered, and Surge remembers all of yours.

---

## 2. Modes and two-player model

### 2.1 Modes

| Mode | v1 | Notes |
|---|---|---|
| Partner, by turns | yes | An ask is answered at once by the rules, so nobody waits for a reply. A run of good asks is one visit. |
| Partner, live | yes | The same match with both phones open. The ask pops up as a bubble on the other phone, with its call. |
| Solo against the Tide | yes | Ripple, Swell, Surge. Fully offline. |
| One phone, two players | when the shell enables it | Needs `'tabletop'` in core's `TABLE_CAPS` and the shell's `SHELL_MODES`. The shell's `Curtain` covers the table between turns. This module needs no change and adds no flag. |
| Team against the Tide | never | Hidden hands. |
| Head Start | none | The catalog lists none. Luck evens things out. |

### 2.2 How long it is

*Measured*, Swell against Swell: **49 asks** in a middling game (nine in ten under 53, longest 59) and **33 turns**
in all, so 16 or 17 visits each. Played live that is 6 to 8 minutes (*estimate*). By turns it is a companion for a few
days to two weeks (*estimate*). The new-match blurb says so: "Quick together, an easy companion by turns."

A shorter deck is the first item under "later" (11.6), with its numbers.

### 2.3 Who sees what

| Thing | Sam | Robin | Stored in the shared match document |
|---|---|---|---|
| Sam's hand | faces | a count, backs | sealed |
| Robin's hand | a count, backs | faces | sealed |
| Pool | a count | a count | sealed |
| Laid pairs | faces | faces | sealed, but in both views |
| Every ask and how it went | yes | yes | sealed, but in both views |
| A card drawn and kept | only if Sam drew it | only if Robin drew it | sealed; the event carries it in `secret` |
| A card handed over, or drawn and laid | yes | yes | public in the event |
| The rank Sam has tapped but not asked for | yes | no | not stored, not sent |

This is core's **honour table**: sealing keeps cards out of sight and out of the page, not out of reach of somebody
who takes the app apart. The shell prints that line in the rules sheet.

### 2.4 One exchange, moment by moment

| Step | Sam's phone | Robin's phone, open | Robin's phone, away |
|---|---|---|---|
| Sam taps `7S` | The card lifts. Bubble by Sam's otter: "Any sevens, Robin?" The bar shows **Ask**, **Undo** and "Can't be taken back". | Nothing. Core sends no ghosts in hidden games. | — |
| Sam presses **Ask** | Core applies the move, seals the state and commits with compare-and-set. The bubble stays. | — | — |
| The commit lands, Robin has `7C` | Robin's otter: "Oh, fine. Take it." `7C` and `7S` slide to Sam's stack. "Your go." | Sam's bubble pops with the sevens call, then Robin's own `7C` leaves the fan by itself. No tap needed. | Nothing is sent: it is still Sam's go. |
| Sam asks for kings, Robin has none | "Go fish!", a splash, `4H` turns over in Sam's hand. The turn passes. | "Any kings, Robin?", "Go fish!", a back slides to Sam's fan. "Your go." | One push: "Your turn in Go Fish". |
| Robin comes back | — | — | Catch-up plays both asks in order, then "Your go". If the memory list is on, it now shows **K**. |

### 2.5 Sync, conflicts and offline

- Everything goes through core's session. This module writes no document, sends no channel message and calls no
  platform service, except one personal setting (5.3).
- **Compare-and-set.** Only the seat to move may ask, so conflicts come from one member's two devices. The second
  commit is `stale`; the shell refreshes. No card is drawn twice, because the draw belongs to the state that won.
- **Partner away.** The rules answer for them. That is why a whole run of asks fits into one visit.
- **I am offline in a partner match.** The shell holds the ask and sends it on reconnect if the match has not changed.
  The View must show no answer and no drawn card before `playing` arrives.
- **Both devices open the result at once.** Core pays once.
- **Solo** uses core's private solo document: written locally first, playable with the network off.

---

## 3. Screens and flows

`App.tsx` renders `<TableGameScreen def={def} />`. Lobby, new match, header, turn bar, Catch-up, menu, rules sheet,
comfort sheet, result card, and all loading, empty, error and offline states belong to the shell. This module supplies
the table, the words and one small setting.

### 3.1 The table (`View.tsx`)

**Purpose.** See my hand, remember what they asked for, ask.

Regions from top to bottom, for 360 × 640 where the shell leaves about 436 px of height and 328 px of usable width:

| Region | Height | Content |
|---|---|---|
| Partner row | 72 | `OtterAvatar` 44 px (or the Tide's mark in solo) at the left, `OpponentHand` in the middle, partner's **pair stack** at the right |
| Memory list | 32, only when on | "Robin is after" and rank chips (3.3) |
| Tide pool | 120 (152 when the memory list is off) | the pool pile in an oval of water with fish shadows, the count, speech bubbles above it |
| My row | 56 | my otter 44 px at the left, my pair stack at the right, the run counter between them |
| My hand | 119 | `Hand`, sorted by rank |
| Gaps | 4 × 8 | |

That is 431 px with the memory list. Set `layout.minViewPx` to 400. When `--table-view-h` is below 420 px the pool uses
the small card size and drops to 88 px. When my hand passes 10 cards the kit uses two rows; the pool then goes small too.
Hands that large are rare (*measured*: usual maximum 7, one game in ten reaches 8, largest seen 11).

**Elements**

| Element | Built with | Behaviour |
|---|---|---|
| Partner's hand | `<OpponentHand count name zone="opp">` | Never receives a card id. Tapping it says "Pick one of your own cards. That's the rank you'll ask for." |
| Tide pool | `<Pile faceDown count label="Pool" zone="pool">` over an original SVG oval | Not a control for playing. Tapping it says "Ask first. Fishing comes after a no." Shows one fish shadow per 4 cards left, rounded up (10 at the start, 0 when empty). |
| My hand | `<Hand cards selected playable onTap newest zone="hand" disabled>` with cards from `sortHand(cards, 'rank')` | One tap picks a rank. Every card is playable on my go. No drag, no `onPlay`, no manual order: with one card per rank there is nothing to arrange. |
| Pair stack | local `PairStack`, root `data-tc-zone="pairs-{seat}"` | The last two pairs overlapped, small cards, and a large numeral. A button of at least 56 × 56 px that opens the pairs sheet (3.4). |
| Speech bubble | local `Bubble` | Points at the speaking otter. Text from 6.1. At most two lines at 360 px. |
| Run counter | text beside my otter | "2 in a row" from the second good ask of a turn. Hidden otherwise. |

**My go, nothing picked.** My cards sit 4 px higher than off-turn. After 6 s the shell may show a coach line (6.4).

**Tap a card.** `propose({ t: 'ask', rank })`. Every ask reveals something, so core's policy is always `explicit`:

1. The card lifts and my bubble shows the question, in exactly the words that will be used.
2. The turn bar shows **Ask** (`layout.primaryLabel`), **Undo** and the shell's note "Can't be taken back".
3. Tapping another card replaces the question. Tapping the same card again changes nothing and never asks.
4. **Ask** commits.

There is no optimistic animation. While the commit is in flight the bubble stays, with three soft dots after 400 ms.

**Off-turn.** Cards are not dimmed, so the hand stays readable, but taps go to `propose`, which answers with one of the
shell's "not your go" lines.

**States of the View.** `interactive` false: no lift. `playing` set: run 3.2. `phase` over: both hands are empty, the
pool is empty, the stacks stay with their numerals. A viewer whose hand is momentarily empty cannot occur (4.4).

### 3.2 Playing one ask

`animPlan(events, me)` is pure. It turns one commit's events into steps for `useCardAnimator` and the bubbles. While
`playing` is set, `view` is the position before the ask.

| Outcome | Steps at normal speed | Total |
|---|---|---|
| They have it | question 450 ms (150 ms for my own ask, which I have just read) → answer bubble 450 ms → both cards fly face up to the asker's stack, 280 ms, 70 ms apart → numeral ticks | about 1.4 s |
| Go fish, kept | question → "Go fish!" 450 ms → splash, card from pool to hand 320 ms; it turns over only on the drawer's phone | about 1.4 s |
| Go fish, and it is the rank asked for | question → "Go fish!" → the card rises **face up** out of the pool, holds 350 ms, then both cards fly to the stack → "Got one!" | about 1.9 s |
| Go fish, and it pairs with something else | as above with the smaller line "That goes with my fours, at least." | about 1.8 s |
| Somebody's hand ran out | one more card from the pool to that hand, 280 ms | + 0.3 s |

When a `fish` event is followed by a `lay` event, the drawn card flies straight from `pool` to `pairs-{seat}`; it must
not try to leave from the hand, where it has never been drawn. End every batch with the animator's `release()` and
`onPlayed()` together (`usePlayEvents` does the second). Bubble times scale with the speed setting like card flights.

Catch-up needs nothing extra: the shell calls the same code once per commit.

### 3.3 Memory list

An optional helper: the ranks my partner has asked for, was refused, and still holds. That is `readTable(view,
me).shown` (4.8), in rank order.

- Row text: "{Robin} is after" followed by chips "7", "J", "K". Empty: "{Robin} hasn't given anything away."
- **On** while the shell passes `hints: true` (the first three plays, or learner hints switched on). During that time a
  chip whose rank I also hold has a small hook mark, and the coach line may name it.
- **Off** afterwards, unless the member turns it on in the comfort sheet (**Memory list**: Automatic / Always / Never).
  When turned on by choice, the chips have no hook mark: the list helps memory, not judgement.
- It is each person's own choice and is not shown to the partner. It uses only things both have already seen.

### 3.4 Pairs sheet

Opened from either stack. A `Sheet` titled "Pairs so far" with 13 rows, ace to king. Each row shows the rank and up to
two pairs as `CardChips`, on Sam's or Robin's side of a centre line. Unlaid ranks show an empty dotted outline. It is a
plain read-only list, 40 px a row, scrolling inside the sheet. Before any pair is laid: "No pairs yet. Somebody ask
something."

### 3.5 Opening deal

The first time a match is drawn at zero commits on this mount, use `dealAnims` to deal both hands from the pool
(*estimate* 900 ms), then show the caption for pairs that came with the deal: "Straight from the deal: Sam 1, Robin 2."
This is local decoration. It is skipped when Catch-up is waiting and under reduced motion.

### 3.6 Result card

The shell's result card, with `scoreLines`, `luck` and `feats` from section 7. No `children`.

---

## 4. Rules and mechanics

### 4.1 Cards, deal and aim

- 52 cards, no jokers. Suits do not matter. A **pair** is two cards of the same rank, so there are 26 pairs, two per rank.
- `deal(cur, freshDeck(), [7, 7])` from the cards kit. `hands[0]` goes to the **starter** (`ctx.firstSeat`), `hands[1]`
  to the other. The other 38 cards are the **pool**; its last element is the top.
- Pairs in the opening hands are laid at once, before the first ask. They count. Pairs are made in ascending rank;
  within a rank the two lowest ids go together, so four of a kind makes two pairs and three makes one pair with the
  highest id staying in hand.
- Most pairs when all 26 are down takes the match.

### 4.2 One ask

On your go you must ask. There is no pass.

1. Name a rank you hold.
2. **They have it.** They hand over every card they have of that rank. In this version that is always exactly one card,
   because nobody can hold two of a rank. You lay the pair and **go again**.
3. **They do not.** You go fishing: draw the top card of the pool.
   - It is the rank you asked for: show it, lay the pair and **go again**.
   - It matches a different card in your hand: lay that pair, but the turn passes.
   - It matches nothing: keep it. Your partner sees a card, not which one. The turn passes.
4. **Empty hands.** After step 2 or 3, anybody whose hand is empty takes one card from the pool, the asker first, as
   long as there are cards. This is automatic, costs nothing and does not change whose go it is.

### 4.3 End, ties and scoring

- The match ends the moment 26 pairs are laid. That is the same moment as "the pool is empty and somebody has no
  cards" (4.4), so there is a single test for it.
- More pairs wins. The total is 26, so the margin is always even. The closest win is **14–12**.
- **13–13 is a draw.** No tie-break. *Measured*: about one match in eight.
- `scores(s)` is the number of laid pairs for each seat, public at all times.

### 4.4 Facts that follow from the rules

Use these as invariants in tests. The first three follow from the rules; the last two also held in every one of the
400 random games of the contract fuzz.

1. A hand never holds two cards of one rank.
2. A seat to move always holds at least one card, so it always has a legal ask.
3. Unlaid cards of a rank number 4, 2 or 0.
4. When the asker misses, no card of that rank is in the partner's hand, so all the other unlaid cards of it are in the
   pool. The chance of catching it is exactly `(3 − 2 × pairs of that rank already laid) / pool size`.
5. When the pool runs out before the end, each player holds exactly one card, and the two match. The last ask always
   succeeds. **`apply` is never asked to draw from an empty pool.** Treat that case as a programming error (throw a
   plain `Error`), not as a rule.

Consequence worth knowing: whoever has the go with one card left in the pool will lay every remaining pair. Endings
are short runs of sure asks, *measured* at 2 to 4 asks in most games. This is part of the game's charm. Do not
collapse them into one automatic move.

### 4.5 Rules options

```ts
export interface GoFishRules { books?: 'pairs' | 'four' }   // absent = 'pairs'; v1 supports only 'pairs'
```

v1 exports `RULE_SPECS: RuleSpec<GoFishRules>[] = []` and one preset, so core normalises the rules to `{}`. `setup`
stores `rules: { books: 'pairs' }` in the state, so matches made in v1 stay readable when the twist arrives. Do not show
a Books of Four control before it works.

### 4.6 State and moves

```ts
type Two<T> = [T, T];                                  // by seat

export interface AskEntry {
  by: Seat;
  rank: number;                                        // 1..13
  got: 'given' | 'caught' | 'none';                    // from the hand | drawn from the pool | neither
  also?: number;                                       // rank of another pair the drawn card made
  topped?: Seat[];                                     // seats that took a card because their hand was empty, asker first
}

export interface GoFishState {
  v: 1;
  rules: { books: 'pairs' };
  cur: SeedCursor;                                     // where the deal left it; nothing draws from it later
  hands: Two<CardId[]>;                                // HIDDEN in the other seat's view
  pool: CardId[];                                      // last = top; all HIDDEN in every view
  laid: Two<CardId[][]>;                               // pairs in the order they were laid
  opened: Two<number>;                                 // how many of them came with the deal
  turn: Seat;
  asks: AskEntry[];                                    // everything ever asked: public, at most 60 entries
  chain: number;                                       // good asks in a row so far in this turn
  best: Two<number>;                                   // longest run by each seat
}

export type GoFishMove = { t: 'ask'; rank: number };   // encoded 'a7'
```

*Measured*: the finished state is at most 2.3 kB of JSON.

`viewFor(s, viewer)`: a finished game is returned whole. Otherwise `pool` and each hand that is not the viewer's are
replaced by the same number of `HIDDEN`. A `'spectator'` sees neither hand. Everything else is public.

### 4.7 Engine

| Function | Behaviour |
|---|---|
| `setup(rules, seed, { firstSeat })` | 4.1. `turn = firstSeat`, empty log, zero counters. Ignores Head Starts. |
| `toMove(s)` | `null` when 26 pairs are laid, else `s.turn` |
| `legalMoves(s, seat)` | `[]` if not to move; else one ask per rank in hand, ascending |
| `apply(s, m, seat)` | 4.2. Never mutates. Throws `IllegalMoveError` as in 6.5 |
| `outcome(s)` | `null`, or win `{ winner, reason: 'most pairs', margin }`, or draw `{ reason: 'thirteen each' }` |
| `scores(s)` | laid pairs |
| `reveals(s, m)` | always `true`: even a refusal tells both sides something |
| `forced` | **not defined.** With one card in hand there is one legal ask, but the last asks belong to the player. |
| `explainIllegal(s, attempt, seat)` | 6.5 |
| `encode` / `decode` | `a` + rank. `decode` throws on anything else |
| `version` | 1 |

`chain` grows by one on `given` or `caught` and is 0 after a miss. `best[seat]` keeps the maximum.

**Events**, in this order, only those that happened:

| Event | Fields | Meaning |
|---|---|---|
| `ask` | `seat, rank, got, chain` | the question; `chain` is the value after this ask |
| `give` | `seat` (the giver), `card` | the card handed over, public |
| `fish` | `seat, left, secret: { card }` | a draw; `left` is the pool afterwards |
| `lay` | `seat, cards: [a, b], from: 'given' \| 'caught' \| 'also'` | the asker's card first |
| `top` | `seat, left, secret: { card }` | a card for an empty hand; possibly one for each seat |
| `over` | `laid: [n0, n1]` | all 26 pairs are down |

A `fish` that leads to a `lay` still carries its card only in `secret`. The `lay` event is what makes it public.
Core's default event masking is enough; do not define `eventFor`.

### 4.8 Reading the table (`memory.ts`)

One pure function serves the memory list, the coach line and the bot. It uses only public parts of the view.

```ts
export interface TableRead {
  shown: Set<number>;                 // ranks the other side has certainly got
  chance(rank: number): number;       // 0..1 that they hold it, for a rank I hold
}
export function readTable(view: GoFishState, me: Seat, remember = Infinity): TableRead;
```

Let `o` be the other seat. Go through `view.asks` by index `i`:

- **Arrivals.** Add `i` to `arrivals` if `o` missed without `also` (an unknown card stayed in that hand), and add `i`
  again if `topped` includes `o`. Hand sizes are visible to everyone, so arrivals are counted even for forgotten asks.
- Skip the rest if `i < asks.length − remember`.
- **Gone.** `gone(r)` means: remove `r` from `shown` and set `clear[r] = i`.
- If `by === o` and `got === 'none'`: add `rank` to `shown`. In every other case: `gone(rank)`. (If I asked, they
  either gave it up or never had it. If they succeeded, their card is laid.)
- If `by === o` and `also` is set: `gone(also)`.

Then `unknown = hands[o].length − shown.size`, and for a rank `r` that I hold:

1. `shown.has(r)` or an empty pool → 1.
2. `out = 3 − 2 × (pairs of r laid by anyone)`: copies that are neither mine nor laid.
3. `fresh = unknown` if `r` was never cleared, else `min(unknown, arrivals with index ≥ clear[r])`.
4. `places = max(out, unknown + pool.length)`.
5. Result `min(0.95, 1 − (1 − out / places) ^ max(0, fresh))`.

This treats unknown cards as independent, which is a good enough approximation here.

**Vectors.** Me = seat 0 holding `7S 8S 9S`; the other hand has 4 hidden cards; the pool has 20; one pair of aces and
one pair of twos are laid.

| `asks` | chance of 7 | of 8 | of 9 |
|---|---|---|---|
| none | 0.414 | 0.414 | 0.414 |
| they asked 7, none | 1 | 0.342 | 0.342 |
| I asked 7, none | 0 | 0.414 | 0.414 |
| I asked 7, none; then they asked 5, none | 0.130 | 0.342 | 0.342 |

### 4.9 The Tide (`bot.ts`)

`ruleBased` with a scored list: `score = Math.round(100 × readTable(view, seat, REMEMBER[level]).chance(rank))`.

| Level | Remembers | Extra | Tuning |
|---|---|---|---|
| Ripple | nothing you asked for (`0`) | scores the rank it was just refused as 0, if it holds another | kit defaults |
| Swell | the last 4 asks at the table | | kit defaults |
| Surge | every ask (`Infinity`), and which cards arrived since | | kit defaults |

```ts
export const botSpec: BotSpec<GoFishState, GoFishMove> = {
  game,
  strategy: ruleBased(pick, { describe: 'Asks for whatever it thinks you are holding.' }),
  levels: tuneLevels({}),
  disclosures: {
    ripple: ['Forgets what you asked for.'],
    swell: ['Remembers the last four asks at the table, yours and its own.'],
    surge: ['Remembers every ask, and works out what your new cards could be.'],
  },
};
```

*Measured* with the kit's `selfPlay`, 2,000 games per pairing (win / loss / draw, per cent, for the first named):

| Pairing | Result | Test band (400 games, seed `gf-levels`) |
|---|---|---|
| Surge against Swell | 53 / 34 / 13 | Surge wins more games than Swell |
| Swell against Ripple | 52 / 37 / 11 | Swell wins more games than Ripple |
| Surge against Ripple | 62 / 27 / 11 | Surge wins at least 1.6 games for each of Ripple's |

Luck keeps the levels close, and that is right for this game. Hiding ranks on purpose was tried (a penalty for asking
for a rank not yet shown). It never helped and larger penalties hurt, so it is not part of any level.

Hints: leave `hint` unset. The kit's default (Surge, without slips) answers the shell's lamp in practice games. The View shows
`ViewProps.hint` as a small lamp dot on that card plus `say("The Tide would ask for sevens.")`. It does not lift the card or
fill my bubble: a hint is never my proposal.

### 4.10 Balance (*measured*)

| Fact | Value |
|---|---|
| The starter's share of decided games | 53–54 % (core's loser-starts rule is enough) |
| Asks answered with a card | 28 % |
| Asks answered by the pool | 9 % |
| Average pairs per seat: dealt, given, caught, other lucky pairs | 1.1, 6.8, 2.0, 3.2 |
| Matches where a seat made fewer than 4 commits (core's floor) | none in 12,000 |

### 4.11 Golden vectors

All with rules `{}`. Pool cards are listed from the top.

| Seed | First | Seat 0 | Seat 1 | Laid by 0 | Laid by 1 | Pool |
|---|---|---|---|---|---|---|
| `cove-1` | 0 | `QH 3C 8S 6C 4D` | `3H 8D AC` | `9S 9C` | `AS AD`, `JD JC` | `5S TC QS KS 6S 7C …` (38) |
| `cove-1` | 1 | `3H 8D AC` | `QH 3C 8S 6C 4D` | `AS AD`, `JD JC` | `9S 9C` | the same |
| `cove-2` | 0 | `3C JD 6H TD 2D AD 4D` | `KC 3S TC 9H JH` | none | `5S 5C` | `9S 6D 4S 8C 7C JS …` (38) |

Hands are in the order dealt, with paired cards removed.

**First eight asks** of `cove-1`, seat 0 first, always asking for the lowest rank in hand:

| # | Seat | Move | Events after `ask` | Pairs | Pool |
|---|---|---|---|---|---|
| 1 | 0 | `a3` | give `3H`; lay `3C 3H` | 2–2 | 38 |
| 2 | 0 | `a4` | fish `5S` | 2–2 | 37 |
| 3 | 1 | `a1` | fish `TC` | 2–2 | 36 |
| 4 | 0 | `a4` | fish `QS`; lay `QH QS` (also) | 3–2 | 35 |
| 5 | 1 | `a1` | fish `KS` | 3–2 | 34 |
| 6 | 0 | `a4` | fish `6S`; lay `6C 6S` (also) | 4–2 | 33 |
| 7 | 1 | `a1` | fish `7C` | 4–2 | 32 |
| 8 | 0 | `a4` | fish `TH` | 4–2 | 31 |

**Whole games** on `cove-1`, seat 0 first:

- *Always the lowest rank*: 49 asks, **10–16**, seat 1 wins with margin 6. `best = [2, 6]`. Codes:
  `a3 a4 a1 a4 a1 a4 a1 a4 a1 a4 a1 a4 a5 a1 a2 a1 a2 a1 a2 a1 a2 a1 a2 a5 a1 a8 a10 a11 a12 a13 a10 a5 a2 a4 a2 a5 a10 a4 a5 a4 a6 a7 a5 a10 a7 a13 a3 a9 a3`
- *Always the highest rank*: 48 asks, **13–13**, a draw. `best = [6, 2]`. Codes:
  `a12 a8 a3 a1 a12 a6 a10 a13 a10 a6 a1 a13 a12 a1 a13 a4 a1 a13 a8 a13 a11 a8 a13 a7 a6 a8 a1 a6 a9 a6 a9 a6 a10 a6 a10 a6 a13 a6 a13 a10 a6 a1 a5 a7 a13 a3 a9 a3`

| Report on | Dealt | Given | Caught | Also | Expected catches | Remembered asks |
|---|---|---|---|---|---|---|
| lowest | 1, 2 | 6, 10 | 1, 2 | 2, 2 | 1.96, 1.39 | 1, 2 |
| highest | 1, 2 | 6, 9 | 3, 1 | 3, 1 | 2.07, 0.94 | 3, 2 |

**Built positions** (write the state by hand; put the remaining cards in the pool or in `laid` as needed):

| Case | Position and move | Expected |
|---|---|---|
| Catch | I hold `7S 9D`, they hold `KC`, pool top `7H`; ask 7 | `ask, fish, lay(caught)`; my go again; `chain` 1 |
| Empty after giving | they hold only `7C`, pool has cards; I ask 7 | `give, lay, top` for them; my go again |
| Empty after a pair | I hold only `7S`, they hold `7C 4D`; I ask 7 | `give, lay, top` for me; my go again |
| Both empty | I hold only `7S`, they only `7C`, pool of 2 fours; I ask 7 | two `top` events, mine first; then `a4` ends the match |
| Rank not held | ask 5 without a five | `IllegalMoveError`, state unchanged |
| Last ask | pool empty, one matching card each | `given`, then `over`; `toMove` is `null` |

---

## 5. Data model

### 5.1 Collections

This module declares none. Core creates and owns:

| Collection | Scope | Content | Written |
|---|---|---|---|
| `table-go-fish.matches/{matchId}` | shared | match payload; state **sealed** | compare-and-set, one batch per ask |
| `table-go-fish.turns/{matchId}.{nnnn}` | shared | the encoded move, `a7` | same batch |
| `table-go-fish.solo/{memberId}.main` | private to the member | practice game | written locally first |
| `table-core-kit.index`, `.results`, `.comfort`, `.rules` | as in core's spec | lobby rows, results, comfort | by core |

### 5.2 Private, compare-and-set, channel

- **Private:** hands and pool, by sealing and `viewFor`. The components and the bot receive only a view.
- **Compare-and-set:** the match document, for every ask.
- **Channel:** nothing from this module. Core sends presence (`{ table: matchId }`); hidden games send no ghosts.
- `asks` stays inside the sealed state although it is public, so that it can never disagree with the hands.

### 5.3 One personal setting

```ts
const [memory, setMemory] = useMySetting<'auto' | 'always' | 'never'>('table-go-fish.memory', 'auto');
const showMemory = memory === 'always' || (memory === 'auto' && hints);
```

It lives in the member's own settings and is not visible to the partner. An unknown stored value counts as `'auto'`.

---

## 6. Content needed

Tone: two otters who like each other very much and are each hiding cards. Short, dry, never mean, no baby talk. All
text lives in `content.ts`. `{them}` is the other player's name, `{ranks}` the plural.

Plural words: aces, twos, threes, fours, fives, **sixes**, sevens, eights, nines, tens, jacks, queens, kings.

### 6.1 Speech bubbles

At most 44 characters before names are filled in. Both phones must show the same line, so lines are picked by the
number of asks already made, never at random. With `n = view.asks.length` before the ask:

- question: `n % 3 === 2 ? RANK_ASIDES[rank] : ASK_LINES[(n * 5 + rank) % ASK_LINES.length]`
- answers: `LINES[n % LINES.length]`

**Questions, `ASK_LINES` (8, final):** "Any {ranks}, {them}?" · "Got any {ranks}?" · "I'm after {ranks}." ·
"{them}, my love. {Ranks}?" · "Would you be hiding {ranks}?" · "Hand over the {ranks}, please." ·
"I have a feeling about {ranks}." · "{Ranks}? Asking for a friend."

The third-ask lines, `RANK_ASIDES` (13, final). Each must contain its rank word:

| Rank | Line | Rank | Line |
|---|---|---|---|
| A | "Aces? I'd hold those tight as well." | 8 | "Eights? Two pebbles, one on top." |
| 2 | "Twos? Like us, only flatter." | 9 | "Nines? So nearly tens." |
| 3 | "Threes? Three wishes, one question." | 10 | "Tens? A paw and a paw of them." |
| 4 | "Fours? One for each paw." | J | "Jacks? The cheeky-looking ones." |
| 5 | "Fives? High ones, if you have them." | Q | "Queens? They'd like it here." |
| 6 | "Sixes? Lovely. Half a dozen hopes." | K | "Kings? Bring your finest." |
| 7 | "Sevens? They say they're lucky." | | |

**They have it, `GIVE_LINES` (8, final):** "Oh, fine. Take it." · "How did you know?" · "I'd only just got that." ·
"Here. Look after it." · "You were listening." · "That one was my favourite." · "Go on, then." ·
"Suspicious. Very suspicious."

**They have not, `FISH_LINES` (8, final).** Each contains the phrase: "Go fish!" · "Nope. Go fish." · "Not one. Go fish!" ·
"Go fish. Mind the splash." · "Sorry, love. Go fish." · "Never heard of them. Go fish." · "Go fish, and bring a towel." ·
"All out. Go fish."

**Caught it, `CATCH_LINES` (5, final):** "Got one!" · "Look what was down there." · "The pool likes me." · "Ha! Fresh catch." ·
"Still wet, still counts."

**Paired with something else, `ALSO_LINES` (4, final):** "That goes with my {ranks}, at least." · "Not what I asked for. I'll have it." ·
"A pair of {ranks}. Happy accident." · "Wrong fish, right pair."

### 6.2 Rules pages (4, final text)

| Title | Body |
|---|---|
| The aim | "Make pairs: two cards of the same rank. Suits don't matter. There are 26 pairs in the deck, and any you were dealt go straight down. When every pair is laid, the most pairs takes it. Thirteen each is a draw." |
| Asking | "Tap a card to ask your partner for that rank. You can only ask for something you hold. If they have one they must hand it over. You lay the pair and go again, for as long as it keeps working." |
| Go fish | "If they have none, you draw from the pool. Drew the rank you asked for? Show it, lay the pair and go again. If it pairs with another card, lay that too, but your turn is over. Empty hand? You get a fresh card from the pool." |
| Listening | "Asking gives something away: you must be holding that rank. So listen. If your partner asked for sevens and you draw one, you know what to ask for. The rules answer for whoever is away, so nobody has to wait." |

The shell adds the honour line and the line about the Tide. Demos (328 × 200, static under reduced motion): a pair
snapping together; a card sliding across after a question; a splash with a card; a bubble "7?" above a face-down fan.

### 6.3 Preset

| id | Title | Kind | Blurb | Rules |
|---|---|---|---|---|
| `classic` | Classic pairs | `classic` | "Ask, pair up, go again. Quick together, an easy companion by turns." | `{}` |

### 6.4 Coach lines (`def.coach(view, me)`), first match wins

1. A shown rank I hold: "{them} asked for {ranks}. You've got one."
2. Pool empty: "The pool is dry. You two are holding the same thing."
3. First ask of mine: "Tap a card to ask for its rank. Nothing happens until you press Ask."
4. I was refused in my last ask: "They had no {ranks} a moment ago. Try something else?"
5. Otherwise `null` (the shell's general lines apply).

`coach` receives no names, so write "Your partner" for `{them}` here.

### 6.5 Why-lines

| Situation | Line |
|---|---|
| Rank not in hand (`apply` and `explainIllegal`) | "You can only ask for a rank you're holding." |
| Rank outside 1–13, or an unknown move | "That's not something you can ask for." |
| Not to move (`apply`) | "It's not your go just now." |
| Tapping the pool | "Ask first. Fishing comes after a no." |
| Tapping the partner's hand | "Pick one of your own cards. That's the rank you'll ask for." |

### 6.6 Log and screen-reader sentences (`describe`)

| Event | Sentence |
|---|---|
| `ask` | "Sam asks Robin for sevens." |
| `give` | "Robin hands over the seven of clubs." |
| `fish`, seen by the drawer | "Go fish. Sam draws the four of hearts." |
| `fish`, seen by the other | "Go fish. Sam draws a card." |
| `lay` | "Sam lays a pair of sevens." With `caught`: "Sam caught one, and lays a pair of sevens." |
| `top` | "Robin's hand is empty, so Robin takes a card." With `secret`: "… takes the nine of spades." |
| `over` | "All 26 pairs are down. Sam 14, Robin 12." |

---

## 7. Rewards, notifications, activity feed, stats

Core does all of this. This module only supplies `scoreLines`, `luck` and `feats` (`report.ts`).

| Item | Value |
|---|---|
| Weight 1, partner match with both at the floor of 4 commits | 4 Shells each and 5 Bond XP, the same whoever won |
| First finished match of this game | passport stamp: 10 Shells each, 1 Pearl, 20 Bond XP |
| Practice | 1 Shell, at most 5 a day over all table games |
| Notification | core's "Your turn in Go Fish", once, when the go changes hands. Never per ask in a run. |
| Feed | core's one line at the end, plus the first feat with `feed: true` |

**Score lines** (`scoreLines(final, names)`), from `opened` and `asks`. The four rows add up to the pairs laid:

| Label | Value per seat |
|---|---|
| "Came with the deal" | `opened[seat]` |
| "Asked for and given" | asks with `got: 'given'` |
| "Caught in the pool" | asks with `got: 'caught'` |
| "Lucky extras" | asks with `also` |

**Luck report** (`luck`; needs only the final state):

- Expected catches: replay `asks` with `pool = 38` and the laid pairs from `opened`. For every ask that was not given,
  add `(3 − 2 × laid of that rank) / pool` for the asker, then take one from the pool. After each ask, update the laid
  counts for `rank` (if it succeeded) and `also`, and take one from the pool for every seat in `topped`. The pool must end at 0.
- Lines: "Caught in the pool", actual values, with `expected` like "about 2.0 and 1.4"; and "Asks remembered":
  how often a seat asked for a rank the other had shown, and got it (`recalls`, no `expected`).
- Headline: let `d` be actual minus expected. If the two `d` differ by less than 1: "The pool played fair." Otherwise
  "The pool was kinder to {name}."

`recalls(final, seat)`: walk the log with a set of ranks shown by the other seat. Their miss adds the rank, their success
and their `also` remove it. When this seat asks, a `given` on a rank in the set counts one; the rank is then removed.

**Feats** (at most one line each, in this order):

| id | Condition | Line | `feed` | *Measured* share of matches |
|---|---|---|---|---|
| `whisker` | 14–12 | "Settled by a single pair" (winner's seat) | yes | 25 % |
| `long-run` | `best[seat] ≥ 7` | "{n} asks in a row" | yes | 4 % |
| `run` | `best[seat]` is 5 or 6 | "{n} asks in a row" | no | 24 % |
| `elephant` | `recalls ≥ 5` | "Remembered {n} asks" | yes | 14 % |
| `good-water` | `caught ≥ 5` | "{n} straight from the pool" | no | 9 % |
| `level` | 13–13 | "Thirteen each" (no seat) | yes | 12 % |

If both seats earn the same feat, list both. Stats: core records plays, wins and draws per member. Nothing else is kept.

---

## 8. Juice and delight

Set `layout.ownSounds: true`. Sounds go through `sfx`, `haptics` and the cards kit's `cardSfx` only.

**Every rank has a call.** An ask plays two notes: `sfx.play('pop', { pitch: semitones(CALL[rank]) })`, then the same a
fifth higher (`+ 7`) after 0.11 s. `CALL` for ace to king: −8, −5, −3, 0, 2, 4, 7, 9, 12, 14, 16, 19, 21 (a pentatonic
ladder, low cards low). After a few games people hear a king coming. The bubble always shows the rank, so nothing depends on sound.

| Moment | Look | Sound | Haptic |
|---|---|---|---|
| Pick a rank | Card lifts 14 px; the bubble grows from the otter's mouth, 160 ms | first note of the call, volume 0.4 | `light` |
| Ask | My otter leans 3° toward the table | the whole call | none |
| Given | Partner's otter blinks; two cards cross and knock together at the stack; numeral pops 1 → 1.15 → 1 | `cardSfx.land()`, then `match` at 0.6 | `success` for the asker |
| My card is taken (live) | It slides out of my fan and the gap closes, 220 ms | `slide` at 0.5 | `light` |
| Go fish | Rings spread in the pool, one fish shadow darts away, the card rises with three drops of water | `splash` at 0.7 | `light` for the drawer |
| Caught it | The card comes up face first and waits 350 ms; both otters look `excited` | `splash`, then `combo` | `medium` for the asker |
| Second, third, fourth in a row | "2 in a row" bumps; the pitch of `match` goes up two semitones each time, at most 12 | `match` | none |
| Fish shadows | One leaves for every four cards drawn; the last circles alone | none | none |
| Pool runs dry | The water settles to a still mirror, and the caption says "The pool is dry." | `whoosh` at 0.3 | none |
| Match over | Both stacks fan 26 pairs briefly, winner's stack last; then the shell's result card | shell | shell |

**Otters' faces.** Asking: `calm`. Handing a card over: `happy`, never sad. After four refusals in a row: `sleepy` if
the avatar kit has that mood, else `calm`.

**Reduced motion or speed off.** Flights become 150 ms cross-fades; no lean, no rings; fish shadows are still. Bubbles
appear without growing and stay the same time, because they carry information.

---

## 9. Accessibility and settings

- **Nothing by sound or colour alone.** The rank is in the bubble, the caption and the log. Chips carry the rank as text.
  The hook mark has the label "you hold one".
- **Targets.** Cards show at least the kit's minimum strip; pair stacks are 56 px; everything else is at least 44 px.
- **Labels.**
  - My card: the kit's card name. The hand is labelled "Your hand. Tap a card to ask for its rank."
  - After a tap, a polite live region says "Ask Robin for sevens? Press Ask."
  - Partner's hand: "Robin's hand: 5 cards, face down." Pool: "Pool: 31 cards."
  - Pair stack: "Sam has 4 pairs. Show all pairs."
  - Memory list: "Robin is after sevens and kings."
- **Live region for play.** The shell's log speaks the `describe` sentences. Bubbles are `aria-hidden`, so that a screen
  reader hears each ask once.
- **Keyboard.** Cards and stacks are buttons; Enter picks; Escape clears the question (shell).
- **Text at 200 %.** Bubbles wrap to three lines and may cover the pool, never my hand. The memory list wraps to a second row.
- **Time.** No timers anywhere. Bubbles follow the speed setting.
- **Settings.** Comfort sheet: card back, four colours, large index (`comfort: { cards: true }`), plus the memory list
  switch through `comfort.extra`. Help text: "Shows the ranks your partner has asked for and still holds."
- **Themes.** Semantic tokens only. The water uses surface and accent tokens and is checked in light and Night Cove.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs table-go-fish` passes with the tests of 11.3.
2. The three golden deals, the eight listed asks and both whole games of 4.11 come out exactly as written.
3. `fuzzSelfPlay` with 300 games and `maxCommits: 80` finishes every game. After every move all 52 cards exist exactly
   once, no hand holds two of a rank, and the seat to move has a card.
4. Asking for a rank not in hand is refused with the line in 6.5 and changes nothing.
5. A caught card keeps the go; a card that pairs with something else is laid and the go passes; both are shown to both
   players. A kept card is shown only to the person who drew it.
6. A hand that becomes empty is topped up in the same commit while the pool has cards, for either seat.
7. The match ends exactly when 26 pairs are laid. 14–12 is a win with margin 2, and 13–13 a draw.
8. A tap on a card asks nothing. Only **Ask** does. A second tap on the same card does nothing.
9. **Two phones, by turns.** A asks and is given a card, asks again and is refused. B, whose app was closed, gets one
   notification, opens the match, sees both asks in Catch-up in the right order and with the same bubble lines, and can ask.
10. **Two phones, live.** With both in the match, A's question appears as a bubble on B's phone without a reload, and B's
    card leaves B's hand without B doing anything.
11. **Two phones, secrecy.** Before the match ends, no element, attribute or label on B's page names a card in A's hand
    or in the pool, and B's `playing` events contain no `secret` of A's.
12. Offline in a partner match, **Ask** holds the question, shows no card and sends it on reconnect.
13. A practice game at each level starts, plays and ends with the network off, and survives closing the app.
14. The bot gets only a masked view, never fails in 200 self-played games per level, and the order of levels in 4.9 holds.
15. The memory list shows exactly the ranks the partner was refused and still holds. It is on in a member's first three
    plays, off afterwards, and follows the setting at once. One partner's choice is not visible to the other.
16. At 360 × 640 nothing scrolls sideways and the table fits with 1, 7, 10 and 11 cards, with the memory list on, in both themes.
17. With reduced motion there are no flights, and each ask can still be followed from bubbles and caption.
18. A full turn can be done with a screen reader: hear the hand, pick, hear the question, ask, hear the answer.
19. The four score lines add up to the pairs laid. The luck report's pool count ends at 0. Feats match 7.
20. Both members get the reward once, even if both phones open the result together. No Books of Four control is visible.

---

## 11. Build notes

### 11.1 Size and files

```
src/features/table-go-fish/
  feature.ts        manifest                                                      ~20
  App.tsx           default export: <TableGameScreen def={def} />                  ~6
  def.ts            wiring, coach, bot connection                                 ~45
  rules.ts          engine, viewFor, encode/decode, explainIllegal               ~150
  memory.ts         readTable, recalls                                            ~50
  report.ts         scoreLines, luck, feats                                       ~70
  animPlan.ts       events → card and bubble steps                                ~55
  View.tsx          the table                                                    ~150
  parts.tsx         Bubble, PairStack, PairsSheet, MemoryList, MemorySetting      ~95
  bot.ts            botSpec                                                       ~30
  bot.worker.ts     serveBot(botSpec)                                              ~3
  content.ts        all text                                                     ~160
  rules.test.ts · memory.test.ts · report.test.ts · animPlan.test.ts · bot.test.ts · content.test.ts
  e2e.play.mjs      two-phone scenario
  README.md         what is built, deviations, known gaps, later list
```

`feature.ts`:

```ts
import { defineFeature } from '@/core/registry';
export default defineFeature({
  id: 'table-go-fish',
  title: 'Go Fish',
  tagline: 'Ask, pair up, and remember who asked for what.',
  icon: '🐟',
  load: () => import('./App'),
  keywords: ['cards', 'fish', 'pairs', 'ask', 'memory'],
  order: 126,
  needsPartner: false,
  shelf: 'cards',
  models: ['versus', 'async-turns', 'realtime'],
  minutes: [5, 10],
  soloPlay: 'stand-in',
  offlineSolo: true,
});
```

`def.ts` in outline:

```ts
export const def: TableGameDef<GoFishState, GoFishMove, GoFishEvent, GoFishRules> = {
  game, ruleSpecs: RULE_SPECS, presets: PRESETS, rulesPages: PAGES, View,
  bot: {
    connect: () => connectBot(() => new Worker(new URL('./bot.worker.ts', import.meta.url), { type: 'module' }), botSpec),
    levels: ['ripple', 'swell', 'surge'],
    lines: TIDE_LINES,
  },
  scoreLines, luck: (_turns, final, names) => luckOf(final, names), feats: (final) => featsOf(final),
  coach,
  comfort: { cards: true, extra: MemorySetting },
  layout: { primaryLabel: 'Ask', minViewPx: 400, ownSounds: true },
};
```

`rules.ts`, `memory.ts` and `bot.ts` import only pure functions, because they also run in the worker and in node tests.

### 11.2 Order of work

1. `rules.ts` and its tests, up to the golden games and a green fuzz run.
2. `content.ts`, `def.ts`, `App.tsx` and a plain View without animation: a playable match.
3. `memory.ts`, bot and practice.
4. Bubbles, `animPlan`, pool, pair stacks, sounds.
5. Memory list and setting, pairs sheet, report.
6. Reduced motion, screen reader pass, e2e, screenshots in both themes, README.

If time runs short, cut in this order: fish shadows, the 26-pair fan at the end, the pairs sheet (leave the numeral),
the opening deal animation. Never cut the bubbles, the memory list or the tests.

### 11.3 Tests

- **Rules:** vectors and built positions of 4.11; invariants of 4.4 through `fuzzSelfPlay({ games: 300, rules: {}, seed:
  'gf', maxCommits: 80, invariant })`; `reveals` always true; `encode`/`decode` for all 13 ranks and rejection of junk;
  event order; `apply` leaves its input untouched.
- **Masking:** no id from the other hand or the pool in `viewFor` for either seat or a spectator;
  `legalMoves(viewFor(s, seat), seat)` equals `legalMoves(s, seat)`; a finished state is returned whole.
- **Memory:** the vector table in 4.8; `shown` is always a subset of the other hand's true ranks (check in 200 random games);
  the result is the same from the full state and from the view.
- **Report:** the table in 4.11; sums and final pool of 0 over 200 random games; every feat row at and just below its limit.
- **animPlan:** each row of 3.2 from both seats; a caught card never leaves from the hand; no plan names a hidden card.
- **Bot:** asks for a shown rank it holds (Surge, without slips); Ripple does not repeat a refused ask when it has another
  rank and no slip or noise applies; order of levels as in 4.9.
- **Content:** counts and lengths in 6.1; every aside contains its rank word; every refusal contains "o fish"; rules titles
  at most 32 and bodies at most 320 characters.

### 11.4 `e2e.play.mjs` outline

The View's root has `data-testid="gf-table"`, `data-asks` (number of asks shown), `data-pairs` ("4-2") and `data-legal`
(encoded asks of the viewer, empty off-turn).

1. A opens New match, Partner, Classic pairs, starts it. `shot('new-match')`.
2. B opens the match. Exactly one page has a non-empty `data-legal`. `shot('deal')` on both.
3. Loop, at most 70 asks: on the mover's page tap the card of the first legal rank not refused in the last ask, check the
   bubble, press **Ask**, wait until both pages show the same `data-asks` and `data-pairs`.
4. After every fifth ask collect the card codes in the mover's hand and check that none appears in the other page's
   `data-tc-card` attributes or labels.
5. Once: close B, let A play until the go passes, open B again, `shot('catch-up')`.
6. At the end both pages show the same heading and pairs. `shot('result')`.
7. On A: practise on Ripple, ask once, expect the Tide to act or the go to stay with A within 5 seconds.

### 11.5 Risks and assumptions

| Topic | Assumption | If it is not so |
|---|---|---|
| Shell kit | Built to its spec. When this was written the kit's code did not exist yet. | Check `coach`, `comfort.extra`, `ownSounds` and `primaryLabel` against the real types first. |
| Pure imports | Rules can import `deal`, `freshDeck` and `rankOf` from the cards kit's entry without dragging React into the worker. | Ask the kit's owner for a pure entry. Do not copy the card model. |
| Two taps per ask | Core makes revealing moves `explicit`, so 49 asks are about 98 taps in all. | Accept it for v1: an ask cannot be taken back. If it feels slow in live play, raise it with core. Do not bypass it with `direct`. |
| Empty rule specs | The shell hides Our Rules when a game has none. | If it shows an empty sheet, report it to the shell's owner. |
| Names in coach lines | `coach` gets no names. | "Your partner" (6.4). |
| Replays | Golden games depend on the frozen seed stream and `deal`. | A changed vector means one of them changed. Report it; do not update the numbers. |

### 11.6 v1 and later

**v1 (must ship):** Classic pairs with the full ask, fish, pair and top-up rules; masking; partner play by turns and
live; practice at three levels, offline; bubbles, tide pool, pair stacks; memory list with its setting; score lines,
luck report, feats; reduced motion and screen reader support; tests and e2e.

**Later, in this order:**

1. **Short pool** (a quick preset; needs core's catalog row to allow one). Eight ranks, ace to eight, five cards each,
   16 pairs. *Measured* with a simple policy: 27 asks and 17 turns, about half of Classic; no seat below the floor of 4
   in 3,000 games. Better for playing by turns.
2. **Books of Four** (`books: 'four'`, preset `books`, "Books of four": "Collect all four. Thirteen books."). Seven cards
   each. An ask takes **every** card of the rank. A book is laid when all four are in one hand. A drawn card of the rank
   asked for keeps the go, whether or not it completes a book. Empty hands top up as in Classic. It ends at 13 books, so
   there are no draws. With an empty pool every ask still succeeds, because each unlaid rank is split between the two
   hands. *Measured*: 56 asks, 33 turns, and hands of up to 29 cards, so it needs one stack per rank instead of a flat
   fan. `readTable` needs counts instead of a set.
3. **One phone, two players**, as soon as core and the shell enable it.
4. **Say it out loud:** an optional switch that speaks the question with the device's own voice in live play. Off by default.

**Not planned:** bluffing (asking for a rank you do not hold), timers, more than two players.

### 11.7 Numbers in one place

| Constant | Value |
|---|---|
| `HAND_SIZE` | 7 |
| `TOTAL_PAIRS` | 26 |
| Pool at the start | 38 |
| Swell remembers | 4 asks |
| Chance cap | 0.95 |
| Cards per fish shadow | 4 |
| Feats | runs of 5 and 7, 5 recalls, 5 catches |
| Fuzz `maxCommits` | 80 |
| Commit floor (core) | 4 each |

---

## Changes

After the first version, 26 December:

- How the View shows the Tide's hint (4.9).
- Manifest `models` also lists `'realtime'` (11.1).
