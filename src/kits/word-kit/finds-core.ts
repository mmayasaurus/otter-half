// Deep finds: the pure parts of the queue and the milestones.
import type { DeepFind, MemberId, Word } from './types';

export const FIND_MILESTONES = [25, 50, 100, 250, 500, 1000] as const;
export const MAX_QUEUED_FINDS = 200;

/** A find made offline, waiting on this phone for the server. */
export interface QueuedFind {
  word: Word;
  foundIn: string;
  foundAt: number;
}

/** Reads the stored queue defensively. */
export function readQueue(value: unknown): QueuedFind[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: QueuedFind[] = [];
  for (const item of value as Array<Partial<QueuedFind> | null>) {
    if (!item || typeof item.word !== 'string' || !/^[a-z]{4,15}$/.test(item.word) || seen.has(item.word)) continue;
    seen.add(item.word);
    out.push({ word: item.word, foundIn: String(item.foundIn ?? ''), foundAt: Number(item.foundAt) || 0 });
    if (out.length === MAX_QUEUED_FINDS) break;
  }
  return out;
}

/** The queue with this find at the end; null when it is full or already holds the word. */
export function enqueue(queue: readonly QueuedFind[], find: QueuedFind): QueuedFind[] | null {
  if (queue.length >= MAX_QUEUED_FINDS || queue.some((item) => item.word === find.word)) return null;
  return [...queue, find];
}

/** Milestones reached at this count that were not handled yet. */
export function milestonesDue(count: number, handled: ReadonlySet<number>): number[] {
  return FIND_MILESTONES.filter((m) => m <= count && !handled.has(m));
}

/** Pearls are for the two of you: with only one finder so far a milestone pays Shells instead. */
export function milestoneReward(milestone: number, bothFound: boolean): { shells?: number; pearls?: number } {
  if (!bothFound) return { shells: 10 };
  return { pearls: milestone >= 500 ? 5 : milestone >= 100 ? 3 : 1 };
}

/** Reads a stored document defensively. */
export function readFind(id: string, data: unknown, createdBy: MemberId): DeepFind | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as Partial<DeepFind>;
  return {
    word: id,
    foundBy: typeof d.foundBy === 'string' ? d.foundBy : createdBy,
    foundIn: typeof d.foundIn === 'string' ? d.foundIn : '',
    foundAt: typeof d.foundAt === 'number' ? d.foundAt : 0,
  };
}
