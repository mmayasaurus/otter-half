import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { emptyDrawing } from './drawing';
import { fixtureHeavy, fixtureOtter, fixtureSpiral } from './fixtures';
import { DrawerCore, WatcherCore } from './liveCore';
import { buildSnapshot, initialWatchState, isInkMsg, newSessionId, watchReduce, watchSnapshot } from './liveProtocol';
import type { InkMsg, WatchState } from './liveProtocol';
import type { Drawing, Stroke } from './types';

// Plain computing, no waiting: on a crowded machine it can take longer than the default 5 s.
vi.setConfig({ testTimeout: 30_000 });

const S = 'aaaaaa';
const A: Stroke = { color: 1, width: 1, t: 0, pts: [10, 10, 0, 90, 90, 20] };
const B: Stroke = { color: 2, width: 0, t: 100, pts: [20, 10, 0, 95, 90, 20, 99, 99, 20] };
const feed = (msgs: InkMsg[], from: WatchState = initialWatchState()): WatchState =>
  msgs.reduce((s, m) => watchReduce(s, m).state, from);
const hi = (q: number, n: number, m: 0 | 1 = 0): InkMsg => ({ k: 'hi', s: S, q, n, a: 1, m });
const whole = (q: number, i: number, s: Stroke): InkMsg => ({ k: 'b', s: S, q, i, st: [s.color, s.width, 0, s.t], p: s.pts, e: 1 });

describe('watchReduce', () => {
  it('follows strokes, undo and clear from a fresh page', () => {
    let s = feed([hi(0, 0), whole(1, 0, A), whole(2, 1, B)]);
    expect(s).toMatchObject({ synced: true, need: false, strokes: [A, B], active: null });
    s = feed([{ k: 'u', s: S, q: 3, n: 1 }], s);
    expect(s.strokes).toEqual([A]);
    expect(watchReduce(s, { k: 'c', s: S, q: 4 })).toMatchObject({ redraw: 'clear', state: { strokes: [], last: 4 } });
  });
  it('asks when it joins late, and applies what arrives before the snapshot exactly once', () => {
    let s = feed([hi(5, 1, 1)]);
    expect(s.need).toBe(true);
    const tail: InkMsg = { k: 'b', s: S, q: 6, i: 1, p: [99, 99, 20] };
    const end: InkMsg = { k: 'b', s: S, q: 7, i: 1, p: [], e: 1 };
    s = feed([tail, tail, end], s);
    const live = { ...B, pts: B.pts.slice(0, 6) };
    s = feed(buildSnapshot(S, 5, 1, [A], live, 0), s);
    expect(s).toMatchObject({ synced: true, need: false, strokes: [A, B], active: null, last: 7 });
    expect(feed([tail, end], s)).toEqual(s);
  });
  it('spots a lost batch from the next message or the next heartbeat', () => {
    const base = feed([hi(0, 0), whole(1, 0, A)]);
    expect(watchReduce(base, whole(3, 2, B)).need).toBe(true);
    expect(watchReduce(base, hi(2, 2)).need).toBe(true);
    expect(watchReduce(base, hi(1, 1)).need).toBe(false);
    const healed = feed([whole(3, 2, B), ...buildSnapshot(S, 3, 1, [A, B, B], null, 0)], base);
    expect(healed.strokes).toHaveLength(3);
    expect(healed.need).toBe(false);
  });
  it('starts over with a new drawer session', () => {
    const base = feed([hi(0, 0), whole(1, 0, A)]);
    const step = watchReduce(base, { k: 'hi', s: 'bbbbbb', q: 0, n: 0, a: 0.8, m: 0 });
    expect(step).toMatchObject({ redraw: 'full', state: { s: 'bbbbbb', strokes: [], aspect: 0.8, synced: true } });
    expect(watchReduce(base, { k: 'c', s: 'cccccc', q: 9 })).toMatchObject({ need: true, state: { strokes: [A] } });
  });
  it('joins snapshot parts in any order, times half a snapshot out, and survives a flood', () => {
    const d = fixtureHeavy();
    const parts = buildSnapshot(S, 9, 1, d.strokes, null, d.ms);
    expect(parts.length).toBeGreaterThan(2);
    expect(parts.every((p) => JSON.stringify(p).length < 16000)).toBe(true);
    expect(watchSnapshot(feed([hi(9, 300), ...[...parts].reverse()])).strokes).toEqual(d.strokes);
    const half = watchReduce(feed([hi(9, 300)]), parts[0], 0).state;
    expect(watchReduce(half, hi(9, 300), 4000).state).toMatchObject({ parts: null, need: true });
    let s = feed([hi(9, 300)]);
    for (let q = 10; q < 1500; q++) s = watchReduce(s, whole(q, 0, A)).state;
    expect(s.buffer.length).toBeLessThanOrEqual(400);
    expect(s.need).toBe(true);
  });
  it('accepts only well-formed messages', () => {
    for (const good of [hi(0, 0), whole(1, 0, A), { k: 'w', s: null, need: 1 }]) expect(isInkMsg(good)).toBe(true);
    for (const bad of [null, 5, {}, { k: 'x', s: S, q: 1 }, { k: 'b', s: S, q: 1, i: 0, p: [1, 2] }, { k: 'b', s: S, q: 1, i: 0, p: [1, -2, 0] },
      { k: 'snap', s: S, q: 1, part: 2, parts: 2, d: '', m: 0 }, { k: 'hi', s: S, q: 1.5, n: 0, a: 1, m: 0 }]) expect(isInkMsg(bad)).toBe(false);
    expect(newSessionId(() => 0.5)).toMatch(/^[a-z0-9]{6}$/);
  });
});

describe('two phones', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  /** two cores on a channel with 40 ms of delay; `lose` drops a message */
  function wire() {
    const net = { lose: (_: InkMsg): boolean => false, sent: [] as InkMsg[] };
    const now = (): number => Date.now();
    const pipe = (to: () => { receive(m: unknown): void }) => (m: InkMsg): void => {
      net.sent.push(m);
      if (net.lose(m)) return;
      const text = JSON.stringify(m);
      setTimeout(() => to().receive(JSON.parse(text)), 40);
    };
    const drawer: DrawerCore = new DrawerCore({ now, send: pipe(() => watcher) });
    const watcher: WatcherCore = new WatcherCore({ now, send: pipe(() => drawer) });
    let page: Stroke[] = [];
    const hold = (s: Stroke, points = s.pts.length / 3): Stroke => {
      const live: Stroke = { ...s, pts: s.pts.slice(0, 3) };
      drawer.strokeStart(live);
      for (let i = 1; i < points; i++) {
        live.pts.push(...s.pts.slice(i * 3, i * 3 + 3));
        vi.advanceTimersByTime(12);
      }
      return live;
    };
    const release = (live: Stroke): void => {
      page = [...page, live];
      drawer.strokeEnd(page, 0);
    };
    const draw = (d: Drawing): void => {
      for (const s of d.strokes) release(hold(s));
    };
    return { net, drawer, watcher, draw, hold, release, page: () => page, set: (p: Stroke[]) => (page = p) };
  }

  it('mirrors drawing, undo, clear and undo of the clear', () => {
    const w = wire();
    w.drawer.start();
    w.watcher.start();
    vi.advanceTimersByTime(200);
    expect([w.drawer.getStatus().connected, w.watcher.getStatus().connected]).toEqual([true, true]);
    w.draw(fixtureOtter());
    vi.advanceTimersByTime(100);
    expect(w.watcher.snapshot().strokes).toEqual(w.page());
    w.drawer.undo(w.set(w.page().slice(0, -1)), 0);
    vi.advanceTimersByTime(50);
    expect(w.watcher.snapshot().strokes).toEqual(w.page());
    w.drawer.wiped(0);
    vi.advanceTimersByTime(50);
    expect(w.watcher.snapshot().strokes).toEqual([]);
    w.drawer.adopt({ ...emptyDrawing(), strokes: w.page() });
    vi.advanceTimersByTime(700);
    expect(w.watcher.snapshot().strokes).toEqual(w.page());
  });

  it('brings a late joiner up to date in the middle of a stroke', () => {
    const w = wire();
    w.drawer.start();
    const spiral = { ...fixtureSpiral().strokes[0], t: 60000 };
    w.draw(fixtureOtter());
    const live = w.hold(spiral, 200);
    w.watcher.start();
    vi.advanceTimersByTime(1500);
    expect(w.watcher.snapshot().strokes).toEqual([...w.page(), live]);
    expect(w.watcher.getStatus()).toMatchObject({ active: true, connected: true, catchingUp: false });
    for (let i = 200; i < 400; i++) {
      live.pts.push(...spiral.pts.slice(i * 3, i * 3 + 3));
      vi.advanceTimersByTime(12);
    }
    w.release(live);
    vi.advanceTimersByTime(100);
    expect(w.watcher.snapshot().strokes.at(-1)).toEqual(spiral);
  });

  it('heals within 3 s of any single lost message', () => {
    for (let n = 0; n < 25; n++) {
      const w = wire();
      w.drawer.start();
      w.watcher.start();
      vi.advanceTimersByTime(100);
      let k = 0;
      w.net.lose = (m) => (m.k === 'b' || m.k === 'u') && k++ === n;
      w.draw(fixtureOtter());
      vi.advanceTimersByTime(3000);
      expect(w.watcher.snapshot().strokes).toEqual(w.page());
      w.drawer.stop();
      w.watcher.stop();
    }
  });

  it('takes an accidental touch back', () => {
    const w = wire();
    w.drawer.start();
    w.watcher.start();
    vi.advanceTimersByTime(100);
    w.hold(A);
    vi.advanceTimersByTime(100);
    expect(w.watcher.snapshot().strokes).toHaveLength(1);
    w.drawer.strokeCancel();
    vi.advanceTimersByTime(100);
    expect(w.watcher.snapshot().strokes).toHaveLength(0);
    expect(w.watcher.getState().need).toBe(false);
  });

  it('notices silence, stays under 22 messages a second and stops every timer', () => {
    const w = wire();
    w.drawer.start();
    w.watcher.start();
    vi.advanceTimersByTime(100);
    w.net.sent.length = 0;
    const from = Date.now();
    w.hold(fixtureSpiral().strokes[0]);
    const perSecond = w.net.sent.length / ((Date.now() - from) / 1000);
    expect(perSecond).toBeLessThan(22);
    w.drawer.stop();
    vi.advanceTimersByTime(4900);
    expect(w.watcher.getStatus().connected).toBe(true);
    vi.advanceTimersByTime(300);
    expect(w.watcher.getStatus().connected).toBe(false);
    w.watcher.stop();
    vi.advanceTimersByTime(1000);
    expect(vi.getTimerCount()).toBe(0);
  });
});
