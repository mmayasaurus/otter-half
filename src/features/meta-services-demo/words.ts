// What the demo says about a grant and about the shared ritual.
import type { GrantReceipt } from '@/core/services';

const some = (n: number, one: string): string => `${n} ${n === 1 ? one : `${one}s`}`;

export function grantLine(receipt: GrantReceipt): string {
  if (receipt.duplicate) return 'Already collected, once is enough';
  if (receipt.queued) return 'Saved for when you are back online';
  if (receipt.capped && receipt.shells === 0 && receipt.pearls === 0) return 'Your shells are resting until morning';
  return `Collected ${some(receipt.shells, 'Shell')} and ${some(receipt.pearls, 'Pearl')}`;
}

export function ritualLine(mine: boolean, theirs: boolean, name: string): string {
  if (mine && theirs) return 'You have both looked at the tide today';
  if (mine) return `You looked. ${name} can look any time today`;
  if (theirs) return `${name} has already looked today`;
  return 'Nobody has looked at the tide yet today';
}
