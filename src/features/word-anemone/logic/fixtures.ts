// The ring the unit tests play on, and small builders. Not imported by any screen.
import { RING_SCORE } from '@/kits/word-kit';
import type { FoundDoc, MemberId, Word } from '../types';
import { isBloom } from './score';

/** heart t, petals a b e k l n */
export const RING = 'tabekln';
export const EVERYDAY = ['tank', 'talk', 'table', 'tablet', 'talent', 'kettle', 'blanket'] as const;

export const SAM = 'mem-sam';
export const ROBIN = 'mem-robin';

let clock = 1_000;
export function find(w: Word, by: MemberId, extra: Partial<FoundDoc> = {}): FoundDoc {
  const bloom = isBloom(RING, w);
  return { w, by, at: clock++, pts: RING_SCORE(w, bloom), req: true, ...(bloom ? { bloom: true as const } : {}), ...extra };
}
