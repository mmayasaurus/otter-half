// The app-wide instances: one lexicon, one finds store, one loader, wired together.
import { createFindsStore } from './finds-store';
import { createLexiconStore } from './lexicon-store';
import { inLoadedBase, isLoadedDeepFind } from './loaded';
import { createLoader } from './loader';
import { platform } from './platform';
import type { DictScope, Dictionary, LexiconEvent, Word } from './types';

export const lexicon = createLexiconStore(platform, inLoadedBase);
export const finds = createFindsStore(platform, isLoadedDeepFind);
export const loader = createLoader({
  lexicon: lexicon.view,
  onFirstLoad: () => lexicon.start(),
  onLoaded: () => void finds.flush(),
});

/** Resolves with a dictionary that covers the scope (a wider one when it is already in memory). */
export function loadDictionary(scope: DictScope = 'core'): Promise<Dictionary> {
  return loader.load(scope);
}

/** Asked, vouched, declined and removed words, from either phone, while the app is open. Returns the unsubscribe. */
export function onLexiconEvent(listener: (event: LexiconEvent) => void): () => void {
  return lexicon.onEvent(listener);
}

/**
 * Keeps a deep find for the Raft. Never rejects, so there is no need to await it. `first`: this Raft had not
 * found the word before (as far as we know); `confirmed`: the server has answered.
 */
export function recordFind(word: Word, moduleId: string): Promise<{ first: boolean; confirmed: boolean }> {
  return finds.record(word, moduleId);
}

/** Already recorded, or queued on this phone. Synchronous. */
export function isKnownFind(word: Word): boolean {
  return finds.isKnown(word);
}
