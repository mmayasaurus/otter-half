// The Tide at Liar's Dice (spec 4.12). It reads its own cup, how many dice it cannot see, and what has been said.
import { chance, pickOne, ruleBased, tuneLevels } from '@/kits/table-bot-kit';
import type { BotSpec, Scored } from '@/kits/table-bot-kit';
import { otherSeat } from '@/kits/table-core-kit';
import type { BotLevel, Seat } from '@/kits/table-core-kit';
import { TIDE } from './content';
import { current, game, onTable, support } from './rules';
import type { Face, LiarMove, LiarState } from './rules';

/** How much of your last bid it believes, and how often it makes up a die. */
export interface Temper { belief: number; bluff: number }
export const TEMPER: Record<BotLevel, Temper> = {
  ripple: { belief: 0, bluff: 0.1 },
  swell: { belief: 0.35, bluff: 0.22 },
  surge: { belief: 0.6, bluff: 0.3 },
};

/** Chance that exactly k of n dice match, each with chance p. */
export function exactly(n: number, p: number, k: number): number {
  if (k < 0 || k > n) return 0;
  let ways = 1;
  for (let i = 1; i <= k; i++) ways = (ways * (n - k + i)) / i;
  return ways * p ** k * (1 - p) ** (n - k);
}
export function atLeast(n: number, p: number, k: number): number {
  if (k <= 0) return 1;
  let sum = 0;
  for (let i = k; i <= n; i++) sum += exactly(n, p, i);
  return sum;
}
const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));

export function weigh(view: LiarState, legal: readonly LiarMove[], seat: Seat, temper: Temper, rng: () => number): Scored<LiarMove>[] {
  const rival = otherSeat(seat);
  const mine = view.cups[seat];
  const n = view.left[rival];
  const T = onTable(view);
  const cur = current(view);
  const heard = view.bids.filter((b) => b.s === rival).at(-1);
  // both drawn every time, so the same position always takes the same two numbers
  const bluffs = chance(rng, temper.bluff);
  const madeUp = pickOne<Face>(rng, [2, 3, 4, 5, 6]);

  const odds = (f: Face): number => (view.wilds && f !== 1 ? 1 / 3 : 1 / 6);
  const holds = (q: number, f: Face): number => {
    const need = q - support(mine, f, view.wilds);
    const plain = atLeast(n, odds(f), need);
    return heard?.f === f ? (1 - temper.belief) * plain + temper.belief * atLeast(n - 1, odds(f), need - 1) : plain;
  };

  return legal.map((move): Scored<LiarMove> => {
    if (move.t === 'lift') return { move, score: 1000 * (1 - holds(cur!.q, cur!.f)) };
    if (move.t === 'spot') {
      const exact = exactly(n, odds(cur!.f), cur!.q - support(mine, cur!.f, view.wilds));
      return { move, score: 1000 * exact * (view.left[seat] < view.start[seat] ? 1 : 0.5) };
    }
    const { q, f } = move;
    const lifted = clamp(1.25 - 1.5 * atLeast(T, odds(f), q), 0.05, 0.95);
    const safe = bluffs && f === madeUp ? holds(q - 1, f) : holds(q, f);
    return { move, score: 1000 * (lifted * safe + (1 - lifted) * 0.5) - 8 * Math.max(0, q - (cur?.q ?? 0) - 1) };
  });
}

export const botSpec: BotSpec<LiarState, LiarMove> = {
  game,
  strategy: ruleBased<LiarState, LiarMove>((view, legal, seat, level, rng) => weigh(view, legal, seat, TEMPER[level], rng), { describe: TIDE.describe }),
  levels: tuneLevels({
    ripple: { blunderRate: 0.2, evalNoise: 60 },
    swell: { blunderRate: 0.06, evalNoise: 25 },
    surge: { blunderRate: 0, evalNoise: 6 },
  }),
  disclosures: { ripple: [TIDE.ripple], all: [TIDE.all] },
};
