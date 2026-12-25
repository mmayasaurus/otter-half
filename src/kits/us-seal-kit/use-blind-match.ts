import type { BlindMatch } from './types';
export function useBlindMatch(_collection: string, _deckId: string, _optionIds: string[], _opts?: { shareDone?: boolean }): BlindMatch {
  return { ready: false, vote() {}, unvote() {}, myVotes: {}, queue: [], mineLeft: 0, matches: [], matchedAt: {}, newMatches: [],
    ackMatches() {}, done: false, resetMine() {} };
}
