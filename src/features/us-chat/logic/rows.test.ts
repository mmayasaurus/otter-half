import { describe, expect, it } from 'vitest';
import { buildRows, dayLabel, firstUnread } from './rows';
import type { Row } from './rows';
import { A, B, MIN, T0, msg } from './testkit';

// A fixed "viewer zone" of UTC+2 so local midnight differs from UTC midnight.
const dayOf = (at: number): string => new Date(at + 2 * 3_600_000).toISOString().slice(0, 10);
const opts = (readAtOpen: string | undefined) => ({ me: A, readAtOpen, dayOf, today: dayOf(T0) });
const shape = (rows: Row[]): string[] =>
  rows.map((r) => (r.type === 'msg' ? `msg:${r.pos}${r.showAvatar ? ':avatar' : ''}${r.showTime ? ':time' : ''}` : r.type === 'system' ? `system:${r.variant}` : r.type));

describe('buildRows', () => {
  it('puts a day separator before the first row of each viewer-local day', () => {
    const lateEvening = Date.UTC(2026, 11, 25, 21, 50); // 23:50 local
    const afterMidnight = Date.UTC(2026, 11, 25, 22, 5); // 00:05 local, next day
    const rows = buildRows([msg(A, lateEvening), msg(A, afterMidnight)], [], opts(''));
    expect(rows.map((r) => (r.type === 'day' ? r.day : r.type))).toEqual(['2026-12-25', 'msg', '2026-12-26', 'msg']);
    // the two messages are 15 minutes apart AND on different days: never one cluster
    expect(shape(rows).filter((s) => s.startsWith('msg'))).toEqual(['msg:single:time', 'msg:single:time']);
  });

  it('clusters consecutive messages by one author within five minutes', () => {
    const rows = buildRows(
      [msg(B, T0), msg(B, T0 + MIN), msg(B, T0 + 5 * MIN + MIN), msg(A, T0 + 7 * MIN), msg(B, T0 + 20 * MIN)],
      [], opts(undefined),
    );
    expect(shape(rows)).toEqual([
      'day', 'divider', 'msg:first', 'msg:middle', 'msg:last:avatar:time', 'msg:single:time', 'msg:single:avatar:time',
    ]);
  });

  it('breaks a cluster when the gap exceeds five minutes', () => {
    const rows = buildRows([msg(A, T0), msg(A, T0 + 5 * MIN), msg(A, T0 + 10 * MIN + 1)], [], opts(''));
    expect(shape(rows)).toEqual(['day', 'msg:first', 'msg:last:time', 'msg:single:time']);
  });

  it('system rows (unsent, ear marker, unknown kind) break clusters', () => {
    const rows = buildRows(
      [
        msg(A, T0),
        msg(A, T0 + 1000, { unsentAt: T0 + 2000, text: null }),
        msg(A, T0 + 2000),
        msg(A, T0 + 3000, { kind: 'ear', text: undefined, ear: { mode: 'listen' } }),
        msg(A, T0 + 4000, { kind: 'hologram' as never }),
        msg(A, T0 + 5000),
      ],
      [], opts(''),
    );
    expect(shape(rows)).toEqual([
      'day', 'msg:single:time', 'system:unsent', 'msg:single:time', 'system:ear', 'system:unknown', 'msg:single:time',
    ]);
  });

  it('places one "Left for you" divider before the first partner message after my cursor', () => {
    const m1 = msg(B, T0);
    const m2 = msg(A, T0 + MIN);
    const m3 = msg(B, T0 + 2 * MIN);
    const m4 = msg(B, T0 + 3 * MIN);
    const rows = buildRows([m1, m2, m3, m4], [], opts(m1.id));
    expect(shape(rows)).toEqual(['day', 'msg:single:avatar:time', 'msg:single:time', 'divider', 'msg:first', 'msg:last:avatar:time']);
    expect(firstUnread([m1, m2, m3, m4], A, m1.id)).toBe(m3.id);
    expect(firstUnread([m1, m2, m3, m4], A, m4.id)).toBeNull();
    // my own messages never count as unread, and neither do unsent ones
    expect(firstUnread([m2, msg(B, T0 + 4 * MIN, { unsentAt: 1, text: null })], A, '')).toBeNull();
  });

  it('with no cursor: divider before the oldest partner message only when there are 20 or fewer', () => {
    const twenty = Array.from({ length: 20 }, (_, i) => msg(B, T0 + i * 1000));
    expect(firstUnread(twenty, A, undefined)).toBe(twenty[0]!.id);
    const twentyOne = [...twenty, msg(B, T0 + 60_000)];
    expect(firstUnread(twentyOne, A, undefined)).toBeNull();
    expect(firstUnread([msg(A, T0)], A, undefined)).toBeNull();
  });

  it('appends outbox rows at the very end, with a day separator when the day changed', () => {
    const yesterday = T0 - 24 * 60 * MIN;
    const rows = buildRows([msg(A, yesterday)], [{ key: 'o1', count: 2, failed: false }, { key: 'o2', count: 1, failed: true }], opts(''));
    expect(shape(rows)).toEqual(['day', 'msg:single:time', 'day', 'outbox', 'outbox']);
    const sameDay = buildRows([msg(A, T0)], [{ key: 'o1', count: 1, failed: false }], opts(''));
    expect(shape(sameDay)).toEqual(['day', 'msg:single:time', 'outbox']);
    expect(buildRows([], [], opts(''))).toEqual([]);
  });
});

describe('dayLabel', () => {
  it('names today, yesterday, the previous five weekdays, then dates', () => {
    expect(dayLabel('2026-12-25', '2026-12-25')).toEqual({ kind: 'today' });
    expect(dayLabel('2026-12-24', '2026-12-25')).toEqual({ kind: 'yesterday' });
    expect(dayLabel('2026-12-23', '2026-12-25')).toEqual({ kind: 'weekday', name: 'Wednesday' });
    expect(dayLabel('2026-12-19', '2026-12-25')).toEqual({ kind: 'weekday', name: 'Saturday' });
    expect(dayLabel('2026-12-18', '2026-12-25')).toEqual({ kind: 'date' });
    expect(dayLabel('2026-12-31', '2027-01-01')).toEqual({ kind: 'yesterday' });
    expect(dayLabel('2026-12-26', '2026-12-25')).toEqual({ kind: 'date' });
  });
});
