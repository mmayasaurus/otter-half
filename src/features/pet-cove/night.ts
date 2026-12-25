// Evening, night and morning rules (spec 4.4, 3.6). Pure. The night itself — who held a paw, the Pearl — is
// owned by pet-cove-kit; this file only decides what the Float shows around it.
import type { RaftState } from '@/kits/pet-cove-kit';

/** A night runs from the evening until this local hour next morning (the kit's nightKey uses the same boundary). */
export const NIGHT_END_HOUR = 5;
export const MORNING_END_HOUR = 12; // the morning card shows before noon
export const DEFAULT_EVENING_HOUR = 20;
export const EVENING_HOURS = [16, 17, 18, 19, 20, 21, 22, 23] as const;

/** True from my evening hour until the night ends. */
export function isEvening(hour: number, eveningHour: number = DEFAULT_EVENING_HOUR): boolean {
  return hour >= eveningHour || hour < NIGHT_END_HOUR;
}

export function isMorning(hour: number): boolean {
  return hour >= NIGHT_END_HOUR && hour < MORNING_END_HOUR;
}

/** The local day before a 'YYYY-MM-DD' key. Calendar maths only, so no time zone is involved. */
export function prevDay(dayKey: string): string {
  const [y, m, d] = dayKey.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d) - 86_400_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** The local day `days` after a key. */
export function addDays(dayKey: string, days: number): string {
  const [y, m, d] = dayKey.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d) + days * 86_400_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/**
 * The night key (named for the evening's date) that the given local clock reading belongs to: before the night
 * ends it is still yesterday's night.
 */
export function nightOf(dayKey: string, hour: number): string {
  return hour < NIGHT_END_HOUR ? prevDay(dayKey) : dayKey;
}

/** The night the morning card is about: the one before the night that today's evening will start. */
export function lastNight(dayKey: string, hour: number): string {
  return prevDay(nightOf(dayKey, hour));
}

export interface DockInput {
  evening: boolean;
  mine: boolean; // I already hold tonight
  state: RaftState;
  dismissedNight?: string;
  tonight: string;
  forced?: boolean; // opened by hand from my otter sheet, at any hour
}

/** 'open' = the full paw dock, 'collapsed' = the small paw button, 'hidden' = nothing. */
export function dockMode(i: DockInput): 'open' | 'collapsed' | 'hidden' {
  if (i.mine || i.state === 'rafted') return 'hidden';
  if (i.forced) return 'open';
  if (!i.evening) return 'hidden';
  return i.dismissedNight === i.tonight ? 'collapsed' : 'open';
}

export type MorningKind = 'rafted' | 'anchored' | 'kelp';

/**
 * Which morning card last night earns (3.6). 'anchored' goes only to the partner who did not hold when the other
 * did; whoever held alone hears nothing about the partner; nobody held → no card.
 */
export function morningCard(i: {
  hour: number; lastNightKey: string; seenNight?: string; state: RaftState; mine: boolean;
}): MorningKind | null {
  if (!isMorning(i.hour)) return null;
  if (i.seenNight === i.lastNightKey) return null;
  if (i.state === 'rafted') return 'rafted';
  if (i.state === 'open') return null;
  return i.mine ? 'kelp' : 'anchored';
}

/** Parse the dev-only `?clock=HH:MM` override. Returns minutes after midnight, or null. */
export function parseClock(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const m = /^(\d{1,2}):(\d{2})$/.exec(raw.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}
