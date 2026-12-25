import { describe, expect, it } from 'vitest';
import { detectLate, latestSent, maxSeen, newTailIds, newestPartnerId, notifyCount, showSeen, snapshotOf, unreadCount } from './cursor';
import { A, B, MIN, T0, msg } from './testkit';

describe('cursors', () => {
  it('only move forward', () => {
    expect(maxSeen(undefined, 'b')).toBe('b');
    expect(maxSeen('c', 'b')).toBe('c');
    expect(maxSeen('b', 'c')).toBe('c');
    expect(maxSeen(undefined, null)).toBeUndefined();
  });

  it('latestSent skips unsent, pending and ear rows', () => {
    const ok = msg(A, T0);
    const list = [
      ok,
      msg(B, T0 + 1),
      msg(A, T0 + 2, { unsentAt: T0 + 3, text: null }),
      msg(A, T0 + 4, { kind: 'ear', text: undefined, ear: { mode: 'hug' } }),
      msg(A, T0 + 5, {}, { pending: true }),
    ];
    expect(latestSent(list, A)?.id).toBe(ok.id);
    expect(latestSent([msg(B, T0)], A)).toBeNull();
  });

  describe('showSeen truth table', () => {
    const first = msg(A, T0);
    const last = msg(A, T0 + MIN);
    const list = [first, last];
    const at = (seen: string | null | undefined, shareSeen = true) => ({ shareSeen, seen });
    it('needs both switches and a cursor at or past my newest message', () => {
      expect(showSeen(list, A, true, at(last.id))).toBe(last.id);
      expect(showSeen(list, A, true, at(`${last.id}z`))).toBe(last.id);
      expect(showSeen(list, A, true, at(first.id))).toBeNull();
      expect(showSeen(list, A, true, at(null))).toBeNull();
      expect(showSeen(list, A, true, at(undefined))).toBeNull();
      expect(showSeen(list, A, true, undefined)).toBeNull();
    });
    it('my switch off hides theirs (reciprocity)', () => {
      expect(showSeen(list, A, false, at(last.id))).toBeNull();
    });
    it('their switch off hides it', () => {
      expect(showSeen(list, A, true, at(last.id, false))).toBeNull();
    });
    it('a pending newest message leaves "seen" under the last delivered one', () => {
      const pending = msg(A, T0 + 2 * MIN, {}, { pending: true });
      expect(showSeen([...list, pending], A, true, at(last.id))).toBe(last.id);
    });
    it('nothing of mine, nothing to show', () => {
      expect(showSeen([msg(B, T0)], A, true, at('zzzz'))).toBeNull();
    });
  });

  it('notifyCount counts my unseen, unanswered, non-unsent messages', () => {
    const b1 = msg(B, T0);
    const a1 = msg(A, T0 + 1000);
    const a2 = msg(A, T0 + 2000);
    const a3 = msg(A, T0 + 3000, { unsentAt: T0 + 4000, text: null });
    expect(notifyCount([b1, a1, a2, a3], A, undefined)).toMatchObject({ n: 2, latest: a2 });
    expect(notifyCount([b1, a1, a2], A, a1.id).n).toBe(1);
    expect(notifyCount([b1, a1, a2], A, a2.id)).toEqual({ n: 0, latest: null });
    // the partner answering resets the count even without a seen cursor
    const b2 = msg(B, T0 + 5000);
    expect(notifyCount([b1, a1, a2, b2], A, null).n).toBe(0);
    const a4 = msg(A, T0 + 6000);
    expect(notifyCount([b1, a1, a2, b2, a4], A, null)).toMatchObject({ n: 1, latest: a4 });
    expect(notifyCount([], A, undefined).n).toBe(0);
  });

  it('unreadCount and newestPartnerId', () => {
    const b1 = msg(B, T0);
    const a1 = msg(A, T0 + 1000);
    const b2 = msg(B, T0 + 2000);
    const b3 = msg(B, T0 + 3000, { unsentAt: 1, text: null });
    expect(unreadCount([b1, a1, b2, b3], A, b1.id)).toBe(1);
    expect(unreadCount([b1, a1, b2], A, undefined)).toBe(2);
    expect(unreadCount([b1, a1, b2], A, b2.id)).toBe(0);
    expect(newestPartnerId([b1, a1, b2, b3], A)).toBe(b3.id);
    expect(newestPartnerId([a1], A)).toBe('');
  });

  it('detectLate finds partner messages that surface below the known top', () => {
    const a1 = msg(A, T0);
    const lateB = msg(B, T0 + 1000); // written offline at T0+1s …
    const a2 = msg(A, T0 + 2000);
    const prev = snapshotOf([a1, a2], ['2026-12']);
    const next = [a1, lateB, a2].sort((x, y) => (x.id < y.id ? -1 : 1));
    expect(detectLate(prev, next, A)).toEqual([lateB.id]);
    // … while a normal new message at the tail is not "late"
    const tailB = msg(B, T0 + 3000);
    expect(detectLate(prev, [a1, a2, tailB], A)).toEqual([]);
    // my own late message from another device does not count
    const lateA = msg(A, T0 + 1500);
    expect(detectLate(prev, [a1, lateA, a2].sort((x, y) => (x.id < y.id ? -1 : 1)), A)).toEqual([]);
  });

  it('detectLate ignores rows that appear because an older month was just loaded', () => {
    const nov = msg(B, Date.UTC(2026, 10, 30, 10));
    const dec = msg(A, T0);
    const prev = snapshotOf([dec], ['2026-12']);
    expect(detectLate(prev, [nov, dec], A)).toEqual([]);
    expect(detectLate(snapshotOf([], ['2026-12']), [nov, dec], A)).toEqual([]);
  });

  it('newTailIds lists what arrived after the snapshot', () => {
    const a1 = msg(A, T0);
    const prev = snapshotOf([a1], ['2026-12']);
    const b1 = msg(B, T0 + 1000);
    const b2 = msg(B, T0 + 2000);
    expect(newTailIds(prev, [a1, b1, b2]).map((m) => m.id)).toEqual([b1.id, b2.id]);
    expect(newTailIds(prev, [a1])).toEqual([]);
  });
});
