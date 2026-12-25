// Bond drip: the first exchange of a chat day (spec 4.15).
import { isUnsent } from '../model';
import type { Msg } from '../model';
import { chatDay } from './months';

/**
 * True when the message I just sent completes the day's first exchange: a non-unsent partner message exists on
 * the same chat day and that day has not been recorded yet. Ear markers count as neither half.
 */
export function completesExchange(
  mine: { at: number; kind: string },
  partnerMessages: Msg[],
  lastExchangeDay: string | undefined,
): boolean {
  if (mine.kind === 'ear') return false;
  const dayKey = chatDay(mine.at);
  if (lastExchangeDay === dayKey) return false;
  for (let i = partnerMessages.length - 1; i >= 0; i--) {
    const d = partnerMessages[i]!.d;
    const theirs = chatDay(d.at);
    if (theirs < dayKey) break;
    if (theirs === dayKey && !isUnsent(d) && d.kind !== 'ear') return true;
  }
  return false;
}
