import { describe, expect, it } from 'vitest';
import { createSnapshotReceiver, createSnapshotSequencer, dropAcked, jsonSize, replay } from './snapshots';

describe('snapshot sequencing', () => {
  it('numbers frames from 1 inside a stream and restarts for a new stream', () => {
    const tx = createSnapshotSequencer<{ n: number }>();
    tx.begin('h.1.1');
    expect(tx.next({ n: 1 })).toEqual({ x: 'h.1.1', q: 1, k: 0, d: { n: 1 } });
    expect(tx.next({ n: 2 }).q).toBe(2);
    tx.begin('h.1.2');
    expect(tx.next({ n: 0 })).toMatchObject({ x: 'h.1.2', q: 1, k: 0 });
  });

  it('acknowledges guest inputs once, in order, and reports duplicates', () => {
    const tx = createSnapshotSequencer<number>();
    tx.begin('s');
    expect(tx.ack(1)).toBe(true);
    expect(tx.ack(2)).toBe(true);
    expect(tx.ack(2)).toBe(false);
    expect(tx.ack(1)).toBe(false);
    expect(tx.next(0).k).toBe(2);
    expect(tx.acked).toBe(2);
  });

  it('the receiver keeps only the newest frame (latest wins) and drops stale or duplicate ones', () => {
    const tx = createSnapshotSequencer<number>();
    const rx = createSnapshotReceiver<number>();
    tx.begin('s1');
    const f1 = tx.next(10);
    const f2 = tx.next(20);
    const f3 = tx.next(30);
    expect(rx.accept(f1)).toBe('new-stream');
    expect(rx.accept(f3)).toBe('applied');
    expect(rx.accept(f2)).toBe('stale');
    expect(rx.accept(f3)).toBe('stale');
    expect(rx.state).toBe(30);
    expect(rx.seq).toBe(3);
  });

  it('a new stream replaces the old one even with a lower sequence number', () => {
    const rx = createSnapshotReceiver<string>();
    rx.accept({ x: 'old', q: 40, k: 7, d: 'old-state' });
    expect(rx.accept({ x: 'new', q: 1, k: 0, d: 'fresh' })).toBe('new-stream');
    expect(rx.state).toBe('fresh');
    expect(rx.acked).toBe(0);
    expect(rx.accept({ x: 'new', q: 2, k: 1, d: 'next' })).toBe('applied');
    rx.reset();
    expect(rx.state).toBeNull();
    expect(rx.stream).toBe('');
  });

  it('replays unacknowledged inputs on top of a snapshot (prediction)', () => {
    const add = (s: number, p: { input: number }): number => s + p.input;
    const pending = [
      { n: 1, input: 1, at: 1 },
      { n: 2, input: 10, at: 2 },
      { n: 3, input: 100, at: 3 },
    ];
    expect(replay(0, pending, add)).toBe(111);
    // The host has applied inputs 1 and 2: its snapshot already contains them.
    const left = dropAcked(pending, 2);
    expect(left).toEqual([{ n: 3, input: 100, at: 3 }]);
    expect(replay(11, left, add)).toBe(111);
    expect(replay(111, dropAcked(pending, 3), add)).toBe(111);
  });

  it('estimates the wire size of a snapshot', () => {
    expect(jsonSize({ a: 1 })).toBe(7);
    expect(jsonSize('é🦦')).toBe(8); // bytes on the wire, not characters
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    expect(jsonSize(circular)).toBe(Number.POSITIVE_INFINITY);
  });
});
