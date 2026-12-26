import { describe, expect, it } from 'vitest';
import { FADE_MS, fadedPrep, isFaded, toPay, unstamped } from './chores';
import { DAY, ME, NOW, own, pair, room } from './fixtures';

const held = (id: string, endedAt: number) => room(id, { startedAt: endedAt - 300_000, endedAt, endedHow: 'finished', together: true });

describe('the Collector', () => {
  it('pays one shared moment a week, for the first check that finished', () => {
    const c = own('2026-W52-1', NOW - 2 * DAY, NOW - DAY);
    const pay = toPay([held('2026-W52-r1', NOW), c, held('2026-W51-r1', NOW - 6 * DAY)], new Map([[c.id, pair.revealed()]]), NOW);
    expect(pay.together.map((x) => x.id)).toEqual(['2026-W51-r1', '2026-W52-1']);
    expect(pay.halves).toEqual(['2026-W51-r1', '2026-W52-r1']);
  });
  it('leaves old, short and unfinished ones alone', () => {
    const quick = room('2026-W52-r1', { startedAt: NOW - 60_000, endedAt: NOW, endedHow: 'finished', together: true });
    expect(toPay([held('2026-W50-r1', NOW - 15 * DAY), quick, own('2026-W52-1', NOW)], new Map(), NOW)).toEqual({ together: [], halves: [] });
  });
  it('repairs a tuck-in that was cut short', () => {
    const pairs = new Map([['2026-W52-1', pair.mineOnly()], ['2026-W52-2', pair.mineOnly()], ['2026-W52-3', pair.theirsOnly()], ['2026-W52-4', pair.mineOnly()]]);
    expect(unstamped([own('2026-W52-2', NOW), own('2026-W52-4', undefined, undefined, { deletedAt: NOW })], pairs, ME)).toEqual([{ id: '2026-W52-1', week: '2026-W52', n: 1, at: NOW }]);
  });
  it('fades after thirty days, not before', () => {
    expect(isFaded(NOW - FADE_MS, NOW)).toBe(false);
    expect(isFaded(NOW - FADE_MS - 1, NOW)).toBe(true);
    const note = (id: string, usedIn?: string) => ({ id, data: { v: 1 as const, text: 'x', at: 0, ...(usedIn ? { usedIn } : {}) } });
    const checks = [own('2026-W47-1', NOW - 31 * DAY), own('2026-W51-1', NOW - 5 * DAY)];
    expect(fadedPrep([note('a'), note('b', '2026-W47-1'), note('c', '2026-W51-1'), note('d', '2026-W40-1')], checks, ME, NOW)).toEqual(['b', 'd']);
  });
});
