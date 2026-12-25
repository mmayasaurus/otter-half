// Collection names and document ids. The two comfort collections that must not be read elsewhere are named in
// their own files (fenceStore.ts, consent.ts).
export const SEEN = 'party-deck-kit.seen';
export const CYCLES = 'party-deck-kit.cycles';
export const MARKS = 'party-deck-kit.marks';
export const CUSTOM = 'party-deck-kit.custom';
export const RAFT = 'party-deck-kit.raft';

export const TONIGHT_ID = 'tonight';
export const FACTS_ID = 'facts';
export const packsId = (deckId: string): string => `packs.${deckId}`;
export const markId = (deckId: string, cardId: string): string => `${deckId}.${cardId}`;
export const seenPrefix = (deckKey: string, cycle: number): string => `${deckKey}.c${cycle}.b`;
export const seenId = (deckKey: string, cycle: number, bucket: number): string => seenPrefix(deckKey, cycle) + bucket;
