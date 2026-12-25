// Seasonal picking (4.9): the pure core. It floats matching items to the front and never hides anything.
import { rng } from '@/core/gamekit';
import type { SeasonalOpts } from './types';

const count = (tags: readonly string[] | undefined, set: ReadonlySet<string>): number => {
  if (!tags) return 0;
  let n = 0;
  for (const t of new Set(tags)) if (set.has(t)) n++;
  return n;
};

/** The pure core of `seasonalPick`, for tests and for callers that bring their own tag sets. */
export function rankSeasonal<T extends { tags?: string[] }>(
  pool: readonly T[],
  ctx: { strong: ReadonlySet<string>; soft: ReadonlySet<string> },
  seed: string,
  n?: number,
  opts: Pick<SeasonalOpts, 'share' | 'keepOrder'> = {},
): T[] {
  if (n !== undefined && !(n > 0)) return [];
  const limit = n === undefined ? pool.length : Math.min(Math.floor(n), pool.length);
  const source = rng(seed);
  const strong: { item: T; score: number }[] = [];
  const soft: { item: T; score: number; at: number }[] = [];
  const rest: { item: T; at: number }[] = [];
  pool.forEach((item, at) => {
    const s = count(item.tags, ctx.strong);
    const w = count(item.tags, ctx.soft);
    if (s > 0) strong.push({ item, score: s });
    else if (w > 0) soft.push({ item, score: w, at });
    else rest.push({ item, at });
  });

  const order = <R,>(list: R[], label: string, score?: (r: R) => number): R[] => {
    if (opts.keepOrder) return list;
    const mixed = source.fork(label).shuffle([...list]);
    return score ? mixed.sort((a, b) => score(b) - score(a)) : mixed; // Array.prototype.sort is stable
  };
  const strongOrdered = order(strong, 'strong', (r) => r.score);
  const softOrdered = order(soft, 'soft', (r) => r.score);

  if (limit >= pool.length) {
    return [...strongOrdered, ...softOrdered, ...order(rest, 'rest')].map((r) => r.item);
  }

  const first = strongOrdered.slice(0, limit);
  const left = limit - first.length;
  const share = Math.min(1, Math.max(0, opts.share ?? 0.5));
  const x = left * share;
  const coin = source.fork('coin').next();
  const softSlots = Math.min(softOrdered.length, left, Math.floor(x) + (coin < x - Math.floor(x) ? 1 : 0));
  const second = softOrdered.slice(0, softSlots);
  const pile = [...softOrdered.slice(softSlots), ...rest].sort((a, b) => a.at - b.at);
  const fill = order(pile, 'fill').slice(0, left - softSlots);
  return [...first, ...second, ...fill].map((r) => r.item);
}
