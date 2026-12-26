# Backgammon — `table-backgammon`

Kind: feature · Size: L · Priority: 2 (wave 2) · Depends on: `table-core-kit`, `table-shell-kit`, `table-bot-kit`,
`table-board-kit`, `table-dice-kit`
Route: `/f/table-backgammon` · Folder: `src/features/table-backgammon/` · Domain overview:
`docs/specs/table/_overview.md` (cited as **Overview §n**) · Research: Catalog §2.11 and §6.3.

File layout and `def.ts` wiring copy the domain's reference module, `table-four-in-a-row` §11.2. Where this file and a
kit's own spec or `docs/PLATFORM.md` disagree on a call name or a prop, the kit and the platform win; the rules, shapes,
numbers and copy here still hold. Section 11.4 lists every kit assumption with its fallback, so nothing here blocks on a
question.

Originality: backgammon is a traditional public-domain game and keeps its generic name. We copy no product's board,
colours, artwork, animation, bot names or rules text. All copy below is freshly written.

Sample names used throughout: **Sam** (phone A, seat 0) and **Robin** (phone B, seat 1).

Numbers marked **(measured)** come from a throwaway reference engine and bot written while drafting this spec (its play
generator was compared with an independent brute-force generator on 9,796 positions, with no differences). They are targets
and sanity checks, not constants to hard-code.

---

## 1. Summary and fantasy

Two otter families are racing home along the same crooked shoreline, in opposite directions, and there is not quite
enough room to pass politely. You roll two dice and decide how to spend them: run, build a wall, or bump a lone
traveller back to the start. Fifteen checkers each; the first to bring all of them home and off the board wins.

It works for two because every turn is a small story ("a six and a one, and they shut the door on me") and because no
lead is safe until the last few rolls. A full match runs 10 to 25 minutes on the sofa, or a few days of one-turn visits.
**Hyper**, with three checkers each, is over in about five.

**The first 30 seconds.** The board opens with the opening roll already on the table: one die each, "Sam 4, Robin 3. Sam
starts with both." One tap on a checker and it glides exactly as far as the big die says; a second tap spends the small
one. No dragging, no counting points.

**After a month.** The luck report settles (or starts) the "you always roll doubles" conversation with real numbers;
rare results (gammons, backgammons, comebacks from 50 pips behind) turn up as feats; Hyper fills the short evenings;
Surge is a proper sparring partner.

---

## 2. Modes and two-player model

Versus, turn-based, open information, honest dice. Nothing on the board is hidden, so there is no `viewFor`.

| Mode (`TableMode`) | Seats | v1 | When the partner is away |
|---|---|---|---|
| `partner` | Sam vs Robin, two phones | yes | Async turns: roll, move, End turn, leave. One "your turn" nudge per turn. Goes live by itself when both are in the match. |
| `solo` | me vs the Tide | yes | Fully offline, three levels, private, never in the feed. |
| `tabletop` (one phone) | both on one device | when the kits ship it | No game code needed: the View draws the board for whichever `me` it is given. |
| `team` | — | no | Not planned. Alternating turns inside a dice race gives the second partner too little to do. |

### 2.1 One turn is two commits

| Commit | Move | Undoable? | Why |
|---|---|---|---|
| 1. Roll | `{ t: 'roll' }` | **Never.** It reveals new dice. | A roll you could take back is not a roll. |
| 2. Play | `{ t: 'play', steps }` | Yes, free until the partner has seen it, then core's normal ladder. | It reveals nothing. |

The up to four checker steps of a play are **local** (component state) until **End turn** sends them as one commit.

Two shortcuts save round trips:

- **No legal play.** The roll commit itself passes the turn, so the player taps once and it is over.
- **Exactly one legal play.** `forced` returns it, and core adds it to the roll's own batch when that member's
  `autoForced` comfort setting is on (default). With it off, they tap it out themselves.
- `forced` is **never** returned for a roll. Rolling your own dice is the point.

The match opens with the opening roll already made (4.3), so the first turn is one commit.

### 2.2 What each partner sees

| Moment | The mover (Sam) | The other phone (Robin) |
|---|---|---|
| Match created | Opening roll line. If Sam won it: dice ready, "Your go". If not: "Robin's go". | The invitation or "your turn" item, sent by core to whoever is to move. |
| Sam's go, not rolled | **Roll** button in the dice row, caption "A roll can't be taken back." | Nothing new. |
| Sam taps Roll | Dice wobble while the commit is in flight, then tumble to the committed values. | Live: the same tumble within about a second. Away: nothing yet, and no notification (the seat has not changed). |
| Sam moves checkers | Checkers glide; used dice are set aside; **Undo** and a disabled **End turn**. | Nothing. (Later, with core's `ghost` rider: faint rings where Sam's checkers are standing.) |
| Play complete | **End turn** lights up. | Nothing. |
| Sam taps End turn | "Robin's go." and, until Robin looks, **Take it back**. | Live: the steps animate in order. Away: one notification; on opening, Catch-up replays roll and steps, then "Your go" with a Roll button. |
| Sam's roll has no legal play | Dice settle, coach line "No way in this time. The turn passes." | The roll, the same news, then their go. |
| Last checker off | Checker slides into the shelf, result card. | The same, after Catch-up if away. |

### 2.3 Sync, conflicts and offline

- The match lives in one shared document with **compare-and-set** writes, all done by `table-core-kit`. Only the seat to
  move can commit, so real conflicts are rare: a second device of the same member, or a call-off crossing a move. Core
  retries harmless ones and reports `stale` otherwise; the View then drops its local steps and shows the newer position.
- **Dice are produced only inside `apply`**, from the seed cursor stored in the match. Double-tapping Roll, reloading, or
  rolling on two devices cannot yield different numbers: the first write wins and the second is `stale`.
- No private documents and no channel of our own in partner play. Core's match channel carries presence.
- **Offline, partner match.** The board, history and rules stay readable. Roll shows "No signal just now. The dice will
  wait right here." and writes nothing. If Sam has already rolled, the checkers can still be arranged; End turn follows
  the shell's "Waiting for signal" behaviour. Local steps are not saved: closing the app loses them, never the roll.
- **Offline, solo.** Everything works, including the Tide.
- **Away or unpaired.** The lobby offers the Tide, the rules, finished matches, and starting a match that waits for them.
  No clock ever runs. Either partner may use the Back Shelf or **Call it** from the shell's menu.

---

## 3. Screens and flows

Every screen is the shell's `TableGameScreen`; this module supplies the `View`, content and wiring. `App.tsx` is
`<TableGameScreen def={def} />`.

### 3.1 Lobby and new match (shell)

- Presets: **Classic** and **Hyper**. "Our Rules" has one choice, "Checkers each" (15 or 3).
- No Head Start options. Dice are the leveller; a start-position handicap is listed under later.
- The dice decide who starts, so the sheet's "Who starts" section is switched off with `layout.hideWhoStarts`.

### 3.2 The match screen: the `View`

At 360 × 640 the View gets 328 × about 436 px. From top to bottom:

```
┌──────────────────────────────────────┐
│ ◉ 143 to go · 2 home    ◌ 167 to go  │  pip strip, 24 px (mine left, theirs right)
├──────────────────────────────────────┤
│  their shelf (home row)              │  ┐
│  13 14 15 16 17 18 │ 19 20 21 22 23 24│  │
│  ▼  ▼  ▼  ▼  ▼  ▼  │  ▼  ▼  ▼  ▼  ▼ ▼ │  │
│                   bar                │  │ board, 328 × 323 px
│  ▲  ▲  ▲  ▲  ▲  ▲  │  ▲  ▲  ▲  ▲  ▲ ▲ │  │
│  12 11 10 9  8  7  │  6  5  4  3  2 1 │  │
│  my shelf                            │  ┘
├──────────────────────────────────────┤
│ [Rolls · 14]    ⚄ ⚁  or  [ Roll ]    │  dice row, 64 px
└──────────────────────────────────────┘
   turn bar (shell): names, borne off, Undo / End turn
```

24 + 6 + 323 + 6 + 64 = 423 px. Pass `reserve={100}` to `Board` so it shrinks first on short phones, and set
`layout.minViewPx: 400`.

**Orientation.** Every viewer sees their own home at the **bottom right** and moves anticlockwise from the top right.
The board kit's `pointsBoard()` uses seat 0's numbering; seat 1's View passes `flip` (`mirror-y`). Cell mapping, for a
checker of seat `s` standing on its own point `p` (4.1):

| Own index | Cell id |
|---|---|
| 1–24 | seat 0: `p − 1` · seat 1: `24 − p` |
| 25 (bar) | `24 + s` |
| 0 (off) | `26 + s` |

**Pip strip.** Always visible: each side's checker sample, "143 to go", and "2 home" once somebody has borne off. The
difference is spoken in the accessible name ("You have 143 pips to go, Robin has 167"). While local steps are showing,
my number already counts them. First use of the word "pip" per match has a dotted underline that opens the rules page.

**Board.** `<Board geometry={POINTS} flip={me === 1} tokens marks anim piece="checker" onCell describeCell reserve />`.

- One token per checker, id `"<seat>:<ownIndex>:<n>"`, `n` = 0 at the base. A step moves the outermost one. Ids are
  re-derived after each run; the kit compares looks, so nothing flashes.
- More than five on a point: checkers overlap and the outermost carries the count (kit behaviour).
- **Shelves** (borne-off trays) are drawn in `underlay`: a strip with `total` thin slots, filled left to right, plus a
  numeral. Borne-off checkers are not tokens; the bear-off step is `move` to the tray followed by `remove`.
- Point numbers 1–24 in the viewer's own numbering are printed at the base of each point in 9 px type when `hints` is
  on, and hidden otherwise. They are decorative; the accessible labels always include them.
- Marks: `legal` on every point holding a checker that can move now (when `hints`), `last-from` / `last-to` for the last
  committed play (at most the final landing of each checker moved), `forced` pulses from why-lines, `hint` for solo hints.

**Dice row.** Centre slot, by state:

| State | Shows |
|---|---|
| My go, `phase: 'roll'` | `RollButton`, 48 px tall, caption on. Press → `propose({ t: 'roll' }, { direct: true })`. |
| Roll in flight | `DiceTray` with `shaking`, previous dice. Core hands over my own `roll` batch before the write has landed (Shell §4.7), so keep shaking until `session.busy` is false, then tumble to the result. A lost write then never shows dice that did not count. |
| `playing` contains a `roll` event | `DiceTray` tumbles to `event.dice`; the batch continues after `onSettled`. |
| My go, `phase: 'move'` | The two dice, 44 px. The **lead** die (used first) glows; used dice are `locked`. Doubles show four dice once settled. |
| Not my go | The dice of the last roll, dimmed. Before any roll: the opening dice. |

Left slot: `RollsButton` (`"Rolls · 14"`), fed by `collectRolls(await session.history())`, refreshed when `commitNo`
changes. It opens the kit's roll history and dice skins. Right slot is empty so the dice stay centred.

**Opening roll line.** While `turnNo` is 0 a caption sits between board and dice: "Opening roll: Sam 4, Robin 3. Sam starts
with both." With ties: "You tied on 3s first." Below it, once per mount: "These dice were sealed at the start under four
words: kelp, lantern, drift, cove." (`session.fair.words`). It replaces no control and disappears with the first play.

### 3.3 Moving checkers

`steps` is the View's local list. "Playable" always means: a step in `legalSteps(state, steps)` (4.5), that is, one that
can still be completed to a legal full play. The **lead** die starts as the higher unused die.

| # | Tap | Result |
|---|---|---|
| T1 | A point (or the bar) holding a playable checker of mine | Moves its outermost checker by the lead die; if that die does not work from here, by the other one. Exception: if I chose the lead die myself (T5) and it is refused here, nothing moves and the why-line for that die shows, so the board never plays a die I did not ask for. |
| T2 | The checker I just moved | Same rule: it carries on with the remaining die. |
| T3 | A point or my shelf where I have no playable checker, but which exactly one playable step reaches | Plays that step. "Tap where you want to land" therefore works too. |
| T4 | As T3, but two or more different checkers reach it | Coach line "More than one can land there. Tap the one you mean." and those checkers pulse. |
| T5 | An unused die | That die becomes the lead (no effect with doubles). |
| T6 | A used die (tray `onWhy`) | Steps back **one** step. |
| T7 | The shell's **Undo** | Clears all local steps. |
| T8 | Anything else on my go | The matching why-line (4.8). Never a buzz, never a red flash. |
| T9 | The board before rolling | "Roll first, then the board is yours." and the Roll button pulses once. |
| T10 | The board when it is not my go | Nothing from us; the shell handles Catch-up skip. |

- T1 beats T3 on a point that is both. A tap during a step's glide calls `anim.skip()` and is then handled normally, so
  quick players are never held up.
- When no further step is playable the play is **complete**: call `propose(canonical)` where `canonical` is the move in
  `legal` whose final position equals the local one (4.6). End turn lights up. End turn is always explicit, because the
  last look at the board is where backgammon is won.
- Stepping back from a complete play calls `cancel()`. The shell then sets `proposed` to null, which normally means "clear
  local steps" (View contract rule 5); set a ref before calling `cancel()` and ignore that one transition.
- Drag is off in v1: points are 25 px wide at 360 px. Taps do not need precision along the point, since the whole
  25 × 141 px column is the target, every tap is free to take back, and T3 gives a second place to aim.

### 3.4 Playback

`usePlayEvents(playing, onPlayed, run)`. For one batch: `roll` → tumble; each `step` → kit steps below; `blocked` → coach
line and a 500 ms pause; `end` → 700 ms pause so the result card never covers the last checker.

| Step | Kit animation |
|---|---|
| Plain | `{ t: 'move', token, to }` |
| Entering | the same, from the bar cell |
| Hit | the move, then `{ t: 'move', token: <their checker>, to: <their bar>, with: true, delay: 180 }` |
| Bear off | `{ t: 'move', token, to: <tray> }` then `{ t: 'remove', token }`; the slot fills as it lands |

If the position on screen already equals the position after the batch (my own play, just arranged by hand), call
`onPlayed()` without animating. A play that the table made for me (`forced`) is not on screen yet, so it animates.

### 3.5 Result

The shell's result card, with our data:

- Headline is the shell's ("This one goes to Sam."). Sub-line is our final `describe` line.
- `scoreLines`: "Checkers home" 15 / 9 · "Pips left" 0 / 31 · "Checkers sent back" 3 / 2 · "Size of the win" (winner's
  column only: "Single", "Gammon · counts double" or "Backgammon · counts triple").
- **Luck report** (4.10), up to four lines, directly under the score.
- Feats (4.11). Rematch keeps the preset.

### 3.6 Flows

1. **Async turn, about 20 seconds.** Notification → Catch-up (their roll, their steps) → Roll → two taps → End turn.
2. **Live.** The same without Catch-up; each half-turn appears on the other phone within about a second.
3. **Quiet practice.** Lobby → Practise → level → play offline. **Hint** (shell, solo only) rings the suggested checkers.
4. **First match ever.** The shell offers the rules; learner hints (first three matches) dot the movable checkers.
5. **Leaving mid-turn.** Rolled, two steps placed, phone locked: on return the roll is there and the steps are not. The
   coach line says "Your roll is still here. Line them up again."

---

## 4. Rules and mechanics

### 4.1 Board and numbering

Each seat counts in its **own** numbering: points 1–24, where 1 is the last point before going off and 24 the farthest;
**25 is the bar; 0 is off**. Checkers always move from higher to lower numbers. My point `p` is my partner's `25 − p`.
Home is points 1–6. The engine is therefore symmetric: no rule mentions which seat is moving.

| Start | Each seat's checkers | Pips each |
|---|---|---|
| `classic` (15) | 2 on 24, 5 on 13, 3 on 8, 5 on 6 | 167 |
| `hyper` (3) | 1 on 24, 1 on 23, 1 on 22 | 69 |

Pips = Σ `index × checkers`, with the bar counting 25.

### 4.2 Types (`rules.ts`)

```ts
export interface BgRules { start: 'classic' | 'hyper' }
export type Pts = number[];                         // length 26: [0] off · [1..24] points · [25] bar

export interface BgState {
  total: 15 | 3;
  pts: [Pts, Pts];                                  // by seat, each in its own numbering
  cur: SeedCursor;
  phase: 'roll' | 'move' | 'over';
  turn: Seat;                                       // seat to act; the winner when over
  dice: [number, number] | null;                    // current roll in rolled order; null in 'roll' and 'over'
  opening: [number, number][];                      // [seat 0's die, seat 1's die]; ties first, the last entry decides
  turnNo: number;                                   // completed turns, blocked ones included
  last: { seat: Seat; dice: [number, number]; steps: Landed[] } | null;   // steps [] when blocked
  tally: { hits: [number, number]; blocked: [number, number];
           trail: [number, number];                 // most pips each seat has been behind at the end of any turn
           prime: [boolean, boolean] };             // ever held six made points in a row
  over: { winner: Seat; value: 1 | 2 | 3 } | null;
}
export interface Step { from: number; die: number }
export interface Landed extends Step { to: number; hit: boolean }
export type BgMove = { t: 'roll' } | { t: 'play'; steps: Step[] };       // 1 to 4 steps, order matters

export type BgEvent =
  | { t: 'roll'; seat: Seat; dice: [number, number] }                    // dice kit's rollEvent
  | { t: 'blocked'; seat: Seat; onBar: boolean }
  | { t: 'step'; seat: Seat; from: number; to: number; die: number; hit: boolean }
  | { t: 'end'; seat: Seat; value: 1 | 2 | 3 };
```

Invariants, checked in the fuzz test after every commit: each `Pts` sums to `total` with no negative entry; no point is
held by both seats (`pts[0][p] > 0` and `pts[1][25 − p] > 0` never together, `p` 1–24); `dice` is non-null exactly in
`'move'`; in `'move'` at least one play exists. The state is about 0.5 KB.

### 4.3 The engine as a `TableGame<BgState, BgMove, BgEvent, BgRules>`

| Member | Behaviour |
|---|---|
| `id`, `version` | `'table-backgammon'`, 1 |
| `setup(rules, seed, ctx)` | Place checkers. Then `[d, cur] = rollDice(cur, 2)`, push to `opening`, repeat while `d[0] === d[1]`. The higher die's seat starts: `turn`, `phase: 'move'`, `dice = d`. `ctx.firstSeat` is ignored; the dice decide. A start position always has a legal play. |
| `toMove` | `turn`, or null when over |
| `legalMoves(s, seat)` | not to move: `[]` · `'roll'`: `[{ t: 'roll' }]` · `'move'`: the canonical plays of 4.6 |
| `reveals(s, m)` | `m.t === 'roll'` |
| `forced(s, seat)` | only in `'move'`, the single canonical play if exactly one exists; otherwise null |
| `outcome` | `{ kind: 'win', winner, reason: 'single' \| 'gammon' \| 'backgammon', value }` |
| `scores` | checkers borne off, `[pts[0][0], pts[1][0]]` |
| `viewFor` | absent |
| `encode` / `decode` | 4.7 |

There are no draws. **Call it** and shelving are core's.

### 4.4 `apply`

**Roll** (`phase: 'roll'`): draw two dice, emit `roll`. If a play exists: `phase = 'move'`. Otherwise emit `blocked`
(`onBar` = the mover has a checker on the bar), record `last` with no steps, add to `tally.blocked`, `turnNo + 1`, pass the
turn, `phase = 'roll'`.

**Play** (`phase: 'move'`): every step in order must be in `legalSteps` at that point, and after the last one no further
step may be playable; otherwise throw `IllegalMoveError` with the line from 4.8. Any legal order is accepted, not only
the canonical one. Emit one `step` per step. Then update `tally` and `last`, `turnNo + 1`. If `pts[seat][0] === total`,
emit `end` and finish; otherwise the other seat rolls.

**One step** by die `d` from own point `f`:

1. A checker must be there. If the bar holds any of mine, `f` must be 25.
2. `to = f − d`. If `to ≥ 1`: blocked when the partner has two or more on their `25 − to`. If they have exactly one, it is
   **hit**: it goes to their bar (their index 25).
3. If `to ≤ 0` it is a bear-off: all my checkers must be on 1–6 (none on the bar or beyond 6), and either `to === 0`, or no
   checker of mine stands on a point higher than `f`. It goes to index 0.

**Size of the win:** 1 if the loser has borne off at least one checker; otherwise 3 if the loser has a checker on the bar
or in the winner's home (loser's own points 19–24); otherwise 2.

### 4.5 Which steps may be played: the "use as much as you can" rule

`rest` = the dice still unused, starting as `[a, a, a, a]` for a double, else `[high, low]`.

- `maxUse(pts, seat, rest)` = the most dice that can still be played, over every order (depth-first, memoised per call).
- `legalSteps(pts, seat, rest)` = every single step whose result satisfies `1 + maxUse(result, rest − die) = maxUse(now)`.
- **Higher die rule:** if nothing has been played yet, the dice differ, `maxUse` is 1, and the higher die has a legal
  step, only the higher die's steps remain.

This one function gives the forced-move rules, the movable-checker dots, T1 to T4, and the test for a complete play
(`legalSteps` is empty). Nothing re-implements it.

### 4.6 Canonical plays

Many step orders reach the same position. `legalMoves` returns **one play per final position**:

1. Depth-first over `legalSteps`, trying the higher die first, then the higher `from`.
2. For doubles, only follow steps whose `from` is not higher than the previous step's. (Moving the rearmost first is
   always legal if any order is, so no position is lost: checked on 17,272 positions **(measured)**.)
3. Keep the first play found for each final position (key: both `pts` joined). Output order is discovery order.

Plays from the classic start **(measured; use as a test table)**:

| 1-1 | 2-1 | 3-1 | 4-1 | 5-1 | 6-1 | 2-2 | 3-2 | 4-2 | 5-2 | 6-2 |
|---|---|---|---|---|---|---|---|---|---|---|
| 42 | 15 | 16 | 14 | 8 | 10 | 75 | 17 | 18 | 8 | 14 |

| 3-3 | 4-3 | 5-3 | 6-3 | 4-4 | 5-4 | 6-4 | 5-5 | 6-5 | 6-6 |
|---|---|---|---|---|---|---|---|---|---|
| 73 | 17 | 9 | 14 | 52 | 9 | 14 | 4 | 7 | 11 |

Hyper start: 1-1 7 · 2-1 6 · 3-1 7 · 4-1 7 · 5-1 7 · 6-1 7 · 2-2 11 · 3-2, 4-2, 5-2, 6-2 8 each · 3-3 15 · 4-3, 5-3, 6-3 9
each · 4-4 15 · 5-4, 6-4 9 each · 5-5 15 · 6-5 9 · 6-6 12.

The largest list seen in random play was 629 plays **(measured)**. Cache the last result of `legalMoves` in a `WeakMap`
keyed by the state object, and let `forced` stop as soon as it has found two final positions.

### 4.7 Move codes

`r` for a roll. A play is one letter and one digit per step: the letter is `from` (`a` = 1 … `x` = 24, `y` = bar), the digit
is the die. `x6m5` = 24 with the 6, then 13 with the 5. At most 8 characters. `decode` rejects anything else with
`IllegalMoveError`.

### 4.8 Text

`describe` (points are always in the mover's own numbering; `P` = mover, `Q` = the other):

| Event | Line |
|---|---|
| `roll` | the dice kit's `describeRoll`: "Sam rolled 6 and 4." |
| `step`, plain | "Sam moves 13 to 8." |
| `step`, entering | "Sam comes in on the 20." |
| `step`, bear-off | "Sam brings one home from the 6." |
| any `step` with a hit | the line above without its full stop, plus ", and sends one of Robin's back." |
| `blocked`, on the bar | "No way in for Sam. The turn passes." |
| `blocked`, otherwise | "Nothing fits for Sam. The turn passes." |
| `end`, 1 / 2 / 3 | "Sam brings the last one home." · "Sam brings the last one home. A gammon!" · "… A backgammon!" |

`whyNot(state, seat, steps, from, die?)` looks at all unused dice, or only at `die` when the player chose one (T1), and returns `{ line, pulse: number[] }`; first match wins. `explainIllegal` uses the
same lines.

| # | Condition | Line | Pulses |
|---|---|---|---|
| W1 | I have a checker on the bar and tapped another point | "Your checker on the bar comes in first." | the bar |
| W2 | All dice are used | "That's both dice spent. End turn, or tap a die to step back." (doubles: "all four") | — |
| W3 | The point holds none of my checkers | "None of yours there." | — |
| W4 | Each unused die lands on a held point | "Robin holds the 7 and the 4, so this one's stuck for now." (names the blocked landings) | those points |
| W5 | The step would go off, but some checkers are not home | "Everyone has to be home before anyone leaves." | checkers beyond 6 |
| W6 | Home, die larger than the point, a checker stands higher | "The 5 has to move someone from further back first." | the higher checkers |
| W7 | The step is possible, but would leave a die unused that could be used | "That would strand your 5. Both dice have to be played when they can be." (doubles: "Play as many as you can: this leaves one behind.") | the playable checkers |
| W8 | Only one die can be played and this is the lower | "Only one die fits this turn, so it has to be the 6." | the playable checkers |
| W9 | anything else | "That one can't move with these dice." | the playable checkers |

### 4.9 Golden vectors (`rules.test.ts`)

Position notation: point:count in each side's **own** numbering; mover first. All computed with the reference engine and
confirmed by the brute-force generator. "Plays" are the distinct legal plays.

| # | Mover | Other | Roll | Plays |
|---|---|---|---|---|
| G1 order matters | 13:1 2:2 off:12 | 3:2 11:2 17:2 off:9 | 6-5 | one: `13/7 7/2` (5 first is blocked, 6 first plays both) |
| G2 either, not both | 13:1 off:14 | 21:2 off:13 | 5-4 | one: `13/8` (the higher) |
| G3 bearing off | 4:1 2:1 off:13 | 5:5 off:10 | 6-1 | two: `4/off 2/1` and `4/3 3/off` |
| G4 the same | as G3 | as G3 | 5-4 · 3-1 · 2-2 | 5-4 one: `4/off 2/off` · 3-1 two: `4/1 2/1`, `4/1 1/off` · 2-2 one: `4/2 2/off 2/off` |
| G5 no way in | bar:1 6:14 | 1:11 3:2 6:2 | 6-3 and 3-3 | none; the roll commit passes the turn |
| G6 one way in | as G5 | as G5 | 6-5 | one: `bar/20 20/14` |
| G7 two on the bar | bar:2 6:13 | 1:13 4:2 | 4-2 · 2-2 · 5-3 | 4-2 one: `bar/23` · 2-2 two: `bar/23 bar/23 6/4 6/4`, `bar/23 bar/23 6/4 4/2` · 5-3 one: `bar/20 bar/22` |
| G8 part of a double | 8:1 7:1 off:13 | 22:2 off:13 | 4-4 | one: `8/4` |
| G9 exact or from the back | 6:1 3:2 off:12 | 20:5 off:10 | 5-5 · 4-2 · 6-3 | 5-5 one: `6/1 3/off 3/off 1/off` · 4-2 two: `6/2 3/1`, `6/2 2/off` · 6-3 two: `6/off 3/off`, `6/3 3/off` |
| G10 hits on the way | bar:1 13:14 | 1:13 3:1 5:1 | 3-2 | four: `bar/22* 22/20*`, `bar/22* 13/11`, `bar/23 23/20*`, `bar/23 13/10` |

Size of the win, winner with 15 off, loser as shown: `off:1 24:1 1:13` → 1 · `18:1 1:14` → 2 · `19:1 1:14` → 3 · `24:1 1:14` → 3 ·
`bar:1 1:14` → 3.

Openings by seed (core's seed stream): `bg-1` → 3-2, seat 0 starts, next roll 1-6 · `bg-2` → 6-5, next 5-1 · `bg-3` → 4-6,
**seat 1** starts, next 3-6 · `tie-7` → 3-3 then 4-3, seat 0 starts, cursor `n` 4 · `tie-82` → 3-3, 6-6, 1-3, seat 1 starts, `n` 6.

Whole games, both seats always playing the **first** canonical play:

| Seed, start | First six turns | Winner, value | Turns | Off at the end | Final `cur.n` |
|---|---|---|---|---|---|
| `bg-1`, classic | `x3x2 · x6x1 · u5v4 · w3h1 · y2p6 · t6n6m6m6` | seat 1, 1 | 62 | 4 / 15 | 124 |
| `bg-2`, classic | `x6r5 · m5x1 · x2v2t2r2 · w5x3 · p3h1 · y3v6` | seat 0, 1 | 45 | 15 / 6 | 90 |
| `bg-1`, hyper | `x3w2 · x6w1 · v5u4 · v3v1 · u6q2 · u6s6r6o6` | seat 1, 1 | 24 | 1 / 3 | 48 |

### 4.10 The luck report (`def.luck(turns, final, names)`)

Rigged dice are this genre's most common complaint, so the report is a headline feature.

```ts
const rolls = collectRolls(turns);                         // the opening dice are not rolls; one belongs to each player
const pipsOf = (d: number[]) => (d[0] === d[1] ? 4 * d[0] : d[0] + d[1]);
const report = luckReport(rolls, { names, countDoubles: true, rate: (_r, fresh) => pipsOf(fresh), lines: ['mean', 'doubles', 'best'] });
report.lines.push({ label: 'Turns with no move', values: [`${blocked[0]}`, `${blocked[1]}`] });
```

`blocked` counts `blocked` events. Result: "Average pips 3.61 / 3.42, expected 3.50" · "Doubles 5 of 24 / 2 of 23, about 1 in 6" ·
"Luckiest roll 6·6 (roll 14) / 5·5 (roll 9)" · "Turns with no move 1 / 3". Headlines come from the dice kit's banks and never
say who deserved what.

### 4.11 Feats (`def.feats`, from the final state only)

| Id | When | Line | Feed |
|---|---|---|---|
| `backgammon` | value 3 | "Won with a backgammon, the rarest way home." | yes |
| `gammon` | value 2, **classic only** | "Won with a gammon, before anyone else got home." | yes |
| `comeback` | winner's `tally.trail` ≥ 50 (classic) or ≥ 30 (hyper) | "Came from {trail} pips behind." | yes |
| `full-wall` | winner's `tally.prime` | "Built a wall six points long." | no |
| `unbumped` | loser's `tally.hits` is 0 | "Got everyone home without a single bump." | no |

Order is as listed; core posts the first feed-worthy one. How often they occur in bot matches **(measured)**: classic
gammon 23 %, backgammon 15 %, comeback 13 %, wall 18 %, unbumped 11 %. In Hyper, gammons are more than half of all wins
(58 %), which is why they are not a feat there.

### 4.12 The Tide (`bot.ts`)

One-ply search: list my plays for the dice on the table, score each resulting position, take the best. No look-ahead
over future rolls: the measured strengths below are enough for a home opponent, and it answers quickly. It never sees future dice
(the bot kit scrubs the cursor) and gets the same rolls as anyone.

`strategy = greedy({ score: (s, m, seat) => evaluate(game.apply(s, m, seat).state, seat) })`. The bot kit exports no `expectimax`;
one ply needs none, because a play never rolls dice.

**`evaluate(s, seat)`**, in units where 100 ≈ 8 pips. `me`, `op` are the two sides in their own numbering, `lead = pips(op) −
pips(me)`. A finished game returns `±WIN`.

*Race* (my rearmost index + their rearmost index < 25, so nobody can meet again):

```
12.5 × ( lead + 4.2 × (off(me) − off(op)) + 0.5 × (waste(op) − waste(me)) )
waste(x) = 2 per empty point among 1–6, + 2 per checker beyond two on the 1 point
```

*Contact*: `12.5 × ( lead + side(me) − side(op) )`, where `side(x)` sums:

| Term | Value |
|---|---|
| each single checker on point `i` | `− shots/36 × ( (25 − i) + 6 × H )`, `H` = home points (1–6) the **other** side has made |
| made home points 1…6 | + 7, 9, 12, 15, 17, 15 |
| made point 7 or 8 | + 5 each |
| anchor: made point 19–24 | + 12 on 20 or 21, + 8 on the others |
| more than four checkers on a point | − 2 per extra checker |
| longest run of made points with an opposing checker still behind it (or on the bar) | 3 → 6 · 4 → 16 · 5 → 34 · 6 or more → 60 |
| each checker on the bar | − (6.4 + 8 × `H`) |
| each checker off | + 4 |

"Made" means two or more. `shots` = how many of the 36 rolls let the other side hit that checker: directly with either die;
with the sum when at least one middle point is open; with 2, 3 or 4 equal hops when every middle point is open. If the
hitter has one checker on the bar, it either hits while entering, or enters with one die and hits with the other; with two
or more there, only entering hits count.

Sanity check **(measured)**: with no noise this evaluation opens with `8/5 6/5` on 3-1, `8/4 6/4` on 4-2, `8/3 6/3` on 5-3 and
`13/7 8/7` on 6-1, all familiar strong plays.

| Level | `blunderRate` | `blunderSpan` | `evalNoise` | `timeBoxMs` | Card line |
|---|---|---|---|---|---|
| Ripple | 0.40 | 600 | 110 | 200 | "Loves to run. Leaves checkers alone on the beach." |
| Swell | 0.18 | 300 | 50 | 250 | "Builds a decent wall and usually spots the bump." |
| Surge | 0.02 | 100 | 6 | 400 | "Counts every shot before it moves." |

Strength **(measured, 400 classic / 1,000 hyper games each, own noise model)**: Ripple beats random play 99 %; Swell beats
Ripple 80 % (hyper 65 %); Surge beats Swell 62 % (hyper 57 %); Surge beats Ripple 86 % (hyper 73 %). Dice keep every level
beatable, which suits this game.

**Hints** (solo): the bot kit's default hint. The View shows `hint` marks on the `from` points and a coach line, "The Tide
would play 13 to 8 and 6 to 5."

### 4.13 Edge cases

| Case | Behaviour |
|---|---|
| Double tap on Roll | The button is busy after the first tap; a second commit would be `not-your-turn` or `stale`. |
| A roll with no legal play, live | Both phones show the dice for at least 500 ms before the turn changes. |
| Undo after End turn | Back to `phase: 'move'` with the same dice. The roll stays. |
| The play that ends the game | Reveals nothing but finishes the match; core offers no undo on a finished match. |
| Called off or shelved mid-turn | Board is read-only and local steps are dropped; `session.outcome` may be set while `state.over` is null, and the View must not assume otherwise. |
| Both checkers from different points to one landing | T4 asks which. With doubles from one point, T1 simply repeats. |
| Comfort speed off or reduced motion | Dice and checkers cross-fade; the order of events is unchanged. |
| Long games | No turn limit is needed. Every match ends in practice; the longest of all test games was 210 turns with random play. |

### 4.14 Numbers in one place

| Name | Value |
|---|---|
| Checkers | 15 classic, 3 hyper |
| Turns, both seats together **(measured, Swell–Surge play)** | classic median 55, 95 % under 90 · hyper median 23, 95 % under 47 |
| Commits per match (own steps, forced plays excluded) | classic median about 97, longest 290 · hyper median about 42 |
| Turns with no legal play | 9 % classic, 0.1 % hyper (Swell against itself) |
| `maxCommits` for `fuzzSelfPlay` | 1,500 |
| Average pips a roll moves | 294 / 36 = 8.17 |
| Dice size in the row, die gap | 44 px, 10 px |
| Coach line or blocked pause | 500 ms |
| Pause after the last checker | 700 ms |
| Comeback threshold | 50 classic, 30 hyper |

---

## 5. Data model

This module **writes no documents of its own**. Core stores everything in collections namespaced to it.

| Collection | Writer | Holds for this game | Private | Write mode |
|---|---|---|---|---|
| `table-backgammon.matches` | core | `BgState` stored plain inside the match payload, `rules: BgRules`, `presetId` | no | **compare-and-set** on every commit, undo, shelve |
| `table-backgammon.turns/{matchId}.{n}` | core | one record per commit: `move` = `"r"` or `"x6m5"`, plus events | no | create once; reactions merge |
| `table-backgammon.solo/{memberId}.main` | core | solo match with moves and level | **yes** | plain set, cached offline |
| `table-core-kit.results/{matchId}` | core | winner, `value` 1–3, score 15 – 9, feat ids | no | written once |
| `table-core-kit.rules/table-backgammon` | core | Our Rules `{ start }` | no | merge |

State after the opening of seed `bg-1` (Sam rolled 3, Robin 2):

```json
{ "total": 15,
  "pts": [[0,0,0,0,0,0,5,0,3,0,0,0,0,5,0,0,0,0,0,0,0,0,0,0,2,0],
          [0,0,0,0,0,0,5,0,3,0,0,0,0,5,0,0,0,0,0,0,0,0,0,0,2,0]],
  "cur": { "seed": "bg-1", "n": 2 }, "phase": "move", "turn": 0, "dice": [3, 2], "opening": [[3, 2]],
  "turnNo": 0, "last": null,
  "tally": { "hits": [0,0], "blocked": [0,0], "trail": [0,0], "prime": [false,false] }, "over": null }
```

Not stored anywhere: local steps, the lead die, the animation queue. Any change to `BgState`, to `legalMoves` order, or to
how dice are drawn needs a `version` bump, because old matches are replayed for Fair Shake.

---

## 6. Content needed

All strings live in `content.ts`. Tone: warm, plain, a little salty; the dice do things, people are never "unlucky".

### 6.1 Rules pages (five; `RULES_PAGES`)

Demos use `MiniPoints`, a non-interactive 328 × 200 px picture of six to twelve points drawn with the kit's `Checker`. They loop
with a 1.2 s rest and show only the final picture with reduced motion.

| # | Title | Body | Demo |
|---|---|---|---|
| 1 | The race home | "You move your checkers around the board to your home corner, bottom right, then off the shelf. Your partner does the same the other way.\n\nFirst to bring everyone off wins. The **pip** count is how many steps you still have to go." | two checkers of each side passing |
| 2 | Spending the dice | "Each die moves one checker. One checker may use both. Roll a double and you play that number four times.\n\nYou can land anywhere your partner doesn't hold with two or more. If you can play both dice, you must. If only one fits, it's the higher." | 24 with a 6 and a 5, one blocked point |
| 3 | Bumps and the bar | "A checker on its own can be bumped. It goes to the **bar** and has to come back in at the far end before you move anything else.\n\nTwo together are safe, and block the way. Six blocks in a row can't be jumped." | a bump, then the checker coming in |
| 4 | Bringing them off | "Once everyone is in your home corner you can bring them off. A 4 takes one from the 4 point.\n\nNobody there? Then move someone from further back. Nobody further back either? Take one from your highest point." | a 6-1 with checkers on 4 and 2 |
| 5 | Honest dice, bigger wins | "Every roll comes from a seed sealed when the match began. Open Rolls any time to see them all.\n\nWinning before your partner has brought anyone off is a **gammon** and counts double. If they're still on the bar or in your home, it's a **backgammon**: triple." | a roll history strip |

### 6.2 Coach lines (learner hints, each at most once per match; 10)

1. "Tap a checker and it moves by the bigger die. Tap it again to carry on."
2. "Want the small die first? Tap it."
3. "Tap a used die to step back one move."
4. "Two together are safe. One alone can be bumped."
5. "Count the gap: a checker six or fewer steps away is easy to hit."
6. "Blocks side by side are much harder to pass than blocks apart."
7. "You're ahead in the race. Slipping past quietly is a fine plan."
8. "You're behind in the race. Holding a point in their home gives you a chance later."
9. "Everyone's home. Now it's pure dice."
10. "Nobody can bump anyone any more. Just run."

They reach the shell through a pure `coach(view, me)`; the shell shows a line when I hesitate for six seconds, once per position and at
most three times a match, so no counters are needed. It returns `null` in phase `roll`. In phase `move`, the first that applies: 10 when no
contact is left and not all my checkers are home; 9 when they are and no contact is left; 7 or 8 at a lead or deficit of 20 pips or more;
otherwise line `1 + (floor(view.turnNo / 2) % 6)`. Coach text for local steps (T4, "Your roll is still here") is the View's own `say(line)`.

### 6.3 Presets, rule spec, catalog text

- Rule spec: `{ key: 'start', kind: 'choice', label: 'Checkers each', help: 'Three makes a quick, wild race.', default: 'classic',
  options: [{ value: 'classic', label: '15' }, { value: 'hyper', label: '3' }] }`.
- Preset `classic`, kind `classic`: "Classic", "Fifteen checkers each. The full race."
- Preset `quick`, kind `quick`: "Hyper", "Three checkers each. Over in five minutes, and anything can happen."
- `feature.ts`: title "Backgammon", tagline "Race home, bump, and blame the dice.", icon "🎲", keywords `['dice', 'race', 'checkers', 'points',
  'board', 'hyper']`, `shelf: 'board'`, `models: ['versus', 'async-turns', 'realtime']`, `minutes: [10, 25]`, `soloPlay: 'full'`,
  `offlineSolo: true`, `needsPartner: false`.
- Catalog blurb (core owns it): "The full race-and-hit game with honest dice and a luck report."

### 6.4 Other strings

The why-lines of 4.8, `describe` lines of 4.8, feats of 4.11, level lines of 4.12, the opening captions of 3.2, "Roll first, then the
board is yours.", "Your roll is still here. Line them up again.", "No way in this time. The turn passes.", "Nothing fits this
time. The turn passes."

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

This module calls no platform service directly. Core's result pipeline does all of this from `outcome`, `scores` and `feats`.

| Event | Shells (each partner) | Pearls (couple) | Bond XP |
|---|---|---|---|
| Partner match finished, either result, both seats past the commit floor of 8 | 12 (4 × weight 3) | none | 15 |
| First finished partner match of this game (Table Passport stamp) | 10 | 1 | 20 |
| Solo match finished | 1, at most 5 a day across the table | none | none |

- The winner earns nothing extra, and a gammon pays the same: `value` is a story, not a payout. Shells are never staked.
- The floor of 8 was missed by none of 150 classic and 1 in 800 hyper bot matches **(measured)**, so it needs no change.
- **Notifications:** one "your turn" per seat change, sent when the play (or a blocked roll) hands over, cleared when the turn is
  taken back or played. A roll alone never notifies.
- **Feed:** one line per finished partner match, for example "finished Backgammon — this one goes to Sam, 15 – 9 · Came from
  63 pips behind." Nothing for solo, called-off or shelved matches, single turns, or dice luck.
- **Stats** (core, from result records): played and won per member, Classic and Hyper separately by preset, wins by `value`, feats
  by id, solo record per level. No ratings, no streaks, no lifetime luck ranking.

---

## 8. Juice and delight

Sound and haptics go through `@/core/fx`. Times are at 1× and scale with the comfort speed.

| Moment | Motion | Sound | Haptic |
|---|---|---|---|
| Roll | Dice wobble, tumble, settle (dice kit). A double then splits into four with a 160 ms pop. | dice kit; a double adds `sfx.play('match', { volume: 0.5 })` | dice kit |
| Step | Glide of 210–350 ms, slight lift | `place`, pitch rising 4 % with each step of a turn | `haptics.tap()`, mine only |
| Bump | Mover lands, the bumped checker hops to the bar 180 ms later | `pop`, soft | `haptics.light()` on both phones when live |
| Point made (second checker lands) | The pair gives one 420 ms `pulse` | a lower `place` | none |
| Six in a row made | A ripple runs along the wall, 60 ms per point | `sfx.play('match', { pitch: 0.8, volume: 0.6 })` | `haptics.medium()`, mine only |
| Coming in from the bar | A little splash ring at the landing point | `slide` | none |
| Blocked | The dice sink 4 px and dim. No shake, no error sound. | none | none |
| Bear-off | Checker slides to the shelf, the slot fills, the numeral ticks up | `place`, one step higher for each checker off | `haptics.tap()` |
| Win | The shelf shimmers end to end in 600 ms, then the shell's result card | shell | shell |

- **Tension beat:** when the player to move has two or fewer checkers left, the pip strip reads "One good roll" for both phones.
- **Otters:** the partner's and the Tide's moves are carried by the board kit's paw in their own otter's fur, in Catch-up and live.
- **Look:** a sun-bleached driftwood tray; points are alternating long kelp blades and sandbars, distinguished by texture as well as
  shade; the bar is a rope. Sides are ringed and dotted sea-glass checkers in the member's piece style. No felt, no casino
  green, no leather case. Dice default to the pebble skin.

---

## 9. Accessibility and settings

- **Never colour alone.** Checkers differ by pattern (rings, dot), last moves and movable checkers have shapes, used dice carry the
  kit's lock badge, and points differ by texture.
- **Labels.** `describeCell` returns, in the viewer's numbering: "8 point, 3 of yours, can move" · "17 point, 2 of Robin's, blocked" ·
  "5 point, empty" · "Bar, 1 of yours, comes in first" · "Your shelf, 4 home". The suffix "can move" is always present, with or
  without learner hints.
- **Keyboard and switch.** The board is one tab stop with arrow movement (kit); Enter follows T1–T4. Roll, dice, Rolls, Undo and
  End turn are ordinary buttons. A full game needs no pointer.
- **Dice labels:** "6, unused, plays first" · "4, unused" · "6, used. Activate to step back."
- **Spoken events.** Each committed `describe` line goes to the shell's polite live region once. Local steps announce a short form
  ("13 to 8, 5 left to play") through the coach line's region.
- **Targets.** Points are 25 × 141 px at 360 px wide. That is under the usual 40 px width, so nothing irreversible hangs on a single
  tap, T3 offers a second target, and dice and buttons are at least 44 px.
- **Text at 200 %.** The pip strip wraps to two lines and the board gives up the height. Numerals on stacks scale with the board.
- **Reduced motion** and speed "off": cross-fades, no ripple, no shimmer, no tension wobble.
- **Settings.** No game-specific ones. The shell's comfort sheet applies: speed, forced moves, learner hints, piece style, board theme,
  dice skin, numbers on dice, left-handed. `comfort: { looks: BOARD_LOOKS, extra: DiceSkinPicker }` in the def.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs table-backgammon` is clean and every test in 11.3 passes, including 300 classic and 300 hyper fuzz
   games with the 4.2 invariants.
2. All golden vectors in 4.9 give exactly the listed plays, and the play counts of 4.6 match for all 21 rolls from both starts.
3. The three whole-game replays in 4.9 end with the listed winner, turn count and cursor.
4. Opening: ties re-roll, the higher die's owner starts with both numbers, both phones show the same opening line, and there is
   no Roll button on the first turn.
5. Tapping a movable checker moves it by the higher unused die, or by the other if that one does not fit; tapping it again carries
   on; tapping the small die first makes it lead; tapping a used die steps back exactly one step; Undo clears all.
6. End turn is disabled until no further step is playable, then commits everything as one turn record.
7. On G1, tapping the 13 plays the 6 first; choosing the 5 as lead and tapping the 13 moves nothing and explains "That would
   strand your 6." On G2, choosing the 4 and tapping the 13 is refused with "Only one die fits this turn, so it has to be the 5."
8. A roll with no legal play passes the turn in the same commit, with one tap, and says why on both phones.
9. A roll with exactly one legal play is played automatically when `autoForced` is on, and waits for taps when it is off. A roll is
   never made automatically.
10. A roll cannot be undone by any route. A play can be taken back freely until the partner has seen it, and the same dice are
    still there afterwards.
11. **Two-phone scenario.** Sam starts a Hyper match with Robin; both phones show the same opening. Whoever is to move plays; after
    every commit both phones report the same pips, dice and turn. With Robin's app closed, Sam's turn sends exactly one
    notification; opening it replays the turn and then offers Roll. They play to the end: both see the same winner, size and luck
    report, one result record exists, and each partner is paid once.
12. Both seats see their own home at the bottom right, and a move shown on one phone lands on the mirrored point on the other.
13. Offline in a partner match, Roll writes nothing and shows the dice kit's offline line; no dice values appear. Back online, Roll
    works without a reload.
14. Solo works in airplane mode at all three levels; the Tide answers within 2.5 s, plays only legal moves, and passes when blocked.
    Bot tests show Surge > Swell > Ripple at the margins in 11.3.
15. The result card shows the size of the win and a luck report whose doubles and blocked counts equal those in the roll history.
16. Pip counts are visible throughout, include the bar as 25, and update with local steps.
17. Calling it, shelving, or a stale commit mid-turn drops local steps without a crash or a stuck button.
18. At 360 × 640 in both themes: no horizontal or page scroll, board, dice row and End turn all visible, stacks above five show a
    number. Checked on screenshots.
19. A whole Hyper match can be played by keyboard alone, and every committed event is announced once.
20. The module writes no documents itself, imports only `@/core/*`, its five kits and its own files, and `README.md` lists what was
    built, deviations and the later list.

---

## 11. Build notes

### 11.1 Files (about 1,250 lines with tests)

```
src/features/table-backgammon/
  feature.ts       manifest (6.3), load: () => import('./App')                                          ~20
  App.tsx          <TableGameScreen def={def} />                                                         ~6
  def.ts           wiring: game, ruleSpecs, presets, rulesPages, View, scoreLines, luck, feats, coach, comfort,
                   bot (with card: (l) => levelCard(botSpec, l), lines: TIDE_LINES),
                   layout { multiStep: true, flipForSeat1: true, cellPx: 25, minViewPx: 400,
                   hideWhoStarts: true, ownSounds: true }.
                   luck (4.10) lives here because it needs the dice kit's report                         ~90
  moves.ts         pure: step, maxUse, legalSteps, canonicalPlays, pips, result size                    ~170
  rules.ts         pure: types, TableGame, encode/decode, describe, whyNot, feats                       ~220
  View.tsx         strip, board, dice row, local steps, playback                                        ~270
  Shelves.tsx      underlay for the two shelves; MiniPoints demos                                       ~110
  bot.ts           shots, evaluate, levels, botSpec          bot.worker.ts  serveBot(botSpec)            ~130
  content.ts       every string                                                                         ~120
  moves.test.ts · rules.test.ts · bot.test.ts · turn.test.ts                                            ~300
  turn.ts          pure: local-turn reducer (tap → step / why / ask, step back, lead die, complete)      ~90
  e2e.play.mjs · README.md
```

`moves.ts`, `rules.ts`, `turn.ts` and `bot.ts` import no React and no board kit (they run in the worker and in node tests).
If importing `rollDice` from the dice kit's index drags its components into the worker bundle, draw with core's `nextInts(cur, 2, 6)` and add 1
to each: that is the same stream by definition.

Build order: `moves` with vectors → `rules` with replays and fuzz → `turn` → `bot` → `View` → content and demos → e2e. The first four
need only core types and the dice kit's pure functions, so they can start before the board rider lands.

### 11.2 `e2e.play.mjs`

The View root carries `data-testid="bg"`, `data-phase`, `data-turn`, `data-pips="<seat 0>,<seat 1>"` and `data-off`.

1. A opens New match → Hyper → Start; both open it; compare `data-pips` ("69,69") and the opening line; `shot('opening')`.
2. Loop, at most 200 turns: find the page whose turn it is; tap Roll if shown; while End turn is disabled and it is still this
   page's go, tap the first cell whose label ends in "can move"; tap End turn. After each commit wait until both roots match.
   Take `shot('mid-turn')` and `shot('bar')` the first time each state occurs.
3. After turn 2, step back once on a die and Undo once before finishing the turn, asserting the pip count returns.
4. Expect the result card on both; compare winner and luck lines; `shot('result')`.
5. Close B's match, start a Classic match from A, play A's turn if A starts (else B's from the lobby), and check the other side gets
   exactly one notification and a Catch-up.
6. On A: practise against Ripple for three turns; `shot('solo')`.

Dice are random, so the script asserts agreement between phones, not particular rolls.

### 11.3 Pure units and their tests

| Unit | Tests |
|---|---|
| `moves.ts` | G1–G10; play counts of 4.6; win sizes; and a 25-line brute-force generator in the test file compared with `canonicalPlays` on 500 random positions |
| `rules.ts` | openings by seed; whole-game replays; `encode`/`decode` round trip; blocked roll passes; `forced` only with one play and never for a roll; `reveals`; `fuzzSelfPlay` 300 + 300 games, `maxCommits` 1,500 |
| `whyNot` | one position per row W1–W8 |
| `turn.ts` | T1–T6; doubles; step back from a complete play; the canonical match is always found, whatever order the steps were tapped in (200 random turns) |
| `bot.ts` | `evaluate(s, 0) === −evaluate(s, 1)`; prefers `8/5 6/5` on an opening 3-1 and `8/4 6/4` on 4-2 without noise; 200 seeded classic games each: Swell beats Ripple ≥ 65 %, Surge beats Swell ≥ 52 % |
| luck | counts of doubles and blocked turns on a hand-written turn list |

### 11.4 Kit assumptions and fallbacks

| # | Assumption | If it does not hold |
|---|---|---|
| A1 | `pointsBoard` (28 cells, `flipMode: 'mirror-y'`, triangles, bar and trays drawn by the kit). | Settled: the board kit exports it. Do not build your own. |
| A2 | `underlay` is not flipped with the board. | Draw the shelves at `cellCenter(g, id, flip)`, which is right in either case. |
| A3 | The bot kit exports `greedy`. | Settled. It has no `expectimax`, and v1 does not need one. |
| A4 | `DiceTray` calls `onWhy` for `locked` dice, and accepts a change from two to four dice at rest. | Render four `Die` components with `onTap` after the tray has settled. |
| A5 | `def.luck` receives turn records that include `blocked` events. | Use `final.tally.blocked`, which has the same numbers. |
| A6 | `layout.hideWhoStarts` hides "Who starts" (Shell §11.5). Whether core records the first seat as `toMove(setup(…))` is unconfirmed. | The choice is ignored, and the opening line says "The dice pick who starts in this game." Only the "who went first" stat is off. |
| A7 | `def.luck` receives `names` and `luckReport` accepts them. | The kit's nameless headlines. |
| A8 | `useSelectMove` is not needed. | Correct: `turn.ts` replaces it, because a tap here usually moves at once. |

If a kit piece is still missing at the end of the session, follow PLATFORM §3: never stub files in a kit's folder, and report what could
not be verified.

### 11.5 Risks

| Risk | Mitigation |
|---|---|
| "The game won't let me move" (forced-use rules) | One `legalSteps` drives everything; every refusal has a line and a pulse; movable checkers are dotted for learners. |
| "The dice are rigged" | Sealed seed words at the start, roll history at any time, luck report at the end, and the Tide uses the same stream. |
| Small targets | Tap-to-move, whole-column targets, one-step undo on a die, explicit End turn. |
| `proposed → null` wipes local steps after a single step back | The ref described in 3.3, covered by a `turn.ts` test and step 3 of the e2e. |
| Slow move lists on big doubles (up to about 630 plays) | Memoise `maxUse` per call, cache `legalMoves`, stop `forced` at two. Target: under 50 ms on a mid-range phone; measure in the bench of the README. |
| Around 100 commits a match | Turn records are tiny, and core already batches a forced play with its roll. |

### 11.6 v1 and later

**v1:** everything above: Classic and Hyper, partner and solo, tap-to-move with step back, forced plays and why-lines, luck report, five
feats, three Tide levels, five rules pages, e2e. If time runs short, cut in this order: rules demos (use static pictures), the wall
ripple, coach lines 5 to 10.

**Later, in this order:**

1. **Match play**: first to 3, 5 or 7 points on `value`, once core's series rider exists.
2. **The doubling cube** ("Raise the stakes?" is not our wording: it reads "Make this one count double?"), scoring only, never Shells, with
   the Crawford rule (no doubling in the first game after someone reaches one point from the match).
3. Ghost rings of the partner's local steps, when core's `ghost` capability ships.
4. "Bring them all off" button when contact is gone and every remaining step is a bear-off.
5. A second-ply look-ahead for Surge over the 21 distinct rolls, written in `bot.ts` unless the bot kit gains one.
6. Other traditional starts as presets (for example the nackgammon-style split back checkers), and a Head Start that begins with one
   checker already home.

## Changes

Quality pass after the kits were built (rules, state and move codes are unchanged; the play counts of 4.6, the openings, the three whole
games and most positions of 4.9 were recomputed with core's seed stream and match):

- 4.12: `greedy`, not `expectimax`. 11.4: `pointsBoard` exists, so no hand-built geometry.
- `def.ts`: `hideWhoStarts`, `ownSounds`, `coach`, `bot.card`, `bot.lines`, `comfort.extra`; `luck` takes `names`.
- 6.2: how a coach line is chosen. 3: the dice settle only once the roll has been written.
