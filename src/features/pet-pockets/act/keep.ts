// The Kept drawer's writes and the module's housekeeping (spec 4.2, 4.7). Clean-up goes by age and size only.
import { db, now } from '@/core/sdk';
import { C, deleteAll } from '../data';
import { staleChirpIds } from '../logic/chirps';
import { overflowKept } from '../logic/kept';
import type { ChirpDoc, KeptDoc } from '../types';

// `private` counts only when a merge creates the document: a paper my other phone has just let go of must not come
// back as something my partner can see.
export const pin = (id: string, on: boolean): Promise<unknown> => db.merge<KeptDoc>(C.kept, id, { pinned: on ? true : null }, { private: true });
export const letGo = (id: string): Promise<void> => db.del(C.kept, id);
/** `opened` papers and the jar's memory stay, so nothing arrives a second time. */
export async function emptyDrawer(): Promise<void> {
  await db.load(C.kept);
  await deleteAll(C.kept, db.list(C.kept).map((d) => d.id));
}
export async function tidyUp(): Promise<void> {
  await Promise.all([db.load(C.chirps), db.load(C.kept)]);
  const stale = staleChirpIds(db.list<ChirpDoc>(C.chirps).filter((d) => typeof d.data?.at === 'number'), now());
  if (stale.length) await deleteAll(C.chirps, stale);
  const over = overflowKept(db.list<KeptDoc>(C.kept));
  if (over.length) await deleteAll(C.kept, over);
}
