// Document ids (spec 4.3 rules 3 and 5, 4.5, 4.8). Pure.
import type { ItemId, MemberId } from '../types';
import { fnv1a32, hex8 } from './hash';

const SLUG_MAX = 36;

/**
 * Keeps [A-Za-z0-9-], maps everything else to '-', at most 36 chars. A key longer than 36 chars keeps its first
 * 27 chars and ends in a hash of the whole key, so two long keys with the same beginning stay distinct.
 */
export function slugKey(key: string): string {
  const mapped = key.replace(/[^A-Za-z0-9-]/g, '-');
  if (mapped.length <= SLUG_MAX) return mapped;
  return `${mapped.slice(0, SLUG_MAX - 9)}-${hex8(fnv1a32(key))}`;
}

/** `g.<owner>.<itemId>[.<variant>][-n]` — n is 2, 3, … for a re-grant after the first copy was given away. */
export function grantDocId(to: MemberId | 'raft', itemId: ItemId, variant?: string, n = 1): string {
  return `g.${to}.${itemId}${variant ? `.${variant}` : ''}${n > 1 ? `-${n}` : ''}`;
}

/** `k.<itemId>.<keySlug>` — one document per granting event of a `multi` item. */
export function keyedDocId(itemId: ItemId, key: string): string {
  return `k.${itemId}.${slugKey(key)}`;
}

/** `p.<newId>` — second copies and things bought to give. */
export function purchaseDocId(freshId: string): string {
  return `p.${freshId}`;
}

export function wishDocId(memberId: MemberId, itemId: ItemId): string {
  return `${memberId}.${itemId}`;
}

export function starterFlagId(who: MemberId | 'raft'): string {
  return `starter.${who}`;
}

/**
 * Rule 5: the first id of g.<to>.<item>[.variant], …-2, …-3 that is free, or that still belongs to `to`
 * (the caller then decides: a grant returns that document, a purchase claim conflicts on it).
 */
export function firstUsableGrantId(
  to: MemberId | 'raft', itemId: ItemId, variant: string | undefined,
  ownerOf: (docId: string) => string | undefined,
): { id: string; taken: boolean } {
  for (let n = 1; n < 50; n++) {
    const id = grantDocId(to, itemId, variant, n);
    const owner = ownerOf(id);
    if (owner === undefined) return { id, taken: false };
    if (owner === to) return { id, taken: true };
  }
  return { id: grantDocId(to, itemId, variant, 50), taken: false };
}

/** dayNumber of a local day key: whole days since the epoch, counted in UTC. */
export function dayNumber(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return Math.floor(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1) / 86_400_000);
}
