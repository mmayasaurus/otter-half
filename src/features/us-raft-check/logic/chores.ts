// What the Collector should do, decided without doing it (spec 4.9, 4.3 "Fading"). Pure.
import type { Check, MemberId, Pairs, PrepDoc } from '../types';
import { DAY_MS, mondayOf, parseId } from './ids';
import { completedAt, countsForPearls } from './state';

export const FADE_MS = 30 * DAY_MS;
const PAY_WINDOW_MS = 14 * DAY_MS;

export const isFaded = (at: number, now: number): boolean => now - at > FADE_MS;

/** Checks finished in the last two weeks: one shared moment per week, and my half of every session. */
export function toPay(checks: readonly Check[], pairs: Pairs, now: number): { together: Check[]; halves: string[] } {
  const recent = checks.filter((c) => countsForPearls(c, pairs.get(c.id)) && now - completedAt(c) <= PAY_WINDOW_MS)
    .sort((a, b) => completedAt(a) - completedAt(b));
  const weeks = new Map<string, Check>();
  for (const c of recent) if (!weeks.has(c.data.week)) weeks.set(c.data.week, c);
  return { together: [...weeks.values()], halves: recent.filter((c) => c.data.mode === 'room').map((c) => c.id) };
}

/** Halves of mine that are sealed but whose check does not say so yet. */
export function unstamped(checks: readonly Check[], pairs: Pairs, me: MemberId): { id: string; week: string; n: number; at: number }[] {
  const byId = new Map(checks.map((c) => [c.id, c]));
  const out: { id: string; week: string; n: number; at: number }[] = [];
  for (const [id, pair] of pairs) {
    const p = parseId(id);
    const check = byId.get(id);
    if (p?.mode === 'own' && pair.mine?.body && check?.data.at?.[me] === undefined && !check?.data.deletedAt) out.push({ id, week: p.week, n: p.n, at: pair.mine.sealedAt });
  }
  return out;
}

/** Prep notes whose check is a month old. Counted from my half going in, or from that week if it is gone. */
export function fadedPrep(notes: readonly { id: string; data: PrepDoc }[], checks: readonly Check[], me: MemberId, now: number): string[] {
  return notes.filter(({ data }) => {
    if (!data?.usedIn) return false;
    const check = checks.find((c) => c.id === data.usedIn);
    const week = parseId(data.usedIn)?.week;
    return isFaded(check?.data.at?.[me] ?? (week ? Date.parse(`${mondayOf(week)}T00:00:00Z`) : data.at), now);
  }).map((n) => n.id);
}
