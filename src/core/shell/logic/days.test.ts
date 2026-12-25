import { describe, expect, it } from 'vitest';
import { groupByDay } from './days';

describe('groupByDay', () => {
  it('keeps order and starts a group whenever the day changes', () => {
    const groups = groupByDay([25, 23, 14, 3], (n) => n, (ts) => String(Math.floor(ts / 10)));
    expect(groups).toEqual([
      { key: '2', at: 25, items: [25, 23] },
      { key: '1', at: 14, items: [14] },
      { key: '0', at: 3, items: [3] },
    ]);
    expect(groupByDay([], (n: number) => n, String)).toEqual([]);
  });
});
