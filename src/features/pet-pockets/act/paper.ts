// Paper parcels: tuck in, open, thank, cash in (spec 4.4, 4.6). Everything is a plain write, so it all works offline.
import { DEFAULT_WRAP, getItem } from '@/kits/pet-goods-kit';
import { link } from '@/core/nav';
import { day, notify } from '@/core/services';
import { db, newId, now } from '@/core/sdk';
import type { BatchOp, Doc, Member } from '@/core/sdk';
import { S } from '../content/strings';
import { C, FEATURE, json } from '../data';
import { COUPON_MAX, NOTE_MAX } from '../limits';
import { arrivalOf, keptId, paperLeftToday, paperNoun, parcelState, slipText, triggerOf } from '../logic/parcels';
import { cleanText } from '../logic/text';
import type { ItemId, KeptDoc, OpenedDoc, PaperKind, ParcelDoc, Slip, ThanksKind } from '../types';

export const parcelKey = (id: string): string => `${FEATURE}:parcel:${id}`;
const quiet = (what: string) => (e: unknown): void => console.warn(`pet-pockets: ${what}`, e);

export type PaperFail = 'unpaired' | 'empty' | 'long' | 'full';
export interface PaperInput { kind: PaperKind; text: string; wrap: ItemId }

export function sendPaper(me: Member, partner: Member | null, input: PaperInput): { ok: true; wrap: ItemId } | { ok: false; why: PaperFail } {
  if (!partner) return { ok: false, why: 'unpaired' };
  const cleaned = cleanText(input.text, input.kind === 'note' ? NOTE_MAX : COUPON_MAX);
  if (!cleaned.ok) return { ok: false, why: cleaned.why };
  if (paperLeftToday(db.list<ParcelDoc>(C.parcels), me.id, day.today(), day.key) === 0) return { ok: false, why: 'full' };
  const wrap = getItem(input.wrap)?.kind === 'wrap' ? input.wrap : DEFAULT_WRAP;
  const id = newId();
  const slips: Slip[] = [{ k: input.kind, text: cleaned.text }];
  void db.set<ParcelDoc>(C.parcels, id, { from: me.id, to: partner.id, slips, wrap, deliver: 'now', sentAt: now() });
  notify.partner({ feature: FEATURE, kind: 'gift', title: S.notify.pocket, key: parcelKey(id), link: link(FEATURE, `/open/p.${id}`) }).catch(quiet('parcel notice'));
  return { ok: true, wrap };
}

/** Writes only my private documents. Opening twice, on two of my devices, ends up the same. */
export async function openPaper(parcel: Doc<ParcelDoc>, meId: string): Promise<boolean> {
  const at = now();
  const before = db.get<OpenedDoc>(C.opened, parcel.id)?.data;
  if (parcelState(parcel.data, before, meId, at) !== 'in-pocket') return false;
  const opened: OpenedDoc = { arrivedAt: arrivalOf(parcel.data, before, at) ?? at, openedAt: at, trigger: triggerOf(parcel.data, before) };
  const ops: BatchOp[] = [{ op: 'set', coll: C.opened, id: parcel.id, data: json(opened), opts: { private: true } }];
  parcel.data.slips.forEach((slip, i) => {
    const kept: KeptDoc = {
      kind: slip.k, text: slipText(slip), from: parcel.data.from, at, parcel: parcel.id,
      ...(slip.k === 'pointer' ? { pointer: { module: slip.module, refId: slip.refId, label: slip.label } } : {}),
    };
    ops.push({ op: 'set', coll: C.kept, id: keptId(parcel.id, i), data: json(kept), opts: { private: true } });
  });
  await db.batch(ops);
  return true;
}

/** One thank-you per parcel, if the receiver feels like it. */
export async function thankPaper(parcel: Doc<ParcelDoc>, kind: ThanksKind, otterName: string): Promise<boolean> {
  const opened = db.get<OpenedDoc>(C.opened, parcel.id)?.data;
  if (opened?.openedAt === undefined || opened.thanked) return false;
  await db.merge<OpenedDoc>(C.opened, parcel.id, { thanked: kind }, { private: true });
  await notify.partner({
    feature: FEATURE, kind: 'info', title: S.open.thanksNotice(otterName, S.thanks[kind].phrase, paperNoun(parcel.data.slips)),
    key: `${FEATURE}:thanks:${parcel.id}`,
  });
  return true;
}

/** Tells the giver once and stamps my copy. */
export async function cashCoupon(id: string, myName: string): Promise<boolean> {
  const kept = db.get<KeptDoc>(C.kept, id)?.data;
  if (kept?.kind !== 'coupon' || kept.cashedAt !== undefined) return false;
  await db.merge<KeptDoc>(C.kept, id, { cashedAt: now() }, { private: true });
  await notify.partner({ feature: FEATURE, kind: 'info', title: S.cash.notice(myName), body: S.cash.noticeBody(kept.text), key: `${FEATURE}:cash:${id}` });
  return true;
}
