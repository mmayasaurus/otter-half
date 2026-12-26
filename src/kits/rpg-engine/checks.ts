import type { CheckBand, HeroStats, TraitId } from './types';
import { rollInt } from './rng';
import { arr, clamp, int, sum } from './util';

const BANDS: readonly CheckBand[] = ['setback', 'mixed', 'clean', 'flourish'];

export function bandOf(total: number): CheckBand {
  return total >= 12 ? 'flourish' : total >= 10 ? 'clean' : total >= 7 ? 'mixed' : 'setback';
}

export function rollCheck(i: {
  seed: string; key: string; trait: number; difficulty: 0 | 1 | 2 | 3;
  pawLent: boolean; gritSpent: 0 | 1; bonus?: number;
}): { dice: number[]; kept: [number, number]; total: number; band: CheckBand; modifier: number; gritGain: 0 | 1 } {
  const dice: number[] = [];
  for (let d = 0; d < (i.pawLent ? 3 : 2); d++) dice.push(rollInt(i.seed, i.key + '|d' + d, 6) + 1);
  const best = dice.slice().sort((a, b) => b - a);
  const kept: [number, number] = [best[0]!, best[1]!];
  const modifier = clamp(int(i.trait) + int(i.bonus) + int(i.gritSpent) - int(i.difficulty), -3, 6);
  const total = kept[0] + kept[1] + modifier;
  const band = bandOf(total);
  return { dice, kept, total, band, modifier, gritGain: band === 'setback' ? 1 : 0 };
}

/** Exact odds in whole percent, by counting every roll. Rounded by largest remainder, so they add up to 100. */
export function checkOdds(modifier: number, pawLent: boolean): Record<CheckBand, number> {
  const m = clamp(int(modifier), -3, 6);
  const counts = [0, 0, 0, 0];
  let all = 0;
  for (let a = 1; a <= 6; a++) {
    for (let b = 1; b <= 6; b++) {
      for (let c = pawLent ? 1 : 0; c <= (pawLent ? 6 : 0); c++) {
        const total = a + b + c - Math.min(a, b, pawLent ? c : 0) + m;
        counts[BANDS.indexOf(bandOf(total))]!++;
        all++;
      }
    }
  }
  const parts = counts.map((n, idx) => ({ idx, whole: Math.floor((n * 100) / all), rest: (n * 100) % all }));
  let left = 100 - sum(parts, (p) => p.whole);
  for (const p of parts.slice().sort((x, y) => y.rest - x.rest || x.idx - y.idx)) {
    if (left <= 0) break;
    p.whole++;
    left--;
  }
  return { setback: parts[0]!.whole, mixed: parts[1]!.whole, clean: parts[2]!.whole, flourish: parts[3]!.whole };
}

/** What gear, Knacks and buffs add to a check: 0 to 2. A `withPaw` bonus counts only when a Paw is lent. */
export function checkBonus(stats: HeroStats, trait: TraitId, pawLent?: boolean): number {
  let n = 0;
  for (const m of arr(stats.mods)) {
    if (m.k === 'checkPlus' && (m.trait === 'any' || m.trait === trait) && (!m.withPaw || pawLent === true)) n += int(m.n);
  }
  return clamp(n, 0, 2);
}

/** Paws per expedition: 3, plus the best `paws` mod on either hero. */
export function pawsFor(party: readonly HeroStats[]): number {
  let plus = 0;
  for (const h of party) for (const m of arr(h.mods)) if (m.k === 'paws') plus = Math.max(plus, int(m.plus));
  return 3 + clamp(plus, 0, 1);
}
