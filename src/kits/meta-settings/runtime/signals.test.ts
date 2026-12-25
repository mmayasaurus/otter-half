import { expect, it, vi } from 'vitest';

vi.mock('@/core/prefs', () => ({ getPref: () => [], setPref: () => undefined }));
const { KEEP_DAYS, summarize, withSample } = await import('./signals');

const day = (n: number) => `2026-${String(1 + Math.floor(n / 28)).padStart(2, '0')}-${String(1 + (n % 28)).padStart(2, '0')}`;
const sample = (n: number, on = false) => ({ day: day(n), tucked: on, bothIn: on, ceiling: on });

it('keeps one entry a day, remembers what was true earlier, and forgets the oldest', () => {
  expect(withSample([sample(0, true)], sample(0))).toEqual([sample(0, true)]);
  let list = [sample(0)];
  for (let i = 1; i < 80; i++) list = withSample(list, sample(i));
  expect(list).toHaveLength(KEEP_DAYS);
  expect(list.at(-1)?.day).toBe(day(79));
});

it('sums up the last 28 sampled days', () => {
  const list = Array.from({ length: 40 }, (_, i) => sample(i, i >= 26));
  expect(summarize(list)).toEqual({ days: 28, tuckedShare: 0.5, bothInShare: 0.5, ceilingDays: 14 });
  expect(summarize([])).toEqual({ days: 0, tuckedShare: 0, bothInShare: 0, ceilingDays: 0 });
});
