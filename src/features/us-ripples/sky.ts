// Sky rules this module adds on top of the kit's store (spec 4.3, 4.8). Pure.
import { HOUR, SKY_NOTIFY_COOLDOWN_MS, SKY_RESET_MINUTES } from './constants';
import { clockLabel, nextLocalTime } from './delivery';
import { cut } from './text';
import type { HelpTag, RippleKind } from './types';

/** The part of a kit Sky these rules read. */
export interface SkyLike {
  help?: HelpTag;
  away?: { label: string; backAt?: number } | null;
}

/** Open Water is on until its return time passes; with no return time it lasts as long as the sky does. */
export function awayActive(sky: SkyLike | null | undefined, now: number): boolean {
  return sky?.away != null && (sky.away.backAt == null || now < sky.away.backAt);
}

/** The partner is asking for quiet when they chose "space" or are out on Open Water. */
export function asksForQuiet(sky: SkyLike | null | undefined, now: number): boolean {
  return sky?.help === 'space' || awayActive(sky, now);
}

/**
 * Is this ripple sent without a notification?
 * A hug always gets through. The `space` care reply is always quiet. Everything else follows the partner's sky.
 */
export function isQuietSend(
  r: { kind: RippleKind; care?: HelpTag },
  partnerSky: SkyLike | null | undefined,
  now: number,
): boolean {
  if (r.kind === 'hug') return false;
  if (r.kind === 'care' && r.care === 'space') return true;
  return asksForQuiet(partnerSky, now);
}

/** A sky clears at the setter's next local 04:00. */
export function skyExpiry(now: number, tz: string): number {
  return nextLocalTime(now, tz, SKY_RESET_MINUTES);
}

/** The `hours` option for the kit's `setSky`, so its expiry lands on the setter's next 04:00 (kit range 1–24). */
export function hoursUntilReset(now: number, tz: string): number {
  return Math.min(24, Math.max(1, (skyExpiry(now, tz) - now) / HOUR));
}

export interface BackOption {
  id: 'none' | 'h1' | 'h2' | 'h4' | 'evening' | 'late' | 'pick';
  label: string;
  /** absent for "no time" and "pick a time" */
  at?: number;
}

/** "Back around" choices. Options in the past or after the sky's expiry are left out. */
export function backOptions(now: number, tz: string): BackOption[] {
  const expiry = skyExpiry(now, tz);
  const ok = (at: number): boolean => at > now && at < expiry;
  const out: BackOption[] = [{ id: 'none', label: 'no time' }];
  const relative: [BackOption['id'], string, number][] = [
    ['h1', '+1 h', now + HOUR],
    ['h2', '+2 h', now + 2 * HOUR],
    ['h4', '+4 h', now + 4 * HOUR],
  ];
  for (const [id, label, at] of relative) if (ok(at)) out.push({ id, label, at });
  const evening = nextLocalTime(now, tz, 20 * 60);
  if (ok(evening)) out.push({ id: 'evening', label: 'this evening', at: evening });
  const late = nextLocalTime(now, tz, 23 * 60 + 30);
  if (ok(late)) out.push({ id: 'late', label: 'late', at: late });
  out.push({ id: 'pick', label: 'pick a time' });
  return out;
}

/** A picked wall-clock time ('HH:mm' as minutes) → the next such instant, or null when it is past the expiry. */
export function pickedBackAt(now: number, tz: string, minutes: number): number | null {
  const at = nextLocalTime(now, tz, minutes);
  return at > now && at < skyExpiry(now, tz) ? at : null;
}

export function validBackAt(backAt: number | undefined, now: number, tz: string): boolean {
  return backAt == null || (backAt > now && backAt < skyExpiry(now, tz));
}

/** At most one sky notification per SKY_NOTIFY_COOLDOWN_MS. */
export function canNotifySky(lastNotifiedAt: number, now: number): boolean {
  return now - lastNotifiedAt > SKY_NOTIFY_COOLDOWN_MS;
}

/** "Tell {partner}" defaults on exactly when a help tag is chosen, until the person touches the switch. */
export function tellDefault(help: HelpTag | undefined): boolean {
  return help != null;
}

/** "On Open Water: deep in my hobby · back around 18:00" */
export function awayLine(away: { label: string; backAt?: number }, backMinutes: number | null): string {
  const label = away.label.trim();
  const lower = label ? label.charAt(0).toLowerCase() + label.slice(1) : 'own time';
  return `On Open Water: ${lower}${backMinutes != null ? ` · back around ${clockLabel(backMinutes)}` : ''}`;
}

/** Trim a free-text field; empty becomes undefined so it is not stored. */
export function tidy(text: string | undefined | null, max: number): string | undefined {
  const t = cut((text ?? '').replace(/\s+/g, ' '), max);
  return t.length > 0 ? t : undefined;
}
