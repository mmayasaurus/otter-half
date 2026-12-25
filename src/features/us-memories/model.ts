// Types, collections, limits and the two tables everything else reads (spec 4.0, 4.1, 5, 6.1, 6.2).
import type { BlobId, Keepsake, KeepsakeKind, LocalDay, MemberId, UsRef, Who } from '@/kits/us-common-kit';

export const ID = 'us-memories';
export const COLL = {
  meta: 'us-memories.meta',
  vault: 'us-memories.vault',
  sides: 'us-memories.recollections',
} as const;

export const TITLE_MAX = 80;
export const CAPTION_MAX = 500;
export const SIDE_MAX = 140;
export const PHOTOS_MAX = 6;
export const PHOTO_EDGE = 1600;
export const PHOTO_QUALITY = 0.82;
export const THUMB_EDGE = 480;
export const THUMB_QUALITY = 0.72;
export const OUTBOX_MAX_PHOTOS = 12;
export const UPLOAD_TRIES = 3;
export const PAGE = 40;
export const STRIP_MAX = 6;
export const SIDE_LAPSE_HOURS = 72;
export const LAUGH_MAX = 280;
export const CREDIT_MAX = 40;
export const RESURFACE_MIN_AGE = 14;
export const RESURFACE_COOLDOWN = 60;
export const RESURFACE_CHANCE = 0.5;
export const SEARCH_FROM = 12;

export const PAIR_OPTIONS = { rule: { type: 'both-in' as const }, lapseHours: SIDE_LAPSE_HOURS };

/** One member's sealed line. A type alias, so it counts as JSON. */
export type SideBody = { text: string };

export interface PhotoInfo { t: BlobId; w: number; h: number }

/** `us-memories.meta`, id = the keepsake's id: what Driftwood knows beyond the shared keepsake. */
export interface KeepsakeMeta {
  v: 1;
  /** who made it here; decides Edit and Delete */
  author?: MemberId;
  /** where a handed-over draft came from */
  from?: UsRef | null;
  /** thumbs of the photos uploaded here, by full-size blob id */
  photos?: Record<BlobId, PhotoInfo | null>;
  /** prompt id of the "your side" nudge, so both get the same question */
  ask?: string;
}

export type LaughType = 'joke' | 'quote' | 'moment';

/** `us-memories.vault`, id = newId(). */
export interface VaultEntry {
  v: 1;
  type: LaughType;
  /** empty only with a photo */
  text: string;
  /** quotes only */
  credit?: string | null;
  photo?: { id: BlobId; thumb: BlobId; w: number; h: number } | null;
  /** when it happened */
  day: LocalDay;
  by: MemberId;
  at: number;
  /** never resurfaces; either partner may set it */
  muted?: true | null;
  lastShown?: LocalDay;
  shown?: number;
}
export interface Laugh extends VaultEntry { id: string; pending?: boolean }

export type CardShape = 'full' | 'line';
export interface KindInfo { emoji: string; label: string; card: CardShape; sides: boolean }

export const KINDS: Record<KeepsakeKind, KindInfo> = {
  memory: { emoji: '🪵', label: 'Memory', card: 'full', sides: true },
  date: { emoji: '🕯️', label: 'Date', card: 'full', sides: true },
  first: { emoji: '✨', label: 'First', card: 'full', sides: true },
  win: { emoji: '🏆', label: 'Win', card: 'full', sides: true },
  trip: { emoji: '🧭', label: 'Trip', card: 'full', sides: true },
  laugh: { emoji: '😂', label: 'Laugh', card: 'line', sides: false },
  letter: { emoji: '✉️', label: 'Letter', card: 'full', sides: false },
  capsule: { emoji: '⏳', label: 'Time capsule', card: 'full', sides: false },
  answer: { emoji: '🐚', label: 'Answer', card: 'line', sides: false },
  milestone: { emoji: '🎉', label: 'Milestone', card: 'line', sides: false },
  dream: { emoji: '🌠', label: 'Someday, done', card: 'full', sides: true },
  gift: { emoji: '🎁', label: 'Gift', card: 'full', sides: true },
  doodle: { emoji: '🖍️', label: 'Doodle', card: 'full', sides: true },
};
const UNKNOWN: KindInfo = { emoji: '🪵', label: 'Keepsake', card: 'full', sides: false };

/** Kinds from a newer build still get a card. */
export const kindInfo = (kind: string): KindInfo => (Object.hasOwn(KINDS, kind) ? KINDS[kind as KeepsakeKind] : UNKNOWN);

/** What the form offers. */
export const FORM_KINDS = ['memory', 'first', 'win', 'trip', 'date'] as const;
export type FormKind = (typeof FORM_KINDS)[number];

export const CHIPS = ['all', 'photos', 'dates', 'firsts', 'laughs', 'wins', 'letters', 'milestones', 'trips'] as const;
export type ChipId = (typeof CHIPS)[number];
export const CHIP_INFO: Record<ChipId, { label: string; icon: string }> = {
  all: { label: 'All', icon: '🌊' },
  photos: { label: 'Photos', icon: '📷' },
  dates: { label: 'Dates', icon: '🕯️' },
  firsts: { label: 'Firsts', icon: '✨' },
  laughs: { label: 'Laughs', icon: '😂' },
  wins: { label: 'Wins', icon: '🏆' },
  letters: { label: 'Letters', icon: '✉️' },
  milestones: { label: 'Milestones', icon: '🎉' },
  trips: { label: 'Trips', icon: '🧭' },
};
export const chipOf = (raw: string | undefined): ChipId => CHIPS.find((c) => c === raw) ?? 'all';

export const LAUGH_TYPES: Record<LaughType, { emoji: string; label: string }> = {
  joke: { emoji: '🤭', label: 'Inside joke' },
  quote: { emoji: '💬', label: 'Quote' },
  moment: { emoji: '🫣', label: 'Had to be there' },
};

export const memoryRef = (id: string, title: string, kind: FormKind): UsRef =>
  ({ module: ID, kind: 'memory', id, title, emoji: KINDS[kind].emoji });
export const laughRef = (id: string, title: string): UsRef =>
  ({ module: ID, kind: 'laugh', id, title, emoji: KINDS.laugh.emoji });

/** A `UsRef` only needs its identity to be found again; the title here is never shown. */
export const bareRef = (kind: 'memory' | 'laugh', id: string): UsRef => ({ module: ID, kind, id, title: '' });

export interface MemoryInput {
  title: string;
  caption: string;
  side: string;
  day: LocalDay;
  kind: FormKind;
  by: Who;
}
export const isOwn = (k: Pick<Keepsake, 'source'>): boolean => k.source.module === ID;
