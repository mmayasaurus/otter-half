// Scene tint (spec 4.3): a pure function of the device hour and the season.
import type { SceneTint, SeasonId, TimeOfDay } from '../types';

export function timeOfDayAt(hour: number): TimeOfDay {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  if (h >= 5 && h < 8) return 'dawn';
  if (h >= 8 && h < 17) return 'day';
  if (h >= 17 && h < 20) return 'dusk';
  return 'night';
}

const TIME: Readonly<Record<TimeOfDay, Pick<SceneTint, 'skyTop' | 'skyLow' | 'waterTop' | 'waterDeep'>>> = {
  dawn: { skyTop: '#F7D9C4', skyLow: '#FBEFD9', waterTop: '#9CCFD0', waterDeep: '#5FA3AE' },
  day: { skyTop: '#BFE6F2', skyLow: '#EAF7F4', waterTop: '#6FC3C9', waterDeep: '#2F8F9D' },
  dusk: { skyTop: '#F2B8A0', skyLow: '#F6DDB5', waterTop: '#7FA7B8', waterDeep: '#3F6E8C' },
  night: { skyTop: '#1E2A4A', skyLow: '#33456B', waterTop: '#2B4A66', waterDeep: '#162C44' },
};

const SEASON: Readonly<Record<SeasonId, Pick<SceneTint, 'wash' | 'washOpacity' | 'kelp' | 'prop' | 'propCount'>>> = {
  spring: { wash: '#F6C6D8', washOpacity: 0.1, kelp: '#6FAF6A', prop: 'petals', propCount: 5 },
  summer: { wash: '#FFE39A', washOpacity: 0.1, kelp: '#4E9E5E', prop: 'glints', propCount: 3 },
  autumn: { wash: '#E9A65B', washOpacity: 0.12, kelp: '#8C8A3F', prop: 'leaves', propCount: 3 },
  winter: { wash: '#DDEBFA', washOpacity: 0.14, kelp: '#5E8F86', prop: 'snow', propCount: 8 },
};

/** `tucked` forces the night row whatever the hour. */
export function sceneTint(hour: number, season: SeasonId, o: { tucked?: boolean } = {}): SceneTint {
  const timeOfDay: TimeOfDay = o.tucked ? 'night' : timeOfDayAt(hour);
  return { timeOfDay, season, ...TIME[timeOfDay], ...SEASON[season] };
}

/** Northern seasons by month (0 = January), flipped for the south. */
export function defaultSeason(month: number, hemisphere: 'north' | 'south' = 'north'): SeasonId {
  const m = ((Math.floor(month) % 12) + 12) % 12;
  const north: SeasonId = m >= 2 && m <= 4 ? 'spring' : m >= 5 && m <= 7 ? 'summer' : m >= 8 && m <= 10 ? 'autumn' : 'winter';
  if (hemisphere !== 'south') return north;
  const flip: Record<SeasonId, SeasonId> = { spring: 'autumn', summer: 'winter', autumn: 'spring', winter: 'summer' };
  return flip[north];
}

/** Milliseconds from `date` until the next time-of-day boundary (05:00, 08:00, 17:00, 20:00), at least 1 s. */
export function msToNextBoundary(date: Date): number {
  const minutes = date.getHours() * 60 + date.getMinutes();
  const marks = [5 * 60, 8 * 60, 17 * 60, 20 * 60, 29 * 60];
  const next = marks.find((m) => m > minutes) ?? 29 * 60;
  const ms = (next - minutes) * 60_000 - date.getSeconds() * 1000 - date.getMilliseconds();
  return Math.max(1000, ms);
}
