import { DICT_COUNTS, DICT_SHA } from './data/manifest';
import { LISTS_SHA } from './data/lists-manifest';
import { SCOPE_LENGTHS } from './dictionary';
import type { DictScope } from './types';

/** Identifies the words and lists of this build. The same for every scope. */
export const DICT_VERSION = `wk1-${DICT_SHA.slice(0, 8)}-${LISTS_SHA.slice(0, 8)}`;

export function expectedSize(scope: DictScope): number {
  const [min, max] = SCOPE_LENGTHS[scope];
  let size = 0;
  for (let n = min; n <= max; n++) size += DICT_COUNTS[n] ?? 0;
  return size;
}
