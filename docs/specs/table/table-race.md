# Lagoon Lap (`table-race`)

Domain: table · Kind: feature · Size: M · Priority: 3 · Deps: `table-core-kit`, `table-shell-kit`,
`table-bot-kit`, `table-board-kit`, `table-dice-kit`

In examples Sam is seat 0 and Robin is seat 1. Numbers marked **(checked)** came from a throwaway reference
implementation of section 4 (3,000 to 4,000 games per figure, Swell-like play on both sides unless stated).
Everything else that sounds like a measurement is an estimate and says so.

---

## 1. Summary and fantasy

A traditional cross-and-circle race, under our own name and on our own board. Two paper boats each wait at a dock
on a small square lagoon. Roll a six to launch, sail one lap of the shore, turn up your channel and land on the
island in the middle by an exact roll. Land on your partner's lone boat and it floats all the way back to the dock.

It is mostly luck, and we say so. That is the point: it is the board game for a mismatched pair, for a tired
evening, and for the partner who does not want to think eight moves ahead.

- **First 30 seconds.** Your dock is at the bottom, two folded boats are bobbing, and one large Roll button is
  under your thumb. The die tumbles across the water inside the loop. A six unfolds a sail, the boat splashes onto
  the launch square, and the button lights up again because a six rolls again.
- **After a month.** The rare moments carry it: a bump on the last quarter lap, a boat that needs a one and keeps
  getting fives, the running record on the honour table. Two house rules (4.10) change how rowdy the lagoon is.
- **What makes it work between two phones.** Played plainly, this game is more than a hundred small taps, most of
  them pointless. Here the table plays every turn that holds no decision, so an async match takes a median of 34
  visits in total between you instead of 51 **(checked)**, and each visit has something in it.

Vocabulary, used everywhere in the UI: **boat** (token), **dock**, **launch square**, **shore** (the shared loop),
**kelp** (marked safe square), **pair** (two or more of your boats on one square), **channel** (private home lane),
**island** (home), **bump**. Never "raft" for a pair: Raft already means the couple.

---

## 2. Modes and two-player model

Versus, turn-based, open information, chance from one die.

| Mode | Seats | v1 | When the partner is away |
|---|---|---|---|
| `partner` | Sam vs Robin, two phones | yes | Async turns. Live behaviour switches on by itself while both are in the match. |
| `solo` | me vs the Tide | yes | Fully offline at three levels. Never posted to the feed. |
| `tabletop` (one phone) | both, same phone | when the kits enable it; no code in this module | Not applicable. |
| `team` | none | never | A two-sided race has no useful shared seat. |

### 2.1 What each partner sees

| Moment | The mover's phone | The other phone |
|---|---|---|
| Start of turn | "Your roll" and the Roll button | "Robin's roll" and no button |
| Roll pressed | The commit goes first, then the die tumbles to the committed value | Live: the same tumble within about a second. Away: nothing yet |
| Roll leaves one possible move | The boat sails by itself, with the kit's notice "Only one move there, so the table played it for you." | Same, as part of the replay |
| Roll leaves no move | One line says why (4.8); the turn passes, or a six rolls again | Same |
| Roll leaves a choice | Movable boats glow, destinations are marked, choice chips appear (3.3) | Live: a ghost boat shows what the mover is considering |
| Move committed | Boat hops square by square | Live: the same hops. Away: one notification, then Catch-up |
| Third six in a row | "Three sixes. The lagoon takes that one back." | Same |
| Last boat reaches the island | Result card | Result card, after Catch-up if away |

### 2.2 How a turn travels

- **Every roll is its own commit** (`r`), pressed with a button labelled as final. The die value comes from the
  seed cursor inside the match state, so both phones compute the same value, re-opening the app cannot re-roll it,
  and Fair Shake can verify it afterwards.
- **Every boat move is its own commit** (`m0`, `m1`, `m2`). All commits use core's compare-and-set batch. If two
  devices of the same person press Roll together, one wins and the other gets core's `stale` handling.
- **Automatic steps travel in the same write.** Core applies up to 8 `forced` steps after a commit, for either
  seat, if that seat's owner has "Play forced moves for me" on (the default). Section 4.6 defines them.
- **Undo.** A roll is a reveal and can never be taken back. A chosen move can be taken back under the kit's normal
  ladder *unless* the same write went on to roll the die for the partner. The View says nothing special; core
  already hides Undo in that case.
- **No private documents and no channels of our own.** There is nothing hidden to hold. The live ghost uses core's
  ghost channel through `propose`.

### 2.3 Partner away or offline

- The async turn waits for as long as it likes. There is no clock and nothing expires.
- The mover gets "Boat moved. You'll get a nudge when it's your roll." Copy is about the reader, never the partner.
- The lobby offers solo practice, the rules and finished matches meanwhile.
- **My phone is offline in a partner match:** Roll and moves return `offline`. The Roll button stays visible but
  disabled with `DICE_COPY.offline`. We never show an uncommitted die value.
- **Solo offline:** everything works, including the Tide's worker.
- **Not paired yet:** solo works; the shell wraps partner entries in the platform gate.

---

## 3. Screens and flows

The shell owns the lobby, new-match sheet, header, turn bar, names, scores, Play, Undo, Catch-up chrome, result card,
rules sheet and all loading, missing, shelved and error states. This module supplies the View below plus data.

### 3.1 Play screen at 360 px wide (View area 328 × 436 px at 360 × 640)

```
┌────────────────────────────────────┐
│ kelp ·  ·  ·  T  L' ·  ·  kelp     │  L' = Robin's launch square
│  ·                 ║  R-dock     · │  T  = the square where a lap ends
│  ·    [Robin's     ║   ⛵ ⛵     · │
│  ·     die]        ║             · │  ║  = channel, 3 squares
│  ·            ( island )         · │
│  ·                 ║             · │
│  ·   my dock       ║   [my die]  · │
│  ·    ⛵ ⛵        ║             · │
│ kelp ·  ·  L  T  ·  ·  ·  kelp     │  board 328 × 328
├────────────────────────────────────┤
│ Your roll. A roll can't be undone. │  status line, 24 px
│ ┌────────────────────────────────┐ │
│ │            ⚄  Roll             │ │  action row, 56 px
│ └────────────────────────────────┘ │
└────────────────────────────────────┘
```

The drawing above is schematic; 3.2 gives exact positions. Heights: 328 board + 8 + 24 status + 8 + 56 action = 424.
Pass `reserve={96}` to `<Board>`. The board is rotated by 180° for seat 1, so **everybody's own dock is bottom left
and their own boats start along the bottom edge**.

### 3.2 Geometry (`geometry.ts`, hand-built, 900 × 900 units)

The shore is the outer ring of a 9 × 9 lattice: exactly 32 squares, 100 units each, 36.4 px at 328 px. Lattice
position `(cx, cy)` has its centre at `(100·cx + 50, 100·cy + 50)`. Travel is clockwise.

| Ids | What | Position |
|---|---|---|
| 0–31 | shore, by absolute square | 0 at (3,8); left to 3 at (0,8); up to 11 at (0,0); right to 19 at (8,0); down to 27 at (8,8); left to 31 at (4,8) **(checked: 32 squares, and square q+16 is square q rotated by 180°)** |
| 32–34 | seat 0 channel | (4,7), (4,6), (4,5) |
| 35–37 | seat 1 channel | (4,1), (4,2), (4,3) |
| 38 / 39 | island, seat 0 / seat 1 half | centres (370,450) / (530,450) units, hit box 140 × 90 |
| 40–42 | seat 0 dock berths | (155,745), (255,745), (205,655) units, hit box 96 × 90 |
| 43–45 | seat 1 dock berths | (745,155), (645,155), (695,245) units, hit box 96 × 90 |

- Launch squares: 0 (seat 0) and 16 (seat 1). Kelp: the four corners, 3, 11, 19 and 27. All six are safe.
- With two boats the third berth is not drawn and gets no cell.
- `kind: 'track'`, `flipMode: 'rotate'`, `neighbours(id)` = previous and next along the loop or channel.
- `cellFor(rules, seat, boat, progress)` in the same file is the only mapping from game position to cell id.
- Build it by hand: the board kit's `graphBoard(..., { kind: 'track' })` exists, but gives round cells with equal hit boxes and
  draws its own track line, and we need square cells, wide docks and our own underlay. Leave `lines` out.

`underlay` (SVG in geometry units): pale water inside the ring with three thin ripple lines, a low sandy island with
two reeds in the centre, a plank dock under each berth group, kelp fronds on the four corners, a pennant on each
launch square, chevrons in each channel. The dice sit in HTML above the water: mine centred at 72 % / 72 % of the
board, my partner's at 28 % / 28 %, each a one-die `DiceTray` with `size={56}`.

### 3.3 Interaction

1. **Roll.** `RollButton` with `caption={false}` calls `propose({ t: 'roll' }, { direct: true })`. While the commit is
   in flight the tray gets `shaking`; it never shows a value that has not been committed.
2. **Choose.** When `legal` holds two or more moves, each movable boat gets a `legal` glow and its destination a
   `legal` or `capture` mark. The player may tap **the boat, its destination, or its choice chip**. All three call
   `propose({ t: 'move', boat })`. No two different boats can share a destination on one roll unless they stand on the
   same square, in which case they are one option (4.5), so a destination tap is never ambiguous.
3. **Choice chips** replace the Roll button in the 56 px action row: two or three equal buttons, each with the boat's
   sail mark and at most two short words of outcome.

   | Outcome (first that applies) | Chip |
   |---|---|
   | reaches the island | "Land it" |
   | bumps | "Bump!" |
   | leaves the dock | "Launch" |
   | enters the channel | "Channel" |
   | ends on a safe square | "To kelp" or "To launch" |
   | joins my own boat | "Pair up" |
   | otherwise | "Sail 4" (the roll) |

   They keep the game playable with one thumb and give screen-reader users the whole decision in one place.
4. **Commit policy** comes from the shell: async previews a ghost and shows **Play**; live and solo commit at once
   with a 3-second undo chip. The View does not check which one applies.
5. **Illegal taps.** Tapping my own boat that cannot move, or any square while a choice is open, calls
   `why(explainIllegal(...))` and pulses the square that causes the problem. Tapping a partner boat or empty water
   outside a choice does nothing.
6. **Long press** is not used.
7. **Hint** (solo, the shell's lamp, `ViewProps.hint`). For a move: board mark `hint` on the destination and a dashed ring on
   that boat's chip. For a roll: a ring on the Roll button. Also `say("The Tide would sail the boat with two bars.")`. Never
   propose it.

Status line, first match wins:

| Situation | Text |
|---|---|
| playing back events | the current event's `describe` line |
| my roll, first roll of a turn | "Your roll. A roll can't be undone." |
| my roll after a six | "A six rolls again." |
| my choice | "You rolled 4. Which boat?" |
| my proposal, async | "Sail there? Press Play." |
| partner to act | "Robin's roll" or "Robin is choosing a boat" |
| over | empty; the result card speaks |

### 3.4 View state machine

`idle` → (Roll pressed) `rolling` → (`playing` arrives) `animating` → `idle` or `choosing` → `animating` → `idle`.

- Keep a display state `shown` (positions of all boats) that starts from `view` and is advanced by a pure
  `applyEvent(shown, event)`. During playback draw `shown`; when nothing is playing, reconcile to `view`.
- `usePlayEvents(playing, onPlayed, run)` calls `run` per commit. Finish with `onPlayed()` exactly once.
- An automatic move is a separate commit, so it arrives as its own batch after the roll. No special handling.

### 3.5 Flows

**A. Async, with quiet turns.** Sam rolls 4 with a choice, picks a boat and presses Play. Robin's boats are both still
docked, so in the same write the table rolls for Robin: 2, no launch. Sam is up again and gets the Roll button without
closing the match. Sam rolls 3, moves, and the table rolls for Robin again: a six. The boat launches. A launched boat
and a docked one make the bonus roll a real one, so the table stops, Robin gets one notification, and the replay
opens with the good news.

**B. Both present.** The same steps in real time. Each phone plays the die and the hops; the mover's ghost is visible
while they decide.

**C. Solo.** I roll and move; the Tide rolls, "thinks" briefly over real choices, and moves. A small wave carries its
boats (`paw: 'tide'`).

**D. The finish.** My last boat stands 2 short. The table never plays that roll for me (4.6), so I press Roll myself.
It is a 2, the boat steps onto the island, and the result card rises.

---

## 4. Rules and mechanics

### 4.1 Options

```ts
export interface RaceRules { loop: 32 | 52; lane: 3 | 5; boats: 2 | 3 | 4; launch: '6' | '5-6' }
export const CLASSIC: RaceRules = { loop: 32, lane: 3, boats: 2, launch: '6' };
export const CALM_MAX = 2;
export const HOME = (r: RaceRules) => r.loop + r.lane;          // 35
export const KELP: Record<32 | 52, number[]> = { 32: [3, 11, 19, 27], 52: [] /* chosen with the long board, later */ };
```

`setup` throws on any combination other than loop 32 with lane 3 and 2 or 3 boats in v1.

### 4.2 Position

Each boat has one integer **progress**, from its owner's point of view:

| Progress (quick) | Meaning |
|---|---|
| −1 | at the dock |
| 0 | on its own launch square |
| 1–31 | on the shore; 31 is the square just before its launch square, where the lap ends |
| 32–34 | in its private channel |
| 35 | on the island, finished |

Absolute shore square = `(seat × 16 + progress) mod 32`, for progress 0–31. A launched boat therefore needs exactly 35
steps to finish.

### 4.3 Events, moves and state

```ts
export type RaceMove = { t: 'roll' } | { t: 'move'; boat: number };        // codes: 'r', 'm0', 'm1', 'm2'

export type RaceEvent =
  | DiceRollEvent                                                           // { t:'roll', seat, dice:[n] }
  | { t: 'three'; seat: Seat }                                              // third six in a row, turn over
  | { t: 'stuck'; seat: Seat; die: number; why: 'dock' | 'exact' | 'pair' }
  | { t: 'move'; seat: Seat; boat: number; from: number; to: number }       // progress values
  | { t: 'bump'; seat: Seat; boat: number; at: number }                     // seat = bumper; boat, at = the victim's
  | { t: 'home'; seat: Seat; boat: number; count: number };                 // count = boats now home

export interface RaceState {
  rules: RaceRules;
  turn: Seat;
  die: number | null;                    // a rolled value waiting for a move
  sixes: number;                         // sixes in a row this turn: 0, 1 or 2
  pos: [number[], number[]];             // progress by seat and boat
  cur: [SeedCursor, SeedCursor];         // one dice stream per seat
  calm: [number, number];                // quiet rolls in a row, see 4.6
  bumped: [number[], number[]];          // how often each boat was sent back
  late: [number, number];                // late bumps made by each seat (4.11)
  over: { winner: Seat } | null;
}
```

`setup(rules, seed, { firstSeat })`: all boats at −1, `turn = firstSeat`, `die = null`, `sixes = 0`,
`cur = [fork(seed,'seat0'), fork(seed,'seat1')]`, `calm = [2, 2]`, zero counters. The separate streams mean nothing one
partner does can change what the other will roll. The state is under 1 KB of JSON.

`toMove(s)` = `null` when over, else `turn`. `reveals(s, m)` = `m.t === 'roll'`.
`scores(s)` = boats home by seat. `outcome` = `{ kind: 'win', winner, reason: 'home', margin }` with `margin` = the
loser's boats that are not home. There are no draws.

### 4.4 Where a boat may go

`landing(s, seat, boat, die)` returns `{ to, bump: number | null }`, or a reason why not:

1. A boat at home cannot move (`home`).
2. A docked boat needs a launching number: 6, or 5 and 6 with that house rule. Otherwise `dock`. It lands on
   progress 0; the number is spent on launching and moves nothing further.
3. Otherwise `to = progress + die`. If `to > 35`, it is refused (`exact`): the island needs an exact roll.
4. If `to` is on the shore and the square is **not** one of the six safe squares, look at the partner's boats there:
   none, fine; one, it is bumped; two or more, refused (`pair`).
5. Channel and island squares are private, so nothing can block or bump there.

Settled edge cases:

- **Safe squares are shared.** Any number of boats of either colour may stand there. Nobody is bumped, and a pair
  there blocks nobody. Launching can therefore never be blocked, and the partner's launch square is safe for me too.
- **Passing is always free.** A pair stops a landing, not a passing boat.
- **My own boats never block me.** Two or three may share any square, and on open water they protect each other.
- **A bumped boat** goes to progress −1 and needs a new launching number.
- **Moving is compulsory** if any move is legal, even an unwelcome one.
- **No bonus roll** for a bump or for reaching the island. Only a six rolls again.

### 4.5 `legalMoves` and `apply`

`legalMoves(s, seat)`: `[]` if over or not `seat`'s turn; `[{t:'roll'}]` while `die === null`; otherwise one move per
boat with a legal landing, **keeping only the lowest-numbered boat of those standing at the same progress**. Two docked
boats are one option, not two. `apply` still accepts either of them. `forced` compares by `legalMoves`.

`apply(s, {t:'roll'}, seat)`:

1. Throw `IllegalMoveError` if over, not this seat's turn, or a die is waiting.
2. Update `calm[seat]`: if this roll is quiet by 4.6 **and** `calm[seat] < 2`, add 1; otherwise set 0.
3. `[[d], cur] = rollDice(cur[seat], 1)`. Emit `roll`. If `d === 6`, `sixes += 1`; else `sixes = 0`.
4. If `sixes === 3`: emit `three`, end the turn. The six is not played. Moves already made this turn stand.
5. If no boat has a legal landing: emit `stuck`. On a six, stay on turn with `die = null`, keeping `sixes`. Otherwise
   end the turn. **There is never a Pass button.**
6. Otherwise `die = d` and wait for a move.

`stuck.why`: `dock` if every unfinished boat is docked; else `pair` if any boat was refused by a pair; else `exact`.

`apply(s, {t:'move', boat}, seat)`:

1. Throw if over, not this seat's turn, no die waiting, or the landing is refused.
2. Move the boat; emit `move`.
3. On a bump: set the victim to −1, add 1 to its `bumped`; if its progress was 24 or more, add 1 to `late[seat]`; emit
   `bump`.
4. If the boat is at 35, emit `home`.
5. If all of this seat's boats are at 35: set `over` and `die = null`, and stop. **The match ends at once, even on a
   six.**
6. If the die was 6: `die = null`, same seat rolls again. Otherwise end the turn.

"End the turn" = `die = null`, `sixes = 0`, `turn = other seat`.

### 4.6 What the table plays for you

`forced(s, seat)` returns:

- **The only move**, when a die is waiting and `legalMoves` has exactly one entry.
- **The roll itself**, when the roll is *quiet* and `calm[seat] < 2`.
- `null` otherwise.

A roll is **quiet** when, for every face from 1 to 6, there is at most one legal move, and that move neither bumps nor
reaches the island. In words: no result could give you a decision or a big moment. It is quiet to sit with every boat
docked, or to cruise a last boat through empty water. It is not quiet when a bump is within reach, when your last boat
is six or fewer from the island, or when a six would let you pick between launching and sailing.

`calm` keeps people in their own game. It starts at 2, so **the first roll of the match is always yours to press**,
and after two quiet rolls in a row the third is yours too. Without this limit about 4 % of matches ended with one
partner having pressed almost nothing **(checked)**.

Effect on a two-boat match **(checked)**:

| Per match | Mean | 10th to 90th percentile |
|---|---|---|
| Commits, automatic ones included | 107 | 80–136 |
| Rolls | 63 | 46–82 |
| Rolls the table made | 14 | 6–23 |
| Real choices, both players | 19 | 8–29 |
| Visits, both players, with quiet rolls played | 34 | 22–47 |
| Visits if every roll were by hand | 52 | 37–70 |

A member who turns off "Play forced moves for me" in Comfort rolls and moves everything by hand. That is supported
and needs no code here.

### 4.7 Balance

- The first player wins 50 % of matches **(checked)**, so loser-starts is only a courtesy and there is no Head Start.
- Bumps are rarer than people expect with two boats: 0.9 a match, and 44 % of matches have none **(checked)**. So
  a bump gets the biggest animation in the game, and the house rules in 4.10 exist to raise the number.
- Moving the four kelp squares elsewhere barely changes this (45 to 47 % across eight layouts, **checked**), so they sit
  on the corners, where they are easiest to see.

### 4.8 Lines

`describe(e, names)` (also used by the log and screen readers):

| Event | Line |
|---|---|
| `roll` | the dice kit's `describeRoll` |
| `three` | "Three sixes in a row. The turn drifts to Robin." |
| `stuck` dock | "No launch for Sam this time." (on a die that cannot launch) |
| `stuck` exact | "Sam needs an exact roll, and 5 is too many." |
| `stuck` pair | "Robin's pair is in the way of a 4." |
| `move` from the dock | "Sam launched a boat." |
| `move` on the shore | "Sam sailed 4." |
| `move` into the channel | "Sam turned into the channel." |
| `bump` | "Sam bumped Robin's boat back to the dock." |
| `home` | "Sam's boat reached the island. 1 of 2 home." |

`explainIllegal(s, attempt, seat)`; `attempt` is `{ t: 'move', boat }` or `{ t: 'square', cell }`:

| Reason | Line |
|---|---|
| no die waiting | "Roll first, then pick a boat." |
| `dock` | "Boats leave the dock on a 6." (or "on a 5 or 6") |
| `exact` | "That boat needs exactly 2 to land, or less to edge closer." At progress 34: "That boat needs exactly 1." |
| `pair` | "Two boats side by side can't be bumped, so that square is taken." |
| `home` | "That one's already home, feet up." |
| any other square | "Tap a glowing boat, or the square it can reach." |
| legal attempt | `null` |

### 4.9 The Tide (`bot.ts`)

`ruleBased` with a scored list. It is asked only when there are two or more moves.

```ts
/** Expected cost of standing at progress p. */
function risk(s, seat, p, pairedUp) {
  if (p < 0 || p >= s.rules.loop || pairedUp || isSafe(s.rules, square(s.rules, seat, p))) return 0;
  const faces = [1,2,3,4,5,6].filter((d) => someLaunchedPartnerBoatOnShoreLandsOn(s, seat, p, d)).length;
  return faces * (12 + p) * 0.5;
}

score(move) =
    (bumps            ? 150 + 3 * victimProgress : 0)      // bump
  + (reaches island   ? 130 : 0)                           // reach home
  + risk(at the old square) - risk(at the new square)      // escape danger, avoid new danger
  - (leaves one mate alone on open water ? risk(of that mate) : 0)
  + (launches         ? 90 : 0)                            // launch
  + (enters channel   ? 40 : 0)
  + (stays on shore   ? newProgress / 2 : 0);              // advance the leader
```

`pairedUp` = another boat of the same seat stands at that progress. Levels use the bot kit's `DEFAULT_LEVELS` with
`thinkMs` from 350 to 650 at every level. `disclosures: ['The Tide never knows the next roll.']`.

Because the game is mostly luck, levels differ gently: against a player who picks at random, Ripple wins about 56 %,
Swell 57 % and Surge 60 %; Surge beats Ripple 55 % of the time **(checked with an approximation of the kit's noise)**.
The level cards must not promise more. Suggested line in the rules sheet: "Even Surge can't argue with a die."

### 4.10 Our Rules and presets

| Key | Kind | Options | Help |
|---|---|---|---|
| `boats` | choice | 2 (default) "Two each" · 3 "Three each" | "Three boats each: busier water, more bumps, a longer game." |
| `launch` | choice | '6' (default) "Only a 6" · '5-6' "A 5 or a 6" | "Get off the dock sooner. Only a 6 rolls again." |

Only the preset `classic` ships: `{ id: 'classic', title: 'Classic', kind: 'classic', rules: CLASSIC, blurb: 'Two boats
each, one lap of the lagoon.' }`.

| Rules | Mean bumps | Matches with no bump | Real choices | Visits, median |
|---|---|---|---|---|
| Classic | 0.9 | 44 % | 19 | 34 |
| 5 or 6 launches | 1.2 | 33 % | 28 | 37 |
| Three boats | 2.2 | 14 % | 41 | 58 |
| Both | 3.6 | 7 % | 60 | 66 |

All **(checked)**. The new-match sheet should show the help text, not these numbers.

### 4.11 Feats

Returned in this order. Core appends the first one with `feed: true` to the feed line.

| id | Condition | Line | Seat | Feed | How often (checked) |
|---|---|---|---|---|---|
| `doorstep` | `late[seat] ≥ 1`: bumped a boat at progress 24–31 | "Bumped a boat on its last quarter lap" | the bumper, winner first | yes | 14 % |
| `comeback` | the winner's boats were bumped twice or more | "Bumped twice, still home first" (or "Bumped 3 times…") | winner | yes | 3 % |
| `dry-sails` | the winner was never bumped and bumped at least once | "Gave a bump, never took one" | winner | no | 33 % |
| `photo-finish` | the loser needed 3 or fewer steps in total | "It came down to a few squares" | none | no | 29 % |

The brief asked for "a win with a token never bumped". On its own that is true of 77 % of wins **(checked)**, so it
would be noise; `dry-sails` adds the second half of the condition.

### 4.12 Bounds

| Thing | Value |
|---|---|
| `maxCommits` for `fuzzSelfPlay` | 600 for every v1 rule set (longest seen: 253 Classic, 342 with both house rules, **checked**) |
| Shortest Classic match seen | 45 commits (checked) |
| Automatic steps per write | 8, core's limit. If a chain is longer, the seat's own phone continues it on opening. |
| Length, live | about 8 to 12 minutes (estimate) |

---

## 5. Data model

This module defines **no collections**. Core owns every document:

| Data | Where | Visibility | Notes |
|---|---|---|---|
| Match, with `RaceState` inside | core's match documents | both partners | compare-and-set on every commit |
| Turn history (`r`, `m0`…) | core's turn documents | both | feeds the log, the luck report and Fair Shake |
| Solo practice | core's private solo document for `table-race` | me only | works offline |
| House rules | core's Our Rules | both | keys `boats`, `launch` |
| Results and honour table | core's result records | both | feat ids included |
| Which hints I have seen, comfort | core's comfort | me | |

`game.id = 'table-race'`, `version = 1`. Bump the version if progress numbering, kelp positions, draw order or the
quiet-roll rule ever changes: an old match must replay exactly.

---

## 6. Content needed

All text lives in `content.ts`. Tone: warm, dry, short. No gambling words, no "you lost", no hurry.

### 6.1 Rules pages (final copy, five pages)

| # | Title | Body | Demo |
|---|---|---|---|
| 1 | Out of the dock | "Roll a 6 to launch a boat onto your launch square. A 6 also gives you another roll. Three 6s in a row and the turn drifts to your partner." | die shows 6, boat launches |
| 2 | One lap | "Each roll moves one boat that many squares, clockwise. If you can move, you must. If only one boat can, the table moves it for you." | boat hops 4 |
| 3 | Bumps and pairs | "Land on a lone boat and it goes back to its dock. Two boats of one colour on a square are a pair: they can be passed, but not landed on." | a bump, then a refused landing |
| 4 | Safe water | "Kelp corners and both launch squares are safe. Boats share them and nobody gets bumped." | two colours on one kelp square |
| 5 | The island | "After a full lap, turn up your channel. You need the exact number to land. First to bring every boat home wins." | needs 2, rolls 3, then 2 |

Page 1 and page 5 must reflect the active rules ("a 5 or a 6"). The Fair Shake and Tide lines come from the kits.

### 6.2 Line banks

| Bank | Count | Used | Examples |
|---|---|---|---|
| `bump` | 10 | floating text at a bump, chosen by `commit mod 10` | "Splash!" · "Back you go" · "Mind the wake" · "Nothing personal, love" |
| `launch` | 6 | small float text on a launch | "Off we go" · "Sails up" · "Anchors, etc." |
| `nearly` | 8 | under the die on `stuck` by `exact` | "So close" · "The island waves" · "One day" |
| `home` | 6 | float text on arrival | "Dry land!" · "Kettle's on" · "Snug" |
| `result` | 8 | sub-line on the result card, no blame | "The die picked a favourite. It does that." · "Both fleets are drying off." |

The same commit must pick the same line on both phones, so choose from the commit number and never at random. Lines
in `bump` have to be kind when read by the partner whose boat was hit.

### 6.3 Art

One paper boat drawn in SVG inside a 100-unit box: hull, fold line, sail. Seat 0 has a **triangular, striped** sail;
seat 1 a **round-topped, dotted** one, tinted by the member's piece style. Boats 1, 2 and 3 carry one, two or three
short bars on the hull. A docked boat is drawn with its sail folded. Plus the underlay in 3.2.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

The module calls no platform service. Core pays, notifies and posts, once per match.

| Event | Shells, each | Pearls | Bond XP |
|---|---|---|---|
| Partner match finished, whoever won | 8 | none | 10 |
| First finished partner match of this game | 10 | 1 | 20 |
| Solo match finished | 1, at most 5 a day across the table | none | none |

- **Commit floor.** The catalog asks for 8 hand-made commits by each partner, and automatic steps do not count. In
  about 2 % of finished Classic matches somebody stays under 8 **(checked)**, because they hardly ever got off the dock.
  Paying nothing then would sting, so we ask core to set `minCommitsEach` for `race` to **4** (none of 4,000 matches
  fell below it, **checked**). The module works with either.
- **Catalog twist.** Core should not list `four-tokens` until it ships.
- **Notifications.** One "your turn" per seat flip that remains after automatic steps. Core writes the
  text: "Your turn in Lagoon Lap", "Sam made a move · 1 – 0". Bumps are told in Catch-up. No reminder is ever sent.
- **Feed.** One line per finished partner match: "finished Lagoon Lap — this one goes to Robin, 2 – 1 · Bumped a boat
  on its last quarter lap". Never for solo or for a single bump.
- **Stats.** Core's defaults: played, wins, by who started, honour table (Driftwood Crown). From this module: score lines
  and feat ids.
- **Score lines** on the result card: "Boats home" (2 – 1), "Bumps given" (1 – 0), "Squares to go" (0 – 4; a docked boat
  counts 36).
- **Luck panel:** `luckReport(collectRolls(turns), { names })`, which includes the "Sixes rolled" line. It must cover
  automatic rolls too.

---

## 8. Juice and delight

| Moment | Motion | Sound | Haptic |
|---|---|---|---|
| Roll | dice kit tumble, 620 ms, on the water at the roller's spot | kit | kit |
| A six | small ring of ripples around the die; Roll button re-lights with a soft pulse | `sfx.play('coin', { pitch: 1.1 })` | light |
| Launch | sail unfolds, 180 ms, then one hop with a splash ring | `splash` | medium |
| Sail | `hop` per square with rising pitch; above 4 squares use speed ×1.4 so no move exceeds 1.1 s | board kit | light on landing |
| Pass a pair | the pair bobs as the boat goes by | none | none |
| **Bump** | hop lands, 90 ms hold, the victim spins once and drifts in an arc over the water to its berth, 650 ms, sail folding on the way; float text | `splash`, then `whoosh` pitched down | heavy for the mover, medium for the other phone |
| Kelp landing | fronds sway once | `tick`, quiet | none |
| Into the channel | chevrons light in order | `slide` | light |
| Stuck by `exact` | the boat leans toward the island and settles back, 240 ms | `tick` pitched down | light |
| Three sixes | the die sinks with bubbles | `fail`, volume 0.4 | light |
| Boat home | boat slides onto the sand; the reeds wave | `success` | success |
| Win | winner's boats bob in a row on the island, on both phones; then the shell's result card celebrates | none of ours | none of ours |

- **Quiet rolls** play at double speed with a short die tumble, so a chain feels like a drum roll and not a delay. The
  notice for them is "The table rolled for you: 2, then 5." It is our own line under the board and appears at most once
  per visit.
- **Small touches.** Boats bob by 2 px while idle, out of phase. Leave the match open for 20 seconds and an otter's
  nose surfaces between the dice, once per visit. When both partners' boats share a kelp square, they lean together.
- **The end belongs to the shell.** It owns the result card, its confetti and its sounds on both phones (Shell §2.4 and its
  celebration rules). This module calls no `celebrate` or `win` at the end; our `result` lines go on the card.

---

## 9. Accessibility and settings

- **Never colour alone.** Sides differ by sail shape and pattern. Safe squares have a kelp or pennant drawing, marks are
  the board kit's shape-distinct set, and channel squares carry chevrons.
- **Targets.** Shore squares are 36 px at 360 px wide, above the kit's 36 px confirm limit. Every decision also has a
  56 px chip, so no one needs to hit a square.
- **Screen reader.** `describeCell` returns for example "Square 12, open water, Robin's boat", "Kelp, safe, your
  boat and Robin's boat" or "Your dock, 1 boat". Squares are numbered from the reader's own launch square, 1 to 32.
  Chips read in full: "Boat 2, sail 4, bumps Robin's boat". The settled die and every `describe` line go to one polite
  live region.
- **Keyboard.** Roll and chips are buttons in tab order; the board uses the kit's arrow navigation.
- **Reduced motion.** Hops become a 150 ms cross-fade from start to end, the bump a fade out and in, idle bobbing and
  the otter's nose are off, and the kit's die does not tumble.
- **Animation speed** from Comfort applies to everything, including "off".
- **Numerals on dice** and dice skins come from the dice kit; piece style and board theme from `BOARD_LOOKS`.
- **Both themes.** Water, sand and fronds use semantic tokens or board-theme inks, with 3:1 contrast against boats.
- **Learner lines** come from `def.coach(view, me)`, and the shell shows them in its caption strip. For a choice: "Kelp keeps that one safe", "That leaves your
  boat 3 squares ahead of Robin's". Facts only; it never says which move is best.

---

## 10. Acceptance checklist

1. The feature opens at `/f/table-race`, listed as Lagoon Lap, with lobby, partner and solo entries.
2. A new Classic match shows two docked boats each. Each partner sees their own dock at the bottom left.
3. The first roll of the match is never made by the table. It needs a press by the partner who starts.
4. Both phones show the same die value for every roll, and reloading right after a roll shows the same value.
5. A docked boat launches only on a 6 (or 5 and 6 under that house rule), and any 6 leaves the same partner on turn.
6. A third 6 in a row moves nothing and passes the turn; the moves from the first two stay.
7. Landing on a lone enemy boat on open water sends it to its dock on both phones. On kelp or either launch square both
   boats stay.
8. A square holding an enemy pair cannot be landed on, can be passed, and shows the reason when tapped.
9. A boat 2 from the island lands on a 2, can move on a 1, and cannot move on 3 to 6.
10. When exactly one move is legal it is played without a tap and a notice says so. When none is legal the turn passes with a
    one-line reason and no Pass button.
11. With both of Robin's boats docked, Sam's move also plays Robin's quiet roll in the same write. After two quiet rolls
    in a row the next one waits for Robin, who gets one notification for it.
12. No roll that could bump, reach the island or offer a choice is ever made by the table.
13. With "Play forced moves for me" off, that member presses every one of their rolls and moves.
14. A choice can be made by tapping the boat, its destination or its chip. Async shows a ghost and Play; live commits at
    once.
15. **Two phones.** A and B start a match. The starter rolls, and B's phone shows the same die and boat positions
    within 2 seconds. They play at least 12 commits, alternating as the state demands. B closes the app, A acts until it
    is B's turn, and B re-opens to a Catch-up of everything missed, then an active Roll button.
16. Solo against each Tide level can be finished with the network off.
17. The match ends the moment the last boat lands, including on a 6. Both phones get the result card with three score
    lines, a luck panel that counts every roll, and a Fair Shake check that passes.
18. Our Rules offers boats and launch number; a three-boat match draws three berths per dock and finishes correctly.
19. At 360 × 640 the board, status line and action row fit without scrolling, in both themes, with no horizontal scroll.
20. With reduced motion on, no boat hops and no die tumbles, and every event still gets its text line.

---

## 11. Build notes

### 11.1 Size and files

About 900 lines plus 330 of tests. One engineer, one focused session, assuming the five kits exist.

```
src/features/table-race/
  feature.ts        manifest: id, title 'Lagoon Lap', tagline 'Roll, launch, bump, get home first.', icon '⛵',
                    keywords race dice boats lap, shelf 'board', models versus/async-turns/realtime,
                    minutes [10, 20], soloPlay 'full', offlineSolo true, needsPartner false              ~25
  App.tsx           <TableGameScreen def={def} />                                                         ~6
  def.ts            wiring: rule specs, preset, pages, bot, scoreLines, feats, luck, layout               ~80
  rules.ts          the pure engine and featsOf; no React, no board kit (it runs in the worker)          ~230
  geometry.ts       cells, cellFor, flip-safe positions                                                   ~70
  View.tsx          board, dice, status line, action row, playback                                      ~260
  art.tsx           Boat, LagoonUnderlay, demo boards                                                    ~130
  bot.ts            risk, score, botSpec                                                                  ~60
  bot.worker.ts     serveBot(botSpec)                                                                      ~3
  content.ts        every string                                                                        ~110
  rules.test.ts · geometry.test.ts · bot.test.ts                                                        ~330
  e2e.play.mjs      two-phone scenario                                                                    ~90
  README.md
```

`layout: { flipForSeat1: true, multiStep: false, cellPx: 36.4, primaryLabel: 'Play', minViewPx: 424, ownSounds: true }`.
`cellPx` must stay at 36 or more, or the shell previews every move in live and solo play too.
`bot: { connect, levels: ['ripple', 'swell', 'surge'], card: (l) => levelCard(botSpec, l), lines: TIDE_LINES }`; `comfort: { looks:
BOARD_LOOKS, extra: DiceSkinPicker }`; `luck: (turns, _final, names) => luckReport(collectRolls(turns), { names })`; `coach`.

Build order: `rules.ts` with tests, `geometry.ts`, `View.tsx` in solo, `bot.ts`, playback and Catch-up, art and
sound, two-phone script.

### 11.2 Drawing several boats on one square

The kit offsets stacked tokens by a few units, which hides who is there. Through `renderToken`, draw boats on a shared
square at 72 % size. One side only: spread them horizontally by 28 units. Both sides: seat 0 moves 22 units left and seat 1 22
units right (mirrored when flipped), each side then stacking by 12 units. On the island and in the dock boats use fixed berths.

### 11.3 Tests: golden vectors

All **(checked)** against the reference implementation, seat 0 to move, positions as progress, Classic rules.

| # | Position `[[seat 0], [seat 1]]` | Die | Expected |
|---|---|---|---|
| G1 exact | `[[33,30],[-1,-1]]` | 2 | boat 0 → 35 (home); boat 1 → 32 |
| G2 too many | same | 3 | only boat 1 → 33; boat 0 refused `exact` |
| G3 bump | `[[4,-1],[22,-1]]` | 2 | boat 0 → 6 (square 6), bumps seat 1's boat 0 |
| G4 pair blocks | `[[4,-1],[22,22]]` | 2 | no legal move, `stuck` why `pair` |
| G5 passing a pair | same | 3 | boat 0 → 7, no bump |
| G6 kelp | `[[1,-1],[19,-1]]` | 2 | boat 0 → 3, no bump |
| G7 pair on kelp | `[[1,-1],[19,19]]` | 2 | boat 0 → 3, allowed, no bump |
| G8 crowded launch | `[[-1,-1],[16,16]]` | 6 | one legal move, a launch, no bump |
| G9 same square | `[[7,7],[-1,-1]]` | 4 | one legal move (boat 0 → 11) |
| G10 turning in | `[[30,-1],[-1,-1]]` | 4 | boat 0 → 34 |
| G11 their launch | `[[14,-1],[0,-1]]` | 2 | boat 0 → 16, no bump |

Quiet rolls for seat 0: `[[-1,-1],[-1,-1]]` yes · `[[35,10],[-1,-1]]` yes · `[[35,28],[-1,-1]]` yes ·
`[[35,29],[-1,-1]]` no (a 6 lands) · `[[35,10],[30,-1]]` no (a 4 bumps) · `[[5,-1],[-1,-1]]` no (a 6 is a choice).

**Stream.** `setup(CLASSIC, { seed: 'otter', n: 0 }, { firstSeat: 0 })`, always playing the first legal move:

| Commits | Moves | Result |
|---|---|---|
| 1–4 | `r m0 r m0` | seat 0 rolls 6, launches, rolls 3, sails to 3. The turn flips. `calm` is `[0, 2]` |
| 5 | `r` | seat 1 rolls 3: `stuck` `dock`. By hand: `forced` was `null` |
| 6–7 | `r m0` | seat 0 rolls 4, sails to 7 |
| 8 | `r` | seat 1 rolls 1: stuck. `forced` returned this roll; `calm` is `[0, 1]` |
| 9–14 | `r m0 r m0 r m0` | seat 0 rolls 6, 6, 3 and sails to 13, 19, 22 |
| whole match | | seat 0 wins at commit 106, positions `[[35,35],[35,31]]`, no bumps, cursors at 31 and 29 |

**Three sixes.** Seed `three-62`, seat 0 first: `r m0 r m0 r` rolls 6, 6, 6. After commit 5 the events are `roll`,
`three`; the boat stays at 6; it is seat 1's turn; `sixes` is 0.

Further tests:

- A 6 with no legal move keeps the turn, keeps `sixes`, and offers a new roll.
- The final landing on a 6 ends the match with `toMove === null`.
- `late` counts a victim at 24 and at 31 and not at 23.
- `forced` is always a member of `legalMoves`; it is never a roll when `calm[seat] ≥ 2`, on the first roll of either
  seat, or when some face could bump, land or give two options (compare with a brute-force check on 500 positions).
- `encode`/`decode` round trip; `decode('x')` throws; `apply` works on a deep-frozen state; every `describe` and
  `explainIllegal` row is non-empty in both launch settings.
- Feats: one crafted final state per row of 4.11, plus a plain win that returns none.
- Geometry: 32 shore cells; cell q+16 is cell q rotated by 180°; hit boxes do not overlap; `cellFor` covers −1 to 35.
- Bot: takes a bump over a plain sail; lands over a plain sail; launches rather than sailing into danger; always legal
  over 300 random positions per level.
- `fuzzSelfPlay` with 300 games for each of the four rule sets, `maxCommits: 600`. Invariant: every progress is −1 to
  35; no open-water square holds boats of both sides; `sixes ≤ 2`; `over` if and only if one seat is all home.

### 11.4 `e2e.play.mjs`

Seeds are random, so the script reacts to what it sees instead of expecting fixed rolls. Give boats
`data-boat="<seat>.<boat>"` and `data-progress`, the die `data-die`, chips `data-chip="<boat>"`.

1. A creates a Classic partner match; both open it. Screenshot `new-match`.
2. Loop up to 60 times: on whichever page has an enabled Roll or chips, press it (plus Play if shown); wait until both
   pages show the same set of `data-progress` values. Stop after 12 commits with a boat afloat. Screenshot `afloat`.
3. Close B. Let A act until A has no control. Re-open B, expect Catch-up, then an enabled control. Screenshot `catch-up`.
4. On A start solo at Ripple, roll three times, expect the Tide to have rolled. Screenshot `solo`.

### 11.5 Kit assumptions and fallbacks

| Assumption | If it does not hold |
|---|---|
| Core applies `forced` for both seats in one write, up to 8, and leaves those steps out of the commit floor (true in the current core kit) | The game stays correct; only the number of visits rises |
| `<Board>` accepts a hand-built geometry of kind `track` with `square` cells and rectangular hit boxes | Use kind `cells` |
| `renderToken` may draw outside the 100-unit box when offsetting | Shrink boats to 60 % on shared squares |
| `hop` with `via` accepts the full list of cells | Chain one `hop` per square |
| The shell shows each commit as its own playback batch | `run` already loops over whatever events it gets |
| A direct `propose` for the roll bypasses preview | Show the roll through the shell's bar action |

### 11.6 Risks

- **Quiet rolls feeling like a stolen turn.** The rule is conservative, the first roll is always yours, and Comfort
  turns it off. If the couple still dislikes it, set `CALM_MAX` to 1 before changing anything else (with a version bump).
- **Waiting for a six.** This is the known sore spot of the whole family. The house rule for 5 or 6 is the answer, so the
  new-match sheet should make it easy to find.
- **Long playback.** A Catch-up can hold eight commits. Keep the double speed for quiet rolls and the cap on hop time.
- **Look-alikes.** Do not draw a cross-shaped board, four coloured corners, a dome over the die, or pawn-shaped
  pieces. Do not use any commercial race-game name in text, code or keywords.

### 11.7 v1 and later

**v1:** Classic two-boat match on the 32-square shore; every rule in section 4; automatic play of forced turns and quiet
rolls; partner mode async and live; solo at three levels offline; both house rules; Catch-up; luck panel and Fair Shake;
four feats; rules pages; all tests above; the two-phone script.

**Later, in this order:**

1. One-phone mode, when the kits enable it. The far player's status line and chips rotate by 180°.
2. The `four-tokens` preset, "Four boats, long lap": 52 squares, channels of 5, launch squares 26 apart, home at 57.
   A square ring on a 13 × 13 lattice has 48 squares; one inward notch of depth 1 on each of the two sides without a
   channel adds 2 each and gives 52. Squares are then about 25 px, so the shell always previews and the chips carry the
   interaction. In a trial it took about 370 commits and over 120 visits, so offer it as a date-night game for two
   people in one room, not as an async match.
3. A short "voyage" strip on the result card: both fleets' total progress over time, drawn from the turn history.
4. Seasonal sail patterns through the comfort looks.

**Never:** clocks, a hidden thumb on the die, paid or wagered rolls, or a bot that peeks at the next roll.

---

## Changes

After the first version, 26 December:

- Hint display added (3.3); learner lines go through `def.coach` (9).
- `layout`: `minViewPx: 424` and `ownSounds`; bot, comfort, luck and coach wiring spelled out (11.1).
- No `celebrate` or `win` sound at the end of a match: the shell owns that (8).
- Notification text is core's (7). The board geometry stays hand-built (3.2).
