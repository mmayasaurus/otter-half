// Which three of Barnacle's clues come next (spec 4.7). Pure.
import { rng } from '@/core/gamekit';
import { WARMUP_LINES } from '../config';
import type { Warmup } from '../content/warmups';

/** Three unseen ones, from three categories where that is possible. Starts over when fewer than three are left. */
export function pickWarmups(bank: readonly Warmup[], seen: readonly string[], seed: string): { items: Warmup[]; startedOver: boolean } {
  const fresh = bank.filter((w) => !seen.includes(w.id));
  const startedOver = fresh.length < WARMUP_LINES;
  const pool = rng(seed).shuffle([...(startedOver ? bank : fresh)]);
  const items: Warmup[] = [];
  for (const w of pool) if (items.length < WARMUP_LINES && !items.some((x) => x.category === w.category)) items.push(w);
  for (const w of pool) if (items.length < WARMUP_LINES && !items.includes(w)) items.push(w);
  return { items, startedOver };
}
