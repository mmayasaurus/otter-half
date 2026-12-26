# Ten Thousand — `table-ten-thousand`

Kind: feature · Size: S (upper end) · Priority: 1 · Depends on: `table-core-kit`, `table-shell-kit`,
`table-bot-kit`, `table-dice-kit`
Route: `/f/table-ten-thousand` · Folder: `src/features/table-ten-thousand/` · Domain overview:
`docs/specs/table/_overview.md` (cited as **Overview §n**) · Research: Catalog §5.2 and §6.12.

File layout, `def.ts` wiring and the bot worker follow the reference module, `table-four-in-a-row` §11.2.
Where this file disagrees with a kit's own spec or with `docs/PLATFORM.md` on a call name or a prop, the kit and
the platform win; the rules, state shape, numbers and copy here still hold. Section 11.5 lists every kit
assumption with its fallback.

Originality: this is the traditional press-your-luck dice game under its generic name. The commercial name never
appears in code, copy, keywords or tests. The basket, the jar, the sea state and all wording below are our own.

Sample names: **Sam** (phone A, seat 0) and **Robin** (phone B, seat 1). "Pot" is the engine's word for the
points collected this turn; on screen it is always **the basket**.

---

## 1. Summary and fantasy

Two otters stand at the tideline with six dice and a basket. Roll, set aside something that scores, and the basket
fills. Then the only question that matters: carry it safely up the beach, or throw the rest once more and risk a
wave taking the lot? First past 5,000 gives the other otter one last go, and the higher score wins.

It suits two people who are often apart, because a turn is a small story with a beginning and an end. You play a
whole turn in twenty seconds; your partner opens the app and watches the same dice fall, including the moment you
should obviously have stopped. When both of you are there, you simply watch each other be brave.

**The first thirty seconds.** One big button: "Roll 6 dice". The dice tumble, the ones that score light up, one tap
on a glowing 5 drops 50 in the basket, and two buttons ask the whole question: Roll or Bank. Nobody has to read
the rules first.

**After a month.** The dice do not change, but you do: you learn that three dice left is "Rough", that your partner
never banks under 400, and that the last turn has no brakes. The last turn (nothing to lose, everything to
chase), the honest luck report, Quick and Long Haul lengths, and Head Start keep evenings different.

---

## 2. Modes and two-player model

Versus, turn-based, open information, dice from the match seed. There is no hidden state: both phones may see
every die, basket and score at all times.

| Mode (`TableMode`) | Seats | v1 | Notes |
|---|---|---|---|
| `partner` | Sam vs Robin, two phones | yes | A visit is one whole turn: several rolls, then a bank or a bust. |
| `solo` | me vs the Tide | yes | Fully offline, three levels, never in the feed. |
| `tabletop` | both on one phone | when the kits switch it on (`TABLE_CAPS.tabletop`) | No game code changes; nothing needs a curtain. |
| `team` | — | no | Not offered: the catalog row lists partner, solo and one phone only. |

**Turn shape in commits.** Each roll is its own commit, because it reveals something. A set-aside is not a commit;
it travels inside the next roll or the bank.

```
roll ─► pick dice ─► roll (carries the pick) ─► pick dice ─► bank (carries the pick) ─► other seat
  └► bust ─► other seat (same commit)   └► bust ─► other seat (same commit)
```

What each partner sees:

| Moment | The roller's phone | The other phone |
|---|---|---|
| Opening the turn | "Your go. Six dice, empty basket." and **Roll 6 dice**. | "Robin's go." and the last throw, dimmed. |
| Roll committed | Dice shake until the write is confirmed, then tumble to their values. | Live: the same tumble within about a second. Away: nothing yet, no notification. |
| Picking | Tapped dice lift with a ring; the basket shows what it would hold. | Live: once the pick could be banked, those dice get a dashed ring (the ghost). |
| Bank | Points slide from the basket to the jar; status "650 banked. You'll get a nudge when it's your go." Free **Undo** until Robin has looked. | One "your turn" notification. On opening, Catch-up replays the turn throw by throw, then "Your go". |
| Bust | The last dice give a small wobble, a wave line empties the basket. No Undo. | The same notification and replay, ending in the same wave. |
| Target passed | "You're past 5,000. Robin gets one last turn." | "Last turn. You need more than 5,150." |

**Sync.** All of it is `table-core-kit`:

- The match document holds the engine state. Every roll, bank, undo and shelve is one **compare-and-set** batch
  (match, turn record, index, and the result at the end). Two devices of the same member rolling at once: one
  commit wins, the other gets `stale` and redraws. A roll can never happen twice.
- Dice come from the seed cursor inside the state, so a retry of the same commit gives the same dice.
- **Private documents:** only the solo slot. **Channel:** only the ghost of the current pick, best effort.

**When the partner is away.** Play your turn and leave; the match waits without a clock. If you leave mid-turn, the
dice and the basket are exactly where you left them, and your partner sees "Robin is mid-turn with 450 in the
basket." Meanwhile you can practise against the Tide or start another match (the shell's limits apply).

**When I am offline in a partner match.** Rolling is disabled with "No signal just now. The dice will wait right
here." A bank may be pressed: the shell holds it and plays it when the connection returns, if nobody moved.
A roll is never queued, so nobody comes back to a bust they did not watch.

**Not paired yet.** Solo works; the shell wraps partner entries in `PartnerGate`.

---

## 3. Screens and flows

`TableGameScreen` (shell) owns the lobby, new-match sheet, frame, turn bar, Catch-up, move log, rules sheet and
result card. This module supplies one component, `View`, and data in `def.ts`.

### 3.1 Lobby and new-match sheet (shell)

- Blurb from the catalog: "Push-your-luck dice: bank it or roll again and risk the lot."
- Empty state: "No baskets out yet. First throw?"
- New match: preset **Classic** or **To 2,500**, optional friendly stake, Head Start when the shell offers it.
- Practice: level only (Ripple, Swell, Surge), always Classic in v1.
- An unknown `preset` in a deep link (for example `long` before it ships) opens Classic.

### 3.2 Match screen: the `View`

Numbers are for a 360 px phone (328 px content). Minimum View height 300 px.

```
┌──────────────────────────────────────────────┐
│ ‹  Ten Thousand            [To 5,000]      ⋯ │  shell header
│ 🦦 Sam 1,800       ·       3,100 Robin 🦦      │  shell turn bar seats: banked scores, always visible
│ ▸━━━━━━●───────────────────────  1,800/5,000 │  RaceTrack (shell building block), 56 px
│ ▸━━━━━━━━━━━━■─────────────────  3,100/5,000 │
│                                              │
│   [1]   [5]   [5]   [3]   [6]   [2]          │  DiceTray, six slots, 46 px dice
│  kept   +50   +50                            │  captions: "kept" = locked, ring = picked now
│           Pick all that score                │  text button, 44 px tall
│ ┌──────────────────────────────────────────┐ │
│ │ 🧺 200        100 + 100 picked            │ │  basket: big numeral, breakdown line
│ │ 3 dice left · Rough 28 %                  │ │  sea state for the next roll
│ └──────────────────────────────────────────┘ │
│ [            🎲 Roll 3 dice                 ] │  RollButton (dice kit)
│          A roll can't be taken back.         │
│ [ Undo ]                         [  Bank  ]  │  shell turn bar actions, thumb zone
└──────────────────────────────────────────────┘
```

The basket glyph in the sketch is a small inline SVG, not an emoji.

| Element | Details |
|---|---|
| **Race track** | `<RaceTrack target scores names marks={[target / 2]} />`. During a bank animation pass `previous`. |
| **Dice tray** | `<DiceTray>` with six fixed slots that never reorder. `locked` = set aside earlier this turn. `held` = my pick, `heldLabel="picked"`. `selectable[i]` = the die belongs to some scoring set (`canScore`, 4.4). `glow` = selectable dice not yet picked, only when `hints` is true and it is my pick. `ghostHeld` = slots of `ghost.keep` while my partner is picking. `rollId = view.rollNo`. Before the first throw of a match every die is `BLANK`. When it is a new turn (`phase: 'roll'`) the previous throw stays on show and nothing is selectable. |
| **Pick all that score** | Selects `bestPick(...)`. Hidden unless it is my pick; reads **Clear pick** when everything it would choose is already picked. |
| **Basket** | Big numeral = `view.pot + pickedPoints`. Breakdown line: "100 + 100 picked", "100 so far" when nothing is picked, or the names of the picked sets when there is no pot ("Three 5s, 500"). A need line replaces the breakdown when a bank is not yet allowed (4.6): "Needs 300 more to bank". |
| **Sea state** | How risky the *next* roll is, from `diceAfter(view, pick)`: words always, percentage when `hints` is true (4.7). When the pick uses all six: "All six! Fresh dice next · Calm 2 %". |
| **Roll button** | `<RollButton label={"Roll " + n + (n === 1 ? " die" : " dice")} disabled busy onRoll>`. Never pass `left`. Shown only when I may act; in Catch-up, over, and on the partner's turn its space stays reserved. |
| **Bank** | The shell's primary button. It appears when the View has proposed a bank. |
| **Status line** | One line under the track, by priority: last-turn line, bust or bank line from `view.last`, turn line. Copy in 6.2. |

**Tapping dice.** The pick is always either empty or a legal set; there is no half-finished state to explain.

| Tap | Result |
|---|---|
| A die that can score, not picked | The pick grows to the smallest legal set containing the old pick and this die: one 5 adds one 5; one of three 4s adds all three; one 2 of a straight takes all six. Ties: more points, then lowest slots. |
| A picked die | It is removed, then the pick shrinks to the best legal set inside what remains (possibly empty). |
| A free die that cannot score | Not picked. `why` line from 4.8, for example "A lone 3 doesn't score. It needs two more 3s from this roll." |
| A kept die | "That one's already in the basket." |

**Proposal wiring.** `layout.multiStep` is true, so the shell shows Bank and Undo for a proposal.

1. When the pick changes and `canBank(view, pick)` is true, call `propose({ t: 'bank', keep: pick })`; otherwise
   call `cancel()`. Do this in the tap handler, never in an effect or on render. (With `multiStep` a repeated proposal does
   not commit; only **Bank** does.)
2. Roll calls `propose({ t: 'roll', keep: pick }, { direct: true })`.
3. `proposed` turns null as soon as **Bank** is pressed, before the server answers, so null alone says nothing. Keep the pick
   while `session.busy`. When `busy` is false and I am `interactive`: `rollNo` or `turn` moved on → the pick is gone anyway;
   `proposed` null and not through the View's own `cancel()` (one `selfCancel` ref) → Undo or a refused move, clear the pick;
   `proposed` is back as a bank (held offline) → adopt its slots.
4. If `proposed` is ever a **roll** (the connection died during the write and the shell would send it later by itself), call
   `cancel()`: nobody should lose a basket to a throw they did not see. Rolling again gives the same dice.
5. The shell's Solo lamp: draw the `hint` prop as a dashed ring on its slots and a soft glow on Roll or on the basket. It never
   changes the pick.
6. The pick is component state keyed by `rollNo`. It is not saved; reopening mid-turn shows an empty pick.

### 3.3 Throwing without spoilers

The next dice can be computed locally from the state, and `session.view` already contains them while the write is in
flight. The shell holds a revealing move of mine back: the `view` prop stays old and `playing` stays null until the server
has accepted it. So the View obeys one rule: **a value from a roll of mine is not drawn until `session.busy` is false**, and it
reads the `view` prop, never `session.view`.

- When I press Roll, remember `pending = rollNo` and show `shaking` with the old faces while `session.busy`.
- When my batch arrives in `playing`: play `keep` and `hot`, then `rolling` with the values, then clear `pending`. `rollNo` is
  the key: each number tumbles at most once per mount.
- If `busy` clears, nothing plays and `rollNo` has not grown, the roll was refused or held: stop shaking, keep the pick, show
  no value.
- The mask covers everything derived from the roll: tray labels, status line, basket, sea state, and `describe` text
  drawn by this View.

Partner batches, solo and one-phone play have no wait: their rolls are already committed when they arrive.

### 3.4 Flows

- **A turn:** Roll 6 dice → tap or "Pick all that score" → Roll 4 dice or Bank → handover.
- **Hot dice:** picking the sixth die changes the roll button to "Roll 6 fresh dice". Bank is still available.
- **Bust:** inside the same animation the tray wobbles, the basket empties, the status names what was lost, and the
  turn passes. There is no dialog to dismiss.
- **Last turn:** a banner chip "Last turn" with the number to beat. The game ends on this bank or bust.
- **Finish:** shell result card with score lines, luck report and feats; **Rematch** starts with the loser.
- **Leave and return:** at any point. The state is fully described by the match document.
- **Catch-up:** the shell steps through the partner's commits. A step is one roll or bank; its picked dice lock
  first, then the new dice tumble. The shell plays at most the last 8 commits.
- **Loading, missing, version and offline screens:** the shell's.

---

## 4. Rules and mechanics

### 4.1 The rules in full

1. Six dice. On your turn, roll all six.
2. After every roll, set aside **at least one** die that scores. Every die set aside must be part of a scoring set
   made **only of dice from that roll**. Dice set aside earlier in the turn never join a later set.
3. Add the points to the basket. Then either **bank** the basket and end the turn, or **roll** the dice that remain.
4. A roll with nothing that scores is a **bust**: the basket is lost and the turn ends. Banked points are safe.
5. When all six dice are set aside (**hot dice**), you may roll all six again and keep adding to the same basket.
6. The first player whose banked score reaches the target sets up **one last turn** for the other player.
   After it, the higher score wins. Equal scores are a draw.
7. On the last turn you may only bank an amount that at least draws level.
8. After 50 completed turns each with nobody at the target, the higher score wins.

### 4.2 Scoring

| Set (from one roll) | Points | Set key |
|---|---|---|
| Single 1 | 100 | `one` |
| Single 5 | 50 | `five` |
| Three 1s | 1,000 | `three` |
| Three 2s, 3s, 4s, 5s, 6s | 200, 300, 400, 500, 600 | `three` |
| Four of a kind | 1,000 (option `fourKind: 'double'`: twice the triple) | `four` |
| Five of a kind | 2,000 | `fiveKind` |
| Six of a kind | 3,000 | `six` |
| Straight 1 to 6 | 1,500 | `straight` |
| Three pairs | 1,500 (options 750, 500) | `pairs` |
| Two triples | 2,500 | `triples` |

**`scoreSet(values, rules)`** returns the best total over every way of splitting *all* the given dice into sets
from the table, or null when some die cannot be used. With equal totals, fewer sets win. Consequences, all
deliberate and tested:

- Four 1s score 1,100 in Classic (three 1s and a single 1), not 1,000.
- Four of a kind plus a pair is three pairs: `2 2 2 2 3 3` = 1,500. So is `1 1 1 1 5 5`.
- Six of a kind is always 3,000. Two triples always beat two separate triples.
- Straight, three pairs and two triples need all six dice, so they can only come from a six-dice roll.

Algorithm: (a) with six values, test straight, three pairs (all six face counts even) and two triples (two counts of
three); (b) independently per face with count `n`, take the best of `n` singles (faces 1 and 5 only) or a group of
`g` (3 ≤ g ≤ n) plus `n − g` singles (the rest only for 1 and 5); if any face has no option, (b) fails. Return the
higher of (a) and (b).

### 4.3 Types

```ts
import type { Outcome, Seat, SeedCursor, TableEvent } from '@/kits/table-core-kit';

export interface TenRules {
  target: number;                        // 5000 | 2500 | 10000
  opening: number;                       // 0 | 500: smallest first bank of the match for each seat
  threePairs: 1500 | 750 | 500;
  fourKind: 'flat' | 'double';
}
export const CLASSIC: TenRules = { target: 5000, opening: 0, threePairs: 1500, fourKind: 'flat' };

export type SetKey = 'one' | 'five' | 'three' | 'four' | 'fiveKind' | 'six' | 'straight' | 'pairs' | 'triples';
export interface ScoredSet { k: SetKey; face?: number; points: number }

export interface TenState {
  cur: SeedCursor;
  rules: TenRules;
  scores: [number, number];              // banked
  opened: [boolean, boolean];            // has this seat banked at least once?
  first: Seat;
  turn: Seat;
  phase: 'roll' | 'pick' | 'over';       // 'roll' = the turn starts, 'pick' = dice are waiting to be chosen
  dice: number[];                        // six slots; BLANK before the first throw
  locked: boolean[];                     // set aside this turn; kept for show after the turn ends
  pot: number;                           // the basket, without the current pick
  hot: number;                           // hot dice so far this turn
  rollNo: number;                        // rolls so far in the match; the tray's rollId
  final: Seat | null;                    // the seat that reached the target first
  turns: [number, number];               // completed turns
  last: { seat: Seat; t: 'bank' | 'bust'; points: number } | null;   // how the previous turn ended
  tally: { thrown: [number[], number[]]; // thrown[seat][n] = rolls of n dice, index 0 unused
           busts: [number, number]; best: [number, number]; hots: [number, number]; topHot: [number, number] };
  over: Outcome | null;
}

export type TenMove = { t: 'roll'; keep: number[] } | { t: 'bank'; keep: number[] };  // slots, ascending

export type TenEvent = TableEvent & (
  | { t: 'keep'; seat: Seat; slots: number[]; dice: number[]; sets: ScoredSet[]; points: number; pot: number }
  | { t: 'hot';  seat: Seat; pot: number }
  | { t: 'roll'; seat: Seat; dice: number[]; kept: boolean[] }        // rollEvent() from the dice kit
  | { t: 'bust'; seat: Seat; lost: number }
  | { t: 'bank'; seat: Seat; points: number; total: number }
  | { t: 'last'; seat: Seat; toBeat: number; target: number }         // seat = who gets the last turn
);
```

The state is about 0.6 KB of JSON (limit 16 KB). `best` is the largest single bank; `hots` counts hot dice over the
match; `topHot` is the most in one turn.

### 4.4 The engine (`rules.ts`), `TableGame<TenState, TenMove, TenEvent, TenRules>`

| Member | Behaviour |
|---|---|
| `id`, `version` | `'table-ten-thousand'`, `1` |
| `setup(rules, seed, ctx)` | Rules = `{ ...CLASSIC, ...rules }`. Scores 0; with `ctx.headStart`, that seat starts on 500 (`opened` stays false). `turn = first = ctx.firstSeat`, phase `roll`. |
| `toMove` | `over ? null : turn` |
| `legalMoves` | Phase `roll`: the single move `{ t: 'roll', keep: [] }`. Phase `pick`: for every non-empty subset of free slots that `scoreSet` accepts, a `roll`, and a `bank` when `pot + points ≥ bankFloor`. At most 126 moves. |
| `apply` | 4.5 |
| `outcome`, `scores` | `over`; `[...scores]` |
| `reveals(s, m)` | `m.t === 'roll'` |
| `forced` | **Not defined.** The opening roll is the only legal move, but auto-playing it would put my partner's roll inside my bank commit and take away their throw and my Undo. |
| `viewFor` | Not defined: nothing is hidden. |
| `encode` / `decode` | `r` or `b` followed by slot numbers 1 to 6: `r`, `r135`, `b2` |
| `describe`, `explainIllegal` | 4.8 |

Helpers exported for the View, the bot and tests, all pure:
`scoreSet(values, rules)` · `validPicks(s)` (every legal pick with its points and sets) · `canScore(s, i)` (slot `i`
is in some legal pick) · `bestPick(s)` (most points; ties: fewer dice, then lowest slots) · `tapPick(s, pick, i)`
(3.2) · `bankFloor(s, seat)` · `canBank(s, pick)` · `diceAfter(s, pick)` (free dice minus the pick; 0 becomes 6) ·
`BUST_CHANCE[n]` · `applyEvent(frame, e)` (8.1).

### 4.5 `apply`, step by step

Reject with `IllegalMoveError` when: the match is over or it is not this seat's turn; `keep` is not strictly
ascending slots 0 to 5; phase `roll` and the move is not `{ roll, [] }`; phase `pick` and `keep` is empty, touches
a locked slot, or fails `scoreSet`; a bank is under `bankFloor`. The input state is never changed.

1. **Phase `pick`:** lock the kept slots, `pot += points`, event `keep`.
2. **Bank:** `scores[seat] += pot`; `opened[seat] = true`; update `best`; event `bank`. If `final` is null and the
   score is at or past the target, set `final = seat` and add event `last` for the other seat. End the turn.
3. **Roll:**
   a. In phase `roll`, clear all locks. Otherwise, if all six are locked, clear them, `hot += 1`, update `hots` and
      `topHot`, event `hot`.
   b. `rerollUnheld(cur, dice, locked)`; `thrown[seat][rolled] += 1`; `rollNo += 1`; event `roll`.
   c. If no free die can score: `busts[seat] += 1`, event `bust` with `lost = pot`, end the turn. Else phase `pick`.
4. **End the turn:** `last` = bank or bust with its points; `turns[seat] += 1`; `pot = 0`; `hot = 0`. Then:
   - `final` is the other seat → the match is over: higher score wins (`reason: 'target'`), equal is a draw.
   - `final` is null and both seats have 50 turns → over by score (`reason: 'fifty-turns'`), equal is a draw.
   - otherwise `turn` = the other seat, phase `roll`. `dice` and `locked` stay as they were, for show.

`margin` is the score difference. A draw has `reason: 'level'`. When the outcome is set, phase is `over`.

**Length.** The turn cap bounds the number of turns. Hot dice have no cap, so a single turn has no hard limit, only
a vanishing chance of going on. In 400 random games per preset with a prototype of these rules, the longest took
195 commits (Classic), 106 (Quick) and 293 (Long Haul). Use `maxCommits: 2000` in the fuzz test.

### 4.6 When a bank is allowed

```
bankFloor(s, seat) = max( opened[seat] ? 0 : rules.opening,
                          final === otherSeat(seat) ? scores[final] − scores[seat] : 0 )
```

Refusing a bank that would still lose costs the player nothing (the roll can only help) and prevents a sad misclick.
A bank exactly at the floor on the last turn is allowed and gives a draw. Opening uses the `opened` flag, not the
score, so a Head Start of 500 does not skip it.

### 4.7 Odds and the sea state

Exact chance that a roll scores nothing. Checked by counting every outcome; the same for every rules option.

| Dice rolled | Busting outcomes | Chance | Shown as | Word |
|---|---|---|---|---|
| 6 | 1,080 of 46,656 | 0.02315 | 2 % | Calm |
| 5 | 600 of 7,776 | 0.07716 | 8 % | Light chop |
| 4 | 204 of 1,296 | 0.15741 | 16 % | Choppy |
| 3 | 60 of 216 | 0.27778 | 28 % | Rough |
| 2 | 16 of 36 | 0.44444 | 44 % | Heavy sea |
| 1 | 4 of 6 | 0.66667 | 67 % | Wild |

Store `BUST_CHANCE` as the fractions, not as rounded decimals. The dice are never balanced, softened or sweetened.

### 4.8 Text for moves and refusals

`describe(e, names)`; numbers are printed with a comma by a local `fmt`, not by the device locale.

| Event | Line |
|---|---|
| `keep` | "Sam set aside 1, 5 and 5 for 200." |
| `hot` | "All six scored. Sam gets fresh dice, 1,500 in the basket." |
| `roll` | "Sam rolled 2, 6 and 2." (the fresh dice only, through `describeRoll`) |
| `bust` | "A wave took 450 from Sam's basket." With 0 lost: "Nothing in that one for Sam." |
| `bank` | "Sam banked 650. That makes 1,350." |
| `last` | "Sam is past 5,000. One last turn for Robin, with 5,150 to beat." |

`explainIllegal(s, attempt, seat)` and the tap lines share one function, `whyNot`:

| Case | Line |
|---|---|
| Roll or bank with nothing picked | "Set aside at least one die that scores first." |
| A die of face 2, 3, 4 or 6, count 1 | "A lone 3 doesn't score. It needs two more 3s from this roll." |
| The same, count 2 | "Two 3s don't score yet. A third from this roll would." |
| A combination that does not use every die | "One of those isn't scoring. Every die you set aside has to count." |
| Kept die | "That one's already in the basket." |
| Bank before a roll | "Roll first. The basket's empty." |
| Under the opening | "Your first bank needs 500. 150 to go." |
| Under the last-turn floor | "That still leaves you 200 behind. It's the last turn, so roll on." |

### 4.9 Presets, options, Head Start

| Preset | Rules | v1 |
|---|---|---|
| `classic` "Classic" | target 5,000 | yes |
| `quick` "To 2,500" | target 2,500 | yes |
| `long` "To 10,000" (Long Haul) | target 10,000, opening 500 | later: engine and tests ship in v1, the preset row does not |

Our Rules (later; the engine reads all four keys from version 1, so switching them on needs no version bump):

| Key | Kind | Label | Options (default first) |
|---|---|---|---|
| `threePairs` | choice | Three pairs | 1,500 · 750 · 500 |
| `fourKind` | choice | Four of a kind | `flat` "1,000 for any" · `double` "Double the triple" |
| `opening` | choice | First bank | 0 "Any amount" · 500 "At least 500" |

**Head Start:** one option, `plus500`, "+500 points". `apply: () => ({})`; the engine reads `ctx.headStart`. In
3,000 prototype games between equal Surge players in Classic it moved the helped seat to about a 56 % win rate:
a nudge, not a gift.

**Who starts:** core's default, loser starts. Rolling first is worth a little (about 53 % in the same prototype).

### 4.10 The Tide (`bot.ts`)

`ruleBased` over a scored list, so the kit's normal slips and wobble apply. It weighs each pick with two numbers:

```ts
// Average extra points a turn still brings after a roll of n dice that did not bust (rounded from an exact solve).
const HOPE = [0, 600, 200, 160, 190, 260, 480];

value(bank) = 0.2 × P                                       // P = pot + points of the pick
value(roll) = 0.2 × (1 − BUST_CHANCE[n]) × (P + HOPE[n] × nerve)   // n = diceAfter
```

- Consider each distinct *set of faces* once, using its lowest slots, so equal dice do not count twice.
- Phase `roll`: return the one legal move.
- **Last turn:** a bank that beats the score to beat is worth `WIN`. A bank that only draws keeps its normal value.
  Banks under the floor are not legal, so the Tide rolls on.
- **Nerve** by level:

| Level | Tuning | `nerve` | What it feels like |
|---|---|---|---|
| Ripple | kit default | 0.5 | Banks early, sometimes oddly. |
| Swell | kit default | 1 | Sensible at every number of dice. |
| Surge | kit default | `clamp(1 + 0.8 × (theirs − mine) / target, 0.6, 1.5)` | Presses when behind, protects a lead. |

With nerve 1 the Tide's bank thresholds come out near 300 with one die left, 250 with two, 400 with three and 1,000
with four; it almost always rolls five or six.

Surge reads only the two banked scores on the table, the same way in both directions. That is ordinary tactics, not
hidden help: no level is adjusted by how the player is doing. Put it in `BotSpec.disclosures`:
`ripple: ['Banks early and rarely chases.']`, `surge: ['Takes more risk when behind and less when ahead.']`.
The seed cursor is scrubbed by the kit, so the Tide never knows the next roll.

Prototype strength in Classic, 1,500 games a pair, draws counted as not won: Surge beats Ripple 75 %, Surge beats
Swell 60 %, Swell beats Ripple 67 %.

### 4.11 Feats, score lines and luck report

`feats(final, turns)`, in this order:

| Id | When | Line | Feed |
|---|---|---|---|
| `last-wave` | won with `reason: 'target'` by the seat that is not `final` | "won it on the very last turn" | yes |
| `six-kind` | a `keep` event contains a `six` set | "set aside six of a kind" | yes |
| `big-basket` | `best[seat] ≥ 2000` | "banked 2,500 in one turn" (their real number) | yes |
| `double-hot` | `topHot[seat] ≥ 2` | "had hot dice twice in one turn" | no |
| `dry-paws` | no busts in at least 5 completed turns | "never lost a basket" | no |

`six-kind` counts even if that turn later busts. Both seats may earn a feat; list the winner's first.

`scoreLines(s, names)`: "Turns taken", "Best turn", "Hot dice", "Busts". Scores are the card's own totals.

`luck(turns, final)` is this module's own (the dice kit's report counts pips, which mean nothing here):

```ts
expected[seat] = Σ over n of thrown[seat][n] × BUST_CHANCE[n]      // printed with one decimal
lines = [ { label: 'Rolls', values: [rolls0, rolls1] },
          { label: 'Busts', values: [busts0, busts1], expected: '2.1 · 1.7' } ]
```

Let `d = busts − expected` per seat. Headline, first match wins: `|d0 − d1| ≥ 1.5` → "The waves were choosy tonight.";
`d0 + d1 ≥ 1.5` → "A choppy night for baskets."; `d0 + d1 ≤ −1.5` → "Calmer seas than the odds promised.";
otherwise "The dice played it straight down the middle." Headlines carry no names. Return null after fewer than 10
rolls in total.

---

## 5. Data model

This module **writes no documents of its own**. `table-core-kit` stores everything.

| Collection / channel | Written by | Contents for this game | Visibility | Write mode |
|---|---|---|---|---|
| `table-ten-thousand.matches/{matchId}` | core | `TenState` (plain), rules, preset, `lastRun`, seen markers | couple | **compare-and-set** batch on each commit, undo and shelve; `seen` is a merge |
| `table-ten-thousand.turns/{matchId}.{nnnn}` | core | one per commit: `move` such as `"r135"`, seat, time | couple | created inside the commit batch |
| `table-ten-thousand.solo/{memberId}.main` | core | solo state, level, moves | **private**, cached offline | plain set |
| `table-core-kit.index`, `.results`, `.rules`, `.comfort` | core | lobby row, result record with feat ids, house rules, comfort | as in the core spec | core's |
| channel `table-core-kit.live.<matchId>` | core, from the shell's proposals | ghost of the current pick | not stored | best effort |

Example state (seed `tt-8`, after `r r123456`; tally shortened):

```json
{ "cur": { "seed": "tt-8", "n": 12 },
  "rules": { "target": 5000, "opening": 0, "threePairs": 1500, "fourKind": "flat" },
  "scores": [0, 0], "opened": [false, false], "first": 0, "turn": 0, "phase": "pick",
  "dice": [3, 3, 2, 4, 4, 3], "locked": [false, false, false, false, false, false],
  "pot": 1500, "hot": 1, "rollNo": 2, "final": null, "turns": [0, 0], "last": null,
  "tally": { "...": "..." }, "over": null }
```

Not stored anywhere: the current pick, the proposal, animation state, the bot's working. A classic match averages
about 54 commits, so about 54 small turn documents.

---

## 6. Content needed

All strings live in `content.ts`. Tone: warm, plain, a little salty. The dice and the waves do things; people are
never "unlucky", "greedy" or "wrong". No gambling words (bet, stake on a roll, jackpot, casino).

### 6.1 Rules pages (five; title ≤ 32 characters, body ≤ 320; demo 328 × 200)

| # | Title | Must say | Demo |
|---|---|---|---|
| 1 | Fill the basket | Roll six, set aside at least one scorer, then roll on or bank. | Six dice, the 1 and a 5 ringed, basket 150 |
| 2 | How scoring works | The full table of 4.2, read from the match's rules. | Table with pip faces (this demo carries the numbers; the body stays short) |
| 3 | When a wave comes | Nothing scores: basket lost, banked points safe. | Two dice, 3 and 6, wobbling; basket 450 to 0 |
| 4 | Hot dice | All six set aside: six fresh dice, same basket. | Three pairs locking, "Roll 6 fresh dice" |
| 5 | The last turn | Reach the target, other player gets one turn, higher score wins. | Race track 5,150 against 4,700 |

Example body, page 1: "Roll all six dice. Set aside at least one that scores and it goes in your basket.\n\nThen
choose: **bank** the basket and end your turn, or **roll** the dice you have left and try for more."

Example body, page 3: "If a roll has nothing that scores, a wave takes the basket and your turn is over.\n\nWhatever
you banked on earlier turns is safe up the beach."

### 6.2 Status and coach lines

The View writes in the second person on the acting phone and with names on the other. Write 3 variants for each line
marked *, chosen by `rollNo % 3` so both a reload and a replay show the same one.

| Moment | Line |
|---|---|
| My turn starts | "Your go. Six dice, empty basket." |
| Picking | "Tap what you want to keep." |
| Pick made, may bank | "Bank it, or roll the last {n}?" |
| Partner's turn, waiting to roll | "Robin's go." |
| Partner mid-turn | "Robin is mid-turn with 450 in the basket." |
| I banked * | "650 up the beach. You'll get a nudge when it's your go." |
| I bust * | "Whoosh. That wave took 450." · "The sea fancied that basket. 450 gone." · "So close to sensible. 450 back to the tide." |
| Bust with an empty basket * | "Six dice, not a crumb. It happens to every otter." |
| Partner bust | "A wave took Robin's 450." |
| Hot dice * | "All six! Fresh dice, same basket." |
| Last turn, mine | "Last turn. You need more than 5,150." |
| Last turn, theirs | "You're past 5,000. Robin gets one last turn." |
| Coach (once, `hints`) | "The glowing dice score. Fewer dice left means a rougher sea." |
| Offline | `DICE_COPY.offline` |

### 6.3 Catalog, presets and manifest text

- Tagline: "Fill the basket. Beat the wave."
- Classic: "First past 5,000, about ten minutes." · To 2,500: "One pot of tea long." · To 10,000 (later): "A long
  evening. Your first bank must be 500 or more."
- Keywords: `dice, luck, push, bank, points, quick`.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

The module calls no platform service; `scoreLines`, `luck` and `feats` are its only inputs to core's pipeline.

| Event | Shells | Pearls (couple) | Bond XP |
|---|---|---|---|
| Partner match finished, win, lose or draw, each seat at least 4 commits | 8 each | — | 10 |
| First finished partner match of this game (passport stamp "One-More Point") | 10 each | 1 | 20 |
| Solo game finished | 1, at most 5 a day across the table | — | — |

The winner earns nothing extra. A very short match can end below the floor of 4 commits (about 2 % of Quick games in
the prototype, under 0.1 % of Classic); it then pays nothing, and the card does not mention it.

- **Notifications:** one "your turn" per seat flip, from core. None for rolls, picks, hot dice or being close to the
  target. No reminders.
- **Feed:** one line per finished partner match, with the first feed feat, for example: "finished Ten Thousand — this
  one goes to Robin, 5,150 – 4,700 · won it on the very last turn". Never for solo or a match someone called.
- **Stats (core's result records):** played, wins, draws, Head Start matches apart, feat ids. No streaks and no
  running total of busts across matches.

---

## 8. Juice and delight

### 8.1 Animation

The View keeps a `Frame { dice, locked, pot, scores }`, starts it from `view`, and advances it with the pure
`applyEvent(frame, e)`. Durations at 1×; the comfort speed scales them.

| Event | What happens | Time | Sound, haptic |
|---|---|---|---|
| `keep` | Picked rings close, captions turn to "kept", basket numeral counts up | 250 ms | `coin` quietly, light |
| `hot` | Six dice hop left to right, basket glows, dice go bright again | 350 ms | `levelup` |
| `roll` | `shaking` until confirmed, then the kit's tumble | about 820 ms | the tray's own |
| `bust` | Fresh dice give one 3° wobble; one wave line crosses the basket and the numeral drains to 0 | 600 ms | `splash`, medium |
| `bank` | A bubble with "+650" rises from the basket to my lane; the marker slides | 450 ms | `place`, success |
| `last` | Chip "Last turn" unrolls; the other lane's gap is drawn as a dashed line | 400 ms | `notify` quietly |

Call `onPlayed` once at the end through `usePlayEvents`. The longest batch (`keep`, `hot`, `roll`, `bust`) is about
2.0 s against a watchdog of 2.9 s.

### 8.2 The good bits

- **Size of the moment.** A single 5 gets a small tick; a set worth 1,000 or more gets a name plate over the tray
  ("Two triples!") and `celebrate('stars')` once, on both phones when live.
- **The basket fills.** Its SVG has four fill levels (empty, under 300, under 1,000, 1,000 and up). Above 1,000 it
  creaks, that is, leans 2° with each pick. Tension without a word.
- **Watching together.** Live, the dashed ring shows which dice my partner is eyeing. You can shout at the sofa.
- **A bust is slapstick, not shame.** One wave, one line, move on. No red, no "fail" sound, no sad otter.
- **Catch-up is a tiny film.** The replay ends on the handover beat: basket safe or basket gone.
- **Reactions and postcards** come from the shell when it offers them.

With reduced motion: no hop, wobble, wave or lean; values cross-fade and numerals change at once.

---

## 9. Accessibility and settings

- Everything works by tap; there is no drag and nothing is timed.
- Dice are the kit's buttons ("die 3, showing 5", `aria-pressed`). Slots never reorder, so a screen-reader user can
  learn positions.
- State is never carried by colour alone: picked = ring and "picked"; kept = badge and "kept"; glow comes with the
  "Pick all that score" button, which gives the same help without sight.
- The basket is a polite live region that announces only the settled total and the sea state, for example "Basket
  200. Three dice left, rough, 28 percent." Move lines go through the shell's live region; do not repeat them.
- Focus: after a roll settles, focus stays on the Roll button if it was there; it is never moved to a die.
- Targets: dice at least 44 px, buttons at least 48 px. At 360 px six dice sit in one row; below 314 px of tray width
  the kit wraps to 3 + 3. No horizontal scroll. At 200 % text the breakdown wraps under the numeral.
- Settings: comfort speed, learner hints, sound and haptics, all from the kits. The comfort sheet offers the dice skin
  picker through `comfort.extra: DiceSkinPicker`; skins are personal and change only my phone.
- Both themes use semantic tokens. Basket and wave shapes use `currentColor` and token colours.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs table-ten-thousand` passes; `rules.ts`, `bot.ts` and `content.ts` import no React.
2. `scoreSet` matches every row of 11.4 (Classic and options); a die that cannot score makes the set null.
3. No combination ever uses a die kept from an earlier roll: with one 5 kept and two new 5s, the new pair is 100,
   not a triple.
4. The two golden games in 11.4 replay to exactly the listed dice, events, scores and outcome.
5. Bust chances are verified by enumeration of all 6ⁿ outcomes for n = 1 to 6.
6. Hot dice: after setting aside six, both Bank and "Roll 6 fresh dice" work and the basket carries over.
7. Last turn: reaching the target gives the other seat exactly one turn; a bust, a win and an exact draw all end the
   match correctly; a bank that would still trail is refused with its line.
8. Tapping one of three 4s selects all three; tapping a lone 3 selects nothing and explains why; "Pick all that
   score" always gives a legal pick.
9. Tapping the same die twice, or waiting on a chosen pick, never banks by itself.
10. **Two phones, live:** Sam rolls and Robin sees the same six values; Sam picks and Robin sees dashed rings; Sam
    banks and Robin's screen says "Your go" with Sam's new total, without a reload.
11. **Two phones, away:** Robin closes the app, Sam plays a full turn; Robin gets one notification, and on opening
    sees the replay of each throw and then **Roll 6 dice**.
12. Undo is offered after a bank until Robin has looked, and never after a roll or a bust.
13. Going offline in a partner match disables Roll with a kind line, shows no new dice, and keeps the basket; when the
    connection returns nothing has been rolled.
14. With a delayed network, no value of my roll is visible on screen or in the accessibility tree before the commit
    is confirmed.
15. Reloading mid-turn restores dice, kept dice and basket.
16. Solo against each level works with the network off from start to result card; Surge beats Ripple in at least 65 %
    of 400 seeded games.
17. The result card shows score lines and busts against expected; no line on it calls a person lucky or unlucky.
18. At 360 × 640 px in both themes everything fits without page or sideways scrolling; with reduced motion there is
    no tumble, wobble or wave.
19. A search of the module for the commercial name and for gambling words finds nothing.

---

## 11. Build notes

### 11.1 Size and files

About 560 lines without tests.

```
src/features/table-ten-thousand/
  feature.ts       manifest                                                             ~20
  App.tsx          default export: <TableGameScreen def={def} />                         ~6
  def.ts           TableGameDef wiring                                                   ~55
  rules.ts         scoring, picks, engine, applyEvent, whyNot, feats, luck              ~230
  View.tsx         tray, basket, sea state, roll button, playback, rules demos          ~210
  bot.ts           HOPE, nerve, strategy, botSpec                                        ~45
  bot.worker.ts    serveBot(botSpec)                                                      ~3
  content.ts       all strings and rules pages as data                                  ~110
  rules.test.ts, bot.test.ts, e2e.play.mjs, README.md
```

`feature.ts`: `defineFeature({ id: 'table-ten-thousand', title: 'Ten Thousand', tagline, icon: '🎲', load: () =>
import('./App'), shelf: 'dice', models: ['versus', 'async-turns', 'same-room'], minutes: [10, 15],
soloPlay: 'stand-in', offlineSolo: true, needsPartner: false, keywords })`.

`def.ts` essentials:

```ts
export const def: TableGameDef<TenState, TenMove, TenEvent, TenRules> = {
  game, ruleSpecs: [],                                     // later: 4.9
  presets: [{ id: 'classic', kind: 'classic', rules: CLASSIC, ...PRESETS.classic },
            { id: 'quick', kind: 'quick', rules: { target: 2500 }, ...PRESETS.quick }],
  headStarts: [{ id: 'plus500', label: '+500 points', apply: () => ({}) }],
  rulesPages, View, scoreLines, luck, feats,
  bot: { connect: () => connectBot(() => new Worker(new URL('./bot.worker.ts', import.meta.url), { type: 'module' }), botSpec),
         levels: ['ripple', 'swell', 'surge'], card: (level) => levelCard(botSpec, level), lines: TIDE_LINES },
  coach: (view, me) => (view.phase === 'pick' && view.turn === me ? COACH : null),        // the line in 6.2
  layout: { multiStep: true, cellPx: 46, primaryLabel: 'Bank', minViewPx: 300, ownSounds: true },
  comfort: { extra: DiceSkinPicker },
};
```

### 11.2 Order of work

`rules.ts` with its tests, then `bot.ts`, then `content.ts`, then the View against a local fixture, then the shell
wiring, then the two-phone script. The first three need only core, dice and bot kits.

### 11.3 `e2e.play.mjs`

1. A starts a partner match, preset "To 2,500". Find the page showing "Roll 6 dice"; call it M, the other O.
2. M rolls. Read `[data-slot] / [data-value]` on both pages and expect equal values. `shot('first-roll')`.
3. If it did not bust: press "Pick all that score", `shot('pick')`, press Bank; expect O to show "Your go" and M's
   total. If it bust, expect the turn on O and an unchanged score.
4. Reload O mid-turn after one roll; expect the same dice.
5. Loop "roll, pick all, bank" on whichever page may act until both show the result card (limit 60 turns). When the
   Bank button is absent on the last turn, roll again. `shot('last-turn')` when the chip shows, `shot('result')`.
6. On A: practise against Ripple, play one turn, expect the Tide to take a turn within 15 s. `shot('solo')`.

The dice are random, so the script branches on what it reads and never expects a particular roll.

### 11.4 Pure units and their tests

The values below were produced by a throwaway prototype of section 4 running on the repository's own
`table-core-kit` seed stream and `table-dice-kit` `rollDice`. The real engine must reproduce them.

**Scoring** ("options" = `fourKind: 'double'`, `threePairs: 500`):

| Dice | Classic | Options | | Dice | Classic | Options |
|---|---|---|---|---|---|---|
| 1 | 100 | 100 | | 1 1 1 1 1 1 | 3,000 | 3,000 |
| 5 | 50 | 50 | | 4 4 4 4 4 4 | 3,000 | 3,000 |
| 1 5 | 150 | 150 | | 1 2 3 4 5 6 | 1,500 | 1,500 |
| 1 1 1 | 1,000 | 1,000 | | 2 2 3 3 4 4 | 1,500 | 500 |
| 2 2 2 | 200 | 200 | | 2 2 2 2 3 3 | 1,500 | 500 |
| 6 6 6 | 600 | 600 | | 1 1 1 1 5 5 | 1,500 | 2,100 |
| 1 1 1 1 | 1,100 | 2,000 | | 2 2 2 2 1 1 | 1,500 | 600 |
| 2 2 2 2 | 1,000 | 400 | | 1 1 1 5 5 5 | 2,500 | 2,500 |
| 5 5 5 5 | 1,000 | 1,000 | | 2 2 2 3 3 3 | 2,500 | 2,500 |
| 1 1 1 1 1 | 2,000 | 2,100 | | 2 2 2 2 1 5 | 1,150 | 550 |
| 3 3 3 3 3 | 2,000 | 2,000 | | 5 5 5 5 5 1 | 2,100 | 2,100 |
| 1 1 1 5 5 | 1,100 | 1,100 | | 2 · 2 2 · 1 1 1 2 · 1 2 3 4 5 | null | null |

**Golden game G1:** seed `tt-game-716`, target 2,500, seat 0 first. Moves:
`r r5 b1234 r r123456 b1345 r r123456 r1 b34 r b13456 r b123456`

| Seat | Move | Result |
|---|---|---|
| 0 | `r` | 2 3 3 6 5 2 |
| 0 | `r5` | +50, basket 50; dice 5 6 6 6 [5] 2 |
| 0 | `b1234` | +650, banks 700 |
| 1 | `r` | 4 1 5 4 4 4 |
| 1 | `r123456` | +1,150, hot; 5 6 3 3 3 2 |
| 1 | `b1345` | +350, banks 1,500 |
| 0 | `r` | 5 5 4 5 5 4 |
| 0 | `r123456` | +1,500 as three pairs, hot; 5 4 4 6 3 2 |
| 0 | `r1` | +50; [5] 2 5 5 6 3 |
| 0 | `b34` | +100, banks 1,650, total 2,350 |
| 1 | `r` | 1 4 1 1 1 5 |
| 1 | `b13456` | +1,150, total 2,650; last turn for seat 0, floor 300 |
| 0 | `r` | 2 1 3 4 6 5; the only legal bank is all six |
| 0 | `b123456` | straight, banks 1,500, total 3,850 |

Outcome: win for seat 0, margin 1,200, `reason: 'target'`, cursor `n` 52, no busts; feat `last-wave`.

**Golden game G2:** seed `tt-3`, Classic, moves `r r4 r6 r5 r`. Seat 0 rolls 3 4 4 5 5 2; keeps 50, rolls
3 3 6 [5] 5 1; keeps 100, rolls 3 4 4 [5] 5 [1]; keeps 50, rolls 2 6 2 and busts, losing 200. Seat 1 rolls
6 6 3 3 2 4 and busts, losing 0. Cursor `n` 24, scores 0 – 0, seat 0 to move.

**Short vectors:** `tt-8`: `r r123456 b126 r r123456 b1234` gives 1,800 – 3,100, with three pairs and hot dice, then
two triples and hot dice. `tt-5`: `r b124 r b2345 r b245` gives 1,500 – 600. `tt-2` with target 10,000 and opening
500: after `r` (2 3 3 6 3 5) the move `b2356` is worth 350 and is refused.

Further tests:

- `tapPick`: from an empty pick on 4 4 1 4 5 2, slot 1 gives slots 1, 2, 4; then slot 3 adds the 1; then slot 2 leaves
  only the 1. On 1 2 3 4 5 6, tapping the 2 gives all six and tapping the 1 gives only the 1.
- `tapPick` and `bestPick` over 2,000 random rolls: the result is always empty or legal; adding a die that can score
  always gives a pick that contains it, and removing one gives a pick without it.
- Draw at the floor on the last turn; bust on the last turn; opening flag with Head Start; fifty-turn end.
- `reveals` true for rolls only; `forced` undefined; `encode`/`decode` round trip; every row of 4.8.
- `fuzzSelfPlay`: 400 games for each of Classic, Quick and Long Haul with options, `maxCommits: 2000`. Invariant:
  scores and basket are multiples of 50, never negative; all games finish.
- Bot: only legal moves; takes a winning bank on the last turn; Surge against Ripple at least 65 % over 400 games;
  thresholds of 4.10 with noise off.
- `luck` headlines at each boundary; `applyEvent` over a commit's events gives the dice, locks and basket of the
  resulting state (for a bust, an empty basket).

### 11.5 Kit assumptions and fallbacks

All kits exist in code now and A1 to A8 were checked against them.

| # | Assumption | If it does not hold |
|---|---|---|
| A1 | Exports are named as in the kit specs. | Follow the kit README; note differences in this module's README. |
| A2 | The View can read `session.busy` and `session.online`. **True.** | – |
| A3 | My own roll reaches `playing` only after the server accepted it. **True**; banks still animate at once. | Keep the guard in 3.3. |
| A4 | `propose(roll, { direct: true })` commits at once. **True.** | – |
| A5 | The primary label may be a function of `(view, me)`, but it cannot see my pick, so it stays "Bank". | The basket shows the amount. |
| A6 | `RaceTrack` may be drawn by the View although names and scores belong to the turn bar. | Leave out `names` and keep the lanes, or drop the track; the turn bar still shows both scores. |
| A7 | The turn bar shows banked scores from `game.scores`. | Then the race track is required, with its numerals. |
| A8 | The shell lists only presets in `def.presets`, though the catalog row also names `long`. **True.** | – |

### 11.6 Risks

- **Spoiled dice** (3.3) is the one subtle bug here. Test it with a throttled connection, not only with unit tests.
- **A lost pick** when `proposed` changes (3.2, rule 3). Test Bank, Undo and an offline Bank.
- **A wrong scorer** would quietly spoil every game. Keep `scoreSet` as the only scorer; the View, bot, rules page and
  tests all call it.
- **Rules arguments.** Households differ on four of a kind and three pairs. The scoring page always shows the values
  of the match in progress.

### 11.7 v1 and later

**v1:** Classic and To 2,500; partner and solo; full scoring; hot dice; last turn; tap help; sea state; Catch-up;
luck report; feats; Head Start; all engine options tested.

**Later, in this order:** Our Rules options (4.9); Long Haul preset with its opening line; one-phone mode once the kits
allow it; a turn-by-turn score chart on the result card;
a co-op preset in which the couple fills one jar in a set number of turns.

### 11.8 Changes (review of 26 December 2026)

Rules, state, move codes and bot are unchanged. The scoring table, G1, G2 and the short vectors were recomputed with core's seed
code and hold. Changed after reading the kits' code:

1. 3.2: when to keep, clear or adopt the pick; a held roll is cancelled; the practice hint is drawn in v1.
2. 3.3: the wobble starts from my own press, because my roll reaches `playing` only after the server has accepted it.
3. `def`: `ownSounds`, `coach`, `comfort.extra: DiceSkinPicker` (not `comfort.looks`), bot `card` and `lines`.
