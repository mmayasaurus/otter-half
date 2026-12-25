// Sealed pairs (spec 4.4): seal keys, document ids and the pair view derived from two documents. Pure.
import { seedFrom } from './seeds';

export type SealedData<T> = { v: T; at: number } | { void: true; at: number };

/** The parts of a stored document the pair view needs. `data` is null while the partner's side is sealed. */
export interface SealedDocLike { data: unknown; locked: boolean; }

export interface PairView<T> {
  mine?: T;
  theirs?: T;
  /** I have a document: a value or a void. */
  mineIn: boolean;
  mineVoid: boolean;
  theirsIn: boolean;
  theirsVoid: boolean;
  open: boolean;
}

const KEY_MAX = 40;
const KEY_HEAD = 28;

/** A document-id-safe key for any scope string: at most 40 characters, stable forever. */
export function docKey(scope: string): string {
  const clean = scope.replace(/[^A-Za-z0-9_-]/g, '-');
  if (clean.length <= KEY_MAX) return clean;
  return `${clean.slice(0, KEY_HEAD)}-${seedFrom(scope).toString(36)}`;
}

export const sealedId = (key: string, memberId: string): string => `${key}.${memberId}`;
export const challengeScope = (id: string): string => `c.${id}`;
export const dailyScope = (raftDay: string): string => `d.${raftDay}`;

function read(doc: SealedDocLike | undefined): { value?: unknown; isVoid: boolean } {
  const data = doc && !doc.locked ? doc.data : null;
  if (!data || typeof data !== 'object') return { isVoid: false };
  if ((data as { void?: unknown }).void === true) return { isVoid: true };
  return { value: (data as { v?: unknown }).v, isVoid: false };
}

export function pairView<T>(mineDoc: SealedDocLike | undefined, theirsDoc: SealedDocLike | undefined): PairView<T> {
  const mine = read(mineDoc);
  const theirs = read(theirsDoc);
  const open = !!mineDoc && !mineDoc.locked && !!theirsDoc && !theirsDoc.locked;
  return {
    mine: mine.value as T | undefined,
    theirs: open ? (theirs.value as T | undefined) : undefined,
    mineIn: !!mineDoc,
    mineVoid: mine.isVoid,
    theirsIn: !!theirsDoc,
    theirsVoid: open && theirs.isVoid,
    open,
  };
}
