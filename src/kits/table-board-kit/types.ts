// Every exported type of the Board Kit (spec section 3). No run-time code here.
import type { ReactElement, ReactNode } from 'react';
import type { SfxName } from '@/core/fx';
import type { Comfort, Seat } from '@/kits/table-core-kit';

// ---- geometry ----------------------------------------------------------------------------------------------

/** Units: one grid cell is 100 units wide. Ids never change when a board is flipped. */
export type CellId = number;
export type CellShape = 'square' | 'circle' | 'hex' | 'pit' | 'store' | 'triangle';

export interface Cell {
  id: CellId;
  /** Centre, in units, for an unflipped board. */
  x: number;
  y: number;
  /** Radius a piece standing here is drawn at. */
  r: number;
  shape: CellShape;
  /** Short name: 'e4', 'house 3'. */
  label: string;
  /** Full hit box; default 2r × 2r. */
  w?: number;
  h?: number;
  /** Where a count numeral is drawn (pits and stores). */
  tag?: { x: number; y: number };
  /** The second colour of a checker pattern. */
  alt?: boolean;
}

export interface Geometry {
  kind: 'cells' | 'points' | 'hex' | 'graph' | 'pits' | 'track';
  /** The viewBox is 0 0 width height, edge to edge. */
  width: number;
  height: number;
  cells: Cell[];
  lines?: [number, number, number, number][];
  neighbours(id: CellId): CellId[];
  rows?: number;
  cols?: number;
  stars?: CellId[];
  coords?: boolean;
  /** How `flip` maps the drawing; default 'rotate' (by 180°). */
  flipMode?: 'rotate' | 'mirror-y';
  /** Owned edges (hex). */
  borders?: { side: Seat; points: [number, number][] }[];
}

// ---- tokens, marks, strokes --------------------------------------------------------------------------------

/** How a side is drawn. Shared by both phones, unlike theme and piece style. */
export type Tone = 'dark' | 'light';

export interface Token {
  /** Unique within one tokens array. */
  id: string;
  cell: CellId;
  side: Seat | 'neutral';
  /** 'disc' | 'stone' | 'checker' | 'pebbles' | 'K' 'Q' 'R' 'B' 'N' 'P' | anything for renderToken. */
  kind?: string;
  count?: number;
  crowned?: boolean;
  /** 0 = bottom, when several tokens share a cell. */
  stack?: number;
}

export type MarkKind =
  | 'legal' | 'capture' | 'selected' | 'last-from' | 'last-to' | 'ghost' | 'forced' | 'threat' | 'win' | 'hint' | 'hit' | 'miss';

export type Mark = {
  cell: CellId;
  side?: Seat;
  kind: MarkKind;
  /** What a ghost looks like. */
  token?: Partial<Token>;
};

/** A drawn line through cell centres. */
export interface Stroke {
  cells: CellId[];
  side?: Seat;
}

// ---- animation ---------------------------------------------------------------------------------------------

interface AnimBase {
  /** Start together with the current group, not after it. */
  with?: boolean;
  /** ms at 1×, from the group start (with) or from the end of the last group. */
  delay?: number;
  /** Silence or tune the step's sound. */
  sfx?: false | { name?: SfxName; pitch?: number; volume?: number };
}

export type BoardAnim = AnimBase &
  (
    | { t: 'place' | 'remove' | 'flip' | 'promote' | 'pulse'; token?: string; cell: CellId; side?: Seat; kind?: string }
    | { t: 'move' | 'drop' | 'hop'; token: string; from?: CellId; to: CellId; via?: CellId[]; side?: Seat; kind?: string }
    | { t: 'sow'; from: CellId; path: CellId[] }
    | { t: 'scoop'; from: CellId[]; to: CellId }
    | { t: 'line'; cells: CellId[]; side: Seat }
  );

export type PawLook = { fur: string; belly: string } | 'tide';

export interface RunOptions {
  /** Pause between groups, ms at 1×. Default 60. */
  gapMs?: number;
  /** Play sounds at 60 % volume. */
  quiet?: boolean;
  /** Who moves the pieces: an otter's colours, a small wave, or nobody (the viewer's own moves). */
  paw?: PawLook | null;
}

export interface BoardAnimator {
  /** Plays the steps after anything already queued. Never rejects, always resolves. */
  run(a: BoardAnim[], o?: RunOptions): Promise<void>;
  skip(): void;
  /** Live value; the component that owns the animator also re-renders when it changes. */
  readonly busy: boolean;
  /** Render once as `overlay` or beside <Board> in the same wrapper, unless you pass `anim` to the board. */
  layer: ReactNode;
  /** Drop the held last frame now. */
  release(): void;
}

// ---- components --------------------------------------------------------------------------------------------

export interface BoardProps {
  geometry: Geometry;
  tokens: Token[];
  marks?: Mark[];
  flip?: boolean;
  /** SVG centred on (0,0) in a 100-unit box; px = size of that box on screen. Return undefined for the kit's own art. */
  renderToken?(t: Token, px: number): ReactNode;
  onCell?(id: CellId): void;
  onDrag?(from: CellId, to: CellId): void;
  canDrag?(id: CellId): boolean;
  loupe?: boolean;
  /** Replaces the spoken "<cell>: <piece>"; mark suffixes ("last move") are still added. */
  describeCell?(id: CellId): string;
  /** HTML above the board; ignores touches unless a child opts in with pointer-events. */
  overlay?: ReactNode;
  anim?: BoardAnimator;
  strokes?: Stroke[];
  /** SVG in geometry units, between the ground and the marks. Not turned by `flip`: place parts at cellCenter(g, id, flip). */
  underlay?: ReactNode;
  /** Tone by seat; default ['dark', 'light']. */
  tones?: [Tone, Tone];
  /** Art for tokens without a kind. Default: stone on points and hex, pebbles in pits, else disc. */
  piece?: 'disc' | 'stone' | 'checker';
  /** Draw this side's tokens upside down (one-phone mode). */
  rotateSide?: Seat | null;
  onDragStart?(from: CellId): void;
  /** px of view height used by other parts of the View. Default 0. */
  reserve?: number;
  /** Accessible name of the board. Default 'Board'. */
  label?: string;
  /** Overrides the member's comfort (demos, gallery). */
  look?: { theme?: string; style?: string };
}

export interface PieceProps {
  side?: Seat;
  /** Wins over side; otherwise tones[side] of the surrounding board; 'dark' as last resort. */
  tone?: Tone;
  /** Given: a standalone <svg> of that many px. Absent: a bare <g> for renderToken. */
  size?: number;
  /** Default by size: simple under 30 px. */
  detail?: 'full' | 'simple';
  /** Accessible name; without it the art is aria-hidden. */
  title?: string;
}

/** 'h:r:c' above box (r,c), r 0..rows · 'v:r:c' left of box (r,c), c 0..cols */
export type EdgeId = string;

export interface EdgeGridProps {
  /** Boxes, not dots. */
  rows: number;
  cols: number;
  /** 'neutral': a border drawn at setup. */
  edges: Record<EdgeId, Seat | 'neutral'>;
  /** Row-major, length rows × cols. */
  boxes: (Seat | null)[];
  last?: EdgeId[];
  ghost?: EdgeId | null;
  onEdge?(edgeId: EdgeId): void;
  ghostSide?: Seat;
  tones?: [Tone, Tone];
  names?: [string, string];
  reserve?: number;
  label?: string;
  /** Default: the member's comfort. */
  speed?: Comfort['speed'];
  /** Once after each change of edges or boxes has finished drawing. */
  onSettled?(): void;
  look?: { theme?: string; style?: string };
}

// ---- looks -------------------------------------------------------------------------------------------------

export interface PieceInk { body: string; shade: string; edge: string }
export interface PieceStyle {
  id: string;
  name: string;
  blurb: string;
  dark: PieceInk;
  light: PieceInk;
  texture: 'frost' | 'speckle' | 'ridge';
}
export interface BoardTheme {
  id: string;
  name: string;
  blurb: string;
  ground: string;
  alt: string;
  well: string;
  line: string;
  mark: string;
  alert: string;
  wellMark: string;
  texture: 'planks' | 'chart' | 'ripples';
}
/** Matches the shell's ComfortLook shape. */
export interface BoardLook {
  key: 'pieceStyle' | 'boardTheme';
  label: string;
  options: { id: string; label: string; swatch: () => ReactElement }[];
}
