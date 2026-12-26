import { formatDay, formatTime } from '@/core/ui';

/** '20:40', or '20:40 tomorrow' when that is not today. */
export function backClock(at: number, now: number): string {
  const label = formatDay(at, now);
  return label === 'Today' ? formatTime(at) : `${formatTime(at)} ${label === 'Tomorrow' || label === 'Yesterday' ? label.toLowerCase() : `on ${label}`}`;
}
/** The same words, and the same time, on both phones. It never says who asked. */
export const breatherLine = (backAt: number, now: number, lead = 'Breather'): string =>
  now < backAt ? `${lead}. Back at ${backClock(backAt, now)}.` : `It's past ${formatTime(backAt)}. Whenever you're both ready.`;
