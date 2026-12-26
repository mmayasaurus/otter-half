// Sky — pure rules (spec 4.8). One overwritten document per member; no log, no history.
import { HELP_TAGS, SKY_KINDS } from './content/sky';
import { cut } from './text';
import type { MemberId, Sky, SkyInput } from './types';

export const HOUR_MS = 3_600_000;
export const SKY_DEFAULT_HOURS = 8;
export const SKY_NOTE_MAX = 60;
export const SKY_AWAY_LABEL_MAX = 40;

const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));

/** The expiry rule: null when there is no data or it has expired. */
export function skyOf(data: Sky | undefined | null, nowMs: number): Sky | null {
  if (!data || typeof data.expiresAt !== 'number' || nowMs >= data.expiresAt) return null;
  return data;
}

/** The document setSky writes, or null when the kind is not one of the eight. */
export function planSky(input: SkyInput, by: MemberId, setAt: number, hours?: number): Sky | null {
  if (!input || !(input.kind in SKY_KINDS)) return null;
  const sky: Sky = { by, kind: input.kind, setAt, expiresAt: setAt + clamp(finite(hours, SKY_DEFAULT_HOURS), 1, 24) * HOUR_MS };
  if (input.help && input.help in HELP_TAGS) sky.help = input.help;
  const note = input.note && cut(input.note, SKY_NOTE_MAX);
  if (note) sky.note = note;
  const label = input.away?.label && cut(input.away.label, SKY_AWAY_LABEL_MAX);
  if (input.away && label) {
    sky.away = { label };
    if (typeof input.away.backAt === 'number' && Number.isFinite(input.away.backAt)) {
      sky.away.backAt = input.away.backAt;
      sky.expiresAt = clamp(input.away.backAt, setAt + HOUR_MS, setAt + 72 * HOUR_MS);
    }
  }
  return sky;
}

function finite(n: number | undefined, fallback: number): number {
  return typeof n === 'number' && Number.isFinite(n) ? n : fallback;
}
