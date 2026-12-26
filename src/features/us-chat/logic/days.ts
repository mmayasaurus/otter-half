// Local days for a whole thread at once. Asking the platform for the day of one timestamp costs a trip through Intl;
// a thread of thousands of messages asks on every change, so the answers are kept.

/** The two day helpers this needs, from `day` in @/core/services. */
export interface Days { key(at: number): string; zone(): string }

/** Every zone's offset, and every change of it, falls on a quarter of an hour: one answer holds for the whole quarter. */
const QUARTER_MS = 15 * 60_000;

let known = { zone: '', keys: new Map<number, string>() };

/** Viewer-local day of a timestamp, 'YYYY-MM-DD'. Make a new one for each pass: a phone can change its zone. */
export function dayLookup(days: Days): (at: number) => string {
  const zone = days.zone();
  if (known.zone !== zone) known = { zone, keys: new Map() };
  const { keys } = known;
  return (at) => {
    const quarter = Math.floor(at / QUARTER_MS);
    let key = keys.get(quarter);
    if (key === undefined) keys.set(quarter, (key = days.key(quarter * QUARTER_MS)));
    return key;
  };
}
