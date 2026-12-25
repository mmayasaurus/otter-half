// Comparing two partners' answers without ever scoring the relationship (spec 4.9). Pure.
import { MATCH_LINE } from './strings';
import type { PairResult, PairTally, Sealed } from './types';

/** Structural equality of JSON-like values; object key order does not matter; undefined-valued keys count as absent. */
export function jsonEqual(x: unknown, y: unknown): boolean {
  if (x === y) return true;
  if (typeof x === 'number' && typeof y === 'number') return Number.isNaN(x) && Number.isNaN(y);
  if (x === null || y === null || typeof x !== 'object' || typeof y !== 'object') return false;
  const xa = Array.isArray(x);
  const ya = Array.isArray(y);
  if (xa !== ya) return false;
  if (xa && ya) {
    if (x.length !== y.length) return false;
    for (let i = 0; i < x.length; i++) if (!jsonEqual(x[i], y[i])) return false;
    return true;
  }
  const xo = x as Record<string, unknown>;
  const yo = y as Record<string, unknown>;
  const xk = Object.keys(xo).filter((k) => xo[k] !== undefined);
  const yk = Object.keys(yo).filter((k) => yo[k] !== undefined);
  if (xk.length !== yk.length) return false;
  for (const k of xk) {
    if (yo[k] === undefined || !jsonEqual(xo[k], yo[k])) return false;
  }
  return true;
}

/**
 * One result per step present on both sides, ascending by step. `a` is the first argument's member.
 * A skip (answer null) never counts as "same" and never produces a knew/did-not-know verdict about it.
 */
export function comparePairs<A>(a: Sealed<A, A>[], b: Sealed<A, A>[],
  eq: (x: A, y: A) => boolean = jsonEqual): PairResult<A>[] {
  const bByStep = new Map<number, Sealed<A, A>>();
  for (const e of b) if (!bByStep.has(e.step)) bByStep.set(e.step, e);
  const seen = new Set<number>();
  const out: PairResult<A>[] = [];
  for (const ea of a) {
    const eb = bByStep.get(ea.step);
    if (!eb || seen.has(ea.step)) continue;
    seen.add(ea.step);
    const r: PairResult<A> = {
      step: ea.step,
      a: ea.answer,
      b: eb.answer,
      same: ea.answer !== null && eb.answer !== null && eq(ea.answer, eb.answer),
    };
    if (ea.prediction !== undefined && eb.answer !== null) r.aKnewB = eq(ea.prediction, eb.answer);
    if (eb.prediction !== undefined && ea.answer !== null) r.bKnewA = eq(eb.prediction, ea.answer);
    out.push(r);
  }
  return out.sort((p, q) => p.step - q.step);
}

export function tally(results: PairResult<unknown>[]): PairTally {
  let answered = 0;
  let same = 0;
  let a = 0;
  let b = 0;
  let discoveries = 0;
  const splits: { step: number; rank: number }[] = [];
  for (const r of results) {
    const both = r.a !== null && r.b !== null;
    if (both) answered += 1;
    if (r.same) same += 1;
    if (r.aKnewB === true) a += 1;
    if (r.bKnewA === true) b += 1;
    const missed = (r.aKnewB === false ? 1 : 0) + (r.bKnewA === false ? 1 : 0);
    discoveries += missed;
    if (both && !r.same) splits.push({ step: r.step, rank: 2 - missed });
  }
  splits.sort((p, q) => p.rank - q.rank || p.step - q.step);
  return { answered, same, insight: { a, b }, discoveries, biggestSplits: splits.slice(0, 3).map((s) => s.step) };
}

/** A complete sentence. Never a percentage under 20 data points, never the word for how well two people fit. */
export function matchLine(same: number, of: number): string {
  const n = Number.isFinite(of) ? Math.max(0, Math.round(of)) : 0;
  const s = Number.isFinite(same) ? Math.min(n, Math.max(0, Math.round(same))) : 0;
  if (n === 0) return MATCH_LINE.none;
  if (n === 1) return s === 1 ? MATCH_LINE.oneSame : MATCH_LINE.oneDifferent;
  if (s === n) return MATCH_LINE.all(n);
  if (s === 0) return MATCH_LINE.zero(n);
  if (n < 20) return MATCH_LINE.some(s, n);
  return MATCH_LINE.somePct(s, n, Math.round((100 * s) / n));
}
