// What an edit changed: the patch that is written, and the one line a partner reads about it (spec 4.4, 4.11).
import { isWrapped, type EventFields, type LocalDay, type MemberId, type Occ } from '../model';
import { PATCH_KEYS } from './expand';
import { clockText, dayText, instantsOf, shortWhen } from './time';

const empty = (v: unknown): boolean => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);
export const sameValue = (a: unknown, b: unknown): boolean => (empty(a) && empty(b)) || JSON.stringify(a) === JSON.stringify(b);

/** Only the fields that differ from what the editor loaded; a cleared one is `null`. */
export function diffFields(before: EventFields, after: EventFields): Partial<Record<keyof EventFields, unknown>> {
  const out: Partial<Record<keyof EventFields, unknown>> = {};
  for (const k of PATCH_KEYS) {
    if (!sameValue(before[k], after[k])) out[k] = empty(after[k]) ? null : after[k];
  }
  return out;
}

/**
 * The patch for "Just this one": changed keys override the series, and a key that is back to the series' own value
 * is `null` (inherit again). An override that empties a field is stored as '' or [].
 */
export function exceptionPatch(series: EventFields, before: EventFields, after: EventFields): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of PATCH_KEYS) {
    if (sameValue(before[k], after[k])) continue;
    if (sameValue(series[k], after[k])) out[k] = null;
    else out[k] = empty(after[k]) ? (k === 'remind' ? [] : '') : after[k];
  }
  return out;
}

export const LINE_MAX = 60;

/** Puts a title into a line, shortening the title so that the whole stays within 60 characters. */
export function fitLine(title: string, build: (title: string) => string): string {
  const full = build(title);
  const over = Array.from(full).length - LINE_MAX;
  if (over <= 0) return full;
  const chars = Array.from(title);
  const keep = Math.max(6, chars.length - over - 1);
  if (keep >= chars.length) return full;
  return build(`${chars.slice(0, keep).join('').trimEnd()}…`);
}

export interface ChangeCtx {
  me: { id: MemberId; name: string };
  today: LocalDay;
  now: number;
  tz: string;
  h12?: boolean;
}

/** The first line that applies, or null when there is nothing worth telling. */
export function describeChange(before: Occ | null, after: Occ | null, c: ChangeCtx): string | null {
  const o = after ?? before;
  if (!o) return null;
  if (instantsOf(o, c.tz).endAt <= c.now) return null;
  const wrapped = isWrapped(o);
  if (!after && before) {
    if (before.who === c.me.id) return null;
    if (wrapped) return `Plans changed for ${dayText(before.day, c.today)}. That time is yours again.`;
    return fitLine(before.title, (t) => `${t} on ${dayText(before.day, c.today)} came off the calendar`);
  }
  if (!after || after.who === c.me.id) return null;
  const when = shortWhen(after, c.today, c.h12);
  if (!before) {
    if (wrapped) return `${c.me.name} planned something for ${dayText(after.day, c.today)}`;
    return fitLine(after.title, (t) => `${c.me.name} added ${t} · ${when}`);
  }
  if (isWrapped(before) !== wrapped) return null; // the reveal has its own notice
  const title = wrapped ? 'The surprise' : after.title;
  if (before.day !== after.day) return fitLine(title, (t) => `${t} moved to ${when}`);
  if (before.start !== after.start) {
    if (!after.start) return fitLine(title, (t) => `${t} is now all day`);
    const time = clockText(after.start, c.h12);
    return fitLine(title, (t) => `${t} moved to ${time}`);
  }
  if (after.place && before.place !== after.place) {
    const place = Array.from(after.place).length > 28 ? `${Array.from(after.place).slice(0, 27).join('').trimEnd()}…` : after.place;
    return fitLine(title, (t) => `${t} is now at ${place}`);
  }
  if (before.who === c.me.id) return fitLine(title, (t) => `${c.me.name} put you on ${t} · ${when}`);
  return null;
}
