// Fluff-Up data shapes (spec section 5). Every collection here belongs to pet-checkin.
import type { ShareLevel, WishChip } from '@/kits/pet-cove-kit';

export type { ShareLevel, WishChip };
export type MemberId = string;
export type LocalDay = string; // 'YYYY-MM-DD'
/** Identical to pet-otter-kit's SkyIcon. */
export type SeaState = 'sparkling' | 'still' | 'choppy' | 'foggy';

export type ReactionKind = 'gesture' | 'line' | 'ask' | 'offer';
export interface KeptReaction { kind: ReactionKind; gesture?: string; contentId?: string; text?: string; at: number }

/** pet-checkin.entries.<YYYY-MM> — id = newId() — PRIVATE to its author, never revealed. */
export interface Entry {
  v: 1;
  day: LocalDay;
  at: number;
  x: number;
  y: number;
  state: SeaState;
  word?: string;
  wordCustom?: boolean;
  tags: string[];
  note?: string;
  share: ShareLevel;
  wish?: WishChip;
  oneThing?: string;
  includeNote?: boolean;
  intent?: string;
  /** care item (goal) this was launched from; the refId of the care log entry */
  item?: string;
  careId?: string;
  careTry?: number;
  kept?: KeptReaction[];
  editedAt?: number;
}

/** pet-checkin.shared — id = the entry's id — visible to both; written and deleted only by its author. */
export interface SharedEntry {
  v: 1;
  by: MemberId;
  day: LocalDay;
  at: number;
  state: SeaState;
  word?: string;
  tags: string[];
  note?: string;
  wish: WishChip;
  oneThing?: string;
  intent?: string;
}

/** pet-checkin.sky — id = memberId — visible to both; written and deleted only by that member. */
export interface Sky { v: 1; state: SeaState; at: number; until: number }

export type ReplyKind = 'thanks' | 'answer' | 'in-person' | 'yes' | 'later';
/** pet-checkin.reactions — id = '<entryId>.g.<gestureId>' | '<entryId>.line' | '<entryId>.ask' | '<entryId>.offer'. */
export interface Reaction {
  v: 1;
  entryId: string;
  from: MemberId;
  kind: ReactionKind;
  gesture?: string;
  contentId?: string;
  text?: string;
  at: number;
  /** `to` and `toAt` say which words were answered: they may have been replaced since (replies.ts) */
  reply?: { kind: ReplyKind; text?: string; at: number; to?: string; toAt?: number };
}

/** In memory every document travels with its id; the id is never written into the document body. */
export type EntryRow = Entry & { id: string };
export type SharedRow = SharedEntry & { id: string };
export type ReactionRow = Reaction & { id: string };

export const LIMITS = { word: 24, tags: 8, note: 140, oneThing: 80, perDay: 12, replyText: 140, lineText: 140 } as const;
