// Which Tonight? round is open (spec 4.5). Kept apart and free of imports, because the home screen loads it too.
import type { Night, NightDoc } from '../types';

export const LIVE_MS = 18 * 3_600_000;

const byId = (a: { id: string }, b: { id: string }): number => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
export const isLive = (n: NightDoc, now: number): boolean => typeof n.closedAt !== 'number' && now - n.at < LIVE_MS;

/** A round without cards or a start is not a round. */
export const readNight = (d: { id: string; data: NightDoc; rev: number; pending: boolean }): Night | null =>
  d.data && Array.isArray(d.data.pool) && typeof d.data.at === 'number' ? { ...d.data, id: d.id, rev: d.rev, pending: d.pending } : null;

/** The round both phones agree on: the smallest open id, else the last one that was decided. */
export function currentNight(nights: readonly Night[], now: number): Night | null {
  const live = nights.filter((n) => isLive(n, now));
  const open = live.filter((n) => !n.pick).sort(byId);
  if (open[0]) return open[0];
  return live.sort((a, b) => (b.pickedAt ?? 0) - (a.pickedAt ?? 0) || byId(a, b))[0] ?? null;
}

/** Rounds to close because another open one, dealt out of range, has the smaller id. */
export function superseded(nights: readonly Night[], now: number): string[] {
  return nights.filter((n) => isLive(n, now) && !n.pick).sort(byId).slice(1).map((n) => n.id);
}
