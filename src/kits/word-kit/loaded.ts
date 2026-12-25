// Which dictionaries are in memory. A leaf module, so that the lexicon and the finds can look words up without
// importing the loader (which imports them).
import type { DictScope, Dictionary, Word } from './types';

const RANK: Readonly<Record<DictScope, number>> = { five: 0, core: 1, long: 2 };
let loaded: Dictionary | null = null;

/** The widest dictionary loaded so far, if it covers `scope`. */
export function loadedFor(scope: DictScope): Dictionary | null {
  return loaded && RANK[loaded.scope] >= RANK[scope] ? loaded : null;
}

/** Remembers a dictionary; a narrower one never replaces a wider one. */
export function setLoaded(dict: Dictionary): void {
  if (!loaded || RANK[dict.scope] > RANK[loaded.scope]) loaded = dict;
}

export function clearLoaded(): void {
  loaded = null;
}

export const inLoadedBase = (word: Word): boolean => loaded?.inBase(word) ?? false;
export const isLoadedDeepFind = (word: Word): boolean => loaded?.isDeepFind(word) ?? false;
