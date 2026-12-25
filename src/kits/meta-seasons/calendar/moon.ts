// Moon tides (4.4): mean synodic arithmetic, no external data. Never show a time of day for a phase.
import type { DayKey } from '../types';
import { addDays, dayNumber, utcDayOf } from './dates';

export const SYNODIC_DAYS = 29.530588853;
/** A mean new moon: 6 January 2000, 18:14 UTC. */
export const REF_NEW_MS = Date.UTC(2000, 0, 6, 18, 14);
const DAY_MS = 86_400_000;
const CYCLE_MS = SYNODIC_DAYS * DAY_MS;

export type MoonPhase = 'new' | 'waxing' | 'full' | 'waning';

export function moonAt(ms: number): { age: number; phase: MoonPhase } {
  const days = (ms - REF_NEW_MS) / DAY_MS;
  const age = (((days % SYNODIC_DAYS) + SYNODIC_DAYS) % SYNODIC_DAYS) / SYNODIC_DAYS;
  let phase: MoonPhase;
  if (age < 0.034 || age >= 0.966) phase = 'new';
  else if (age >= 0.466 && age < 0.534) phase = 'full';
  else phase = age < 0.5 ? 'waxing' : 'waning';
  return { age, phase };
}

export function newMoonMs(k: number): number {
  return REF_NEW_MS + k * CYCLE_MS;
}
export function fullMoonMs(k: number): number {
  return newMoonMs(k) + CYCLE_MS / 2;
}

/** Every mean peak whose UTC date lies in [from, to], oldest first. */
export function moonPeaksBetween(from: DayKey, to: DayKey): { day: DayKey; phase: 'new' | 'full' }[] {
  if (dayNumber(to) < dayNumber(from)) return [];
  const fromMs = dayNumber(from) * DAY_MS;
  const toMs = (dayNumber(to) + 1) * DAY_MS;
  const out: { day: DayKey; phase: 'new' | 'full' }[] = [];
  const k0 = Math.floor((fromMs - REF_NEW_MS) / CYCLE_MS) - 1;
  for (let k = k0; newMoonMs(k) < toMs; k++) {
    const n = newMoonMs(k);
    if (n >= fromMs && n < toMs) out.push({ day: utcDayOf(n), phase: 'new' });
    const f = fullMoonMs(k);
    if (f >= fromMs && f < toMs) out.push({ day: utcDayOf(f), phase: 'full' });
  }
  return out;
}

/** 'new' or 'full' when the label is inside a three-day window around a peak, else null. */
export function moonTideOn(day: DayKey): 'new' | 'full' | null {
  const peaks = moonPeaksBetween(addDays(day, -1), addDays(day, 1));
  return peaks.length > 0 ? peaks[0].phase : null;
}

/** Moon age (0..1) at noon UTC of a label: steady art for a whole day on every phone. */
export function moonAgeOn(day: DayKey): number {
  return moonAt(dayNumber(day) * DAY_MS + DAY_MS / 2).age;
}

export const MOON_TITLES = { new: 'Dark-Water Nights', full: 'Bright-Water Nights' } as const;
export const MOON_TAGS: Record<'new' | 'full', readonly string[]> = {
  new: ['new-moon', 'dark-sky', 'low-low'],
  full: ['full-moon', 'moonlight', 'low-low'],
};
