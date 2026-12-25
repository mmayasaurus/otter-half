// Where the two of you are, in words (spec 4.12). Pure; no location is ever read.
import type { ZoneClock } from '@/kits/us-common-kit';
import { diff } from './days';

/** 'America/Argentina/Buenos_Aires' → 'Buenos Aires'. Zones that are not cities read as they are. */
export function cityOf(tz: string): string {
  if (!tz.includes('/') || tz.startsWith('Etc/')) return tz;
  return tz.slice(tz.lastIndexOf('/') + 1).replaceAll('_', ' ');
}

/** Minutes their wall clock is ahead of mine, to the nearest quarter hour. */
export function minutesAhead(mine: ZoneClock, theirs: ZoneClock): number {
  const raw = diff(mine.day, theirs.day) * 1440 + (theirs.hour - mine.hour) * 60 + (theirs.minute - mine.minute);
  return Math.round(raw / 15) * 15 || 0;
}

function lengthOf(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h > 0 && `${h} ${h === 1 ? 'hour' : 'hours'}`, m > 0 && `${m} minutes`].filter(Boolean).join(' ');
}

export function differenceLine(name: string, ahead: number): string {
  if (ahead === 0) return 'Same time for you both';
  return `${name} is ${lengthOf(Math.abs(ahead))} ${ahead > 0 ? 'ahead' : 'behind'}`;
}
