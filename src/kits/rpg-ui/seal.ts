import type { SealState } from './types';

/** Works on rpg-save's SealedPair without importing it. */
export function sealStateOf(pair: { mine?: { locked: boolean }; theirsLocked: boolean; bothLocked: boolean }): SealState {
  if (pair.bothLocked) return 'both';
  if (pair.mine?.locked) return 'mine-sealed';
  return pair.theirsLocked ? 'theirs-sealed' : 'draft';
}
