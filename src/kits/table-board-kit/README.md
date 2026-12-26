# table-board-kit — boards, pieces and moves you can see

Everything a table game needs to draw a board, let a member tap it and show a move happening. It knows no rules, keeps
no data and plays no turns: the game's View says what is where, the kit draws it.

```ts
import { Board, squareGrid, useBoardAnimator, useSelectMove } from '@/kits/table-board-kit';
```

- See everything: <http://127.0.0.1:5173/src/kits/table-board-kit/dev/demo.html> (the gallery needs no sign-in; `?theme=dark`,
  `?part=chess-capture,every-mark`, `?board=nightwater&style=pebble`, `?flip=1`). `?bench=main` is a board shared by two phones.
- The examples below are type-checked and run in `readme.test.tsx`.
- Built: all of v1 and riders R1 to R5 (drag, loupe, `graphBoard`, `pointsBoard`, `hexRhombus`). Nothing in the public API is a stub.

## Five things to know

1. **100 units are one cell.** Geometry, marks, underlays and custom pieces all use these units. A cell is a number, its `CellId`.
2. **`tokens` are the truth.** At rest the board draws exactly them. An animation changes a temporary scene and gives it back.
3. **Ids never flip.** `flip` turns the drawing and the hit test. Never convert an id for the other seat.
4. **`Board` reports every tap**, also out of turn. The View decides what a tap means and explains a refusal.
5. **Seat and tone are different.** `side` is the seat; `tones` says which seat is dark (default: seat 0). For chess pass `tones` from
   whoever moves first, and flip by the viewer's tone.

`rules.ts` must not import this kit: rules run in workers and keep their own arithmetic.

## Placing: tokens, marks, an animation

```tsx
const REVERSI = squareGrid(8, 8);
function Placing(): ReactElement {
  const [tokens, setTokens] = useState<Token[]>([{ id: 'c27', cell: 27, side: 1 }, { id: 'c28', cell: 28, side: 0 }]);
  const [last, setLast] = useState<number | null>(null);
  const anim = useBoardAnimator(1, { until: last });
  const play = async (cell: number): Promise<void> => {
    await anim.run([{ t: 'place', cell, side: 0 }, ...rippleFlips(REVERSI, cell, [27], 0)], { paw: null });
    setTokens([{ id: 'c26', cell: 26, side: 0 }, { id: 'c27', cell: 27, side: 0 }, { id: 'c28', cell: 28, side: 0 }]);
    setLast(cell);
  };
  const marks: Mark[] = last === null ? [{ cell: 26, kind: 'legal' }] : [{ cell: last, kind: 'last-to' }];
  return <Board geometry={REVERSI} tokens={tokens} marks={marks} anim={anim} label="Reversi board" onCell={(cell) => void play(cell)} />;
}
```

Inside the table shell, use `useBoardAnimator(p.comfort.speed, { until: p.playing })` and
`usePlayEvents(p.playing, p.onPlayed, (events) => anim.run(events.flatMap(toSteps), { paw }))`. The kit plays the sounds of a move, so
set `layout.ownSounds: true` in the game's definition or the shell will add its own click.

## Moving: tap a piece, tap a target

```tsx
const FIELD = squareGrid(6, 6, { checkered: true });
function Moving(): ReactElement {
  const [cell, setCell] = useState(14);
  const [line, setLine] = useState('');
  const sel = useSelectMove({
    canSelect: (c) => c === cell,
    targets: (from) => FIELD.neighbours(from).map((to) => ({ cell: to })),
    onMove: (_from, to) => setCell(to),
    why: (c, from) => (from !== null ? { line: 'One step at a time.', pulse: FIELD.neighbours(from) } : c === cell ? null : 'Tap your checker first.'),
    say: setLine,
  });
  return (
    <>
      <Board geometry={FIELD} tokens={[{ id: 'me', cell, side: 1 }]} piece="checker" marks={sel.marks} onCell={sel.onCell} onDrag={sel.onDrag} onDragStart={sel.onDragStart} canDrag={(c) => c === cell} />
      <p>{line}</p>
    </>
  );
}
```

`locked` keeps a piece selected in the middle of a multi-jump. `hints: false` hides the dots, never the capture rings. A selection
disappears by itself when the position changes under it.

## Pits, custom pieces, a hand-built geometry

```tsx
const PITS = pitBoard(6);
const Mancala = ({ counts }: { counts: number[] }): ReactElement => (
  <Board geometry={PITS} tokens={counts.map((count, i): Token => ({ id: `pit${i}`, cell: i, side: 'neutral', count }))} onCell={() => {}} />
);

const RACK: Geometry = {
  kind: 'cells', width: 300, height: 100, neighbours: (id) => [id - 1, id + 1].filter((n) => n >= 0 && n < 3),
  cells: [0, 1, 2].map((id) => ({ id, x: 100 * id + 50, y: 50, r: 42, shape: 'circle' as const, label: `slot ${id + 1}` })),
};
const Custom = (): ReactElement => (
  <Board
    geometry={RACK} tokens={[{ id: 'a', cell: 0, side: 0, kind: 'buoy' }, { id: 'b', cell: 1, side: 1 }]}
    renderToken={(t) => (t.kind === 'buoy' ? <g><Disc side={0} /><path d="M0 -20V20" stroke="currentColor" strokeWidth={6} /></g> : undefined)}
  />
);
```

Pass one token per pit, empty ones included. `renderToken` returns SVG centred on (0, 0) in a 100-unit box; `undefined` means "use the
kit's piece". Circle cells sit on dark water, so a rack face above the board can have holes in the same places.

## Dots and Boxes

```tsx
function Boxes(): ReactElement {
  const [edges, setEdges] = useState<Record<EdgeId, 0 | 1>>({ 'h:0:0': 0, 'v:0:0': 1, 'h:1:0': 0 });
  const boxes = [0, 1, 2, 3].map((box) => (edgesOfBox(2, 2, box).every((e) => edges[e] !== undefined) ? (0 as const) : null));
  return <EdgeGrid rows={2} cols={2} edges={edges} boxes={boxes} names={['Pebble', 'Marlow']} onEdge={(e) => setEdges({ ...edges, [e]: 0 })} />;
}
```

`'h:r:c'` is the line above box (r, c), `'v:r:c'` the line left of it. In a match, end the shell's batch in `onSettled`: it fires
once after every change of `edges` or `boxes`, never for the first render.

## Public API

### Geometry (pure)

| Export | Signature and notes |
|---|---|
| `squareGrid` | `(rows, cols, o?: { on?: 'cells' \| 'points'; checkered?; coords?; stars?: CellId[]; neighbours?: 'orthogonal' \| 'all' }) => Geometry` · 2 to 19 each way, `id = row * cols + col`, row 0 on top, labels `a1` style |
| `pitBoard` | `(perSide: 3..8) => Geometry` · ids follow the sowing ring: next pit `(id + 1) % (2 * perSide + 2)`, seat 0's store is `perSide`, seat 1's `2 * perSide + 1` |
| `graphBoard` | `(nodes: { x; y; r?; label? }[], links: [number, number][], o?: { kind?: 'graph' \| 'track'; width?; height? }) => Geometry` · at least 100 units between neighbours |
| `pointsBoard` | `() => Geometry` · backgammon: 0–23 are points 1–24 as seat 0 counts, 24/25 the bars, 26/27 the trays; flips top to bottom |
| `hexRhombus` | `(n: 3..13) => Geometry` · `id = row * n + col`; rows 0 and n − 1 belong to seat 0, columns 0 and n − 1 to seat 1 |
| `at`, `rowCol` | `(g, row, col) => CellId`, `(g, id) => [row, col]` · throw `RangeError` off the board or without rows and columns |
| `cellCenter` | `(g, id, flip?) => [x, y]` as drawn |
| `cellAt` | `(g, x, y, flip?) => CellId \| null` |
| `cellTowards` | `(g, from, 'up' \| 'down' \| 'left' \| 'right', flip?) => CellId \| null` |
| `cellPxAt` | `(g, widthPx = 328) => number` · smallest tap size; use it for `layout.cellPx` |

### Data shapes

```ts
interface Token { id: string; cell: CellId; side: Seat | 'neutral'; kind?: string; count?: number; crowned?: boolean; stack?: number }
type Mark = { cell: CellId; side?: Seat; kind: MarkKind; token?: Partial<Token> }; // `token`: what a ghost looks like
type MarkKind = 'legal' | 'capture' | 'selected' | 'last-from' | 'last-to' | 'ghost' | 'forced' | 'threat' | 'win' | 'hint' | 'hit' | 'miss';
interface Stroke { cells: CellId[]; side?: Seat }
```

`stack` orders pieces that share a cell, 0 at the bottom. Give it to every piece on a board with stacks. A piece that moves, drops or is
placed on a stack goes on top of it, and slides from its own place in the old stack to its place in the new one. On backgammon points
a stack of more than five shows its height on the outermost checker, and counts a newcomer when it lands.

Kinds with art: `disc`, `stone`, `checker` (with `crowned`), `pebbles`, `K Q R B N P`. A ghost needs its `side`.

### `Board`

| Prop | Meaning |
|---|---|
| `geometry`, `tokens`, `marks?`, `strokes?` | what to draw. Create the geometry once, outside the component. |
| `flip?` | seat 1's view |
| `onCell?(id)` | a tap or a key press. Without `onCell` and `onDrag` the board is a picture (`role="img"`). |
| `onDrag?(from, to)`, `canDrag?(id)`, `onDragStart?(from)` | dragging, offered when cells are at least 40 px. Taps keep working. |
| `loupe?` | hold and slide under a lens when cells are under 36 px. Always preview the move in such a game. |
| `anim?` | the animator. Rendering `anim.layer` once as `overlay` or beside the board does the same. |
| `piece?`, `renderToken?(t, px)` | art for tokens without a known `kind`; your own art |
| `tones?`, `rotateSide?` | tone by seat; draw one side's pieces upside down for one-phone play |
| `underlay?`, `overlay?` | SVG in units between ground and marks, **not** turned by `flip` (place its parts at `cellCenter(g, id, flip)`); HTML above everything (`pointer-events: none` unless a child opts in) |
| `reserve?` | px of the view's height that other parts need |
| `label?`, `describeCell?(id)`, `look?` | spoken name; your own words for a cell; a fixed look for demos |

The board fills its wrapper edge to edge and never grows higher than `--table-view-h` (set by the shell) minus `reserve`.

### `useSelectMove(options) => { selected, marks, onCell, onDrag, onDragStart, clear }`

`{ canSelect(c), targets(from) => { cell, capture? }[], onMove(from, to), why?(c, from), say?(line), enabled?, locked?, hints? }`.
`why` returns a line, `{ line, pulse?: CellId[] }` (the cells pulse for 0.9 s) or null.

### Animation

```ts
useBoardAnimator(speed: Comfort['speed'], o?: { until?: unknown }): BoardAnimator
interface BoardAnimator { run(steps: BoardAnim[], o?: { gapMs?; quiet?; paw? }): Promise<void>; skip(): void; release(): void; busy: boolean; layer: ReactNode }
```

| Step | Fields |
|---|---|
| `place` | `cell, side, kind?, token?` (the id it will have) |
| `remove`, `flip`, `promote`, `pulse` | `cell, token?`; `flip` takes `side?`, `promote` takes `kind?` and crowns without it |
| `move`, `hop` | `token, to, via?` |
| `drop` | `token, to`; also `side` when the piece is new |
| `sow` / `scoop` | `from, path` / `from: CellId[], to` |
| `line` | `cells, side` |

Every step also takes `with` (start together with the group before), `delay` and `sfx` (`false`, or `{ name?, pitch?, volume? }`).
`run` never rejects and always resolves. Two runs queue. The last frame stays until `until` or the content of `tokens` changes, or
for 4 s. If `until` changes during a run, the run ends and the board returns to `tokens`. If `tokens` change during a run to a position
the run never shows, the board plays the run to its end and then goes straight to them.

`paw` takes the mover's otter colours `{ fur, belly }`, or `'tide'`; pass `null` for the member's own moves.

A captured piece shares its square for a moment, so name it: `[{ t: 'move', token: 'g1', to: f3 }, { t: 'remove', cell: f3, token: 'f3', with: true, delay: 180 }]`.

Pure helpers: `applyAnim(tokens, step)`, `planTimeline(tokens, steps, g, gapMs?)`, `animMs(tokens, steps, g, speed, reduced)`,
`rippleFlips(g, origin, cells, side)`.

### Pieces, edges, looks

- `Disc`, `Stone`, `Checker` (`crowned?`), `ChessPiece` (`kind`): `{ side?, tone?, size?, detail?, title? }`. With `size` they are an
  `<svg>` of that many px; without it a bare `<g>` for `renderToken`. `Pebbles({ count, size?, rx?, ry?, seed?, numeral? })`.
- `PieceRow({ pieces: { kind?, side, count }[], size?, label, tones? })`: captured pieces with counts.
- `EdgeGrid({ rows, cols, edges, boxes, last?, ghost?, ghostSide?, onEdge?, onSettled?, names?, tones?, speed?, reserve?, label?, look? })`;
  `allEdges`, `boxesOfEdge`, `edgesOfBox`, `edgeAt`, `edgeName` take `(rows, cols, …)`; `edgeHitPx(cols, widthPx = 328)`.
- `BOARD_THEMES`, `PIECE_STYLES`, `useBoardLook() => { theme, style }`, `BOARD_LOOKS` (put it in the definition: `comfort: { looks: BOARD_LOOKS }`),
  `BOARD_CAPS` (`{ drag: true, loupe: true }`).

## Do and don't

- Do keep a token's `id` for as long as the piece lives; that is what lets it slide.
- Do pass `until: p.playing`, and wait for `run` before you show the new position.
- Do preview moves when `cellPxAt` or `edgeHitPx` is under 36: six boxes across, 10×10 and larger, hex, backgammon.
- Don't draw pieces above the board while they move. The board draws the scene itself, once.
- Don't add confetti, a live region or haptics for moves: the shell owns them.
- Don't tell the sides apart by colour in your own art. Dark has rings, light has dots.

## Data

The kit has no production collections. It reads `boardTheme` and `pieceStyle` of the member's comfort through `useComfort()`. Only the
bench writes, to `table-board-kit.bench/{benchId}`: `{ n, by, tokens, last }`, compare-and-set.

Handles for tests and scenarios: `[data-tb-board]`, `button[data-tb-cell="12"]`, `button[data-tb-edge="h:0:1"]`,
`[data-tb-token="<id>"]` with `data-tb-at="<cell>"`.

## Where it differs from the spec

- **Token position** is `data-tb-at`, not `data-tb-cell`, so `[data-tb-cell]` always means the button.
- **Marks on pieces.** In rack holes and on backgammon points a piece would cover its low marks, so there they are drawn above it. On a
  point, marks belong to the outermost checker or to the next free place. `miss` has a halo and 85 % opacity: without them it
  vanished on dark pieces. Marks on circle cells use `wellMark`, with a halo in the well's colour.
- **The king's star** is filled like the rest of the piece, because in the outline colour alone it vanished on pale squares.
- **Pebbles** stay inside the rim, so a full store is a narrower heap than the formula gives.
- **Arrow keys** measure long cells from their nearest part. With centres only, the stores could not be reached.
- **The height of a tall stack** is 60 units on a plain face instead of 40 on the rings: about 15 px on a 360 px phone instead of 10.
  The last-move diamond of such a stack stands just beyond it, so it never covers the number.
- **Taps on a board that can be dragged or has the loupe:** browsers sometimes send no click for a touch that follows a flick. If no
  click has come 120 ms after a finger lifted on the cell it touched, the kit reports the tap itself, once.
- **`run` right after a run** continues from the held frame, so a chain never flashes the old position.
- **`edgeHitPx(5)`** is 42, not 43: 60.7 / √2 rounded down. Dots have a radius of 10.
- **`touch-action: none`** applies to the whole board while dragging or the loupe is possible, so a page cannot be scrolled from there.
- **Coordinates** hide under 9 px. The outer lines of `EdgeGrid` are named "below row 5, box 2" and "right of row 1, box 5".
- **Files:** `places.ts` says where every piece is drawn and `journey.ts` how a group of steps travels between those
  places. `looks.tsx` is `board-looks.tsx`, `drag.ts` and the loupe's pointer code share `riders/press.ts`. The bench's two tabs are
  two linked pages, and it uses no request note for commit sounds because `layout.ownSounds` already covers them.
- **Not supported:** server rendering.

## Later

Dimmed zones and thick block lines, pinch zoom for boards of 15×15 and more, more looks (and looks as Cove goods), letters on chess
pieces, a time-lapse of a finished match, territory shading.

## How it is checked

`node scripts/check.mjs table-board-kit` runs the unit and DOM tests; `node scripts/play.mjs table-board-kit` plays the shared bench on
two phones (a move with the other otter's paw, a reload, two moves at once, an offline move, personal looks). Both ran in Chromium only:
nobody has looked at the kit on an iPhone yet.

The kit was also played inside a real `table-shell-kit` match on two phones (a tap, a drag, the partner's view), with a throwaway game.

Not proven: 50 fps with a hundred stones under 4× throttling (checklist 20). The shared build machine was too busy for a frame rate.
Placing one stone cost about 100 ms of processor time over the whole animation, in a development build. Measure it on a real phone.
Timers are the truth: when the page stalls for longer than a step lasts, that step is not seen travelling, and the board is still right.
