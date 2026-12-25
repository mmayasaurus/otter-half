// Canvas Kit — the contract. Every public type of the kit lives here; index.ts re-exports them.
import type { Ref } from 'react';

/** One continuous touch. `pts` holds x, y, dt triples: x and y are integers 0..1023 (0,0 = top left of the page;
 *  1023 = right edge / bottom edge), dt is integer ms since the previous point of this stroke (first dt is 0). */
export interface Stroke {
  /** palette index 0..7 */
  color: number;
  /** width index 0..2 */
  width: number;
  /** present and true for eraser strokes only */
  erase?: boolean;
  /** integer ms from drawing start to this stroke's first point */
  t: number;
  /** length is a multiple of 3 and at least 3 */
  pts: number[];
}

/** aspect = page width / page height. 1 = square, 0.8 = portrait 4:5. Array order is paint order. */
export interface Drawing {
  v: 1;
  aspect: 1 | 0.8;
  strokes: Stroke[];
  ms: number;
}

/** 'auto' follows the app theme. */
export type Paper = 'auto' | 'light' | 'dark';
export type Hand = 'right' | 'left';

export interface DrawConstraints {
  /** at most this many strokes on the page at once */
  maxStrokes?: number;
  /** drawing time limit, counted from the first touch */
  maxMs?: number;
  /** exactly one stroke */
  noLift?: boolean;
  /** allowed palette indices (non-empty); default all 8 */
  colors?: number[];
  /** allowed width indices (non-empty); default all 3 */
  widths?: number[];
  /** default true; false hides Undo and Clear */
  undo?: boolean;
  /** total stroke length allowed, in page units (1023 = one page width) */
  inkBudget?: number;
}

export type PadLimit = 'strokes' | 'time' | 'ink' | 'lift' | 'full';
export type Violation = PadLimit | 'color' | 'width' | 'eraser';

/** What is left of each limit; an absent key means unlimited. */
export interface Allowance {
  strokes?: number;
  ms?: number;
  ink?: number;
}

export interface ConstraintPreset {
  id: string;
  title: string;
  blurb: string;
  constraints: DrawConstraints;
}

export interface DrawingFacts {
  blank: boolean;
  seconds: number;
  strokes: number;
  points: number;
  /** palette indices in order of first use (eraser strokes excluded) */
  colors: number[];
  ink: number;
}

export interface Timeline {
  total: number;
  strokes: { start: number; dur: number }[];
}

export interface DrawTool {
  color: number;
  width: number;
  erase: boolean;
}

export interface DrawPadHandle {
  undo(): void;
  clear(): void;
  setTool(t: { color?: number; width?: number; erase?: boolean }): void;
  getTool(): { color: number; width: number; erase: boolean };
}

export interface DrawPadProps {
  value: Drawing;
  /** on stroke commit, undo, clear and limit cuts; never per point */
  onChange: (d: Drawing) => void;
  constraints?: DrawConstraints;
  /** role 'draw': stream what happens here; role 'watch': behave as LiveCanvas */
  ink?: LiveInk;
  readOnly?: boolean;
  /** used only while value is blank; otherwise value.aspect wins */
  aspect?: 1 | 0.8;
  /** default 'full' */
  toolbar?: 'full' | 'minimal' | 'none';
  /** default: the member's saved setting (useDrawHand) */
  hand?: Hand;
  /** default 'auto' */
  paper?: Paper;
  /** accessible name, default 'Drawing page' */
  label?: string;
  /** fired once each time a limit stops a stroke or refuses a touch */
  onLimit?: (limit: PadLimit) => void;
  onStrokeStart?: () => void;
  ref?: Ref<DrawPadHandle>;
  className?: string;
}

export interface DrawingReplayProps {
  drawing: Drawing;
  /** REQUIRED text alternative, written by the caller */
  alt: string;
  /** default 1; changing the prop keeps the current position */
  speed?: 1 | 2 | 4;
  /** default true */
  autoPlay?: boolean;
  /** default false; true shows play/pause, a scrubber and a speed button */
  scrub?: boolean;
  /** default false; true shows a "Skip" button while playing */
  skippable?: boolean;
  /** default 800 ms of idle time shown between strokes; Infinity = strict */
  gapCap?: number;
  /** default true */
  penTip?: boolean;
  /** pen-tip colour, e.g. the artist's `member.color`; default the partner's */
  tipColor?: string;
  paper?: Paper;
  /** once per mount */
  onEnd?: () => void;
  /** at most 10 calls per second */
  onProgress?: (fraction: number) => void;
  className?: string;
}

export interface DrawingThumbProps {
  drawing: Drawing | string;
  /** width in CSS px; height = size / aspect */
  size: number;
  alt?: string;
  paper?: Paper;
  className?: string;
}

export interface LiveCanvasProps {
  ink: LiveInk;
  aspect?: 1 | 0.8;
  label?: string;
  paper?: Paper;
  className?: string;
}

export interface LiveInk {
  readonly role: 'draw' | 'watch';
  readonly channel: string;
  /** partner heard on this channel within the last 5 s */
  readonly connected: boolean;
  /** a stroke is in progress right now */
  readonly active: boolean;
  /** committed strokes known on this phone */
  readonly strokeCount: number;
  /** best current drawing here, the stroke in progress included */
  snapshot(): Drawing;
  /** Drawer: clear the bound pad (or just the stream if no pad is bound) and tell the watcher.
   *  Watcher: wipe the local view and forget the session, so the next hello re-syncs. */
  clear(): void;
  /** fires on every batch, undo, clear and snapshot; not a React render */
  onChange(fn: () => void): () => void;
}

export interface SaveOptions {
  /** chunks visible to the author only, until revealDrawing */
  private?: boolean;
  /** both-or-nothing reveal; forces exactly SEALED_CHUNKS chunks */
  sealed?: string;
}

/** epsilon > 1.5 means the drawing was thinned to fit. */
export interface SaveInfo {
  chunks: number;
  chars: number;
  epsilon: number;
}

export type StoredDrawingStatus = 'loading' | 'ready' | 'arriving' | 'locked' | 'missing';
export interface StoredDrawingState {
  status: StoredDrawingStatus;
  drawing?: Drawing;
}

/** Document id `<drawingId>.c<i>`, in a collection chosen by the caller (e.g. `party-doodle.ink.2026-12`). */
export interface DrawingChunkDoc {
  /** marks the document as a Canvas Kit chunk */
  k: 'ink';
  v: 1;
  /** chunk index, 0-based */
  i: number;
  /** total chunks of this drawing */
  n: number;
  /** length of the whole encoded string */
  len: number;
  /** FNV-1a 32-bit of the whole encoded string (unsigned), same on every chunk */
  sum: number;
  /** at most 5,900 characters; the whole document JSON stays under 6 KB */
  data: string;
}
