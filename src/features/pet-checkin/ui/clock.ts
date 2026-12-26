import { formatTime } from '@/core/ui';

/** A time of day that never breaks in two at the end of a line. */
export const clock = (at: number): string => formatTime(at).replace(/\s/g, '\u00a0');
