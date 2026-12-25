// Small things this phone remembers about a ring, kept per member. Losing them never loses a shared word.
import { del, get, keys, set } from 'idb-keyval';
import { session } from '@/core/sdk';
import { MODULE } from '../config';

export type LocalKind = 'pending' | 'order' | 'seen' | 'replay' | 'buds' | 'banner';

const prefix = (kind: LocalKind): string => `${MODULE}:${kind}:${session.get().me?.id ?? 'nobody'}:`;

/** Storage can be missing or full (private windows): play goes on, this phone just remembers less. */
async function quietly<T>(job: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await job();
  } catch (error) {
    console.warn('word-anemone: local storage is not available', error);
    return fallback;
  }
}

export const readLocal = <T,>(kind: LocalKind, id: string): Promise<T | undefined> =>
  quietly(() => get<T>(prefix(kind) + id), undefined);
export const writeLocal = (kind: LocalKind, id: string, value: unknown): Promise<void> =>
  quietly(() => set(prefix(kind) + id, value), undefined);
export const dropLocal = (kind: LocalKind, id: string): Promise<void> => quietly(() => del(prefix(kind) + id), undefined);

/** Ids stored under a kind, sorted. */
export const localIds = (kind: LocalKind): Promise<string[]> =>
  quietly(async () => {
    const start = prefix(kind);
    const all = await keys<string>();
    return all.filter((k) => typeof k === 'string' && k.startsWith(start)).map((k) => k.slice(start.length)).sort();
  }, []);
