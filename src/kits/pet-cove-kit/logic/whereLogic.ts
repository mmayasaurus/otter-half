// Whereabouts: what an otter is up to, derived from timestamps and declared states (spec 4.16). Pure.
import { COVE_AREA } from '../constants';
import { WHERE_LINES, fill } from '../content/copy';
import type { ServerTime, Whereabouts } from '../types';
import { wallClock } from './dates';
import { pickBy } from './seed';

export interface WhereInput {
  where?: { state: 'home' } | { state: 'voyage'; until: ServerTime; label: string };
  asleepUntil?: ServerTime;
  /** me: Sheltering on; partner: shared and current */
  sheltering: boolean;
  /** me: Low Tide on; partner: on and visible */
  resting: boolean;
}

/** First match wins: voyage, asleep, sheltering, resting, home. */
export function deriveWhereabouts(i: WhereInput, at: ServerTime): Whereabouts {
  const w = i.where;
  if (w && w.state === 'voyage' && w.until > at) return { state: 'voyage', until: w.until, label: w.label };
  if (typeof i.asleepUntil === 'number' && i.asleepUntil > at) return { state: 'asleep', until: i.asleepUntil };
  if (i.sheltering) return { state: 'sheltering' };
  if (i.resting) return { state: 'resting' };
  return { state: 'home' };
}

/** "six", "half past two", "nine": a rounded, clock-free way to say when. */
export function roundedTime(at: ServerTime, zone?: string): string {
  const { hour, minute } = wallClock(at + 15 * 60_000 - ((at + 15 * 60_000) % (30 * 60_000)) , zone);
  const names = ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'];
  const name = names[hour % 12];
  return minute >= 30 ? `half past ${name}` : name;
}

/** One status sentence for an otter. The seed keeps the wording steady for a while (pass e.g. day + member id). */
export function whereaboutsLine(w: Whereabouts, otterName: string, seed: string, zone?: string): string {
  const template = pickBy(WHERE_LINES[w.state], `${seed}|${w.state}`);
  return fill(template, {
    name: otterName,
    label: w.state === 'voyage' ? w.label : undefined,
    time: w.state === 'voyage' ? roundedTime(w.until, zone) : undefined,
  });
}

/** What the shell publishes for someone who chose not to be seen (docs/api/shell.md, "Presence and privacy"). */
const UNSEEN = 'unseen';
/** May this phone say that my partner is in the Cove? Not when they hid themselves or are on a quiet tide. */
export function inCoveNow(p: { online: boolean; at: string | null; state?: Record<string, unknown> }, veiled: boolean): boolean {
  if (!p.online || veiled || p.at === UNSEEN) return false;
  return p.state?.cove === true || p.at === COVE_AREA || (p.at ?? '').startsWith('/f/pet-');
}
