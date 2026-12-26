// Two verdicts side by side (spec 4.7). Never an average, never a tally.
import { rng } from '@/core/gamekit';
import { LINES, type Band } from '../copy';
import type { Verdict, VerdictDraft } from '../types';

/** A body worth showing: one to five otters. */
export function readVerdict(body: VerdictDraft | undefined): Verdict | null {
  const n = body?.otters;
  return body && (n === 1 || n === 2 || n === 3 || n === 4 || n === 5) ? { otters: n, ...(body.line ? { line: body.line } : {}) } : null;
}

export function verdictBand(a: number, b: number): Band {
  const d = Math.abs(a - b);
  if (d === 0) return 'twin';
  if (d === 1) return 'near';
  return d < 4 ? 'split' : 'shores';
}

/** The line under the headline: the same on both phones, whoever counts as a and b. */
export const lineFor = (pairId: string, a: number, b: number): string => rng(pairId).pick(LINES[verdictBand(a, b)]);

/** My line may be a spoiler while my partner is still on it, so it waits a month then instead of three days. */
export const lapseFor = (partnerDone: boolean): number => (partnerDone ? 72 : 720);
