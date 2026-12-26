// Bottles. Documents are shared so that either phone can deal them; the honour-system rule of this file is that
// a partner's sealed, undealt bottle only ever leaves it as a count, or as a card at the moment it is dealt.
import type { BatchOp } from '@/core/sdk';
import { MAX_CUSTOM_PER_DECK, MAX_WAITING_BOTTLES } from '../constants';
import { bottleError, prepareBottle } from '../logic/custom';
import type { BottleSlot, CustomCard } from '../types';
import { memoOnList, type Db } from './db';
import { CUSTOM } from './keys';

/** `dealtNo` is the seen entry the finding deal wrote. While that entry stands, the bottle has only been dealt this once. */
export type CustomDoc = Omit<CustomCard, 'id'> & { dealtNo?: number };
export type StoredBottle = CustomDoc & { id: string };

const byDeck = memoOnList<CustomDoc, string, StoredBottle[]>((docs, deckId) => docs
  .filter((d) => d.data?.deckId === deckId)
  .map((d) => ({ ...d.data, id: d.id }))
  .sort((a, b) => (a.createdAt - b.createdAt) || (a.id < b.id ? -1 : 1)));

/** Every bottle of a deck, oldest first. For the engine only: it includes texts nobody has been dealt yet. */
export function allBottles(db: Db, deckId: string): readonly StoredBottle[] { return byDeck(db.list<CustomDoc>(CUSTOM), deckId); }

export interface BottleShelf { mine: CustomCard[]; partnerWaiting: number; shared: CustomCard[] }

/** What one member may see: their own bottles, the partner's once dealt (or written unsealed), and a count. */
export function bottleShelf(db: Db, deckId: string, me: string): BottleShelf {
  const mine: CustomCard[] = [];
  const shared: CustomCard[] = [];
  let partnerWaiting = 0;
  for (const c of allBottles(db, deckId)) {
    if (c.authorId === me) mine.push(c);
    else {
      if (c.dealtAt === undefined) partnerWaiting++;
      if (c.dealtAt !== undefined || !c.sealed) shared.push(c);
    }
  }
  return { mine: mine.reverse(), partnerWaiting, shared: shared.reverse() };
}

export function bottleCounts(db: Db, me: string): { written: number; forMe: number } {
  let written = 0;
  let forMe = 0;
  for (const { data } of db.list<CustomDoc>(CUSTOM)) {
    if (!data?.authorId) continue; // removed by its author while the other phone was dealing it: only a mark is left
    if (data.authorId === me) written++;
    else if (data.dealtAt === undefined) forMe++;
  }
  return { written, forMe };
}

export async function addBottle(db: Db, input: {
  id: string; deckId: string; me: string; now: number; slot?: BottleSlot; deckMax?: number;
  text: string; sealed?: boolean; extra?: Record<string, string>; tags?: CustomCard['tags'];
}): Promise<void> {
  const clean = prepareBottle(input, input.slot, input.deckMax);
  const all = allBottles(db, input.deckId);
  const waiting = all.filter((c) => c.authorId === input.me && c.dealtAt === undefined).length;
  if (waiting >= MAX_WAITING_BOTTLES || all.length >= MAX_CUSTOM_PER_DECK) throw bottleError('too-many');
  const tags = input.tags && Object.fromEntries(Object.entries(input.tags).filter(([, v]) => v !== undefined));
  await db.batch([{
    op: 'set', coll: CUSTOM, id: input.id,
    data: {
      deckId: input.deckId, authorId: input.me, ...clean, sealed: input.sealed ?? true, createdAt: input.now,
      ...(tags && Object.keys(tags).length ? { tags } : {}),
    },
  }]);
}

function ownBottle(db: Db, deckId: string, id: string, me: string): CustomCard | undefined {
  return allBottles(db, deckId).find((c) => c.id === id && c.authorId === me);
}

/** Author only; anything else is ignored. Fields that are no longer filled in are removed. */
export async function updateBottle(db: Db, input: { deckId: string; id: string; me: string; slot?: BottleSlot;
  deckMax?: number; text: string; extra?: Record<string, string>; sealed?: boolean; tags?: CustomCard['tags'] }): Promise<void> {
  const cur = ownBottle(db, input.deckId, input.id, input.me);
  if (!cur) return;
  const clean = prepareBottle({ text: input.text, extra: input.extra ?? cur.extra }, input.slot, input.deckMax);
  const extra: Record<string, string | null> = { ...clean.extra };
  for (const k of Object.keys(cur.extra ?? {})) if (!(k in extra)) extra[k] = null;
  await db.batch([{
    op: 'merge', coll: CUSTOM, id: input.id,
    patch: {
      text: clean.text,
      ...(Object.keys(extra).length ? { extra } : {}),
      ...(input.sealed !== undefined ? { sealed: input.sealed } : {}),
      ...(input.tags ? { tags: { depth: input.tags.depth ?? null, setting: input.tags.setting ?? null,
        topics: input.tags.topics?.length ? input.tags.topics : null } } : {}),
    },
  }]);
}

export async function removeBottle(db: Db, deckId: string, id: string, me: string): Promise<void> {
  if (ownBottle(db, deckId, id, me)) await db.batch([{ op: 'del', coll: CUSTOM, id }]);
}

export const dealtOp = (docId: string, nowMs: number, dealtNo: number): BatchOp =>
  ({ op: 'merge', coll: CUSTOM, id: docId, patch: { dealtAt: nowMs, dealtNo } });
/** Back into the water: for its author it reads as if it had never been found. */
export const undealtOp = (docId: string): BatchOp => ({ op: 'merge', coll: CUSTOM, id: docId, patch: { dealtAt: null, dealtNo: null } });
