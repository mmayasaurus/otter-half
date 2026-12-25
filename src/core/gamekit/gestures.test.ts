import { beforeEach, describe, expect, it } from 'vitest';
import { createGestures, swipeDirection, type GestureEvents, type GestureOptions, type PointerSample } from './gestures';

type Logged = { [K in keyof GestureEvents]: { type: K; e: GestureEvents[K] } }[keyof GestureEvents];

let log: Logged[];
let clock: number;
let timers: Array<{ due: number; fn: () => void }>;

function setup(options: GestureOptions = {}) {
  const g = createGestures(
    {
      emit: (type, e) => void log.push({ type, e } as Logged),
      setTimer: (fn, ms) => {
        const t = { due: clock + ms, fn };
        timers.push(t);
        return t;
      },
      clearTimer: (h) => void (timers = timers.filter((t) => t !== h)),
    },
    options,
  );
  const at = (x: number, y: number, id: number): PointerSample => ({ id, x, y, time: clock });
  const wait = (ms: number) => {
    clock += ms;
    for (const t of timers.filter((x) => x.due <= clock)) {
      timers = timers.filter((x) => x !== t);
      t.fn();
    }
  };
  return {
    g,
    wait,
    down: (x: number, y: number, id = 1) => g.down(at(x, y, id)),
    move: (x: number, y: number, id = 1) => g.move(at(x, y, id)),
    up: (x: number, y: number, id = 1) => g.up(at(x, y, id)),
    cancel: (x: number, y: number, id = 1) => g.cancel(at(x, y, id)),
    /** Press, travel in `steps` equal moves over `ms`, release. */
    stroke(x0: number, y0: number, x1: number, y1: number, ms: number, steps = 5) {
      this.down(x0, y0);
      for (let i = 1; i <= steps; i++) {
        wait(ms / steps);
        this.move(x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps);
      }
      this.up(x1, y1);
    },
  };
}
const types = () => log.map((l) => l.type);
const only = <K extends keyof GestureEvents>(type: K) => log.filter((l) => l.type === type).map((l) => l.e as GestureEvents[K]);

beforeEach(() => {
  log = [];
  clock = 1000;
  timers = [];
});

describe('taps', () => {
  it('tap with a little wobble, immediately on release', () => {
    const s = setup();
    s.down(50, 50);
    s.wait(80);
    s.move(54, 53);
    s.up(54, 53);
    expect(types()).toEqual(['down', 'move', 'up', 'tap']);
    expect(only('tap')[0]).toMatchObject({ x: 54, startX: 50, count: 1, duration: 80 });
  });

  it('double tap needs the same place and a short gap', () => {
    const s = setup();
    const tap = (x: number) => (s.down(x, 50), s.wait(40), s.up(x, 50));
    tap(50);
    s.wait(120);
    tap(55);
    expect(only('doubletap')).toHaveLength(1);
    expect(only('tap').map((t) => t.count)).toEqual([1, 2]);
    s.wait(1000);
    tap(50);
    s.wait(400);
    tap(50); // too slow
    s.wait(100);
    tap(200); // too far
    expect(only('doubletap')).toHaveLength(1);
  });
});

describe('long press', () => {
  it('fires after the hold and suppresses the tap', () => {
    const s = setup();
    s.down(10, 10);
    s.wait(449);
    expect(only('longpress')).toHaveLength(0);
    s.wait(1);
    expect(only('longpress')[0]).toMatchObject({ x: 10, duration: 450 });
    s.up(10, 10);
    expect(only('tap')).toHaveLength(0);
  });

  it('is cancelled by dragging or releasing, and can be switched off', () => {
    const s = setup();
    s.down(10, 10);
    s.move(40, 10);
    s.wait(1000);
    s.up(40, 10);
    s.down(10, 10);
    s.up(10, 10);
    s.wait(1000);
    const off = setup({ longPressMs: 0 });
    off.down(10, 10);
    off.wait(5000);
    off.up(10, 10);
    expect(only('longpress')).toHaveLength(0);
  });
});

describe('drags', () => {
  it('starts past the threshold and its deltas add up to the whole movement', () => {
    const s = setup();
    s.down(0, 0);
    for (const x of [6, 14, 30, 55]) (s.wait(150), s.move(x, x / 2)); // slower than a swipe
    s.wait(10);
    s.up(60, 30);
    expect(types()).toEqual(['down', 'move', 'move', 'dragstart', 'move', 'drag', 'move', 'drag', 'up', 'dragend']);
    const parts = [...only('dragstart'), ...only('drag'), ...only('dragend')];
    expect(parts.reduce((n, d) => n + d.dx, 0)).toBe(60);
    expect(parts.reduce((n, d) => n + d.dy, 0)).toBe(30);
    expect(only('dragend')[0]).toMatchObject({ totalX: 60, totalY: 30, cancelled: false });
  });

  it('measures velocity, and a finger that rests before lifting has none', () => {
    const s = setup();
    s.stroke(0, 0, 100, 0, 100);
    expect(only('dragend')[0]!.vx).toBeCloseTo(1000, 0);
    log = [];
    s.down(0, 0);
    for (let x = 20; x <= 100; x += 20) (s.wait(20), s.move(x, 0));
    s.wait(300);
    s.up(100, 0);
    expect(only('dragend')[0]).toMatchObject({ vx: 0, vy: 0 });
  });

  it('a cancelled touch ends the drag without tap or swipe', () => {
    const s = setup();
    s.down(0, 0);
    s.wait(20);
    s.move(80, 0);
    s.cancel(80, 0);
    expect(types()).toEqual(['down', 'move', 'dragstart', 'cancel', 'dragend']);
    expect(only('dragend')[0]!.cancelled).toBe(true);
    s.down(0, 0);
    s.g.reset(clock);
    expect(s.g.pointers.size).toBe(0);
    expect(only('tap')).toHaveLength(0);
  });

  it('movement that only shows up in the release still counts', () => {
    const s = setup();
    s.down(0, 0);
    s.wait(50);
    s.up(0, 90);
    expect(only('swipe')[0]).toMatchObject({ dir: 'down', dy: 90 });
  });
});

describe('swipes', () => {
  it.each([
    ['right', 100, 10],
    ['left', -100, 20],
    ['down', 15, 100],
    ['up', -30, -100],
  ] as const)('recognises %s', (dir, dx, dy) => {
    const s = setup();
    s.stroke(200, 200, 200 + dx, 200 + dy, 120);
    expect(only('swipe')).toHaveLength(1);
    const e = only('swipe')[0]!;
    expect(e).toMatchObject({ dir, dx, dy });
    expect(e.velocity).toBeCloseTo((Math.hypot(dx, dy) / 120) * 1000, 0);
    expect(types().slice(-3)).toEqual(['up', 'dragend', 'swipe']);
  });

  it('ignores strokes that are too short or too slow', () => {
    const s = setup();
    s.stroke(0, 0, 22, 0, 60);
    s.stroke(0, 0, 200, 0, 900);
    expect(only('swipe')).toHaveLength(0);
  });

  it('swipeOnMove fires once, before the release', () => {
    const s = setup({ swipeOnMove: true });
    s.stroke(0, 0, 150, 0, 100);
    expect(only('swipe')).toHaveLength(1);
    expect(types().indexOf('swipe')).toBeLessThan(types().indexOf('up'));
  });

  it('swipeDirection prefers the larger axis', () => {
    expect([swipeDirection(3, 2), swipeDirection(-3, 2), swipeDirection(1, 2), swipeDirection(1, -2)]).toEqual(['right', 'left', 'down', 'up']);
  });
});

describe('several fingers', () => {
  it('keeps two thumbs apart', () => {
    const s = setup();
    s.down(0, 0, 1);
    s.down(300, 0, 2);
    s.wait(50);
    s.move(0, 60, 1);
    s.up(300, 0, 2);
    s.up(0, 60, 1);
    expect(only('tap').map((t) => t.id)).toEqual([2]);
    expect(only('dragend').map((d) => d.id)).toEqual([1]);
  });

  it('pinch reports scale, twist and midpoint', () => {
    const s = setup();
    s.down(100, 100, 1);
    s.down(200, 100, 2);
    s.move(300, 100, 2);
    expect(only('pinch').at(-1)).toMatchObject({ scale: 2, deltaScale: 1, rotation: 0, centerX: 200, centerY: 100 });
    s.move(100, 300, 2);
    expect(only('pinch').at(-1)!.rotation).toBeCloseTo(Math.PI / 2, 9);
    s.up(100, 300, 2);
    expect(only('pinchend')).toHaveLength(1);
    s.up(100, 100, 1);
  });

  it('a second down with the same id voids the first press', () => {
    const s = setup();
    s.down(0, 0);
    s.down(50, 50);
    expect(types()).toEqual(['down', 'cancel', 'down']);
    expect(s.g.pointers.size).toBe(1);
  });
});
