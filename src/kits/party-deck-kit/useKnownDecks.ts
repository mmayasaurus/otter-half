import { useSyncExternalStore } from 'react';
import { knownDecks, watchDecks } from './defineDeck';
import type { Deck } from './types';

/** Every deck defined so far in this page session, the two shared ones included. Re-renders when the code of
 *  another game arrives; a game that has not been opened yet is not in the list. */
export function useKnownDecks(): readonly Deck<unknown>[] { return useSyncExternalStore(watchDecks, knownDecks, knownDecks); }
