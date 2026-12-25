import { afterEach, describe, expect, it, vi } from 'vitest';
import { decodePoints, encodePoints } from './codec';
import { DOC_WAIT, MAX_BATCH, SEND_EVERY, SILENCE, createRemote, createSender } from './live';
import type { LiveMsg, Pt } from './types';

const line = (n: number): Pt[] => Array.from({ length: n }, (_, i) => ({ x: i * 3, y: 30 }));
const part = (sid: string, pts: Pt[], d = 'd1'): LiveMsg => ({ t: 's', d, sid, pen: 'coral', w: 2, p: encodePoints(pts) });

describe('receiving', () => {
  it('collects points and holds the preview until its document is painted', () => {
    const r = createRemote('d1');
    expect(r.apply(part('a', line(2)), 0)).toBe(true);
    expect(r.apply(part('a', line(3)), 10)).toBe(true);
    expect(r.strokes()[0].pts).toHaveLength(5);
    expect(r.tip()).toEqual({ x: 6, y: 30, down: true });
    r.apply({ t: 'e', d: 'd1', sid: 'a', id: 'doc' }, 20);
    r.settle(() => false);
    expect(r.strokes()).toHaveLength(1);
    expect(r.tip()?.down).toBe(false);
    r.settle((id) => id === 'doc');
    expect(r.strokes()).toHaveLength(0);
  });
  it('ignores other doodles, unknown strokes and broken points', () => {
    const r = createRemote('d1');
    expect(r.apply(part('a', line(2), 'other'), 0)).toBe(false);
    expect(r.apply({ t: 'x', d: 'd1', sid: 'nobody' }, 0)).toBe(false);
    expect(r.apply({ ...part('a', []), p: '???' } as LiveMsg, 0)).toBe(false);
    expect(r.strokes()).toHaveLength(0);
  });
  it('drops a cancelled stroke at once, a silent one after 4 s, an undelivered one after 5 s', () => {
    const r = createRemote('d1');
    r.apply(part('a', line(2)), 0);
    r.apply({ t: 'x', d: 'd1', sid: 'a' }, 1);
    expect(r.strokes()).toHaveLength(0);
    r.apply(part('b', line(2)), 0);
    r.apply(part('c', line(2)), 0);
    r.apply({ t: 'e', d: 'd1', sid: 'c', id: 'doc' }, 0);
    expect(r.prune(SILENCE - 1)).toBe(false);
    expect(r.prune(SILENCE)).toBe(true);
    expect(r.strokes().map((s) => s.sid)).toEqual(['c']);
    r.prune(DOC_WAIT);
    expect(r.strokes()).toHaveLength(0);
  });
});

describe('sending', () => {
  afterEach(() => void vi.useRealTimers());
  it('sends small batches on a beat, and everything left before the end', () => {
    vi.useFakeTimers();
    const out: LiveMsg[] = [];
    const s = createSender('d1', (m) => out.push(m), () => 'sid');
    s.begin('kelp', 1);
    for (const p of line(MAX_BATCH + 10)) s.add(p);
    vi.advanceTimersByTime(SEND_EVERY);
    expect(out).toHaveLength(1);
    s.end('doc');
    expect(out.map((m) => m.t)).toEqual(['s', 's', 'e']);
    const points = out.flatMap((m) => (m.t === 's' ? decodePoints(m.p) : []));
    expect(points).toHaveLength(MAX_BATCH + 10);
    vi.advanceTimersByTime(1000);
    expect(out).toHaveLength(3);
  });
  it('says so when a stroke is given up', () => {
    const out: LiveMsg[] = [];
    const s = createSender('d1', (m) => out.push(m), () => 'sid');
    s.cancel();
    expect(out).toHaveLength(0);
    s.begin('ink', 3);
    s.cancel();
    expect(out).toEqual([{ t: 'x', d: 'd1', sid: 'sid' }]);
  });
});
