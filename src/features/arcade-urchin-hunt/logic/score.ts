// Quick Dip: one comparable number for every attempt (milliseconds, lower is better).

/** 59:59.000 — the longest time the arcade shows. */
export const QUICK_CAP_MS = 3_599_000;
export const OUCH_COST_MS = 15_000;
export const HINT_COST_MS = 10_000;
export const LEFT_COST_MS = 6_000;

export interface QuickRun {
  activeMs: number;
  ouches: number;
  hints: number;
  /** Safe cells still covered at the end: 0 for a cleared pool. */
  safeCellsLeft: number;
}

export function quickScore(run: QuickRun): number {
  const raw = Math.round(run.activeMs) + OUCH_COST_MS * run.ouches + HINT_COST_MS * run.hints + LEFT_COST_MS * run.safeCellsLeft;
  return Math.max(0, Math.min(QUICK_CAP_MS, raw));
}
