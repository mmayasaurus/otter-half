// Menu availability, edit window and the unsend patch (spec 4.6).
import { EDIT_WINDOW_MS, isKnownKind, isUnsent } from '../model';
import type { ChatMessage, MemberId, Msg } from '../model';

export type MenuAction = 'react' | 'reply' | 'copy' | 'star' | 'later' | 'edit' | 'unsend';

export function canEdit(msg: Msg, me: MemberId, t: number): boolean {
  const d = msg.d;
  if (msg.by !== me || isUnsent(d)) return false;
  if (d.kind !== 'text' && d.kind !== 'photo' && d.kind !== 'share') return false;
  return t - d.at <= EDIT_WINDOW_MS;
}

export function canCopy(d: ChatMessage): boolean {
  if (isUnsent(d)) return false;
  if (d.kind === 'text') return Boolean(d.text);
  return (d.kind === 'photo' || d.kind === 'share') && Boolean(d.text);
}

/** The actions the message menu offers, in display order. */
export function menuActions(msg: Msg, me: MemberId, t: number): MenuAction[] {
  const d = msg.d;
  const mine = msg.by === me;
  if (isUnsent(d)) return [];
  if (!isKnownKind(d.kind)) return mine ? ['unsend'] : [];
  if (d.kind === 'ear') return mine ? ['unsend'] : [];
  const out: MenuAction[] = ['react', 'reply'];
  if (canCopy(d)) out.push('copy');
  out.push('star', 'later');
  if (canEdit(msg, me, t)) out.push('edit');
  if (mine) out.push('unsend');
  return out;
}

/** A text message cannot be edited to empty; a caption can. */
export function canSaveEdit(d: ChatMessage, text: string): boolean {
  return d.kind === 'text' ? text.trim().length > 0 : true;
}

export interface UnsendPatch {
  unsentAt: number;
  text: null; photos: null; sticker: null; tap: null; share: null; ear: null; replyTo: null; rx: null;
}

/** Soft delete: one merge that nulls every content field. */
export function unsendPatch(t: number): UnsendPatch {
  return { unsentAt: t, text: null, photos: null, sticker: null, tap: null, share: null, ear: null, replyTo: null, rx: null };
}

const CONTENT_FIELDS = ['text', 'photos', 'sticker', 'tap', 'share', 'ear', 'replyTo', 'rx'] as const;

/** An unsent document that still carries content (a late edit from another device): re-apply the nulling. */
export function needsHeal(d: ChatMessage): boolean {
  if (!isUnsent(d)) return false;
  return CONTENT_FIELDS.some((f) => d[f] !== undefined && d[f] !== null);
}
