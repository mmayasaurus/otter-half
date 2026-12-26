// "From the shelf": one old glyph a day, and the emoji the two of them reach for most (spec 4.9, 8). Pure.
import { barnacle } from '@/kits/party-play-kit';
import { DAY_MS, THROWBACK_DAYS } from '../config';
import type { ShelfEntry, ShelfRow } from './types';

/** The two newest months and one older one, the same all day long. */
export function throwbackMonths(months: readonly string[], dateKey: string, memberId: string): string[] {
  const older = months.slice(2);
  return [...months.slice(0, 2), ...(older.length ? [barnacle.pick(`${dateKey}:${memberId}:month`, older)] : [])];
}

export function throwback(rows: readonly ShelfRow[], dateKey: string, memberId: string, now: number): ShelfRow | null {
  const pool = rows.filter((e) => e.outcome === 'solved' && now - e.at > THROWBACK_DAYS * DAY_MS)
    .sort((a, b) => a.id.localeCompare(b.id));
  return pool.length ? barnacle.pick(`${dateKey}:${memberId}:glyph`, pool) : null;
}

/** The three emoji used most, for the pair as a whole; earlier use breaks a tie. */
export function dialect(entries: readonly Pick<ShelfEntry, 'glyph' | 'at'>[], size = 3): string[] {
  const seen = new Map<string, number>();
  for (const e of [...entries].sort((a, b) => a.at - b.at)) for (const g of e.glyph) seen.set(g, (seen.get(g) ?? 0) + 1);
  return [...seen].sort((a, b) => b[1] - a[1]).slice(0, size).map(([e]) => e);
}
