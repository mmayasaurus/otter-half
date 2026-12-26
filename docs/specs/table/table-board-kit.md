# `table-board-kit` — Board Kit

| | |
|---|---|
| Kind | kit (geometry, SVG board components, piece art, board input, board animation; no manifest, no route) |
| Size | L (about 2,500 lines without tests) |
| Priority | 1, wave 0 of the `table-*` domain |
| Domain kits it depends on | `table-core-kit`: the types `Seat`, `Comfort`; the hook `useComfort` |
| Platform it uses | `@/core/fx` (`sfx`, `haptics`, `useReducedMotion`), `@/core/ui` (`cx`, semantic tokens for focus and captions). `@/core/sdk` in the dev bench only |
| Code | `src/kits/table-board-kit/`, public entry `index.ts` |
| Consumers | wave 1: four-in-a-row, reversi, mancala, dots-boxes, checkers, chess, sea-battle · wave 2: backgammon, gomoku, ultimate-ttt, morris · wave 3: go, hex, race |

Binding inputs: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/table/_overview.md` (3.2, 3.4, 3.7, 4.4, 8) and
the View contract in `table-shell-kit.md` 3.5. Every export and prop of the overview 4.4 sketch is kept with the
same name and meaning. Everything added is optional; section 11.7 lists the additions.

Words used below. **Unit**: one viewBox unit; one grid cell is 100 units wide. **px**: CSS pixels on the phone.
**Scene**: the pieces as currently drawn while an animation runs. **Tone**: `dark` or `light`, how a side is drawn.
**View**: a game's `View.tsx`.

---

## 1. Summary and fantasy

This is the board the otters built: weathered planks, a hand-inked tide chart, or dark water by lantern light, with
sea-glass discs, river stones, a chess set whose knights are seahorses, and pits full of pebbles. Every board and
pencil game on the Driftwood Table is laid out, touched and animated by this kit, so once the two of you have
played one game your thumbs already know the next.

What it adds for a couple is presence. When you open a match hours later, your partner's move is not a changed
picture: a small paw in their otter's fur colour slides the piece across the board in front of you. That is the
first thirty seconds. What lasts for months is feel (a click that rises as a rack fills, flips that ripple outward,
pebbles that patter round the pits) and comfort: each of you picks your own board and pieces, and the game stays
the same game on both phones.

---

## 2. Modes and two-player model

The kit holds no match state, sends nothing and knows no rules. It draws what a View hands it. Its two-player
job is to make the same commit readable on two different phones.

### 2.1 One move on two phones (reference sequence, chess, Sam and Robin)

1. Sam taps a knight. `useSelectMove` selects it: tinted square, dots on empty targets, notched rings on
   captures. This is local; Robin sees nothing.
2. Sam taps a target. The View calls `propose(move)`. Under the shell's `preview` policy the View passes a
   `ghost` mark, so a translucent knight stands on the target. Nothing is committed yet.
3. If Robin has the match open, the shell carries the considered move over core's channel and Robin's View draws
   the same `ghost` mark in Sam's tone. It is decoration and may be dropped at any time.
4. Sam presses **Play**. The shell hands Sam's View the events (`playing`), the View maps them to `BoardAnim`
   steps, and the knight slides while core's compare-and-set write is in flight.
5. Robin online: the commit arrives by document sync within about a second and Robin's View plays the same
   steps, with Sam's paw on the piece. Robin away: the same steps play in Catch-up whenever Robin next opens it.
6. Robin's board is flipped, so Robin's own side is at the bottom. Cell ids are the same on both phones; only the
   drawing is rotated.

If Sam's write is refused as stale, the shell ends the batch and the board falls back to the tokens it is given
(4.8). The board can never show a position that the View did not pass, apart from the running animation.

### 2.2 In each session mode

| Mode | What the kit does |
|---|---|
| `partner` | As above. `flip` is set by the View from the viewer's seat or tone. |
| `team` | Both partners look from the couple's side. The Tide's reply is animated with a small wave instead of a paw. |
| `solo` | Same components, fully offline: the kit makes no request of any kind. |
| `tabletop` | The View either flips per turn or passes `rotateSide` so the far player's pieces stand upright for them. |

### 2.3 When the partner is away or offline

Nothing in the kit waits for anyone. Selection, previews, geometry, piece art and demos work with no connection.
There is no loading state (all art is code) and no error state beyond "draw what is valid" (4.11). If the member's
comfort settings have not loaded yet, the first theme and first piece style are used, then swapped in place.

### 2.4 What is personal and what is shared

Theme and piece style are the viewer's own (`Comfort.boardTheme`, `Comfort.pieceStyle`). **Tone is shared**: if
Sam plays dark, Sam is dark on both phones in every style, so "your dark bishop" always means the same piece.

---

## 3. Public API

Everything below is exported from `@/kits/table-board-kit`. Items marked *(added)* extend the overview sketch.
Items marked **R1–R5** were planned as riders. All five are built, work and are exported, and both flags in `BOARD_CAPS` are true.

### 3.1 Geometry (pure, no React)

```ts
import type { ReactNode } from 'react';
import type { Comfort, Seat } from '@/kits/table-core-kit';

export type CellId = number;
export type CellShape = 'square' | 'circle' | 'hex' | 'pit' | 'store' | 'triangle';

export interface Cell {
  id: CellId;
  x: number; y: number;                 // centre, in units, for an unflipped board
  r: number;                            // radius a piece standing here is drawn at
  shape: CellShape;
  label: string;                        // short name: 'e4', 'house 3'
  w?: number; h?: number;               // (added) full hit box; default 2r × 2r
  tag?: { x: number; y: number };       // (added) where a count numeral is drawn (pits and stores)
  alt?: boolean;                        // (added) the second colour of a checker pattern
}
export interface Geometry {
  kind: 'cells' | 'points' | 'hex' | 'graph' | 'pits' | 'track';
  width: number; height: number;                                    // viewBox is 0 0 width height, edge to edge
  cells: Cell[];
  lines?: [number, number, number, number][];                       // board markings
  neighbours(id: CellId): CellId[];
  rows?: number; cols?: number;                                     // (added) grids and hex only
  stars?: CellId[]; coords?: boolean;                               // (added)
  flipMode?: 'rotate' | 'mirror-y';                                 // (added) default 'rotate'
  borders?: { side: Seat; points: [number, number][] }[];           // (added) owned edges (hex)
}

export function squareGrid(rows: number, cols: number, o?: {
  on?: 'cells' | 'points'; checkered?: boolean; coords?: boolean; stars?: CellId[];
  neighbours?: 'orthogonal' | 'all';                                // (added) default 'orthogonal'
}): Geometry;
export function pitBoard(perSide: number): Geometry;
export function graphBoard(nodes: { x: number; y: number; r?: number; label?: string }[], links: [number, number][],
  o?: { kind?: 'graph' | 'track'; width?: number; height?: number }): Geometry;          // R3
export function pointsBoard(): Geometry;                                                 // R4
export function hexRhombus(n: number): Geometry;                                         // R5

export function at(g: Geometry, row: number, col: number): CellId;            // throws RangeError off the board or on a non-grid
export function rowCol(g: Geometry, id: CellId): [row: number, col: number];  // (added) inverse of at
export function cellCenter(g: Geometry, id: CellId, flip?: boolean): [x: number, y: number];          // (added) as drawn
export function cellAt(g: Geometry, x: number, y: number, flip?: boolean): CellId | null;             // (added) hit test, units
export function cellTowards(g: Geometry, from: CellId, dir: 'up' | 'down' | 'left' | 'right', flip?: boolean): CellId | null;   // (added)
export function cellPxAt(g: Geometry, widthPx?: number): number;              // (added) smallest tap size; width default 328
```

Rules files (`rules.ts`) do **not** import this kit: they run in bot workers and keep their own arithmetic. A
View converts between the two. Hand-built `Geometry` objects are fully supported (`table-four-in-a-row` does it).

### 3.2 Tokens, marks, strokes

```ts
export type Tone = 'dark' | 'light';                                          // (added)
export interface Token {
  id: string;                           // unique within one tokens array
  cell: CellId; side: Seat | 'neutral';
  kind?: string;                        // 'disc' | 'stone' | 'checker' | 'pebbles' | 'K' 'Q' 'R' 'B' 'N' 'P' | anything for renderToken
  count?: number; crowned?: boolean;
  stack?: number;                       // 0 = bottom, when several tokens share a cell
}
export type MarkKind = 'legal' | 'capture' | 'selected' | 'last-from' | 'last-to' | 'ghost' | 'forced' | 'threat'
                     | 'win' | 'hint' | 'hit' | 'miss';
export type Mark = { cell: CellId; side?: Seat; kind: MarkKind;
                     token?: Partial<Token> };                                // (added) what a ghost looks like
export interface Stroke { cells: CellId[]; side?: Seat }                      // (added) a drawn line through cell centres
```

### 3.3 `Board`

```ts
export interface BoardProps {
  geometry: Geometry; tokens: Token[]; marks?: Mark[]; flip?: boolean;
  renderToken?(t: Token, px: number): ReactNode;     // SVG centred on (0,0) in a 100-unit box; px = size of that box on screen
  onCell?(id: CellId): void;
  onDrag?(from: CellId, to: CellId): void; canDrag?(id: CellId): boolean;            // R1
  loupe?: boolean;                                                                   // R2
  describeCell?(id: CellId): string; overlay?: ReactNode;
  // additions
  anim?: BoardAnimator;                              // connects an animator (3.5); same effect as rendering anim.layer
  strokes?: Stroke[];
  underlay?: ReactNode;                              // SVG in geometry units, between the ground and the marks (boats, territories); NOT flipped: place parts at cellCenter(g, id, flip)
  tones?: [Tone, Tone];                              // tone by seat, default ['dark', 'light']
  piece?: 'disc' | 'stone' | 'checker';              // art for tokens without a kind; default: stone on points and hex, pebbles in pits, else disc
  rotateSide?: Seat | null;                          // draw this side's tokens upside down (one-phone mode)
  onDragStart?(from: CellId): void;                  // R1
  reserve?: number;                                  // px of view height used by other parts of the View; default 0
  label?: string;                                    // accessible name of the board; default 'Board'
  look?: { theme?: string; style?: string };         // overrides the member's comfort (demos, gallery)
}
export function Board(p: BoardProps): JSX.Element;
```

`Board` without `onCell` and `onDrag` is a picture: no buttons, `role="img"`. Rules-page demos use it that way.

### 3.4 `useSelectMove`

```ts
export function useSelectMove(o: {
  canSelect(c: CellId): boolean;
  targets(from: CellId): { cell: CellId; capture?: boolean }[];
  onMove(from: CellId, to: CellId): void;
  why?(c: CellId, from: CellId | null): string | { line: string; pulse?: CellId[] } | null;   // pulse and from: (added)
  say?(line: string): void;                          // (added) pass the View's `why`; receives the line
  enabled?: boolean;                                 // (added) default true; false: no selection, no marks
  locked?: CellId | null;                            // (added) this piece must continue (mid multi-jump)
  hints?: boolean;                                   // (added) default true; false hides legal dots, never capture rings or the selection
}): { selected: CellId | null; marks: Mark[]; onCell(id: CellId): void; onDrag(from: CellId, to: CellId): void;
      onDragStart(from: CellId): void; clear(): void };
```

### 3.5 Animation

```ts
interface AnimBase {
  with?: boolean;                                    // (added) start together with the current group, not after it
  delay?: number;                                    // (added) ms at 1×, from the group start (with) or from the end of the last group
  sfx?: false | { name?: SfxName; pitch?: number; volume?: number };                 // (added) silence or tune the step's sound
}
export type BoardAnim = AnimBase & (
  | { t: 'place' | 'remove' | 'flip' | 'promote' | 'pulse'; token?: string; cell: CellId; side?: Seat; kind?: string }
  | { t: 'move' | 'drop' | 'hop'; token: string; from?: CellId; to: CellId; via?: CellId[]; side?: Seat; kind?: string }
  | { t: 'sow'; from: CellId; path: CellId[] }
  | { t: 'scoop'; from: CellId[]; to: CellId }       // (added) pebbles from several pits into one (captures, end sweep)
  | { t: 'line'; cells: CellId[]; side: Seat });

export interface RunOptions { gapMs?: number; quiet?: boolean; paw?: { fur: string; belly: string } | 'tide' | null }
export interface BoardAnimator {
  run(a: BoardAnim[], o?: RunOptions): Promise<void>;   // never rejects, always resolves
  skip(): void; busy: boolean;
  layer: ReactNode;                                  // a connector; render once as `overlay` or beside <Board> in the same wrapper
  release(): void;                                   // (added) drop the held last frame now
}
export function useBoardAnimator(speed: Comfort['speed'], o?: { until?: unknown }): BoardAnimator;

// pure helpers (added)
export function applyAnim(tokens: readonly Token[], a: BoardAnim): Token[];                           // the scene after one step
export function planTimeline(tokens: readonly Token[], a: BoardAnim[], g: Geometry, gapMs?: number): { start: number; end: number }[];
export function animMs(tokens: readonly Token[], a: BoardAnim[], g: Geometry, speed: Comfort['speed'], reduced: boolean): number;
export function rippleFlips(g: Geometry, origin: CellId, cells: CellId[], side: Seat): BoardAnim[];   // flips ordered outward
```

### 3.6 Pieces

```ts
export interface PieceProps {
  side?: Seat; tone?: Tone;                          // tone wins; otherwise tones[side] of the surrounding board; 'dark' as last resort
  size?: number;                                     // given: a standalone <svg> of that many px. Absent: a bare <g> for renderToken
  detail?: 'full' | 'simple';                        // default by size: simple under 30 px
  title?: string;                                    // accessible name; without it the art is aria-hidden
}
export function Disc(p: PieceProps): JSX.Element;
export function Stone(p: PieceProps): JSX.Element;
export function Checker(p: PieceProps & { crowned?: boolean }): JSX.Element;
export function ChessPiece(p: PieceProps & { kind: 'K' | 'Q' | 'R' | 'B' | 'N' | 'P' }): JSX.Element;
export function Pebbles(p: { count: number; size?: number; rx?: number; ry?: number; seed?: number; numeral?: boolean }): JSX.Element;   // numeral default true
export function PieceRow(p: { pieces: { kind?: string; side: Seat; count: number }[]; size?: number; label: string;
                              tones?: [Tone, Tone] }): JSX.Element;            // (added) captured pieces, count always a numeral
```

### 3.7 `EdgeGrid`

```ts
export type EdgeId = string;                         // 'h:r:c' above box (r,c), r 0..rows · 'v:r:c' left of box (r,c), c 0..cols
export function EdgeGrid(p: {
  rows: number; cols: number;                        // boxes, not dots
  edges: Record<EdgeId, Seat | 'neutral'>;           // 'neutral' (added): a border drawn at setup
  boxes: (Seat | null)[];                            // row-major, length rows × cols
  last?: EdgeId[]; ghost?: EdgeId | null; onEdge?(edgeId: EdgeId): void;
  // additions
  ghostSide?: Seat; tones?: [Tone, Tone]; names?: [string, string]; reserve?: number; label?: string;
  speed?: Comfort['speed'];                          // default: the member's comfort
  onSettled?(): void;                                // once after each change of edges or boxes has finished drawing
  look?: { theme?: string; style?: string };
}): JSX.Element;
export function allEdges(rows: number, cols: number): EdgeId[];                       // (added) h edges, then v edges, row-major
export function boxesOfEdge(rows: number, cols: number, id: EdgeId): number[];        // (added) 1 or 2 box indexes
export function edgesOfBox(rows: number, cols: number, box: number): [EdgeId, EdgeId, EdgeId, EdgeId];   // (added) top, right, bottom, left
export function edgeAt(rows: number, cols: number, x: number, y: number): EdgeId | null;   // (added) units
export function edgeHitPx(cols: number, widthPx?: number): number;                    // (added) for layout.cellPx; width default 328
export function edgeName(rows: number, cols: number, id: EdgeId): string;             // (added) 'above row 2, box 3'
```

### 3.8 Looks

```ts
export interface PieceInk { body: string; shade: string; edge: string }
export interface PieceStyle { id: string; name: string; blurb: string; dark: PieceInk; light: PieceInk; texture: 'frost' | 'speckle' | 'ridge' }
export interface BoardTheme { id: string; name: string; blurb: string; ground: string; alt: string; well: string; line: string;
                              mark: string; alert: string; wellMark: string; texture: 'planks' | 'chart' | 'ripples' }
export const PIECE_STYLES: readonly PieceStyle[];    // seaglass (default), pebble, shellwork
export const BOARD_THEMES: readonly BoardTheme[];    // driftwood (default), tidechart, nightwater
export function useBoardLook(): { theme: BoardTheme; style: PieceStyle };             // (added) 'default' and unknown ids → the first entry
/** (added) Drop straight into a game's def: `comfort: { looks: BOARD_LOOKS }`. Matches the shell's ComfortLook shape. */
export const BOARD_LOOKS: { key: 'pieceStyle' | 'boardTheme'; label: string; options: { id: string; label: string; swatch: () => JSX.Element }[] }[];
export const BOARD_CAPS: Readonly<{ drag: boolean; loupe: boolean }>;                 // (added) what this build supports: both true
```

### 3.9 Usage

**A. Reversi: placement, preview, ripple flips.**

```tsx
const G = squareGrid(8, 8);

export function View(p: ViewProps<State, Move, Ev>) {
  const anim = useBoardAnimator(p.comfort.speed, { until: p.playing });
  usePlayEvents(p.playing, p.onPlayed, (evs) =>
    anim.run(evs.flatMap((e) => e.t === 'place'
      ? [{ t: 'place', cell: e.cell, side: e.seat } as const, ...rippleFlips(G, e.cell, e.flipped, e.seat)] : []),
      { paw: pawOf(p.session, evs) }));                                    // the mover's otter, null for my own move
  const marks: Mark[] = [
    ...(p.hints && !p.proposed ? p.legal.map((m) => ({ cell: m.cell, kind: 'legal' as const })) : []),
    ...(p.proposed ? [{ cell: p.proposed.cell, kind: 'ghost' as const, side: p.me }] : []),
    ...(p.view.last != null ? [{ cell: p.view.last, kind: 'last-to' as const }] : []),
  ];
  return <Board geometry={G} tokens={tokensOf(p.view)} marks={marks} anim={anim} label="Reversi board"
                onCell={(cell) => p.propose({ cell })} />;
}
```

**B. Checkers: tap a piece, then a target; a chain keeps the piece.** `chain` is the View's local state (squares
landed on so far), as the shell's View contract asks for multi-step turns.

```tsx
const sel = useSelectMove({
  enabled: p.interactive,
  canSelect: (c) => movers.has(c), targets: (from) => nextLandings(p.legal, from, chain),
  onMove: (from, to) => step(from, to),               // extends `chain`; calls p.propose when the path is complete
  locked: chain.length ? chain[chain.length - 1] : null,
  why: (c) => (mustJump.length && !movers.has(c) ? { line: 'Captures are a must here, this one has to jump.', pulse: mustJump } : null),
  say: p.why, hints: p.hints,
});
<Board geometry={G} flip={p.me === 1} tokens={tokens} piece="checker" marks={[...lastMarks, ...sel.marks]}
       onCell={sel.onCell} onDrag={sel.onDrag} onDragStart={sel.onDragStart}
       canDrag={(c) => p.comfort.drag && movers.has(c)} anim={anim} />
// a double jump: each captured man leaves as the jumper passes over it
anim.run([
  { t: 'hop', token: 'd2', to: at(G, 4, 5) },  { t: 'remove', cell: at(G, 5, 4), with: true, delay: 120 },
  { t: 'hop', token: 'd2', to: at(G, 2, 3) },  { t: 'remove', cell: at(G, 3, 4), with: true, delay: 120 },
]);
```

**C. Chess capture.** The captured piece shares the square for a moment, so name it:

```ts
anim.run([{ t: 'move', token: 'g1', to: f3 }, { t: 'remove', cell: f3, token: 'f3', with: true, delay: 180 }]);
```

**D. Mancala.** `tokens` is one entry per pit, including empty ones: `{ id: 'pit' + i, cell: i, side: 'neutral', count }`.

```tsx
<Board geometry={PITS} flip={p.me === 1} tokens={pits} marks={marks} anim={anim} onCell={(c) => p.propose({ house: c })} />
// three seeds from house 0; the last lands in empty house 3 and captures it with the house opposite (9)
anim.run([{ t: 'sow', from: 0, path: [1, 2, 3] }, { t: 'scoop', from: [3, 9], to: 6 }]);
```

**E. Dots and Boxes.** The View applies the played event to its display state; `onSettled` ends the batch.

```tsx
<EdgeGrid rows={5} cols={5} edges={shown.edges} boxes={shown.boxes} last={shown.last} ghost={p.proposed?.edge ?? null}
          ghostSide={p.me} names={p.names} onEdge={(edge) => p.propose({ edge })} onSettled={finishBatch} />
```

---

## 4. Rules and mechanics

### 4.1 Laws of the kit

1. **No rule of any game lives here.** The kit never decides what is legal, captured, won, or whose turn it is.
2. **Tokens are the truth.** At rest the board draws exactly `tokens`. Animation changes only a temporary scene.
3. **`run` always resolves**: on finish, skip, unmount, bad input, or when no board is connected.
4. **Sides are never told apart by colour alone.** Tone differs in lightness *and* pattern in every style.
5. **Ids never flip.** `flip` changes drawing and hit testing only.
6. **No clock, no randomness.** Nothing uses `Math.random` or `Date.now`; variation comes from ids and indexes.

### 4.2 `squareGrid`

- `rows` and `cols` are integers 2–19, else `RangeError('squareGrid: rows and cols must be whole numbers from 2 to 19')`.
- `width = cols × 100`, `height = rows × 100`, no padding. `id = row × cols + col`; row 0 is the top row of the
  unflipped board. Centre `(col × 100 + 50, row × 100 + 50)`; hit box 100 × 100.
- Label: column letter `a…s` plus `rows − row`, so on 8×8 `at(g, 0, 0)` is `a8` and `at(g, 7, 0)` is `a1`.
- `on: 'cells'` (default): `shape: 'square'`, `r: 40`. `checkered` sets `alt` where `(row + col)` is odd, which
  makes the bottom-right square of an even board light. `lines`: grid lines between cells when not checkered.
- `on: 'points'`: `kind: 'points'`, `shape: 'circle'`, `r: 46`; `lines` run from the first to the last centre in
  each row and column; `stars` are drawn as dots of radius 8.
- `neighbours`: in the order up, right, down, left; with `'all'` then up-right, down-right, down-left, up-left.
  Off-board entries are omitted.

Golden values (8×8): 64 cells; cell 56 at `(50, 750)`, drawn at `(750, 50)` when flipped; `neighbours(0) = [1, 8]`;
`neighbours(9) = [1, 10, 17, 8]`; `rowCol(37) = [4, 5]`; label of 28 is `e5`.

### 4.3 `pitBoard`

- `perSide` is an integer 3–8. With `n = perSide`: `width = 100n + 144`, `height = 480`.
- **Ids follow the sowing ring** (counter-clockwise): seat 0's houses `0…n−1` left to right on the bottom row,
  seat 0's store `n` at the right end, seat 1's houses `n+1…2n` right to left on the top row, seat 1's store
  `2n+1` at the left end. The next pit is always `(id + 1) % (2n + 2)`; `neighbours(id)` returns `[next, previous]`.

| Element | Centre | Drawn size | Hit box | Count numeral (`tag`) |
|---|---|---|---|---|
| Bottom house `i` | `(122 + 100i, 340)` | ellipse 88 × 160 | 100 × 240 | `(x, 455)` |
| Top house (column `i` from the left) | `(122 + 100i, 140)` | ellipse 88 × 160 | 100 × 240 | `(x, 25)` |
| Store of seat 0 | `(width − 36, 240)` | pill 56 × 340 | 72 × 480 | `(x, 455)` |
| Store of seat 1 | `(36, 240)` | pill 56 × 340 | 72 × 480 | `(x, 25)` |

- `r` is 44 for houses and 28 for stores. Labels: `house 1…n` counted along each player's own row, and `store`.
- Numerals are 40 units tall, always shown (a muted `0` when empty), outside the pits so pebbles never cover them.
- At 328 px and `n = 6`: 744 units wide, house targets 44.1 × 106 px, board 212 px tall. Flipping rotates by
  180°, which puts seat 1's row at the bottom with their store on their right.

Golden values (`n = 6`): 14 cells; house 0 `(122, 340)`, house 5 `(622, 340)`, store 6 `(708, 240)`, house 7
`(622, 140)`, house 12 `(122, 140)`, store 13 `(36, 240)`; house 7 drawn at `(122, 340)` when flipped.

### 4.4 Rider geometries

**R3 `graphBoard`.** Authors place nodes with at least 100 units between neighbours. Default size: largest x and y
plus 50. Node `r` default 40, `shape: 'circle'`, id = array index, label default `point <id + 1>`. `lines` from
`links`; `neighbours` from `links`, ascending. The hit box is a square of side `2 × min(60, half the distance to the
nearest node)`. `kind: 'track'` draws nodes as outlined squares-with-round-corners joined end to end instead of
points on lines. Links must name existing, different nodes, else `RangeError`. A morris board on a 7 × 7 lattice is
700 units wide, 46.9 px per step at 328 px.

**R4 `pointsBoard`.** 1300 × 1280 units, `flipMode: 'mirror-y'`, so both partners see their home at the bottom right.
28 cells. Column centres are `x = 50 + 100c`, `c` 0–12; column 6 is the bar.

| Ids | Meaning | Position |
|---|---|---|
| 0–5 | points 1–6 in seat 0's numbering | bottom, columns 12 down to 7 |
| 6–11 | points 7–12 | bottom, columns 5 down to 0 |
| 12–17 | points 13–18 | top, columns 0 to 5 |
| 18–23 | points 19–24 | top, columns 7 to 12 |
| 24, 25 | bar of seat 0, bar of seat 1 | `(650, 800)`, `(650, 480)` |
| 26, 27 | bear-off tray of seat 0, of seat 1 | full-width strips, y 1200–1280 and 0–80 |

Points are triangles 500 tall (top y 80–580, bottom y 700–1200) with hit boxes 100 × 560. A stack of `m` checkers
(`r = 46`) starts 50 units from the base; the step is 92 for `m ≤ 5`, else `368 / (m − 1)`, and the outermost checker
of a stack above 5 carries the count. At 328 px a point is 25 px wide, so games use tap-to-move with an End turn button.

**R5 `hexRhombus`.** `n` 3–13, id = `row × n + col`, pointy-top hexagons 100 wide and 115.47 tall, long diagonal
vertical. Centre: `x = 50n + 50(col − row)`, `y = 57.735 + 86.603(row + col)`. Size `100n × (173.205(n − 1) + 115.47)`.
Neighbours in (row, col): (−1, 0), (−1, +1), (0, +1), (+1, 0), (+1, −1), (0, −1). `borders`: rows 0 and n − 1 belong to
seat 0, columns 0 and n − 1 to seat 1. For `n = 9`: 900 × 1501.1 units; limited by a 436 px view height the cells
are 29 px wide, so Hex always previews and uses the loupe.

### 4.5 Drawing the board

**Size.** The root is a block with `width: 100%`, `aspect-ratio: width / height`, centred, and
`max-width: calc((var(--table-view-h, 100dvh) − reserve) × width / height)`. The shell sets `--table-view-h`. The
drawing meets the root's edges exactly, so a View can align its own elements with cells by percentages. The root
has a 10 px corner radius and a soft outer shadow, neither of which takes layout space. A `ResizeObserver` supplies
`px`; 328 is assumed for the first paint.

**Layers**, bottom to top: ground · board lines, stars, coordinates · `underlay` · low marks · tokens · high marks ·
strokes · paw · cell buttons · `overlay` (absolutely positioned HTML, `pointer-events: none` unless a child opts in).

**Ground by cell shape.** Square: `ground` / `alt`. Circle in a `'cells'` geometry: the whole board is filled with
`well`, so holes in a rack face show dark water. Points, graph and track: `ground` with `line` markings (3 units wide).
Pits and stores: `ground` with cells filled `well` and an inner shadow. Triangle: alternating `alt` and `line` at 55 %.
Hex: `ground` with `line` outlines and seat-toned borders. Textures are at most 20 static paths at 12 % opacity,
drawn once, never under a mark at more than that strength.

**Coordinates** (`coords`): letters inside the bottom-right corner of the bottom visible row, numbers inside the
top-left corner of the left visible column. Computed after flipping, 25 units tall (10 px at 41 px cells), hidden when
that would be under 9 px. `aria-hidden`, because every cell already has a spoken name.

**Tokens.** The centre is `cellCenter`; art is drawn for radius 42 in a 100-unit box and scaled by `r / 42`. Tokens
sharing a grid, hex or graph cell are offset by `(14, −14) × (stack − (m − 1) / 2)` units, `m` tokens in all. Draw
order: array order, then `stack`. A token with a `kind` the kit knows uses that art; unknown kinds without `renderToken`
draw as `piece`. A pit token draws `Pebbles` without its numeral, and the count at `tag`.

**Themes and Night Cove.** A board is an object, like a die, so its colours are the same in both app themes.
Everything outside the root (captions, `PieceRow` text, focus ring) uses semantic tokens.

### 4.6 Marks

Colours: `mark` and `alert` from the theme; on `well` cells `wellMark` replaces both. "Halo" is a 3-unit outline in
the ground colour, so a mark reads on any piece.

| Kind | Layer | Drawing | Meaning | Suffix added to the spoken label |
|---|---|---|---|---|
| `last-from` | low | square: `mark` at 18 % plus four corner brackets · other shapes: dashed ring `r + 2` | where the last move began | none |
| `last-to` | low / high | square: `mark` at 30 % (low) · other shapes: a solid diamond, radius 13, with halo, centred on the piece (high) | where it ended | "last move" |
| `selected` | low | square: `mark` at 38 % plus a 6-unit inner frame · other shapes: solid ring `r + 5`, 7 units | chosen piece | (`aria-pressed`) |
| `threat` | low | `alert` at 30 %, plus a small triangle in the top-right corner | in danger (check, a line about to close) | "in danger" |
| `forced` | high | two rings at `r + 3` and `r + 9` in `alert`, breathing 1 → 1.05 every 1.4 s | must act | "has to move" |
| `legal` | high | filled dot, radius 14, with halo | can go here | "you can go here" |
| `capture` | high | ring at `r + 4`, 8 units, broken into four arcs | can capture here | "you can capture here" |
| `ghost` | high | the piece at 45 % opacity plus a dashed ring at `r + 3` in the side's edge colour; `token` overrides the art | a move being considered | "lined up" |
| `hint` | high | five-pointed star outline, radius 20, with halo | suggested | "suggested" |
| `win` | high | sixteen short ticks around `r + 2`, alternating long and short, plus halo | part of the winning line | "winning line" |
| `hit` | high | eight-pointed burst, radius 32, `alert`, with a hole of radius 9 | struck | "hit" |
| `miss` | high | two open rings, radii 11 and 23, 5 units, 70 % | splash | "miss" |

Several marks may share a cell; they draw in table order. A `ghost` with no `side` uses seat 0's tone and warns in
development. While a scene is held (4.8), `legal`, `capture`, `selected`, `ghost`, `forced` and `hint` are hidden.
**Strokes** are round-capped lines 14 units wide in the side's `body` with a 4-unit `edge` core, through the centres in
order, extended by 22 units at both ends. A stroke with no `side` uses `mark`.

### 4.7 Input

**Cells are real buttons.** With `onCell` or `onDrag`, the board lays one transparent `<button type="button">` per cell
over the drawing, sized to its hit box in percentages, `data-tb-cell="<id>"`. One tab stop per board (roving
`tabindex`); arrow keys move focus with `cellTowards`; Enter and Space activate.

- **Resolving a tap.** A pointer click is resolved by position with `cellAt`, not by which button received it, so
  overlapping hit boxes behave. A keyboard click (`event.detail === 0`) uses the button's own id.
- **`cellAt`**: among cells whose hit box contains the point, the one with the smallest
  `max(|dx| / (w / 2), |dy| / (h / 2))`, ties to the lower id; otherwise null. For hex, the nearest centre within 58 units.
- **`cellTowards`**: on grids, the adjacent cell as drawn; null at the edge. Elsewhere, among cells whose direction is
  within 45° of the arrow, the one with the smallest `distance + 2 × sideways offset`.
- `Board` always reports taps, even when it is not the member's turn; the View decides and explains.
- The root uses `touch-action: manipulation` and disables text selection and the long-press callout.

**`useSelectMove`**, on `onCell(c)`, first match wins:

| # | Condition | Result |
|---|---|---|
| 1 | `enabled` is false | ask `why(c, null)`; nothing else |
| 2 | a piece is selected and `c` is one of its targets | clear the selection, then `onMove(selected, c)` |
| 3 | `locked` is set | keep it selected; ask `why(c, locked)` |
| 4 | `c` is the selected piece | clear the selection |
| 5 | `canSelect(c)` | select `c` (switching if needed), `haptics.tap()` |
| 6 | otherwise | ask `why(c, selected)`; with a line, keep the selection; without one, clear it |

- Asking `why`: a string is passed to `say`; an object passes `line` to `say` and puts `forced` marks on `pulse` cells
  for 900 ms; null does nothing.
- `selected` is derived: `locked ?? (canSelect(stored) ? stored : null)`, so a selection vanishes when the position
  changes under it. `marks` holds `selected`, then `legal` / `capture` for its targets, then pulses. `hints: false`
  removes only `legal`.
- `onDrag(from, to)`: `from === to` clears and does nothing else; a target of a selectable `from` moves; anything else
  asks `why(to, from)` and clears. `onDragStart(from)` selects `from` if `canSelect(from)`.

**R1 Drag.** Offered on cells of 40 px or more when `canDrag(id)`. Tap-tap keeps working.

- A press becomes a drag after **10 px** of movement; until then it is a tap. Only the first pointer counts; a second
  touch cancels. While a drag is possible the root uses `touch-action: none`.
- On start: `onDragStart(from)`, `haptics.tap()`, the origin piece drops to 35 % opacity, and a copy at 1.35× follows the
  finger with its centre **44 px above** the touch point.
- The target is the cell **under the finger**, not under the lifted copy, and is outlined with the `selected` drawing.
- Release over the origin, outside the board, or `pointercancel`: the copy glides home in 140 ms. A release over the origin
  reports `onDrag(from, from)`; the other two report nothing. Any other release reports `onDrag(from, to)` once. The
  click that follows a drag is swallowed, so a drag never also taps.

**R2 Loupe.** Active when `loupe` is true and cells are under 36 px. A quick tap (under 120 ms, under 6 px) is a normal
`onCell`. Otherwise:

- A 112 px circular lens at 2.2× opens, centred **92 px above** the finger, clamped 8 px inside the viewport. If the finger
  is less than 156 px from the top of the viewport it opens 92 px to the side with more room instead.
- The lens shows the same ground, tokens and marks, with the cell under the finger in the `selected` drawing. The target
  follows the finger with a `haptics.tap()` at each new cell.
- Release calls `onCell(target)`; leaving the board by more than 24 px, or `pointercancel`, closes it with no call.
- **Nudging:** games that use the loupe always preview, so tapping a neighbouring cell simply moves the ghost. No extra control.

### 4.8 The animator

**Connection.** `Board anim={anim}` connects directly. `anim.layer` is an invisible element that finds its board on
mount: the enclosing `[data-tb-board]` if it was passed as `overlay`, else the first one inside its parent. Either way the
**Board draws the scene itself**, in the normal token layer, so an animated piece sits behind anything a View places
above the board (a rack face) and no piece is ever drawn twice. One animator serves one board.

**A run.** `run` copies the current tokens into a scene, resolves every step's token, and plays the timeline. Calling
`run` while busy appends to the queue. The promise resolves when its own steps are done.

**Which token a step means.** `token` by id if given, else the first token on `cell` in scene order. A token that moves
goes to the end of the order, so "the piece on f3" means the one that was already there. All steps are resolved in array
order before the first one starts. A step whose token cannot be found is skipped with a development warning.

`applyAnim` defines the scene after each step:

| Step | Change to the scene |
|---|---|
| `place` | append `{ id: token ?? 'tb-new-' + cell, cell, side, kind }`; `side` is required |
| `remove` | delete the token |
| `flip` | `side` becomes the given side, or the other seat if omitted |
| `promote` | with `kind`: change the kind; without: `crowned = true` |
| `move`, `hop` | `cell = to`, token goes last |
| `drop` | as `move`; if the token does not exist yet, append it (then `side` is required) |
| `sow` | pit `from`: `count = max(0, count − path.length)`; then `+1` for each entry of `path`. Missing pit tokens are created with id `'pit' + cell` |
| `scoop` | every `from` pit goes to 0; `to` gains their total |
| `pulse`, `line` | none |

`path` may pass the origin again (13 seeds on a 6-house board): 13 − 13 + 1 leaves one seed there.

**Durations at 1×.** `d` is path length in cells (units / 100).

| Step | Time | Motion |
|---|---|---|
| `place` | 200 ms | scale 0.6 → 1.06 → 1, fade in |
| `move` | `clamp(180 + 30d, 210, 350)` | ease-in-out glide through `via`, lifted to 1.05 |
| `hop` | 240 ms per landing (`via` then `to`) | arc 26 units high on screen, scale to 1.15 and back |
| `drop` | `min(90 + 55k, 420)` + 150 ms | falls from 50 units above the board's top edge, ease-in; `k` = cells fallen, counting the landing cell; bounces 12 units (90 ms up, 60 ms down) |
| `flip` | 260 ms | horizontal squash to 0, side swaps at half time, back to 1 |
| `remove` | 200 ms | shrinks to 0.7, rises 14 units, fades |
| `promote` | 320 ms | swap at 100 ms with a scale pop to 1.18 |
| `pulse` | 420 ms | two beats to 1.1; no scene change |
| `sow` | 160 ms lift, then `min(110, 1150 / n)` per seed | one pebble hops pit to pit; each count ticks up as it lands |
| `scoop` | 340 ms | each source heap slides to the target as a group; counts swap on landing |
| `line` | `80 × (cells − 1) + 300` ms | pieces brighten one by one, then the stroke draws itself |

`rippleFlips` returns flips with `with: true` and `delay = 60 + 45 × rank`, `rank` being the order of distinct distances
from the origin. The longest sow is 1,310 ms, inside the shell's watchdog for a single event.

**Timeline** (`planTimeline`). A step without `with` starts a new group at `(latest end so far) + gapMs + delay` (the first
at `delay`); a step with `with` starts at its group's start `+ delay`. `gapMs` defaults to 60. Speed divides every time.

**Implementation shape.** For `move`, `hop`, `drop`, `place` and `promote`, set the new scene first and animate the inner
`<g>` *from* its old offset to rest (first-last-invert-play) with `element.animate`. An interrupted step then rests in the
right place. Timers drive the sequence; the animations are only visual, so a missing `element.animate` (tests) changes
nothing. Transforms and opacity only; no SVG filters on tokens.

**Holding the last frame.** After a run the scene stays drawn until the first of: `until` changes; the content of `tokens`
changes while idle (ids, cells, sides, kinds, counts, crowns compared by value, so a new array with equal content does not
count); the next `run`; `release()`; 4 s pass. Views pass `until: p.playing`. If `until` changes **during** a run (the shell
skipped or rolled back), the run is skipped and released at once.

**Skip** cancels all motion and pending sounds, applies the remaining steps, and resolves every waiting promise.

**Speed `'off'`:** the final scene appears at once, one `place` sound, resolved on the next animation frame.
**Reduced motion:** each group becomes one 150 ms cross-fade to its result with a `last-to` drawing on the cells that
changed; sowing changes all counts together; strokes appear whole; `paw` is not drawn.

**Changes without a run.** If tokens change while no scene is held, tokens new in (cell, side, kind) fade in over 150 ms and
missing ones vanish. If the held scene already looks like the new tokens, nothing fades.

**The paw** (`RunOptions.paw`). A 34-unit paw (one pad, four toes, `fur` with `belly` pads) rests on the lower right of the
moving piece and travels with it, arriving over 90 ms and leaving over 120 ms inside the step's own time. It appears for
`place`, `move`, `hop`, `sow` and `scoop`. `'tide'` draws a small curling wave instead. Views pass the mover's otter colours
when the mover is not the viewer, and null for the viewer's own moves.

### 4.9 `EdgeGrid`

- Units: dot spacing 100, padding 20, so `width = 100 × cols + 40`; dot `(r, c)` at `(20 + 100c, 20 + 100r)`, radius 9.
- **Hit area.** Each edge owns the diamond around its midpoint (the points nearest to that midpoint): a square turned 45°
  with side `spacing / √2`. Border diamonds also reach 20 units into the padding.

  | Boxes across | Spacing at 328 px | Diamond side | At 398 px |
  |---|---|---|---|
  | 3 | 96.5 px | 68 px | 83 px |
  | 5 | 60.7 px | 43 px | 52 px |
  | 6 | 51.2 px | 36 px | 44 px |

  `edgeHitPx(cols, widthPx)` returns this side, rounded down. Five across keeps the 40 px target. Six across falls under it on
  a 360 px phone, so that preset must preview every line: set `layout.cellPx` to 35 so core's policy confirms it.
- **`edgeAt`**: the edge with the nearest midpoint; null within 10 units of a box centre or 8 of a dot (nobody can say which
  line was meant), and null outside the padding.
- Buttons work as on `Board`: 100 × 100 units with a diamond `clip-path`, `data-tb-edge="<id>"`, roving `tabindex`. The focus shows as a ring around the line; the button has no outline, which the
  `clip-path` would cut to pieces. A tap on a
  drawn edge is still reported, so the View can say "That line is already drawn."
- **Drawing.** Open edges: a faint dotted guide. Drawn, dark tone: a solid 13-unit bar in `body` with an `edge` core. Light tone:
  the same bar with `edge` dots every 20 units. `neutral`: a 7-unit bar in `line`. `ghost`: the bar at 45 % with dashed outline.
  `last`: a 5-unit `mark` outline. Boxes fill like a tide pool in `body`, with the tone's ring or dot pattern and a paw stamp.
- **Drawing in.** When `edges` gains entries they draw from the end nearer the previous line in 180 ms; when `boxes` gains
  owners they fill from the centre in 240 ms, starting 100 ms into the line, two boxes at once if two closed. Removals (undo)
  vanish. `onSettled` fires once after each such change, or on the next frame if nothing needs drawing or motion is off. Reduced
  motion: 150 ms fades. The first render never animates and never calls `onSettled`.

### 4.10 Piece art

All art is original, drawn in a 100-unit box centred on (0, 0) with radius 42. Every piece has a `body` fill with a `shade`
lower edge, a 4-unit outline in `edge`, and an elliptical ground shadow (no filters). Because `edge` contrasts with `body`, a
piece reads on any square.

| Piece | Dark tone | Light tone | Under 30 px (`simple`) |
|---|---|---|---|
| `Disc` | two rings, radii 28 and 16, 5 units | centre dot radius 8, six dots radius 5 at radius 24 | one ring radius 22, 8 units / one dot radius 12 |
| `Stone` | domed, one ring radius 24 | domed, one dot radius 11 | the same |
| `Checker` | as `Disc`, with a 6-unit lip below | as `Disc`, with lip | as `Disc` |
| `Checker crowned` | a second disc 9 units higher and a three-point crown 34 wide in `edge`; the pattern moves to the rim | the same | crown stays |
| `ChessPiece` | solid stripe on the collar | three dots on the collar | collar mark omitted, outline 5 units |

`Pebbles`: up to 12 pebbles of radius 13, pebble `i` of `k` at distance `0.72 × √((i + 0.5) / k)` of the ellipse radii and angle
`2.39996 × i + 1.7 × seed`; `seed` is the pit id. Above 12 the drawing stays at 12 and the numeral carries the truth. Pebble
colours cycle through four tints and mean nothing.

**Chess set.** Silhouettes keep the conventions players rely on (height order K > Q > B > N > R > P; crown, coronet, slit, horse
head, battlements, ball) with our own details. Common base: rounded bar x ±28, y 30–42; collar x ±20, y 22–30.

| Kind | Construction above the collar |
|---|---|
| `P` pebble | trapezoid from ±14 at y 22 to ±8 at y −4; ball radius 14 at (0, −14) |
| `R` lighthouse | tower ±17 at y 22 to ±13 at y −18; gallery ±20, y −26 to −18; three battlements 10 wide up to y −34; one stripe |
| `N` seahorse | `M14 22 C22 4 20 -22 2 -34 L-6 -33 C-16 -30 -22 -22 -30 -12 C-31 -7 -27 -4 -22 -6 L-10 -9 C-14 2 -16 12 -14 22 Z`, three crest spines behind the neck, eye radius 3 at (−9, −21); always faces left |
| `B` sail | `M-13 22 C-22 4 -12 -18 0 -32 C12 -18 22 4 13 22 Z`, ball radius 5 at (0, −36), slanted slit in `edge` |
| `Q` coronet | five points at (−26, −18), (−13, −27), (0, −33), (13, −27), (26, −18) with valleys near y −4; a ball radius 4 on each |
| `K` sea star | two-lobed crown body from ±16 at y 22, widest ±25 at y 0, top y −14; a five-pointed star radius 13 at (0, −28) |

These coordinates are a starting drawing. Adjust curves by eye, but keep the height order and check all six at 33 px.

### 4.11 Edge cases

- A token or mark on an unknown cell is not drawn; duplicate token ids draw the first. Development builds warn once per board.
- `count` is floored to a whole number, minimum 0. Counts above 99 are drawn as they are.
- `flip`, theme or style changing mid-run: the run is skipped for `flip`, and continues for looks.
- A geometry change replaces the board at once and skips any run. `at` and `rowCol` throw on a geometry without `rows` / `cols`.
- Rotation or resize mid-run continues, because motion is in units.
- Board inside a hidden tab: timers may stretch; on return the run finishes or the shell's watchdog moves on. No drift persists.
- `marks` containing the same kind twice on a cell draws it once.

---

## 5. Data model

The kit owns **no production collections**, writes nothing during play, uses no private documents, no compare-and-set and no
channel. Shapes it reads or that travel through others:

| What | Where | Who writes |
|---|---|---|
| Chosen board and pieces | `Comfort.boardTheme`, `Comfort.pieceStyle` in core's `table-core-kit.comfort/{memberId}` | the shell's comfort sheet through `useComfort()`; the kit only reads |
| Moves being considered | core's live channel, surfaced as `ViewProps.ghost`; drawn as a `ghost` mark | the shell |
| Positions and events | core's match and turn documents | core |

Selection, the held scene, drags and the loupe are React state and vanish on reload, which is correct: they are never committed.

**Dev bench only:** `table-board-kit.bench/{benchId}`, written with `{ ifRev }`, never read by the app.

```ts
interface BenchDoc { n: number; by: string; tokens: Token[]; last: BoardAnim[] }   // last = the steps that led to `tokens`
```

---

## 6. Content needed

**Board themes** (3, final colours; `wellMark` is `#FFE7B0` in all):

| Id | Name | Blurb | ground | alt | well | line | mark | alert | Texture |
|---|---|---|---|---|---|---|---|---|---|
| `driftwood` | Driftwood | "Planks the tide brought in. The house board." | `#EBD9B6` | `#CDA97C` | `#4F7177` | `#5E3F22` | `#0B474D` | `#8E1F16` | planks |
| `tidechart` | Tide chart | "Hand-inked paper, slightly salty." | `#E6EFE8` | `#A9C7C2` | `#3F6670` | `#2F5660` | `#1C3F66` | `#97281B` | chart |
| `nightwater` | Night water | "Dark water, one lantern." | `#47707A` | `#2F525D` | `#1C3640` | `#C9DAD3` | `#FFE7B0` | `#FFC0AE` | ripples |

**Piece styles** (3, final colours, `body / shade / edge`):

| Id | Name | Blurb | Dark | Light | Texture |
|---|---|---|---|---|---|
| `seaglass` | Sea glass | "Tumbled smooth, frosted at the rim." | `#17595A / #0F4244 / #BFE3D6` | `#F7E7C6 / #E6CD9C / #74451B` | frost |
| `pebble` | River stone | "Cool, heavy, very serious about strategy." | `#3B4248 / #2A3035 / #D8DEDD` | `#F1EDE4 / #DAD3C4 / #5A4F41` | speckle |
| `shellwork` | Shellwork | "Plum and cream, carved on a slow afternoon." | `#6A2F4B / #4F2138 / #F6D2DC` | `#FFF1E6 / #F3D7C5 / #8A3B35` | ridge |

These are artwork colours and are allowed as literals only in `looks.ts`. Checked ratios: `edge` on `body` at least 5.8 : 1; every
piece at least 3 : 1 against `ground`, `alt` and `well` of every theme through its body or its edge; `line`, `mark` and `alert` at least
3 : 1 on `ground` and `alt`; `wellMark` at least 4 : 1 on `well`. No pairing is red against yellow or red against black.

**Pebble tints:** `#E9C9A0`, `#8FB7A6`, `#D98F74`, `#CFC4E0`, outlined in `#3A2C1C`.

**Copy** (`copy.ts`, about 40 short strings, plain and warm). Default spoken label: `"<cell label>: <piece>"` plus mark suffixes from
4.6. Piece words: `disc`, `stone`, `checker`, `crowned checker`, `pawn`, `knight`, `bishop`, `rook`, `queen`, `king`, always with
"dark" or "light"; pits read their count. Examples:

1. "e4: dark knight, last move"
2. "c6: empty, you can go here"
3. "f3: light bishop, you can capture here"
4. "house 3: 5 pebbles"
5. "store: 1 pebble"
6. "above row 2, box 3: open"
7. "left of row 1, box 4: drawn by Sam"
8. "Box row 2, column 3: Robin's"
9. "Captured by Sam: 2 light pawns, 1 light rook"
10. "Pieces" and "Board" (the two `BOARD_LOOKS` headings)

**Bench positions:** ten small fixtures in `fixtures.ts` (a checkers double jump, a chess capture, a 13-seed lap, a five-direction flip,
a full four-in-a-row column, a two-box closure, a promotion, every mark on one board, both tones of every piece, a 13 × 13 stone board).

---

## 7. Rewards, notifications, activity-feed moments, stats tracked

None. The kit grants nothing, notifies nobody, posts nothing and records nothing. Finished matches go through core's result pipeline
(overview 5.2). The kit must not celebrate a win either: `win` marks and a stroke are its whole vocabulary; confetti is the shell's.

---

## 8. Juice and delight

All sound goes through `sfx`. The animator plays **no haptics** (the shell gives one on commit); only touches do. `quiet` plays at 60 %
volume. Every sound can be changed or silenced per step with `sfx`.

| Moment | Sound | Haptic |
|---|---|---|
| Piece selected; loupe or drag reaches a new cell | none | `haptics.tap()` |
| `place`, landing of `drop` | `place`; pass a `pitch` to climb with height (four-in-a-row: `1 + row × 0.04`) | none |
| `move` | `slide` at 0.5 on start, `place` at 0.6 on landing | none |
| `hop` | `place` on each landing, pitch `1 + 0.06 × i` | none |
| `flip` | `flip` at 0.5, pitch `1 + 0.03 × i`; silent after the eighth in a run | none |
| `remove` | `pop` at 0.5, pitch 0.9 | none |
| `promote` | `levelup` at 0.4 | none |
| `sow` | `tick` at 0.5 per seed, pitch `0.9 + 0.03 × min(i, 12)` | none |
| `scoop` | `splash` at 0.5 | none |
| `line` | `match` at 0.5 | none |
| `EdgeGrid` line / box | `slide` at 0.4 / `splash` at 0.45 | none |

- **Your partner's paw** is the signature. It is their otter's real fur colour, so in Catch-up you see *them* move.
- **Boards remember touch.** The last move stays marked until the next one, so a glance answers "what happened?"
- **Small wit in the art:** a seahorse for the knight, a sea star on the king, paw stamps in claimed boxes, blurbs with an opinion.
- **After a month:** three boards × three sets give each partner nine combinations, and because tone is shared you can compare
  screenshots of the same position in your own tastes.
- **Restraint:** nothing idles on the board except `forced` breathing. A board at rest is still.

---

## 9. Accessibility and settings

- **Not by colour alone.** Tones differ by ring against dot; `legal`, `capture`, `forced`, `win`, `hit` and `miss` are all different
  shapes; counts are always numerals.
- **Every cell is a labelled button** with one tab stop per board and arrow-key movement as drawn. `aria-pressed` marks the selection.
  The focus ring is 3 px in the platform's focus colour with a light inner line, visible on every theme.
- **Drag and loupe are never required.** Anything they do can be done with taps or the keyboard.
- **Targets at 360 px wide:** 8×8 cells 41 px; mancala houses 44 × 106 px; edges on 5×5 boxes 43 px. Boards under 36 px per cell must
  preview (core's `confirmPolicy` does this from `layout.cellPx`; use `cellPxAt`). Controls that games add around a board are 44 px.
- **Announcements** belong to the shell's move log. The kit has no live region, so a move is never read twice.
- **Reduced motion** and **animation speed** as in 4.8 and 4.9. `forced` marks stop breathing under reduced motion.
- **Text at 200 %:** board numerals scale with the board, not the text setting; `PieceRow` counts scale and wrap.
- **Settings:** `boardTheme`, `pieceStyle`, `drag` and `speed` from the member's comfort. The kit adds none. Games show the two
  pickers with `comfort: { looks: BOARD_LOOKS }`; swatches are a 2 × 2 patch of board and one piece of each tone.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs table-board-kit` is clean and every test in 11.3 passes.
2. All golden values of 4.2 and 4.3 hold; `cellAt(cellCenter(id, flip), flip) === id` for every cell of every exported geometry,
   flipped and not; neighbour tables are symmetric.
3. At 360 px, in both app themes and all nine looks, an 8×8 board is 328 px square with no horizontal scroll, and it shrinks to fit a
   320 px tall view area without overflowing.
4. Flipping puts seat 1's side at the bottom with upright pieces and coordinates, and tapping a piece still reports the same cell id.
5. In greyscale screenshots the two tones of every piece in every style are told apart at 25 px and 41 px.
6. Every mark kind is visible on `ground`, `alt` and `well` and on both tones; no two kinds look alike in greyscale.
7. `useSelectMove` follows the table in 4.7 row by row, including `locked`, a why-line with a pulse, and a selection that disappears
   when the position changes.
8. `applyAnim` matches the table in 4.8 for every step, including a 13-seed sow that ends in its own house and a capture on an
   occupied square with and without `token`.
9. `run` resolves after finish, `skip`, unmount, an unknown token, and with no board connected; it never rejects.
10. After a run the last frame is held with no flash of the old position until the View's tokens change; a rollback (`until` changes,
    tokens unchanged) returns to the original position at once.
11. During and after a run each piece exists once in the DOM (`[data-tb-token]` count equals the scene's length).
12. Two `run` calls in a row play in order; `skip` finishes both and shows the final scene.
13. Durations match the table in 4.8 within one frame at 1×, halve at 2×, double at 0.5×; `'off'` is immediate; with reduced motion no
    element changes position over time.
14. A sow of 13 seeds shows counts rising one by one, finishes in 1,310 ms, and every pit always shows a numeral.
15. `EdgeGrid` 5×5 at 360 px: tapping each edge's midpoint reports that edge; `edgeHitPx(5) ≥ 40`; a tap at a box centre reports nothing;
    closing two boxes with one line fills both and calls `onSettled` once.
16. All cells and edges can be reached and activated by keyboard, and labels read as in section 6.
17. The board from `table-four-in-a-row` (hand-built geometry, `anim.layer` as a sibling, a rack face above) drops a disc behind the face
    and lines up with the face's holes within 1 px at 360, 390 and 430 px. If that module is not built yet, the bench reproduces it.
18. **Two phones (dev bench).** A and B open the same bench; B's board is flipped. A selects a checker (B sees nothing), then moves it. A sees
    the slide; within about a second B sees the same piece slide to the same cell id with A's paw on it, and both boards show equal
    `data-tb-token` / `data-tb-at` pairs. B reloads and sees the final position with its last-move marks and no replay. Both tap a move at the
    same moment: one is applied on both phones, the other phone's board returns to the shared position. A goes offline and can still select
    and preview; the bench says the move was not sent.
19. A changes board and pieces; B's phone does not change; tones stay the same on both.
20. A 13×13 board with 100 stones keeps 50 fps or better while one stone is placed under 4× CPU throttling.
21. No file outside `dev/` imports `@/core/sdk`; no source file contains `Math.random` or `Date.now`; literal colours appear only in `looks.ts`.

---

## 11. Build notes

### 11.1 Files

| File | Contents | Lines |
|---|---|---|
| `index.ts` | the public exports of section 3, nothing else | 50 |
| `types.ts` | all exported types; land first so games compile | 130 |
| `geometry.ts` | `squareGrid`, `pitBoard`, `at`, `rowCol`, `cellCenter`, `cellAt`, `cellTowards`, `cellPxAt` | 260 |
| `scene.ts` | `applyAnim`, token resolution, `planTimeline`, `animMs`, `rippleFlips` | 240 |
| `animator.ts` | the controller (queue, timers, hold and release, sounds) and `useBoardAnimator` with its connector | 320 |
| `Board.tsx` | root, sizing, layers, buttons, keyboard, scene subscription | 330 |
| `Ground.tsx`, `Marks.tsx`, `Paw.tsx` | ground by shape and textures; the mark table and strokes; paw, wave, paw stamp | 330 |
| `useSelectMove.ts` | a pure reducer plus the hook | 120 |
| `pieces.tsx`, `chess.tsx`, `Pebbles.tsx`, `PieceRow.tsx` | 4.10 | 380 |
| `edges.ts`, `EdgeGrid.tsx` | edge arithmetic; the component | 300 |
| `looks.ts`, `looks.tsx`, `copy.ts` | palettes and contrast helper; `useBoardLook`, `BOARD_LOOKS`; strings and labels | 200 |
| `riders/` | `drag.ts`, `Loupe.tsx`, `graph.ts`, `points.ts`, `hex.ts` as they are built | — |
| `fixtures.ts`, `dev/demo.html`, `dev/bench.tsx`, `e2e.play.mjs`, `README.md` | 11.4 | 300 |

Build order: `types` and `index` → `geometry`, `scene`, `edges` with tests → `looks`, `Disc`, static `Board` with marks → input →
animator → checker, chess, pebbles, pits → `EdgeGrid` → bench and screenshots → riders.

### 11.2 Practical notes

- Share `<defs>` once per board with ids from `useId()`. Memoise tokens by value; a mark change must not re-render every token.
- The scene lives in a small external store read with `useSyncExternalStore`, so a run re-renders `Board` but not the View.
- `useComfort` may not have landed yet. Isolate it in `looks.tsx`; until core exports it, use the first entries and say so in the README.
  Do not create files in core's folder.

### 11.3 Pure units that need unit tests

`geometry` (golden values, errors, hit tests including overlap and borders, arrow movement flipped and not) · `scene` (every row of the
`applyAnim` table, resolution order, groups and delays, `animMs` for each speed, ripple order) · `useSelectMove` reducer (every row of its
table) · `edges` (counts: 5×5 has 60 edges; `boxesOfEdge` and `edgesOfBox` agree; dead zones) · `looks` (all contrast claims in section 6, unknown
ids) · `copy` (labels with suffixes, singular and plural) · a source scan for item 21. With `// @vitest-environment happy-dom` and fake timers: animator
finish, skip, queue, unmount, hold and release; `Board` as a picture and as buttons; `EdgeGrid.onSettled`.

### 11.4 The bench

Kits have no route. Follow the platform's demo-page pattern: `dev/demo.html` mounts `dev/bench.tsx`, and `e2e.play.mjs` exports
`route = '/src/kits/table-board-kit/dev/demo.html'`, which Vite serves in development. Two tabs: **Gallery** (every geometry, piece, mark and
fixture, with switches for theme, style, flip, speed and reduced motion) and **Shared board** (the document in section 5: a 6×6 checkered board
with four checkers a side; any piece may move one square to an empty neighbour; no turns and no winner). The scenario is checklist items 18 and 19,
with screenshots of the gallery at 360 px in both app themes. Look at them.

### 11.5 Risks

| Risk | Mitigation |
|---|---|
| A piece flashes back to its old square between the animation and the new position | The Board draws the scene itself and holds it (4.8). Tested by sampling the DOM each frame across a hand-over. |
| Animated and static copies double up | There is one token layer. Checklist 11. |
| SVG transform quirks on iOS Safari | Animate an inner `<g>` that is already centred on (0, 0), using explicit unit offsets; do not rely on `transform-box: fill-box`. Check on WebKit if available, and note it in the README if not. |
| Many SVG nodes on mid-range phones | `simple` art under 30 px, no filters, memoised tokens. Checklist 20. |
| Drag and tap interfere | One pointer state machine; clicks after a drag are swallowed. |
| Double sounds: the shell also plays `place` when a commit succeeds | Games that animate with `useBoardAnimator` set `layout.ownSounds: true`; the shell then stays silent. |

### 11.6 v1 and later

**v1 (must ship):** `squareGrid` (cells and points), `pitBoard`, hand-built geometries; `Board` with all marks, strokes, underlay, flip, sizing,
buttons and keyboard; `useSelectMove`; the animator with every step in 4.8; `Disc`, `Stone`, `Checker`, `Pebbles`, `ChessPiece`, `PieceRow`; `EdgeGrid`;
three themes, three styles, `BOARD_LOOKS`; bench, tests, README. If time runs short, cut the paw first, then board textures.

**Riders** (all built; the games that use them):

1. **R1 drag** (sets `BOARD_CAPS.drag`) — chess, checkers, sea battle placement
2. **R2 loupe** (sets `BOARD_CAPS.loupe`) — gomoku, 10×10 sea battle, hex
3. **R3 `graphBoard`** — morris, race
4. **R4 `pointsBoard`** — backgammon
5. **R5 `hexRhombus`** — hex

**Later:** highlighted and dimmed zones plus thick block lines for Ultimate Tic-Tac-Toe; pinch zoom for 15×15 and larger; more themes and styles, and
looks as Cove goods; letters on chess pieces for learners; finished-match time-lapse; territory shading for Go.

### 11.7 Additions and decisions the sibling specs should know

1. `Tone` is separate from `Seat`. Seats are stable per member across matches, so a game whose first mover is always light (chess) passes `tones`
   from `firstSeat`, and flips by the viewer's tone.
2. `renderToken` returns SVG centred on (0, 0) in a 100-unit box. The piece components return exactly that when `size` is absent, and a standalone
   `<svg>` when it is given (aim rows, turn-bar samples).
3. `drop` and `place` need `side` when the piece is not on the board yet. `table-four-in-a-row` must add `side` to its `drop` step.
4. The board fills its wrapper edge to edge (that module's assumption A3 holds), circle cells in a hand-built geometry are supported (A2), and
   `anim.layer` works beside the board (A4), though `anim={anim}` is simpler.
5. `BoardAnim` gains `scoop`, `with`, `delay` and `sfx`; `useBoardAnimator` gains `until` and `release`. Pass `until: p.playing`.
6. `EdgeGrid` edge ids are `'h:r:c'` and `'v:r:c'`; Dots and Boxes should use them as its move codes. Six boxes across must preview on small phones.
7. Mancala's pit ids are the sowing ring of 4.3, so its engine can use the same indexes.

### 11.8 Changes

**26 December 2026 (review; the kit is built, and its code needs no change).**

1. R1 to R5 are built and exported; games may rely on them.
2. `underlay` is not turned with the board. Code that draws at raw coordinates is right for one partner and wrong for the other.
3. `data-tb-at` is the cell a token stands on; `data-tb-cell` is always the button.
4. `edgeHitPx(5)` is 42, and dots have a radius of 10.
5. Double commit sounds are solved by `layout.ownSounds`; no request is needed.
6. As built: while drag or the loupe is possible the whole board has `touch-action: none`, so nothing can be scrolled from it. Arrow
   keys measure long cells from their nearest part. `run` right after a run continues from the held frame.
