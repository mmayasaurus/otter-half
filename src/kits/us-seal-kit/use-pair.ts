import type { Json } from '@/core/sdk';
import type { PairOptions, PairState, SealedPair } from './types';
const NOT_READY = (): never => { throw new Error('us-seal-kit: landing shortly'); };
export function useSealedPair<T extends Json>(_collection: string, _pairId: string, _opts?: PairOptions): SealedPair<T> {
  return { state: { ready: false, status: 'empty' }, saveDraft() {}, clearDraft() {}, seal: NOT_READY, editBeforeReveal: NOT_READY,
    unsend: NOT_READY, sendMineNow: NOT_READY, removeMine: NOT_READY, markSeen() {} };
}
export function useSealedPairs<T extends Json>(_collection: string, _opts?: PairOptions): { pairId: string; state: PairState<T> }[] { return []; }
export function usePrivateDraft<T extends Json>(_collection: string, _key: string): { draft: T | undefined; save(body: T): void; clear(): void } {
  return { draft: undefined, save() {}, clear() {} };
}
