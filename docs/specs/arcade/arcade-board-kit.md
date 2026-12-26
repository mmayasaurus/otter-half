# arcade-board-kit — Board and Sea Art Kit

Kind: kit · Size: M (upper end) · Priority: 1 · Depends on: no domain kits (platform only: `@/core/sdk` types,
`@/core/prefs`, `@/core/fx`, `@/core/gamekit`, `@/core/ui`) · Lives in `src/kits/arcade-board-kit/`

Binding references: `docs/BRIEF.md`, `docs/PLATFORM.md`, `docs/specs/arcade/_overview.md` (sections 3, 4.2, 8).

Relation to the overview sketch (section 4.2): every signature sketched there is kept. This spec only **adds**
to it, and every addition is backward compatible: `bitsPerCell` accepts every width from 1 to 8; `BoardLayout`
gains `w`, `h`, `hex`, `rowPitch`; `Shape` gains `turns`; `SeaToken` gains `ink` and `glyph`; the otter colours
gain an optional `belly`; a few small helpers are new (marked **＋** in section 3).

---

## 1. Summary and fantasy

The Board and Sea Art Kit is the tide pool's toolbox: the grid arithmetic, compact board strings, driftwood
shapes, fair lumber piles, touch mapping and hand-drawn sea pieces that every grid or canvas game in the arcade
is built from. Players never open it, but they feel it everywhere: the same tumbled sea glass, the same honest
"you can see what is left in the pile" bag, the same soft pop climbing a scale when a cascade runs, the same
little otter in each partner's colours. For a couple it is what makes two phones agree: the same seed gives the
same pieces in the same order, a whole shared board fits in one tiny document, and a teal wave on one phone is
a teal wave on the other, whatever either partner's colour vision.

## 2. Modes and two-player model

The kit has no screens, no network code and no documents of its own. Its two-player job is to make the games
that use it trivially consistent across two phones and to stay out of the way when a partner is away.

**What must be identical on both phones (shared logic).** `grid`, `pack`, `shapes` and `bag` are pure
functions over integers. They never read a clock, the screen, a preference or `Math.random`, and they use no
floating-point maths except `Math.floor(rng.next() * n)` on the platform's seeded generator. Given the same
inputs they return the same outputs on every device, forever. Any change that would alter an output for an
existing input (bit order, shape cells, rotation rule, shuffle order) is a breaking change: it is not made in
place; a new function or constant is added and consuming games bump their `RULES_VERSION`.

**What is deliberately per phone (presentation).** Layout (`fitBoard`, point-to-cell), every `draw*` function,
sprite caches, the calm-effects switch, shake, sounds and haptics are device-local. Their outputs must never be
written to a synced document or used in a rule. One partner can play with calm effects on while the other has
them off; the game state is the same.

**How consumers use it for each two-player model** (the recipes are in section 5.3):

| Model | What the kit contributes |
|---|---|
| Async same-seed duel | `makeBag(items, rng)` gives both partners the identical piece order from the shared seed; nothing needs to be stored except `{seed, rulesVersion}` |
| Async alternating turns on a shared board | The whole board is one string from `packCells` inside one document written with compare-and-set; the lumber pile is restored on either phone from `{seed, drawn}` with `makeBag(items, rng, { skip: drawn })` |
| Persistent co-op board | Same as above; `PackedBoardPreview` draws the thumbnail in lobbies and feed cards |
| Live versus (parallel boards) | `packCells` produces the partner mini-view payload (an 8×14 board at 4 bits is 75 characters) for the realtime channel at about 3 Hz |
| Live co-op with cursors | `cellAtPoint` / `hexCellAtPoint` turn a finger position into a cell index; the index, not the pixel position, goes on the channel, so different screen sizes agree |
| Hidden information | A solution or secret layout is one packed string that the feature stores in a private or sealed document; the kit never inspects privacy |

**What each partner sees.** Identical tokens (id, colour, glyph) and identical shapes for identical state.
Each member's otter is tinted with *that member's* colours on both phones (never "mine is always blue"), so
"the coral-scarf otter" means the same otter to both people.

**Partner away or offline.** Nothing in the kit needs the partner or the network. Every function works
offline, in solo modes and before the second partner has joined (`otterColors` is only ever called with a
`Member` that exists; features pass a stand-in palette for a bot, see `BOT_OTTER_COLORS`).

---

## 3. Public API

Single public entry: `src/kits/arcade-board-kit/index.tsx` (re-exports only). Importing it must be safe in a
plain Node test process: **no module in the kit touches `window`, `document`, a canvas or `matchMedia` at
import time.** Everything DOM-related is created lazily on first use.

Conventions used by every function:

- A grid is row-major. `index = row * cols + col`. Column 0 is the left edge, row 0 is the **top** row, rows
  grow downward (screen direction). `cols` and `rows` are integers from 1 to 64.
- Cell arrays have length `cols * rows`.
- All drawing coordinates are in the context's current units (the platform `GameCanvas` uses CSS pixels).
  Cell and token draw functions take the **top-left corner** of a `size × size` box. The otter takes the
  **centre** of its `size × size` box.
- Functions never mutate their arguments. Returned arrays are new unless stated ("memoised, frozen").

### 3.1 Grid

```ts
export interface GridSize { cols: number; rows: number; }

/** row * cols + col, or -1 when (col, row) is outside the grid. */
export function cellIndex(g: GridSize, col: number, row: number): number;
/** Inverse of cellIndex. No bounds check. */
export function cellCoord(g: GridSize, index: number): { col: number; row: number };
export function inBounds(g: GridSize, col: number, row: number): boolean;

/** In-bounds orthogonal neighbours in the fixed order N, E, S, W. */
export function neighbors4(g: GridSize, index: number): number[];
/** In-bounds neighbours in the fixed order N, NE, E, SE, S, SW, W, NW. */
export function neighbors8(g: GridSize, index: number): number[];
/** Hex neighbours for a grid whose ODD rows are shifted right by half a cell.
 *  Fixed order E, SE, SW, W, NW, NE; out-of-bounds neighbours are omitted. */
export function hexNeighbors(g: GridSize, index: number): number[];

/** ＋ Memoised, frozen adjacency table (one entry per cell) for hot loops. Same orders as above. */
export function neighborTable(g: GridSize, kind: 4 | 8 | 'hex'): ReadonlyArray<ReadonlyArray<number>>;

/** Breadth-first region from one start cell or several. Returns visited indices in visit order
 *  (starts first, then by distance). A start that fails `pass` is skipped; no passing start gives []. */
export function floodFill(g: GridSize, start: number | readonly number[],
  pass: (index: number) => boolean,
  neighbors?: (g: GridSize, index: number) => number[]): number[];   // default neighbors4

/** Rows (ascending) in which filled(index) is true for every column. */
export function fullRows(g: GridSize, filled: (index: number) => boolean): number[];
/** Columns (ascending) in which filled(index) is true for every row. */
export function fullCols(g: GridSize, filled: (index: number) => boolean): number[];
/** ＋ Indices of one row (left to right) / one column (top to bottom). */
export function rowCells(g: GridSize, row: number): number[];
export function colCells(g: GridSize, col: number): number[];

/** Per-column gravity. Non-empty cells sink to the bottom of their column keeping their order; the empty
 *  cells of that column rise to the top (they are moved, not recreated). `fixed` cells never move and
 *  split their column into independent segments. `falls` lists only cells that moved. */
export function compactDown<T>(cells: readonly T[], g: GridSize, isEmpty: (cell: T) => boolean,
  opts?: { fixed?: (cell: T, index: number) => boolean }):
  { cells: T[]; falls: Array<{ from: number; to: number }> };

/** ＋ Stacker-style row removal: delete the listed rows, shift every row above them down by the number of
 *  removed rows below it, fill the vacated top rows with `empty`. */
export function collapseRows<T>(cells: readonly T[], g: GridSize, rows: readonly number[], empty: T):
  { cells: T[]; falls: Array<{ from: number; to: number }> };
```

### 3.2 Packed boards

```ts
export type BitsPerCell = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
export const PACK_FORMAT = 1;                       // the bit layout in section 4.2; never changes in place
export class PackError extends Error {}

/** Bit-pack small integers into a base64url string (no padding). Throws PackError when a value is not an
 *  integer in 0 .. 2^bitsPerCell - 1. */
export function packCells(cells: ArrayLike<number>, bitsPerCell: BitsPerCell): string;
/** Inverse. Throws PackError on a character outside the alphabet or when
 *  packed.length !== packedLength(count, bitsPerCell). */
export function unpackCells(packed: string, bitsPerCell: BitsPerCell, count: number): Uint8Array;
/** ＋ Same as unpackCells but returns null instead of throwing (previews, documents from older builds). */
export function tryUnpackCells(packed: string, bitsPerCell: BitsPerCell, count: number): Uint8Array | null;
/** ＋ Exact string length for `count` cells: ceil(ceil(count * bits / 8) * 4 / 3). */
export function packedLength(count: number, bitsPerCell: BitsPerCell): number;
```

### 3.3 Driftwood shapes and fair bags

```ts
export type ShapeId =
  | 'pearl' | 'stub' | 'twig' | 'elbow'
  | 'plank' | 'crate' | 'tee' | 'hook' | 'crook' | 'zig' | 'zag'
  | 'spar' | 'brace' | 'capstan' | 'keg' | 'cask' | 'cradle' | 'mallet' | 'oar' | 'rudder' | 'steps';

export interface Shape {
  id: string;                                              // a ShapeId for library shapes
  name: string;                                            // display name, e.g. 'Elbow'
  cells: ReadonlyArray<readonly [number, number]>;         // [col, row]; normalised, see 4.3
  turns: 0 | 1 | 2 | 3;                                    // ＋ clockwise quarter turns from the library form
}

export const DRIFTWOOD_SHAPES: Readonly<Record<ShapeId, Shape>>;          // 21 shapes, all turns: 0, frozen
/** ＋ Ready-made id lists. `stacker` is the nine 3- and 4-cell shapes. */
export const SHAPE_SETS: Readonly<{ stacker: readonly ShapeId[]; upToFour: readonly ShapeId[];
  fives: readonly ShapeId[]; all: readonly ShapeId[] }>;
/** ＋ Default plank tone per library shape (features may ignore it). */
export const SHAPE_TONE: Readonly<Record<ShapeId, PlankTone>>;

/** ＋ Build a custom shape: validates (1 to 9 cells, no duplicates, integers), normalises, freezes. */
export function makeShape(id: string, name: string, cells: ReadonlyArray<readonly [number, number]>): Shape;

/** Clockwise by `quarterTurns` (any integer; negatives turn counter-clockwise). The result is normalised.
 *  For library shapes the result is memoised and frozen: the same call returns the same object. */
export function rotateShape(shape: Shape, quarterTurns: number): Shape;
/** ＋ rotateShape(DRIFTWOOD_SHAPES[id], turns). */
export function shapeAt(id: ShapeId, turns?: number): Shape;
/** ＋ The 1, 2 or 4 orientations that differ as cell sets, starting with the given one. */
export function distinctRotations(shape: Shape): Shape[];
/** ＋ Canonical string of the cell set ('0,0;1,0;1,1'); equal keys mean identical footprints. */
export function shapeKey(shape: Shape): string;
/** ＋ Which library shape (and turn) has this footprint, matching up to rotation but never mirroring.
 *  `cells` are [col, row] with rows growing downward, in any order and any offset. null when none matches. */
export function findLibraryShape(cells: ReadonlyArray<readonly [number, number]>):
  { id: ShapeId; turns: 0 | 1 | 2 | 3 } | null;
/** Bounding box in cells. */
export function shapeSize(shape: Shape): { w: number; h: number };
/** ＋ Anchor correction that keeps a rotated piece visually centred: add this to the anchor (col, row). */
export function rotationShift(before: Shape, after: Shape): { dc: number; dr: number };

/** True when every cell of the shape, placed with its box top-left at (col, row), is in bounds and free. */
export function fitsAt(g: GridSize, shape: Shape, col: number, row: number,
  isFree: (index: number) => boolean): boolean;
/** Indices the shape covers at (col, row), in the shape's cell order. Cells outside the grid are omitted
 *  (useful for drawing a partly off-board ghost); use fitsAt as the legality gate. */
export function shapeCellsAt(g: GridSize, shape: Shape, col: number, row: number): number[];
/** True when at least one legal placement exists. */
export function anyPlacement(g: GridSize, shape: Shape, isFree: (index: number) => boolean,
  allowRotation: boolean): boolean;
/** ＋ All legal placements in scan order (turns ascending, then row, then col), up to `limit`. */
export function findPlacements(g: GridSize, shape: Shape, isFree: (index: number) => boolean,
  allowRotation: boolean, limit?: number): Array<{ col: number; row: number; turns: 0 | 1 | 2 | 3 }>;

/** Anything with a seeded `next()` returning a float in [0, 1). The platform `rng(seed)` object fits. */
export interface RngLike { next(): number; }

export interface FairBag<T> {
  /** Draw the next item. Never runs out: a new cycle is shuffled when the current one is used up. */
  next(): T;
  /** The next `count` items in draw order without drawing them. May look past the current cycle. */
  peek(count: number): T[];
  /** What is still in the current cycle, in the ORIGINAL `items` order (it reveals contents, not order). */
  remaining(): T[];
  /** ＋ Total items drawn so far (including skipped ones). */
  readonly drawn: number;
  /** ＋ items.length. */
  readonly cycleSize: number;
}
/** Draw without replacement, refill, visible. `skip` fast-forwards a fresh bag by that many draws. */
export function makeBag<T>(items: readonly T[], rng: RngLike, opts?: { skip?: number }): FairBag<T>;
```

### 3.4 Layout and touch

```ts
export interface BoardLayout {
  x: number; y: number;          // top-left of the cell area inside the given area
  cell: number;                  // cell edge (square) or cell width / bubble diameter (hex), integer px
  cols: number; rows: number;
  w: number; h: number;          // ＋ pixel size of the cell area
  hex: boolean;                  // ＋
  rowPitch: number;              // ＋ vertical distance between row tops: `cell` (square) or round(cell * 0.866) (hex)
}
export function fitBoard(size: GridSize, area: { w: number; h: number },
  opts?: { maxCell?: number; minCell?: number; pad?: number; hex?: boolean;
           align?: 'center' | 'top' | 'bottom' }): BoardLayout;

/** Square layouts. null when the point is outside the cell area. */
export function cellAtPoint(layout: BoardLayout, px: number, py: number): { col: number; row: number } | null;
/** Hex layouts (odd rows shifted right). Nearest cell centre; null when farther than 0.6 * cell from it. */
export function hexCellAtPoint(layout: BoardLayout, px: number, py: number): { col: number; row: number } | null;
/** ＋ Top-left box of a square cell. */
export function cellRect(layout: BoardLayout, col: number, row: number): { x: number; y: number; w: number; h: number };
/** ＋ Centre of a cell; honours the hex shift. */
export function cellCenter(layout: BoardLayout, col: number, row: number): { x: number; y: number };

export const DRAG_LIFT_PX = 48;            // dragged things sit this far above the finger
export const MIN_TOUCH_CELL = 32;          // ＋ below this, a feature must offer zoom, a magnifier or a cursor mode
/** ＋ 48 for touch and pen, 0 for 'mouse'. */
export function dragLift(pointerType?: string): number;
/** ＋ Where a dragged shape would land: its box is centred on the finger horizontally and its bottom edge
 *  sits dragLift above the finger. May return out-of-bounds cells; gate with fitsAt. */
export function liftedAnchor(layout: BoardLayout, shape: Shape, px: number, py: number,
  pointerType?: string): { col: number; row: number };
```

### 3.5 Sea tokens

```ts
export type SeaTokenId = 'amber' | 'teal' | 'coral' | 'violet' | 'moss' | 'pearl' | 'cobalt' | 'rose'
  | 'slate' | 'sun';
export type SeaGlyph = 'drop' | 'wave' | 'branch' | 'star' | 'leaf' | 'ring' | 'fish' | 'fan' | 'pebble' | 'sun';
export interface SeaToken {
  id: SeaTokenId; name: string;      // 'Teal'
  fill: string; shade: string;       // hex colours
  ink: string;                       // ＋ glyph colour on top of `fill`
  glyph: SeaGlyph;                   // ＋ glyph name for labels ('wave')
  glyphPath: string;                 // SVG path data in a 100 x 100 box, shared by canvas and SVG
}
export const SEA_TOKENS: Readonly<Record<SeaTokenId, SeaToken>>;
/** ＋ The fixed distinguishability order; tokenSet(n) is its first n entries. */
export const SEA_TOKEN_ORDER: readonly SeaTokenId[];
/** Most distinguishable set of `count` tokens (clamped to 1..10). Nested: tokenSet(5) starts with tokenSet(4). */
export function tokenSet(count: number): SeaTokenId[];
/** ＋ 'Teal wave' — for aria labels and how-to text. */
export function tokenLabel(id: SeaTokenId): string;

export type TokenStyle = 'glass' | 'bubble' | 'flat';
export function drawToken(ctx: CanvasRenderingContext2D, id: SeaTokenId, x: number, y: number,
  size: number, opts?: { style?: TokenStyle; alpha?: number; glyph?: boolean }): void;   // style default 'glass'
/** Cached sprite for a token drawn `sizePx` CSS pixels wide. */
export function tokenSprite(id: SeaTokenId, sizePx: number, style?: TokenStyle): CanvasImageSource;
/** ＋ Render sprites ahead of the first frame. */
export function prewarmTokens(ids: readonly SeaTokenId[], sizePx: number, style?: TokenStyle): void;
```

### 3.6 Cells, water, frame, otter

```ts
export type PlankTone = 'pale' | 'honey' | 'russet' | 'drift' | 'moss' | 'tar' | 'pearl';
export function drawPlankCell(ctx: CanvasRenderingContext2D, x: number, y: number, size: number,
  tone: PlankTone, opts?: { ghost?: boolean; wet?: boolean; alpha?: number }): void;

export type SandState = 'covered' | 'open' | 'marked';
export function drawSandCell(ctx: CanvasRenderingContext2D, x: number, y: number, size: number,
  state: SandState, opts?: { mark?: 'flag' | 'cross' | 'dot'; variant?: 0 | 1 | 2 | 3; alpha?: number }): void;

export function drawWater(ctx: CanvasRenderingContext2D, rect: { x: number; y: number; w: number; h: number },
  timeMs: number, opts?: { alpha?: number }): void;
export function drawBoardFrame(ctx: CanvasRenderingContext2D, layout: BoardLayout,
  opts?: { well?: 'sand' | 'water' | 'deck' }): void;                     // default 'sand'

export type OtterPose = 'float' | 'swim' | 'dive' | 'leap' | 'aim' | 'bat' | 'cheer' | 'ouch' | 'sleep';
export interface OtterColors { body: string; accent: string; belly?: string; }
export function drawArcadeOtter(ctx: CanvasRenderingContext2D, x: number, y: number, size: number,
  pose: OtterPose, colors: OtterColors,
  opts?: { flip?: boolean; alpha?: number; frame?: 0 | 1; breath?: number; rotation?: number }): void;
/** ＋ { body: member.otter.fur, belly: member.otter.belly, accent: member.color } */
export function otterColors(member: Member): OtterColors;                 // Member from '@/core/sdk'
/** ＋ Neutral palette for a bot or helper otter. */
export const BOT_OTTER_COLORS: OtterColors;
/** ＋ Two-frame cycle helper: 0 or 1 from a time; always 0 under calm effects. */
export function otterFrame(timeMs: number, periodMs?: number): 0 | 1;     // default period 480

/** ＋ 'day' | 'night' — which art palette is active on this phone (follows the app theme). */
export function boardTheme(): 'day' | 'night';
/** ＋ Drop every cached sprite (tests; the cache already keys on theme and pixel ratio). */
export function clearSpriteCache(): void;
```

### 3.7 Juice presets

```ts
/** Semitones above the base note (C5) for cascade step 0, 1, 2 ... : major pentatonic, capped at step 9. */
export function chainSemitone(step: number): number;
/** ＋ The matching frequency in Hz. */
export function chainFrequency(step: number): number;
/** Play the cascade pop for this step through platform sfx (and a light haptic). Throttled. */
export function playChainPop(step: number): void;

export type ShakeSize = 'small' | 'medium' | 'big';
/** null under calm effects or reduced motion. */
export function shakeSpec(size: ShakeSize): { ms: number; px: number } | null;
/** ＋ Offset to apply to the playfield `elapsedMs` into a shake; { dx: 0, dy: 0 } once it is over. */
export function shakeOffset(spec: { ms: number; px: number }, elapsedMs: number): { dx: number; dy: number };

/** True when the platform reduced-motion setting is on OR this phone's calm-effects switch is on. */
export function useCalmEffects(): boolean;
/** ＋ Non-hook read for canvas code. */
export function isCalmEffects(): boolean;
/** ＋ The switch itself (device-local preference). */
export function setCalmEffects(on: boolean): void;
export const CALM_PREF_KEY = 'arcade.calmEffects';
/** ＋ Particle count to actually spawn: n normally, ceil(n / 2) under calm effects. */
export function particleBudget(n: number): number;
```

### 3.8 Components

```tsx
<SeaTokenIcon id="teal" size={28} style?="glass" label?="Teal wave" />
// Inline SVG, same glyph path as the canvas sprite. `label` defaults to tokenLabel(id); pass label="" when
// the icon is decorative (it then renders aria-hidden).

<ScorePop x={120} y={240} value={300} chain?={3} tone?="score" onDone?={() => void} />
// Absolutely positioned inside the nearest positioned ancestor (the playfield wrapper). x, y in CSS px
// relative to that ancestor. Numbers get a leading '+' and locale grouping; strings are shown as given.
// tone: 'score' (default, ink colour) | 'good' | 'pearl'. aria-hidden. Calls onDone when its animation ends.

const { pop, layer } = useScorePops(max?);      // ＋ max default 6
// pop(x, y, value, chain?) adds one; `layer` is the element to render inside the playfield wrapper.
// Oldest pops are dropped beyond `max`.

<PackedBoardPreview packed={doc.cells} bits={3} size={{ cols: 7, rows: 9 }}
  palette={[null, { plank: 'honey' }, { plank: 'russet' }, { token: 'teal' }, '#888']}
  width?={96} label="Shared deck, 23 planks placed" />
// Tiny static canvas thumbnail. palette[value] is null (empty), a CSS colour string, { token } or { plank }.
// Flat rectangles only. A bad `packed` string draws an empty board; it never throws.

<ShapeIcon shape={shapeAt('tee')} cell?={10} tone?="honey" dim?={false} label?="Tee" />
// ＋ Small SVG of a shape for trays, next queues and the visible lumber pile. `dim` draws it at 35% (used up).

<CalmEffectsRow />
// ＋ A labelled Switch ("Calm effects" / "No shake, softer pops, still water") bound to the device preference.
// Features place it in the `settings` slot of the arcade shell's pause sheet.

<BoardKitGallery />
// ＋ Developer art sheet (every token, style, tone, pose, shape, plus bag and pack probes). Not for players.
```

### 3.9 Usage examples

Pieces from a fair bag, a landing ghost, and a shared board in one document (illustrative names):

```ts
import { rng } from '@/core/gamekit';
import { db } from '@/core/sdk';
import { makeBag, shapeAt, fitsAt, shapeCellsAt, fullRows, collapseRows, packCells, unpackCells,
         SHAPE_SETS, type GridSize } from '@/kits/arcade-board-kit';

const WELL: GridSize = { cols: 8, rows: 14 };
const bag = makeBag(SHAPE_SETS.stacker, rng(seed).fork('pieces'));      // same order on both phones
const piece = shapeAt(bag.next(), 0);
const upNext = bag.peek(3);                                             // next queue
const pile = bag.remaining();                                           // what the visible pile shows

const free = (i: number) => cells[i] === 0;
if (fitsAt(WELL, piece, col, row, free)) {
  for (const i of shapeCellsAt(WELL, piece, col, row)) cells[i] = toneIndex;
  const rows = fullRows(WELL, (i) => cells[i] !== 0);
  const { cells: next, falls } = collapseRows(cells, WELL, rows, 0);    // animate `falls`, then settle
}

// One small document for the whole shared well; the turn is a compare-and-set write.
await db.set('arcade-example.wells', wellId,
  { v: 1, cells: packCells(cells, 4), drawn: bag.drawn, turn: partnerId }, { ifRev: doc.rev });
const restored = unpackCells(doc.data.cells, 4, WELL.cols * WELL.rows);
const sameBag = makeBag(SHAPE_SETS.stacker, rng(seed).fork('pieces'), { skip: doc.data.drawn });
```

Drawing a token board and picking a cell:

```ts
const layout = fitBoard({ cols: 7, rows: 8 }, { w: areaW, h: areaH }, { align: 'bottom' });
const glasses = tokenSet(5);                                            // board values 0..4 index this
drawBoardFrame(ctx, layout, { well: 'water' });
for (let i = 0; i < 56; i++) {
  const r = cellRect(layout, i % 7, Math.floor(i / 7));
  drawToken(ctx, glasses[board[i]], r.x, r.y, r.w, { style: 'glass' });
}
const hit = cellAtPoint(layout, pointer.x, pointer.y);                  // null outside the board
```

A hex reef, the otter, a shake and a cascade:

```ts
const reef = fitBoard({ cols: 9, rows: 10 }, area, { hex: true, align: 'top' });
const c = cellCenter(reef, col, row);
drawToken(ctx, id, c.x - reef.cell / 2, c.y - reef.cell / 2, reef.cell, { style: 'bubble' });
const cluster = floodFill(reefSize, hitIndex, (i) => reefCells[i] === colour, hexNeighbors);

drawArcadeOtter(ctx, 60, 300, 72, 'swim', otterColors(me), { frame: otterFrame(timeMs) });

const shake = shakeSpec('medium');                                      // null when calm
if (shake) startShake(shake);                                           // feature applies shakeOffset each frame
playChainPop(chainStep);                                                // rising pentatonic pop
```

---

## 4. Rules and mechanics

### 4.1 Grid

- `cellIndex` returns `-1` out of bounds, so `cells[cellIndex(g, c, r)]` is `undefined` rather than a wrong cell.
- Neighbour orders are part of the contract (tests pin them): `neighbors4` N, E, S, W; `neighbors8`
  N, NE, E, SE, S, SW, W, NW; `hexNeighbors` E, SE, SW, W, NW, NE. Out-of-bounds entries are dropped, the
  relative order of the rest is kept.
- Hex model: every row has `cols` cells; **odd rows (1, 3, 5 …) are drawn half a cell to the right.** For a
  cell `(c, r)`: E `(c+1, r)`, W `(c−1, r)`; when `r` is even NW `(c−1, r−1)`, NE `(c, r−1)`, SW `(c−1, r+1)`,
  SE `(c, r+1)`; when `r` is odd NW `(c, r−1)`, NE `(c+1, r−1)`, SW `(c, r+1)`, SE `(c+1, r+1)`. A game that
  wants shorter odd rows simply treats the last column of odd rows as permanently blocked in its own `pass`
  / `isFree` predicates.
- Pinned vectors. Grid 3×3: `neighbors4(4) = [1,5,7,3]`, `neighbors4(0) = [1,3]`, `neighbors8(4) =
  [1,2,5,8,7,6,3,0]`, `neighbors8(0) = [1,4,3]`. Grid 4 cols × 3 rows: `hexNeighbors(5) = [6,10,9,4,1,2]`,
  `hexNeighbors(1) = [2,5,4,0]`, `hexNeighbors(7) = [11,6,3]`, `hexNeighbors(8) = [9,4]`.
- `neighborTable` builds each table once per `(cols, rows, kind)` and freezes it. `floodFill` uses the table
  when `neighbors` is one of the three built-ins (compare by function identity) and calls the function otherwise.
- `floodFill` is iterative (array queue plus a `Uint8Array` visited mask, no recursion). `pass` is called at
  most once per cell. Duplicate starts are visited once.
- `fullRows` / `fullCols` return ascending indices; an empty array when none.
- `compactDown`: for each column, walk from the bottom row up. Without `fixed`, the result column is
  `[empties in their original top-to-bottom order…, non-empties in their original top-to-bottom order…]`.
  With `fixed`, the same rule applies independently to each run of cells between fixed cells (and the grid
  edges); fixed cells keep their index. `falls` contains `{from, to}` for every **non-empty** cell whose index
  changed, ordered by column ascending, then by `from` row descending (the lowest faller first), which is the
  natural stagger order for animation. Example, 2 cols × 3 rows, `0` empty: `[a,0, 0,b, c,0]` →
  cells `[0,0, a,0, c,b]`, falls `[{from:0,to:2},{from:3,to:5}]`.
- `collapseRows`: `rows` may be unsorted and may contain duplicates (deduplicated). A cell in surviving row
  `r` moves to row `r + k`, where `k` is the number of removed rows with index greater than `r`. The top
  `rows.length` rows become `empty`. `falls` lists moved cells that are not `=== empty`, ordered by `from`
  descending. Removing no rows returns a copy and no falls.

### 4.2 Packed boards (wire format, `PACK_FORMAT = 1`)

1. Each cell value `v` (integer, `0 ≤ v < 2^b`) is written as `b` bits, most significant bit first.
2. Cells are concatenated in index order into one bit stream; cell `i` occupies bits `i·b` to `i·b + b − 1`.
   Bit `p` lives in byte `p >> 3` at mask `0x80 >> (p & 7)`.
3. The stream is padded with zero bits to a whole number of bytes: `ceil(count · b / 8)` bytes.
4. Bytes are encoded with the base64url alphabet `A–Z a–z 0–9 - _` (RFC 4648 section 5), **without `=`
   padding**. Implement the codec by hand with a 64-entry table (no `btoa`, no binary strings).
5. Decoding checks the length first (`packedLength`), then every character, then extracts `count` values.
   Non-zero padding bits are ignored. An empty board is the empty string.

The format carries no header: the reader supplies `bitsPerCell` and `count`. A document that stores a packed
string therefore also stores (or implies by its collection) the grid size and a version field of its own.
Boards that need more than 8 bits per cell are stored as several layers (for example a 1-bit "urchin here"
layer and a 2-bit "cover state" layer).

Pinned vectors:

| cells | bits | packed |
|---|---|---|
| `[1,0,1,1,0,0,0,1]` | 1 | `sQ` |
| `[3,0,2,1]` | 2 | `yQ` |
| `[5,2,7]` | 3 | `q4A` |
| `[9,0,15,6,1]` | 4 | `kPYQ` |
| `[17,3,30]` | 5 | `iPw` |
| `[63,0,33,12]` | 6 | `_AhM` |
| `[127,1,64]` | 7 | `_gYA` |
| `[255,0,62]` | 8 | `_wA-` |
| `[]` | any | `` (empty) |

Sizes to expect: 8×14 at 4 bits = 75 characters · 10×12 at 2 bits = 40 · 7×9 at 3 bits = 32 ·
9×9 at 4 bits = 55 · 12×12 at 1 bit = 24 · 7×8 at 6 bits = 56. All are far below the 64 KB document limit
and the 16 KB channel limit, and the alphabet is also legal inside document ids.

### 4.3 Driftwood shapes

Normal form: cells are `[col, row]` integers, translated so the smallest col and the smallest row are 0,
sorted by row then col, frozen. `shapeSize` is `{ w: maxCol + 1, h: maxRow + 1 }`.

Library (21 shapes; `#` filled, rows top to bottom; the "turns" column is the number of distinct rotations):

| id | name | cells | size | picture | turns | default tone |
|---|---|---|---|---|---|---|
| `pearl` | Pearl | `0,0` | 1×1 | `#` | 1 | pearl |
| `stub` | Stub | `0,0 1,0` | 2×1 | `##` | 2 | drift |
| `twig` | Twig | `0,0 1,0 2,0` | 3×1 | `###` | 2 | pale |
| `elbow` | Elbow | `0,0 0,1 1,1` | 2×2 | `#.` / `##` | 4 | moss |
| `plank` | Plank | `0,0 1,0 2,0 3,0` | 4×1 | `####` | 2 | honey |
| `crate` | Crate | `0,0 1,0 0,1 1,1` | 2×2 | `##` / `##` | 1 | russet |
| `tee` | Tee | `0,0 1,0 2,0 1,1` | 3×2 | `###` / `.#.` | 4 | drift |
| `hook` | Hook | `0,0 0,1 0,2 1,2` | 2×3 | `#.` / `#.` / `##` | 4 | honey |
| `crook` | Crook | `1,0 1,1 0,2 1,2` | 2×3 | `.#` / `.#` / `##` | 4 | pale |
| `zig` | Zig | `1,0 2,0 0,1 1,1` | 3×2 | `.##` / `##.` | 2 | moss |
| `zag` | Zag | `0,0 1,0 1,1 2,1` | 3×2 | `##.` / `.##` | 2 | tar |
| `spar` | Spar | `0,0 1,0 2,0 3,0 4,0` | 5×1 | `#####` | 2 | honey |
| `brace` | Brace | `0,0 0,1 0,2 1,2 2,2` | 3×3 | `#..` / `#..` / `###` | 4 | russet |
| `capstan` | Capstan | `1,0 0,1 1,1 2,1 1,2` | 3×3 | `.#.` / `###` / `.#.` | 1 | tar |
| `keg` | Keg | `0,0 1,0 0,1 1,1 0,2` | 2×3 | `##` / `##` / `#.` | 4 | russet |
| `cask` | Cask | `0,0 1,0 0,1 1,1 1,2` | 2×3 | `##` / `##` / `.#` | 4 | drift |
| `cradle` | Cradle | `0,0 2,0 0,1 1,1 2,1` | 3×2 | `#.#` / `###` | 4 | pale |
| `mallet` | Mallet | `0,0 1,0 2,0 1,1 1,2` | 3×3 | `###` / `.#.` / `.#.` | 4 | moss |
| `oar` | Oar | `0,0 0,1 0,2 0,3 1,3` | 2×4 | `#.` / `#.` / `#.` / `##` | 4 | honey |
| `rudder` | Rudder | `1,0 1,1 1,2 0,3 1,3` | 2×4 | `.#` / `.#` / `.#` / `##` | 4 | pale |
| `steps` | Steps | `0,0 0,1 1,1 1,2 2,2` | 3×3 | `#..` / `##.` / `.##` | 4 | tar |

Mirror pairs (`hook`/`crook`, `zig`/`zag`, `keg`/`cask`, `oar`/`rudder`) are separate ids because pieces can be
rotated but never flipped. `SHAPE_SETS.stacker` = twig, elbow, plank, crate, tee, hook, crook, zig, zag (in
that order); `upToFour` = pearl, stub + the stacker nine; `fives` = spar … steps in table order; `all` = table
order. The shapes are plain polyominoes (mathematical objects); the names and tones are ours.

Working with a game's own piece table. A game may keep its piece list as rules data in its own folder, with
its own ids, spawn orientations and coordinate convention (the stacker spec does, with a `y`-up box and some
different piece names). The kit is then the source of geometry and art, not of ids: such a game matches its
pieces to the library **by footprint** with `findLibraryShape`, after converting its cells to the kit's
convention (`row = boxHeight − 1 − y` for a `y`-up table; skipping that flip turns a `hook` into a `crook`).
`findLibraryShape` normalises the cells, then compares their `shapeKey` with every distinct rotation of every
library shape in table order and returns the first match with the smallest `turns`. Every one- to four-cell
polyomino and the ten five-cell shapes above are found; anything else returns `null`.

Rotation: one clockwise quarter turn maps `[c, r]` to `[h − 1 − r, c]`, where `h` is the height before the
turn; the result is re-normalised (translate, sort). `quarterTurns` is reduced with `((q % 4) + 4) % 4`.
`turns` on the result is `(shape.turns + q) mod 4`. Pinned vector, `hook`: turn 0 `0,0 0,1 0,2 1,2` · turn 1
`0,0 1,0 2,0 0,1` · turn 2 `0,0 1,0 1,1 1,2` · turn 3 `2,0 0,1 1,1 2,1`. Four turns return the original cell set.

`distinctRotations` walks turns 0 to 3 from the given shape and keeps those with a new `shapeKey`.
`rotationShift(before, after)` = `{ dc: floor((wB − wA) / 2), dr: floor((hB − hA) / 2) }` with `B` = before and
`A` = after (`Math.floor`, so `plank` 4×1 → 1×4 gives `{ dc: 1, dr: -2 }`). The kit has no pivots and no wall
kicks; a stacker owns its own kick rules on top of `fitsAt`.

`fitsAt` is false as soon as one cell is out of bounds or `isFree(index)` is false; `isFree` is never called
with an out-of-bounds index. `findPlacements` scans `turns` in `distinctRotations` order (only the given
orientation when `allowRotation` is false), then `row` from 0 to `rows − h`, then `col` from 0 to `cols − w`,
and stops at `limit` (default: no limit). `anyPlacement` is `findPlacements(…, 1).length > 0`.
Worst case on a 7×9 deck with a 5-cell shape: 4 × 63 × 5 = 1,260 predicate calls; no caching needed.

### 4.4 Fair bag

A bag deals **cycles**. One cycle is every entry of `items` exactly once (an item listed twice appears twice
per cycle), in a shuffled order. Cycles follow each other without end.

Shuffle (exact, so both phones agree): start with positions `[0, 1, …, n − 1]`; for `i` from `n − 1` down to
`1`: `j = min(i, floor(rng.next() * (i + 1)))`, swap positions `i` and `j`. The cycle's draw order is the
resulting array from index 0 upward. Each cycle consumes exactly `n − 1` values from `rng` (zero when `n = 1`),
and cycles are generated strictly in order, on demand, so **peeking never changes what will be drawn**.
Pinned vector: `n = 7` with `rng.next()` returning `0.10, 0.75, 0.50, 0.99, 0.01, 0.33` gives the position
order `1, 5, 6, 3, 2, 4, 0`.

- `next()` returns the item at draw position `drawn`, then increments `drawn`.
- `peek(count)` returns the items at positions `drawn … drawn + count − 1` (generating further cycles if
  needed); `count ≤ 0` gives `[]`.
- `remaining()` returns the undrawn items of cycle `floor(drawn / n)`, listed in the original `items` order.
  Immediately after the last item of a cycle is drawn it therefore shows a full fresh pile.
- `makeBag(items, rng, { skip })` is equivalent to creating the bag and calling `next()` `skip` times. The
  `rng` passed in must be a **fresh** stream in its initial state (for example `rng(seed).fork('pieces')`
  created for this bag alone); the bag owns it from then on. Restoring from `{seed, drawn}` is the supported
  way to resume a bag on another phone or after a reload: O(drawn), fine up to tens of thousands of draws.
- `items` is copied at creation. An empty `items` throws `RangeError`. Cycles already fully drawn are discarded.
- The bag is never "smart": it does not look at the board. A game that wants a guarantee such as "at least
  one tray piece fits" implements it in its own rules with `anyPlacement`, and says so in its how-to.

### 4.5 Layout and touch

`fitBoard` defaults: `pad = 8`, `maxCell = 56`, `minCell = 12`, `hex = false`, `align = 'center'`.

Square: `cell = clamp(floor(min((area.w − 2·pad) / cols, (area.h − 2·pad) / rows)), minCell, maxCell)`;
`w = cols · cell`, `h = rows · cell`, `rowPitch = cell`.

Hex: `cell = floor(min((area.w − 2·pad) / (cols + 0.5), (area.h − 2·pad) / (1 + (rows − 1) · 0.866)))`,
clamped the same way, then made even (`cell −= cell % 2`) so the half-cell shift is a whole pixel;
`rowPitch = round(cell · 0.866)`; `w = cols · cell + cell / 2`; `h = cell + (rows − 1) · rowPitch`. If `h`
exceeds `area.h − 2·pad`, subtract 2 from `cell` and recompute (at most twice).

Position: `x = round((area.w − w) / 2)`; `y = round((area.h − h) / 2)` for `center`, `pad` for `top`,
`area.h − pad − h` for `bottom`. If the board cannot fit even at `minCell`, the layout is still returned at
`minCell` (it overflows; the caller decides whether to scroll or zoom). Examples: 8×14 in 390×600 →
`cell 41, w 328, h 574, x 31, y 13`. Hex 9×10 in 390×520 → `cell 38, rowPitch 33, w 361, h 335, x 15, y 93`.

- `cellRect(col, row)` = `{ x: layout.x + col·cell, y: layout.y + row·rowPitch, w: cell, h: cell }`.
- `cellCenter(col, row)` = `{ x: layout.x + col·cell + cell/2 + (hex && row odd ? cell/2 : 0),
  y: layout.y + row·rowPitch + cell/2 }`.
- `cellAtPoint`: `col = floor((px − x) / cell)`, `row = floor((py − y) / cell)`; `null` unless in bounds.
  The right and bottom edges are exclusive.
- `hexCellAtPoint`: `r0 = round((py − y − cell/2) / rowPitch)`; for each row in `r0 − 1, r0, r0 + 1` that is in
  bounds, `col = round((px − x − cell/2 − (row odd ? cell/2 : 0)) / cell)`; keep in-bounds candidates; return
  the candidate whose centre is nearest to the point (ties: lowest row, then lowest col), or `null` when there
  is no candidate or the nearest centre is farther than `0.6 · cell`.
- `liftedAnchor`: with `{w, h} = shapeSize(shape)` and `lift = dragLift(pointerType)`:
  `col = round((px − w·cell/2 − layout.x) / cell)`, `row = round((py − lift − h·cell − layout.y) / cell)`.
  The feature draws the dragged shape at that snapped cell (ghost) and the free-floating piece with its box
  bottom edge `lift` above the finger.
- Layout output is device-local. Never store pixel values in documents or send them on a channel; send cells.

### 4.6 Sea tokens

Ten fixed tokens. Colour is never the only signal: each token has a unique glyph with a distinct silhouette.

| id | name | fill | shade | ink | glyph |
|---|---|---|---|---|---|
| `amber` | Amber | `#EF8C1A` | `#AF5B00` | `#2B2118` | drop |
| `teal` | Teal | `#0C9399` | `#005F64` | `#2B2118` | wave |
| `coral` | Coral | `#E94554` | `#A50A2A` | `#2B2118` | branch |
| `violet` | Violet | `#7B42CA` | `#4B0A89` | `#FFF8EC` | star |
| `moss` | Moss | `#568200` | `#2B4F00` | `#FFF8EC` | leaf |
| `pearl` | Pearl | `#F4F2EA` | `#BCBBB4` | `#2B2118` | ring |
| `cobalt` | Cobalt | `#244698` | `#02165C` | `#FFF8EC` | fish |
| `rose` | Rose | `#DB9ABE` | `#A06988` | `#2B2118` | fan |
| `slate` | Slate | `#383E44` | `#101419` | `#FFF8EC` | pebble |
| `sun` | Sun | `#FFCC00` | `#C39700` | `#2B2118` | sun |

The fills were tuned so that lightness, not only hue, separates them. Measured as the smallest pairwise
distance (OKLab Euclidean × 100) across normal vision and simulated protanopia, deuteranopia and tritanopia
(Machado 2009 matrices at full severity, applied in linear RGB), every pair of the ten is at least 9.0 apart.

`SEA_TOKEN_ORDER` = `amber, violet, teal, pearl, slate, sun, coral, cobalt, moss, rose`. `tokenSet(n)` is the
first `n` of that order (`n` clamped to 1..10, non-integers floored). Worst-pair distance of each prefix:
2 → 27.5 · 3, 4, 5 → 16.2 · 6 → 13.6 · 7 → 11.7 · 8 → 9.2 · 9 → 9.1 · 10 → 9.0. Games store token choices as
small integers (`tokenSet(n)[value]`), never as colours, so a packed board stays valid if a fill is retuned.
The colours are fixed game-piece colours and are the same in both app themes.

Styles (all occupy the full `size × size` box; the glyph is centred and scaled to 56% of `size`):

- **glass** — a tumbled-glass pebble: rounded square with corner radius 30% of `size`, inset 4% from the box;
  linear gradient from `fill` lightened 12% (top-left) to `fill` (centre) to `shade` (bottom-right); a soft
  white highlight crescent along the top-left edge at 30% alpha; a 1-device-pixel inner rim of `fill`
  lightened 25% at 60% alpha; glyph in `ink` at 90% alpha with a 1-pixel offset shadow of `shade` at 40%.
- **bubble** — a circle of diameter 92% of `size`: radial gradient from `fill` at 55% alpha (centre, offset
  15% up-left) to `fill` at 95% alpha (edge); a rim stroke of `shade`, width 5% of `size`; one specular
  ellipse (white, 55% alpha) at the upper left and a small secondary dot; glyph in `ink` at 85% alpha.
- **flat** — a circle of diameter 92% of `size` in solid `fill` with a `shade` stroke 4% wide and the glyph in
  `ink`. Used for icons, thumbnails, tiny sizes and the low-effects path.

`opts.glyph` defaults to `true` when the drawn size is at least 18 px and `false` below (a glyph smaller than
10 px is noise); passing it explicitly overrides. `opts.alpha` multiplies the context's `globalAlpha` for the
blit and restores it.

### 4.7 Rendering pipeline (applies to tokens, cells, frame, otter)

1. Every `draw*` function is a cached-sprite blit: `ctx.drawImage(sprite, x, y, size, size)`. Vector paths
   and gradients run only when a sprite is first created. `drawWater` is the one exception (it is animated and
   cheap: two polylines and a gradient fill).
2. Sprite resolution: read the context scale `s = hypot(a, b)` from `ctx.getTransform()`; device size
   `d = size · s`. The platform canvas already caps its pixel ratio at 2; the kit additionally clamps `d` to
   at most `2 · size` and at most 256. `d` is then rounded **up** to the next step of the ladder
   `16, 24, 32, 40, 48, 56, 64, 80, 96, 128, 192, 256`, so a scale tween creates at most one or two extra
   sprites. `tokenSprite(id, sizePx, style)` uses `d = sizePx · min(devicePixelRatio, 2)` and the same ladder.
3. Sprites are drawn into an `OffscreenCanvas` when available, otherwise a detached `<canvas>`.
4. Cache key: `kind | id | variant flags | ladder size | boardTheme()`. One shared LRU cache for the kit,
   capped at 200 sprites; an evicted canvas gets `width = height = 0` to release memory promptly. Otter
   sprites include the three colours and the frame in the key (two members × nine poses × two frames stays
   small). The board frame is cached per `(w, h, well, theme)`, at most four entries.
5. `boardTheme()` resolves `'night'` when the platform theme preference (`@/core/prefs` `PREF.theme`) is
   `'dark'`, or is `'system'` and `prefers-color-scheme: dark` matches; otherwise `'day'`. If the UI kit
   exposes a theme hook or resolver in `docs/api/ui.md`, use that instead. It is read at draw time, so a theme
   change simply starts filling new cache entries.
6. Positions are not rounded by the kit; callers that want crisp static boards pass integer coordinates
   (`fitBoard` returns integers).
7. Budget: creating one sprite under 2 ms on a mid-range phone; a frame of 112 plank cells plus 56 tokens
   under 2 ms once warm. Call `prewarmTokens` (and draw one of each cell you use to an offscreen context)
   during a game's loading step to avoid a first-frame hitch.

### 4.8 Plank cells

A plank cell is a rounded square (corner radius 16% of `size`) inset 1 px on every side so neighbouring cells
show a hairline seam. Bevel: 1.5 px top and left highlight (white at 28%), 1.5 px bottom and right shadow
(black at 22%). Each tone has its own grain mark, so tones differ by pattern as well as colour:

| tone | base | dark | grain mark (drawn in `dark` at 35% alpha unless noted) |
|---|---|---|---|
| `pale` | `#E9D2A6` | `#B99A63` | two straight horizontal lines at 35% and 65% height |
| `honey` | `#D9A441` | `#9E6F1C` | one shallow wavy line across the middle and a knot (small ring) at the right third |
| `russet` | `#B5623A` | `#7A3A1E` | three diagonal lines, lower-left to upper-right |
| `drift` | `#A9A39A` | `#6F6A62` | three short offset dashes (weathered), plus one pale fleck |
| `moss` | `#8A9A4B` | `#56652A` | two horizontal lines and three tuft dots in the lower-left corner |
| `tar` | `#4A3F3A` | `#2A2320` | a faint cross-hatch (4 lines, 25% alpha) and two rivet dots, top-left and bottom-right, lightened |
| `pearl` | `#F4EEE6` | `#C9BFD6` | not wood: a nacre disc (radial gradient cream → lilac → cream) with a thin ring; no bevel lines |

Variants: `ghost` (landing preview, drag shadow, "would fit here") draws the base at 22% alpha with a 2 px
border of the tone's outline colour for the theme (`GHOST_EDGES`: dark by day, light by night, solid) and no grain or bevel; that
outline reaches at least 3:1 on every well. `wet` (cells below a water line) multiplies the base toward
`#2A6E96` by 28%, darkens the grain to 50% alpha and adds a 1 px pale ripple line 20% below the top edge.
`ghost` and `wet` combine; `wet` tints the ghost's fill only. Plank faces are the same in both themes. A tone that would
sink into what it stands on gets a thin rim (4.5% of `size`, `PLANK_RIMS`): `pale` `#7A5A24` and `pearl` `#6A5A84` by day,
`tar` `#A3958D` and `russet` `#DD8A62` by night, at least 3:1 on the sand and deck wells and on both card surfaces.

### 4.9 Sand cells

Rounded square, radius 10%, inset 0.5 px. Day / night palettes:

| state | look | day | night |
|---|---|---|---|
| `covered` | raised dry sand: top-left highlight bevel, bottom-right shadow, three speckles whose positions depend on `variant` (four fixed arrangements) | fill `#E8D3A0`, shadow `#C2A76B`, speckle `#B8995A` | fill `#8C7B5A`, shadow `#5E5138`, speckle `#A8946A` |
| `open` | recessed wet floor: inner shadow along top and left (the inverse of the covered bevel), flat fill, no speckles | fill `#CDEBE6`, inner shadow `#8FC4BE` | fill `#1F4A52`, inner shadow `#12323A` |
| `marked` | the covered look plus a mark | mark colour `#C2413B` | mark colour `#F0705A` |

Marks (`opts.mark`, default `flag`): `flag` — a small driftwood stick (15% wide, 60% tall, colour `#7A5A36`)
with a triangular kelp pennant in the mark colour; `cross` — two rounded strokes forming an X drawn as grooves
(shadow colour, 12% of `size` thick), for "definitely empty" in picture logic; `dot` — a pressed dimple (a
circle at 22% of `size` with an inner shadow), for "maybe". Numbers, urchins and picture pixels are drawn by
the feature on top of an `open` cell. The three states differ by relief and by mark, not by hue alone.

### 4.10 Water band

`drawWater(ctx, rect, timeMs)` fills `rect` with a vertical gradient (day `#6FC3CF` → `#2E8FA3`; night
`#1E5C6B` → `#0F3A47`) whose top edge is a travelling wave: `y(x) = rect.y + A + A · sin(2π · (x / 64 +
t / 4000))`, with `A = min(4, rect.h · 0.15)`, sampled every 8 px. A second, paler crest line (white at 35%,
1.5 px) uses wavelength 40 px and period −2800 ms (moving the other way). Three short glint dashes (white at
25%) drift along the upper third at 12 px/s, wrapping. The band is clipped to `rect` (plus `2A` above the top
edge for the crest). The gradient is made once per context and theme, not once per call. Under calm effects the function ignores `timeMs` and draws the `t = 0` frame.
`Math.sin` is allowed here because nothing in this function feeds game logic.

### 4.11 Board frame

`drawBoardFrame(ctx, layout, opts)` draws, behind the cells: a soft drop shadow, a driftwood border 6 px wide
around the cell area (rounded outer radius 14 px; colours `#B99A63` / `#8C6E40` day, `#6B5636` / `#4A3A22`
night; a rope knot — a small two-tone disc — at each corner), and the **well** fill inside it: `sand`
(`#F3E6C4` day, `#3A3526` night), `water` (the water gradient of 4.10, static) or `deck` (`#D8BF8C` day,
`#4E4230` night, with faint plank seams every `cell`). The frame extends 10 px outside the layout on every
side; callers leave that margin (the default `pad = 8` of `fitBoard` plus the shell's padding covers it; use
`pad: 12` when the board touches the screen edge). Square layouts only in v1; for a hex layout the frame is
drawn around the layout's bounding box.

### 4.12 Arcade otter sprite

A flat, friendly, code-drawn otter in a 100 × 100 design box (origin at the centre), scaled to `size`. It is
intentionally simpler than the Cove's otter art and takes only colours from the member's look. Parts:

- body: capsule 56 × 26, colour `body`; belly patch: capsule 40 × 14, colour `belly` (default: `body` mixed
  45% toward `#FFF3DC`); head: circle radius 15 overlapping the body by 6; ears: circles radius 4 (ear inner
  dot in `belly`); muzzle: ellipse 12 × 9 in `belly`; nose: rounded triangle 4 wide, `#3A2A22`; eyes: dots
  radius 2.2 `#2B2118` with a 0.8 white glint; three whisker dots radius 0.8 each side.
- arms: capsules 14 × 6 (the far arm 12% darker); feet: flipper ovals 10 × 6; tail: tapered paddle 34 long,
  12 wide at the base, 6 at the tip.
- scarf: a band 6 wide around the neck with a triangular tail 8 long, colour `accent`. The scarf is what makes
  two otters with similar fur tell apart; it is always drawn.
- rim: every silhouette part gets a 1.5-unit outline of `body` darkened 30%, so the otter reads on both water
  palettes.

Three views: **side** (facing right; one eye, one ear), **back-float** (lying horizontally, head at the left,
belly up, seen from above; both eyes and ears; feet and tail at the right), **front** (upright from the waist,
rising out of a pale water ripple ellipse at the bottom of the box; both eyes and ears).

| pose | view | description | frames |
|---|---|---|---|
| `float` | back-float | relaxed, paws folded on the chest, small smile; the belly patch scales by `1 + 0.06 · breath` | 1 |
| `sleep` | back-float | as `float` with closed-eye arcs and a small "z" bubble above the head; honours `breath` | 1 |
| `bat` | back-float | stretched long: arms reaching past the head, feet pointed, determined brow; fills 96% of the box width | 1 |
| `swim` | side | body level with a slight arch, arms forward; frame 1 swaps arm to back-stroke and tail down 15° | 2 |
| `dive` | side | body pitched nose-down 35°, arms tucked, tail up, two small bubbles behind | 1 |
| `leap` | side | body pitched nose-up 35°, arms forward, three water drops below the tail | 1 |
| `aim` | front | both paws raised to chin height holding a shell cup, eyes focused (flat upper lids), ears forward | 1 |
| `cheer` | front | both arms straight up, happy-arc eyes, open smile, two sparkle marks | 2 (arms ±8°) |
| `ouch` | front | paws on top of the head, eyes squeezed shut (`> <`), wobbly mouth, one small star | 1 |

`flip` mirrors horizontally about the centre. `rotation` (radians) rotates about the centre after the flip;
features use it for arcs between `dive` and `leap`. `frame` picks the animation frame (ignored for one-frame
poses). `breath` is 0..1 (default 0). The sprite is cached unrotated and unflipped; flip and rotation are
applied with the context transform at blit time. The otter has no hit box: features define their own collision
shapes (suggested swimmer: a circle of radius `0.22 · size` at the centre).

`BOT_OTTER_COLORS` = `{ body: '#8A8F98', belly: '#D9DCE0', accent: '#F7D94C' }` (a grey helper otter with a
yellow scarf, clearly neither partner).

### 4.13 Juice presets

- **Cascade ladder.** `chainSemitone(step)`: `s = clamp(floor(step), 0, 9)`; result `12 · floor(s / 5) +
  [0, 2, 4, 7, 9][s % 5]` → `0, 2, 4, 7, 9, 12, 14, 16, 19, 21`. `chainFrequency(step)` reads the table
  `523.25, 587.33, 659.25, 783.99, 880.00, 1046.50, 1174.66, 1318.51, 1567.98, 1760.00` Hz (C5 pentatonic over
  two octaves). Steps above 9 hold the top note.
- **`playChainPop(step)`.** Plays `sfx.tone(chainFrequency(step), 0.09)` (bind the options — waveform, volume —
  to `docs/api/fx.md`; target a soft sine or triangle blip at about 50% volume) and `haptics.light()` for
  steps 0–2 or `haptics.medium()` from step 3. Leading-edge throttle: a call within 60 ms of the previous
  played pop is dropped. For steps of 10 and above it adds a second tone one octave up at half volume, 30 ms
  later. Under calm effects: the step is capped at 4, volume is 60% of normal, and the haptic is always
  `light`. Sound and haptic preferences are enforced by the platform; the kit never touches WebAudio directly.
- **Shake.** `shakeSpec`: `small` `{ ms: 120, px: 3 }`, `medium` `{ ms: 200, px: 6 }`, `big`
  `{ ms: 320, px: 10 }`; `null` whenever `isCalmEffects()`. `shakeOffset(spec, t)`: for `t ≥ spec.ms` returns
  zeros; otherwise `k = 1 − t / spec.ms`, `amp = spec.px · k · k`, `dx = amp · sin(t · 0.11)`,
  `dy = amp · cos(t · 0.13) · 0.6`. Features translate the playfield (never the HUD) by the offset and must
  not let it affect input mapping or logic. Suggested use: small for a row clear, medium for a multi-row
  clear or special, big for a once-per-run moment only.
- **Calm effects** = platform reduced motion (`useReducedMotion()` from `@/core/fx`; for the non-hook read,
  `PREF.reducedMotion` or `prefers-reduced-motion: reduce`) **or** the device preference `arcade.calmEffects`
  (boolean, default `false`). Effects inside the kit: no shake, still water, `ScorePop` fades without
  travelling, softer and lower pops, `otterFrame` returns 0, `particleBudget` halves.
- **`ScorePop`.** Starts centred on `(x, y)`; rises 36 px while fading out over 700 ms (ease-out); the first
  120 ms scale from 0.7 to `1 + 0.08 · min(chain, 6)` and settle to 1. Text: display font, bold, 18 px, plus
  `2 px · min(chain, 6)`; with `chain ≥ 2` a small pill "×N" follows the value. Colours come from semantic
  tokens (`text-ink`, `text-good`, `text-pearl`) with a `surface` halo for legibility. Under calm effects:
  no rise and no scale, a 500 ms fade only. `pointer-events: none`.
- **`PackedBoardPreview`.** Canvas width `width` CSS px (default 96), `cell = floor(width / cols)` (minimum 2),
  height `rows · cell`; pixel ratio capped at 2. Background: the `sand` well colour at 60% alpha with a 2 px
  rounded border. Each non-null value draws a flat rectangle inset 0.5 px: a CSS colour as given, `{ token }`
  as that token's `fill`, `{ plank }` as that tone's `base`. Values beyond the palette draw as empty. Draws
  once per prop change (no loop). Square grids only in v1.

---

## 5. Data model

### 5.1 What the kit stores

**Nothing synced.** The kit owns no collection, writes no document, opens no channel and uses no private or
sealed document. It never calls `db`, `channel`, `rewards`, `notify`, `activity` or `stats`.

Device-local only:

| Key | Where | Type | Meaning |
|---|---|---|---|
| `arcade.calmEffects` | `@/core/prefs` (`getPref` / `setPref` / `usePref`) | boolean, default `false` | This phone's calm-effects switch. Shared contract: `arcade-kit` may read or write the same key through `@/core/prefs` without importing this kit. |
| sprite cache | memory | — | Dropped on reload; rebuilt on demand. |

### 5.2 Formats the kit defines (stored by its consumers)

- **Packed board string** — section 4.2, `PACK_FORMAT = 1`. Stable forever.
- **Bag position** — the pair `{ seed, drawn }` (plus the game's `rulesVersion`); the item list comes from the
  game's rules, not from the document.
- **Shape reference** — `{ shape: ShapeId, turns: 0..3 }`; cell lists are never stored.
- **Token reference** — an integer index into `tokenSet(n)` for the game's `n`, or a `SeaTokenId` string.

### 5.3 Recipes for consumers (illustrative; each feature spec owns its real shapes)

```ts
// (a) Shared board, alternating turns — ONE small document, every move a compare-and-set write.
interface SharedBoardDoc {
  v: 1; rulesVersion: number; seed: number;
  cells: string;                 // packCells(cells, bits)
  drawn: number;                 // bag position; both phones rebuild the pile with makeBag(..., { skip: drawn })
  turn: MemberId; moves: number;
}
// write:  db.set(coll, id, next, { ifRev: doc.rev })  → on ConflictError re-read, re-validate, tell the player.
// offline: compare-and-set needs the server; keep the move pending locally and show "saves when you are back
// online" rather than applying it optimistically.

// (b) Live mini-view — ephemeral channel traffic, about 3 Hz, never stored.
type MiniViewMsg = { t: 'view'; cells: string /* packCells(view, 4) */; score: number };

// (c) Live cursor — send the cell, not the pixel.
type CursorMsg = { t: 'cursor'; cell: number | null };

// (d) A secret layout (gift puzzle solution, hidden simultaneous plan).
// db.set(coll, id, { v: 1, cols, rows, solution: packCells(bits01, 1) }, { private: true })   // or { sealed: key }
```

A board must never be stored as one document per cell or as a JSON array of objects; one packed string per
layer keeps a whole game under a few hundred bytes.

---

## 6. Content needed

All content is art and tables drawn or written by the builder; nothing is copied from elsewhere.

1. **Shape library** — complete in section 4.3 (21 shapes). The builder transcribes the table exactly.
2. **Token table** — complete in section 4.6 (10 tokens). Do not change a fill without re-running the
   distinguishability test (section 11).
3. **Glyph paths** — ten single-colour fill paths in a 100 × 100 box, centred on (50, 50), fitting inside a
   circle of radius 37, with no stroke dependence and no detail thinner than 7 units (they must read at an
   11 px glyph). Silhouettes must stay mutually distinct in outline, not only in interior detail. Starting
   paths and construction rules (the builder may refine curves but keeps each silhouette idea):

   | glyph | starting path or construction |
   |---|---|
   | drop | `M50 12 C50 12 22 44 22 60 A28 28 0 0 0 78 60 C78 44 50 12 50 12 Z` |
   | ring | `M50 16 A34 34 0 1 1 50 84 A34 34 0 1 1 50 16 Z M50 34 A16 16 0 1 0 50 66 A16 16 0 1 0 50 34 Z` |
   | pebble | `M50 14 Q54 14 57 18 L83 46 Q86 50 83 54 L57 82 Q54 86 50 86 Q46 86 43 82 L17 54 Q14 50 17 46 L43 18 Q46 14 50 14 Z` |
   | leaf | `M28 78 Q30 34 72 22 Q70 66 28 78 Z` |
   | fish | `M20 50 A24 15 0 1 1 68 50 A24 15 0 1 1 20 50 Z M64 50 L86 32 L86 68 Z` |
   | fan | `M50 84 L16 44 A36 36 0 0 1 84 44 Z` |
   | star | five points, first point up, outer radius 36, inner radius 17, corners rounded by 3 |
   | sun | a disc of radius 15 plus eight triangular rays every 45°, base 9 wide at radius 21, tip at radius 36 |
   | wave | two stacked bands, each 60 wide and 9 thick, one full sine period of amplitude 8, centred at y = 40 and y = 60 |
   | branch | a Y: trunk 9 wide from (50, 86) to (50, 52), arms to (30, 22) and (70, 22), a short twig to (74, 48); all ends rounded |

4. **Plank tones** (7), **sand states** (3 × 2 themes, 3 marks, 4 speckle variants), **water**, **frame** —
   specified in sections 4.8 to 4.11.
5. **Otter pose sheet** — nine poses (eleven frames) per section 4.12.
6. **Copy** — the kit's only player-facing strings:
   - Calm effects row title: "Calm effects"; description: "No shake, softer pops, still water."
   - Token labels: "Amber drop", "Violet star", "Teal wave", "Pearl ring", "Slate pebble", "Sun", "Coral
     branch", "Cobalt fish", "Moss leaf", "Rose fan" (the `sun` token's label is just "Sun").
   - Shape names as in the table (used as `ShapeIcon` labels): "Twig", "Elbow", "Plank", "Crate" …

---

## 7. Rewards, notifications, activity-feed moments, stats

None. The kit grants no Shells or Pearls, sends no notifications, posts nothing to the activity feed and
records no stats. `ScorePop` is a visual flourish and has no connection to the wallet. Features use
`PackedBoardPreview`, `SeaTokenIcon` and `ShapeIcon` inside their own result cards and feed posts; those
posts belong to the feature (through `arcade-kit`), and a preview must only ever be given state the partner
is allowed to see.

---

## 8. Juice and delight

- **Materials you want to touch.** Sea glass has a frosted rim and a soft crescent highlight; bubbles have a
  specular dot and a see-through centre; planks have per-tone grain, a knot here, a rivet there; sand has
  speckles that differ from cell to cell (`variant`), so a field of covered cells does not look stamped.
- **Wet wood.** Cells under a water line darken and pick up a ripple; a rising tide visibly soaks the stack.
- **The climbing pop.** Each cascade step is one note higher on a pentatonic ladder that cannot sound wrong;
  past the top it gains a sparkle octave. Every pop has a visual twin (the `ScorePop` and the feature's clear
  animation), so play is complete with sound off.
- **Score pops that swell with the chain.** Bigger and bolder up to a ×6 chain, then steady.
- **Shake with manners.** Three sizes, quadratic decay, playfield only, never under calm effects.
- **Otter cameos in the canvas.** The swimmer paddles on a two-frame cycle, pitches into `dive` and `leap`,
  flinches with a tiny star on `ouch`, throws both arms up on `cheer`, and breathes slowly on `float` and
  `sleep` (features drive `breath` with a 4-second rise and fall, the same pace as a calm breath). Each otter
  wears its member's colour as a scarf.
- **Honest piles.** `ShapeIcon` thumbnails dim as shapes leave the pile and all brighten together when the
  pile refills — a small moment that makes the fairness visible.
- **Still water for calm phones.** With calm effects on, everything remains readable and pretty; it just holds
  still.

---

## 9. Accessibility and settings

- **Colour is never alone.** Every sea token carries a unique glyph; plank tones carry distinct grain marks;
  sand states differ by relief and mark. `tokenSet(n)` gives the safest `n` for any game that needs "colours".
- **Verified palette.** The ten fills keep a worst-pair distance of 9.0 or more under simulated protanopia,
  deuteranopia and tritanopia, and far more for the small sets most games use; a unit test guards it.
- **Glyph contrast.** Each `ink` has a contrast ratio of at least 4:1 against its `fill` (lowest: coral 4.08,
  teal 4.24, moss 4.33). The ink is whichever of cream `#FFF8EC` or dark brown `#2B2118` contrasts more.
- **Labels.** `SeaTokenIcon`, `ShapeIcon` and `PackedBoardPreview` render with `role="img"` and an
  `aria-label` (`PackedBoardPreview` requires `label`). `ScorePop` is `aria-hidden`; scores are announced by
  the shell's HUD. Canvas art is not accessible by itself: features expose state through DOM (HUD, live
  regions, button alternatives), which is outside this kit.
- **Calm effects** (the kit's one setting, per phone, not synced): a `Switch` row labelled as in section 6.
  It is also on automatically whenever the platform's reduced-motion setting or the system preference is on;
  in that case the row shows as on and disabled with the hint "On because reduced motion is on".
- **Sound and haptics** always go through the platform (`sfx`, `haptics`), so the app-wide switches apply.
  Haptics never carry information.
- **Touch.** `MIN_TOUCH_CELL = 32` is the floor for directly tappable cells; `fitBoard` reports the real cell
  size so a feature can switch to zoom, a magnifier or a cursor mode below it. Dragged pieces sit
  `DRAG_LIFT_PX` above the finger so they are not hidden; the lift is 0 for a mouse.
- **Themes.** Board wells, sand and water have day and night palettes; tokens and planks are fixed and were
  chosen to read on both. DOM components use semantic tokens only.
- **Left-handed play** needs nothing from the kit: `fitBoard` centres horizontally and features mirror their
  own controls.

---

## 10. Acceptance checklist

1. `node scripts/check.mjs arcade-board-kit` is clean: no type errors in the kit's files, all its unit tests pass.
2. Importing `@/kits/arcade-board-kit` in a Node (non-DOM) vitest file works and the pure functions run; no
   module reads `window`, `document` or a canvas at import time.
3. `packCells` / `unpackCells` round-trip random boards of 0, 1, 7, 8, 9, 63, 64, 112 and 4,096 cells at every
   width from 1 to 8, and reproduce all nine pinned vectors of section 4.2 exactly; out-of-range values, bad
   characters and wrong lengths throw `PackError`; `tryUnpackCells` returns `null` for the same inputs.
4. Neighbour functions return exactly the pinned vectors of section 4.1, and `neighborTable` agrees with the
   direct functions for every cell of a 9×10 grid.
5. `floodFill` returns the correct region and order for single and multiple starts, with 4-, 8- and hex
   neighbours, and `[]` when no start passes; it handles a 64×64 fully passable grid without recursion errors.
6. `compactDown` reproduces the example of section 4.1, respects `fixed` cells, preserves the multiset of
   cells per column and reports falls only for moved non-empty cells; `collapseRows` handles zero, one,
   adjacent and non-adjacent rows.
7. The shape library matches the table in section 4.3 cell for cell; every shape is normalised and
   4-connected; rotating any shape four times returns its original key; the distinct-rotation counts match
   the table; the `hook` rotation vector matches.
8. `fitsAt` is correct at all four edges and corners for every library shape, never calls `isFree` out of
   bounds, and `anyPlacement` agrees with a brute-force check on 200 random 7×9 boards (with and without
   rotation).
9. A bag deals each item exactly once per cycle over 50 cycles for item lists of length 1, 7, 9 and 18 (with
   duplicates); the pinned shuffle vector matches; two bags from the same seed produce identical sequences;
   calling `peek` any number of times does not change the sequence; `makeBag(…, { skip: k })` equals a fresh
   bag after `k` draws for k = 0, 1, n − 1, n, n + 1 and 1,000; `remaining()` is in original order and shows a
   full pile right after a cycle ends.
10. `fitBoard` reproduces both worked examples of section 4.5; every in-bounds cell centre maps back to its
    own cell through `cellAtPoint` (square) and `hexCellAtPoint` (hex); points outside return `null`.
11. `tokenSet(n)` returns the first `n` entries of `SEA_TOKEN_ORDER` for n = 1..10 (clamped outside), and the
    palette test confirms a worst-pair distance of at least 13 for sets up to six and at least 8.5 for all ten
    across the four vision models.
12. `chainSemitone` returns `0, 2, 4, 7, 9, 12, 14, 16, 19, 21` for steps 0..9 and 21 for any larger step;
    negative and fractional steps are floored and clamped. `playChainPop` plays at most one pop per 60 ms.
13. With calm effects on (or reduced motion on), `shakeSpec` returns `null` for every size, `otterFrame`
    returns 0, `particleBudget(9)` returns 5, `drawWater` draws the same frame for any `timeMs`, and `ScorePop`
    does not move.
14. In the gallery at 390 px wide, in both themes: all ten tokens in all three styles at 20, 32 and 48 px are
    crisp (no blur at pixel ratio 2 or 3) and every glyph is recognisable at 20 px; the seven plank tones are
    distinguishable in a greyscale screenshot by their grain marks; the three sand states and three marks are
    distinct; all nine otter poses read clearly at 48 px in two different colourings.
15. Drawing a full 8×14 board of plank cells plus a 7×8 board of tokens for 300 consecutive frames creates no
    new sprites after the first frame (cache size is stable) and the sprite cache never exceeds 200 entries.
16. `PackedBoardPreview` renders a known 7×9 board correctly, renders an empty board for a corrupt string
    without throwing, and exposes its `label`; `SeaTokenIcon` shows the same glyph as the canvas sprite.
17. **Two-phone scenario** (gallery probes, run by `e2e.play.mjs`): both phones open the gallery with the
    seed `20261225`. (a) Each prints the first 30 draws of a stacker bag and the packed string of a fixed 8×14
    test board; the two printouts are identical. (b) Phone A switches calm effects on: A's "shake" probe shows
    "calm — no shake" and its water band is still, while phone B still shows `medium: 200 ms / 6 px` and
    moving water. (c) Phone A reloads: calm effects is still on for A and still off for B. (d) Both phones
    draw both members' otters; member 1's otter has the same fur and scarf colours on both phones.
18. With the network disconnected, every probe in the gallery still works (the kit makes no requests).
19. The kit writes no documents and sends no channel messages (verified by listing collections after the
    two-phone run: nothing under `arcade-board-kit.*`).
20. `README.md` documents every export with one example each, lists deviations from this spec, and the kit
    contains no `TODO`, no stub that returns fake values, and no raw `Math.random` or `Date.now` call.

---

## 11. Build notes

**Size.** M at the upper end: about 1,500 lines of source plus about 450 lines of tests. No runtime data files.

| File | Contents | Lines (about) |
|---|---|---|
| `index.tsx` | re-exports only (the single public entry) | 40 |
| `grid.ts` | index maths, neighbours and tables, flood fill, full lines, `compactDown`, `collapseRows` | 190 |
| `pack.ts` | base64url bit packer, `PackError`, `packedLength` | 90 |
| `shapes.ts` | library table, `makeShape`, rotation and memo, sizes, fit and placement search, sets, tones | 200 |
| `bag.ts` | `RngLike`, `makeBag` | 70 |
| `layout.ts` | `fitBoard`, point-to-cell, rects and centres, drag lift | 120 |
| `palette.ts` | token table and order, plank, sand, water and frame colours, `tokenSet`, `tokenLabel`, colour mix helpers | 110 |
| `glyphs.ts` | the ten glyph paths (and the two small generators for star and sun) | 70 |
| `sprites.ts` | pixel-ratio rule, size ladder, LRU cache, theme resolution, `clearSpriteCache` | 90 |
| `drawTokens.ts` | three token styles, `drawToken`, `tokenSprite`, `prewarmTokens` | 120 |
| `drawCells.ts` | plank cells (tones, ghost, wet), sand cells (states, marks, variants) | 170 |
| `drawScene.ts` | water band, board frame | 100 |
| `drawOtter.ts` | parts, three views, nine poses, `otterColors`, `otterFrame` | 260 |
| `juice.ts` | ladder, `playChainPop`, shake, calm effects, `particleBudget` | 90 |
| `components/*.tsx` | `SeaTokenIcon`, `ScorePop` + `useScorePops`, `PackedBoardPreview`, `ShapeIcon`, `CalmEffectsRow` | 220 |
| `Gallery.tsx`, `gallery-mount.tsx` | developer art sheet and its probes; a self-mounting entry for browser checks | 150 |
| `*.test.ts`, `e2e.play.mjs`, `README.md` | tests, two-phone script, API reference | — |

**Pure-logic units that need unit tests** (Node environment, no DOM):

- `pack.test.ts` — round trips at every width 1..8 and the listed counts, pinned vectors, error cases, `packedLength`.
- `grid.test.ts` — index and coordinate inverses, pinned neighbour vectors, hex table against the odd-row
  rule, flood fill (single, multi-start, custom neighbours, blocked start), full rows and columns,
  `compactDown` (example, `fixed`, per-column multiset invariant), `collapseRows`.
- `shapes.test.ts` — library equals the table, normal form, connectivity, rotation ×4 identity, distinct
  rotation counts, `hook` vector, `rotationShift`, `fitsAt` at edges and corners, `shapeCellsAt` omission
  rule, `findPlacements` order, `anyPlacement` against brute force, `findLibraryShape` (every library shape
  at every turn and offset is found with the right id; a mirrored `hook` is reported as `crook`; a six-cell
  shape gives `null`).
- `bag.test.ts` — once per cycle, duplicates, pinned shuffle vector with a scripted `next()`, determinism for a
  seed with the platform `rng`, peek purity, `skip` equivalence, `remaining` order and refill moment, empty
  list throws.
- `layout.test.ts` — the two worked examples, clamping, alignment, centre → cell round trip for square and
  hex, outside points, `liftedAnchor` for touch and mouse.
- `palette.test.ts` — the distinguishability guard. It converts each fill to linear RGB, applies the identity
  and the three matrices below (rows; clamp to 0..1), converts to OKLab and takes the Euclidean distance × 100.
  Protanopia `[0.152286, 1.052583, −0.204868] [0.114503, 0.786281, 0.099216] [−0.003882, −0.048116, 1.051998]`;
  deuteranopia `[0.367322, 0.860646, −0.227968] [0.280085, 0.672501, 0.047413] [−0.011820, 0.042940, 0.968881]`;
  tritanopia `[1.255528, −0.076749, −0.178779] [−0.078411, 0.930809, 0.147602] [0.004733, 0.691367, 0.303900]`.
  It also checks each `ink`/`fill` contrast ratio ≥ 4.
- `juice.test.ts` — ladder values, frequency table, throttle with an injected clock, shake sizes, `shakeOffset`
  decay and end, calm behaviour with the preference set.

Drawing code is verified by eye: mount `<BoardKitGallery />`, take screenshots in both themes at 360 and
390 px wide, and read them. A kit has no route, so `e2e.play.mjs` loads `gallery-mount.tsx` into both pages
through the dev server (`await page.evaluate(() => import('/src/kits/arcade-board-kit/gallery-mount.tsx'))`),
which mounts the gallery in a full-screen overlay and reads `?seed=` style options from a global the script
sets. If `scripts/play.mjs` cannot target a kit id, run the same steps from a private Playwright script under
`.tmp/arcade-board-kit/` and say so in the README.

**Build order.**

1. `index.tsx` with every final type and signature of section 3, backed by the finished pure modules
   (`grid`, `pack`, `shapes`, `bag`, `layout`, `palette` tables, `juice` numbers). Publish this first: every
   arcade feature is blocked on these types, not on the art.
2. Must-have art: sprite cache, tokens in three styles, plank cells, sand cells, `SeaTokenIcon`, `ShapeIcon`,
   `ScorePop`, `CalmEffectsRow`, `playChainPop`.
3. Next: otter (swim, dive, leap, float, cheer first, because the priority-1 swimmer needs them; then sleep,
   ouch, aim, bat), water band, board frame, `PackedBoardPreview`.
4. Gallery, two-phone script, README.

**v1** — everything in sections 3 and 4: grid, packing, shapes and bag, layout, tokens (three styles), plank
and sand cells, juice presets, components, otter in nine poses, water band, square board frame, preview.
If time runs short, the documented cut is: `aim` and `bat` draw as `cheer` and `float` respectively (same
signature, noted in the README) and the frame's rope knots are omitted. Nothing in the pure modules may be cut.

**Later** — 384 and 512 px steps on the sprite ladder for the otter's `float` and `sleep` poses (Cairn draws it at
216 CSS px, so it looks slightly soft on dense screens); extra token styles (`ink` stamps, engraved shells); a hex-shaped board frame; hex support in
`PackedBoardPreview`; a self-describing packed header and run-length packing for sparse boards; weighted or
"drought-proof" bag variants; more otter frames (four-frame swim, blink); larger polyominoes and a mirror
helper; an adaptive quality tier that lowers sprite resolution on slow phones; number and urchin stamps for
sand cells.

**Risks and how to handle them.**

- *Platform names.* Settled: the kit is bound to the built platform. `RngLike` stays structural.
- *Determinism drift.* A well-meant refactor of the shuffle, the rotation rule or the bit order silently
  breaks every stored board and same-seed duel. The pinned vectors in the tests are the guard; never update a
  pinned vector to make a test pass.
- *Canvas memory on iOS.* Keep the LRU cap, zero evicted canvases, never cache per-frame sizes (the size
  ladder exists for this), and fall back from `OffscreenCanvas` to a detached canvas.
- *Blurry sprites.* Caused by reading the wrong scale; verify at pixel ratios 2 and 3 in the gallery
  (Playwright `deviceScaleFactor`).
- *Glyphs at small sizes.* The ten silhouettes must be told apart at 20 px tokens; check the gallery
  screenshot in greyscale and adjust paths, not colours.
- *Import safety.* A stray top-level `document.createElement` breaks every feature's Node tests. Acceptance
  item 2 exists for this; keep DOM access inside functions.
- *Scope creep.* The kit does not own stacker kicks, swap-match rules, bubble physics, sweeper numbers or
  any game's piece list. When a feature asks for one of those, the answer is a helper only if two or more
  games need it.

## 12. Changes

Made in the review, after the kit was built. No signature changed and the kit's code needs no change.

- The index also exports the types `BoardTheme`, `PreviewSwatch`, `SeaTokenIconProps`, `ScorePopProps`,
  `PackedBoardPreviewProps`, `ShapeIconProps` and `BoardKitGalleryProps`. The names in section 3 are unchanged.
- Drawing choices the build made, accepted: a light rim on dark otter
  fur; `bat` drawn as a stretched `float`; `breath` rounded to six steps, to keep the sprite cache small; a tinted
  underlay for bubble tokens.
- Ghost planks: the outline is solid and uses a colour per tone and theme (dark by day, light by night) that reaches
  at least 3:1 on every well. The fill stays at 22%. `wet` tints the fill only.
- Planks: a thin rim for `pale` and `pearl` by day and `tar` and `russet` by night (4.8). `drawWater` keeps its gradient.
- `ShapeIcon` without a `tone` takes it from `SHAPE_TONE`, or honey for a custom shape.
- **For features:** ask for `tokenSprite(…)` each time you draw. A canvas you keep may be emptied when the cache
  evicts it.
- `arcade.calmEffects` is one switch for this kit and `arcade-kit`: a device preference, not a synced setting.
