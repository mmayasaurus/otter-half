# Dominoes — `table-dominoes`

Kind: feature · Size: M · Priority: 2 · Depends on: `table-core-kit`, `table-shell-kit`, `table-bot-kit`,
`table-dice-kit` (`PipFace` only)
Route: `/f/table-dominoes` · Folder: `src/features/table-dominoes/` · Domain overview:
`docs/specs/table/_overview.md` (cited as **Overview §n**) · Reference module for file layout and wiring:
`table-four-in-a-row.md` §11.2.

Precedence: where this file and a kit's own spec or `docs/PLATFORM.md` disagree on a call name or a prop, the
kit and the platform win; the rules, shapes, numbers and copy here still hold. Section 11.6 lists every kit
assumption with its fallback.

Originality: this is the traditional two-hand Draw game under its generic name. The set, the table, the words
and the layout are ours; no commercial set's look, pip colours, wording or sound is copied.

Numbers marked **(measured)** come from a small reference implementation of sections 4 and 3.4 that was run
while writing this spec: 2,000 to 4,000 simulated games per row, and about a million chain layouts. The golden
vectors in 11.4 come from the same program.

Sample names: **Sam** (phone A, seat 0) and **Robin** (phone B, seat 1).

---

## 1. Summary and fantasy

Twenty-eight tiles of dark river slate, their pips inlaid with shell, are turned face down on the driftwood
table and stirred with two paws. You and your partner take seven each and build one winding chain between you,
matching end to end, until somebody lays their last tile or the chain jams solid.

It works for two because every tile you lay is a small message: you are choosing which numbers your partner has
to live with. In the first thirty seconds you see seven tiles stand up in your rack, the highest double thump
onto the table by itself, and the tiles you can play lift to say hello. After a month it is still interesting
because it becomes a game of reading each other. "Robin had no fives when they drew" is on the table for both
to see, and jamming the chain on purpose, one pip ahead, is a story you will tell at dinner.

---

## 2. Modes and two-player model

Versus, turn-based, hidden hands and a hidden boneyard, luck and skill mixed.

| Mode (`TableMode`) | Seats | v1 | When the partner is away |
|---|---|---|---|
| `partner` | Sam vs Robin, two phones | yes | Async turns. A turn is lay, or draw then lay. Live behaviour switches on by itself while both are in the match. |
| `solo` | me vs the Tide | yes | Fully offline, three levels, never posted to the feed. |
| `tabletop` (one phone) | Sam vs Robin on one device | when the kits ship it (`TABLE_CAPS.tabletop` is false in v1); the shell's pass-the-phone curtain is required because hands are hidden | Not applicable. |

There is no clock, no team mode and no channel of our own.

### 2.1 How long a match is

Draw games have many short turns. Choose the preset by how you are playing, not by habit. All figures are
averages **(measured)**, Swell against Swell.

| Preset | Rounds | Commits | Handovers between seats | Good for |
|---|---|---|---|---|
| Just one round | 1 | 21 | 16 | async over a few days; a coffee |
| Quick to 50 | 6 | 126 | 98 | one sitting |
| Classic to 100 | 12 | 254 | 197 | a long evening, both here |
| Block game to 50 | 12 | 161 | 140 | one sitting |

The preset blurbs (6.3) say this in plain words. **Just one round** is an addition to the catalog's three
presets, made because even the 50-point game is close to a hundred handovers when nobody is in the room.

### 2.2 What syncs, and how

The module writes nothing itself. Core seals the whole state inside the shared match document
`table-dominoes.matches/{matchId}` and commits with compare-and-set; the shell gives this View a masked state
from `viewFor`. As Overview §5 says, this is an honour table: hiding is done by the interface, not by
cryptography. No private documents are used for a partner match, because a player must be able to draw while the
other is offline. Solo state lives in core's private solo document. Hidden-information games never send or show
ghosts, so nobody sees what the other is considering.

| Moment | The mover's phone | The other phone |
|---|---|---|
| My go, something fits | Tiles that fit stand 8 px proud. Tap one; if it fits both ends, tap an end. **Play** commits (async) or it commits at once with an undo chip (live, solo). | Async: nothing yet. Live: "Sam's go · Sam's here". |
| Tile laid | It flies from the rack to the end of the chain. | Async: one "your turn" note; Catch-up replays the lay. Live: it lands in about a second. |
| Nothing fits, tiles to draw | A wide **Draw** button. One press draws until something fits or two tiles are left; the tiles flip into my rack one by one. | The same number of tile backs slide to the opponent strip, with a count: "Sam drew 3". Faces are never shown. |
| Nothing fits, nothing to draw | A pass happens by itself in the same commit (4.6). | "Sam passes" as its own step. |
| Round ends | Round card with both hands face up and the points. The winner presses **Deal round 4** and leads. | The same round card, waiting until it is dismissed with **On to round 4**, even if the winner has already dealt and led. |

**Offline.** The board can be read; `play` returns `offline` and the shell holds the move and offers
**Try again**. Online, core hands over my own batch before the write has landed (Shell §4.7), so drawn tiles
travel face down and turn over only once `session.busy` is false. Nobody sees a tile and then loses signal. **Both press at once** cannot happen: only one seat is ever to move.

**Undo.** A lay can be taken back until the partner has seen it. Draws, deals, passes and any lay that ends the
round can never be taken back (4.8).

---

## 3. Screens and flows

The lobby, new-match sheet, turn bar, Catch-up, move log, result card, rules sheet and comfort sheet are the
shell's. This module supplies `View`, one overlay inside it (the round card) and content.

### 3.1 The match screen: regions of `View`

Portrait. `W` is the content width (viewport minus 32 px; 328 at a 360 px phone), `H` is `--table-view-h`
(about 436 at 360 × 640). Top to bottom, with 6 px between regions:

| Region | Height | Contents |
|---|---|---|
| **Opponent strip** | 44 px | Left: their hand as overlapping tile backs (12 × 24 px, 6 px step, at most 10 drawn) and the count as a numeral. Middle: missing-number chips (3.3). Right: the boneyard as a small stack and its count, "Boneyard 9". |
| **Chain area** | `H − 110 − rack` | The snake (3.4), centred, with the two end markers. |
| **Action strip** | 48 px | Exactly one of the states in 3.2. |
| **Rack** | 96, 168 or 208 px | My tiles (3.3). |

The three 6 px gaps make the fixed part 44 + 48 + 18 = 110 px. `layout.minViewPx` is 400: at 400 px the
chain area is 82 px with the largest rack, and the layout still fits **(measured)**. If `H` is smaller still,
the opponent strip's chips are hidden first, then the chain area scrolls vertically inside itself, opened at
the newest tile. The page itself never scrolls.

### 3.2 Action strip states

First matching row wins.

| State | Shows |
|---|---|
| `playing` or not `interactive`, and not between rounds | "Your tiles: 6", quiet text |
| Picked tile fits two different ends | Two buttons side by side: **Left end · 5** and **Right end · 2** |
| `legal` is only `draw` | Primary button **Draw until one fits** with the line "9 left to draw" (`bones.length − 2`) |
| I lead an empty table | "You lead. Any tile you like." |
| Otherwise on my go | "Tap a raised tile." while `hints`; else "Your tiles: 6" |

The Draw button calls `propose({ t: 'draw' }, { direct: true })`, which the shell commits at once. It carries
the small note "Can't be taken back".

### 3.3 Rack, tiles and strips

A tile is a rounded rectangle, 2:1, with a centre groove and a `PipFace` in each half (size 0.86 of the half).
Rack tiles stand upright with the higher half on top.

| Tiles in hand | Rows | Tile (w × h) | Rack height | Tap box per tile |
|---|---|---|---|---|
| 1–6 | 1 | 44 × 88 | 96 | 54 × 96 |
| 7–12 | 2, first row `ceil(n/2)` | 38 × 76 | 168 | 54 × 80 |
| 13–21 | 3, rows of up to 7 | 31 × 62 | 208 | 46 × 66 |

Twenty is the most a hand can hold (7 dealt plus 13; the usual ceiling is 19), so three rows always suffice.
Tile sizes never change with viewport width; columns share the extra space.

- **Order.** By tile id (0-0, 1-0, … 6-6) by default. The strip label "Your tiles" is a button that cycles
  *low to high*, *by number that fits first*, and is remembered per viewer in `localStorage` under
  `table-dominoes.sort` (try/catch, a convenience only). Drawn tiles take their sorted place after a 600 ms
  glow.
- **Playable tiles** stand 8 px proud with a line under them. The others are drawn at 60 % opacity but stay
  tappable; a tap explains why (6.2).
- **Picking.** Tap a tile that fits one end: it is proposed at once. Fits two different ends: it is picked, both
  end markers pulse, and the strip shows the two buttons. If **both ends show the same number**, never ask: use
  the end whose arm has fewer tiles, right on a tie (the two choices are equal in play). Tapping the picked
  tile again, or empty table, puts it down.
- **Proposed.** The tile leaves the rack and appears at 55 % opacity with a dashed outline in the slot on the
  chain. Tapping it, or **Play**, commits. Tapping another rack tile replaces the proposal.
- **Missing-number chips.** Under the opponent's count: "no 5 · no 2", from `voids` (4.7). They are always
  shown, for both players, about both players (mine appear at the right of the action strip as "Robin knows:
  no 4"). This is public information a careful player would remember; over a match played across days, showing
  it is fairer than testing memory. The Tide uses the same facts and no others.

### 3.4 The snake layout (`layout.ts`, pure)

All positions are in units `u`; `u` is **half a tile's length and exactly one tile's width** (a tile is 2u × 1u).
The table is `C = floor(W / u)` units wide. `y` grows downward; row 0 is the opening tile's row.

Ideas: the opening tile sits in the middle and never moves in the grid. The right arm runs right, then turns
down and runs back, and so on. The left arm is laid by the same function in a frame rotated by 180°, so it runs
left, turns **up** and runs back. The arms therefore live in different half-planes and cannot collide, and
adding a tile to one arm never moves any other tile in the grid.

```ts
export interface Placed { id: number; x: number; y: number; dir: 0 | 90 | 180 | 270; cross: boolean; a: number; b: number }
// x, y: centre in units. dir: the way the arm is travelling. a: the half nearer the opening tile, b: the outer half.
// cross: drawn across the line of travel. id −1 is an empty "next tile" slot.
interface Item { id: number; a: number; b: number }

function arm(items: Item[], x0: number, crossFirst: boolean, C: number): Placed[] {
  let x = x0, y = 0, dx = 1, bottom = crossFirst ? 1 : 0.5, fresh = false;
  const out: Placed[] = [];
  for (const it of items) {
    const isDouble = it.id >= 0 && it.a === it.b;
    const len = isDouble && !fresh ? 1 : 2;                 // a crosswise double takes one unit of the row
    const room = dx > 0 ? C - x : x;
    if (fresh || room >= len) {                             // lay along the row
      const cross = isDouble && !fresh;                     // the first tile after a corner always lies along
      out.push({ id: it.id, x: x + dx * len / 2, y, dir: dx > 0 ? 0 : 180, cross, a: it.a, b: it.b });
      x += dx * len;  bottom = y + (cross ? 1 : 0.5);  fresh = false;
    } else {                                                // turn the corner: this tile stands in the column
      out.push({ id: it.id, x: x - dx * 0.5, y: bottom + 1, dir: 90, cross: false, a: it.a, b: it.b });
      y = bottom + 2.5;  bottom = y + 0.5;  dx = -dx;  fresh = true;
    }
  }
  return out;
}

export function layout(line: LineTile[], start: number, C: number) {
  const s = line[start], cross = s.l === s.r, len = cross ? 1 : 2, left = Math.floor((C - len) / 2);
  const opening = { id: s.id, x: left + len / 2, y: 0, dir: 0, cross, a: s.l, b: s.r };
  const slotL = { id: -1, a: line[0].l, b: line[0].l }, slotR = { id: -1, a: line.at(-1)!.r, b: line.at(-1)!.r };
  const R = arm([...line.slice(start + 1).map(t => ({ id: t.id, a: t.l, b: t.r })), slotR], left + len, cross, C);
  const L = arm([...line.slice(0, start).reverse().map(t => ({ id: t.id, a: t.r, b: t.l })), slotL], C - left, cross, C)
    .map(p => ({ ...p, x: C - p.x, y: -p.y, dir: (p.dir + 180) % 360 }));      // rotate the frame back
  // The last element of each arm is its next-tile slot. top and bottom bound every tile AND both slots,
  // using the half extents below.
  return { tiles, slots: { L: slotOfL, R: slotOfR }, top, bottom };
}
```

`fresh` is what keeps corners safe: the tile after a corner starts under the corner tile and must be 2u long to
clear it, so a double there lies along the row instead of crosswise. A double that falls **on** a corner stands
in the column like any other tile. Half extents: a tile that is `cross`, or whose `dir` is 90 or 270, is
0.5 × 1; otherwise 1 × 0.5. (A double can only be `cross` in a row, never in a column, so this is complete.)

**Size.** `UNITS = [26, 24, 22, 20, 18, 16, 14, 12]` px. Use the first `u` for which
`(bottom − top) × u + 8 ≤ chain area height`. Within one round keep `u = min(previous u, fit)`, so the chain
shrinks but never swells back when the rack gets shorter; reset at each deal. **The minimum is u = 12, a tile of
24 × 12 px.** If even that does not fit, keep 12 and let the chain area scroll (3.1).

**Measured** over a million positions from random play, widths 328, 358 and 398, view heights 400 to 640,
all rack sizes: a size always fitted; no two tiles or slots overlapped and none crossed a side wall. At
328 × 436, 82 % of positions used u = 26, one position in 134,000 needed u = 14, and none needed 12; u = 12
appeared only at a view height of 400. The longest chain seen was 25 tiles.

**Drawing.** Offset the grid so its bounding box is centred: `ox = (W − C·u)/2`,
`oy = (h − (bottom − top)·u)/2 − top·u`. Each tile is an absolutely positioned element of 2u × u, minus a 1 px
gap, moved with `transform` only, turned so half `a` faces back along `dir`. A change of offset or `u` glides over 250 ms. Below
u = 18 pips are hard to read, which is why the ends always carry numerals.

**End markers.** At each slot centre, a 48 × 48 px button clamped inside the chain area, showing the end's
number as a numeral of at least 16 px in a round chip. Idle: the chip only. When a picked or proposed tile fits:
a pulsing dashed slot. The two never overlapped in 244,000 measured positions (closest 54 px, centre to centre).
With an empty table there is one slot in the centre. Pressing a marker with nothing picked: "Pick a tile
first."

### 3.5 The round card

A card 216 px tall that takes the place of the action strip and the rack. While it is open the chain area is
`H − 272` (164 px at 436), and the finished chain stays visible there. It shows the newest record in
`view.rounds`:

1. Headline (6.2), for example "Robin goes out on the 6-2."
2. Two rows of small face-up tiles (14 × 28 px): what each player had left, with the pip total after each.
3. The sum: "20 − 8 = 12 to Sam", then the running score as a kit `RaceTrack` toward the target.
4. One button, or a line.

| Situation | Bottom of the card |
|---|---|
| `phase === 'between'` and I am to move | **Deal round 4** → `propose({ t: 'deal' }, { direct: true })` |
| `phase === 'between'` and I am not | "Robin deals next." |
| `phase === 'play'` (the next round is already dealt) | **On to round 4**, local only |

The View keeps `seenRound` in component state. It starts at the `rounds.length` of the first `view` it receives
(during Catch-up that is the position before the replay), and the card is open whenever
`phase === 'between' || seenRound < view.rounds.length`. **On to** sets `seenRound = view.rounds.length`. The
card is not part of any animation: `onPlayed()` is called as usual while it is open. This matters, because the
shell's watchdog allows a one-event commit less than two seconds, and because in solo the Tide deals almost at
once when it wins. While the card covers the rack, playback of later moves continues on the chain above it only
after the card is closed: the View keeps drawing the finished chain, then cross-fades to the current one. When
the match is over the card is not shown; the shell's result card takes over.

Tapping "Round 3" (a small button at the left of the action strip) opens a sheet listing all rounds: winner,
how, points, pips left, tiles drawn. Empty state before the first round ends: "No rounds finished yet."

### 3.6 Loading, empty and error states

Skeleton rack of seven blank slates while `phase === 'loading'`; everything else (missing match, version
mismatch, crash boundary, offline banner, Back Shelf) is the shell's. When a match is called off or shelved the
rack is still visible but nothing stands proud. If `view.hands[me]` ever contains `HIDDEN`, draw backs and
disable the rack rather than throwing.

### 3.7 Flows

- **Async lay.** Notification → Catch-up replays Robin's draw and lay → my tiles rise → tap → (choose an end) →
  Play → "Robin's go. We'll let you know when it's yours."
- **Draw.** Tap Draw → tiles flip in one at a time → the last one fits and stands proud → tap it to lay it. The
  turn does not pass between the two commits, so the partner gets one notification.
- **Going out.** The last tile is proposed; **Play** shows "Can't be taken back" → lay → round card → Deal → I
  lead the next round, all in one visit.

---

## 4. Rules and mechanics

### 4.1 Tiles

The double-six set, 28 tiles. Ids run `0..27`: `id(hi, lo) = lo × (13 − lo) / 2 + hi`.

```
0:0-0 1:1-0 2:2-0 3:3-0 4:4-0 5:5-0 6:6-0 7:1-1 8:2-1 9:3-1 10:4-1 11:5-1 12:6-1 13:2-2
14:3-2 15:4-2 16:5-2 17:6-2 18:3-3 19:4-3 20:5-3 21:6-3 22:4-4 23:5-4 24:6-4 25:5-5 26:6-5 27:6-6
```

A tile's *pips* are `hi + lo`; the whole set holds 168. Tiles are written high-low ("6-3") and spoken
"six-three", "double five", "double blank".

### 4.2 Types

```ts
export interface DominoRules { target: 1 | 50 | 100 | 150; variant: 'draw' | 'block';
                               blocked: 'difference' | 'total'; opening: 'double' | 'seat' }
export interface LineTile { id: number; l: number; r: number }          // as it lies, left half and right half
export type How = 'out' | 'stuck' | 'closed';
export interface RoundRecord { w: Seat | null; how: How; pts: number; pips: [number, number];
                               dbl: boolean; drew: [number, number]; left: [number[], number[]] }
export interface DominoState {
  cur: SeedCursor; rules: DominoRules;
  phase: 'play' | 'between' | 'over';
  round: number; lead: Seat; turn: Seat;       // lead: who laid (or will lay) the first tile this round
  hands: [number[], number[]];                 // HIDDEN entries in a view
  bones: number[];                             // boneyard, next tile first; HIDDEN entries in a view
  line: LineTile[]; start: number;             // left to right; index of the opening tile
  voids: [number, number];                     // bit v set: this hand is known to hold no v
  drew: [number, number];                      // tiles drawn this round
  scores: [number, number]; rounds: RoundRecord[];
  last: { seat: Seat; end: 'L' | 'R' } | null; // newest tile on the table
  winner: Seat | null; why?: 'target' | 'cap';
}
export type DominoMove = { t: 'play'; tile: number; end: 'L' | 'R' } | { t: 'draw' } | { t: 'pass' } | { t: 'deal' };
export type DominoEvent =
  | { t: 'lay'; seat: Seat; tile: number; end: 'L' | 'R' }
  | { t: 'draw'; seat: Seat; count: number; left: number; fits: boolean; secret?: { tiles: number[] } }
  | { t: 'pass'; seat: Seat }
  | { t: 'round'; seat?: Seat; winner: Seat | null; how: How; pts: number; pips: [number, number] }
  | { t: 'deal'; seat: Seat; round: number };
```

Constants: `HAND = 7`, `FLOOR = 2` (tiles never drawn), `CAP = 30` rounds. `ends(s)` is
`[line[0].l, line.at(-1).r]`, or null on an empty table. The biggest state seen was 3.4 KB of JSON
**(measured)**.

### 4.3 Deal, opening and leading

1. **Deal** of round `n`: `shuffled(fork(cur, 'round' + n), [0..27])`. Seat 0 takes the first seven, seat 1 the
   next seven, the other fourteen are the boneyard in that order. Hands are kept sorted by id. `cur` itself is
   never advanced.
2. **Round 1**, `opening: 'double'` (default): the highest double in either hand leads. If nobody holds a double,
   the tile with the most pips leads; equal pips go to the higher half. That is compulsory, so `setup` **lays it
   straight away** (it becomes `line[0]`, `last` marks it) and the *other* seat is to move. Tiles overrule
   `ctx.firstSeat`. With `opening: 'seat'`, `ctx.firstSeat` leads any tile and nothing is laid by `setup`.
3. In Block only: if no other dealt tile fits the opening tile, redeal round 1 from the labels `round1-2`,
   `round1-3`, … until one does (about 1 % of deals). This avoids a round that ends before anyone has moved.
4. **Later rounds**: the previous round's winner deals (`deal` move) and leads with any tile. After a round
   nobody won, the seat that did **not** lead it deals and leads.

In a single round the opening player wins about 56 % of the time **(measured)**. Over a match this evens out.

### 4.4 A turn

`legalMoves(s, seat)` in phase `play`, for the seat to move, in this order: every hand tile by ascending id,
`L` before `R`, that has a half equal to that end. On an empty table each tile once, `end: 'R'`. If there are
none: `[draw]` when `canDraw`, else `[pass]`. `canDraw(s)` is `variant === 'draw' && bones.length > FLOOR`.
You must play if you can; drawing by choice is not allowed.

- **play.** Remove the tile, turn it so the touching halves match, add it at that end (`start` grows by 1 for a
  left play). If the hand is now empty the round is over: `out`. Otherwise test for a jam (4.5). Otherwise the
  turn passes.
- **draw.** Take tiles from the front of the boneyard until one fits an end or two are left. One commit, however
  many tiles. The turn does **not** pass. Update `voids` (4.7) and `drew`. If nothing fitted, test for a jam;
  if it is not jammed the seat's only legal move is now `pass`.
- **pass.** Only when nothing fits and nothing may be drawn. Update `voids`; the turn passes.

### 4.5 How a round ends

| `how` | When | Winner |
|---|---|---|
| `out` | a hand is empty | that seat |
| `closed` | every end number already has all seven of its tiles on the table, even if the boneyard is not empty | fewer pips in hand |
| `stuck` | not `canDraw`, and neither hand has a tile that fits | fewer pips in hand |

`closed` is tested before `stuck`. It is public knowledge and spares both players a pointless trawl through the
boneyard. (It can only happen when both ends show the same number.) Equal pips: nobody wins, 0 points.

**Points.** `out`: the pips left in the other hand. `closed` / `stuck`: the other hand's pips minus the
winner's (`blocked: 'difference'`), or the other hand's whole total (`'total'`). Going out against a lone double
blank scores 0 and still wins the round and the lead.

A round's end appends a `RoundRecord`, sets `phase: 'between'` and gives the turn to whoever deals next. If the
winner's score has reached `target`: `phase: 'over'`, `why: 'target'`. With `target: 1` any round that has a winner
ends the match, even at 0 points (going out against a lone double blank): `winner` is that seat, `why: 'target'`,
margin 0. A level jam still has no winner and is dealt again. Else, after 30 rounds: `why: 'cap'`, the
higher score wins, equal scores are a draw. (The cap was never reached at 100 points; it exists so that every
match provably ends.) `maxCommits` for tests: 2,200; the longest game seen had 714.

`outcome`: `{ kind: 'win', winner, reason: why, margin: score difference }` or `{ kind: 'draw', reason: 'cap' }`.
`toMove` is null exactly when `phase === 'over'`, otherwise `turn`. `scores` returns `scores`.

How rounds end in the Classic game, Swell against Swell **(measured)**: 87 % out, 9 % stuck, 4 % closed; 0.4 %
have no winner. In Block 61 % are stuck. This is why jamming on purpose is the heart of that twist.

### 4.6 Passing without a round trip

`forced(s, seat)` returns `{ t: 'pass' }` when that is the only legal move, and null in every other case,
including a lone `draw` or `deal`, which are moments worth pressing a button for. Core then adds the partner's
pass to my commit when their *auto-forced* comfort setting is on (the default), so I simply go again.

### 4.7 Known missing numbers (`voids`)

When a seat draws or passes with ends `a, b`, everyone learns that hand held neither.

- `pass`: `voids[seat] |= bit(a) | bit(b)`.
- `draw`: let `kept` be the drawn tiles that did not fit (all but the last if the last one fitted). Then
  `voids[seat] = (kept > 0 ? 0 : voids[seat]) | bit(a) | bit(b)`. Unseen tiles that stay in the hand may hold
  older missing numbers, but by definition they hold neither `a` nor `b`.
- Laying a tile changes nothing. A deal clears both.

Invariant: whenever it is not `seat`'s turn, no tile in that hand contains a number in `voids[seat]`. (During
their own turn they may hold the one drawn tile that fits, which they must lay.)

### 4.8 Masking, reveals and undo

- `viewFor(s, viewer)`: in phase `play`, the other hand and the boneyard become arrays of `HIDDEN` of the same
  length; a spectator sees neither hand. In `between` and `over` the state is returned as it is, since both hands
  are face up by the rules. `voids`, `drew` and `rounds` are public.
- `legalMoves` skips `HIDDEN` tiles, and the test "neither hand fits" treats a `HIDDEN` tile as one that might
  fit.
- `reveals(s, m)`: `true` for `draw`, `pass` and `deal`; for `play`, true when applying it to the given state
  leaves phase `play`. On a masked view this finds "I go out" and "the line closes". It cannot see "this leaves
  us both stuck", so there the shell may offer an ordinary Play; core judges with the full state and correctly
  refuses the undo. That is accepted.
- Therefore an ordinary lay can be undone until seen, and the final tile always goes through **Play**, even live.

### 4.9 Text and codes

`encode`: play → tile id and end (`24L`, `6R`); draw → `d`; pass → `p`; deal → `n`. `decode` throws on anything
else. Why-lines and log lines are in 6.2. `explainIllegal(s, attempt, seat)` accepts a move or a tile id and
returns null for a legal one.

### 4.10 Head Start

One option, `points`, label "Start 20 ahead". `apply` returns `{}`; the engine reads `ctx.headStart`.

| Target | Effect | Win rate of the helped seat (measured) |
|---|---|---|
| 100, 150 | 20 points at the start | 62 % (at 100) |
| 50 | 10 points | 59 % |
| 1 | no points; that seat's seventh dealt tile goes to the back of the boneyard, so they start with six | 54 % |

The help text (6.3) states all three. The tile is removed before the opening tile is chosen.

### 4.11 The Tide (`bot.ts`)

`ruleBased` returning a scored list. It sees only the masked view. Scores for a play, where `rest` is the hand
after it and `x`, `y` the new end numbers:

| Term | Points | Ripple | Swell | Surge |
|---|---|---|---|---|
| Pips shed | 10 × pips of the tile | yes | yes | yes |
| Doubles early | +25 if it is a double | yes | yes | yes |
| Variety kept | +12 × distinct numbers in `rest` | | yes | yes |
| My next go | +20 × min(3, tiles in `rest` that fit `x` or `y`) | | yes | yes |
| Their missing numbers | +45 for each end in `voids[opponent]`, +60 more if both | | | yes |
| Suits running dry | +8 × (`seen(x) + seen(y)` − 4), `seen(v)` = tiles with `v` on the table or in my hand | | | yes |
| Closing the line | if this closes it: +20 × (expected opponent pips − pips of `rest`) | | | yes |

Expected opponent pips = `(168 − pips I can see) / unseen tiles × opponent hand size`. Draw, pass and deal are
single legal moves and need no scoring.

`tuneLevels({ ripple: { blunderRate: .25, evalNoise: 40 }, swell: { blunderRate: .10, blunderSpan: 120, evalNoise: 15 },
surge: { blunderRate: .02, blunderSpan: 40, evalNoise: 3 } })`

Disclosures: Ripple "Plays its heaviest tile and doesn't plan ahead."; Swell "Keeps its options open, but
forgets what you had to draw for."; Surge "Remembers every number you've drawn for. So can you."

Measured to 100 points, with a stand-in for the bot kit's humanizer: Surge beats Ripple 91 %, Surge beats Swell
82 %, Swell beats Ripple 68 %. Re-measure with the real kit and keep that order.

### 4.12 Feats (`feats(final, turns)`), rarest first

| Id | Condition | Line | Feed |
|---|---|---|---|
| `one-pip` | the match winner won a jammed round by exactly 1 point | "Won a jammed round by a single pip" | yes |
| `comeback` | the winner was at least 40 points behind after some round | "Came back from {n} points down" | yes |
| `double-out` | the winner went out on a double in the last round | "Finished on the double {n}" | yes |
| `big-haul` | any round worth 40 or more; `seat` is its winner | "A {pts}-point round" | no |

The tile for `double-out` is the last `lay` in `turns`; if it is missing the line is "Finished on a double". A
double finish in an earlier round counts too rarely to matter to the feed, but the round card celebrates it (8).

---

## 5. Data model

This module defines no collections of its own and writes no documents. Core writes, with our payload:

| Collection | Scope | Payload from this game |
|---|---|---|
| `table-dominoes.matches/{matchId}` | shared, compare-and-set | sealed `DominoState`; envelope scores and turn |
| `table-dominoes.turns/{matchId}.{nnnn}` | shared | encoded move and its events |
| `table-dominoes.solo/{memberId}.main` | private | solo state and moves |
| `table-core-kit.*` | shared | index, result record, rules, comfort |

Example turn events: `[{ "t": "draw", "seat": 1, "count": 3, "left": 8, "fits": true, "secret": { "tiles": [2, 16, 10] } }]`.
Core removes `secret` for everyone but seat 1.

Rule changes of any kind bump `version` (starts at 1). Device-only: `table-dominoes.sort` in `localStorage`.
Offline: matches are readable from cache, not playable; solo is fully playable.

---

## 6. Content needed

Tone: warm, dry, short. Never gloat at the loser; never say "hurry". The builder writes the full set in
`content.ts` in the quantities given.

### 6.1 Rules pages (five; title ≤ 32 characters, body ≤ 320, each with a small still demo drawn with `layout`)

1. **Match the ends.** "Take turns adding a tile to either end of the line. The halves that touch must show the
   same number. Doubles lie crosswise, but they don't start a new branch."
2. **Nothing fits? Draw.** "Draw from the boneyard until something fits. The last two tiles always stay face
   down. If there's nothing left to draw, you pass."
3. **Ending a round.** "Lay your last tile and you score every pip your partner is still holding. If the line
   jams, whoever holds fewer pips scores the difference."
4. **Who leads.** "In round one the highest double goes down by itself. After that, whoever won the last round
   leads with any tile."
5. **Reading the table.** "When someone draws, you've learned two numbers they didn't have. We note them for you
   both. Leave those numbers open and see what happens."

### 6.2 Lines

**Why-lines** (one per case, required): "That one needs a 5 or a 2." · "That one needs a 5." (equal ends) ·
"It fits the other end." · "You've got one that fits, so no drawing yet." · "Nothing fits. Draw until something
does." · "The last two stay where they are." · "Robin deals this one." · "Pick a tile first."

**Log lines** (`describe`, one per event): "Sam lays the 6-4 on the left." · "Robin draws 3. 8 left." ·
"Robin draws 4 and still nothing fits." · "Sam passes." · "Robin goes out. 14 points." ·
"The line jams. Sam holds fewer: 12 points." · "The line jams, dead level. Nobody scores." ·
"Sam deals round 4."

**Round headlines**, six variants per case, chosen by `round % 6`. Cases: out, out on a double, jammed, jammed by
one pip, level, 40 or more. Examples:

- out: "{W} goes out on the {tile}." · "Last tile down. {W} takes it."
- double: "{W} finishes with a flourish: double {n}."
- jammed: "Jammed solid. {W} was travelling lighter."
- one pip: "One pip in it. One."
- level: "Jammed, and dead level. Stir them again."
- big: "{pts} points. That was a heavy rack to be left with."

**Coach lines** (`def.coach(view, me)`, pure; the shell shows one when I hesitate and hints are on). `null` outside
`play` or when nothing fits; line 3 while I hold a double that fits, else 1 while my rack has a tile of 9 pips or
more, else 2: "Heavy tiles cost you if you get caught with them." · "Try to
keep one of every number." · "Doubles only fit one number. Get rid of them early."

### 6.3 Presets, rules and catalog text

| Id | Kind | Title | Blurb | Rules |
|---|---|---|---|---|
| `classic` | classic | Draw to 100 | "Ten rounds or so. Best on an evening in." | defaults |
| `quick` | quick | To 50 | "Five or six rounds, about half as long." | `target: 50` |
| `single` | quick | Just one round | "One deal, one winner. Best when you're playing apart." | `target: 1` |
| `block` | twist | Block game | "No drawing. If you can't go, you pass." | `variant: 'block', target: 50` |

`ruleSpecs`, all of kind `choice`:

| Key | Label | Options (default first) | Help |
|---|---|---|---|
| `target` | Play to | 100, One round (1), 50, 150 | "One round ends as soon as somebody wins it." |
| `variant` | When nothing fits | Draw, Pass | "Draw takes tiles until one fits." |
| `blocked` | A jammed round scores | The difference, All their pips | "House rules vary. Pick yours." |
| `opening` | Round one opens with | The highest double, Whoever starts | "Whoever starts may lead any tile." |

Head Start help: "20 points to 100, 10 points to 50, or one tile fewer in a single round."

Feature manifest: title "Dominoes", tagline "One winding chain, two racks, no mercy for heavy tiles.", keywords
`dominoes, tiles, bones, draw, block, chain`, `needsPartner: false`, `order: 23`, `icon: '🦴'` (PLATFORM
wants one emoji, and dominoes are "bones"; do not use a tile emoji from another game).

### 6.4 Art and sound

No image files. Tiles, backs (a single paw-print dimple), boneyard stack and end chips are CSS and inline SVG.
Sounds are the platform's synth names only.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

The module calls **no platform service**. `scoreLines`, `luck` and `feats` feed core's result pipeline.

**Rewards** (weight 2, paid by core once per match): finished partner match where each seat made at least 6
commits of their own: 8 Shells each and 10 Bond XP. First finished match of this game: Table Passport stamp,
10 Shells each, 1 Pearl, 20 XP. Solo game finished: 1 Shell, at most 5 a day across the table. The winner gets
nothing extra. About 1 single round in 600 ends under the six-commit floor **(measured)**; that is acceptable
and is never mentioned on the card.

**Notifications.** One "your turn" when the seat flips, sent and cleared by core. None for a draw or a deal,
since the seat does not change.

**Feed.** One line per finished partner match, with the first `feed: true` feat. Never per round, never solo.

**Stats** (core): played, wins, draws, record by who moved first, solo per level. The Kelp Cup trophy counts
this game in its *hands* family.

**Result card.** `scoreLines`: Points · Rounds won · Rounds won by jamming. `luck(turns, final, names)`: headline "Robin
drew 14 tiles to Sam's 9.", or "You drew the same number of tiles." when level; lines: tiles drawn, biggest round,
rounds led. Null in the Block game.

---

## 8. Juice and delight

Durations at speed 1, divided by `comfort.speed`; "off" and reduced motion are in the last column. `usePlayEvents`
runs one event at a time and `onPlayed()` is called once.

| Moment | Motion | Sound and haptics | Reduced motion |
|---|---|---|---|
| Deal | 14 backs fan out from the centre, 40 ms apart; mine flip up in place (700 ms) | `whoosh`, soft `flip` each | fade in |
| Opening double | drops 24 px onto the table with a 2 px table bump, 500 ms | `place` at low pitch, `haptics.medium` | appears with a ring |
| Lay | flies from rack or opponent strip, turns to its angle on the way, 320 ms, 60 ms settle | `place`, pitch rises slightly with chain length; `haptics.light` on mine | fade at the slot, ring |
| Double laid | as above, then a quarter-turn snap | `place` then `tick` | same |
| Draw | one tile at a time, `min(120, 1200 / count)` ms apart; mine flip face up; the one that fits hops | `flip`, pitch climbing with each tile; `pop` on the fit | all appear, the fit is ringed |
| Third tile or more in one draw | my otter in the strip covers its eyes | none | still pose |
| Pass | the seat's rack gives a small shrug (4 px, 200 ms) | `tick` | caption only |
| Out | a ripple of light runs the whole chain from the last tile, 600 ms; leftover tiles topple face up | `success`; on a double add `match` | leftover tiles appear |
| Jam | both end chips clink and turn grey; the chain settles 2 px | `slide` then low `place` | chips change |
| Round points | numerals count up with the race track | `tick` | set at once |
| Match end | shell's result celebration | shell | shell |

The longest draw (12 tiles, 13 with a one-round Head Start) takes about 1.5 s and so stays under the shell's
watchdog of 1.85 s for a one-event commit.

**Look.** Slate tiles: `--color-ink` body with `--color-surface` pips in the light theme, `--color-surface-2`
body with `--color-ink` pips and a `--color-line-strong` edge in the dark theme. Pips are one colour, never
coloured by number. The newest tile has a 2 px `--color-accent` ring until the next lay.

**Small charms.** The boneyard stack visibly thins at 14, 10, 6 and 2. A chain of 20 or more tiles gets a tiny
otter asleep on its opening tile. Neither blocks input.

---

## 9. Accessibility and settings

- **Everything is a button.** Each rack tile: "Six-four, fits the left end", "Five-three, doesn't fit";
  `aria-pressed` when picked. End markers: "Left end, 5". The action strip repeats the end choice as two large
  buttons, so nobody has to hit a marker on the chain.
- **Chain** is one element with `role="img"` and a label that reads the ends first: "Line of 9 tiles. Left end 5,
  right end 2. From the left: five-three, three-three, …".
- **Hidden things stay hidden** from assistive technology too: backs are `aria-hidden`; the strip says "Robin has
  6 tiles. 9 in the boneyard. Known to have no fives."
- **Draws** announce my tiles in one message after the animation: "You drew double one, five-two and four-two.
  Four-two fits."
- **Colour is never the only signal.** Playable tiles are raised and underlined; ends carry numerals; the newest
  tile has a ring.
- **Targets.** Smallest is the 46 × 66 px rack box with 13 or more tiles; markers and buttons are 48 px.
- **Focus** moves to the newly fitting tile after my draw, and to the card's button when the round card opens.
- **Text at 200 %**: strip labels wrap to two lines and the missing-number chips collapse to numerals; the chain
  and rack do not scale with text.
- **Settings.** The shell's comfort sheet only (confirm policy, speed, auto-forced, hints, left-handed). With
  left-handed on nothing in this View mirrors; the rack is full width.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs table-dominoes` is clean and every test in 11.4 passes, including the fuzz runs.
2. A new Classic match shows the opening double already on the table, seven tiles on one phone, six on the
   other, "Boneyard 14", and the player who did not open is to move.
3. Tapping a tile that fits one end proposes it there; one that fits two different ends asks which; when both
   ends show the same number it never asks.
4. Tapping a tile that does not fit shows "That one needs a … or a …" and changes nothing.
5. With nothing to play, one press of Draw adds tiles until one fits or two are left in the boneyard. The
   partner's phone shows how many were drawn and never shows a face, in the View, the move log or the
   accessibility tree.
6. After a draw the missing-number chips on both phones show the two end numbers at that moment, and they match
   the rule in 4.7 after a second draw.
7. A player with no move and nothing to draw passes automatically inside the other player's commit; the other
   player can go again at once, and "passes" appears in the log.
8. Going out, a closed line and a stuck line each end the round with the right winner and points (V1, V4, V5,
   V6), both hands face up on the round card.
9. The round card stays on the slower partner's phone until dismissed, even if the winner has dealt and led; in
   solo it stays when the Tide wins and deals.
10. The winner of a round leads the next; after a round with no winner the other player leads.
11. **Two-phone scenario.** Sam starts "Just one round" while Robin's app is closed. The players alternate, using
    the first legal move each time. Robin gets exactly one notification per seat flip, and opening it replays
    Sam's draws and lay in order. A lay is taken back before it is seen and Robin never learns of it. After a
    draw the undo is unavailable. The round ends, both phones show the same result card, both partners are paid
    once, and one feed line is posted.
12. Solo works in airplane mode at all three levels, including through several rounds; it posts nothing.
13. At 360 × 640 with 20 tiles on the line and 13 in the rack there is no page scroll, no overlap, both ends are
    visible and tappable, and `u` is at least 12. Checked with a fixture and a screenshot in both themes.
14. Adding a tile to one end never changes the grid position of any other tile while `u` is unchanged.
15. The last tile of a hand always needs **Play**, also when both partners are here, and says "Can't be taken
    back".
16. Going offline and pressing Draw reveals nothing; after reconnecting, the draw completes once.
17. With a screen reader a whole turn (hear the ends, choose a tile, choose an end, play) works without touching
    the chain. With reduced motion nothing flies.
18. The module writes no documents, calls no platform service, imports only `@/core/*`, the four declared kits
    and its own files, and defines `viewFor` (the catalog says `hidden`).

---

## 11. Build notes

### 11.1 Size and order

About 1,000 lines of module code and 350 of tests. Build in this order: `rules.ts` with its tests, `layout.ts`
with its tests, a static View from fixtures, interaction, playback, round card, bot, copy.

### 11.2 Files

```
src/features/table-dominoes/
  feature.ts        manifest; load: () => import('./App')                                    ~12
  App.tsx           <TableGameScreen def={def} />                                            ~6
  def.ts            wiring, exactly as in the reference module                               ~70
  tiles.ts          TILES, id, pips, isDouble, has, tile names (written and spoken)          ~40
  rules.ts          the engine, feats, luck, scoreLines                                      ~280
  layout.ts         arm, layout, fit, UNITS (3.4)                                            ~80
  View.tsx          regions, picking, playback, seenRound                                    ~260
  Tile.tsx          Tile, TileBack, small tile                                               ~70
  Rack.tsx  Chain.tsx  RoundCard.tsx  (with the rounds sheet)                                ~230
  bot.ts  bot.worker.ts                                                                      ~80
  content.ts        all strings                                                              ~160
  rules.test.ts  layout.test.ts  bot.test.ts                                                 ~350
  e2e.play.mjs      the scenario in 10.11                                                    ~80
  README.md         what is built, deviations, later list
```

`layout: { cellPx: 46, minViewPx: 400, ownSounds: true }`; `bot` also has `card: (l) => levelCard(botSpec, l)` and
`lines: TIDE_LINES`; `coach` as in 6.2. `multiStep` and `flipForSeat1` are not used, and no `primaryLabel`.

### 11.3 e2e hooks

Rack tiles carry `data-tile="<id>"` and `data-fits="L|R|LR|"`, chain tiles `data-line="<index>"`, markers
`data-end="L|R"`, the round card `data-testid="round-card"`. The script plays whatever is raised; it must not
depend on the seed.

### 11.4 Unit tests and golden vectors

Each code is the seat, then the encoded move. All use seed cursor `{ seed, n: 0 }`, `firstSeat: 0`, target 1 and
other rules at their defaults. "First legal" means `legalMoves(s, seat)[0]` every time.

- **V1, deal.** Seed `otter`, round 1: hands `[6,7,19,22,25,26,27]` / `[1,9,11,12,13,18,24]`, boneyard
  `15,2,16,10,17,23,4,0,21,5,14,8,20,3`. `setup` lays 27 (6-6) for seat 0; seat 1 to move. Round 2 deals
  `[2,7,10,16,18,20,24]` / `[1,4,5,15,17,19,26]`.
  First legal: `112L 06R 11L 0d 02L 113L 015L 124L 026L 111L 07L 19L 019L 1d 110L 0d 04R 1d 18L 022R 116L 025L 15L
  023R 10L`. Final line (left half, right half) `00 05 55 52 21 14 43 31 11 15 56 64 42 22 20 01 16 66 60 04 44 45`,
  `start` 17. Seat 0 wins, `stuck`, pips 8 against 20, **12 points**, drew `[5,7]`.
- **V2, whole match.** Seed `otter`, target 50, first legal: 83 commits, rounds `0 stuck 12`, `1 out 14`,
  `0 out 12`, `0 closed 28`; final score 52 to 14.
- **V3, no double dealt.** Seed `shell469`: hands 1-0, 2-0, 4-1, 5-1, 4-2, 6-2, 5-4 / 3-0, 5-0, 6-0, 2-1, 4-3,
  6-3, 6-4. Seat 1 opens with 6-4; seat 0 to move.
- **V4, closed with tiles left to draw.** Seed `shell187`, first legal: `06L 126R 03L 19L 011L 1d 116L 015L 119L
  020L 1d 125L 023L 14L 0d 05L`. Both ends are 5, five tiles left in the boneyard; `closed`, pips 34 and 14,
  seat 1 scores 20.
- **V5, out on a double.** Seed `shell88`, first legal: `15L 02L 114L 09L 112L 06L 14L 016R 117R 023L 120L 018L`.
  Seat 0 goes out on 3-3 with nobody having drawn; seat 1 holds 6-4; 10 points, `dbl` true.
- **V6, drawn to the floor, then a pass.** Seed `shell1`, first legal: `124L 06R 12R 08R 1d 115L 09R 13R 0d 01R
  113L 011R 120R 0d 016L 118R 026L 1d 119R 012L 1d 14R 07L 1d 10R 0d 010L 1d 123L 0d 0p 125L`. Two tiles left;
  `stuck`, pips 16 and 5, seat 1 scores 11. After the fifth move (`1d`) the ends are 4 and 1 and `voids` is
  `[0, 18]` (bits 1 and 4).
- **V7, level.** Seed `shell174`, first legal: round 1 is `stuck`, 12 pips each, nobody scores; seat 1, who did not
  lead, deals and leads round 2.
- **V8, one pip.** Seed `shell3714`, first legal: `026L 16R 00R 13R 014R 113R 023L 115L 0d 02L 1d 18R 04L 112R 0d
  024L 1d`. `stuck`, pips 35 and 34, seat 1 scores 1. Feat `one-pip`.
- **V9, Block redeal.** Seed `shell107`, `variant: 'block'`, target 50: the first deal would open with 5-5 and
  nothing fits it; the redeal opens with 4-4 for seat 0.
- **L1, layout.** `C = 12`, 6-6 then 6-5, 5-4, 4-3, 3-2, 2-1 to the right. Centres and directions:
  6-6 `(5.5, 0)` crosswise; `(7,0,0) (9,0,0) (11,0,0) (11.5,1.5,90) (11,3,180)`; right slot `(9,3)`, left slot
  `(4,0)`; `top −1`, `bottom 3.5`.
- **L2, layout.** V1's final line at `C = 12`: 1-1 crosswise at `(11.5, −3)`, 2-0 on the corner at `(1.5, −1.5)`,
  5-4 on the corner at `(10.5, 2)`, right slot `(10, 3.5)`, left slot `(0.5, −8.5)`; `top −9.5`, `bottom 4`.

Also test:

- **Conservation**, after every move: hands, boneyard and line hold each of the 28 tiles once; neighbours on the
  line match; the `voids` invariant of 4.7.
- **View agreement**: `legalMoves(viewFor(s, seat), seat)` equals `legalMoves(s, seat)`; `viewFor` is idempotent;
  no `secret` reaches the other seat; `reveals` accepts a masked view without throwing.
- **Rules**: both-ends fit gives two moves; draw is illegal while something fits and at a boneyard of two; the
  lead rule in all four cases of 4.3; `forced` returns only `pass`; `'total'` scoring; the 30-round cap from a
  hand-made state; Head Start for each target; with target 1, going out against a lone 0-0 ends the match with
  margin 0 and a winner, and a level jam deals again.
- **Layout property test**: 2,000 random lines at widths 328, 358 and 398: no overlaps, inside the walls, prefix
  positions stable, markers at least 48 px apart after clamping.
- **Fuzz**: `fuzzSelfPlay` for 300 games each of Classic, Block to 50 and one round, `maxCommits: 2200`.
- **Bot**: 200 random views per level give a legal move; swapping hidden tiles for other unseen ones never changes
  Surge's scores; `selfPlay` keeps the order Surge > Swell > Ripple.

### 11.5 Risks

- **Animating against masked states.** Never animate before `playing` arrives, and keep my own drawn tiles face down
  until `session.busy` is false. If the watchdog ends the batch first, finish the flip as View state. Take drawn faces from `secret.tiles`, not by comparing hands.
- **The round card and the queue.** The card must be driven by `rounds`, not by the `round` event, or it is lost
  to the watchdog, a reload or the Tide's quick deal.
- **Length.** If couples stall in Classic when apart, suggest to the hub's owner that Just one round be the
  async default. Do not shorten Classic.
- **Rack jitter.** Row count changes at 6/7 and 12/13 tiles; animate positions, and rely on the rule that `u`
  never grows within a round.

### 11.6 Kit assumptions and fallbacks

| Assumption | If it does not hold |
|---|---|
| Core adds a partner's `forced` pass to my commit when their setting allows (core kit 4.5 step 4). | Nothing breaks: the partner passes when they open the match. Do not move passing into `apply`; that would make every Block lay impossible to undo. |
| The shell shows any `presets` entry, including `single`, which the catalog does not list. | Reach it through Our Rules (Play to: One round) and note it in the README. |
| `propose(…, { direct: true })` commits revealing moves at once. | Use the proposal and the shell's primary button. |
| Core reads "who moved first" from `toMove(setup(…))`. | The stat then follows `firstSeat`; note it in the README. |
| `RaceTrack` is exported by the shell kit. | Two plain progress bars with numerals. |
| `PipFace` accepts `size` down to 10. | Draw the nine-position pip grid locally in `Tile.tsx`. |

### 11.7 v1 and later

**v1:** the Draw game with all scoring and lead rules, closed and stuck lines, snake layout, partner and solo
play, round card, missing-number chips, Head Start, four Our Rules choices, feats, five rules pages, every test
above. The brief lists the **Block game** as later. The engine needs `pass` and `stuck` anyway, so its preset
ships in v1 if its fuzz run and one manual match are clean; otherwise leave the preset and the `variant` choice
out and list them in the README.

**Later, in order:**

1. One-phone play, when the kits ship tabletop mode and its curtain. No engine change.
2. Drag a tile to an end, with the 10 px threshold used elsewhere.
3. **All Fives**, a separate `variant`: after each lay, if the open ends add up to a multiple of 5, score that sum
   (a crosswise double at an end counts both halves); the first double is a spinner that can be built on all four
   sides; the round's winner adds the other hand's pips rounded to the nearest 5; play to 150. It needs a branching
   line and a four-arm layout, so treat it as its own project.
4. A hint button in solo, through the bot kit.

**Never:** clocks, Shells staked on a match, coloured pips, or a Tide that looks at your rack.

## Changes

Quality pass after the kits were built (the deals, V1 to V9, L1 and L2 of 11.4 were recomputed with core's seed stream and match):

- **Rule fix, 4.5:** in "Just one round" a seat that goes out always wins the match, even when it scores 0.
- Drawn faces wait for the write (2.2, 11.5). `icon` is an emoji.
- `def.ts`: `coach`, `ownSounds`, `bot.card`, `bot.lines`; `luck` takes `names`.
