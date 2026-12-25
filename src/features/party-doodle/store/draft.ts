// My drafts: a private document with the offer and the pick, and the unfinished drawing on this device (spec 4.5).
import { del, get, set } from 'idb-keyval';
import { db, now, useConnection, useDoc, useMe } from '@/core/sdk';
import { decodeDrawing, encodeDrawing } from '@/kits/party-canvas-kit';
import type { Drawing } from '@/kits/party-canvas-kit';
import { COLL, KEY, TIER_VALUE } from '../config';
import type { DraftDoc, DraftSlot, MemberId, OfferWord, RoundKind, Tier, WordSource } from '../logic/types';

export const draftId = (me: MemberId, slot: DraftSlot): string => `${me}.${slot}`;

export function useDraft(slot: DraftSlot): { status: 'loading' | 'none' | 'ready'; draft?: DraftDoc } {
  const me = useMe();
  const { data, loading } = useDoc<DraftDoc>(COLL.drafts, draftId(me.id, slot));
  const { online, syncing } = useConnection();
  // On a new device the cache is empty for a moment: my draft from the other phone may still arrive.
  return data ? { status: 'ready', draft: data } : { status: loading || (online && syncing) ? 'loading' : 'none' };
}

export async function readDraft(me: MemberId, slot: DraftSlot): Promise<DraftDoc | undefined> {
  await db.load(COLL.drafts);
  return db.get<DraftDoc>(COLL.drafts, draftId(me, slot))?.data;
}

export async function createDraft(me: MemberId, slot: DraftSlot, offer: OfferWord[], mode: RoundKind, more: Partial<DraftDoc> = {}): Promise<void> {
  const draft: DraftDoc = { v: 1, offer, rerolled: false, mode, createdAt: now(), ...more };
  await db.set(COLL.drafts, draftId(me, slot), draft, { private: true });
}

/** `null` takes a field away again. */
export type DraftPatch = { [K in keyof DraftDoc]?: DraftDoc[K] | null };
export async function patchDraft(me: MemberId, slot: DraftSlot, patch: DraftPatch): Promise<void> {
  // never bring back a draft that my other phone has already sent
  if (!db.get(COLL.drafts, draftId(me, slot))) return;
  await db.merge(COLL.drafts, draftId(me, slot), patch, { private: true });
}

export async function deleteDraft(me: MemberId, slot: DraftSlot, rid?: string): Promise<void> {
  if (db.get(COLL.drafts, draftId(me, slot))) await db.del(COLL.drafts, draftId(me, slot));
  if (rid) await forgetDeviceDrawing(rid);
}

export interface PickedWord { text: string; tier: Tier; alts: string[]; source: WordSource; cardId?: string; authorId?: MemberId }
export function pickedWord(d: DraftDoc | undefined): PickedWord | null {
  if (!d || d.pick === undefined || d.pick === null) return null;
  if (d.pick === 'own') return d.own ? { text: d.own, tier: TIER_VALUE.own, alts: [], source: 'own' } : null;
  const w = d.offer[d.pick];
  return w ? { text: w.text, tier: w.tier, alts: w.alts, source: w.source, cardId: w.cardId, authorId: w.authorId } : null;
}

// ---- the drawing on this device ---------------------------------------------------------------------------------

/** The latest value wins even when an earlier write is still on its way. */
const writing = new Map<string, Promise<void>>();
export function keepDeviceDrawing(rid: string, drawing: Drawing): Promise<void> {
  const text = encodeDrawing(drawing);
  const next = (writing.get(rid) ?? Promise.resolve())
    .then(() => set(KEY.deviceDraft(rid), text))
    .catch((e: unknown) => console.warn('[party-doodle] this phone could not keep the unfinished drawing', e));
  writing.set(rid, next);
  return next;
}
export async function readDeviceDrawing(rid: string): Promise<Drawing | undefined> {
  await writing.get(rid);
  try {
    const text = await get<string>(KEY.deviceDraft(rid));
    return text ? decodeDrawing(text) : undefined;
  } catch {
    return undefined; // no device storage here, or an unreadable copy: start from a clean page
  }
}
export async function forgetDeviceDrawing(rid: string): Promise<void> {
  await writing.get(rid);
  writing.delete(rid);
  await del(KEY.deviceDraft(rid)).catch(() => undefined);
}

