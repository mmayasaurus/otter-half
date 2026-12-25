// The sky: the one icon a partner may see over my otter (spec 4.6).
import type { Entry, Sky } from './types';

export const SKY_TTL_MS = 12 * 60 * 60 * 1000;

type SkySource = Pick<Entry, 'share' | 'at' | 'state'>;

/** My entries that currently feed the sky: shared at 'sky' or 'full' and younger than twelve hours. */
export function skyCandidates<T extends SkySource>(myEntries: readonly T[], now: number): T[] {
  return myEntries.filter((e) => e.share !== 'me' && e.at > now - SKY_TTL_MS);
}

/** The newest candidate wins. A 'me' entry never touches the sky, however new it is. */
export function skyFor(myEntries: readonly SkySource[], now: number): Sky | null {
  let best: SkySource | null = null;
  for (const e of skyCandidates(myEntries, now)) if (!best || e.at > best.at) best = e;
  return best ? { v: 1, state: best.state, at: best.at, until: best.at + SKY_TTL_MS } : null;
}

/** Readers render a sky only while now < until; a missing or expired doc is simply "no icon". */
export function liveSky(sky: Sky | null | undefined, now: number): Sky | null {
  return sky && typeof sky.until === 'number' && now < sky.until ? sky : null;
}

export const sameSky = (a: Sky | null | undefined, b: Sky | null | undefined): boolean =>
  (!a && !b) || (!!a && !!b && a.state === b.state && a.at === b.at && a.until === b.until);
