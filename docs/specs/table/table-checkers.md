# Checkers — `table-checkers`

Kind: feature · Size: M · Priority: 1 · Depends on: `table-core-kit`, `table-shell-kit`, `table-bot-kit`,
`table-board-kit`
Route: `/f/table-checkers` · Folder: `src/features/table-checkers/` · Domain overview:
`docs/specs/table/_overview.md` (cited as **Overview §n**) · Reference module: `table-four-in-a-row.md`
(cited as **Four §n**; copy its file layout and wiring).

If this file and a kit spec disagree about a kit's API, the kit wins. If they disagree about the rules of checkers,
this file wins. Sample names: Sam holds seat 0, Robin holds seat 1.

---

## 1. Summary and fantasy

Twelve sea-glass pieces a side on a weathered plank board. They only creep forward, one square at a time, until
somebody leaves a gap. Then a piece goes up, over, lands, and if there is another gap, goes again. Reach the far side
and your piece gets a crown and may finally turn round.

It suits two because the rule that makes checkers sharp is also the rule that makes it funny: **if you can jump, you
must**. You can hand your partner a piece on purpose, watch them be obliged to take it, and then jump three. The game
explains itself as you play, so nobody has to be the one who "knows the rules".

---

## 2. Modes and two-player model

Versus, turn-based, perfect information. Nothing is hidden and nothing is random inside a match.

| Mode (`TableMode`) | Seats | v1 | When the partner is away |
|---|---|---|---|
| `partner` | Sam vs Robin, two phones | yes | Async turns: move, leave, partner gets one "your turn". Live behaviour switches on by itself while both have the match open. |
| `solo` | me vs the Tide | yes | Fully offline, three levels, never posted to the feed. |
| `team` (Us vs the Tide) | the couple shares a side and alternates | later, when core and shell enable it | Wait for your partner's alternate move like any async turn; the Tide replies at once. |
| `tabletop` (one phone) | Sam vs Robin on one device | later, when core and shell enable it | Not applicable. |

Rules common to all modes:

- **One commit is one whole move**, including every landing of a multi-jump. A half-finished chain is never stored,
  never sent and never seen by the partner.
- **Who starts:** core's default `'loser-starts'`. **The seat that starts is dark** for that match (4.2). Seats belong
  to members and never change; tone does.
- **Each partner sees their own side at the bottom.** The board is flipped for seat 1.
- **No clocks.** A match can go on the Back Shelf at any time.
- **One match, two tempos.** Core's `confirmPolicy` decides: apart, a finished path is previewed and needs **Play**;
  together or against the Tide it commits at once with the 3-second Undo chip.

What each partner sees in a partner match:

| Moment | The mover's phone | The other phone |
|---|---|---|
| Must jump | Rings breathe on every piece that has to jump. | Nothing yet. |
| Choosing | Tap a piece, see dots (steps) or broken rings (landings). In a branching chain, one tap per fork. | Nothing is sent while a chain is being built. |
| Path complete, apart | Ghost on the last landing, a line along the route, a warning tint under each piece that would go, **Play**. | If the match is open and core carries the considered move (`ghost`): a ghost on the last landing. Decoration only. |
| Commit | The piece hops, each captured piece leaves as it is passed. | Open: the same hops within about a second, with the mover's paw. Closed: one notification. |
| A compulsory reply (4.8) | The reply plays straight after my move, and it is my turn again. | Open: "Only one move there, so it's played for you." Closed: no notification; Catch-up shows both moves. |
| Coming back later | — | Catch-up plays every unseen commit in order, then the shell says "Your go". |
| End | Result card, same words on both phones. | Same. |

**Conflicts.** Only one seat can ever move, so a clash needs a double tap, two devices of one member, or an undo
crossing a reply. Core's compare-and-set on the match document settles it: the stale write is refused, the shell
retries or says the table moved on. This module writes no document itself.

**Offline.** The board stays readable. In a partner match the shell holds my finished move and sends it when the
connection returns, if the position has not changed. A partner who is offline simply finds the move waiting. Solo makes
no request of any kind.

---

## 3. Screens and flows

The lobby, new-match sheet, frame, turn bar, Catch-up, move log, result card, rules sheet and Comfort sheet are the
shell's. This module supplies their data (section 6) and one component, `View`.

### 3.1 Lobby and new-match sheet (shell)

- **New-match sheet, v1:** mode (Partner or Solo), the Classic preset, who starts, an optional friendly stake, and the
  level for Solo. No Our Rules toggles in v1. Later: two more presets and the Head Start row.
- **Empty, loading, unpaired and error states** are all the shell's. An unpaired member can play Solo straight away
  (`needsPartner: false`).

### 3.2 Match screen: the `View`

Purpose: see at a glance who can jump, choose a route, commit it.

```
  ┌───────────── shell header ─────────────┐
  │ Sam 3         turn bar         5 Robin │   shell: names, avatars, pieces captured as numerals
  ├────────────────────────────────────────┤
  │ (robin's tone) taken by Robin: ◍ 5     │   TakenRow, 28 px (ours)
  │  ┌──────────────────────────────────┐  │
  │  │  8 × 8 Board, 328 px wide        │  │   41 px squares at 360 px
  │  │  my side at the bottom           │  │
  │  └──────────────────────────────────┘  │
  │ taken by me: ◉ 3 ♛1      You're dark   │   TakenRow + status text, 28 px (ours)
  │  caption strip (shell)                 │
  │               [ Play ]                 │   shell, thumb zone
  └────────────────────────────────────────┘
```

Height: 328 + 2 × (28 + 4) = 392 px, inside the 436 px the shell leaves at 360 × 640. Pass `reserve={64}` to `Board`
and `minViewPx: 392` in the layout. With less room the Board shrinks; the rows do not.

**`Board`** (board kit): `squareGrid(8, 8, { checkered: true })` at module level, `piece="checker"`,
`flip={p.me === 1}`, `tones={view.first === 0 ? ['dark', 'light'] : ['light', 'dark']}`, `anim={anim}`,
`describeCell`, `label="Checkers board"`. One token per piece:
`{ id: 'p' + cell, cell, side, kind: 'checker', crowned }`, where `cell` is the kit's cell id (4.1).

**`TakenRow`.** Wraps the kit's `PieceRow`: the pieces this side has captured, men and crowned pieces counted
separately, each with a numeral. The top row belongs to the other side, the bottom row to me. In an empty row draw
only a faint baseline, no text. Pieces that would be captured by the current preview are not counted yet.

**Status text**, right end of the bottom row, first match wins:

| Condition | Text |
|---|---|
| a chain has stopped at a fork | "Pick the next landing" plus a text button **Start over** (hit area at least 44 × 44 px) |
| `p.proposed` is a jump | "Takes 1 piece" / "Takes {n} pieces" |
| `p.proposed` reaches the far row with a man | "Gets a crown" (jump text wins if both apply) |
| `view.quiet ≥ 60` and not over | "Level in {ceil((80 − quiet) / 2)} quiet moves each" |
| my turn, `capture: 'must'`, a jump exists | "A jump is a must" |
| otherwise | "You're dark" / "You're light" |

In `team` the last row reads "You two are dark"; in `tabletop`, "{name} is dark".

**Marks**

| What | Mark | When |
|---|---|---|
| Last move | `last-from` on the first square, `last-to` on the final one | `view.last` is set |
| Pieces that must jump | `forced` | my turn, interactive, capturing compulsory, a jump exists, nothing selected or proposed. **Not** tied to `hints`: it is a rule, not advice |
| Selected piece, dots, landing rings | from `useSelectMove` (`selected`, `legal`, `capture`) | a piece is selected |
| Route so far or proposed | one `Stroke` through the squares of the path | the path has 2 or more squares |
| Final or current landing | `ghost`, `side: me`, `token: { kind: 'checker', crowned }` (`crowned` also when it would be crowned) | same |
| Pieces that would be taken | `threat` | same |
| Partner's considered move | `ghost` on the last square of `p.ghost.path`, partner's side | `p.ghost && !p.proposed` |
| The Tide's suggestion | `hint` on the first and last squares of `p.hint.path` | `p.hint && !p.proposed` (solo, the shell's "What would the Tide do?") |

The real token stays on its starting square while a route is being built. Nothing moves until the commit animates.

### 3.3 Choosing a move

Local state: `chain: number[]`, squares visited so far, starting square first; `[]` when no route is being built.

Two pure helpers in `rules.ts` do the thinking:

- `nextLandings(legal, prefix)`: distinct next squares over all legal paths that start with `prefix`, ascending.
- `extendPath(legal, prefix)`: keeps adding a square while `nextLandings` has exactly one entry; returns
  `{ path, complete }`. `complete` is true when no legal path is longer than the result.

`useSelectMove` runs on kit cell ids, converted with `cellOf` / `squareOf`:

- `enabled: p.interactive`; `hints: p.hints`; `say: p.why`.
- `canSelect(c)`: some legal path starts on that square.
- `targets(from)`: `nextLandings(p.legal, chain.length ? chain : [from])`, `capture: true` for jumps.
- `locked`: the last square of `chain` when a fork is open, else null.
- `onMove(from, to)`: `r = extendPath(p.legal, [...(chain.length ? chain : [from]), to])`. If `r.complete`: clear
  `chain`, call `p.propose({ path: r.path })`. Otherwise `chain = r.path`, which stops at the fork, with one
  `haptics.tap()`.
- Drag works today (`BOARD_CAPS.drag`, squares are 41 px): pass `onDrag`, `onDragStart` and `canDrag` from
  `useSelectMove` to `Board`, with `canDrag` false while a fork is open or `p.comfort.drag` is off. Tap-tap is always
  enough.
- `why(c, from)`: the lines of 4.7, with `pulse` set to the pieces that must jump when that is the reason.

| Input | Result |
|---|---|
| Tap my movable piece | Selected; its targets show. |
| Tap a target | Route runs on by itself through every landing that offers no choice. Complete: proposed. Fork: stops and asks. |
| Tap another movable piece, no fork open | Selection switches. If a move was proposed, call `p.cancel()` first. |
| Tap the starting square while a fork is open, or **Start over** | `chain = []`. If the starting square is itself a legal landing (a crowned piece running in a circle), the tap is a landing; **Start over** still cancels. |
| Tap the ghost of a proposed move | `p.propose` with the same move; the shell treats it as Play. |
| Tap anything else | A why-not line, never a buzz. Selection and fork stay. |
| Tap when it is not my turn, or after the end | Pass it on through `why`; nothing changes on the board. |

`chain` and the selection are cleared when `p.view.ply`, `p.playing` or `p.me` changes, and when `p.proposed` goes from
set to null.

**Why the module does not set `multiStep`.** Only complete paths are ever proposed, so the shell can check them against
`session.legal` like any other move, and live play keeps instant commit with Undo.

### 3.4 Playing a commit

`usePlayEvents(p.playing, p.onPlayed, run)` with `useBoardAnimator(p.comfort.speed, { until: p.playing })`. During
playback `p.view` is still the position before the commit.

1. `step`: `{ t: 'move', token, to }`.
2. `jump`: for each landing `i`: `{ t: 'hop', token, to }` followed by
   `{ t: 'remove', cell: captured[i], with: true, delay: 120 }`. Default gap; use `gapMs: 0` for five landings or more,
   so the chain stays inside the shell's watchdog of 1,850 ms for one event.
3. `crown`: `{ t: 'promote', cell }`.
4. `end`: hold 250 ms (0 at speed `'off'`), so the last hop is seen before the result card.

`paw`: the mover's otter colours when the mover is my partner, `'tide'` for the Tide, `null` for my own move. A double
jump with a crown takes about 0.95 s at speed 1.

### 3.5 View states

| State | Shown |
|---|---|
| `playing` set | The kit's held scene; no selection, rings or ghosts. |
| Partner's or the Tide's turn | Board at rest, last move tinted. The shell says whose turn it is. |
| Over by the rules, by agreement or because someone called it | Final board, last move tinted, no `forced` rings. Read `session.outcome`, not `view.over`: an agreed or called ending leaves the engine state open. |
| Shelved, loading, missing, error | Shell screens. |

### 3.6 Flows

**A. Apart.** Sam opens New game, Partner, Start. Sam starts and is dark. Sam taps c3, sees two dots, taps d4, sees the
ghost, presses Play. Robin gets one notification, opens it later, watches the piece slide with Sam's paw on it, and has
the turn. Until Robin has looked, Sam may take it back.

**B. The trap.** Sam slides a piece next to Robin's. Robin has one legal move, a single jump. Sam sees it happen right
after the slide and is on the move again, with rings on the piece that can now jump three. Robin comes back to a very
clear Catch-up.

**C. A fork.** Robin taps a piece, then a landing; the route runs over one piece and stops: "Pick the next landing".
Two rings. Robin taps one, sees the whole line and "Takes 2 pieces", presses Play.

**D. Together on the sofa.** Same match, both open. Completing a route plays it at once; the other phone hops within
about a second.

**E. Solo.** Practise against the Tide at a chosen level, in flight mode if you like. Undo takes back my move and the
Tide's replies.

**F. After the end.** Result card, feats, Rematch. "Look at the board" returns to the final position.

---

## 4. Rules and mechanics

These are the English draughts rules. "Man" is an uncrowned piece and "king" a crowned one in code; on screen say
"piece" and "crowned piece".

### 4.1 Board, squares, names

Only the 32 dark squares are used, numbered **1 to 32** in state, moves and tests. Square 1 is on seat 0's home row.

```
q = floor((s − 1) / 4)              row counted from seat 0's home, 0..7
k = (s − 1) % 4
file = q even ? 2k + 1 : 2k
cellOf(s) = 63 − (8q + file)        cell id in the board kit's squareGrid(8, 8)
squareOf(cell) = the inverse, or null for a light square
name(s) = letter 'a' + (cell % 8), then 8 − floor(cell / 8)
```

| Square | 1 | 4 | 5 | 11 | 12 | 15 | 21 | 22 | 29 | 32 |
|---|---|---|---|---|---|---|---|---|---|---|
| Cell | 62 | 56 | 55 | 42 | 40 | 35 | 23 | 21 | 7 | 1 |
| Name | g1 | a1 | h2 | c3 | a3 | d4 | h6 | f6 | h8 | b8 |

- Seat 0 starts on squares 1–12 (rows q 0–2) and moves towards higher q. Its far row is 29–32.
- Seat 1 starts on 21–32 (q 5–7) and moves towards lower q. Its far row is 1–4.
- `NEAR[s][d]` and `FAR[s][d]` are tables built once, for the four diagonal directions in the order (+1, −1), (+1, +1),
  (−1, −1), (−1, +1) as (change in q, change in file). Off the board is null.
- People see letter names (move log, spoken labels). Numbers never appear on screen.

### 4.2 Setup and types

```ts
export type Sq = number;                                         // 1..32
export interface CkRules { capture: 'must' | 'may'; goal: 'win' | 'lose' }
export const CLASSIC: CkRules = { capture: 'must', goal: 'win' };
export interface CkMove { path: Sq[] }                           // start, then every landing; length ≥ 2

export interface CkState {
  rules: CkRules;
  first: Seat;                    // who started; this seat is drawn dark
  turn: Seat;                     // after the end: the seat that made the last move
  cells: string;                  // 32 characters, index s − 1: '.' empty, 'a'/'A' seat 0 man/king, 'b'/'B' seat 1
  ply: number;
  made: [number, number];
  quiet: number;                  // plies since the last capture or man move
  trail: string[];                // turn + cells after every ply since then, the position right after it included
  taken: [number, number];        // pieces captured BY each seat
  takenKings: [number, number];   // how many of those were kings
  crowned: [number, number];      // crownings by each seat
  best: [number, number];         // most pieces captured in one move
  low: [number, number];          // largest deficit in captured pieces each seat has been in
  last: { path: Sq[]; seat: Seat } | null;
  given?: { seat: Seat; count: 1 | 2 };                          // Head Start: who gave up men
  over: { kind: 'win'; winner: Seat; reason: 'cleared' | 'blocked' }
      | { kind: 'draw'; reason: 'repeat' | 'quiet' } | null;
}

export type CkEvent = TableEvent & (
  | { t: 'step'; seat: Seat; from: Sq; to: Sq }
  | { t: 'jump'; seat: Seat; path: Sq[]; took: { at: Sq; king: boolean }[] }
  | { t: 'crown'; seat: Seat; at: Sq }
  | { t: 'end'; seat: Seat; over: NonNullable<CkState['over']> });  // seat = who made the last move
```

`setup(rules, seed, ctx)`: `cells = 'aaaaaaaaaaaa........bbbbbbbbbbbb'`, `first = turn = ctx.firstSeat`, counters 0,
`trail = [turn + cells]`, `last = over = null`. The seed is not used. The JSON state is about 250 bytes at the start and
stays under 4 KB (81 trail entries of 33 characters is the worst case).

### 4.3 Moves

1. **Step.** A man moves one square diagonally forward onto an empty square. A king moves one square in any of the four
   diagonal directions. Kings never slide further.
2. **Jump.** A piece jumps over an adjacent enemy piece onto the empty square straight beyond it. Men jump forward only,
   kings in all four directions.
3. **Chain.** If the same piece can jump again from where it landed, it must, and may change direction. A move is
   complete only when no further jump exists.
4. **Captured pieces leave at once.** Each jumped piece is removed as the chain passes it, so it cannot be jumped twice.
   The jumper's starting square counts as empty from the first hop, so a king may land there again.
5. **Capturing is compulsory** (`capture: 'must'`): if any of my pieces can jump, only jumps are legal. I may choose
   freely which piece and which route. There is no duty to take the most.
6. **Crowning.** A man that lands on its far row becomes a king and **the move ends there**, even if a jump would be
   open to a king from that square. A king passing through that row carries on.

`legalMoves(s, seat)`: `[]` when over or not `seat`'s turn. Otherwise all complete jump paths, plus steps when no jump
exists or `capture` is `'may'`; jumps first. Order: starting square ascending, then depth-first in the direction order of
4.1. Two routes with the same start and end are two different moves (test C4).

A path identifies its captures without extra data: consecutive landings are two rows apart, and the square between them
is unique. `captureBetween(a, b)` returns it.

### 4.4 `apply(s, m, seat)`

Throw `IllegalMoveError(line)` with a sentence from 4.7 unless `m.path` equals the path of a legal move. Then:

1. Copy the state. Remove the piece from its start, remove every captured piece, put the piece on the last square,
   crowned if a man reached its far row.
2. Events: `step` or `jump`; then `crown` when it applies.
3. `ply + 1`, `made[seat] + 1`; update `taken`, `takenKings`, `crowned`, `best`; then for both seats
   `low[x] = max(low[x], taken[other] − taken[x])`; `last`.
4. `key = other + cells`. If a man moved or anything was captured: `quiet = 0`, `trail = [key]`. Otherwise
   `quiet + 1` and append `key`.
5. **End checks, in this order, for the other seat:** no pieces left → `cleared`; no legal move → `blocked`; `key` now
   appears three times in `trail` → draw `repeat`; `quiet = 80` → draw `quiet`.
6. For `cleared` and `blocked` the winner is `seat` when `goal` is `'win'`, the other seat when it is `'lose'`.
7. If over: append `end`, leave `turn` as it was. Otherwise `turn = other`.

The draw at 80 plies is 40 quiet moves by each player. It is this app's convention so that no match can drag on forever;
the rules page says so. Agreed draws and calling it are core's and never reach the engine.

### 4.5 `TableGame<CkState, CkMove, CkEvent, CkRules>`

| Member | Behaviour |
|---|---|
| `id`, `version` | `'table-checkers'`, `1` |
| `toMove(s)` | `null` when `over`, else `s.turn` |
| `outcome(s)` | null · `{ kind: 'win', winner, reason: 'every piece taken' \| 'nowhere to move', margin? }` · `{ kind: 'draw', reason: 'same position three times' \| 'forty quiet moves each' }`. `margin` = difference of `scores`, only when positive for the winner |
| `scores(s)` | `goal: 'win'`: `s.taken`. `goal: 'lose'`: `[taken[1], taken[0]]`, pieces each seat has got rid of |
| `forced(s, seat)` | 4.8 |
| `explainIllegal(s, attempt, seat)` | 4.7; null exactly when the attempt is a legal move |
| `describe(e, names)` | 4.7; never empty |
| `encode(m)` | squares joined by `-` for a step and `x` for a jump: `"11-15"`, `"16x23x30"` |
| `decode(t)` | split on `-` or `x`; throw on anything that is not 2 or more whole numbers from 1 to 32 |

No `viewFor`, `eventFor` or `reveals`: nothing is hidden.

Exported helpers for the View, the bot and the tests: `cellOf`, `squareOf`, `nameOf`, `captureBetween`,
`hasJump(cells, seat)`, `hasMove(cells, seat)` (both stop at the first hit), `movers(legal)`, `nextLandings`,
`extendPath`, `whyNot(s, seat, square, from)`, `position(spec, turn, rules?)` (tests and demos), `featsOf(final)`.

### 4.6 Length

Games of random legal moves are far shorter than careful ones. Measured on a throwaway reference engine:

| Play | Median plies | Longest |
|---|---|---|
| Random, Classic (2,000 games) | 57 | 217 |
| Random, Giveaway (2,000) | 55 | 214 |
| Random, Relaxed (2,000) | 232 | 479 |
| The Tide at Swell against itself (40) | 178 | 356 |

People agree draws or finish off endings much sooner than two bots do. `maxCommits` in tests: 400 for Classic and
Giveaway, 1,000 for Relaxed. The engine itself always ends, because men cannot move backwards and 80 quiet plies are a draw.

### 4.7 Lines of text

`whyNot(s, seat, square, from)`, first match wins. `from` is the selected square, or null.

| Condition | Line |
|---|---|
| match over | "This one's finished. The board is just for looking." |
| not this seat's turn | "Not your go yet." |
| a light square | "Everything happens on the dark squares." |
| a fork is open (`from` is mid-chain) | "This one isn't done jumping. Pick a ringed square." |
| partner's piece, nothing selected | "That one isn't yours to move." |
| my piece, a jump exists elsewhere, compulsory | "Captures are a must here. This one can't jump, the ringed one has to." (several: "one of the ringed ones has to") |
| my piece with no move | "That one is boxed in for now." |
| selected man, target behind it | "Only crowned pieces go backwards." |
| selected piece, its only moves are jumps | "It has a jump to make. Land on a ringed square." |
| selected piece, partner's piece adjacent, square beyond filled or off the board | "No room to land behind that one." |
| selected piece, target further than it can go | "One square at a time, unless it's jumping." |
| selected piece, anything else | "It can't get there from here." |
| nothing selected, empty dark square | "Pick a piece first." |

`explainIllegal` accepts a `CkMove` or a square. For a path that stops early: "It can jump again, so it has to." For a
path that carries on after crowning: "A new crown ends the turn." For a step while a jump is compulsory: "Captures are a
must here. One of yours has to jump." Otherwise the table, with `from = path[0]` and `square = path[1]`.

`describe`, with `names` in place of Sam and Robin:

| Event | Line |
|---|---|
| `step` | "Sam slides c3 to d4." |
| `jump`, one | "Sam jumps from f4 to d6 and takes a piece." (a king: "and takes a crowned piece") |
| `jump`, more | "Sam jumps {two…nine} in a row, f4 to d6 to f8." |
| `crown` | "Sam's piece gets its crown." |
| `end`, `cleared` | "Robin has no pieces left." |
| `end`, `blocked` | "Robin has nowhere to move." |
| `end`, `repeat` | "The same position, three times. Level." |
| `end`, `quiet` | "Forty quiet moves each. Level." |

### 4.8 `forced`: when the table plays a move for you

Core plays a compulsory move for members who have "Play forced moves for me" on. This saves a whole round trip when
partners play hours apart, and "you must take, then I jump three" is the heart of the game.

Return the only legal move when there is exactly one, **except** return null when it

- captures two or more pieces (a chain is a treat, and the player should make it), or
- would end the match (nobody's last move should be made for them).

In strong bot games about one ply in ten is played this way; with random play a fifth of positions have a single legal
move. Auto-played moves do not count towards core's reward floor.

### 4.9 Twists and Head Start (later; engine support is in v1)

- **Relaxed jumps** `{ capture: 'may' }`: steps stay legal when a jump exists, so taking is a choice. Once a jump is
  started, the chain must still be finished. No `forced` rings. Games run about four times as long with random play.
- **Giveaway** `{ goal: 'lose' }`: capturing stays compulsory. Whoever loses every piece, or cannot move, wins.
- **Head Start.** Options `eleven` and `ten`, `apply: () => ({})`. In `setup`, the seat that is **not**
  `headStart.forSeat` starts with 11 or 10 men: seat 0 loses square 2, then 3; seat 1 loses 31, then 30 (the two middle
  back-row men, so the gap is easy to see). `given` records it. Nothing else changes.

  In Swell-against-Swell games the side that gave up one man won 3, lost 28 and drew 9 of 40; two men, 0, 36 and 4. So
  one man is already a large gift between equals. Offer `eleven` first and word `ten` as "a big one".

### 4.10 The Tide (`bot.ts`)

`evaluate(s, seat)`, integer, `evaluate(s, 0) === −evaluate(s, 1)`. Mine minus theirs of:

| Item | Points |
|---|---|
| Man | 100, `+ 3 ×` rows advanced, `+ 10` while still on its own back row, `+ 4` in the middle (q 3 or 4, k 1 or 2) |
| King | 150, `+ 6` on q 2 to 5 |

Let `lead` = my pieces minus theirs and `n` = all pieces on the board. Then:

- **Trade when ahead:** if `n ≤ 16`, add `lead × (24 − n)`.
- **Close in:** if `n ≤ 10` and `lead ≠ 0`, for each king of the side that is ahead find the row distance `|q − q'|` to
  the nearest enemy piece; subtract `2 ×` their sum from that side's total.
- `goal: 'lose'`: negate the result.

Checks: start position 0; men on 1, 2, 3 against men on 30, 31 is 129 for seat 0; a king on 14 against a man on 31 is 46.

```ts
strategy: alphaBeta({ evaluate, order, quiet: (s) => !hasJump(s.cells, s.turn), maxQuiesce: 8 })
levels: tuneLevels({
  ripple: { depth: 2, blunderRate: 0.25, evalNoise: 30 },
  swell:  { depth: 5, blunderRate: 0.10, blunderSpan: 120, evalNoise: 12 },
  surge:  { depth: 8, blunderRate: 0.02, blunderSpan: 40,  evalNoise: 3 },
})
disclosures: { ripple: ['Looks one exchange ahead, and sometimes forgets to.'],
               surge: ['Reads long exchanges to the end.'] }
```

`order`: more captures first, then moves that crown, then the order of `legalMoves`. `quiet` matters: without it the bot
stops counting in the middle of an exchange.

Measured with a throwaway bot using these numbers:

| Pairing | Wins–losses–draws |
|---|---|
| Swell vs Ripple | 37–0–3 |
| Surge vs Ripple | 19–0–1 |
| Swell vs Ripple, Giveaway | 21–2–1 |

Surge against Swell and the Relaxed twist were **not** measured; do it once the real bot runs and put the numbers in the
README. If the step from Ripple to Swell feels like a wall, raise Swell's `blunderRate` to 0.2 first. Depth 8 is a
ceiling, not a promise: Surge examined roughly 8,000 to 16,000 positions a move and ran out of its 900 ms in about a third
of its moves on a busy development machine. The kit then plays the deepest finished pass, which is fine.

### 4.11 Feats (`featsOf(final)`)

Return in this order; the shell shows three. All need `final.over`; a called or agreed match returns `[]`. With
`goal: 'lose'` return only `chain`.

| id | Condition | Line | seat | feed |
|---|---|---|---|---|
| `chain` | `max(best) ≥ 3` | 3: "A triple jump" · more: "Jumped {n} in one go" | that seat; if tied, the winner, else dark | yes |
| `comeback` | a win with `low[winner] ≥ 3` | "Came back from {n} pieces behind" | winner | yes |
| `last-one` | a win with exactly one piece left | "One piece left, and it was enough" | winner | no |
| `hemmed-in` | reason `blocked` | "Left nowhere to move" | winner | no |
| `safe-crowns` | a win, `crowned[winner] ≥ 1`, `takenKings[loser] = 0` | "Never lost a crown" | winner | no |

In 60 bot games a triple jump turned up in 5, a win without losing a crowned piece in 4.

---

## 5. Data model

This module defines no collection beyond those core creates for it, and writes nothing directly.

| Document | Written by | Privacy | Contents from this game |
|---|---|---|---|
| `table-checkers.matches/{matchId}` | core, **compare-and-set** on every commit, undo, draw and shelf change | shared | `CkState`, rules, seats, status, undo snapshot |
| `table-checkers.turns/{matchId}.{nnnn}` | core, in the same batch | shared | one per commit: encoded move and events, for Catch-up and the log |
| `table-checkers.solo/{memberId}.{slot}` | core, plain offline write | **private** to the member | practice game |
| `table-core-kit.index`, `.comfort`, `.results`, `.series` | core | as core defines | summary, comfort, results |

- **Ephemeral:** only core's channel `table-core-kit.live.<matchId>`, carrying the considered move. Losing it costs nothing.
- **Private documents in partner play:** none; there are no secrets.
- **Local only:** the selection and `chain`. They vanish on reload, which is right: nothing was played. No `localStorage`.
- **Retries:** both phones compute the same next state from the same move, so a retry after a stale write is checked
  again by `apply`.

The ninth commit of vector G1 (section 11.3), a double jump that ends in a crown:

```json
{ "move": "16x23x30",
  "events": [
    { "t": "jump", "seat": 0, "path": [16, 23, 30], "took": [{ "at": 19, "king": false }, { "at": 26, "king": false }] },
    { "t": "crown", "seat": 0, "at": 30 } ] }
```

After it: `cells: "aaaaa.aaaa.a....b....b.bb.bbbAbb"`, `turn: 1`, `ply: 9`, `made: [5,4]`, `quiet: 0`, `taken: [3,1]`,
`crowned: [1,0]`, `best: [2,1]`.

---

## 6. Content needed

All in `content.ts`, no JSX. Tone: warm, dry, short. No "you lost", no taunts at a real person, no streaks, and a side is
never just a colour.

### 6.1 Rules pages (six; title ≤ 32 characters, body ≤ 320)

Demos are `Board` pictures without `onCell`, built with `position()`, about 200 px tall. The demos of pages 2, 3 and 4 loop
their move when speed is not off and motion is not reduced.

1. **"Slide forward"** — "Pieces live on the dark squares and slide one square at a time, diagonally, away from you. Dark
   starts. You swap who is dark as matches go by, so check the note under the board." Demo: one piece with two dots.
2. **"Jump to take"** — "If a partner's piece is next to yours and the square behind it is empty, jump over it. It leaves the
   board. Uncrowned pieces only jump forward." Demo: position C1's first hop.
3. **"Keep going"** — "If the piece that just jumped can jump again, it does, and it may turn a corner. When there are two
   ways to go, you choose. The longest route isn't compulsory." Demo: position C1 with its fork.
4. **"A jump is a must"** — "If any of your pieces can jump, one of them has to. The table puts rings on them. Yes, this
   means you can leave a piece out as bait." Demo: K1 with a ring.
5. **"Crowns"** — "Reach the far side and your piece is crowned. The turn ends there. From then on it slides and jumps
   backwards as well as forwards, still one square at a time." Demo: position C3.
6. **"How it ends"** — "You win by taking every piece, or by leaving your partner nowhere to move. It's level if the same
   position comes round three times, or after forty moves each with nothing taken and only crowned pieces moving. You can
   also shake on a draw." Demo: position E1.

### 6.2 Coach lines (seven)

`def.coach(view, me)`, pure: line 1 when a jump is a must; line 2 at `ply < 4`; line 7 when I am ahead by 2 or more; else
lines 3 to 6 in turn by `ply`. The shell decides when to ask and only while hints are on.

"Rings mean a jump is a must." · "Tap a piece to see where it can go." · "Pieces on the edge can't be jumped." · "Moving in
pairs leaves fewer gaps." · "Your back row keeps crowns away. Leave it late." · "Giving one to take two is a good trade." ·
"Ahead? Swap pieces. It gets easier."

### 6.3 Presets, Head Start, catalog text

| Item | Text |
|---|---|
| Preset `classic` (v1) | "Classic" — "If you can jump, you must." |
| Preset `relaxed` (later) | "Relaxed jumps" — "Taking is a choice. Gentler, and longer." |
| Preset `giveaway` (later) | "Giveaway" — "First to lose everything wins. Be generous." |
| Head Start options (later) | "11 pieces" · "10 pieces (a big one)" |
| Title and tagline | "Checkers" — "If you can jump, you must. That's where the trouble starts." |
| Primary button | "Play" |

### 6.4 Accessible names

Cell label (`describeCell`): `"c3: Sam's dark piece"`, `"f8: Robin's light crowned piece"`, `"d4: open"`; light squares
`"d3: not used"`. The kit adds "you can go here", "you can capture here", "has to move", "in danger", "lined up" and "last
move". `TakenRow` labels: "Taken by Sam: 3 light pieces, 1 light crowned piece" · "Nothing taken by Robin yet".

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

Everything goes through core's result pipeline. This module never calls rewards, notify, feed or stats services.

- **Rewards (weight 2, floor 8 own moves each):** as core defines them: 8 Shells each and 10 Bond XP for a finished
  partner match, the same for both whatever the result; the first-time passport bonus; the small daily-capped solo Shell.
- **Notifications:** one "your turn" when the turn reaches the other seat, with core's running score ("Sam made a move ·
  3 – 5", pieces taken). None when a compulsory reply was played for them and the turn came straight back. No reminders.
- **Feed:** core's finished line with the score, plus the first feat with `feed: true`. Solo posts nothing.
- **Passport stamp:** owned by `table-nook`.
- **Stats (core, from the result record):** games, wins, draws, best margin, by who started and by preset; Head Start
  matches counted apart; solo by level.
- **No `scoreLines`:** the card already shows the pieces taken as the big score, and a row would only repeat it.

---

## 8. Juice and delight

**First thirty seconds.** Tap a piece and dots appear. Tap a dot and the piece slides with a soft click. By the third or
fourth exchange something can jump, a ring starts breathing on it, and the first capture goes up, over and *plip*. Nobody
has read a rule yet.

| Moment | What happens |
|---|---|
| Pick a piece | The kit's selection tint and `haptics.tap()` |
| Step | The kit's glide and click |
| Jump | An arc per landing. The kit raises the pitch with each one, so a chain sounds like a skipped stone. Captured pieces lift and fade as they are passed. |
| Three or more in one move | `sfx('match')` and `haptics.success()` on the last landing, and the caption strip gets the "three in a row" line from the event. No confetti; the game goes on. |
| Crown | The kit's `promote` pop and chime |
| Partner's move | Their otter's paw carries the piece |
| Compulsory reply | The trap plays out in front of the person who set it |
| Win | The shell's celebration. Nothing of ours on top. |

**After a month.** The traps get deeper: two for one, three for two, giving up the back row at the right moment. Triple
jumps reach the feed, so there is a shared history of outrages. Tone changes with who starts, and each partner picks their
own board and pieces. Swell, then Surge, give each of you something to train against alone before the rematch.

**Restraint.** Only the must-jump rings move while the board waits.

---

## 9. Accessibility and settings

- **Not by colour alone:** dark pieces carry rings and light ones dots; crowned pieces are taller and wear a crown; steps
  are dots and landings are broken rings; compulsory pieces have a double ring and a spoken "has to move".
- **Targets:** 41 px squares at 360 px. Drag is never needed. **Start over** has a 44 px hit area.
- **Keyboard and screen reader:** the kit gives one tab stop and arrow keys; Enter selects, then plays. A fork is announced
  by the status text, a polite live region that is ours alone. Moves are announced by the shell's log, not again here.
- **Reduced motion:** the kit cross-fades to the final position. Rings hold still. The end pause stays.
- **Speed `'off'`:** final position at once, no pause.
- **Comfort settings used:** `confirm`, `speed`, `autoForced`, `learnerHints`, `boardTheme`, `pieceStyle`; `drag` when the
  kit supports it. `comfort: { looks: BOARD_LOOKS }`. This module adds no setting.
- **Hints off** hides step dots only. Landing rings, must-jump rings and why-lines stay.
- **200 % text:** the two rows may wrap to a second line; the board shrinks, nothing overlaps, no horizontal scroll at 360 px.

---

## 10. Acceptance checklist

1. A new match has 12 pieces a side on the dark squares of the three nearest rows; the starter is dark on both phones and
   has exactly seven moves. Each partner sees their own pieces at the bottom.
2. All vectors in 11.3 pass, including move-tree counts to depth 6 from both seats.
3. With a jump available, only pieces that can jump are selectable, they carry rings, and tapping another piece gives the
   must-jump line and pulses the right ones.
4. A chain without a choice needs two taps (piece, first landing) however long it is. A fork stops, shows its landings and
   waits. **Start over** returns to the untouched position. Nothing is stored or sent meanwhile.
5. A man that reaches the far row by a jump stops there, crowned, even with another piece to jump. A king in the same
   position carries on.
6. A king can jump in a circle and land where it started; two directions round are offered.
7. A player with pieces but no move is beaten at once, and the card says why. No pieces, threefold repetition and 40 quiet
   moves each also end the match with the right words.
8. The quiet countdown appears with 10 moves each to go and disappears after a capture or a man's move.
9. Playing apart: ghost, route line, tint under each piece to be taken, "Takes 2 pieces", nothing stored until Play.
   Playing together: the finished route commits at once with an Undo chip.
10. A single compulsory capture is played for a member with "Play forced moves for me" on, and not for one who has it off.
    A double jump and a match-ending move are never played for anyone.
11. Both rows show the right counts of men and crowned pieces, and the turn bar's numbers match them.
12. Solo works in flight mode at all three levels; the screen never freezes while the Tide thinks; Swell beats Ripple in at
    least 9 of 10 seeded games.
13. Dark, light and crowned pieces are told apart in a greyscale screenshot in both app themes and all three piece styles.
14. At 360 × 640 the board, both rows and Play are visible without scrolling.
15. Reduced motion and speed Off show the final position and never leave the screen stuck, including after a chain of four.
16. 500 random Classic games finish within 400 commits with every invariant true.
17. **Two phones, apart.** Sam starts a match while Robin is on another screen. Sam plays c3 to d4 with a preview; Robin gets
    one notification, opens it, sees the slide in Catch-up with Sam's paw, and has the turn. Before Robin opens it, Sam can
    take the move back, and Robin never sees it.
18. **Two phones, together.** Both play the first nine plies of G1 with default comfort. After Robin's second-ply move, Sam's
    compulsory jump (ply 3) plays by itself on both phones. Ply 9 is a double jump with a crown. After every ply the piece,
    side and crown on each cell id are the same on both phones, while the boards are mirrored.
19. **Two phones, end.** Continue G1 to ply 25: both phones show the same card, 12 – 2. Rematch from either phone opens one
    match for both, and the seat that did not win starts and is dark.
20. **Offline.** With Robin's phone offline, Sam's move is stored and waits. With Sam's phone offline, a finished route stays
    pinned as a ghost and is sent on reconnect; closing the app before that loses only the unsent route.

---

## 11. Build notes

### 11.1 Size and files (about 800 lines without tests)

```
src/features/table-checkers/
  feature.ts       manifest                                                         ~18
  App.tsx          <TableGameScreen def={def} />                                     ~4
  def.ts           wiring; the only file that knows every other file                ~50
  rules.ts         engine, square tables, helpers, whyNot, featsOf; no React,
                   only core-kit imports                                           ~330
  View.tsx         Board, marks, route building, TakenRow, status text, demos      ~230
  bot.ts           evaluate, order, botSpec                                         ~70
  bot.worker.ts    serveBot(botSpec)                                                 ~3
  content.ts       every string and the rules pages as data                        ~110
  rules.test.ts, bot.test.ts, e2e.play.mjs, README.md
```

```ts
export default defineFeature({
  id: 'table-checkers', title: 'Checkers',
  tagline: "If you can jump, you must. That's where the trouble starts.",
  icon: '👑', load: () => import('./App'),
  keywords: ['checkers', 'draughts', 'jump', 'crown', 'board', 'strategy'],
  order: 40, needsPartner: false,
  shelf: 'board', models: ['versus', 'async-turns', 'realtime'], minutes: [10, 20],
  soloPlay: 'full', offlineSolo: true,
});
```

`def.ts` follows Four §11.2 with: `ruleSpecs: []`; `presets` = Classic only in v1; no `headStarts` in v1;
`bot: { connect, levels: [...BOT_LEVELS], card: (l) => levelCard(botSpec, l), lines: TIDE_LINES }`; `coach` (6.2); `feats: (final) => featsOf(final)`;
`layout: { flipForSeat1: true, multiStep: false, cellPx: 41, minViewPx: 392, ownSounds: true }`;
`comfort: { looks: BOARD_LOOKS }`. If the shell and board kit's `flip` both act on `flipForSeat1`, flip once: the board
must end up with my side at the bottom.

Build order: `rules.ts` with tests → `bot.ts` with tests → `content.ts` → `View.tsx` → `def.ts` → two-phone script.
Commands: `node scripts/check.mjs table-checkers`, `node scripts/play.mjs table-checkers`.

### 11.2 Notes for the engine

- Build `NEAR` and `FAR` once at module load. In `jumpsFrom`, test for a first hop before copying the board into an array;
  the search calls this for every piece at every node.
- `hasMove` stops at the first step or jump. Do not call `legalMoves` for the end check.
- Threefold repetition needs at least 8 quiet plies, so skip the count while `quiet < 8`.

### 11.3 Pure-logic tests

Every value below was produced by running a reference implementation of section 4. Seat 0 starts unless noted. `a`/`A` and
`b`/`B` are men and kings of seat 0 and seat 1.

**Move-tree counts** from the start, both seats: depths 1–6 are 7, 49, 302, 1469, 7361, 36768. Depth 7 is 179,740 for seat 0
(run it once, then leave it out if slow).

**First moves.** Seat 0: `9-13 9-14 10-14 10-15 11-15 11-16 12-16`. Seat 1 starting: `21-17 22-17 22-18 23-18 23-19 24-19 24-20`.

**Positions** (hand-set with `position()`):

| # | Position, to move | Expected |
|---|---|---|
| C1 fork | `a` 1, 9 · `b` 14, 22, 23, 32 · seat 0 | legal: `9x18x25`, `9x18x27` only |
| C2 no duty to take most | `a` 1, 12 · `b` 6, 15, 16, 32 · seat 0 | legal: `1x10x19`, `12x19`; the second takes one piece |
| C3 crown ends the move | `a` 22 · `b` 19, 26, 27, 32 · seat 0 | legal: `22x31` only; after it a king on 31, `b` still on 19, 27, 32, `taken [1,0]`, `crowned [1,0]` |
| C3k the same with a king | `A` 22 · same `b` | legal: `22x31x24x15` only; `taken [3,0]`, `crowned [0,0]` |
| C4 two routes | `a` 2 · `b` 6, 7, 14, 15, 22, 23 · seat 0 | legal: `2x9x18x25`, `2x9x18x27`, `2x11x18x25`, `2x11x18x27` |
| C5 round trip | `A` 6 · `b` 9, 10, 17, 18, 32 · seat 0 | legal: `6x13x22x15x6`, `6x15x22x13x6`; either way king on 6, only 32 left, `taken [4,0]` |
| C6 king directions | `A` 15 · `b` 10, 11, 18, 19 · seat 0 | legal: to 22, 24, 6, 8. With a man on 15: to 22 and 24 only |
| C7 men don't jump back | `a` 14 · `b` 9, 10, 32 · seat 0 | legal: `14-17`, `14-18` |
| C8 crown by a step | `a` 25 · `b` 12 · seat 0 | legal: `25-29`, `25-30`; after `25-30` a king on 30, `quiet 0` |
| E1 nowhere to move | `a` 3, 4 · `b` 12 · seat 0 plays `4-8` | over, seat 0, `blocked`; with `goal: 'lose'`, seat 1 |
| E2 last piece | `a` 18 · `b` 23 · seat 0 plays `18x27` | over, seat 0, `cleared`; with `goal: 'lose'`, seat 1 |
| E3 threefold | `A` 1 · `b`-king 32 · seat 0 plays `1-6 32-27 6-1 27-32 1-6 32-27 6-1 27-32` | not over after 7 plies; draw `repeat` after 8 |
| E4 reset | `A` 1, `a` 12 · `B` 32 · `1-6 32-27 12-16` | `quiet` 0 and one `trail` entry |

**K1, compulsory:** from the start `11-15 22-18` leaves exactly one legal move, `15x22`; `forced` returns it. After it seat 1 may
choose `25x18` or `26x17`, and `forced` is null. With `capture: 'may'` the same position has 8 legal moves:
`15x22 7-11 8-11 9-13 9-14 10-14 12-16 15-19`.

**E5, forty quiet moves each:** `A` 1, 2 · `B` 31, 32 · seat 0 to move. Not over after 79 plies; draw `quiet` after 80:

```
2-6 32-28 1-5 31-27 6-10 27-24 10-6 28-32 6-10 32-27 10-6 24-19 5-1 19-15 6-9 15-18 1-5 27-23 9-13 18-15 5-1 23-19 13-17 19-24 1-6 15-11 6-10
11-16 17-14 16-11 10-6 24-28 6-1 11-15 14-17 28-32 17-22 32-28 22-25 28-24 1-5 24-27 25-30 27-24 30-26 24-19 26-30 19-16 30-26 15-11 26-22 11-15
22-25 15-10 25-21 16-19 21-17 19-16 17-22 16-11 22-25 11-15 25-21 10-7 5-1 7-11 1-5 11-16 21-17 16-11 17-13 11-16 5-1 16-20 13-17 20-16 17-21
16-12 21-25 15-10
```

**G1, a whole game, `cleared`:**

```
10-14 23-18 14x23 26x19 6-10 30-26 11-16 21-17 16x23x30 24-20 30x21x14 22-17 14x21 31-26 7-11 29-25 21x30x23 27x18 10-14 32-27 14x23x32 20-16
11x20 28-24 20x27
```

Ply 25, seat 0 wins, `cells "aaaaa..aa..a..............a....A"`, `made [13,12]`, `taken [12,2]`, `takenKings [0,1]`,
`crowned [2,0]`, `best [2,1]`, `low [0,10]`. No feats. `forced` is non-null exactly before plies 3, 13, 18 and 24; before
ply 11 the only move is `30x21x14`, a double, so it is null.

**G2, a whole game, `blocked`:**

```
10-14 22-18 11-15 18x11 7x16 24-20 2-7 20x11x2 9-13 2x9x18 8-11 23-19 1-6 18-23 13-17 21x14 3-7 23-18 4-8 27-24 11-15 18x11x2x9 12-16 19x12x3
```

Ply 24, seat 1 wins, `cells "..B.a...B....b.........bbb.bbbbb"`, `made [12,12]`, `taken [1,11]`, `takenKings [0,0]`,
`crowned [0,2]`, `best [1,3]`, `low [10,0]`. Feats in order: `chain`, `hemmed-in`, `safe-crowns`. `forced` is non-null exactly
before plies 4 and 16.

**Other tests**

- **Routes:** in C1, `extendPath(legal, [9, 18])` returns `{ path: [9, 18], complete: false }` and `nextLandings` gives 25, 27; in
  C3k, `extendPath(legal, [22, 31])` returns the whole path, complete.
- **Squares:** the table in 4.1; `squareOf(cellOf(s)) === s` for all 32; light cells give null.
- **Contract:** wrong seat, a path cut short, a path past a crown, a step while a jump is compulsory, a light or unknown
  square and any move after the end all throw friendly sentences; `explainIllegal` is null exactly for legal moves; `apply`
  works on a deep-frozen state; codes round-trip; `describe` is never empty.
- **Head Start:** for `forSeat: 1`, `ten`: seat 0 misses 2 and 3 and still has seven first moves; for `forSeat: 0`: seat 1 misses
  31 and 30.
- **Fuzz:** `fuzzSelfPlay(game, { games: 500, rules, seed: 'ck-fuzz', maxCommits: 400, invariant })`, and 200 each for Giveaway
  (400) and Relaxed (1,000). After every commit: pieces on the board plus `taken` equal the starting number; no man stands on its
  far row; `trail.length === quiet + 1`; `made` sums to `ply`; `toMove` is null exactly when `over`; the seat to move has a move.
- **Bot:** `evaluate` antisymmetric over 300 random positions, and the three checks of 4.10. With slips and noise at 0: Swell plays
  `1x10x19` in C2. On `cells "a...aa....aabb.......b.....bb.bb"`, seat 0 to move, Swell plays `6-9`: the only reply is `13x6`, and
  then `1x10x17x26` takes three. Every level returns a legal move in 200 random positions.

### 11.4 Kit assumptions and fallbacks

| # | Assumption | If it does not hold |
|---|---|---|
| A1 | `forced` may return null although exactly one legal move exists (core law 10 says "only when"). | Return every single legal move and file a request; do not add a choice that is not there. |
| A2 | The animator has `hop` and `promote`. | `move` per landing; let the crown appear with the new tokens. |
| A3 | `Board` takes `tones`, `strokes`, `reserve`, `anim`, and a `ghost` mark with `token`. | Without `strokes`, mark every intermediate landing with `selected`. |
| A4 | `useSelectMove` supports `locked`, `say` and `why` with `pulse`. | Keep the selection in the View with the table in 3.3. |
| A5 | `PieceRow` accepts one entry for men and one for crowned pieces. | Two `PieceRow`s side by side. |
| A6 | The shell sends a finished path through core's `ghost` when that is on. | `p.ghost` is null; nothing to do. |
| A7 | `tuneLevels` keeps kit defaults for fields that are left out. | Write all fields out. |

### 11.5 Risks

- **Wrong rules that look right.** Crowning in the middle of a chain, men jumping backwards and "must take the most" are the usual
  mistakes. C1 to C8 and the move-tree counts catch them; write those tests first.
- **Two places deciding what is legal.** The View must use only `p.legal`, `nextLandings` and `extendPath`.
- **Being played for.** Some people dislike automatic replies. The caption explains it, Comfort turns it off, and chains and last
  moves are never taken away.
- **Long endings.** Two kings against one can drift. The countdown, the draw offer in the shell's menu and the 40-move rule are
  the answers. Do not shorten the limit without changing the rules page.
- **Search speed on phones.** Cells are a string and each node copies it. If Surge stutters or barely passes depth 5, optimise
  `hasJump` and `jumpsFrom` first; do not raise the time box.
- **Mirrored boards in tests.** Compare cell ids on the two phones, never screen positions.

### 11.6 v1 and later

**v1:** Classic, partner (apart and together) and solo with three levels; complete jump enumeration with forks; compulsory
capture with rings and why-lines; crowns; all four endings; compulsory replies; captured rows; route preview; drag; the shell's hint drawn on the board; feats; six rules
pages; every test in 11.3, including engine support for both twists and Head Start, which costs a few lines and keeps the state at
version 1.

**Later, in this order:**

1. Relaxed jumps and Giveaway: add the presets; check that status text and rows read well in Giveaway.
2. Head Start: add the two options to `def.headStarts`.
3. Us vs the Tide and one-phone, when core and shell switch them on; only the status text differs.

`e2e.play.mjs` outline: A starts a partner match while B stays on the home screen → on the starting phone tap c3's cell (42), then
d4's cell (35), assert one ghost, `shot('preview')`, Play → B opens it, sees Catch-up, has the turn → new match, both open: play G1
from whichever phone has the turn (mirror each square to `33 − s` if seat 1 starts), let ply 3 play itself, compare token cells,
sides and crowns on both phones after every ply, `shot('double-jump')` after ply 9, go on to ply 25 and assert the same card on both,
`shot('result')` → on A, practise at Ripple, one move, expect a reply within 3 s, `shot('solo')`. Use the board kit's `data-tb-cell`
buttons and `data-tb-token` pieces as selectors.

---

## Changes (after the kits were built)

1. `def`: `coach`, `bot.card`, `bot.lines` and `layout.ownSounds` added; `scoreLines` and `primaryLabel` removed.
2. `p.hint` is drawn and drag is wired in v1 (both were later).
3. `CkEvent` extends core's `TableEvent`.
