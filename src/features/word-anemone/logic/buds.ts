// Buds: a word I know, left for my partner as two letters and a length. Pure; nothing here is ever written.
import { matchesSealed } from '@/kits/word-kit';
import { MAX_BUDS } from '../config';
import type { BudPayload, FoundDoc, MemberId, Word } from '../types';

export interface Bud {
  id: string;
  from: MemberId;
  payload: BudPayload;
}
export type BudState = 'open' | 'opened' | 'taken-back' | 'unopened';

export function readBud(gift: { id: string; from: string; kind: string; payload: unknown }): Bud | null {
  const p = gift.payload as Partial<BudPayload> | null;
  if (gift.kind !== 'bud' || !p || typeof p.prefix !== 'string' || typeof p.length !== 'number' || !p.sealed) return null;
  return { id: gift.id, from: gift.from, payload: { prefix: p.prefix, length: p.length, sealed: p.sealed } };
}

export function budWord(bud: Bud, finds: readonly FoundDoc[]): FoundDoc | undefined {
  return finds.find((f) => matchesSealed(bud.payload.sealed, f.w));
}

export function budState(bud: Bud, finds: readonly FoundDoc[], closed: boolean): BudState {
  const find = budWord(bud, finds);
  if (find) return find.by === bud.from ? 'taken-back' : 'opened';
  return closed ? 'unopened' : 'open';
}

export const matchBud = (buds: readonly Bud[], word: Word): Bud | undefined =>
  buds.find((b) => matchesSealed(b.payload.sealed, word));

export type BudRefusal = 'found' | 'already-bud' | 'full';

/** May I leave this (valid) word as a bud? `mine` are my buds on this ring, `sentCount` all I ever sent here. */
export function canLeaveBud(word: Word, open: readonly Bud[], sentCount: number, taken: ReadonlySet<Word>): BudRefusal | null {
  if (taken.has(word)) return 'found';
  if (matchBud(open, word)) return 'already-bud';
  if (sentCount >= MAX_BUDS) return 'full';
  return null;
}

/** The kit counts every bud ever left on a ring, opened or not. */
export const budsLeft = (sentCount: number): number => Math.max(0, MAX_BUDS - sentCount);

export const budLabel = (payload: Pick<BudPayload, 'prefix' | 'length'>): string =>
  `${payload.prefix.toUpperCase()} · ${payload.length}`;
