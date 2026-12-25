import { describe, expect, it } from 'vitest';
import { clockOffset } from './devClock';

const at = new Date(2026, 4, 12, 14, 20, 0).getTime();

describe('the dev clock', () => {
  it('moves the local time of day and keeps the day', () => {
    const shown = new Date(at + (clockOffset('?clock=21:30', at) ?? 0));
    expect([shown.getDate(), shown.getHours(), shown.getMinutes()]).toEqual([12, 21, 30]);
  });
  it('can move to the morning after', () => {
    const shown = new Date(at + (clockOffset('?clock=07:30&day=1', at) ?? 0));
    expect([shown.getDate(), shown.getHours(), shown.getMinutes()]).toEqual([13, 7, 30]);
  });
  it('ignores nonsense', () => {
    expect(clockOffset('', at)).toBeNull();
    expect(clockOffset('?clock=25:00', at)).toBeNull();
    const wild = new Date(at + (clockOffset('?clock=07:30&day=4000', at) ?? 0));
    expect(wild.getDate()).toBe(12);
  });
});
