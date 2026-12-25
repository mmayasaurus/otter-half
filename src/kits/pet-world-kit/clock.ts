// The Cove's clock: a mean-lunation moon, a regular fictional tide tied to it, four seasons and a time of day.
// Pure. Moon, tide and season depend only on the absolute instant, so two phones in different time zones agree;
// time of day is deliberately local to the phone.
import type { CoveClock, CoveSeason, Hemisphere, MoonName, MoonPhase, TideLevel, TideState, TimeOfDay } from './types';

export const DAY_MS = 86_400_000;
export const SYNODIC_DAYS = 29.530588853;
export const SYNODIC_MS = SYNODIC_DAYS * DAY_MS;
/** A known new moon: 2000-01-06 18:14 UTC. */
export const NEW_MOON_EPOCH = Date.UTC(2000, 0, 6, 18, 14, 0);
/** 12 h 25 min 14 s: two highs per lunar day. */
export const TIDE_MS = 44_714_164;
/** New and full moons fall at NEW_MOON_EPOCH + k * HALF_MS. */
export const HALF_MS = SYNODIC_MS / 2;

const FULL_AGE = SYNODIC_DAYS / 2;

function mod(a: number, n: number): number {
  return ((a % n) + n) % n;
}

function ms(at: Date): number {
  const t = at.getTime();
  return Number.isFinite(t) ? t : NEW_MOON_EPOCH;
}

export function moonPhase(at: Date): MoonPhase {
  const fraction = mod((ms(at) - NEW_MOON_EPOCH) / SYNODIC_MS, 1);
  const ageDays = fraction * SYNODIC_DAYS;
  const illumination = (1 - Math.cos(2 * Math.PI * fraction)) / 2;
  let name: MoonName;
  if (ageDays <= 1 || ageDays >= SYNODIC_DAYS - 1) name = 'new';
  else if (Math.abs(ageDays - FULL_AGE) <= 1) name = 'full';
  else name = ageDays < FULL_AGE ? 'waxing' : 'waning';
  return { fraction, name, ageDays, illumination };
}

/** Whether `t` is within a day of the nearest new or full moon. Same boundaries as the moon names. */
function inWindow(t: number): boolean {
  const name = moonPhase(new Date(t)).name;
  return name === 'new' || name === 'full';
}

export function tideState(at: Date): TideState {
  const t = ms(at);
  const height = Math.cos((2 * Math.PI * mod(t - NEW_MOON_EPOCH, TIDE_MS)) / TIDE_MS);
  const lowLowWindow = inWindow(t);
  let level: TideLevel = height >= 0.5 ? 'high' : height <= -0.5 ? 'low' : 'mid';
  if (lowLowWindow && level === 'low') level = 'low-low';
  const j = Math.round((t - NEW_MOON_EPOCH) / HALF_MS);
  const k = Math.floor((t - NEW_MOON_EPOCH + DAY_MS) / HALF_MS) + 1;
  const state: TideState = {
    level,
    height,
    lowLowWindow,
    nextLowLow: new Date(NEW_MOON_EPOCH + k * HALF_MS - DAY_MS),
  };
  if (lowLowWindow) state.windowEndsAt = new Date(NEW_MOON_EPOCH + j * HALF_MS + DAY_MS);
  return state;
}

const NORTH_BY_MONTH: CoveSeason[] = [
  'stormlight', 'stormlight', 'welling', 'welling', 'welling', 'longlight',
  'longlight', 'longlight', 'gathering', 'gathering', 'gathering', 'stormlight',
];

/** Season by the UTC month of `at`, so both phones agree whatever their time zones. */
export function coveSeason(at: Date, hemisphere: Hemisphere): CoveSeason {
  const month = new Date(ms(at)).getUTCMonth();
  const shifted = hemisphere === 'south' ? (month + 6) % 12 : month;
  return NORTH_BY_MONTH[shifted] as CoveSeason;
}

/** dawn 5 to 7, day 8 to 16, dusk 17 to 19, night 20 to 4. */
export function timeOfDayForHour(hour: number): TimeOfDay {
  const h = Number.isFinite(hour) ? mod(Math.floor(hour), 24) : 12;
  if (h >= 5 && h <= 7) return 'dawn';
  if (h >= 8 && h <= 16) return 'day';
  if (h >= 17 && h <= 19) return 'dusk';
  return 'night';
}

/** Device-local. Two partners in different zones may see different skies over the same Float. */
export function timeOfDay(at: Date): TimeOfDay {
  return timeOfDayForHour(at.getHours());
}

export const SEASON_NAMES: Record<CoveSeason, { name: string; inText: string; blurb: string }> = {
  stormlight: {
    name: 'Stormlight',
    inText: 'Stormlight',
    blurb: 'Wind, sideways rain, sheltered water and lantern light.',
  },
  welling: {
    name: 'The Welling',
    inText: 'the Welling',
    blurb: 'Cold green water full of food, and kelp shooting up.',
  },
  longlight: {
    name: 'Longlight',
    inText: 'Longlight',
    blurb: 'Long evenings, a thick canopy and night water that sparkles.',
  },
  gathering: {
    name: 'The Gathering',
    inText: 'the Gathering',
    blurb: 'The lowest tides, wrack piled high, everything collecting.',
  },
};

/** For FloatBackdrop: 'low-low' draws as 'low'. */
export function backdropTide(level: TideLevel): 'low' | 'mid' | 'high' {
  return level === 'low-low' ? 'low' : level;
}

/** The tide a voyage stores at launch: 'low-low' for the whole 48-hour window, else the momentary level. */
export function storyTide(at: Date): TideLevel {
  const tide = tideState(at);
  return tide.lowLowWindow ? 'low-low' : tide.level;
}

const MOON_WORDS: Record<MoonName, string> = {
  new: 'New moon',
  waxing: 'Waxing moon',
  full: 'Full moon',
  waning: 'Waning moon',
};

/** Whether the water is rising at `at` (the height curve's slope). */
export function tideRising(at: Date): boolean {
  const phase = mod(ms(at) - NEW_MOON_EPOCH, TIDE_MS) / TIDE_MS;
  return phase > 0.5;
}

function tideWords(at: Date, tide: TideState): string {
  if (tide.lowLowWindow && tide.level === 'low-low') return 'Low-low tide';
  if (tide.level === 'high') return 'High tide';
  if (tide.level === 'low') return 'Low tide';
  return tideRising(at) ? 'Tide coming in' : 'Tide going out';
}

/** "about a third lit" and friends, from the lit fraction of the disc. */
export function litWords(illumination: number): string {
  const lit = Math.min(1, Math.max(0, illumination));
  if (lit < 0.04) return 'dark';
  if (lit < 0.18) return 'a thin sliver lit';
  if (lit < 0.3) return 'about a quarter lit';
  if (lit < 0.42) return 'about a third lit';
  if (lit < 0.58) return 'about half lit';
  if (lit < 0.72) return 'about two thirds lit';
  if (lit < 0.9) return 'about three quarters lit';
  if (lit < 0.97) return 'nearly full';
  return 'fully lit';
}

/** The accessible moon description: "Waxing moon, about a third lit". */
export function moonLabel(fraction: number): string {
  const f = mod(Number.isFinite(fraction) ? fraction : 0, 1);
  const moon = moonPhase(new Date(NEW_MOON_EPOCH + f * SYNODIC_MS));
  return `${MOON_WORDS[moon.name]}, ${litWords(moon.illumination)}`;
}

export function coveClock(at: Date, hemisphere: Hemisphere): CoveClock {
  const safe = new Date(ms(at));
  const moon = moonPhase(safe);
  const tide = tideState(safe);
  const season = coveSeason(safe, hemisphere);
  const label = `${MOON_WORDS[moon.name]}. ${tideWords(safe, tide)}. ${SEASON_NAMES[season].name}.`;
  return { at: safe, moon, tide, season, timeOfDay: timeOfDay(safe), label };
}
