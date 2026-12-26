// The phone's own time zone. Asking the browser for it builds a whole date formatter (0.1 to 1 ms on a phone), and day
// labels are worked out hundreds of times while the app starts, so the answer is kept for a few seconds. A leaf: it
// imports nothing, and core, kits and features may all use it.
const KEEP_MS = 10_000;

let kept: { zone: string; at: number; offset: number; source: unknown } | null = null;

/** The device's IANA time zone ('Europe/Berlin'); 'UTC' when the platform cannot tell. */
export function deviceZone(): string {
  const at = Date.now();
  const offset = new Date(at).getTimezoneOffset(); // cheap, and changes at once for a traveller
  if (kept && Math.abs(at - kept.at) < KEEP_MS && kept.offset === offset && kept.source === Intl.DateTimeFormat) return kept.zone;
  let zone = 'UTC';
  try {
    zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    // no time zone support: UTC
  }
  kept = { zone, at, offset, source: Intl.DateTimeFormat };
  return zone;
}
