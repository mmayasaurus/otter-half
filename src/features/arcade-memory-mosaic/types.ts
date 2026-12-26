// Document shapes and shared types (spec section 5.2). Types and constants only.

/** Bump for any change to grid choice, cut geometry, edge indexing, table layout or scatter. */
export const RULES_VERSION = 1;
export const FEATURE = 'arcade-memory-mosaic';

/** Members sorted by (joinedAt, id): the first is seat 0. */
export type Seat = 0 | 1;
export type PieceCount = 12 | 24 | 48 | 96;
export const PIECE_COUNTS: readonly PieceCount[] = [12, 24, 48, 96];
export type SceneId = 'lantern-raft' | 'tide-pool' | 'kelp-nap' | 'storm-kite' | 'shell-shelf' | 'night-cove';
export type WrapId = 'kelp-stripe' | 'shell-dot' | 'wave-line';

/** `owned` means this module uploaded the photo; a photo that came from Memories is never removed here. */
export type PictureSource =
  | { kind: 'photo'; blobId: string; w: number; h: number; owned: boolean }
  | { kind: 'scene'; sceneId: SceneId };

/** Logical size of every Cove scene. */
export const SCENE_W = 900;
export const SCENE_H = 1200;

export interface Crop { x: number; y: number; w: number; h: number }

export interface GiftInfo { to: Seat; wrap: WrapId; helper: boolean; openedAt?: number }

export interface PuzzleDoc {
  v: number;
  title: string;
  source: PictureSource;
  /** Source pixels. */
  crop: Crop;
  cols: number;
  rows: number;
  /** Cell height in table units, 80..125 (cell width is always 100). */
  ch: number;
  seed: number;
  /** Creator. */
  by: Seat;
  status: 'active' | 'done';
  stopwatch: boolean;
  gift?: GiftInfo;
  // Written by the single compare-and-set at completion.
  doneAt?: number;
  doneBy?: Seat;
  tally?: [number, number];
  elapsedMs?: number;
  /** Gallery caption, either partner. */
  caption?: string;
}

export interface EdgeLinkDoc { e: number; by: Seat; t: number }
export interface HomeLinkDoc { h: number; by: Seat; t: number }
export interface AnchorDoc { p: number; ox: number; oy: number; n: number; t: number; by: Seat }
export type BoardDoc = EdgeLinkDoc | HomeLinkDoc | AnchorDoc;

export interface NoteDoc { text: string; by: Seat }
export interface DraftDoc { source?: PictureSource; count: PieceCount; title: string; note: string; wrap: WrapId }
export interface ClockDoc { ms: number }
/** Personal Shells for a finish. Grants need the server, so a finish seen offline is paid when the phone is back. */
export type OwedShells = 'solo' | 'gift';
export interface SeenDoc { at: number; owed?: OwedShells }
export interface VisitDoc { t: number }

export type LiveMsg =
  | { t: 'grab' | 'drag'; p: string; n: number; g: number; ox: number; oy: number }
  | { t: 'drop'; p: string; n: number; g: number; ox: number; oy: number; snapped: boolean }
  | { t: 'cancel'; p: string; n: number; g: number };

/** Table units. */
export interface Offset { ox: number; oy: number }
