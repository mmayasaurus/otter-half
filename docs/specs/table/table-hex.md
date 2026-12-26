# Hex — `table-hex`

Kind: feature · Size: S (upper end) · Priority: 3 · Depends on: `table-core-kit`, `table-shell-kit`,
`table-bot-kit`, `table-board-kit`
Route: `/f/table-hex` · Folder: `src/features/table-hex/` · Domain overview: `docs/specs/table/_overview.md` (cited as
**Overview §n**) · Reference module: `table-four-in-a-row.md` (cited as **Four §n**; copy its wiring) · Research:
Catalog §2.14, UX §1.10 and §1.12.

Precedence: where this file and a kit's spec, a kit's code or `docs/PLATFORM.md` disagree on a call name or a prop, the
kit and the platform win; the rules, shapes, numbers and copy here still hold. Section 11.4 lists every kit assumption
with its fallback, so nothing here blocks on a question.

Originality: Hex is a public mathematical game and this is its generic name. The two shores, the swap card, all copy
and all art are ours. No honeycomb-and-bees theme, no red against blue. Say "dark" and "light", never "black" and
"white". The two playing pieces are **stones**; the four coloured edges are **shores**.

Sample names: **Sam** (seat 0, dark, phone A) and **Robin** (seat 1, light, phone B). "The Tide" is the house opponent.

---

## 1. Summary and fantasy

A tall diamond of wet sand lies between four shores. Two of them, facing each other, are yours; the other two are your
partner's. Take turns setting down one stone anywhere, and be the first to lay an unbroken path from one of your shores
to the other. Your path is their wall, so exactly one of you will make it: Hex cannot end in a draw.

It suits two because the rules take twenty seconds and the arguments last for years. Whoever goes second may look at
the very first stone and say "actually, I'll have that one", so opening a match is a small dare: play something good,
but not so good that it gets taken. One stone is a complete turn, which fits a coffee break, and the ending, when light
runs in from both shores and meets at the stone just placed, is worth being there for.

---

## 2. Modes and two-player model

Versus, turn-based, perfect information. No hidden state, no randomness inside a match, no draws.

| Mode (`TableMode`) | Seats | v1 | When the partner is away |
|---|---|---|---|
| `partner` | Sam vs Robin, two phones | yes | Async turns: place, leave, get one nudge when it is your turn. Live behaviour switches on by itself while both have the match open. |
| `solo` | me vs the Tide | yes | Fully offline, three levels, never posted to the feed. |
| `team` (Us vs the Tide) | Sam and Robin share a side and alternate | later | You wait for your partner's alternate stone like any async turn; the Tide replies at once. |
| `tabletop` (one phone) | both on one device | later (when core and shell switch it on) | Not applicable. |

Rules common to all modes:

- **No clocks.** A match never times out; either partner can put it on the Back Shelf.
- **Who opens:** core's default `first: 'loser-starts'`.
- **Seats, tones and members never change.** Seat 0 is always dark, seat 1 always light. At the start of every match
  dark owns the upper-right and lower-left shores and light the upper-left and lower-right. A swap changes who owns the
  shores and the one stone on the board, never who is dark (4.4).
- **Always preview.** Cells are about 29 px, below core's 36 px line, so placing is tap, look, **Play**, even when both
  are here. Only a member who set Comfort "Confirm my moves" to Never skips it.

What each partner sees in a partner match:

| Moment | The mover's phone | The other phone |
|---|---|---|
| Choosing | A tap (or a press-and-slide through the loupe) shows a translucent stone; **Play** commits. | Apart: nothing, no notification. Both here: the considered stone appears translucent (`ghost`). Decoration only. |
| Commit | The stone lands and gets the newest-stone ring. | Open: same landing within about a second, with the mover's paw. Closed: one "your turn" notification. |
| The first reply | The **swap card**: "Take their opening as yours?" | The opener waits as for any turn. |
| A swap | The stone rolls over to my tone, the shores trade colours, and it is the opener's turn. | The same, live or in Catch-up, then "Your go". |
| The last stone | Light runs along the path from both shores and meets at that stone. Result card. | The same, after Catch-up if they were away. |

**Two phones at once.** Only one seat can ever move, so a conflict needs a double tap, two devices of one member, or an
undo crossing a reply. Core's compare-and-set on the match document settles it and the shell explains (Shell 4.7). An
important case: the opener undoes the first stone while the partner is looking at the swap card. Core allows a free undo
only until the partner has seen the move; after that it is a take-back request. If the undo lands first, the card
disappears with the stone and a late "Take it" comes back `stale`. Nothing special is needed here.

**Partner offline or phone closed.** The move is stored and the turn waits. My own phone offline: the board stays
readable and the shell holds my move until the connection returns.

**Not paired yet:** solo works at once (`needsPartner: false`).

---

## 3. Screens and flows

The lobby, new-match sheet, frame, turn bar, Catch-up, move log, result card, rules and Comfort sheets are the shell's.
This module supplies data for them (section 6) and one component, `View`.

### 3.1 Lobby and new-match sheet (shell)

- **Lobby:** matches in progress, head-to-head, New game, Practise against the Tide, rules card. Nothing of ours.
- **New-match sheet, v1:** mode, two presets (**Classic** 9 × 9, **Small field** 7 × 7), Our Rules (field size and the
  swap offer), who starts, an optional friendly stake, and the level for Solo.
- **Empty, loading, unpaired, error:** shell-owned. A link asking for a preset that has not shipped (`big`) opens
  Classic.

### 3.2 Match screen: the `View`

Purpose: read the whole field at a glance, choose one cell exactly, see the two paths grow.

```
  ┌───────────── shell header ─────────────┐
  │ Sam            turn bar          Robin │   shell
  ├────────────────────────────────────────┤
  │ [◉ You ◇]      ⬡ a1         [◎ Robin ◇]│   ShoreKeys, in the empty corners (ours)
  │             ⬡ ⬡                        │
  │  light's  ⬡ ⬡ ⬡   dark's               │
  │  shore  ⬡ ⬡ ⬡ ⬡   shore                │   9 × 9 Board, a tall diamond
  │      a9 ⬡ ⬡ ⬡ ⬡ ⬡ i1                   │   (drawn small here)
  │  dark's ⬡ ⬡ ⬡ ⬡   light's              │
  │  shore    ⬡ ⬡ ⬡   shore                │
  │             ⬡ ⬡                        │
  │                ⬡ i9      [Take it…]    │   swap pill, only on the first reply (ours)
  │  caption strip (shell)                 │
  │  [ Undo ]                   [  Play  ] │   shell, thumb zone
  └────────────────────────────────────────┘
```

**Sizes.** The View reserves no height: everything of ours sits in the triangles the diamond leaves free. The Board
fits itself to `--table-view-h`.

| Field | Units | Cell at 360 × 640 (436 px view) | Cell on a tall phone (limited by 328 px width) |
|---|---|---|---|
| 7 × 7 | 700 × 1154.7 | 37.8 px | 46.9 px |
| 9 × 9 | 900 × 1501.1 | 29.0 px | 36.4 px |
| 11 × 11 (later) | 1100 × 1847.5 | 23.6 px | 29.8 px |

`layout.minViewPx` is 400, which keeps 9 × 9 cells at 26.6 px or more.

**Container.** `<div className="relative w-full">` around the Board. ShoreKeys, SwapCard and the pill are absolutely
placed children of this container, not of the Board: the Board box is only about 262 px wide at 360 × 640.

**`Board`** (board kit):

```tsx
const G = useMemo(() => fieldGeometry(view.n), [view.n]);            // hexRhombus(n)
<Board geometry={withShores(G, rise)} tokens={tokens} marks={marks} anim={anim} loupe piece="stone"
       underlay={<ShorePattern g={G} rise={rise} glow={glow} />} strokes={strokes}
       onCell={tap} describeCell={describeCell} label={`Field, ${view.n} by ${view.n}`} />
```

- `withShores(G, rise)` returns `G` with `borders` re-owned: entries 0 and 1 (rows 0 and n − 1, the **rising** pair)
  belong to `rise`, entries 2 and 3 (columns 0 and n − 1, the **falling** pair) to the other seat. Memoise by
  `(n, rise)`.
- `rise` as drawn is `view.rise`, except while a swap is proposed or has just been animated (3.3), when it is the other
  seat.
- No `flip`: both phones share one picture, so "the left corner" is the same place for both.
- Tokens: one per stone, `{ id: 'c' + cell, cell, side, kind: 'stone' }`. While I propose a swap, the opening stone is
  drawn with `side: me`.
- `strokes`: after the end `[{ cells: view.over.chain, side: view.over.winner }]`, else none.

**`ShorePattern`.** The kit draws shores in colour only, and colour must never be the only signal. On top of the kit's
20-unit band, along the same `borders` points, in that side's `edge` ink from `useBoardLook().style`: dark gets a solid
centre stripe 4 units wide; light gets beads (`stroke-dasharray="0 30"`, round caps, width 9). `glow` adds a third
stroke, 34 units wide at up to 45 % opacity in the side's `body` ink, used in 3.3 and section 8.

**`ShoreKey`** (two, 116 × 36 px pills, `surface-2`, top left mine, top right my partner's). Each holds a 20 px `Stone` in
that side's tone, "You" or the name (one line, ellipsis), and a 16 × 26 px diamond glyph with that side's two edges
thick. After a swap the glyphs change with the shores. At 200 % text the name is dropped and the stone and glyph stay.

**Marks**

| What | Mark | When |
|---|---|---|
| Newest stone | `last-to` on `view.last.cell` | always, until the match is over |
| My considered stone | `ghost`, `side: me` | `p.proposed?.t === 'place'` |
| Partner's considered stone | `ghost`, partner's side | `p.ghost?.t === 'place'`, nothing proposed by me |
| My considered swap | `selected` on the opening stone | `p.proposed?.t === 'swap'` |
| The Tide's suggestion (solo) | `hint` on the cell; for a swap, the pill or card button gets a ring | `p.hint` |
| The winning path | `win` on each cell of `view.over.chain` | over |

No `legal` dots: every open cell is legal, and 80 dots are noise.

**The swap offer.** Shown when `canSwap(view)`, it is my turn and `p.interactive`.

1. **SwapCard**, full container width, about 118 px tall, `surface`, at the bottom of the container; at the top (hiding
   the ShoreKeys) when the opening stone's centre lies below 65 % of the board height, so the stone is never covered.
   Title "Take their opening as yours?", body "Their stone rolls over to your side and the shores trade places. Then
   {name} plays next.", buttons **Take it** and **Leave it** (44 px).
2. **Take it** calls `p.propose({ t: 'swap' })` without `direct`. The card closes and the board shows the result: stone in
   my tone, shores traded. `p.say("Like this. Press Play to take it.")`. The shell's **Play** commits.
3. **Leave it**, or proposing any cell, closes the card for this mount. A 116 × 44 px pill stays in the lower right corner:
   **Take it instead**. While the swap is proposed the pill reads **Leave it** and calls `p.cancel()`.
4. With comfort Never, `p.policyFor({ t: 'swap' })` is not `preview` and **Take it** commits at once; free undo covers a
   slip.

**Interactions**

| Input | Result |
|---|---|
| Tap an open cell | `p.propose({ t: 'place', row, col })`; the shell previews. |
| Press and slide (cells under 36 px) | The kit's loupe magnifies the field above the finger; lifting proposes the cell in the lens. |
| Tap another cell while previewing | The preview moves there. This is also how to nudge by one cell. |
| Tap the previewed cell again | `p.propose` again; the shell treats it as Play. |
| Tap a stone | Same path: "There's already a stone there." A preview already showing stays. |
| Tap when it is not my turn or after the end | Same path; the shell owns the line. |
| Keyboard | Arrow keys move the focus, Enter or Space taps (board kit). |

**View states**

| State | Shown |
|---|---|
| `playing` set | The kit's scene. No ghost, card or pill. Taps are ignored by the shell. |
| Partner's or the Tide's turn | Newest stone ringed; the shell shows who is thinking. |
| Over | Path, `win` marks, no newest-stone ring. The result card rises over the lower part. |
| Called off or called | `view.over` is `null` but `session.outcome` or `calledOff` is set: a plain board, no path, no crash. |
| Shelved, loading, missing, error | Shell screens. |

### 3.3 Playing a commit

`usePlayEvents(p.playing, p.onPlayed, run)` with `useBoardAnimator(p.comfort.speed, { until: p.playing })`. During
playback `p.view` is still the position before the commit.

| Event | Steps |
|---|---|
| `place` | `{ t: 'place', token: 'c' + cell, cell, side: seat, kind: 'stone' }` |
| `swap` | `{ t: 'flip', token: 'c' + cell, cell, side: seat }`; 130 ms in (scaled by speed) set the local `traded` flag, so the shores change colour as the stone is edge-on; then `glow` both pairs for 600 ms. Resolve after 700 ms. Clear `traded` when `playing` becomes null (`view.rise` has caught up). |
| `link` | Two `line` steps that arrive together: `chain` from its start to the last placed cell, and from its end back to the same cell. The second has `with: true`; the shorter one gets `delay: 80 × (difference in cells)`. Skip a part of fewer than 2 cells. Then hold 250 ms. |

The last placed cell is always on the chain, because no chain existed before it. Paths measured in 1,860 trial games
had 7 to 23 stones; a typical `place` + `link` takes about 1.3 s and the watchdog allows 2.2 s. If a very long path
hits the watchdog the shell shows the final position, which is the same picture.

`paw`: the mover's otter colours when the mover is my partner, `'tide'` for the Tide, `null` for my own move.

### 3.4 Flows

**A. Apart.** Sam starts a match and opens on b4, a modest spot. Robin gets one notification, opens it, watches Sam's paw
set the stone down, and sees the swap card. Robin leaves it and plays e5. Two evenings later Robin's path meets.

**B. The dare.** Sam opens on e5, dead centre. Robin taps **Take it**, sees the stone turn light and the shores trade,
presses Play. Sam opens the app to a rolled-over stone and Catch-up's line "Robin takes the opening on e5. The shores
trade places." Sam now has the next stone and connects upper left to lower right.

**C. Together on the sofa.** Same match, both open. Each sees the other's considered stone wander before it lands.

**D. Solo.** Practise against the Tide, choose a level. The Tide may take my opening too. Undo takes back my stone and
its reply. No connection needed.

---

## 4. Rules and mechanics

### 4.1 Field, cells, shores

- `n` is 9 (Classic), 7 (Small field) or 11 (Big field, later). `cell = row × n + col`.
- Names match the kit's: column letter then `row + 1`, so cell 0 is `a1` (the top tip), `i1` the right corner, `a9` the
  left corner, `i9` the bottom tip and `e5` the centre of 9 × 9. A name does not depend on the size of the field.
- Neighbours as (row, col) steps, in this fixed order: `(−1, 0) (−1, +1) (0, +1) (+1, 0) (+1, −1) (0, −1)`. Note that
  `(+1, +1)` and `(−1, −1)` are **not** neighbours: two such cells stand one above the other with a gap between them.
- On screen, row 0 is the upper-right shore, row n − 1 the lower-left (the **rising** pair); column 0 is the upper-left
  shore, column n − 1 the lower-right (the **falling** pair).
- `state.rise` is the seat that joins row 0 to row n − 1. The other seat joins column 0 to column n − 1.
- The four corner cells touch two shores each, one of each pair, and count for whoever holds them.
- `rules.ts` does its own arithmetic and does not import the board kit.

### 4.2 Setup

Empty field. `rise = 0`, `first = turn = ctx.firstSeat`. The seed and any Head Start are ignored; this game has no Head
Start. Missing rule keys: `size: rules.size ?? 9`, `swap: rules.swap ?? true`.

### 4.3 Types

```ts
import type { Seat } from '@/kits/table-core-kit';

export interface HexRules { size?: 7 | 9 | 11; swap?: boolean }
export type HexMove = { t: 'place'; row: number; col: number } | { t: 'swap' };

export type HexEvent =
  | { t: 'place'; seat: Seat; row: number; col: number; cell: number }
  | { t: 'swap';  seat: Seat; row: number; col: number; cell: number }   // the opening stone that changed sides
  | { t: 'link';  seat: Seat; chain: number[] };                         // cells from shore to shore; ends the match

export interface HexState {
  n: 7 | 9 | 11;
  cells: (0 | 1 | 2)[];              // length n × n; 0 open, otherwise seat + 1
  rise: Seat;                        // joins row 0 to row n − 1
  first: Seat;                       // who opened
  turn: Seat;                        // meaningless once `over` is set
  ply: number;                       // commits so far, a swap included
  stones: [number, number];          // stones on the board by present owner
  swapRule: boolean;
  swapped: boolean;
  last: { t: 'place' | 'swap'; cell: number; seat: Seat } | null;
  over: null | { winner: Seat; chain: number[] };
}
```

State is plain JSON, about 290 bytes on an empty 9 × 9 field and under 600 on any. All fields exist from version 1, so
11 × 11 needs no migration.

### 4.4 The engine, `TableGame<HexState, HexMove, HexEvent, HexRules>`

| Member | Behaviour |
|---|---|
| `id`, `version` | `'table-hex'`, `1` |
| `setup` | 4.2 |
| `toMove(s)` | `null` when `over`, else `s.turn` |
| `legalMoves(s, seat)` | `[]` when over or not `seat`'s turn; else every open cell ascending, then `{ t: 'swap' }` last when `canSwap(s)` |
| `apply(s, m, seat)` | below. Never mutates. Throws `IllegalMoveError(sentence)` with the sentence from 4.6. |
| `outcome(s)` | `null`, or `{ kind: 'win', winner, reason: 'connected' }`. Never a draw. No `margin`. |
| `forced(s, seat)` | the only legal move when there is exactly one, else `null` |
| `explainIllegal`, `describe`, `encode`, `decode` | 4.6 |

Not implemented: `scores` (there is no score; the turn bar shows none), `viewFor`, `eventFor`, `reveals`.

**Placing.** Reject if over, wrong seat, `row` or `col` not a whole number on the field, or the cell is taken. Write
`seat + 1`; `ply + 1`; `stones[seat] + 1`; set `last`; emit `place`. Then look for a chain of the mover (4.5). If there is one:
`over = { winner: seat, chain }`, `turn` stays, emit `link`. Otherwise the turn passes. Only the mover is checked, because
a stone can never complete the other side's path. Stones never move and are never captured; there is no pass.

**The swap offer.** `canSwap(s) = s.swapRule && s.ply === 1 && !s.over`. The second player may answer the first stone with
`{ t: 'swap' }`:

1. The opening stone stays on its cell and becomes the swapper's: `cells[cell] = seat + 1`, `stones` is 1 for the swapper
   and 0 for the opener.
2. `rise` becomes the other seat, so the stone serves the same two shores as before, now for its new owner.
3. `ply = 2`, `swapped = true`, `last = { t: 'swap', cell, seat }`, emit `swap`. The opener moves next.

The offer exists for that one reply only: it is gone after any second stone, it cannot be answered with another swap,
and it does not exist before the first stone or when `swap` is off.

### 4.5 Finding the path

`chainOf(cells, n, seat, rise): number[] | null`, a breadth-first search:

1. The line of a cell is its row if `seat === rise`, else its column. Start from the seat's cells on line 0, ascending.
2. Expand through the seat's cells in the neighbour order of 4.1. The first cell taken **from** the queue on line n − 1
   ends the search. Follow the parents back and return the cells from line 0 to line n − 1.

This gives one of the shortest paths and always the same one. Exactly one seat has a path on any full field (tested,
11.3), which is why no draw code exists.

`needed(cells, n, seat, rise): number`: the fewest further stones the seat would need, if the other side stopped playing. Dijkstra
over cells with cost 0 (own), 1 (open) or impassable (theirs); `Infinity` when cut off. Used by the result line and one
feat. On an empty field it is `n`; after `e5 swap` it is 9 for the opener and 8 for the swapper.

Exported pure helpers: `neighboursOf(n)` (cached), `canSwap`, `chainOf`, `needed`, `cellName(row, col)`, `featsOf(final)`.

### 4.6 Text and move codes

`encode`: a placement is its name (`"e5"`), a swap is `"swap"`. `decode` accepts `/^([a-k])([1-9]|10|11)$/` or `swap` and
throws on anything else. A name outside this match's field decodes and is then refused by `apply`.

`describe(e, names)`, with `N = names[e.seat]`:

| Event | Line |
|---|---|
| `place` | "N places a stone on e5." |
| `swap` | "N takes the opening on e5. The shores trade places." |
| `link` | "N's shores meet. {k} stones, end to end." |

`explainIllegal(s, attempt, seat)`, first match wins, `null` when legal:

| Case | Line |
|---|---|
| Over | "This one's finished. The shores have met." |
| Not this seat's turn | "Not your stone yet." |
| Swap while it is off | "Swapping isn't in these rules." |
| Swap at any other time | "Only the very first stone can be taken." |
| Not on the field, or not a move at all | "That's off the field." |
| Taken cell | "There's already a stone there." |

### 4.7 Numbers in one place

| Thing | 7 × 7 | 9 × 9 | 11 × 11 |
|---|---|---|---|
| Fewest stones that can win (own / both) | 7 / 13 | 9 / 17 | 11 / 21 |
| Most commits (with a swap) | 49 (50) | 81 (82) | 121 (122) |
| Commits in trial games, middle 80 % | 15–27 | 23–47 | 30–62 |

The trial games are Swell against Swell on 9 × 9 and Surge against Swell on the others, so treat the last row as a guide: roughly 10 to 24 stones each on Classic.

### 4.8 The Tide (`bot.ts`)

Many random finishes, judged by who held each cell, with a table of "links" so the Tide understands the bridge. The bot
kit's `monteCarlo` is not exported yet and this does not wait for it.

**One sample** (`sample(cells, n, seat, rise, count, rng, links)`, `seat` to move): `count` times, shuffle the open cells and deal
them alternately, `seat` first, until the field is full; repair links; see who has a path (search only from row 0 for
`rise`; if it fails, the other seat won). For each open cell that `seat` held, count the finish and whether `seat` won it.
Use typed arrays and a stamp array instead of clearing. The value of a cell is `(wins + 1) / (held + 2)`, and a
probability `p` becomes points by `pts(p) = round((p − 0.5) × 2000)`, so 100 points is 5 % of a win.

**Links.** A link is two open cells of which one side needs only one:

| Between | Condition, for a stone at (r, c) | Its two cells |
|---|---|---|
| two of my stones | partner stone at (r − 1, c + 2) | (r − 1, c + 1), (r, c + 1) |
| | partner stone at (r + 1, c + 1) | (r, c + 1), (r + 1, c) |
| | partner stone at (r + 2, c − 1) | (r + 1, c − 1), (r + 1, c) |
| a stone and its shore, rising seat | r = 1; r = n − 2 | (0, c), (0, c + 1); (n − 1, c), (n − 1, c − 1) |
| a stone and its shore, falling seat | c = 1; c = n − 2 | (r, 0), (r + 1, 0); (r, n − 1), (r − 1, n − 1) |

Scan cells ascending, rows of the table in order; skip a link whose cells are taken, off the field or already in a
link. After dealing, if both cells of a link went to the other side, give one of them (a coin from `rng`) to the owner.

**Choosing.** With `winsNow(cells, n, seat, rise)` = the open cells that complete the seat's path at once:

1. Sample the position `tune.rollouts` times. Score every open cell with `pts`. Ripple uses no links and adds 120 to cells within
   two steps of the last stone.
2. A cell in my `winsNow` scores the kit's `WIN`. If the other side has any `winsNow` cells, every cell outside that set
   loses 2000.
3. **Surge only**, when it has no win and more than 2 cells are open: take the best 10. For each, place it. If that leaves the
   other side a `winsNow` cell, its score is `−2000 + score / 10`. Otherwise sample 160 finishes for the other side, value each
   reply as `(wins + 4 × m) / (held + 4)` with `m` the sample's overall share, average the best three replies to `b`, and
   score `round(0.8 × −pts(b) + 0.2 × score)`. All cells outside the ten rank below them.
4. **Swap.** When `canSwap`, add the swap with the best score + 400 if the opening is **strong**, else − 400. Strong
   means `row + col === n − 1` (the waist, from left corner to right corner) or at most one step from the centre.
5. **Opening**, when `ply === 0` and the swap rule is on: 500 for each cell exactly one step in from the edge that is not
   strong, 0 for the rest. Slips and noise then vary the choice.

The strong set comes from measurement: 40 games per opening on 9 × 9 without swapping, played by a lighter Surge. Openers
won 65–78 % from the waist and the centre, 53–65 % from beside the centre, and about half the time on average from the ring. The
set is a plausible habit, not solved theory; 7 × 7 and 11 × 11 use the same rule unmeasured.

**Levels** (`tuneLevels`; every other field keeps the kit's default):

| Level | `rollouts` | Links | Second look | Measured on 9 × 9 |
|---|---|---|---|---|
| Ripple | 60 | no | no | beat a random player 100 of 100 |
| Swell | 400 | yes | no | beat Ripple 196 of 200 |
| Surge | 1500 | yes | 10 cells × 160 | beat Swell 155 of 200, and Ripple 100 of 100 |

Swell beat Ripple 194 of 200 on 7 × 7 and Surge beat Swell 152 of 200 there. In all of these the opener won about half. Time per
decision on a development machine: Swell about 5 ms, Surge about 45 ms on average and 90 ms at worst on 9 × 9. A phone
several times slower still fits the 900 ms box. If playtesters find the step from Ripple to Swell too steep, lower
Swell's `rollouts` first, not its honesty.

**Shape of the strategy.** `ruleBased` does all its work in one step, which would freeze the page in the kit's
no-worker fallback. So write the search as a generator that yields every 40 finishes and wrap it:

```ts
function strategyOf(level: BotLevel): Strategy<HexState, HexMove> {
  const whole = ruleBased<HexState, HexMove>((v, _legal, seat, _l, rng, tune) => finish(think(v, seat, level, rng, tune)),
    { describe: LEVEL_FACT[level] });
  return { ...whole, name: 'finishes', begin: (ctx) => sliced(think(ctx.view, ctx.seat, level, ctx.rng, ctx.tune), ctx) };
}
export const botSpec: BotSpec<HexState, HexMove> = {
  game, strategy: { ripple: strategyOf('ripple'), swell: strategyOf('swell'), surge: strategyOf('surge') },
  levels: tuneLevels({ ripple: { rollouts: 60 }, swell: { rollouts: 400 }, surge: { rollouts: 1500 } }), disclosures: DISCLOSURES,
};
```

`sliced` returns a `SearchJob`: `step(sliceDeadline)` pulls the generator until it is done or `ctx.now() >= sliceDeadline`;
when `ctx.now() >= ctx.deadline` it asks the generator to stop (after at least one block of 40) and reports `timedOut: true`.
Surge stopped in its second look ranks the cells it did look at, then the others in first-look order. `result()` returns
the scored list best first (ties by lower cell, swap last), all `exact: true`, `scored: true`, `depth` 1 or 2, `nodes` = finishes.
`finish` runs the generator to the end. All randomness comes from `rng`.

### 4.9 Feats (`featsOf(final)`)

Returned in this order. None for a called or called-off match (`over` is `null`).

| id | Condition | Line | Seat | Feed |
|---|---|---|---|---|
| `neck-and-neck` | before the last stone the other side also needed exactly 1 | "Both paths were one stone from home" | none | yes |
| `short-crossing` | `stones[0] + stones[1] < 2n + 2` (under 20 on Classic, 16 on Small) | "Across in {total} stones between you" | winner | yes |
| `took-it` | `swapped` and the winner is not `first` | "Took the opening and made it count" | winner | yes |
| `long-way` | `chain.length ≥ 2n − 4` (14 on Classic, 10 on Small) | "Took the scenic route: {k} stones, shore to shore" | winner | yes |
| `gave-it` | `swapped` and the winner is `first` | "Gave the opening away and won anyway" | winner | no |

"Before the last stone" is `needed` on `final.cells` with `final.last.cell` opened again. In 200 trial games
`neck-and-neck` came up twice, so it is a story when it does.

---

## 5. Data model

This module **writes no documents of its own**. Core stores everything, in collections named after this module.

| Collection / channel | Writer | Content | Private | Write mode |
|---|---|---|---|---|
| `table-hex.matches/{matchId}` | core | match payload with `game: HexState` (stored plain: nothing is hidden), `rules: HexRules`, `presetId` | no | **compare-and-set** on every commit, undo, take-back and shelve |
| `table-hex.turns/{matchId}.{n}` | core | one commit: move code (`"e5"`, `"swap"`), seat, optional note | no | create once; reactions merge |
| `table-hex.solo/{memberId}.…` | core | practice state, move codes, level | **yes**, cached offline | plain set |
| `table-core-kit.results/{matchId}` | core | result record; `feats` are ids from 4.9 | no | written once |
| `table-core-kit.rules/table-hex` | core | Our Rules | no | merge |
| `table-core-kit.live.<matchId>` channel | core | the move I am considering | n/a | ephemeral, best effort |

`{ t: 'swap' }` is sent as a considered move like any other. The receiving View ignores a swap ghost: seeing your stone
wobble would be a tease, not information.

State after `e5 swap` on Classic with Sam opening (only the changed cell written out):

```json
{ "n": 9, "cells": ["… 81 entries, all 0 except index 40 = 2"], "rise": 1, "first": 0, "turn": 0, "ply": 2,
  "stones": [0, 1], "swapRule": true, "swapped": true, "last": { "t": "swap", "cell": 40, "seat": 1 }, "over": null }
```

View-only state, never stored: card closed, `traded`, `glow`, demo progress.

---

## 6. Content needed

All in `content.ts` as plain data, about 45 strings. Tone: a cozy game night, second person, never gloating, no word for
losing. Everything here is final copy unless marked.

### 6.1 Rules pages (five)

| # | Title | Body | Demo |
|---|---|---|---|
| 1 | Two shores each | "Two facing shores are yours, two are your partner's. Take turns placing one stone on any open cell. Stones stay where they land." | `shores`: `hexRhombus(5)`; each pair of shores glows in turn, then four stones land |
| 2 | Meet in the middle | "Join your two shores with an unbroken path of your own stones and the match is yours.\n\nBends are fine. Your path is their wall, so one of you always gets there: there are no draws." | `path`: a 5 × 5 field plays `c1 a2 c2 b2 b3 d2 b4 d3 a5` and lights up |
| 3 | The bridge | "Two stones with two open cells between them are as good as joined. If one cell is blocked, take the other.\n\nTry it: block either cell and see." | `bridge`: interactive, 6.2 |
| 4 | I'll have that one | "Going first is a real advantage. So after the very first stone, the other player may **take it**: the stone rolls over to them, the shores trade places, and the opener plays next.\n\nOpen with something you wouldn't mind facing." | `swap`: 5 × 5, a stone on c3 lands, rolls over, shores trade; loops |
| 5 | Reading the field | "• Play a little ahead of your partner, not right beside them.\n• A stone that helps your path and blocks theirs is worth two.\n• The middle reaches everywhere. The edges can wait." | none |

Demos are 5 × 5 fields about 124 × 200 px, not interactive, looping with a 1.4 s rest; under reduced motion they show the
final position.

### 6.2 The bridge demo

A hand-built `Geometry`, `kind: 'hex'`, 500 × 288.7 units, 14 cells in three rows (ids 0–4 at x = 50…450, y = 57.7; 5–8 at
x = 100…400, y = 144.3; 9–13 at x = 50…450, y = 230.9), drawn 328 px wide, so cells are 65 px. `neighbours`: centres within
101 units. Dark stones on 2 and 11; the two open cells between them are 6 and 7.

- Tapping 6 or 7 puts a light stone there; 450 ms later a dark stone takes the other and a stroke joins 2, that cell and
  11. Caption inside the demo: "Still joined." After 1.8 s it resets. Another cell: "Try one of the two in the middle."
- Untouched for 3 s, it plays itself, alternating sides. Under reduced motion it waits for a tap.

### 6.3 Coach lines (`def.coach(view, me)`; first match, else `null`)

| When | Line |
|---|---|
| `ply === 0`, swap rule on | "Pick a fair opening. If it's too good, it may be taken from you." |
| `canSwap(view)` | "Would you rather have that stone than face it?" |
| `swapped && ply === 2` | "The shores have traded. Check the corner to see which two are yours." |
| `ply` 2 or 3 | "Join your two shores. The corner shows which ones." |
| `ply` 4 to 7 | "Leave a gap of two cells between stones. It's hard to cut." |
| otherwise | `null` (the shell's general lines) |

No line ever warns that the other side is one stone away: `coach` cannot tell a partner match from practice, and a partner's
threat is theirs to enjoy and yours to spot.

### 6.4 Presets, Our Rules, screen copy

- `classic`, "Classic", "Nine by nine. The very first stone may be taken." → `{ size: 9, swap: true }`
- `quick`, "Small field", "Seven by seven. Over before the kettle boils." → `{ size: 7, swap: true }`
- Later: `big`, "Big field", "Eleven by eleven. Bring a snack." → `{ size: 11, swap: true }`
- `ruleSpecs`: `size`, choice, label "Field", help "How many cells along each shore.", default 9, options 7 "7 × 7", 9 "9 × 9" (11 joins with `big`); `swap`,
  toggle, label "The first stone can be taken", help "Keeps openings fair: the second player may swap sides after one stone.", default on.
- Swap: "Take their opening as yours?" · body in 3.2 · "Take it" · "Leave it" · "Take it instead" · "Like this. Press Play to take it."
- Against the Tide the card reads "Take the Tide's opening as yours?".
- `describeCell`: "e5, open" · "e5, your stone" · "e5, Robin's stone", plus ", on your shore" / ", on Robin's shore" for edge cells (corners:
  ", on both shores"). The kit adds "last move" and the rest.
- `scoreLines`: "Stones placed" (`stones`); "Stones from home, before the last" (`needed` for each seat on the position before
  the last stone, "blocked" for `Infinity`). None when `over` is `null`.

### 6.5 The Tide's level facts

| Level | `describe` | Disclosures |
|---|---|---|
| Ripple | "Imagines 60 quick finishes and picks a cell that did well." | "Likes to answer close to your last stone." · "Hasn't learned the bridge." |
| Swell | "Imagines 400 quick finishes and knows the bridge." | none |
| Surge | "Imagines 1500 quick finishes, then looks hard at its best ten cells and your replies." | none |
| all | | "Takes your opening when it sits near the centre or on the waist of the field." |

The numbers in the text come from `tune.rollouts`, not from typed constants.

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

This module calls no platform service. `feats` and `scoreLines` are its only inputs to core's result pipeline.

- **Rewards (weight 1, paid once by core):** a finished partner match gives 4 Shells to each partner and 5 Bond XP, the
  same for both sides, when each seat made at least 6 commits. The first finished partner match of Hex adds the Table
  Passport stamp (10 Shells each, 1 Pearl, 20 XP). Solo: 1 Shell, at most 5 a day across the table.
- Every natural end clears the floor (the shortest possible match is 7 commits against 6). Only an early "Call it" does not.
- **Notifications:** core's single "your turn" per change of turn, cleared when opened. Core writes the text ("Your turn in Hex",
  "Robin made a move."), so a swap is not named there; Catch-up tells it: "Robin takes the opening on e5. The shores trade
  places." Nothing for considered stones.
- **Feed:** one line per finished partner match, with the first feat marked for the feed. Nothing for solo.
- **Stats (core's result records):** played, wins per member, record by who opened, feats seen, solo record per level.
  No streaks, no ratings, no "longest losing" anything.

---

## 8. Juice and delight

**The first thirty seconds.** My two shores swell with light once as the first match opens (900 ms, `glow`), before any
word is read. The first tap raises a stone under the finger. The first reply brings the swap card, which is a joke, a
rule and a real decision at once.

**After a month.** Openings become a private language: what you think you can get away with, and what they have learned
to take. Small field for a quick one, feats that need a particular kind of game, Surge as a standing challenge.

| Moment | Motion | Sound (`sfx.play`) | Haptic |
|---|---|---|---|
| Loupe reaches a new cell | kit | none | kit's tap |
| Stone lands | kit `place`, 200 ms, partner's paw | kit's `place`; pitch 0.94 for dark, 1.06 for light | `light` on my own commit (shell) |
| Swap proposed | shores cross-fade 200 ms | `tap`, volume 0.4 | none |
| Swap played | stone rolls over, shores trade mid-roll, both pairs glow 600 ms | `whoosh`, volume 0.5, then `pop` | none |
| Paths meet | light runs in from both shores and meets at the last stone; the path stays lit | kit's `line` sounds, then one `success`, volume 0.7, at the meeting | shell's, winner only |
| Result | shell's card, confetti for the winner only | shell | shell |

- Set `layout.ownSounds: true`; the animator owns landing sounds.
- **Otters:** the shell's avatars and the partner's paw. No new otter art.
- **Restraint.** Nothing idles on the field. No sound for a partner's considered stone, no comment on a weak move, and the
  other side's unfinished path is never shown as "how you lost".
- Reduced motion or speed Off: stones and shores cross-fade in 150 ms, the path appears whole, no glow.

---

## 9. Accessibility and settings

- **Never by colour alone.** Dark stones carry a ring and light ones a dot (kit art). Shores are striped or beaded. The
  ShoreKeys show the same in words and shape. The path is a stroke plus `win` marks.
- **Targets.** 9 × 9 cells are 26.6 px or more, above the 24 px minimum but below 44, which is why every placement
  previews and the loupe exists. The loupe is never required: tap, look, tap the neighbour. All other controls are 44 px,
  except the ShoreKeys, which are not controls.
- **Screen reader.** Cells are the kit's labelled buttons with the words of 6.4. The ShoreKey's accessible name is "Your shores:
  upper right and lower left" (or "upper left and lower right"). The SwapCard is a labelled `region` announced politely; it does
  not trap focus, because the board behind it stays playable. Every commit's `describe` line goes to the shell's live region.
- **Text at 200 %.** ShoreKeys drop their names; the SwapCard grows upward and scrolls inside itself above 60 % of the View.
- **Comfort (shell):** confirm moves, speed, learner hints, left-handed, pieces and board (`comfort: { looks: BOARD_LOOKS }`). No settings
  of our own. With left-handed on, the pill moves to the lower left corner.
- **Both themes.** Keys, card and pill use semantic tokens. The field is an object and keeps its own colours. Check the
  `nightwater` board in Night Cove: a ShoreKey must stand out from the ground on its border alone.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs table-hex` is clean and every test in 11.3 passes, including 500 random games per field size
   with exactly one winner each and no draw.
2. A new Classic match shows an empty 9 × 9 diamond, dark on the upper-right and lower-left shores, light on the other two,
   in colour and pattern. A greyscale screenshot still tells both stones and shores apart in all three piece styles.
3. A tap shows a translucent stone and stores nothing until **Play**; tapping a neighbour moves it. This holds with both
   partners present.
4. Press-and-slide on 9 × 9 opens the loupe and lifting proposes the cell in the lens; everything also works with taps alone.
5. The second player sees the swap card on their first turn only, with the opening stone uncovered wherever it is
   (check a1, e5 and i9).
6. **Take it** previews the traded shores and the stone in my tone; Undo restores both; Play commits one swap, after which it is
   the opener's turn and no card appears on either phone.
7. With "The first stone can be taken" off, no card, pill or swap ever appears, also against the Tide.
8. A path wins in either direction, straight, bent, or along the waist for either seat; seven stones down the long
   diagonal do not (H5).
9. The ending lights the path from both shores to the last stone, keeps it after a reload, and marks only path stones,
   not every stone of the winner (H8).
10. Tapping a stone gives "There's already a stone there." and leaves a preview in place.
11. Solo works in flight mode at all levels. The Tide replies within 2.5 s on a mid-range phone, takes a win when it has
    one, and at Swell and Surge blocks a single winning cell. It takes e5 as an opening and leaves b2 at both levels.
12. With the worker blocked, practice still works and the page keeps responding while the Tide thinks.
13. At 360 × 640, in both themes, the whole field, both keys and the Play button are visible with no scrolling, and the
    keys do not touch a cell.
14. A called match shows a plain board with no path and does not crash.
15. Rules page 3 answers a block on either middle cell with the other one.
16. Reduced motion and speed Off show final positions at once and never leave the screen stuck.
17. **Two phones, the swap.** Sam starts a Classic partner match while Robin is elsewhere in the app. The opener plays e5. The other
    phone gets exactly one notification, opens it, sees the stone land, then the card. They take it. The opener's phone replays
    the stone rolling over and the shores trading, then says it is their go. Both phones show the same owner for e5 and for all
    four shores, and still do after a reload.
18. **Two phones, the end.** In a new match they play H7 (17 stones, nobody swaps). Both phones light the same nine cells, show the same result
    card with "Across in 17 stones between you", each partner gets the same Shells once, and one result record exists. Rematch from either
    phone opens one match, with the previous loser opening.
19. The module writes no documents, calls no platform service directly, and imports only `@/core/*`, the four declared kits
    and its own files.

---

## 11. Build notes

### 11.1 Size and files (about 590 lines without tests)

```
src/features/table-hex/
  feature.ts       manifest                                                        ~16
  App.tsx          <TableGameScreen def={def} />                                    ~4
  def.ts           wiring; the only file that knows every other file               ~40
  rules.ts         engine, chainOf, needed, featsOf; imports only core-kit         ~170
  View.tsx         Board, marks, playback, ShorePattern, ShoreKey, SwapCard        ~170
  demos.tsx        four rules demos                                                ~70
  bot.ts           sample, links, think, sliced, botSpec                          ~140
  bot.worker.ts    serveBot(botSpec)                                                ~3
  content.ts       every string and the rules pages as data                       ~100
  rules.test.ts, bot.test.ts, e2e.play.mjs, README.md
```

```ts
export default defineFeature({
  id: 'table-hex', title: 'Hex',
  tagline: 'Join your two shores. One of you always will.',
  icon: '⬡', load: () => import('./App'),
  keywords: ['hex', 'connect', 'path', 'bridge', 'stones', 'board', 'strategy'],
  order: 130, needsPartner: false,
  shelf: 'board', models: ['versus', 'async-turns', 'realtime'], minutes: [5, 15],
  soloPlay: 'full', offlineSolo: true,
});
```

`def.ts` follows Four §11.2 with: `ruleSpecs` and `presets` from 6.4 (Classic and Small field); no `headStarts`; `coach`;
`bot: { connect, levels: [...BOT_LEVELS], card: (l) => levelCard(botSpec, l), lines: TIDE_LINES }`; `scoreLines`; `feats: (final) => featsOf(final)`;
`layout: { cellPx: 29, minViewPx: 400, ownSounds: true }`; `comfort: { looks: BOARD_LOOKS }`. The worker is created only in `def.ts`.

Build order: `rules.ts` with tests, `bot.ts` with tests, `content.ts`, `View.tsx`, `def.ts`, demos, two-phone script. If time runs short,
cut the `shores` and `swap` demos, never the bridge.

### 11.2 Easy to get wrong

- **The two missing neighbours.** Hex has six neighbours, not eight. `(+1, +1)` looks adjacent in a grid array and is not.
  H5 catches it.
- **Who owns which shore after a swap.** Every path test must take `rise` from the state, never from the seat number.
- **The shores change before `view` does** while a swap plays. One local flag, cleared when `playing` ends.
- **The swap in `legalMoves`.** The shell checks legality by move code; leaving it out makes the button silently useless.

### 11.3 Pure-logic tests

Seat 0 opens unless stated; the seat for each move is `toMove(state)`. All vectors come from a reference
implementation of section 4 run against the real core kit.

| # | Rules | Moves | Expected |
|---|---|---|---|
| H1 rising | 7, no swap | `d1 a1 d2 b1 d3 a2 d4 b2 d5 a3 d6 b3 d7` | ply 13, seat 0 wins, chain `d1 d2 d3 d4 d5 d6 d7` = `[3,10,17,24,31,38,45]` |
| H2 falling | 7, no swap | `a1 a4 b1 b4 c1 c4 a2 d4 b2 e4 c2 f4 a3 g4` | ply 14, seat 1 wins, chain `[21,22,23,24,25,26,27]` |
| H3 waist, seat 0 | 7, no swap | `a7 a1 b6 b1 c5 a2 d4 b2 e3 a3 f2 b3 g1` | ply 13, seat 0 wins, chain `g1 f2 e3 d4 c5 b6 a7` = `[6,12,18,24,30,36,42]` |
| H4 waist, seat 1 | 7, no swap, `firstSeat: 1` | as H3 | seat 1 wins, `stones [6,7]`, the same cells in the other order, from `a7` |
| H5 long diagonal | 7, no swap | `a1 g1 b2 f1 c3 e1 d4 g2 e5 f2 f6 g3 g7` | ply 13, **not over**, seat 1 to move |
| H6 swap wins | 7, swap | `d4 swap a1 d1 b1 d2 a2 d3 b2 d5 a3 d6 b3 d7` | after `swap`: ply 2, `stones [0,1]`, `rise 1`, turn 0. End: ply 14, seat 1 wins, `stones [6,7]`, chain as H1; feats `short-crossing`, `took-it` |
| H7 bent | 9, swap on, not used | `e1 h1 e2 h2 e3 h3 d4 h4 d5 h5 c6 h6 c7 h7 b8 h8 b9` | ply 17, seat 0 wins, chain `e1 e2 e3 d4 d5 c6 c7 b8 b9`; feat `short-crossing` |
| H8 spare stone | 7, no swap | `c1 a1 c2 b1 d2 a2 c3 b2 c4 a3 c5 b3 c6 a4 c7` | ply 15, seat 0 wins with 8 stones, chain of 7 without `d2` |
| H9 full field | 7, no swap | `b3 f1 e6 g4 e4 b5 f7 a7 c5 e1 d6 g3 g6 f2 g5 c7 f3 b7 b4 a5 e7 a3 b2 d7 a2 d4 c2 a4 e5 b6 c6 g1 f4 d5 e3 c1 f5 b1 d1 f6 d3 c3 g2 e2 a1 a6 g7 c4 d2` | the 49th stone wins for seat 0, `stones [25,24]`, chain `d1 d2 d3 e3 e4 e5 e6 e7` |
| H10 neck and neck | 7, no swap | `d1 a4 d2 b4 d3 c4 d5 e4 d6 f4 d7 g4 d4` | ply 13, seat 0 wins; seat 1 needed 1; first feat `neck-and-neck` |

- **Refused:** `swap` first; `d4 swap swap`; `d4 a1 swap`; `d4 swap` with the rule off; `d4 d4`; `h1` on 7 × 7; a wrong seat; a fractional row; any move
  after the end. Each throws the 4.6 sentence, and `explainIllegal` is `null` exactly for legal moves. `decode('z9')`,
  `decode('a0')`, `decode('a12')` and `decode('')` throw.
- **No draws, on whole fields:** for n in 3, 7, 9 and 11, 2,000 random complete fillings: exactly one of `chainOf(…, 0, …)` and
  `chainOf(…, 1, …)` is non-null, for `rise` 0 and 1.
- **Fuzz:** `fuzzSelfPlay(game, { games: 500, rules, seed: 'hex-fuzz', maxCommits: n × n + 1, invariant })` for 7, 9 and 11, swap on
  and off: 500 finished, 0 draws. Invariant: `over` exactly when one side has a path, never both; `stones` match `cells`; stones on
  the field = `ply`, less 1 if `swapped`; every chain cell belongs to the winner, consecutive ones are neighbours, and the chain contains `last.cell`.
- **Contract:** `apply` works on a deep-frozen state; codes round-trip; `describe` is never empty; `setup` with `firstSeat: 1` still has `rise 0`.
- **`needed`:** 9 on an empty Classic field; 9 and 8 (seats 0 and 1) after `e5 swap`; `Infinity` for the loser of H1.
- **Geometry use:** `withShores(hexRhombus(9), 1).borders` sides are `[1, 1, 0, 0]`.
- **Bot:** after the first 12 moves of H1 every level plays `c7` or `d7` (both win). After `d1 a1 d2 b1 d3 a2 d4 b2 d5 a3 d7` (7 × 7), `winsNow` for seat 0 is
  exactly `d6`, and Swell and Surge answer `d6` for 50 seeds. After `d4 a1 e2`, `linksOf` returns `[1, d3, e3]` and `[1, e1, f1]`. Swell and Surge
  take `e5` and leave `b2` on 9 × 9, for 20 seeds. Every level returns a legal move in 100 random positions, and the same seed gives the same
  move. A search stepped with a clock that is already past its deadline still returns a legal, scored list with `timedOut: true`.
  `selfPlay` on 9 × 9: Swell beats Ripple in at least 16 of 20. Keep Surge matches out of the unit tests; they take seconds each.

### 11.4 Kit assumptions and fallbacks

A1 and A2 are confirmed in the built board kit: `hexRhombus` returns `borders` in exactly that order, and `BOARD_CAPS.loupe` is
true. A5 matches the shell's spec; the shell had no code yet.

| # | Assumption | If it does not hold |
|---|---|---|
| A1 | `hexRhombus(n)` is exported, with ids `row × n + col` and `borders` in the order row 0, row n − 1, column 0, column n − 1. | Build the same `Geometry` in this folder from Board Kit 4.4 (R5): centre `x = 50n + 50(col − row)`, `y = 57.735 + 86.603(row + col)`. If only the order of `borders` differs, find the pairs by their points. |
| A2 | `BOARD_CAPS.loupe` is true. | Nothing changes in code: preview plus tapping a neighbour is complete without it. |
| A3 | `Board` draws `borders` in the owner's colours, below `underlay`. | Draw the band in `ShorePattern` too: 20 units in `edge`, 13 in `body`. |
| A4 | `useBoardLook().style` gives both tones' inks. | Draw the pattern in the theme's `line` colour. |
| A5 | `ViewProps` has `say`, `policyFor`, `hint`; `def` has `coach`; `layout` has `ownSounds`. | Use `why` for the swap line; treat the policy as `preview`; leave out hint and coach. |
| A6 | `propose(m)` without `direct` previews a move that has no cell. | It compares move codes, so it should. If not, keep the considered swap in View state and call `propose(m, { direct: true })` from a "Yes, take it" button on the card. |
| A7 | The shell passes a finished batch's events for `swap` in Catch-up like any other. | None needed; the final position is right without the animation. |
| A8 | The catalog lists `big` before it works; the shell opens Classic for an unknown preset. | Ask core to unlist it until it ships, so Twist of the Week does not offer it. |
| A9 | `Strategy` objects may be made outside the bot kit (`begin` replaced as in 4.8). | Use plain `ruleBased` with Surge at 600 finishes and 6 × 80; note the page stutter without a worker in the README. |

### 11.5 Risks

- **Mis-taps** are the main risk to fun at 29 px. Test on a real phone with a thumb before polishing anything else. If the
  loupe feels late, that is a board kit request, not something to patch here.
- **The swap confuses first-timers.** The preview is the explanation; do not add a longer text. Watch one person who has never
  played read the card.
- **Swapping changes shores, not colours.** Someone who always looks for "dark goes up to the right" will slip once. The keys,
  the glow and the coach line exist for that move.
- **Bot strength was measured between bots**, not against people. Expect to retune `rollouts` after the first real games.
- **Worker bundle.** `bot.ts` imports `rules.ts` and the bot kit only: no React, no board kit.

### 11.6 v1 and later

**v1:** 9 × 9 and 7 × 7; placement with preview and loupe; the swap offer with its card, preview and animation; path finding and
the two-shore ending; partner mode apart and together; solo at three levels with the shell's hint; shore patterns and keys; two
rule settings; five feats; five rules pages with the live bridge; all tests above, with the engine already supporting 11 × 11; the two-phone script.

**Later, in this order:**

1. **Big field** 11 × 11: one preset and one option. Cells are 23.6 px at 360 × 640, so ship it only with the loupe, and set `minViewPx` to 444.
2. **Path hints** for learners: each side's current shortest route as a faint dotted trail in `underlay`, from the search behind `needed`. Solo and
   learner hints only; in a partner match a member sees only their own.
3. **Us vs the Tide** and one-phone, when core and shell switch those modes on. The swap card then says "Take the Tide's opening as ours?".
4. **Opening shelf:** a little diamond in the lobby (`lobbyTop`) with a dot for every first stone the two of you have ever tried, and how
   many of them were taken.
5. The bot kit's shared `monteCarlo`, if it proves stronger in the same tests.

`e2e.play.mjs` outline: A starts a Classic partner match while B stays on the home screen → on the opener's phone tap cell 40 (e5), assert one
ghost, `shot('preview')`, Play → the other phone opens the match, assert the card and that cell 40 is uncovered, `shot('swap-card')` →
**Take it**, `shot('swap-preview')`, Play → both phones: cell 40 has side = the swapper, the opener has the turn, no card →
new match, play H7 from whichever phone has the turn (on the first reply press **Leave it**), comparing all stones on both phones after
each move → assert nine `win` cells and the same card on both, `shot('path')` → rematch, assert the loser opens → on A, practise at
Ripple, one move, expect a reply or a swap within 3 s, `shot('solo')`. Selectors: `data-tb-cell`, `data-tb-token`, and roles with the words of 6.4.

---

## Changes

After the first version, 26 December:

- Notification text is core's, so a swap is told in Catch-up and not in the notification (7).
- Kit assumptions A1 and A2 are confirmed. No rule or shape changed.
