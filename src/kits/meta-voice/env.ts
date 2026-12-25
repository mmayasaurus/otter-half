// The three things this kit reads from the device, in one place so tests and the demo page can pin them:
// dev or production build, the locale (date order) and the hour cycle (12 or 24 hour clock).
// Internal to the kit. Nothing here is exported from index.ts.

interface DeviceOverrides {
  dev?: boolean | null;
  locale?: string | null;
  hour12?: boolean | null;
}

const overrides: DeviceOverrides = {};

/** Tests and the demo page only: pin (or, with null, release) what the kit thinks the device is. */
export function setDeviceForTests(next: DeviceOverrides): void {
  Object.assign(overrides, next);
}

/** True in dev servers and under vitest, false in a production build. */
export function isDev(): boolean {
  if (overrides.dev != null) return overrides.dev;
  const env = (import.meta as { env?: { DEV?: boolean } }).env;
  return env?.DEV ?? true;
}

/** The device locale tag, for example 'en-GB'. */
export function deviceLocale(): string {
  if (overrides.locale != null) return overrides.locale;
  try {
    const fromNavigator = (globalThis as { navigator?: { language?: string } }).navigator?.language;
    return fromNavigator || new Intl.DateTimeFormat().resolvedOptions().locale || 'en-GB';
  } catch {
    return 'en-GB';
  }
}

const MONTH_FIRST = new Set(['en-us', 'en-ca', 'en-ph']);

/** Month before day ("March 18") on en-US, en-CA and en-PH devices; day first everywhere else. */
export function monthFirst(): boolean {
  return MONTH_FIRST.has(deviceLocale().toLowerCase());
}

/** True when the device shows a 12-hour clock. */
export function hour12(): boolean {
  if (overrides.hour12 != null) return overrides.hour12;
  try {
    // hourCycle is only resolved when the formatter has an hour field.
    const resolved = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions();
    if (resolved.hourCycle) return resolved.hourCycle === 'h11' || resolved.hourCycle === 'h12';
    return resolved.hour12 ?? true;
  } catch {
    return true;
  }
}
