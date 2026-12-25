import { describe, expect, it } from 'vitest';
import { toastPlan, type UnseenTier } from '../toastPlan';

const NOW = 1_000_000_000_000;
const HOUR = 3_600_000;
const tier = (n: number, ageHours = 0): UnseenTier => ({ docId: `a.k${n}`, k: '1', at: NOW - ageHours * HOUR - (9 - n), title: `Stone ${n}` });
const plan = (unseen: UnseenTier[], over = {}) => toastPlan({ unseen, now: NOW, enabled: true, hold: false, ...over });

describe('toastPlan', () => {
  it('has nothing to say about nothing', () => {
    expect(plan([])).toEqual({ kind: 'none' });
  });
  it('settles silently when toasts are off, even on a quiet screen', () => {
    expect(plan([tier(1)], { enabled: false, hold: true })).toMatchObject({ kind: 'silent', tiers: [{ docId: 'a.k1' }] });
  });
  it('waits for quiet screens', () => {
    expect(plan([tier(1)], { hold: true })).toEqual({ kind: 'hold' });
  });
  it('shows up to three one by one, oldest first', () => {
    expect(plan([tier(3), tier(1), tier(2)])).toMatchObject({ kind: 'single', tier: { docId: 'a.k1' } });
  });
  it('folds four or more into one', () => {
    expect(plan([1, 2, 3, 4].map((n) => tier(n)))).toMatchObject({ kind: 'summary', reveal: false, tiers: { length: 4 } });
  });
  it('folds anything older than two days', () => {
    expect(plan([tier(1, 47)]).kind).toBe('single');
    expect(plan([tier(1, 49), tier(2)])).toMatchObject({ kind: 'summary', tiers: { length: 2 } });
  });
  it('announces the chapter with whatever was raised before it opened', () => {
    expect(plan([tier(1)], { revealAt: NOW })).toMatchObject({ kind: 'summary', reveal: true });
    expect(plan([tier(1)], { revealAt: NOW - 5 * HOUR }).kind).toBe('single');
  });
});
