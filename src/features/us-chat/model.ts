// Types and constants for Chat (spec sections 4 and 5). No React, no SDK calls.
import type { UsRef } from '@/kits/us-common-kit';

export type MemberId = string;
export type BlobId = string;
/** 'YYYY-MM', the UTC month of ChatMessage.at */
export type MonthKey = string;
export type MsgKind = 'text' | 'photo' | 'sticker' | 'tap' | 'share' | 'ear';
export type QuickTapId = 'wave' | 'hug' | 'kiss' | 'on-my-way' | 'home-safe' | 'thinking-of-you';
export type EarMode = 'listen' | 'think' | 'distract' | 'cheer' | 'hug';

export const MSG_KINDS: readonly MsgKind[] = ['text', 'photo', 'sticker', 'tap', 'share', 'ear'];
export const EAR_MODES: readonly EarMode[] = ['listen', 'think', 'distract', 'cheer', 'hug'];

// ── constants (spec section 4) ───────────────────────────────────────────────────────────────────────────
export const TEXT_MAX = 4000;
export const TEXT_COUNTER_FROM = 3800;
export const PHOTOS_MAX = 4;
export const PHOTO_EDGE = 1600;
export const THUMB_EDGE = 360;
export const SNIPPET_MAX = 80;
export const PREVIEW_MAX = 80;
export const CLUSTER_GAP_MS = 5 * 60_000;
export const LONG_PRESS_MS = 450;
export const MOVE_TOLERANCE_PX = 8;
export const SWIPE_REPLY_PX = 56;
export const SWIPE_MAX_PX = 80;
export const WINDOW_INITIAL = 120;
export const WINDOW_STEP = 80;
export const WINDOW_MAX = 400;
export const EDIT_WINDOW_MS = 15 * 60_000;
export const EAR_MS = 2 * 60 * 60_000;
export const EAR_PROMPT_MS = 24 * 60 * 60_000;
export const EAR_NOTE_MAX = 80;
export const TAP_COOLDOWN_MS = 3000;
export const TYPING_SEND_MS = 3000;
export const TYPING_TTL_MS = 5000;
export const CURSOR_DEBOUNCE_MS = 800;
export const DRAFT_DEBOUNCE_MS = 1000;
export const OUTBOX_MAX_PHOTOS = 12;
export const OUTBOX_MAX_TRIES = 3;
export const SEARCH_MIN = 2;
export const SEARCH_CAP = 200;
export const AT_BOTTOM_PX = 80;
export const PILL_FROM_PX = 300;
export const OLDER_MONTHS_PER_TRIGGER = 6;
export const DIVIDER_NO_CURSOR_MAX = 20;
export const CLAMP_LINES = 12;

// ── collections ──────────────────────────────────────────────────────────────────────────────────────────
export const FEATURE = 'us-chat';
export const COLL = {
  messages: (m: MonthKey) => `us-chat.messages.${m}`,
  pins: 'us-chat.pins',
  cursors: 'us-chat.cursors',
  marks: 'us-chat.marks',
  drafts: 'us-chat.drafts',
  meta: 'us-chat.meta',
} as const;
export const LIVE_CHANNEL = 'us-chat.live';
export const TOTALS_ID = 'totals';

// ── documents (spec section 5) ───────────────────────────────────────────────────────────────────────────
export interface PhotoRef { id: BlobId; thumb: BlobId; w: number; h: number }
export interface ReplyRef {
  m: MonthKey; id: string; by: MemberId; kind: MsgKind;
  /** ≤ 80 chars; null after the original is unsent */
  snippet: string | null;
  thumb?: BlobId | null;
}
export interface EarInfo { mode: EarMode; note?: string; helped?: boolean }
export interface ChatMessage {
  v: 1;
  /** now() when written (photos: when the uploads finished) */
  at: number;
  kind: MsgKind;
  text?: string | null;
  photos?: PhotoRef[] | null;
  sticker?: string | null;
  tap?: QuickTapId | null;
  share?: UsRef | null;
  ear?: EarInfo | null;
  replyTo?: ReplyRef | null;
  rx?: Record<MemberId, string> | null;
  inEar?: true;
  editedAt?: number;
  unsentAt?: number;
}
export interface EarPin {
  kind: 'ear'; mode: EarMode; note?: string;
  startedAt: number; expiresAt: number;
  endedAt?: number; helped?: boolean;
  marker: { m: MonthKey; id: string };
}
export interface SharedCursor { shareSeen: boolean; seen?: string | null; preview: boolean }
export interface OwnCursor { read?: string }
export interface Mark {
  tag: 'star' | 'later';
  m: MonthKey; id: string; by: MemberId; at: number; kind: MsgKind;
  snippet: string;
  thumb?: BlobId; markedAt: number;
}
export interface Draft {
  text: string; replyTo?: ReplyRef; share?: UsRef;
  editing?: { m: MonthKey; id: string };
  updatedAt: number;
}
export interface Totals { messages: number; photos: number; firstAt?: number; lastExchangeDay?: string }
export type LiveMsg = { t: 'typing' } | { t: 'stop' };

/** One message as the logic and UI see it: the document plus where it lives and who wrote it. */
export interface Msg {
  id: string;
  m: MonthKey;
  by: MemberId;
  pending: boolean;
  d: ChatMessage;
}

/** Labels the pure functions need but do not own (sticker art belongs to the common kit). */
export interface Labels {
  sticker(id: string): string | undefined;
  tap(id: string): string | undefined;
}

export const DEFAULT_SHARED_CURSOR: SharedCursor = { shareSeen: true, preview: true };

export const isUnsent = (d: ChatMessage): boolean => typeof d.unsentAt === 'number';
export const isKnownKind = (k: unknown): k is MsgKind => (MSG_KINDS as readonly unknown[]).includes(k);
/** Plain string comparison: the one ordering both phones use for ids. */
export const cmpId = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
export const maxId = (a: string | null | undefined, b: string | null | undefined): string => {
  const x = a ?? '';
  const y = b ?? '';
  return x >= y ? x : y;
};

// Private ids share the collection's id space, so each is prefixed with its owner.
export const ownCursorId = (me: MemberId): string => `${me}.own`;
export const markId = (me: MemberId, tag: Mark['tag'], messageId: string): string => `${me}.${tag}.${messageId}`;
export const pinId = (member: MemberId): string => `ear.${member}`;
export const messageRefId = (m: MonthKey, id: string): string => `${m}.${id}`;
export const CHAT_REF: UsRef = { module: 'us-chat', kind: 'thread', id: 'thread', title: 'Chat', emoji: '💬' };
