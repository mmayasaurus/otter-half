// Dealing from the spark bank: different categories first, and nothing that is already a dream (spec 3.3).
import { rng } from '@/core/gamekit';
import { normalizeName } from '@/kits/us-plan-kit';
import type { Spark } from '../content/sparks';

export function dealSparks(bank: readonly Spark[], taken: ReadonlySet<string>, o: { seed: string | number; n: number; not?: readonly string[]; cats?: readonly string[] }): Spark[] {
  const free = rng(o.seed).shuffle(bank.filter((s) => !taken.has(normalizeName(s.title)) && !o.cats?.includes(s.cat) && !o.not?.includes(s.id)));
  const out: Spark[] = [];
  for (const s of free) if (out.length < o.n && !out.some((x) => x.cat === s.cat)) out.push(s);
  for (const s of free) if (out.length < o.n && !out.includes(s)) out.push(s);
  return out;
}

/** Another deal: new ideas first, and earlier ones again only when nothing else is left. */
export function dealMore(bank: readonly Spark[], taken: ReadonlySet<string>, shown: readonly Spark[], seed: string | number, n = 3): Spark[] {
  const fresh = dealSparks(bank, taken, { seed, n, not: shown.map((s) => s.id) });
  return fresh.length === n ? fresh : [...fresh, ...dealSparks(bank, taken, { seed, n: n - fresh.length, not: fresh.map((s) => s.id) })];
}

/** One idea has been used: another takes its place, from a category that is not on the table if there is one. */
export function replaceSpark(bank: readonly Spark[], taken: ReadonlySet<string>, shown: readonly Spark[], used: string, seed: string | number): Spark[] {
  const rest = shown.filter((s) => s.id !== used);
  const not = shown.map((s) => s.id);
  const next = dealSparks(bank, taken, { seed, n: 1, not, cats: rest.map((s) => s.cat) })[0] ?? dealSparks(bank, taken, { seed, n: 1, not })[0];
  return shown.flatMap((s) => (s.id === used ? (next ? [next] : []) : [s]));
}
