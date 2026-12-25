// Timing of animator steps. Pure, so the table in the README is what really happens.
import type { CardAnim, Comfort } from './types';

export const STAGGER_MS = 70;
export const DEFAULT_GAP_MS = 80;
export const REDUCED_MS = 150;
export const RIFFLE_MS = 260;

/** Milliseconds at normal speed. */
export const STEP_MS: Record<CardAnim['t'], number> = {
  deal: 220,
  draw: 300,
  play: 300,
  discard: 280,
  flip: 280,
  collect: 350,
  bounce: 0,
};

export interface PlannedStep {
  start: number;
  duration: number;
}

export function speedFactor(speed: Exclude<Comfort['speed'], 'off'>): number {
  return 1 / speed;
}

/** When each step starts and how long it takes, plus the end of the last one. */
export function planTimeline(
  steps: readonly Pick<CardAnim, 't' | 'stagger'>[],
  o: { speed: Exclude<Comfort['speed'], 'off'>; gapMs?: number; reduced?: boolean; leadMs?: number },
): { steps: PlannedStep[]; total: number } {
  const k = speedFactor(o.speed);
  const gap = Math.max(0, o.gapMs ?? DEFAULT_GAP_MS) * k;
  const out: PlannedStep[] = [];
  let end = (o.leadMs ?? 0) * k;
  steps.forEach((s, i) => {
    const previous = out[i - 1];
    const start = !previous ? end : s.stagger ? previous.start + STAGGER_MS * k : end + gap;
    const duration = (o.reduced && s.t !== 'bounce' ? REDUCED_MS : STEP_MS[s.t]) * k;
    out.push({ start, duration });
    end = Math.max(end, start + duration);
  });
  return { steps: out, total: end };
}
