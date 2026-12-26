// "All tucked in" decision (spec 4.8).
import { HOME } from '../config';
import type { TuckReason } from '../types';

export function tuckDecision(i: {
  settled: boolean;
  alreadyTucked: boolean;
  setSize: number;
  completeCount: number;
  walletResting: boolean;
  chose: boolean;
}): TuckReason | null {
  if (i.alreadyTucked) return null;
  if (i.chose) return 'chosen';
  if (!i.settled) return null;
  if (i.walletResting) return 'ceiling';
  if (i.setSize >= HOME.SET_DONE_MIN && i.completeCount === i.setSize) return 'set-done';
  return null;
}
