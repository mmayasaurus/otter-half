// Pools, rings and ladders look words up in indexes that are built once per dictionary, on first use. On a slow
// phone that first use is long enough to drop frames, so a screen can choose when to pay for it.
import type { Dictionary } from '@/kits/word-kit';
import { wordTree } from './grid';
import { ladderBanks } from './ladder';
import { ladderGraph } from './ladderGraph';

export type WarmUp = 'pool' | 'ring' | 'ladder4' | 'ladder5';

/** Builds the indexes now. Call it behind a loading state, right after the dictionary arrives. Repeats are free. */
export function warmUp(dict: Dictionary, ...kinds: WarmUp[]): void {
  for (const kind of kinds) {
    if (kind === 'pool') wordTree(dict);
    else if (kind === 'ring') dict.byMask(1);
    else {
      const length = kind === 'ladder4' ? 4 : 5;
      ladderGraph(dict, length, 'full');
      ladderBanks(dict, length);
    }
  }
}
