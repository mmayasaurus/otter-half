// The otter who plays The Hunt. It sees exactly what a player sees, and it never uses its sonar.
import type { AiLevel, MatchRng } from '@/core/match/game';
import { nbrs } from './grid';
import { deduce, type View } from './solver';

/** The cell the bot dips. There is always at least one covered cell while a hunt is running. */
export function botDip(view: View, level: AiLevel, rng: MatchRng): number {
  const { spec, counts, open, shown, total } = view;
  const covered: number[] = [];
  let found = 0;
  for (let c = 0; c < open.length; c++) {
    if (shown[c]) found++;
    else if (!open[c]) covered.push(c);
  }
  if (covered.length === 0) return -1;
  const wander = level === 'easy' ? 0.5 : level === 'medium' ? 0.25 : 0;
  if (wander > 0 && rng.chance(wander)) return rng.pick(covered);

  const d = deduce(view);
  if (d.urchins.length > 0) return d.urchins[0]!;
  const safe = new Set(d.safe);
  const table = nbrs(spec);

  const unknown = covered.filter((c) => !safe.has(c));
  if (unknown.length === 0) return rng.pick(covered);
  const ambient = (total - found) / unknown.length;
  let best: number[] = [];
  let bestP = -1;
  for (const c of unknown) {
    let p = -1;
    for (const num of table[c]!) {
      if (!open[num]) continue;
      let left = counts[num]!;
      let around = 0;
      for (const nb of table[num]!) {
        if (shown[nb]) left--;
        else if (!open[nb] && !safe.has(nb)) around++;
      }
      if (around > 0) p = Math.max(p, left / around);
    }
    if (p < 0) p = ambient;
    if (p > bestP + 1e-9) {
      best = [c];
      bestP = p;
    } else if (Math.abs(p - bestP) <= 1e-9) best.push(c);
  }
  return best.length === 1 ? best[0]! : rng.pick(best);
}
