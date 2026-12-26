// The Together profile — pure rules (spec 4.2): defaults, device guesses, patch limits, zone drift.
import { addYears, isValidDay } from './days';
import { DEFAULT_QUIET, isValidZone } from './zones';
import { REGION_CURRENCY, SUNDAY_REGIONS } from './content/copy';
import { cut } from './text';
import type { LocalDay, PlaceInfo, ProfilePatch, TogetherProfile } from './types';

export const PLACE_LABEL_MAX = 40;

export const PROFILE_DEFAULTS: TogetherProfile = Object.freeze({
  apartMode: false, places: {}, weekStartsOn: 1, jarDay: 0, currency: 'USD',
}) as TogetherProfile;

/** How long two people can have been together. Older dates are a slip of the keyboard, like the year 0202. */
export const SINCE_YEARS_MAX = 80;
export const earliestSince = (today: LocalDay): LocalDay => addYears(today, -SINCE_YEARS_MAX);
/** A usable "together since", whatever today is: no year that was only half typed. */
export const isSinceDay = (day: unknown): day is LocalDay => isValidDay(day) && day >= '1900-01-01';

const WEEKDAY = (n: unknown): n is TogetherProfile['jarDay'] => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 6;

/** The stored fields over the defaults. Malformed values fall back, so readers never have to check. */
export function readProfile(stored: Partial<TogetherProfile> | null | undefined): TogetherProfile {
  const s = stored ?? {};
  const out: TogetherProfile = {
    apartMode: s.apartMode === true,
    places: s.places && typeof s.places === 'object' ? s.places : PROFILE_DEFAULTS.places,
    weekStartsOn: s.weekStartsOn === 0 || s.weekStartsOn === 1 ? s.weekStartsOn : PROFILE_DEFAULTS.weekStartsOn,
    jarDay: WEEKDAY(s.jarDay) ? s.jarDay : PROFILE_DEFAULTS.jarDay,
    currency: typeof s.currency === 'string' && s.currency ? s.currency : PROFILE_DEFAULTS.currency,
  };
  if (s.togetherSince && isValidDay(s.togetherSince)) out.togetherSince = s.togetherSince;
  if (typeof s.sinceSetAt === 'number' && Number.isFinite(s.sinceSetAt)) out.sinceSetAt = s.sinceSetAt;
  return out;
}

interface LocaleWeek { firstDay?: number }

/** Week start, jar day and currency guessed from the device's locale. */
export function guessFromLocale(locale: string | undefined): Pick<TogetherProfile, 'weekStartsOn' | 'jarDay' | 'currency'> {
  const out = { weekStartsOn: PROFILE_DEFAULTS.weekStartsOn, jarDay: PROFILE_DEFAULTS.jarDay, currency: PROFILE_DEFAULTS.currency };
  if (!locale) return out;
  let region: string | undefined;
  let firstDay: number | undefined;
  try {
    const l = new Intl.Locale(locale) as Intl.Locale & { getWeekInfo?(): LocaleWeek; weekInfo?: LocaleWeek };
    region = l.region ?? l.maximize().region;
    firstDay = (l.getWeekInfo?.() ?? l.weekInfo)?.firstDay;
  } catch {
    return out; // not a locale this runtime understands: the defaults are fine
  }
  if (firstDay != null) out.weekStartsOn = firstDay === 7 || firstDay === 0 ? 0 : 1;
  else if (region) out.weekStartsOn = SUNDAY_REGIONS.includes(region) ? 0 : 1;
  if (region && REGION_CURRENCY[region]) out.currency = REGION_CURRENCY[region];
  return out;
}

/** A patch cut to the limits, as a JSON merge patch (null removes). Unusable values are dropped. */
export function cleanPatch(patch: ProfilePatch): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (patch.togetherSince !== undefined) {
    if (patch.togetherSince === null) out.togetherSince = null;
    else if (isSinceDay(patch.togetherSince)) out.togetherSince = patch.togetherSince;
  }
  if (patch.apartMode !== undefined) out.apartMode = patch.apartMode === true;
  if (patch.weekStartsOn !== undefined) out.weekStartsOn = patch.weekStartsOn;
  if (patch.jarDay !== undefined && (patch.jarDay === null || WEEKDAY(patch.jarDay))) out.jarDay = patch.jarDay;
  if (patch.currency !== undefined) out.currency = patch.currency;
  if (patch.places) {
    const places: Record<string, Record<string, unknown>> = {};
    for (const [member, place] of Object.entries(patch.places)) {
      const p: Record<string, unknown> = {};
      if (place.label !== undefined) p.label = cut(String(place.label ?? ''), PLACE_LABEL_MAX) || null;
      if (place.tz !== undefined && isValidZone(place.tz)) p.tz = place.tz;
      if (place.followDevice !== undefined) p.followDevice = place.followDevice === true;
      if (place.quiet !== undefined) p.quiet = place.quiet ?? null;
      if (Object.keys(p).length) places[member] = p;
    }
    if (Object.keys(places).length) out.places = places;
  }
  return out;
}

/** What useUs() writes on an app start: missing defaults, my place, a silent zone change. Null when nothing is due. */
export function planSeed(stored: Partial<TogetherProfile> | null | undefined, me: string, device: { tz: string; locale?: string }): ProfilePatch | null {
  const patch: ProfilePatch = {};
  const guess = guessFromLocale(device.locale);
  if (stored?.weekStartsOn == null) patch.weekStartsOn = guess.weekStartsOn;
  if (stored?.jarDay == null) patch.jarDay = guess.jarDay;
  if (stored?.currency == null) patch.currency = guess.currency;
  const mine = stored?.places?.[me];
  const place: Partial<PlaceInfo> = {};
  if (!mine?.tz) place.tz = device.tz;
  else if (mine.followDevice && mine.tz !== device.tz) place.tz = device.tz;
  if (Object.keys(place).length) patch.places = { [me]: place };
  return Object.keys(patch).length ? patch : null;
}

/** Bring the mirror of my quiet hours up to date, unless readers would already assume the right window. */
export function planQuiet(stored: Partial<TogetherProfile> | null | undefined, me: string, quiet: { from: string; to: string }): ProfilePatch | null {
  const mine = stored?.places?.[me];
  if (!mine?.tz) return null; // no place yet: seeding comes first
  const known = mine.quiet ?? DEFAULT_QUIET;
  return known.from === quiet.from && known.to === quiet.to ? null : { places: { [me]: { quiet } } };
}

/** The zone my phone is in when it differs from my place and I have not answered "Keep" for it. */
export function zoneDrift(mine: PlaceInfo | undefined, deviceTz: string, kept: string | null): string | null {
  if (!mine?.tz || mine.followDevice || mine.tz === deviceTz || kept === deviceTz) return null;
  return deviceTz;
}
