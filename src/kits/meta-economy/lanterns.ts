// Lantern Coast arithmetic (spec 4.11). Pure.
import { LANTERN } from './config';
import { COAST_FIRST, COAST_SECOND, WAYPOINTS } from './content/coast';
import type { Lantern } from './types';

export interface CoastPosition {
  /** 1-based coast number. */
  coast: number;
  /** 1 … 100 within the coast. */
  position: number;
}

/** Where the n-th lantern (1-based) stands. */
export function placeOf(n: number): CoastPosition {
  const i = Math.max(1, Math.floor(n));
  return { coast: Math.ceil(i / LANTERN.perCoast), position: ((i - 1) % LANTERN.perCoast) + 1 };
}

/** The coast being lit: a finished coast stays current until the first lantern of the next one. */
export function currentCoast(total: number): { coast: number; inCoast: number } {
  if (total <= 0) return { coast: 1, inCoast: 0 };
  const { coast, position } = placeOf(total);
  return { coast, inCoast: position };
}

/** Coast 1 is the Lantern Coast; later ones are named from two word lists (144 names before any repeats). */
export function coastName(k: number): string {
  if (k <= 1) return 'the Lantern Coast';
  const i = k - 2;
  return `${COAST_FIRST[i % COAST_FIRST.length]} ${COAST_SECOND[Math.floor(i / COAST_FIRST.length) % COAST_SECOND.length]}`;
}

/** The named spot a lantern reaches, on every tenth lantern of a coast. */
export function waypointAt(position: number): string | null {
  if (position < LANTERN.waypointEvery || position % LANTERN.waypointEvery !== 0) return null;
  return WAYPOINTS[position / LANTERN.waypointEvery - 1] ?? null;
}

/** Lanterns that still burn, oldest first, each with its number. */
export function numbered(lanterns: readonly Lantern[]): (Lantern & { n: number } & CoastPosition)[] {
  return lanterns
    .filter((lantern) => !lantern.undone)
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .map((lantern, i) => ({ ...lantern, n: i + 1, ...placeOf(i + 1) }));
}

/** A dedication as it is stored: one line, trimmed, at most 80 characters. */
export function cleanLine(line: string | undefined): string | undefined {
  const flat = (line ?? '').replace(/\s+/g, ' ').trim();
  const short = Array.from(flat).slice(0, LANTERN.lineMax).join('').trim();
  return short || undefined;
}
