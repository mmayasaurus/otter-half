// What lives in memory only: the two drafts, the chosen slot, the surprise counter and the live-region text.
// It survives leaving and re-entering the feature, and a reload clears it (spec 3.2 and 5.4).
import { useSyncExternalStore } from 'react';
import type { OtterDraft, WearSlot } from '@/kits/pet-otter-kit';
import type { DraftWorn } from './draft';

export interface PoolState {
  /** whose drafts these are: another member on this phone starts clean */
  owner: string | null;
  dress: DraftWorn;
  coat: OtterDraft | null;
  slot: WearSlot;
  /** taps on "Surprise me"; part of the seed, and the cue for pieces to land one by one */
  surprises: number;
  /** goes up with every saved change: the otter looks proud for a moment */
  proud: number;
  /** what the polite live region says; `said` changes even when the words repeat */
  words: string;
  said: number;
}

const START: PoolState = { owner: null, dress: {}, coat: null, slot: 'head', surprises: 0, proud: 0, words: '', said: 0 };
let state = START;
const listeners = new Set<() => void>();

export const pool = {
  get: (): PoolState => state,
  set(patch: Partial<PoolState>): void {
    state = { ...state, ...patch };
    for (const cb of [...listeners]) cb();
  },
  subscribe(cb: () => void): () => void {
    listeners.add(cb);
    return () => {
      listeners.delete(cb);
    };
  },
  /** Drafts belong to one member. */
  claim(owner: string): void {
    if (state.owner !== owner) pool.set({ ...START, owner });
  },
  say: (words: string): void => pool.set({ words, said: state.said + 1 }),
};

export const usePool = (): PoolState => useSyncExternalStore(pool.subscribe, pool.get, pool.get);
