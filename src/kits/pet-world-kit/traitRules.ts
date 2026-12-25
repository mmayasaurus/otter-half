// The one rule about trait deltas this kit needs. Pure.
import type { Traits } from './types';

export type TraitKey = keyof Traits;
export const TRAIT_ORDER: TraitKey[] = ['pluck', 'wonder', 'tenderness', 'mischief', 'stillness'];

/** The largest delta; the first one listed in the object wins a tie. */
export function primaryTrait(delta: Partial<Traits>): TraitKey {
  let best: TraitKey | undefined;
  for (const key of Object.keys(delta) as TraitKey[]) {
    if (best === undefined || (delta[key] ?? 0) > (delta[best] ?? 0)) best = key;
  }
  return best ?? 'wonder';
}
