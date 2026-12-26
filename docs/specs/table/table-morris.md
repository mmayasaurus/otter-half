# Nine Men's Morris — `table-morris`

Kind: feature · Size: M · Priority: 2 · Depends on: `table-core-kit`, `table-shell-kit`, `table-bot-kit`, `table-board-kit`
Route: `/f/table-morris` · Folder: `src/features/table-morris/` · No new packages
Domain overview: `docs/specs/table/_overview.md` (cited as **Overview §n**) · Closest sibling: `docs/specs/table/table-mancala.md`

Precedence: where this file and a kit's code, a kit's spec or `docs/PLATFORM.md` disagree on a call name or a prop, they win. The
rules, shapes, numbers and copy here still hold. Section 11.5 lists every kit assumption with a fallback, so nothing here
blocks on a question.

Originality: this is a traditional game under its generic name. Board art, stones, copy and the Tide's behaviour are ours or the
kits'. No product's look, names or text is used.

Words used throughout:

| Word | Meaning |
|---|---|
| **stone** | one playing piece (the "man" of the title). Copy always says stone. |
| **point** | one of the 24 places a stone can stand |
| **line** | three points in a row along a drawn line; there are 16 |
| **mill** | a line holding three stones of one side |
| **take** | remove one of the other side's stones after closing a mill |
| **waiting** | stones not yet placed (`hand` in code) |

Sample names: **Sam** (phone A, seat 0) and **Robin** (phone B, seat 1). Copy that both phones show uses names, never "you".

Evidence: figures marked **(run)** come from a throwaway reference engine and evaluation written for this spec and played through
the real `alphaBeta` and `decide` of `table-bot-kit` in Node 22 on a server. They are bot games in small samples. Nothing was run
on a phone or in a browser, and no person has played it.

---

## 1. Summary and fantasy

Three squares scratched into a flat rock by some very patient otter. Sam and Robin each have nine sea-glass stones. First they set
them down one at a time; then they slide them along the lines. Every time three of yours line up, you close a **mill** and lift one
of theirs off the rock. Get down to three stones and yours start to fly.

The appeal is that it has three moods in one short game: quiet claiming of ground, a sliding knife fight, and a desperate airborne
ending where the partner with three stones is suddenly dangerous. A turn is one or two taps, so it suits a slow match over a day as
well as fifteen minutes on the sofa. When your partner is away, the Tide plays the same game at three honest levels, offline.

---

## 2. Modes and two-player model

Versus, strictly alternating turns, perfect information, no randomness, no hidden state. **A move and the stone it takes are one
commit**, so a half-finished mill can never be stored, synced or seen by the partner.

| Mode (`TableMode`) | Seats | v1 | When the partner is away |
|---|---|---|---|
| `partner` | Sam vs Robin, two phones | yes | The normal case: make a move, leave, they get one nudge. Live behaviour switches on by itself while both are in the match. |
| `solo` | me vs the Tide | yes | Fully offline, three levels, never posted to the feed. |
| `team` (Us vs the Tide) | the couple shares one side, alternating moves | when core and shell enable it; **no change in this module** | Wait for the partner's alternate move as in any async turn. |
| `tabletop` (one phone) | both on one device | when core and shell enable it; the View already works | Not applicable. |

- **Who starts:** core's `loser-starts`; random for the first match. `state.first = ctx.firstSeat`. Seats never move between people.
- **No clocks.** A match never times out. Either partner may put it on the Back Shelf.
- **The board is never flipped.** Neither side has a home, so both phones show the same way up. "Top left" means the same point to
  both of you, in the log, in chat and across the sofa.

### 2.1 What each partner sees

| Moment | Sam's phone (to move) | Robin's phone |
|---|---|---|
| Sam opens the match | Catch-up plays Robin's last move with Robin's paw. Then "Your go". | Nothing new. |
| Sam taps a point or a target | Async: a faint stone, then **Play** and **Undo**. Live or solo: it is played at once with a 3-second Undo chip. | If Robin is in the match: the same faint stone while it is only proposed. Otherwise nothing. |
| That move closes a mill | The stone waits there faintly, the mill's line lights up, and Robin's loose stones get rings. Sam taps one. | Nothing yet. Robin sees the whole thing once it is played. |
| Sam's turn is played | Stone lands, line draws, the taken stone lifts away. | Live: the same within about a second. Away: one notification, then Catch-up. |
| Someone reaches three stones | Their tray says **Flying**. | Same. |
| The end | 500 ms after the last motion, the shell's result card | Same, after Catch-up if away. |

### 2.2 Offline and unpaired

- Partner offline changes nothing: moves are documents and they see them later.
- I am offline in a partner match: the cached board is readable, the shell holds my move and plays it on reconnect if nothing
  changed. A half-chosen mill is View state and is lost if I leave; the board is simply back as it was.
- `usePartner() === null`: solo works; partner mode sits behind the shell's `PartnerGate`.

---

## 3. Screens and flows

`TableGameScreen` owns the lobby, new-match sheet, header, turn bar, Catch-up, result card and menus. This module supplies the
`View`, rules pages, copy, engine and bot.

### 3.1 Lobby and new match

The shell's standard screens. v1 presets: **Classic** and the twist **No flying**. `ruleSpecs` has one toggle, `fly`. Head Start
appears only when the head-to-head is lopsided (shell).

The catalog already names a quick preset (`quick`, "Six men"). Until it ships (11.7) it is not in `def.presets`, and the shell ignores an
id it does not know, so a link with `preset=quick` opens Classic.

### 3.2 Match screen at 360 × 640

```
┌───────────────────────── 360 ─────────────────────────┐
│ shell: header · chips · (turn bar is at the bottom)   │
├───────────────────────────────────────────────────────┤ ← View area, about 436 px
│ ● ● ● ● ● ●            ○ ○            [ Placing ]     │ 40  Robin's tray
│  o───────────────o───────────────o                    │ 6
│  │   o───────────o───────────o   │                    │
│  │   │   o───────o───────o   │   │                    │
│  │   │   │               │   │   │                    │
│  o───o───o               o───o───o                    │ 328 board
│  │   │   │               │   │   │                    │
│  │   │   o───────o───────o   │   │                    │
│  │   o───────────o───────────o   │                    │
│  o───────────────o───────────────o                    │ 6
│ ○ ○ ○ ○ ○              ●              [ Placing ]     │ 48  my tray, or the mill row
├───────────────────────────────────────────────────────┤
│ shell: caption strip · turn bar · Undo · PLAY         │
└───────────────────────────────────────────────────────┘
```

Total 40 + 6 + 328 + 6 + 48 = **428 px**: `layout = { flipForSeat1: false, multiStep: false, cellPx: 46, minViewPx: 428, ownSounds: true }`.
The board is `<Board reserve={100}>` and 100 units are 46.9 px, so every point has a tap box of about 47 px.

**Tray**, one per seat; far tray = the other seat, near tray = `me`. Left to right:

1. **Waiting stones**: one `Stone size={16}` per waiting stone in that seat's tone, overlapping by 4 px (nine take 112 px), followed by the
   numeral. Gone at 0.
2. **Taken stones**: stones this seat has taken, in the *other* tone, same size and overlap, with a numeral. Nothing at 0.
3. **Phase chip**, right-aligned, 28 px high: **Placing**, **Moving** or **Flying** (4.3). Text, never an icon alone. The chip of
   the seat to move is filled, the other outlined.

**Mill row.** While I still have to choose a stone to take, the near tray is replaced by: "A mill. Take one of {other}'s stones."
(`other` = the other seat's display name) and a 44 px text button **Put it back**. With 200 % text the row wraps to two lines; the
board shrinks through `reserve`, measured with a `ResizeObserver` (minimum 100).

**Quiet notice.** Waiting stones leave room in the near tray once everything is placed. There, when true, one small muted line:
"Seen twice. Once more is a draw." or, from 40 quiet moves, "{n} quiet moves until a draw." The first wins if both hold.

### 3.3 Interaction

`layout.multiStep` is **false** on purpose: a proposal always carries a complete, legal move, so live and solo play stays one tap and
the shell's **Play** never lies. The unfinished mill is View state:

```ts
type Pending = { from?: number; to: number } | null;       // a stone that closes a mill and still needs a `take`
```

`steps(view, me)` gives the from/to pairs; `takesFor(legal, from, to)` gives the stones that may be taken, empty when the step makes no
mill. Moving and flying use `useSelectMove` with `targets(from)` from `p.legal`, `enabled: p.interactive`, `hints: p.hints`, `say: p.why`.

**Choosing a step** (a tapped point while placing, or `onMove(from, to)`):

- it makes no mill → `propose({ to })` or `propose({ from, to })`;
- it makes a mill → set `pending`, `haptics.tap()`, pulse the stones that may be taken once. Nothing is proposed yet.

**`onCell(c)`**, first match wins:

| # | Situation | Result |
|---|---|---|
| 1 | `interactive` is false | `p.propose({ to: c })`; the shell ignores it and says whose go it is |
| 2 | `pending`, `c` may be taken | `propose({ ...pending, take: c })`, clear `pending` |
| 3 | `pending`, `c` is the pending stone's point or its `from` | clear `pending` |
| 4 | `pending`, `c` is a protected stone | `why` line 5 of 4.9, pulse its mill |
| 5 | `pending`, anything else | `why` line 6 |
| 6 | `proposed` with `take`, `c` may be taken instead | `propose({ ...proposed, take: c })` (same stone again commits, the shell's rule) |
| 7 | `proposed`, `c === proposed.to` | `propose(proposed)` again |
| 8 | `proposed`, `c === proposed.from` | `cancel()` |
| 9 | placing, `c` empty | choose the step `{ to: c }` |
| 10 | placing, `c` occupied | `why` |
| 11 | moving or flying | if `proposed`, `cancel()` first; then `useSelectMove.onCell(c)` |

- **Put it back** and Escape clear `pending`. So does any change of `view`, `playing`, or `interactive` to false.
- The shell's **Undo** clears `proposed`; `pending` is already null, so the board is back at the start of the turn.
- **Always let the player tap the stone to take**, even when only one is possible. It is the best tap in the game.
- **Drag** is passed through (`onDrag`, `canDrag={(c) => p.comfort.drag && movable.has(c)}`) and works when `BOARD_CAPS.drag` is true.
  A drag that closes a mill ends in `pending` like a tap.

### 3.4 What is drawn

```tsx
<Board geometry={BOARD_GEOMETRY.nine} tokens={tokens} marks={marks} strokes={strokes} anim={anim} piece="stone"
       onCell={onCell} onDrag={sel.onDrag} onDragStart={sel.onDragStart} canDrag={canDrag}
       describeCell={describe} reserve={reserve} label="Morris board" />
```

`tokens`: `{ id: label, cell, side, kind: 'stone' }` for each stone in `view.at`; `id` is the point's label (`'d6'`). The kit matches
tokens by place and look, so ids may change after a move.

| Mark or stroke | When |
|---|---|
| `last-from`, `last-to` | `view.last`, unless `pending` or `proposed` |
| `selected`, `legal` | from `useSelectMove`. While flying, `legal` dots cover every empty point |
| `ghost` on `to` (`side: me`, `token: { kind: 'stone' }`), `selected` on `from` | `pending`, or `proposed` |
| `capture` | every stone that may be taken while `pending`; only the chosen one when `proposed.take` is set |
| `ghost`, `capture` in the partner's side | `p.ghost` |
| stroke through a line | each mill the `pending` or `proposed` step closes; each mill just closed (`lastEvents`); on a finished match, the last mill |
| `threat` | solo with `hints`: an empty point where the other side could close a mill on its next turn |
| `hint` | `p.hint`: its `from`, `to` and `take` |

A completed mill keeps its stroke only until the next move, otherwise the board fills with lines. Nothing else marks protection; the
why-line does.

**Animation.** `usePlayEvents(p.playing, p.onPlayed, run)` with `useBoardAnimator(p.comfort.speed, { until: p.playing })`:

| Event | `BoardAnim` |
|---|---|
| `place` | `{ t: 'place', token, cell, side, kind: 'stone' }`, 200 ms |
| `slide` | `{ t: 'move', token, from, to }`, 210 ms |
| `fly` | `{ t: 'hop', token, from, to }`, 240 ms |
| `mill` | `{ t: 'line', cells, side }`, 460 ms; a second line `with: true, delay: 120` |
| `take` | `{ t: 'remove', cell, token }`, 200 ms |
| `phase` | no board step; the chip changes by itself when `view` moves on |
| `end` | two-left: hold 500 ms. shut-in: `pulse` every stone of the shut-in side together, then hold 500 ms. draw: hold 300 ms |

`paw`: the mover's otter colours, `'tide'` for the bot, `null` for my own move. A normal move takes 0.2 s; one with a mill about 1.1 s.

### 3.5 Flows

- **A. An async turn.** Notification → match → Catch-up → tap a stone, tap a dot → **Play** → close. With a mill: tap stone, tap dot, tap the
  stone to take → **Play**.
- **B. Both present.** Tap a dot and it is played. With a mill, the tap on the taken stone plays it. Undo chip for three seconds.
- **C. Solo.** Lobby → Practice → level. As B, the Tide answers in about a second.
- **D. Finishing.** Result card from the shell, `scoreLines` and up to three feats. Rematch: the loser starts.

### 3.6 Edge states

| State | Behaviour |
|---|---|
| Match called off, called or agreed | `view.over` is null; board drawn, not interactive, no strokes. Read `session.outcome`, never `view.over`, to know it is over. |
| Move goes stale while `pending` | `view` changes, `pending` clears, the shell says the table moved on. |
| One side placing while the other moves (Head Start) | Normal. Each tray shows its own phase. |
| Watchdog or skip during an animation | The board falls back to `view`. |

---

## 4. Rules and mechanics

### 4.1 The board as data

Points are numbered 0–23 in reading order. A label is file `a–g` and rank `7–1` on a 7 × 7 lattice; centre in units
`x = 50 + 100 × file`, `y = 50 + 100 × (7 − rank)`; board 700 × 700.

| Rank | Points |
|---|---|
| 7 | 0 `a7` · 1 `d7` · 2 `g7` |
| 6 | 3 `b6` · 4 `d6` · 5 `f6` |
| 5 | 6 `c5` · 7 `d5` · 8 `e5` |
| 4 | 9 `a4` · 10 `b4` · 11 `c4` · 12 `e4` · 13 `f4` · 14 `g4` |
| 3 | 15 `c3` · 16 `d3` · 17 `e3` |
| 2 | 18 `b2` · 19 `d2` · 20 `f2` |
| 1 | 21 `a1` · 22 `d1` · 23 `g1` |

```ts
export const LINES = [                                             // index = line number used in events
  [0,1,2],[3,4,5],[6,7,8],[9,10,11],[12,13,14],[15,16,17],[18,19,20],[21,22,23],          // across
  [0,9,21],[3,10,18],[6,11,15],[1,4,7],[16,19,22],[8,12,17],[5,13,20],[2,14,23]];         // down
```

**Neighbours** are not typed by hand: in each line `[a,b,c]`, `a–b` and `b–c` are neighbours. That gives 32 links and these counts by point:
`2 3 2 · 2 4 2 · 2 3 2 · 3 4 3 3 4 3 · 2 3 2 · 2 4 2 · 2 3 2` **(run)**. Every point is on exactly two lines. The two middle spokes
of a rank (`c4`, `e4`) are not neighbours: the centre is empty and is not a line.

**Place names** for copy and screen readers, from the lattice: ring `outer`, `middle` or `inner`, then `top left`, `top`, `top right`, `left`,
`right`, `bottom left`, `bottom`, `bottom right`. `a7` is "outer top left", `d6` is "middle top", `e4` is "inner right". Labels such as
`d6` appear in code, tests and move text only, never in the interface.

**Six stones** (later, 11.7) is this same board without the outer ring: the 16 points not on `a`, `g`, `1` or `7`, with the same ids, labels and
24-character state. Its lines are the 8 of `LINES` that have no outer point (`1, 2, 5, 6, 9, 10, 13, 14`); its 20 links are the nine-stone links
between those points, so `d6–d5`, `b4–c4`, `e4–f4` and `d3–d2` are neighbours but not lines. Put `points`, `lines`, `links` and `stones` in a
`BOARDS: Record<'nine' | 'six', …>` table from the start; it costs a few lines.

### 4.2 Types

```ts
export interface MorrisRules { size: 'nine' | 'six'; fly: boolean }          // v1 always 'nine'
export interface MorrisMove { to: number; from?: number; take?: number }     // from: absent while placing

export type EndReason = 'two-left' | 'shut-in' | 'threefold' | 'quiet';

export interface MorrisState {
  size: 'nine' | 'six'; fly: boolean;
  at: string;                          // 24 characters: '.', '0' or '1'
  hand: [number, number];              // waiting stones
  lost: [number, number];              // stones taken FROM each seat
  odds: Seat | null;                   // the seat that began one stone short
  turn: Seat; first: Seat; ply: number;
  keys: string[];                      // 4.6; empty after every placement and every take
  last: MorrisMove | null;
  over: Outcome | null;
}

export type MorrisEvent =
  | { t: 'place'; seat: Seat; to: number; left: number }
  | { t: 'slide' | 'fly'; seat: Seat; from: number; to: number }
  | { t: 'mill'; seat: Seat; lines: number[] }                               // one or two line numbers
  | { t: 'take'; seat: Seat; cell: number }                                  // seat = who takes
  | { t: 'phase'; seat: Seat; phase: 'moving' | 'flying' }                   // that seat has just entered it
  | { t: 'end'; seat: Seat; reason: EndReason };                             // seat = the mover
```

Never store `undefined`; leave the key out. The largest state in 1,000 random games was 1.6 KB of JSON **(run)**.

### 4.3 Phases

A phase belongs to a **seat**, not to the match. With `on(s, seat)` = stones on the board:

```ts
phase(s, seat) = s.hand[seat] > 0 ? 'placing' : s.fly && on(s, seat) === 3 ? 'flying' : 'moving'
```

- **Placing:** set one waiting stone on any empty point. Stones already out may not move yet.
- **Moving:** slide one stone to an empty neighbour.
- **Flying:** move one stone to any empty point. Only the seat with three stones flies; the other still slides.
- A seat with three stones on the board but more waiting is still placing.

### 4.4 The engine

| Function | Behaviour |
|---|---|
| `setup(rules, seed, ctx)` | empty board, `hand = [9, 9]`, `turn = first = ctx.firstSeat`, Head Start (4.10), all else empty. The seed is not used. |
| `toMove(s)` | `null` when `over`, else `turn` |
| `legalMoves(s, seat)` | `[]` if not to move. Placing: points ascending. Otherwise `from` ascending, then `to` ascending. A step that closes a mill appears once per stone that may be taken, ascending, and never without `take`. |
| `apply(s, m, seat)` | 4.5 |
| `outcome(s)` | `s.over` |
| `scores(s)` | `[on + hand]` for each seat: stones still in the game |
| `explainIllegal(s, attempt, seat)` | 4.9 |
| `describe(e, names)` | 6.3 |
| `encode` / `decode` | `d6` · `d6xb4` · `a4-a7` · `a4-a7xb2`; at most 8 characters. `decode` throws on anything else, including unknown points such as `d4`. |

Left out on purpose: `viewFor`, `reveals` (nothing hidden) and `forced` (a single legal move is rare and is the moment you see the net
closing; never auto-play it). `version: 1`.

### 4.5 Applying a move

1. `over` set or not this seat's turn: throw `IllegalMoveError`.
2. `to` must be an empty point. Placing: `from` must be absent. Otherwise `from` must hold my stone and, when moving, be a neighbour of `to`.
3. Move the stone. `closed` = the lines through `to` that are now all mine (0, 1 or 2). Judge this **after** lifting the stone from `from`.
4. If `closed` is not empty, `take` is required and must be in `takeable`; otherwise `take` must be absent.
   `takeable` = the other side's stones that are in no mill; **if there are none, all of them**. Waiting stones can never be taken.
5. Closing two mills at once still takes one stone.
6. Update `hand`, `lost`, `ply`, `last`, `turn`, `keys` (4.6).
7. Decide the end. `they` = the other seat. First match wins:

| # | Condition | `over` |
|---|---|---|
| 1 | `on(they) + hand[they] < 3` | `{ kind: 'win', winner: seat, reason: 'two-left' }` |
| 2 | `hand[they] === 0`, `they` is moving, and none of their stones has an empty neighbour | `{ kind: 'win', winner: seat, reason: 'shut-in' }` |
| 3 | the newest key occurs 3 times in `keys` | `{ kind: 'draw', reason: 'threefold' }` |
| 4 | `keys.length > 50` | `{ kind: 'draw', reason: 'quiet' }` |

8. Events in order: `place`, `slide` or `fly`; `mill` and `take`; then `end` if over, else a `phase` for each seat whose phase changed, mover first.

`margin` is left out of the outcome: a shut-in can be won with fewer stones, and the shell would print a misleading "close one".

**Traps, stated once**

- Row 2 also applies **the moment placing ends**. The player who would slide first can lose without ever sliding (vector V6).
- A flying seat is never shut in. With flying off, three stones can be.
- Opening a mill and closing it again on a later turn is legal and takes a stone each time.
- Sliding a stone out of one mill straight into another counts: step 3 looks only at the new position.
- "All in mills" is judged after my move and before the take, on the other side's stones.
- The mover always wins or draws; a move can never lose the match for the player who makes it.

### 4.6 Draws

`keys` lists positions since the last placement or take, each `at + turn` (25 characters).

- A placement or a take: `keys = []`.
- A slide or flight without a mill: if `keys` is empty, start it with the position **before** the move; then append the position after it.

So `keys.length − 1` is the number of quiet moves in a row, both players together. **Fifty** of them (25 each) end the match in a draw;
the third visit to the same position with the same player to move does too. Both are automatic. The fifty is this app's convention, not a
traditional rule, and the rules page says so. Drawing by agreement is core's.

A match cannot run for ever: at most 18 placements, then at most 13 quiet runs of 50. `maxCommits: 700` covers every game.

### 4.7 The rules toggle

`fly` off (preset **No flying**): `flying` never happens. A player with three stones slides like anyone else and can be shut in. All else is the same.

### 4.8 Lengths, for judging tests

| Play | Games | Length in moves (min · median · max) | Results |
|---|---|---|---|
| random, Classic | 1,000 | 31 · 66 · 216 | 90 % won, 10 % drawn **(run)** |
| random, No flying | 1,000 | 34 · 68 · 185 | 86 % won, 14 % drawn **(run)** |
| Swell against Swell, Classic | 30 | 31 · 52 · 131 | 27 won, 3 drawn **(run)** |
| the same, another 100 | 100 | not recorded | 98 won, 2 drawn; starter won 59, second 39 **(run)** |

With perfect play the game is a draw. The starter's edge above is one small sample between weak players; `loser-starts` is enough.

### 4.9 Why-not lines

`whyNot(s, seat, { from?, to?, take? })` returns `{ line, pulse? }`. `explainIllegal` returns its `line`. First match wins.

| # | Situation | Line | Pulse |
|---|---|---|---|
| 1 | placing, my own stone tapped | "Stones stay put until all of yours are out." | |
| 2 | moving or flying, no stone chosen, empty point | "Tap one of your stones first." | my stones that can move, at most 5 |
| 3 | the other side's stone, no mill made | "No mill, no taking. That one stays." | |
| 4 | a chosen or placed stone aimed at an occupied point | "That point's taken." | |
| 5 | after a mill, a protected stone | "That one's safe inside its mill. Take a loose one." | its mill |
| 6 | after a mill, anything else | "You've made a mill. Take a ringed stone, or put yours back." | the ringed stones |
| 7 | moving, my stone without an empty neighbour | "That one's hemmed in." | |
| 8 | moving, target is not a neighbour | "One step at a time, along a line." | the chosen stone's empty neighbours |
| 9 | engine only: a mill without `take` | "That makes a mill. Choose a stone to take." | |

### 4.10 Head Start

One option: `{ id: 'one-stone', label: 'One stone', apply: () => ({}) }`. The **stronger** partner starts with 8 waiting stones:
`if (ctx.headStart?.optionId === 'one-stone') hand[otherSeat(ctx.headStart.forSeat)] -= 1`, and `odds` is that seat. An unknown id means no
head start.

Placing then ends at different times. If the stronger partner starts, their 8 are out first and they slide once while the other still
places a ninth; if they go second, both finish together. No special code: phases are per seat.

One stone is a lot. Between two equal Swell players the helped side won 74 of 100, the other 22, with 4 draws; with two stones it was 94 of 100
**(run)**. So there is no bigger option.

### 4.11 The Tide (`bot.ts`)

The kit's generic `alphaBeta`, one engine for all phases. 100 = one stone.

```ts
side(s, seat) = 100 × (on + hand)
              +  14 × closed mills
              +  open × (flying ? 18 : 22)        // two of mine and one empty; when moving, only if another of my
                                                  // stones stands next to the gap
              +  (flying ? 30 : 4 × empty neighbours of my stones − 6 × my stones with none)
evaluate(s, seat) = side(s, seat) − side(s, other)
```

**`order` both sorts and trims**, because flying with a choice of stone to take can offer several hundred moves:

- Score of a move: `+1000` if it takes, plus the worth of the taken stone (its neighbour count; per line of its own `+14` for three, `+10` for two and a
  gap, `+2` for one and two gaps); `+300` for each line through `to` that holds two of theirs (a block); `+20` for a line with one of mine and none of
  theirs; `+6` for one of theirs and none of mine; `+2 ×` neighbours of `to`.
- Keep at most **3 different stones to take** per step, then at most **24 moves** in all.

```ts
export const botSpec: BotSpec<MorrisState, MorrisMove> = {
  game: morrisGame,
  strategy: alphaBeta({ evaluate, order }),
  levels: tuneLevels({ ripple: { depth: 2 }, swell: { depth: 3 }, surge: { depth: 5 } }),      // the kit's times, slips and noise
};
```

What this did **(run)**: Swell beat Ripple 20–0; Surge beat Swell 17–3; Surge against Surge, 12 games, 4 drawn. Running alone on the server, Surge averaged
0.2 to 0.5 s a move and finished depth 5 in most positions, visiting 7,000 to 20,000 positions. A phone may be several times slower: expect
Surge to stop at depth 3 or 4 there, inside the kit's 900 ms box. How a level feels to a person has to be judged by playing.

Two notes for speed: compute "shut in" with an early exit, not by listing all moves; and do not build strings in `apply` beyond `at` and the key. If
Swell times out often under 4× throttling, lower the 24 to 16 before touching depth. Never raise `timeBoxMs`.

### 4.12 Feats (`def.feats(final, turns)`)

From `turns[].events` and `final`; at most four, in this order. A called or agreed match (`final.over === null`) can earn only the last two rows.

| `id` | When | `line` | `feed` | How often |
|---|---|---|---|---|
| `shut-in` | won by `shut-in` | "Left them nowhere to go" | yes | 17 of 120 |
| `three-back` | the winner had been down to three stones and flying | "Won with three stones left to fly" | yes | 24 of 120 |
| `untouched` | the winner lost no stone | "Never lost a stone" | no | 44 of 120 |
| `double-mill` | one move closed two lines | "Two mills with one stone" | yes | 0 of 120 |
| `running-mill` | one seat closed a mill by sliding or flying on 3 of its own turns in a row | "A mill that ran three times" | yes | 29 of 100 |

`seat` is the player who did it. The frequencies are bot games of mixed levels, the last row Swell against Swell **(run)**. `double-mill` needs care to build and a
careless partner, which is why it is worth a line in the feed.

### 4.13 Numbers in one place

9 stones (8 for the stronger partner with a Head Start) · fly at exactly 3 · lose at 2 · draw at the 3rd repeat or 50 quiet moves · notice from 40 · commit floor
10 each (core) · tap box 46.9 px · bot depth 2 / 3 / 5, 3 takes, 24 moves · end hold 500 ms.

---

## 5. Data model

The module writes **no documents itself**. Core stores everything under the module's id.

| Collection | Contents | Written by | Privacy |
|---|---|---|---|
| `table-morris.matches/{matchId}` | match envelope with `MorrisState` | core, compare-and-set on every commit | both partners |
| `table-morris.turns/{matchId}.{nnnn}` | move text such as `e3-e4xb6`, events, note | core | both partners |
| `table-morris.solo/{memberId}.{slot}` | practice game | core | private to its author |
| `table-core-kit.index`, `.results`, `.comfort` | lobby rows, results, preferences | core and shell | as in core's spec |

- **Both tap at once:** only the seat to move can commit, and compare-and-set refuses a second write from a reloaded or second device; the shell says the table
  moved on.
- **Channel:** only a complete proposal travels as a ghost, on core's channel, while both are present. `pending` is never sent.
- **Version:** any change to the state, the move text or a rule bumps `version`. `size` is in the state from version 1 so that six stones needs no bump.

Example after `d6 d7 b2 e3 b6 a7 f6xa7`, seat 0 having started (seat 0 closed the middle top line and took `a7`):

```json
{ "size": "nine", "fly": true, "at": ".1.000...........10.....", "hand": [5, 6], "lost": [0, 1], "odds": null,
  "turn": 1, "first": 0, "ply": 7, "keys": [], "last": { "to": 5, "take": 0 }, "over": null }
```

---

## 6. Content needed

All strings live in `content.ts`. Tone: warm, short, a little dry. Never "you lost", "captured", "killed", "man" (outside the title), or anything about speed.

### 6.1 Rules pages (five, final text; the builder adds demos)

Body at most 320 characters, title at most 32; a unit test checks both. Demos are small static boards in the 328 × 200 box with at most one 2-second loop.

| # | Title | Body | Demo |
|---|---|---|---|
| 1 | Three in a line | "Get three of your stones along one drawn line and you've closed a **mill**. Every mill lets you take one of the other side's stones.\n\nLeave them with two stones, or with nowhere to go, and the game is yours." | a third stone closing the top line |
| 2 | First, set them out | "You each have nine stones. Take turns to set one on any empty point.\n\nMills count already, so block as well as build. Nobody slides until their own nine are out." | stones appearing in turn |
| 3 | Then slide | "Move one stone one step along a line.\n\nYou may **open** a mill and **close** it again later. It takes a stone every time, so a mill that keeps running is worth protecting." | a mill opening and closing |
| 4 | What you may take | "• Any stone that is **not** in a mill\n• If all of theirs are in mills, any of them\n• One stone, even if you close two mills at once\n• Never a stone still waiting beside the board" | a protected mill, a loose stone ringed |
| 5 | Three left? Fly | "Down to three stones, yours can **fly** to any empty point. The *No flying* twist leaves this out.\n\nIt's a draw if the same position comes up three times, or after fifty moves in a row without a mill. The fifty is our own house rule." | a stone hopping across |

If the shell's `rulesBlocks` does not render `*italics*`, write the preset name plainly.

### 6.2 Rule spec, presets, Head Start

| Item | Text |
|---|---|
| toggle `fly` | label "Flying", on "Three stones may fly", off "No flying"; default on |
| preset `classic` | "Classic" · "Nine stones each. Down to three, they fly." |
| preset `no-flying` (twist) | "No flying" · "Three stones still have to walk." |
| preset `quick` (later) | "Six men" · "Two squares, six stones, done by the time the kettle boils." |
| Head Start `one-stone` | "One stone" · chip "Head Start: {name} has 8 stones" |

### 6.3 Log lines (`describe`)

`{a}` is the name of `seat`, `{b}` the other name, places as in 4.1.

| Event | Line |
|---|---|
| `place` | "{a} sets a stone, {place}." |
| `slide` | "{a} slides, {from} to {to}." |
| `fly` | "{a} flies, {from} to {to}." |
| `mill`, one line | "That closes a mill." |
| `mill`, two lines | "Two mills with one stone." |
| `take` | "{a} takes {b}'s stone, {place}." |
| `phase` moving | "{a}'s stones are all out. Time to slide." |
| `phase` flying | "{a} is down to three stones, and they can fly." |
| `end` two-left | "{b} is down to two stones. That settles it." |
| `end` shut-in | "{b} has nowhere left to go." |
| `end` threefold | "The same position three times. A draw." |
| `end` quiet | "Fifty moves without a mill. A draw." |

Example: "Sam slides, inner top left to inner top. That closes a mill. Sam takes Robin's stone, middle left."

### 6.4 Coach lines (`def.coach`, first that applies)

1. A point where the other side closes a mill next turn, and I can fill it: "They have two in a line and a gap. Worth filling."
2. I can close a mill now: "There's a mill here for you. Look for two in a line."
3. My first stone: "Set a stone on any empty point. The middle ring has the most ways out."
4. Placing: "Two lines at once is hard to block."
5. First slide: "Tap a stone, then a dot next to it."
6. I have a closed mill and am moving: "Open a mill and close it again. It counts every time."
7. Flying: "Yours can land on any empty point now."

Otherwise null, and the shell uses its general lines.

### 6.5 Result card and manifest

- `scoreLines`: "Stones left" `[scores]`; "Stones taken" `[lost[1], lost[0]]`; with a Head Start also "Started with" `[9, 8]` or `[8, 9]`.
- `feature.ts`: title "Nine Men's Morris", tagline "Three in a line takes a stone.", icon `🪨`, keywords `morris, mill, mills, merels, stones, line, board`, shelf `board`,
  minutes 10–20, models versus, async, solo; solo play full and offline.
- Passport stamp for `table-nook`'s table, if its owner wants one: "Millwheel Landing" · "Round it goes, and takes another." · round, accent.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

The module calls no platform service. `scoreLines` and `feats` are its only inputs to core's result pipeline.

- **Rewards** (weight 2): a finished partner match with both seats at 10 commits or more pays 8 Shells each and 10 Bond XP, the same whoever won. First finished partner
  match: passport stamp, 10 Shells each, 1 Pearl, 20 XP. Solo: 1 Shell, at most 5 a day across the table. In 100 equal bot games the fewest commits by one seat was 11, with a Head Start 10
  **(run)**, so the catalog's floor of 10 fits Classic. It does **not** fit six stones, where it was 7; see 11.5 A8.
- **Notifications:** core's one "your turn" per turn, replaced, not stacked. Nothing for a proposed move or an unfinished mill.
- **Feed:** core's one line per finished partner match, with the first `feed: true` feat. Never solo.
- **Stats** (core): played, wins each, draws, who started, by preset, Head Start matches apart, solo by level. No ratings, no streaks.

---

## 8. Juice and delight

**The first thirty seconds.** You tap the rock and a stone lands with a click. By the third stone the board shows you two in a line and a gap, and closing that line draws a
bright stroke through all three. Then the rings appear on your partner's stones and you get to choose which one goes.

**After a month.** Placing turns out to decide a lot, so rematches start with ideas from last time. A running mill is a thing to build and to break; three flying stones turn a lost match round; Head Start
keeps an uneven pair honest; *No flying* and later six stones change the plan without new rules to learn.

| Moment | Look | Sound | Haptic |
|---|---|---|---|
| Choose a stone | kit ring, dots fade in | none | `tap` (kit) |
| Place, slide | kit `place`, `move` | kit's click and slide | shell's `light` on commit |
| Fly | kit `hop`, with a small shadow | kit's hop | as above |
| Mill, before choosing | the line lights up, ringed stones pulse once | `sfx.play('tick', { pitch: 1.2 })` | `tap` |
| Mill played | stroke draws through the three stones | `combo`, two semitones higher for each turn in a row that closes a mill, at most +8 | none |
| Taken | the stone lifts, fades and appears in the taker's tray, whose numeral pops 1 → 1.2 → 1 in 160 ms | kit `pop` | `medium`, on my own take only |
| Phase changes | the chip crossfades; **Flying** bobs once by 3 px | `sfx.play('levelup', { volume: 0.4 })` for Flying | none |
| Shut in | the trapped stones give one shrug (`pulse`) | `sfx.play('place', { pitch: 0.7 })` | none |

- **The running mill sings.** Open, close, open, close: the chime climbs each time, on both phones and in Catch-up.
- **Restraint.** Nothing idles on the board. Losing a stone has no sad sound.
- The rising pitch is computed from the last turns' events in the View; if they are not at hand, play the plain `combo`.

---

## 9. Accessibility and settings

- Sides differ in lightness **and** in the kit's stone pattern, never in colour alone. Phases are words.
- `describeCell`: "Middle top: Sam's stone, in a mill." · "Inner left: empty." · while choosing: "Outer left: Robin's stone, you can take it." or "…, safe in a mill." The kit adds
  "last move" and "you can go here".
- Every point has a tap box of about 47 px at 360 px width; **Put it back** is 44 px high.
- Keyboard and switch: the kit's roving focus moves by direction as drawn; Enter does what a tap does; Escape puts the stone back.
- When a mill is waiting, the mill row is a polite live region, so its sentence is spoken once. Each commit is spoken once from the shell's log.
- Trays have one spoken label each: "Robin: 4 stones waiting, 1 taken, placing."
- Reduced motion or speed "off": the kit's cross-fades; the stroke appears whole; no pulse, bob or pop.
- Text at 200 %: tray numerals and chip wrap under the stones, the mill row wraps, the board shrinks. Nothing scrolls sideways.
- Settings are core's comfort sheet. `comfort: { looks: BOARD_LOOKS }`. The module adds none.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs table-morris` is clean: types, every vector of 11.4, bot tests and the fuzz runs.
2. A mill can be closed while placing, moving and flying, and each time exactly one stone is taken, also when two lines close at once.
3. A stone in a mill cannot be taken while a loose one exists; when all are in mills, any can. Tapping a protected stone shows its line and commits nothing.
4. Opening and re-closing the same mill takes a stone each time.
5. A player reaching three stones sees **Flying** and dots on every empty point; the other player still slides. With *No flying* neither happens.
6. A player with all stones out and no move loses at once, including when the last stone is placed.
7. The third repeat of a position and the 50th quiet move end the match as a draw by themselves, each with its own line. A mill on what would be the 50th quiet move is not a draw.
8. Async: a move that closes no mill shows a faint stone and commits nothing until **Play**. A move that closes one shows rings and no **Play** until a stone is chosen; another ringed stone
   may be chosen before **Play**.
9. Live and solo: a plain move commits on one tap; a mill commits on the tap that chooses the stone; the Undo chip takes back the whole move, stone and all.
10. **Put it back** returns the board to the start of the turn, with nothing written. Leaving the screen in that state does the same.
11. Both phones show the board the same way up, and the same stones at the same points after every commit.
12. **Two phones.** A and B, both present, play the 29-move match of 11.3. After each move the 24 points agree on both phones. The starter closes the last mill, the other has two stones,
    both see the same result card, "Stones left" 6 and 2, one result record exists, each partner is paid once, and the rematch is started by the loser.
13. After an unseen move with a mill, the partner gets one notification and Catch-up plays one move: slide, line, take, with the mover's paw.
14. Head Start: the stronger partner shows 8 waiting stones, may slide while the other is still placing, and each tray shows its own phase.
15. Solo works in airplane mode at all three levels; the Tide closes a winning mill, answers within 2.5 s at Surge on a mid-range phone, and the page stays responsive meanwhile.
16. A match ended by "Call it" or agreement shows a still board and does not crash with `view.over === null`.
17. At 360 × 640 in both themes both trays, the whole board and the turn bar are visible with no scroll in either direction; checked on screenshots, one of them with the mill row.
18. Keyboard only: place, slide, fly, choose a stone to take and put it back are all possible. With reduced motion no stone travels.
19. The module writes no documents and imports only `@/core/*`, the four kits and its own files. No interface string contains a point label such as "d6".

---

## 11. Build notes

### 11.1 Size and files

Size M: about 640 lines of module code, 330 of tests, 80 of `e2e.play.mjs`. One engineer, one focused session, once the kits exist.

```
src/features/table-morris/
  feature.ts       manifest (6.5)                                                              ~15
  App.tsx          <TableGameScreen def={def} />                                                ~5
  def.ts           game, ruleSpecs, presets, headStarts, rulesPages, View, bot, scoreLines,
                   feats, coach, layout, comfort                                               ~65
  board.ts         BOARDS, LINES, neighbours, labels, placeName. Plain data                    ~50
  geometry.ts      BOARD_GEOMETRY from the board kit (11.2). Never imported by the worker      ~20
  rules.ts         engine, phase, steps, takeable, encode/decode                               ~170
  words.ts         describe, whyNot, coach, feats                                              ~110
  View.tsx         tap table, pending, marks, strokes, animation mapping                       ~190
  Tray.tsx         waiting and taken stones, phase chip, mill row                              ~70
  bot.ts           evaluate, order, botSpec                                                    ~60
  bot.worker.ts    serveBot(botSpec)                                                            ~3
  content.ts       every string; demos.tsx: five small boards                                  ~120
  *.test.ts        11.4                                                                       ~330
  e2e.play.mjs, README.md
```

`board.ts`, `rules.ts`, `words.ts` and `bot.ts` run in the worker: no React, no SDK; only type imports from the kits except `IllegalMoveError`, `otherSeat` and the bot kit's own helpers.
`connectBot(() => new Worker(new URL('./bot.worker.ts', import.meta.url), { type: 'module' }), botSpec)` appears only in `def.ts`,
in `bot: { connect, levels: [...BOT_LEVELS], card: (level) => levelCard(botSpec, level), lines: TIDE_LINES }`.

Build order: `board`, `rules` and vectors → `words` → `def` with a static `View` → taps and `pending` → animation → trays → bot → demos, e2e, screenshots.

### 11.2 Geometry

The board kit now exports `graphBoard(nodes, links, { width: 700, height: 700 })`. With the 24 centres of 4.1 and the 32 neighbour pairs it gives 100-unit tap boxes. It draws one line per
**pair**, so replace that field: `{ ...graphBoard(…), lines }`. The worker must not import the board kit, so this lives in `geometry.ts` and `board.ts` keeps only plain data.
The result is `{ kind: 'graph', width: 700, height: 700, cells, lines, neighbours }` with cells `{ id, x, y, r: 40, w: 100, h: 100, shape: 'circle', label }` and one entry in `lines` per
**line** of `LINES` (first to last point), so joints are clean. `label` is the place name, not `d6`.

### 11.3 `e2e.play.mjs`

M is whoever's turn bar says it is their go in a fresh Classic match; O is the other. Both stay in the match, so taps commit; press **Play** whenever it is shown. Tap points by `data-tb-cell`.

1. A: New game → Partner → Classic. `shot('fresh')` on both.
2. Play, M first, strictly alternating:
   `d6 d7 b2 e3 b6 a7 f6xa7 b4 f2 c3 d2xb4 d3xb6 b6xd7 f4 d5 a4 b4xa4 e5 b4-c4 f4-e4xc4 b6-b4 e4-f4 d6-b6xf4 e3-e4 d5-d6xd3 c3-e3xf6 f2-f4 e4-d1 f4-f2xe5`
3. After each move compare the occupied points on both phones. Before the take in `f6xa7`: assert the mill row on M, nothing new on O, `shot('mill')`; tap **Put it back**, assert the start position, then play it again.
4. After move 25 O's tray says **Flying**; `c3-e3` is a flight. After move 29 both show the result: stones left 6 for M, 2 for O. `shot('result')` in both themes.
5. O taps Rematch; O has the first move.
6. A: Practice → Ripple → go offline → place a stone; expect an answer within 3 s.

### 11.4 Tests

All **(run)** against the reference engine. Seat 0 starts. `at` is written rank by rank; only the parts that matter are listed.

| # | Moves from the start | Expected |
|---|---|---|
| V1 mill while placing | `a7 d6 d7 f6 g7xf6` | `at` `000.1...................`, hand `[6,7]`, lost `[0,1]`, turn 1; events place, mill `[0]`, take 5 |
| V2 take is compulsory, and only after a mill | V1 with the last move `g7`; `g7xa7`; `c3xf6` | all illegal |
| V3 all in mills | `a7 b6 d7 d6 a1 f6xa1`, then the legal moves to `g7` | `g7xb6`, `g7xd6`, `g7xf6` |
| V4 protected | V3's moves, then `c3 g4`, then the legal moves to `g7` | only `g7xg4` |
| V5 two lines, one stone | `a7 b6 g7 f6 d6 b2 d5 c3 d7xb6` | mill `[0,11]`, one take; hand `[4,5]`, lost `[0,1]` |
| V6 shut in as placing ends | `e5 c5 c4 d5 e4 a4 c3 b4 d3 f4 d2 g4 f2 e3 a1 b2 g1 d1` | seat 1 wins, `shut-in`, ply 18 |
| V7 threefold | `a7 b6 d6 d7 g7 f6 c5 e5 d5 c4 b4 a4 e4 f4 g4 c3 d3 e3`, then `b4-b2 a4-a1 b2-b4 a1-a4` twice | draw, `threefold`, on the last move; 9 keys |
| V8 whole match | the 29 moves of 11.3 | seat 0 wins, `two-left`; `at` `...00.....0......1000.1.`; lost `[3,7]`; seat 1 enters `flying` on move 25 |
| V9 same, seat 1 starts | the same | mirrored: seat 1 wins, `at` `...11.....1......0111.0.`, lost `[7,3]` |
| V10 no flying | V8 with `fly: false` | `c3-e3xf6` is illegal |
| V11 Head Start, the short side starts | seat 0 has 8: `a7 b6 d6 d7 g7 f6 c5 e5 d5 c4 b4 a4 e4 f4 g4 c3` | hand `[0,1]`; seat 0 `moving` with `b4-b2`, `e4-e3`, `g4-g1`; seat 1 `placing` |

Single positions: all stones out, seat 0 to move, flying on unless stated.

| # | Seat 0 · seat 1 | Move | Expected |
|---|---|---|---|
| P1 running mill | `a7 d7 g7 b2` · `c5 e5 c3 e3 f2` | `d7-d6 f2-f4 d6-d7xc5 f4-f2 d7-d6 f2-f4 d6-d7xe5` | two takes from the same line; seat 1 ends flying with 51 legal moves |
| P2 quiet draw | as P1 with 50 distinct dummy keys | `b2-d2` | draw, `quiet`; with 49 keys, not over |
| P3 a mill beats the count | `a7 d6 g7 b2` · `c5 e5 c3 e3 f2`, 50 keys | `d6-d7xc5` | not over, `keys` empty |
| P4 shut in, flying off | `d7 a4 g4 d2` · `a7 g7 a1` | `d2-d1` | seat 0 wins, `shut-in`; with flying on, not over and seat 1 has 51 moves |
| P5 down to three | `a7 d6 g7 b2` · `c5 e5 c3 e3` | `d6-d7xc5` | seat 1 `flying`, 51 moves; with flying off, `moving`, 6 moves |
| P6 down to two | `a7 d6 g7 b2` · `c5 e5 c3` | `d6-d7xc5` | seat 0 wins, `two-left` |
| P7 protected when moving | `a7 d6 g7 b2` · `c5 d5 e5 f2` | takes for `d6-d7` | only `f2`; without `f2`, all three |
| P8 flying into a mill | `a7 g7 d3` · `c5 e5 c3 e3` | — | 54 legal moves, four of them `d3-d7` with a take |
| P9 illegal steps | P1's position | `d7-d5` · `b2-f2` · `c5-c4` · `d6` | all illegal; on a fresh board so is `a7-d7` |

Move counts to depth 1, 2, 3: fresh board **24, 552, 12,144**; P1's position **5, 49, 495**.

Also test:

- `board`: 24 points, 16 lines, 32 links, the neighbour counts of 4.1, two lines per point, symmetric neighbours, 24 different place names.
- `encode`/`decode` round trip for every legal move of 200 random positions; `decode('d4')`, `''`, `'d6x'`, `'a7-d7-g7'` throw. `apply` on a deep-frozen state.
- `whyNot` for each row of 4.9; `describe` for each row of 6.3; `coach` for each row of 6.4; page and title lengths.
- `feats`: V6 → `shut-in`; V5 followed by any finish → `double-mill`; V8 → no `three-back`; a called match → no win feats; `running-mill` needs three turns in a row.
- **Fuzz**: `fuzzSelfPlay`, 300 games each for flying on, flying off and Head Start for each seat, `maxCommits: 700`. Invariants: `on + hand + lost` is 9 (8 for the short side); `at` has 24 characters; `keys.length ≤ 51`;
  `keys` is empty while the player who just moved has stones waiting; JSON under 4 KB; every game finishes.
- `bot`: `evaluate(s, 0) === −evaluate(s, 1)`; with slips and noise at 0 every level wins P6's position at once with `d6-d7` and any take, plays `d2-d1` in P4 with flying off, and answers `a7 d6 g7` with
  `d7` **(run)**; `order` never returns an empty list, and every step that closes a mill keeps at least one take unless more than 24 moves rank above it; Swell beats Ripple in at least 16 of 20 seeded games.

### 11.5 Kit assumptions and fallbacks

| # | Assumption | If it does not hold |
|---|---|---|
| A1 | `Board` accepts a hand-built `graph` geometry, `strokes`, `piece="stone"` and the anim step `line`. | Draw strokes in `underlay`; replace `line` by a `pulse` of the three stones. |
| A2 | `view` stays at the pre-commit position while `playing` is set, and the animator holds its last frame. | Keep a local `shown` token array, as `table-four-in-a-row` does. |
| A3 | `propose` of an equal move after 350 ms commits, and a different move replaces the proposal. | **Play** still works; nothing else changes. |
| A4 | The shell ignores an unknown preset id. | Core must leave `quick` out of the catalog row until it ships. |
| A5 | `def.coach`, `ViewProps.hint` and `layout.ownSounds` exist. **True.** | – |
| A6 | Live policy commits on the first complete `propose`. | If it previews instead, the same View shows **Play**; no change. |
| A7 | `semitones` is exported from `@/core/fx`. | `Math.pow(2, n / 12)`. |
| A8 | The commit floor (10) is per game, not per preset. | True today, and too high for six stones: some of those games end with 7 commits a side **(run)** and would pay nothing. Before shipping `quick`, ask core for a floor per preset, or 6 for the game. |

If a kit is missing at the end of the session, finish `board`, `rules`, `words`, `bot` and `content`, which need only types, and say exactly what could not be checked. Never create files in a kit's folder.

### 11.6 Risks

| Risk | Mitigation |
|---|---|
| Players miss that they must take a stone | mill row with a sentence, rings, one pulse, coach line, and no **Play** until it is done |
| The half-made mill gets out of step with the shell | `pending` is one small value, cleared on every change of `view`, `playing` and `interactive`; it is never proposed |
| Rule corners (all in mills, blocked at the end of placing, per-seat phases) | vectors V3–V6 and V11 before any View work |
| Search too wide when flying or taking | the two trims in `order`; check under 4× CPU throttling |
| Confusing dots when flying (up to 18) | small `legal` dots; hidden by the learner-hints setting |
| Slow endgames | fifty-move and threefold draws with a visible notice; agreed draws from the menu |

### 11.7 v1 and later

**v1 (must have):** Classic and No flying; all three phases per seat; mills, protection and the all-in-mills exception; both ways to win, both automatic draws; partner mode async and live; solo at three levels,
offline; Head Start; trays, phase chips, mill row, strokes, animation; why-not and coach lines; five rules pages; feats; all tests and the two-phone script.

**Later, in this order:**

1. **Six men** (`quick`): `size: 'six'`, no flying, board drawn from the same ids with the view cropped to 500 × 500 (subtract 100 from x and y). Lines 1, 2, 5, 6, 9, 10, 13, 14; rings are called "outer" and "inner", so its events carry
   `six: true` for `describe`. Fresh-board counts 16, 240, 3,360. Test match: `e5 d3 f4 c4 c5 d5 d6 b4 f6 b6 f2xb6 e4 f2-d2 b4-b6 d2-f2xd5 b6-b4 d6-d5xc4 b4-c4 d5-d6 d3-e3 d6-d5xc4`, seat 0 wins, lost `[0,4]` **(run)**. Needs A8 settled.
2. Us vs the Tide and one-phone mode when core and shell enable them (test only).
3. A replay of the finished match with a mark at each mill, from `session.history()`.
4. A "two mills take two while placing" toggle for couples who grew up with that rule.

Never: clocks by default, ratings, streaks, wagered Shells, or copy that teases a slow or losing partner.

### 11.8 Changes (review of 26 December 2026)

Rules, state, codes and bot are unchanged; vectors V1 to V11 and P1 to P8 (positions, results, legal moves) and the move counts to depth 3
were replayed by a separate small engine and hold. Changed: 11.2 uses the kit's `graphBoard` with our own `lines`, in a new `geometry.ts` outside the worker's files; 11.1 names the bot's
`card` and `lines`.
