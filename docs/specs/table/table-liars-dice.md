# Liar's Dice — `table-liars-dice`

> Five hidden dice each, rising bids, and one question: do you believe them?

| | |
|---|---|
| Domain / kind | table / feature, routed at `/f/table-liars-dice` |
| Size / priority | M / 2 |
| Depends on | `table-core-kit`, `table-shell-kit`, `table-bot-kit`, `table-dice-kit` |
| Genre | A traditional bidding-and-bluffing dice game. Rules only; every name, line and picture here is original. |
| Family / flavour | dice / bluff · 5–10 minutes · async fit B (best live, fine by turns) · reward weight 2 |

**How to read this.** Overview = `docs/specs/table/_overview.md`. "Core", "shell", "bot kit" and "dice kit" are the
four kits above; `table-four-in-a-row.md` section 11.2 is the file layout this module copies. **v1** is one
focused session; **later** is specified enough not to force a redesign. Words used throughout: a **cup** is one
partner's hidden dice for a round; a **bid** is a quantity and a face; to **lift** is to challenge; a bid **holds**
when the dice on the table meet or exceed it and is **tall** when they do not. Numbers marked *(measured)* come from
a throwaway reference implementation of section 4 with a fixed random stream; treat rates as approximate.

---

## 1. Summary and fantasy

Two otters, two woven cups, one lantern. You both shake, you both peek, and only you know what is under yours. "Two
fives," you say, with a face like butter wouldn't melt. "Three fives," says the person who knows that face better
than anyone alive. Do you go higher, or lift the cups?

It is the table's bluffing game, and its joke is that you are lying to the one person who can tell. The dice matter
less than what you both make of a pause. Every round ends with the cups up, so every fib gets its laugh.

**What it is for:** ten daft minutes on the sofa, or a slow exchange of outrageous claims across a day.

**The first thirty seconds.** The table opens with your cup and one button: **Shake**. Five dice rattle and settle.
Under your partner's name sit five face-down dice. The line reads "Say what you think is on the whole table." You
tap a 4, the counter shows "two 4s", you press **Make this bid**, and their phone says "Sam says: two 4s. Do you
believe it?" That is the whole game, learned.

**What keeps it interesting after a month.**

1. The opponent is your partner. You learn each other's tells, then learn to fake them.
2. **Table talk**: a straight-faced line you can attach to a bid ("Cross my paws."), true or not.
3. **Tall tales**, the result card's report: how many bids were tall, how many got past, who lifted well.
4. Wild ones bend the ladder, so there is a real decision each turn, not a coin toss.
5. Quick games, two twists, a Head Start, and a Tide that bluffs at three levels.

**Laws for this module.** No gambling frame: dice are lost and won, never money, chips or Shells. No drinking
reference anywhere. A tall bid is play, never a character flaw: copy says "tall", "fib" and "cheek", never "liar"
about a person (the game's title is the only use of the word). Nobody is told "you lost".

---

## 2. Modes and two-player model

| Mode | v1 | Rewards |
|---|---|---|
| **Partner** (live or by turns) | yes | Weight 2, section 7 |
| **Solo vs the Tide** (Ripple, Swell, Surge) | yes, fully offline | Practice only |
| **One phone** (tabletop) | when the kits switch `tabletop` on; no rules change here | None |
| **Us vs the Tide** (team) | never: shared play would need a shared cup, which removes the game | — |

### 2.1 Who does what

| Step | Phone of the partner whose go it is (Sam, seat 0) | Other phone (Robin, seat 1) |
|---|---|---|
| Round begins | Both cups are already dealt from the match seed. Sam taps **Shake** and sees Sam's five dice. | Robin can shake and look at Robin's own dice at once, whoever starts. |
| Sam bids | Picker → **Make this bid**, perhaps with table talk. Committed. | Bid bubble pops: "Sam says: two 4s." Status: "Do you believe it?" |
| Sam reconsiders before Robin looks | "Take it back" restores the turn. | Never learns of it. |
| Robin raises | Sees Robin's higher bid. | Picks any higher bid. |
| Robin lifts | Both cups turn up, matching dice hop and are counted. One die leaves. | The same thing, at the same moment if both are here. |
| Next round | Whoever lost a die starts. Both have fresh cups immediately. | As left. |

**One commit does two things.** Lifting settles the round *and* deals the next one. Nobody makes a visit just to
press "next".

- If the lifter was wrong, the lifter lost the die and also starts, so they are still to move: no seat flip and no
  notification until they open the next round.
- If the lifter was right, the seat flips to the bidder, who sees the whole reveal in Catch-up and then opens.

### 2.2 Live, async, offline

- **Live** (`session.partnerHere`): bids arrive in about a second. The other phone never sees a bid being composed;
  hidden-information games send no ghosts (shell rule).
- **By turns:** one bid or one lift per visit. A classic match took about 21 commits and 16 changes of turn, a
  quick one about 11 and 9 *(measured, Tide against Tide)*. Catch-up replays the partner's bid, or the lift, the
  count and their new opening bid.
- **Partner offline:** you can always shake, look at your dice and re-read the last reveal. Your bid stays
  undoable until seen. Core sends the "your turn".
- **You offline:** your cup and the current bid come from cache. Your bid is held by the shell and sent when you
  are back. A lift cannot be resolved offline in partner mode: the shell holds it as an unsent move and the cups
  stay down. Online, core hands over my own lift before the write has landed (Shell §4.7), so the cups only
  tremble until `session.busy` is false, then rise. Solo is unaffected.
- **Both act at once** cannot happen: one seat is ever to move, and core's compare-and-set commit rejects the
  stale one with a gentle re-read.

### 2.3 What is secret, and how

This is an **honour table** (Overview 3.5). The full state, with both cups, is sealed inside the shared match
document; `viewFor` gives each phone only its own cup. No private documents are used, because a lift must resolve
while the partner is away. The seal stops accidents and idle peeking, not a determined developer; the shell adds the
honour line to the rules sheet automatically. Our part: never render, log, label, animate or put in an event any
value of the other cup before the lift.

---

## 3. Screens and flows

`App.tsx` renders `<TableGameScreen def={def} />`. Lobby, new-match sheet, turn bar, Catch-up, log, comfort and
rules sheets and result card belong to the shell. This module draws the table.

### 3.1 Routes

`/` lobby · `?m=<matchId>` match · `?new=1&preset=quick` new-match sheet · `?mode=solo` practice. All are parsed by
the shell. A bad preset opens Classic.

### 3.2 New-match sheet content

- Presets: **Classic** and **Quick** in v1; **Spot On** and **No Wilds** later (section 6.3).
- "More options" (rule specs): dice each, and later the two twist toggles.
- Head Start, offered by core only when the record is lopsided: "The leader starts one die short".

### 3.3 The table (`View`)

Total height 400 px at 360 × 640 (`minViewPx: 404`); on taller screens the spare space goes above and below the bid
bubble.

```
+--------------------------------------+
| Robin's cup   [?][?][?][?][?]   5    |  partner row, 52 px, dice 36 px
|                                      |
|        ( Robin says: three 5s )      |  bid bubble, 64 px
|          1s are wild · 10 dice       |
|                                      |
|   [1]  [1]  [2]  [2]  [4]            |  my cup, 84 px, dice 57 px
|                                      |
|  [ - ]     four 5s      [ + ]        |  quantity, 48 px
|  [1]  [2]  [3]  [4]  [5]  [6]        |  faces, 48 px, lowest quantity under each
|                                      |
|  [ Lowest raise ]    [ Lift the cups]|  actions, 48 px
+--------------------------------------+
|  turn bar (shell): Make this bid     |
+--------------------------------------+
```

1. **Partner row.** The partner's dice face down through `<Die value={HIDDEN} size={36}>`, one per die left. The
   count is not repeated here if it crowds; the turn bar already shows dice left as the score.
2. **Bid bubble.** Large type, in words: "Robin says: three 5s". Second line: "1s are wild · 10 dice on the table"
   (or "1s are just 1s"). Table talk, when attached, is the shell's note bubble. Before the first bid: "Nothing said
   yet." Tapping the bubble opens a small popover listing this round's bids in order.
3. **My cup.** `<DiceTray dice={view.cups[me]} sound label="Your dice: 1, 1, 2, 2 and 4">`, sorted ascending. When a
   face is selected in the picker, the dice of mine that support it get `glow`. This shows only what I already know.
4. **Picker** (my go only). A quantity stepper and six face buttons drawn with `PipFace`. Section 3.4.
5. **Actions row.** With nothing selected: **Lowest raise** (a chip, hidden on an opening bid) and **Lift the cups**
   (hidden until there is a bid), plus **Spot on** in that twist. With a bid selected: three table-talk chips take
   the row instead (section 3.6). Undo in the turn bar brings the actions back.
6. **Not my go:** items 4 and 5 are replaced by one quiet line, "Robin is thinking about it", and the ladder peek
   (3.4) stays available. No disabled controls are shown.

### 3.4 Bid picker behaviour

- On my go nothing is proposed. The counter shows the smallest legal quantity for the face of the current bid, or 1
  on an opening bid, in muted type; no face is selected.
- **Tapping a face** selects it and sets the quantity to `max(shown quantity, minQuantity(face))`. Under each face is
  its lowest legal quantity ("3+"). A face with no legal quantity left is `aria-disabled` and dimmed; tapping it calls
  `why` with the matching line from 6.2.
- **Minus** stops at `minQuantity(face)`, **plus** at the number of dice on the table. A tap past either end calls
  `why`. Long press repeats every 140 ms. If no face is selected yet, plus and minus select the current bid's face
  (or, on an opening bid, call `why("Pick a face first.")`).
- **Lowest raise** selects the very next bid on the ladder.
- Every change calls `propose({ t: 'bid', q, f }, { note })`. The turn bar then shows **Make this bid**; the shell's
  Undo clears it. An untouched picker proposes nothing, so the primary button is disabled.
- **Ladder peek:** a small "?" by the counter opens a popover: "Next steps up: three 5s, three 6s, two 1s, four
  2s…" (the next six legal bids). It is the fastest way to teach the ones rule.
- At the top of the ladder (every die a 1) the picker is replaced by "Nothing goes higher than that. Lift the cups."

### 3.5 Lifting

**Lift the cups** is a labelled table control. First tap arms it for 3 seconds: the label becomes "Lift? No taking it
back" and both cups tremble. Second tap calls `propose({ t: 'lift' }, { direct: true })`. Letting it lapse disarms
it silently. With the comfort setting `confirm: 'never'` one tap is enough. **Spot on** works the same way
("Exactly three? No taking it back").

### 3.6 Table talk

When a bid is selected in partner mode (and `TABLE_CAPS.notes` is true) three short lines appear as chips. Tap one to
attach it, tap again to remove it; at most one. It is passed as the move's `note` and appears on the other phone as
the shell's note bubble. The three offered are drawn from the content list by a View-local shuffle, change every
round, and are **never chosen by whether the bid is true**. Not shown in solo.

### 3.7 The reveal and the recap

Events of a lift are animated from the `view` before it (section 8 has timings):

1. "Robin lifts the cups." 2. Face-down dice flip. 3. Matching dice hop one by one, bidder's cup first, with a
running number. 4. Verdict line: "Five 4s. The bid holds." 5. One die leaves its owner's row.

After `onPlayed()` the View shows a **recap card** from `view.last` in place of the bid bubble, cup and picker: both
old cups face up with matching dice marked, "Sam bid five 4s. There were five.", who dropped a die, and one button:
**Shake**.

**Shake** is local and cosmetic: the next cups were dealt by the commit, and shaking shows my own new dice with the
dice kit's tumble. It is what stops an async partner's opening bid from covering the reveal. Gate rule, for the
current round `r`:

```
needsShake = !view.over && shakenRound !== r && !view.bids.some(b => b.s === me)
```

`shakenRound` is component state. So on reload you may see the recap and shake again until you have bid this round,
never after. If the opponent (or the Tide) has already opened when you shake, their bid bubble pops 250 ms after the
dice settle. In round 1 there is no recap: the gate shows only your cup and **Shake**. While gated, `playing` batches
that contain a bid call `onPlayed()` after 200 ms without drawing it; the bid is read from `view.bids` afterwards. A
batch that contains a lift always plays and closes the gate.

### 3.8 Match end

The last reveal plays, the final die leaves, the empty cup tips over, then the shell's result card shows our score
lines, Tall tales and feats (sections 4.10, 4.11). `view.last` keeps the final cups on the table behind the card.

### 3.9 Empty, loading, offline and error states

| State | What shows |
|---|---|
| No matches yet | Shell lobby, our tagline, "Shake a cup together" as the empty line |
| Loading | Shell skeleton; no cups drawn |
| Waiting for partner's bid | Your dice stay visible, "Robin is thinking about it" |
| Offline with a bid or lift to send | Shell's held-move strip; cups stay down |
| Shelved, version mismatch, corrupt | Shell states; no game controls |

---

## 4. Rules and mechanics

### 4.1 The game in one paragraph

Each partner has five dice under a cup. Each round both cups are rolled in secret. The starter bids how many dice of
one face are on the table, counting both cups. Turn about, each must bid higher or lift. On a lift all dice are
shown: if the bid holds, the lifter loses a die; if it is tall, the bidder does. Whoever lost the die starts the next
round. Run out of dice and the match goes to the other partner. Ones are wild.

### 4.2 Types

```ts
import type { SeedCursor, Seat, TableEvent } from '@/kits/table-core-kit';

export interface LiarRules { dice: 5 | 3; wilds: boolean; spotOn: boolean }
export type Face = 1 | 2 | 3 | 4 | 5 | 6;
export interface Bid { s: Seat; q: number; f: Face }
export type LiarMove = { t: 'bid'; q: number; f: Face } | { t: 'lift' } | { t: 'spot' };

export interface Reveal {                    // public record of the round just settled
  round: number; bids: Bid[]; call: 'lift' | 'spot'; caller: Seat;
  cups: [number[], number[]]; count: number; ones: number; right: boolean;
  loser: Seat | null; gainer: Seat | null;
}
export interface Tally {                     // per seat, updated only when a round is revealed
  bids: number; tall: number;                // bids made; bids that did not hold
  caught: number;                            // tall bids of mine that were the bid lifted (correctly)
  bare: number;                              // bids with no supporting die in my own cup
  lifts: number; good: number; spots: number;// lifts made, lifts that were right, spot-ons that were right
  lost: number; rolled: number; wild: number;// dice lost; dice rolled; ones among them
}
export interface LiarState {
  cur: SeedCursor;                           // match root; never advanced, only forked
  wilds: boolean; spotOn: boolean;
  start: [number, number];                   // starting dice, and the cap for regaining
  left: [number, number]; round: number; turn: Seat;
  cups: [number[], number[]];                // sorted; HIDDEN (-1) entries for a masked cup
  bids: Bid[];                               // this round only, oldest first
  last: Reveal | null;
  spots: [number, number];                   // spot-on calls used, max 2 each
  brink: [number, number];                   // most dice the other seat had while this seat was on one
  tally: [Tally, Tally];
  over: { winner: Seat } | null;
}
export type LiarEvent = TableEvent & (
  | { t: 'bid'; seat: Seat; q: number; f: Face }
  | { t: 'lift' | 'spot'; seat: Seat; q: number; f: Face }
  | { t: 'cup'; seat: Seat; dice: number[] }                       // public: emitted only by a lift
  | { t: 'count'; seat: Seat; call: 'lift' | 'spot'; q: number; f: Face; count: number; ones: number; right: boolean }
  | { t: 'lose' | 'gain'; seat: Seat; left: number }
  | { t: 'round'; seat: Seat; round: number; left: [number, number] }  // seat = starter
  | { t: 'out'; seat: Seat });
```

### 4.3 The bid ladder

One function decides everything. `T` is the number of dice left on the table, both cups together.

```ts
/** Strict total order of bids. Wild ones are worth double. */
export const rank = (q: number, f: Face, wilds: boolean) => (wilds && f === 1 ? 20 * q + 7 : 10 * q + f);
export const beats = (a: Bid, cur: Bid | undefined, wilds: boolean) =>
  !cur || rank(a.q, a.f, wilds) > rank(cur.q, cur.f, wilds);
export const minQuantity = (cur: Bid | undefined, f: Face, wilds: boolean, T: number): number | null => { /* smallest q in 1..T that beats cur */ };
```

- **Legal bid:** `1 ≤ q ≤ T`, `1 ≤ f ≤ 6`, whole numbers, and `beats` the current bid. The cap `q ≤ T` applies to
  ones as well.
- **With wilds** this single order gives the traditional conversion exactly:
  - same kind of bid: a higher quantity of any face, or the same quantity of a higher face;
  - switching **to** ones: at least half the quantity, rounded up (from three 5s, two 1s is enough);
  - switching **back** from ones: at least double plus one (from two 1s, five of anything);
  - ones on ones: a higher quantity.

  Checked for all 3,600 ordered pairs of bids with quantities 1 to 10: the rank order and the four rules agree on
  every one.
- The ladder with wilds, from the bottom (quantity–face): `1-2 … 1-6 · 2-2 … 2-6 · 1-1 · 3-2 … 3-6 · 4-2 … 4-6 · 2-1 ·
  5-2 … 6-6 · 3-1 · 7-2 … 8-6 · 4-1 · 9-2 … 10-6 · 5-1 · 6-1 · … · 10-1`.
- **Without wilds** a 1 is the lowest face: `rank = 10q + f`, starting `1-1, 1-2, …`.
- **Opening bid:** any legal bid, ones included. There is no pass.
- **Top of the ladder:** when nothing beats the current bid, only the lift (or spot on) remains.

### 4.4 Counting

```ts
export const support = (dice: number[], f: Face, wilds: boolean) =>
  dice.filter((d) => d === f || (wilds && f !== 1 && d === 1)).length;
```

The count is `support` over both cups. With wilds, ones count towards any face; a bid **on** ones counts only ones.
`ones` in the reveal is how many wild ones were included (0 for a bid on ones or without wilds).

### 4.5 Resolving a lift

`right = count < bid.q`. If right, the bidder loses a die; if not, the lifter does. An exact match holds, so the
lifter loses. Then in order: update tallies for every bid of the round; write `last`; lower `left`; update `brink`;
clear `bids`; if the loser has no dice, set `over`, empty the cups and emit `out`; otherwise `round + 1`, the
**loser** starts, deal both cups and emit `round`.

Event order: `lift, cup (lifter), cup (bidder), count, lose, round | out`. Always six.

### 4.6 Dealing

```ts
export function rollCup(cur: SeedCursor, round: number, seat: Seat, n: number): number[] {
  const [v] = nextInts(fork(cur, `cup-${round}-${seat}`), n, 6);
  return v.map((x) => x + 1).sort((a, b) => a - b);
}
```

The root cursor never moves. Forks are one-shot, so a cup depends only on the match seed, the round and the seat,
never on how many bids were made or on the other cup. Fork labels must match `[a-z0-9-]+`.

### 4.7 Setup, seats, Head Start, end

- `setup(rules, seed, ctx)`: `start = left = [dice, dice]`; `turn = ctx.firstSeat`; round 1 dealt at once.
- With `ctx.headStart`, the seat that is **not** `forSeat` starts one die short (4 in Classic, 2 in Quick), and that
  is also its cap for regaining. It changes who has the edge: with equal Tide players the seat being helped won
  about 69 % in Classic and 75 % in Quick *(measured)*, which is why core offers it only on a lopsided record.
- Who starts match one is random; later matches use core's `loser-starts`. The first seat has no measurable edge
  (49.5 % over 3,000 games *(measured)*).
- `outcome`: `{ kind: 'win', winner, reason: 'last-die', margin: left[winner] }`. No draws.
- `scores(s) = s.left`, so the turn bar shows dice left.

### 4.8 Masking, reveals, undo, text

- `viewFor(s, viewer)`: while `over` is null, replace every die of a cup the viewer does not own with `HIDDEN`,
  keeping its length (both cups for `'spectator'`), and blank the cursor to `{ seed: '', n: 0 }`. Core does not
  require the seed to be hidden, but blanking it costs nothing and keeps derived dice out of the View's reach. When
  `over`, return the state unchanged. `last` is public. `legalMoves` uses only public fields, so it is identical on
  the full state and on the mask.
- `reveals`: `true` for `lift` and `spot`, `false` for `bid`. A bid can be taken back until it is seen; a lift never.
- `forced` is **omitted**. At the top of the ladder a lift is the only move, but turning the cups up is the player's
  moment and must not be played for them.
- `encode`: `b4.5`, `l`, `s`. `decode` throws on anything else.
- `describe(e, names)`:

| Event | Line |
|---|---|
| bid | "Sam bids four 5s." ("one 5", "two 1s") |
| lift / spot | "Robin lifts the cups on four 5s." / "Robin calls four 5s spot on." |
| cup | "Sam had 1, 1, 2, 2 and 4." |
| count, holds | "There are five 5s, three of them wild. The bid holds." (drop the wild clause at 0; "one of them wild") |
| count, tall | "There are three 5s. The bid was tall." |
| count, spot | "Exactly four. Spot on!" / "There are five 5s. Not quite spot on." |
| lose / gain | "Sam sets a die aside. 4 left." / "Robin wins a die back. 5 now." |
| round | "Round 3. Sam starts." |
| out | "Sam is out of dice." |

- `explainIllegal` and thrown `IllegalMoveError` sentences are in 6.2.

### 4.9 Twists (engine in v1, screens later)

The engine reads all three rule fields from version 1 and the tests cover them, so shipping a twist later adds a
preset, a toggle and at most one button.

**No Wilds** (`wilds: false`). Ones are ordinary and lowest. Nothing else changes.

**Spot On** (`spotOn: true`). When there is a bid, the seat to move may also call it exact.

- Exactly right: the caller regains one die, up to their own starting count. Already full: no die changes hands,
  only glory. The **bidder** starts the next round.
- Wrong: the caller loses a die and starts.
- Two calls per seat per match (`spots`), right or wrong. This keeps the end in sight.
- Events: `spot, cup, cup, count, lose | gain | (neither), round | out`.

**Length bounds** (use for `maxCommits`). A round has at most `6T` bids and one lift.

| Rules | Longest possible match |
|---|---|
| Classic, with or without wilds | 9 rounds, 333 commits |
| Quick | 5 rounds, 125 commits |
| With Spot On | at most 17 rounds, under 1,037 commits |

### 4.10 Tall tales (`def.luck(turns, final, names)`)

Pip averages say nothing here, so the shell's luck slot carries a report on the talking. Everything comes from
`final.tally`; `turns` is unused. Only revealed rounds count, and every round is revealed.

| Line label | Value per seat |
|---|---|
| Bids made | `bids` |
| Tall ones | `tall` |
| Tall ones that slipped past | `tall − caught` |
| Bids on a face they didn't have | `bare` |
| Wild ones rolled (wilds only) | "3 of 12", `expected: 'about 1 in 6'` |

Headline: the first rule that matches (names filled in): both `tall === 0` → "Not one tall bid. Suspicious."; one
seat's `tall − caught` ≥ 3 and more than the other's → "{name} got {n} tall ones past."; one seat with `lifts ≥ 3`
and `good === lifts` → "{name} lifted {n} times and was right every time."; equal `tall` → "Exactly as tall as each
other."; otherwise → "{name} told the taller tales." (more `tall`). Return `null` if either seat made no bid. A tall
bid may be an honest mistake, so never call it a lie.

`scoreLines`: "Dice left" `left`; "Good lifts" `"2 of 4"` each.

### 4.11 Feats (`def.feats(final)`)

At most one per seat, first match wins, only for the winner except spot on. "Classic" here means
`max(start) === 5`. Rates are for equal Swell players *(measured)*.

| Id | Condition | Line | Feed | About how often |
|---|---|---|---|---|
| `last-die` | winner's `brink ≥ 3` | "Came back from a single die" | yes | 3 % |
| `spot-on` | either seat `tally.spots ≥ 1` | "Called it spot on" | yes | later twist |
| `full-cup` | winner's `tally.lost === 0` | "Never lost a die" | yes in Classic, no in Quick | 15 % / 39 % |
| `honest` | winner's `tall === 0` and `bids ≥ 5` | "Won without one tall bid" | no | 24 % / 5 % |

### 4.12 The Tide (`bot.ts`)

`ruleBased(pick)` over the masked view; returns `Scored<LiarMove>[]` so the bot kit's humanizer applies noise and
slips. It reads its own cup, the number of dice it cannot see and the bids. It never sees your dice, and the kit
scrubs the seed.

```
n = unseen dice (yours)      T = all dice
p(f) = 1/3 if wilds and f ≠ 1, else 1/6
atLeast(n, p, k) = Σ_{i=k..n} C(n,i) p^i (1−p)^(n−i);  1 when k ≤ 0
need = q − support(mine, f)
P(q, f) = atLeast(n, p, need)
  if your latest bid this round was on f:  P = (1−belief)·P + belief·atLeast(n−1, p, need−1)

lift : 1000 · (1 − P(current bid))
bid  : pub = atLeast(T, p, q);  c = clamp(1.25 − 1.5·pub, 0.05, 0.95)       // chance it gets lifted
       1000 · ( c·P'(q,f) + (1−c)·0.5 ) − 8 · max(0, q − current q − 1)
spot : 1000 · chance of exactly need more dice · (left < start ? 1 : 0.5)
```

**Bluffing.** Once per decision, with probability `bluff`, it picks a face from 2 to 6 at random and treats itself as
holding one extra die of it: `P'(q, f) = P(q − 1, f)` for that face, otherwise `P' = P`. Use the `rng` passed to
`pick`; draw both numbers in a fixed order.

| Level | belief | bluff | evalNoise | blunderRate | Feels like |
|---|---|---|---|---|---|
| Ripple | 0 | 0.10 | 60 | 0.20 | Takes you at your word, sometimes lifts on a whim |
| Swell | 0.35 | 0.22 | 25 | 0.06 | Listens, bluffs now and then |
| Surge | 0.60 | 0.30 | 6 | 0 | Counts well and fibs with a straight face |

`thinkMs` stays at the kit's defaults. Win rates over 2,000 games each *(measured, with noise and slips approximated
by the reference script, so re-measure with the kit's humanizer)*: Swell beat Ripple 65 %, Surge beat Swell 57 %,
Surge beat Ripple 73 %.

**Disclosures:** all levels: "The Tide sees only its own cup. It works out the odds and sometimes bids on dice it
doesn't have." Ripple: "Doesn't read anything into your bids." It is never adjusted to the score.

`hint`: leave on with the kit default in solo. Odds are never shown in partner matches.

### 4.13 Numbers in one place

| Number | Value |
|---|---|
| Dice each | 5 Classic, 3 Quick |
| Head Start | leader one die fewer |
| Spot-on calls | 2 per seat per match |
| Lift arming window | 3 s |
| Table talk | 24 lines, 3 offered, 1 attached |
| `layout` | `multiStep: true`, `cellPx: 48`, `primaryLabel: 'Make this bid'`, `minViewPx: 404`, `ownSounds: true` |
| Engine version | 1 |

---

## 5. Data model

This module **writes no documents of its own**. Core stores everything in this module's namespace.

| Collection / channel | Writer | Shape | Private | Write mode |
|---|---|---|---|---|
| Match kit match doc for `table-liars-dice` | core | `TableMatchPayload` with `game: Sealed<LiarState>`, `rules: LiarRules`, `presetId` | shared, sealed | **compare-and-set** on every commit, undo and shelve |
| `table-liars-dice.turns/{matchId}.{n}` | core | `TurnDoc`, `move` = code from 4.8, `note` = table talk | no | create; reactions merge |
| `table-liars-dice.solo/{memberId}.main` | core | `SoloDoc` with `LiarState`, moves, level | **yes**, cached offline | set |
| `table-core-kit.results/{matchId}` | core | `ResultRecord` with feat ids from 4.11 | no | written once |
| `table-core-kit.rules/table-liars-dice` | core | Our Rules | no | merge |
| Match channel | core | presence only; no ghosts | n/a | not stored |

`TurnDoc.move` and events are readable by both partners and contain no hidden value: bids are public and `cup` events
exist only once both cups are up.

Masked example, seat 0's view after seat 0 opened with two 4s (seed `otter`, Classic):

```json
{ "cur": { "seed": "", "n": 0 }, "wilds": true, "spotOn": false,
  "start": [5, 5], "left": [5, 5], "round": 1, "turn": 1,
  "cups": [[1, 1, 2, 2, 4], [-1, -1, -1, -1, -1]],
  "bids": [{ "s": 0, "q": 2, "f": 4 }], "last": null,
  "spots": [0, 0], "brink": [0, 0], "tally": ["…zeros…", "…zeros…"], "over": null }
```

Not stored: picker contents, armed lift, `shakenRound`, which table-talk lines were offered.

---

## 6. Content needed

All text lives in `content.ts`. Tone: a warm host with one eyebrow raised. Gender-neutral, short, no gloating.
Quantities are words up to ten; faces are numerals ("three 5s", "one 5").

### 6.1 Rules pages (five; the last arrives with the twists)

| Title | Body | Demo |
|---|---|---|
| Shake and peek | You each have five dice under a cup. Every round you both shake and look at **your own** dice only. | Two cups, one lifted |
| Say how many | A bid is a guess about **every** die on the table, theirs and yours: "three 5s" means at least three. Take turns. Each bid must go higher: more dice, or the same number of a higher face. | "three 5s" stepping to "three 6s", then "four 2s" |
| Lift the cups | Don't believe it? Lift. If there are enough dice, the lifter sets one aside. If not, the bidder does. Whoever dropped a die starts the next round. Last one with dice takes the match. | Four matching dice hop against a bid of four |
| Ones are wild | A 1 counts as any face. Bids **on** 1s are worth double: to switch to 1s, halve the number and round up. To switch back, double it and add one.<br>• three 5s → two 1s<br>• two 1s → five 2s | The two steps on a ladder |
| Twists | **Spot on:** say the bid is exact. Right wins a die back, wrong loses one. Two calls each. **No wilds:** 1s are just 1s, and the lowest face. | none |

### 6.2 Status, coach and why-not lines

| Key | Line |
|---|---|
| Opening, my go | "Say what you think is on the whole table." |
| Reply, my go | "Do you believe it?" |
| Waiting | "{name} is thinking about it." |
| Coach 1 | "You can see {n} of the {T} dice. Roughly a third of the rest will help any bid." (wilds; "a sixth" without) |
| Coach 2 | "Not sure? Raise by one, or lift." |
| Why: too low | "That's not higher than {bid}." |
| Why: to ones | "To switch to 1s you need at least {q}." |
| Why: from ones | "After {n} 1s you need at least {q} of anything else." |
| Why: too many | "There are only {T} dice on the table." |
| Why: face spent | "There's no higher bid left on that face." |
| Why: lift with no bid | "There's nothing to lift on yet." |
| Why: spot-ons used | "You've used both spot-on calls." |

Coach lines reach the shell through a pure `coach(view, me)`: line 1 while there is no bid or only one, line 2 after
that. Coach 1 is accurate: with wilds each unseen die matches a chosen face from 2 to 6 one time in three.

### 6.3 Presets

| Id | Kind | Title | Blurb | Rules |
|---|---|---|---|---|
| `classic` | classic | Classic | "Five dice each, 1s are wild." | `{}` |
| `quick` | quick | Three dice each | "Fewer dice, faster fibs." | `{ dice: 3 }` |
| `spot-on` | twist, later | Spot-on calls | "Call it exact and win a die back." | `{ spotOn: true }` |
| `no-wilds` | twist, later | No wilds | "1s are just 1s. Easier sums." | `{ wilds: false }` |

Rule specs: `dice` choice ("Dice each": Five, Three; default 5). Later: `wilds` toggle ("1s are wild", default on)
and `spotOn` toggle ("Spot-on calls", default off).

### 6.4 Table talk (24 lines, up to 40 characters)

Each must work for a true bid and a tall one, never swear on anything serious, never insult, never mention drink or
money. Balance: a third earnest, a third daft, a third daring. Examples:

1. "Cross my paws."
2. "Would this face fib?"
3. "I counted twice."
4. "Lift it. I dare you."
5. "My cup is very full of these."
6. "Honestly? Honestly."
7. "A little shell told me."
8. "I'm as surprised as you are."
9. "Trust me, I'm adorable."
10. "No reason. Just a feeling."

Do not assume the couple live together: nothing like "I live with you, I'd know."

### 6.5 Verdict flourishes (12 lines, cosmetic, shown under the verdict)

Chosen by `round % list.length` so both phones match. Four each for *holds*, *tall* and *exactly met*. Examples:
"Every word of it true." · "Taller than the lamp." · "By a whisker." · "The cups have spoken."

### 6.6 Art

None to commission. Dice come from the dice kit in the member's skin. The cup is one inline SVG (woven basket, 2
tones from semantic tokens, about 60 lines) with three poses by CSS transform: down, trembling, tipped.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

The module calls no platform service. `feats`, `scoreLines` and `luck` are its only inputs to core's pipeline.

| Event | Shells, each partner | Pearls, couple | Bond XP |
|---|---|---|---|
| Partner match finished, either result, both past the commit floor | 8 | none | 10 |
| First finished partner match of this game (Table Passport) | 10 | 1 | 20 |
| Solo game finished | 1, at most 5 a day across the table | none | none |

The winner earns nothing extra; equal Shells are shown on both phones.

**Action for core: lower `minCommitsEach` from 6 to 2.** The seeded value of 6 would leave ordinary matches unpaid.
Between equal Swell players, one seat had fewer than six commits in about 58 % of Quick matches and 2 % of Classic
ones, and 85 % of Quick matches with a Head Start *(measured)*. A natural finish can be as short as two commits for
one seat (Quick with a Head Start; three without). A floor of 2 pays every match played to the end and still blocks
an instant "Call it". The module behaves the same whichever ships.

- **Notifications.** One "your turn" per change of seat, sent and cleared by core. A lifter who loses the die keeps the
  go, so nothing is sent until they open. A push never contains a bid or a die.
- **Feed.** One line per finished partner match plus the first feed-worthy feat: "won Liar's Dice against Robin. Came
  back from a single die." Never for solo, single rounds, or tall bids: teasing stays at the table.
- **Stats** (core): played, wins each, by preset, Head Start matches apart, solo record per level apart. No streaks,
  no "honesty rating", ever.

---

## 8. Juice and delight

Through `@/core/fx` only. Durations divide by the member's speed. The shell's watchdog for a six-event lift is
3,600 ms, so the whole reveal must stay under 3,000 ms at normal speed.

| Moment | Motion | Sound | Haptic |
|---|---|---|---|
| Shake | Cup rocks 3 times, then the dice kit's tumble | tray's own rattle | `haptics.light()` (tray) |
| Face or quantity change | Counter digit rolls 120 ms; my supporting dice glow | `sfx.play('tick', { volume: 0.3 })` | none |
| Bid lands | Bubble pops from the bidder's side, 220 ms | `sfx.play('pop')`, pitch `1 + 0.04 × q` | `haptics.light()` for mine |
| Lift armed | Both cups tremble 2 px | `sfx.play('tick')` | `haptics.tap()` |
| Reveal 1: lift | Cup rises and fades, 300 ms | `sfx.play('whoosh')` | `haptics.medium()` |
| Reveal 2: flip | Face-down dice flip, 60 ms stagger, 220 ms each (≤ 460) | dice kit's flip | none |
| Reveal 3: count | Each matching die hops; a big number counts up. `min(140, 1200 / count)` ms per hop. Wild ones hop with a small star | `sfx.play('tick')` rising in pitch | none |
| Reveal 4: verdict | Line and flourish slide in, hold 500 ms | `sfx.play('match')` holds, `sfx.play('splash')` tall; same on both phones | `haptics.light()` |
| Reveal 5: die leaves | Slides off the row into a dish, 350 ms | `sfx.play('slide')` | none |
| Out of dice | Empty cup tips over, 300 ms | `sfx.play('place')` | none |
| Match won | Shell's celebration | shell | shell |

Worst case at normal speed: 300 + 460 + 1,200 + 500 + 350 + 100 of gaps = 2,910 ms.

Reduced motion or speed "off": no rocking, trembling, hops or flips; dice cross-fade up, matching dice get a ring and
the final count at once, held 700 ms.

Small delights: when a count is exactly met the last die hops twice. When both cups had none of the bid face, the
table shows a single drifting feather. The Tide's bubble wobbles like water, identically for true bids and bluffs.

---

## 9. Accessibility and settings

- **Everything is a real button** of at least 44 px: stepper, six faces, Lowest raise, Lift, Shake, chips.
  At 360 px six faces fit as 6 × 48 px plus 5 gaps of 8 px (328 px).
- **Labels.** "Bid on 5s, lowest is three" with `aria-pressed`; unavailable faces use `aria-disabled` and stay
  focusable so the reason can be heard. The counter is a `spinbutton` ("Quantity", value text "four 5s").
- **My dice:** group label "Your dice: 1, 1, 2, 2 and 4". **Partner's:** "Robin's cup: 5 hidden dice". Nothing in the
  DOM (attribute, class, key or test id) may carry a hidden value.
- **Reveal** is spoken from `describe`: the two cups, the count, the verdict, the die lost. The running count is
  `aria-hidden`.
- **Not by colour alone.** Matching dice get a ring and a tick; wild ones a star; verdicts are words.
- **No time pressure.** The arming window only disarms. Screen-reader users get the same two activations with the
  armed state announced ("Lift? No taking it back").
- **Focus** moves to the first face button after Shake, and to the recap heading after a reveal.
- **200 % text:** the bubble and the actions row wrap; the picker becomes 3 × 2 faces; the View area may then scroll
  inside its frame, never the page.
- **Settings.** No settings of our own. The comfort sheet applies: confirm (3.5), speed, learner hints (coach lines),
  dice skin, left-handed (swaps Lift and Lowest raise). `comfort: { extra: DiceSkinPicker }`.

---

## 10. Acceptance checklist

1. [ ] `node scripts/check.mjs table-liars-dice` passes with every unit test in 11.4.
2. [ ] The ladder accepts two 1s and refuses one 1 over three 5s; accepts five 2s and refuses four 6s over two 1s.
3. [ ] Illegal faces and quantities cannot be proposed, and tapping one shows the matching line from 6.2.
4. [ ] The partner's dice never appear on my phone before a lift: not on screen, in the DOM, in labels, in the log or
       in events. Checked in both directions by the e2e script.
5. [ ] A lift on an exactly met bid costs the lifter a die; on a tall bid it costs the bidder one; the one who lost
       it starts the next round.
6. [ ] Wild ones are counted for 2 to 6 and not for bids on 1s, and the log says how many were wild.
7. [ ] Both phones show the same cups, count, verdict and flourish, live and in Catch-up.
8. [ ] After a reveal the recap stays until I tap Shake, even if the opponent has already opened the next round.
9. [ ] A bid needs **Make this bid** in every mode; it can be taken back until seen. A lift takes two taps (one with
       confirm "never") and has no undo.
10. [ ] Table talk attaches at most one line, reaches the other phone, and is not offered against the Tide.
11. [ ] Solo works offline at all three levels; the Tide always answers within 2 s and never sees my cup.
12. [ ] Quick starts with three dice each; Head Start gives the leader one die fewer.
13. [ ] **Two-phone scenario:** A creates a Quick match; both shake; each sees three own dice and three face-down.
        The starter bids "one" of a face they hold; it appears on the other phone; the other lifts; both see the
        count and "The bid holds."; the lifter drops to two dice, shakes and opens. Repeated to the end, the first
        starter wins and both phones show the same result card with equal Shells.
14. [ ] **Async scenario:** B closes the app, A lifts correctly, B reopens and Catch-up plays lift, flip, count and
        die, then the recap; after Shake B is to open.
15. [ ] Result card shows Dice left, Good lifts, Tall tales and any feat. No copy says "you lost" or calls anyone a
        liar.
16. [ ] No page scroll and no clipped control at 360 × 640, 390 × 844 and 430 × 932, light and dark, with five dice.
17. [ ] With reduced motion, sound off and haptics off, every step is still clear.

---

## 11. Build notes

### 11.1 Size and files

About 800 lines of module code, 260 of tests and 90 of e2e. Layout as in `table-four-in-a-row.md` 11.2.

```
src/features/table-liars-dice/
  feature.ts        id, title "Liar's Dice", tagline, icon '🎲', load, keywords, needsPartner: false        ~14
  App.tsx           <TableGameScreen def={def} />; feature.ts has load: () => import('./App')                 ~6
  def.ts            wiring: game, ruleSpecs, presets, headStarts, rulesPages, View, bot, scoreLines,
                    luck, feats, coach, layout, comfort; bot also has card (levelCard) and lines (TIDE_LINES) ~70
  rules.ts          engine: rank, beats, minQuantity, support, rollCup, setup, apply, viewFor, text         ~230
  report.ts         tallTales(final), featsOf(final), scoreLines(final)                                      ~70
  rules.test.ts · report.test.ts                                                                           ~210
  View.tsx          layout, gate state, usePlayEvents wiring                                               ~150
  parts/            BidBubble, BidPicker, LiftButton, RecapCard, Cup (SVG), demos                          ~260
  bot.ts · bot.test.ts · bot.worker.ts                                                               ~90/50/3
  content.ts        every string                                                                            ~130
  e2e.play.mjs · README.md
```

`headStarts: [{ id: 'one-fewer', label: 'The leader starts one die short', apply: () => ({}) }]`; `setup` reads
`ctx.headStart` itself. Build order: `rules.ts` with tests → `bot.ts` → `BidPicker` and `View` static → reveal
animation → recap gate → report → e2e.

### 11.2 View state

```ts
const [shakenRound, setShaken] = useState<number | null>(null);
const [armed, setArmed] = useState<'lift' | 'spot' | null>(null);    // cleared after 3 s, on any batch, on turn change
const [pick, setPick] = useState<{ q: number; f: Face } | null>(null); // cleared when `proposed` goes back to null
const [stage, setStage] = useState<RevealStage | null>(null);        // drives the reveal; holds its last frame until `playing` changes
```

Reset all four when `session.matchId` changes, and also when `me` changes (one-phone mode). During a reveal, draw dice
from the `cup` events, never by unmasking `view`. Key trays by `matchId` and round so a new cup never morphs out of
an old one.

### 11.3 `e2e.play.mjs`

The dice are random per match, so the script reads each page's **own** dice from the tray label "Your dice: …" and
always opens with "one" of a face it holds. That bid is always true, so the lifter always loses a die and the
outcome is known: with three dice each, five rounds and ten commits, the first starter M wins with one die left.

1. A: New match → Partner → Three dice each → Start. Both open it. `shot('shake')`.
2. Both tap **Shake**. Expect three own dice and "3 hidden dice" on each page, and that the partner tray exposes no
   value.
3. M picks a held face, expects **Make this bid** enabled, commits. O sees the bubble. `shot('bid')`.
4. O taps Lift once: expect "No taking it back" and no change on M's page. Taps again. Both see "The bid holds.".
   `shot('recap')`.
5. O shakes, opens with a held face; M lifts. Alternate to the end. Assert dice left after each round: `3–2, 2–2,
   2–1, 1–1, 1–0` (M first).
6. Expect the result card on both. `shot('result')`.
7. A: solo, Ripple. Shake; if A is to move, bid one of a held face; expect the Tide to answer within 3 s.

### 11.4 Pure units and vectors

Vectors use `setup(rules, { seed: 'otter', n: 0 }, ctx)` and were produced by a reference implementation that uses the
seed functions documented in the core kit (it reproduces that spec's `hash32('otter')` value). Bids are written
`q.f`, `l` = lift, `s` = spot on. First seat 0 unless stated.

**Cups**, `rollCup` for seed `otter`:

| Round | Seat 0, five | Seat 1, five | Seat 0, three | Seat 1, three |
|---|---|---|---|---|
| 1 | 1 1 2 2 4 | 1 2 3 4 5 | 1 1 2 | 3 4 5 |
| 2 | 2 2 4 6 6 | 2 3 4 5 5 | 2 4 6 | 2 4 5 |
| 3 | 3 3 5 6 6 | 1 1 3 3 4 | 3 3 5 | 1 3 4 |

**Matches:**

| # | Rules | Moves | Expected |
|---|---|---|---|
| V1 exact holds | classic | `5.4 l` | count 5, ones 3, `right` false, seat 1 loses; left `[5,4]`; seat 1 starts; round-2 cups `[2,2,4,6,6]`, `[2,4,5,5]` |
| V2 tall | classic | `6.4 l` | count 5, `right` true, seat 0 loses; left `[4,5]`; seat 0 starts |
| V3 bid on ones holds | classic | `3.1 l` | count 3, ones 0, seat 1 loses |
| V4 bid on ones tall | classic | `4.1 l` | count 3, seat 0 loses |
| V5 no wilds | `wilds: false` | `3.2 l` / `4.2 l` | count 3, ones 0: seat 1 loses / seat 0 loses |
| V6 spot on, full | `spotOn` | `5.4 s` | right, no die changes; left `[5,5]`; seat 0 (bidder) starts; `spots [0,1]` |
| V7 spot on, wrong | `spotOn` | `4.4 s` | count 5; left `[5,4]`; seat 1 starts |
| V8 spot on, regain | `spotOn` | V7, then seat 1 `1.2`, seat 0 `3.2`, seat 1 `s` | count 3, `gainer` 1; left `[5,5]`; seat 0 starts; `spots [0,2]`; seat 1 has no further `spot` |
| V9 Head Start | classic, `forSeat: 1`, first 1 | none | left and `start` `[4,5]`; cups `[1,1,2,4]`, `[1,2,3,4,5]` |
| V10 whole match | quick | `2.2 3.5 2.1 l` · `2.5 l` · `2.3 4.2 l` · `2.2 l` · `1.1 l` | dice left after each round `3–2, 3–1, 2–1, 1–1, 1–0`; seat 0 wins in round 5 after 13 commits; tallies seat 0 `{bids 5, tall 2, bare 1, lifts 1, good 1, lost 2, rolled 12, wild 3}`, seat 1 `{bids 3, tall 1, bare 0, lifts 4, good 2, lost 3, rolled 8, wild 0}`; `brink [1,3]` |

In V10 the starters are seats 0, 1, 1, 0, 0. `caught` was added to the tally after the vectors were made: by the rule
in 4.2 it is 2 for seat 0 and 1 for seat 1.

**Also test:**

- Ladder: total and strict over all bids; the four conversion rules over all pairs for `q` 1 to 10; `minQuantity`
  agrees with `legalMoves`; top of the ladder leaves only `lift`.
- `legalMoves` equal on full and masked state; empty for the seat not to move and after the end; no `lift` before a
  bid.
- `viewFor`: hides the right cup, keeps lengths, idempotent, hides both from a spectator, shows all when over. No
  `bid` event or `describe` line changes when only the hidden cup changes.
- `apply` does not mutate a deep-frozen state; wrong seat, low bid, `q > T`, non-integers and moves after the end
  throw friendly sentences. `encode`/`decode` round-trip.
- A lift's dice do not depend on how many bids came before it.
- **Fuzz** with `fuzzSelfPlay`, 500 games each: classic `maxCommits: 333`, quick `125`, spot-on `1037`, both wilds
  settings, with and without Head Start. Invariant: cup sizes equal `left`; `0 ≤ left ≤ start`; a lift lowers the total
  by exactly one; exactly one seat is at 0 when over. The reference engine passed 2,400 such games over all eight rule
  combinations, the longest being 333 commits.
- `report`: every headline branch; each feat and its feed flag; V10 gives no feat (winner's `brink` is 1).
- Bot, noise and slips off, bluff off: with `[3,3,5,6,6]` against five hidden dice at Surge it lifts on four 4s and
  raises over two 3s; with `[1,1,2,2,4]` it opens on 2s; every move is legal over 200 random positions per level; the
  same view and seed give the same move; changing the hidden cup never changes the move.
- Catalog: `hidden` is true and `viewFor` is defined.

### 11.5 Kit assumptions and fallbacks

| # | Assumption | If it does not hold |
|---|---|---|
| A1 | With `multiStep: true`, `propose` skips the shell's legality check and always previews. | The picker cannot build an illegal bid; if the shell commits at once in live play, keep the choice local and add our own "Make this bid" button. |
| A2 | `propose(m, { direct: true })` commits a revealing move immediately. | Drop the two-tap arm and use the turn bar's primary button for the lift. |
| A3 | `propose(m, { note })` keeps the latest note. | Hide table talk; nothing else depends on it. |
| A4 | The luck slot shows any `LuckReport`. | Put the Tall tales lines into `scoreLines`. |
| A5 | `DiceTray` flips `HIDDEN` to a value when `dice` changes at rest. | Settled: the dice kit's README confirms it. |
| A6 | `matchId` and round are enough to key trays. | Use the commit number. |

### 11.6 Risks

- **A leak through the side door.** Labels, React keys, test ids, console logs and the log sheet are the usual
  places. Checklist item 4 is the most important line in this file.
- **Recap against Catch-up.** The opponent's opening bid can arrive while the recap is up. Test: live partner, the
  Tide starting, and an async return with lift and opening bid both unseen.
- **The ones rule confuses newcomers.** The picker does the sums; the ladder peek and "3+" captions do the
  teaching. Never make a player convert in their head.
- **Watchdog overrun** at half speed: durations and watchdog scale together, but it is capped at 6 s; 2,910 ms doubles
  to 5,820 ms. Do not lengthen the reveal.
- **Tide balance.** Rates in 4.12 are approximations until measured with the real humanizer; tune `bluff` and
  `belief` first.

### 11.7 v1 and later

**v1 (must have):** Classic and Quick; partner play live and by turns; solo at three levels, offline; ladder with
wild-ones conversion; picker with why-not lines; lift, reveal, recap and Shake; masking; table talk; Tall tales; Head
Start; four rules pages; engine support and tests for both twists; e2e.

**Later, in order:** 1. **No Wilds** preset and toggle (no new screens). 2. **Spot On** preset, toggle, button,
rules page and feat. 3. One-phone play, once the kits enable it, with the shell's curtain between turns. 4. The dice
kit's woven-cup lift in place of our SVG. 5. A round-by-round replay from the result card.

**Never:** stakes, a clock, odds shown in partner matches, honesty scores, or any commercial name or look.

## Changes

Quality pass after the kits were built (the ladder, counting, state and move codes are unchanged; the cups of rounds 1 to 3 and the whole
match V10 were recomputed with core's seed stream and match):

- Root file is `App.tsx`; the solo slot is `main`; the dice skin picker goes in `comfort.extra`.
- `def.ts`: `coach`, `ownSounds`, `bot.card`, `bot.lines`; `luck` takes `names`.
- 2.2: a lift is shown only once it has been written.
- Still open with core: the commit floor of 2. With today's 6, more than half of Quick matches would pay nothing.
