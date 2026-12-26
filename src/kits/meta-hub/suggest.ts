// "Right now" ranking, the "Surprise us" pick and the "new" rule. Pure: time, randomness and history are passed in.
import { hash32 } from './seed';
import type { HubFeature, HubMe, RankSignals, SuggestCtx } from './types';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
export const NEW_FOR_MS = 21 * DAY;

function presencePoints(f: HubFeature, partnerHere: boolean): number {
  if (partnerHere) {
    if (f.models.includes('realtime')) return 40;
    if (f.models.includes('same-room')) return 24;
    return f.models.includes('async-turns') ? 22 : 16;
  }
  if (f.soloPlay === 'prepare' && f.models.every((m) => m === 'realtime' || m === 'same-room')) return 4;
  const base = f.soloPlay === 'full' ? 34 : f.soloPlay === 'stand-in' ? 30 : 18;
  return base + (f.models.includes('async-turns') ? 6 : 0);
}

function recencyPoints(last: number | undefined, nowMs: number): number {
  if (last === undefined) return 10;
  const age = nowMs - last;
  if (age < 6 * HOUR) return -30;
  if (age < DAY) return -18;
  if (age < 3 * DAY) return -8;
  return age <= 14 * DAY ? 6 : 2;
}

/** The whole eligible list, best idea first (cut to `ctx.limit`). Same inputs and seed: same order. */
export function rankFeatures(all: readonly HubFeature[], s: RankSignals, ctx: SuggestCtx): HubFeature[] {
  const { minutes } = ctx;
  const recent = Object.entries(s.opened)
    .sort((a, b) => b[1].last - a[1].last || (a[0] < b[0] ? -1 : 1))
    .slice(0, 2)
    .map(([id]) => all.find((f) => f.id === id)?.shelf);

  const pool = all
    .filter(
      (f) =>
        f.listed &&
        (!ctx.pillar || f.pillar === ctx.pillar) &&
        (minutes === undefined || f.minutes[0] <= minutes) &&
        (s.online || f.offlineSolo),
    )
    .map((f) => ({
      f,
      base:
        presencePoints(f, ctx.partnerHere) +
        (minutes === undefined ? 10 : f.minutes[1] <= minutes ? 20 : 12) +
        recencyPoints(s.opened[f.id]?.last, s.nowMs) +
        (s.ourPins.includes(f.id) ? 14 : s.myPins.includes(f.id) ? 8 : 0) +
        (s.featured.includes(f.id) ? 5 : 0) +
        (hash32(`${ctx.seed}|${f.id}`) % 8) -
        (recent.includes(f.shelf) ? 6 : 0),
    }))
    .sort((a, b) => (a.f.id < b.f.id ? -1 : 1));

  // Variety: each pick makes its shelf (and, across pillars, its pillar) a little less attractive for the next.
  const out: HubFeature[] = [];
  const limit = Math.min(pool.length, ctx.limit ?? pool.length);
  while (out.length < limit) {
    let best = 0;
    let bestScore = -Infinity;
    pool.forEach(({ f, base }, i) => {
      const sameShelf = out.filter((o) => o.shelf === f.shelf).length;
      const samePillar = ctx.pillar ? 0 : out.filter((o) => o.pillar === f.pillar).length;
      const score = base - 12 * sameShelf - 6 * samePillar;
      if (score > bestScore) [best, bestScore] = [i, score];
    });
    out.push(pool.splice(best, 1)[0].f);
  }
  return out;
}

/** The needle's choice among ids not yet turned down; null when none remain. */
export function surprisePick(pool: readonly HubFeature[], seed: string, roll: number, rejected: readonly string[]): HubFeature | null {
  let best: HubFeature | null = null;
  let bestScore = -1;
  for (const f of pool) {
    if (rejected.includes(f.id)) continue;
    const score = hash32(`${seed}|${roll}|${f.id}`);
    if (score > bestScore || (score === bestScore && best !== null && f.id < best.id)) [best, bestScore] = [f, score];
  }
  return best;
}

/**
 * The pick a freshly opened sheet starts with: one that no earlier opening today started with. Once every member of
 * the pool has had its turn the round begins again, though never with the one shown last.
 */
export function firstPick(pool: readonly HubFeature[], seed: string, roll: number, firsts: readonly string[]): { pick: HubFeature | null; firsts: string[] } {
  const unseen = surprisePick(pool, seed, roll, firsts);
  if (unseen) return { pick: unseen, firsts: [...firsts, unseen.id] };
  const again = surprisePick(pool, seed, roll, firsts.slice(-1)) ?? surprisePick(pool, seed, roll, []);
  // The rest of the list is kept: a sheet opened on another page has another pool.
  return { pick: again, firsts: again ? [...firsts.filter((id) => !pool.some((f) => f.id === id)), again.id] : [...firsts] };
}

/** What "Surprise us" may land on: the page's list, widened when it is too short, minus my two latest opens. */
export function surprisePool(listed: readonly HubFeature[], wider: readonly HubFeature[], recents: readonly string[], online: boolean): HubFeature[] {
  const ok = (f: HubFeature): boolean => f.listed && f.featurable && (online || f.offlineSolo);
  let pool = listed.filter(ok);
  if (pool.length < 2) pool = wider.filter(ok);
  return pool.length >= 4 ? pool.filter((f) => !recents.slice(0, 2).includes(f.id)) : pool;
}

/** New for me: it arrived after my first day, I have not opened it, and it has been here under 21 days. */
export function isNew(id: string, me: Pick<HubMe, 'seen'>, openedIds: ReadonlySet<string>, nowMs: number): boolean {
  const at = me.seen[id] ?? 0;
  return at > 0 && !openedIds.has(id) && nowMs - at < NEW_FOR_MS;
}
