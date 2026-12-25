import { expect, it } from 'vitest';
import { asleepUntil, lastNight, minutesOfDay, pick, raftKey, timeOfDay } from './night';

const at = (d: number, h: number, m = 0): number => new Date(2026, 11, d, h, m).getTime();

it('sleeps eight hours or until morning, whichever is later', () => {
  expect(asleepUntil(at(25, 20))).toBe(at(26, 5));
  expect(asleepUntil(at(25, 22, 30))).toBe(at(26, 6, 30));
  expect(asleepUntil(at(26, 1))).toBe(at(26, 9));
  expect(asleepUntil(at(26, 4, 30))).toBe(at(26, 12, 30));
  expect(asleepUntil(at(26, 5))).toBe(at(27, 5));
});
it('names last night', () => {
  expect(lastNight(at(25, 23))).toBe('2026-12-24');
  expect(lastNight(at(26, 1, 30))).toBe('2026-12-24');
  expect(lastNight(at(26, 9))).toBe('2026-12-25');
  expect(lastNight(at(1, 9))).toBe('2026-11-30');
});
it('picks the scene', () => {
  expect(raftKey({ state: 'open', mine: false })).toBe('open');
  expect(raftKey({ state: 'kelp-solo', mine: false })).toBe('theirs');
  expect(raftKey({ state: 'kelp-solo', mine: true })).toBe('mine');
  expect(raftKey({ state: 'rafted', mine: true })).toBe('rafted');
});
it('reads the light', () => {
  expect([4, 5, 8, 17, 20].map((h) => timeOfDay(at(25, h)))).toEqual(['night', 'dawn', 'day', 'dusk', 'night']);
  expect(minutesOfDay(at(25, 21, 30))).toBe(1290);
});
it('keeps one line a night', () => {
  const list = ['a', 'b', 'c', 'd', 'e'];
  expect(pick(list, '2026-12-25')).toBe(pick(list, '2026-12-25'));
  expect(new Set(Array.from({ length: 40 }, (_, i) => pick(list, `n${i}`))).size).toBe(5);
});
