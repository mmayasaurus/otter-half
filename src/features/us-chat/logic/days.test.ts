import { describe, expect, it, vi } from 'vitest';
import { createDay } from '@/core/services';
import { dayLookup } from './days';
import { buildRows } from './rows';
import { A, B, MIN, T0, msg } from './testkit';

const HOUR = 60 * MIN;
const daysIn = (zone: string) => createDay({ now: () => T0, zone });

describe('dayLookup', () => {
  it.each(['UTC', 'Europe/Berlin', 'America/St_Johns', 'Asia/Kathmandu', 'Australia/Lord_Howe', 'Pacific/Apia'])(
    'agrees with the platform around every midnight and clock change in %s', (zone) => {
      const days = daysIn(zone);
      const dayOf = dayLookup(days);
      for (let at = Date.UTC(2026, 2, 20); at < Date.UTC(2026, 3, 8); at += 7 * MIN + 13_000) expect(dayOf(at)).toBe(days.key(at));
      const midnight = days.startOf('2026-10-25');
      for (const at of [midnight - 1, midnight, midnight + 1]) expect(dayOf(at)).toBe(days.key(at));
    },
  );

  it('asks about a long thread once, and about one more message once at most', () => {
    const days = daysIn('Europe/Madrid');
    const key = vi.fn(days.key);
    const pass = (messages: ReturnType<typeof msg>[]) =>
      buildRows(messages, [], { me: A, readAtOpen: '', dayOf: dayLookup({ key, zone: days.zone }), today: '2026-12-25' });
    // three thousand messages in five hours
    const thread = Array.from({ length: 3000 }, (_, i) => msg(i % 3 ? A : B, T0 + i * 6000));
    pass(thread);
    expect(key.mock.calls.length).toBeLessThanOrEqual(21);
    key.mockClear();
    pass([...thread, msg(A, T0 + 6 * HOUR)]);
    expect(key).toHaveBeenCalledTimes(1);
  });

  it('starts over when the phone is in another zone', () => {
    const at = Date.UTC(2026, 11, 25, 23, 30);
    expect(dayLookup(daysIn('UTC'))(at)).toBe('2026-12-25');
    expect(dayLookup(daysIn('Asia/Tokyo'))(at)).toBe('2026-12-26');
    expect(dayLookup(daysIn('UTC'))(at)).toBe('2026-12-25');
  });
});
