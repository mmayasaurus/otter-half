// The one place that decides which part of the fight is on screen. Derived, never stored.
import type { BattleDriver } from '@/kits/rpg-save';

export type Phase =
  | 'loading' | 'gone' | 'failed' | 'intro' | 'plan' | 'sealed' | 'opening' | 'reveal' | 'playback' | 'outcome';

export interface PhaseInput {
  status: BattleDriver['status'];
  /** The runs collection has loaded and this run is not in it (any more). */
  missing: boolean;
  contentReady: boolean;
  hasBattle: boolean;
  round: number;
  /** An exchange this phone has not shown to the end. */
  toPlay: boolean;
  revealDone: boolean;
  introDone: boolean;
  sealed: boolean;
}

export function phaseOf(i: PhaseInput): Phase {
  if (i.missing) return 'gone';
  if (i.status === 'failed') return 'failed';
  if (!i.contentReady || i.status === 'loading' || i.status === 'starting' || i.status === 'needs-update') return 'loading';
  // A run that was closed without a fight (from another build, say) has nothing to show.
  if (!i.hasBattle) return i.status === 'done' ? 'gone' : 'loading';
  if (i.toPlay) return i.revealDone ? 'playback' : 'reveal';
  if (i.status === 'done') return 'outcome';
  if (i.status === 'resolving') return 'opening';
  if (i.sealed) return 'sealed';
  return i.round === 1 && !i.introDone ? 'intro' : 'plan';
}
