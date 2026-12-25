// Every stored and in-memory shape of the Drift Board (spec section 5).
import type { BlobId, LocalDay, MemberId } from '@/kits/us-common-kit';

export type NoteColor = 'sand' | 'coral' | 'kelp' | 'pearl' | 'moss' | 'sun';
export type ItemKind = 'note' | 'doodle' | 'photo' | 'sticker';

export interface ItemBase {
  /** board units; x, y are the centre */
  x: number;
  y: number;
  w: number;
  /** degrees */
  rot: number;
  /** stacking: epoch ms of the last pin, move or to-front */
  z: number;
  by: MemberId;
  pinnedAt: number;
  /** last content change; drives "new" dots and nothing else */
  freshAt: number;
  freshBy: MemberId;
  /** ≤ 60 chars; doodles and photos */
  caption?: string;
  /** set by a wash; cleared by undo and pin back */
  washId?: string;
  washedAt?: number;
  /** unpinned (soft) */
  deletedAt?: number;
  deletedBy?: MemberId;
  /** exists but is not on the board (kept for the later prompt drawings) */
  off?: true;
}

export type ItemData = ItemBase &
  (
    | { kind: 'note'; text: string; color: NoteColor }
    | { kind: 'doodle'; gift?: { to: MemberId }; prompt?: { day: LocalDay; id: string }; keepBlob?: BlobId }
    | { kind: 'photo'; blob: BlobId; pw: number; ph: number }
    | { kind: 'sticker'; sticker: string }
  );

/** An item as the screens see it: the document's data plus its id and sync state. */
export type Item = ItemData & { id: string; pending: boolean };
export type ItemOf<K extends ItemKind> = Extract<Item, { kind: K }>;

export type PenId = 'ink' | 'kelp' | 'coral' | 'sun' | 'lagoon' | 'plum';
export type WidthId = 1 | 2 | 3;

export interface StrokeDoc {
  by: MemberId;
  at: number;
  pen: PenId | 'eraser';
  w: WidthId;
  /** encoded points, 4 characters each, ≤ 800 characters */
  p: string;
  h?: true;
}
export interface ClearDoc {
  by: MemberId;
  at: number;
  k: 'clear';
  h?: true;
}
export type InkDoc = StrokeDoc | ClearDoc;
export type InkRow = InkDoc & { id: string };
export type StrokeRow = StrokeDoc & { id: string };

export interface KindCounts {
  note: number;
  doodle: number;
  photo: number;
  sticker: number;
}

export interface WashDoc {
  at: number;
  by: MemberId;
  /** earliest pinnedAt among the washed items */
  from: number;
  /** as washed; the screens count what still carries the wash id */
  n: number;
  kinds: KindCounts;
  /** board height at wash time, for the read-only page */
  height: number;
  undoneAt?: number;
  undoneBy?: MemberId;
}
export type Wash = WashDoc & { id: string };

export interface BoardState {
  epoch: number;
  lastWashId?: string;
  lastWashAt?: number;
}

export interface Seen {
  upTo: number;
  at: Record<string, number>;
}

export interface BoardPrefs {
  pen: PenId;
  w: WidthId;
  noteColor: NoteColor;
  hand: 'right' | 'left';
  smooth: 0 | 1 | 2;
}

export interface Burst {
  start: number;
  last: number;
  note: number;
  doodle: number;
  photo: number;
  sticker: number;
}

export type LiveMsg =
  | { t: 's'; d: string; sid: string; pen: PenId | 'eraser'; w: WidthId; p: string }
  | { t: 'e'; d: string; sid: string; id: string }
  | { t: 'x'; d: string; sid: string };

export interface Pt {
  x: number;
  y: number;
}
