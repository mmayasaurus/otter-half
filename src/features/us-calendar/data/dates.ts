// Key date prep items and the hidden note for the day (spec 4.9). The dates themselves are the common kit's.
import { db } from '@/core/sdk';
import { softDelete, restore } from '@/kits/us-plan-kit';
import { editEnvelope, sealEnvelope, unsendEnvelope } from '@/kits/us-seal-kit';
import {
  PREP, SLOTS, seatOf, slotId, type LocalDay, type MemberId, type PrepItem, type Row, type SlotBody, type SlotIndex,
} from '../model';
import { background, json, type Actor } from './core';

export function addPrep(dateId: string, text: string, only: boolean, by: Actor): void {
  const item: PrepItem = { v: 1, t: 'item', dateId, text, by: by.me.id, ...(only ? { only: by.me.id } : {}) };
  background('adding a prep item', db.add(PREP, json(item)));
}
export const tickPrep = (id: string, occ: LocalDay | null, by: Actor): void =>
  background('ticking a prep item', db.merge(PREP, id, { doneFor: occ, doneBy: occ ? by.me.id : null }));
export const setPrepOnly = (id: string, only: MemberId | null): void => background('changing who sees an item', db.merge(PREP, id, { only }));
export function removePrep(id: string, by: Actor): () => void {
  background('removing a prep item', softDelete(PREP, id, by.me.id));
  return () => background('putting a prep item back', restore(PREP, id));
}

const labelFor = (title: string): string => Array.from(`For ${title}`).slice(0, 60).join('');

/** One note per partner per occurrence: the index document's id makes a second one impossible. */
export async function tuckNote(d: { id: string; title: string }, occ: LocalDay, body: SlotBody, by: Actor & { members: MemberId[] }): Promise<'tucked' | 'already'> {
  if (!by.partner) return 'already';
  const id = slotId(d.id, occ, seatOf(by.me.id, by.members));
  if (db.get(PREP, id)) return 'already';
  const env = await sealEnvelope<SlotBody>(SLOTS, {
    to: by.partner.id, label: labelFor(d.title), rule: { type: 'on-day', day: occ }, strength: 'courtesy', hideUntilOpenable: true, body,
    meta: { dateId: d.id, occ },
  });
  const index: SlotIndex = { v: 1, t: 'slot', dateId: d.id, occ, by: by.me.id, env };
  await db.set(PREP, id, json(index));
  return 'tucked';
}

export const editNote = (slot: Row<SlotIndex>, body: SlotBody): Promise<void> => editEnvelope<SlotBody>(SLOTS, slot.data.env, { body });

/** Takes a note back. Says so when it had already been read. */
export async function takeBackNote(slot: Row<SlotIndex>): Promise<'taken' | 'was-open'> {
  await db.load(SLOTS);
  const answer = await unsendEnvelope(SLOTS, slot.data.env);
  await db.del(PREP, slot.id);
  return answer === 'removed-after-open' ? 'was-open' : 'taken';
}

/** The key date moved, was renamed or is gone: its unopened note follows it. Needs a connection. */
export async function followDate(slot: Row<SlotIndex>, title: string, to: LocalDay | null, by: Pick<Actor, 'me'> & { members: MemberId[] }): Promise<void> {
  if (to === null) {
    await takeBackNote(slot);
    return;
  }
  const { dateId, env } = slot.data;
  await editEnvelope(SLOTS, env, { rule: { type: 'on-day', day: to }, label: labelFor(title), meta: { dateId, occ: to } });
  const id = slotId(dateId, to, seatOf(by.me.id, by.members));
  if (id === slot.id) return;
  const index: SlotIndex = { ...slot.data, occ: to };
  await db.batch([{ op: 'set', coll: PREP, id, data: json(index) }, { op: 'del', coll: PREP, id: slot.id }]);
}
export { labelFor };
