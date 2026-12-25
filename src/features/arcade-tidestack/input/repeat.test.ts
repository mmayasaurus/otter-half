import { describe, expect, it } from 'vitest';
import { IN } from '../rules';
import { createHoldRepeat, createInputQueue } from './repeat';

function rig(delay = 10, every = 3) {
  const out: Array<[number, number]> = [];
  let step = 0;
  const hold = createHoldRepeat((code) => out.push([step, code]), () => ({ delay, every }));
  return { out, hold, tick: (n: number) => { for (let i = 0; i < n; i++) { step += 1; hold.tick(); } } };
}

describe('hold to repeat', () => {
  it('fires at once, waits the delay, then repeats at the chosen pace', () => {
    const { out, hold, tick } = rig(10, 3);
    hold.press(IN.LEFT);
    tick(17);
    expect(out).toEqual([[0, 1], [10, 1], [13, 1], [16, 1]]);
    hold.release(IN.LEFT);
    tick(20);
    expect(out).toHaveLength(4);
  });

  it('follows changed timings', () => {
    const { out, hold, tick } = rig(6, 1);
    hold.press(IN.RIGHT);
    tick(8);
    expect(out.map(([s]) => s)).toEqual([0, 6, 7, 8]);
  });

  it('lets the latest side win and hands back to the other', () => {
    const { out, hold, tick } = rig(6, 2);
    hold.press(IN.LEFT);
    hold.press(IN.RIGHT);
    tick(6);
    expect(out.at(-1)).toEqual([6, IN.RIGHT]);
    hold.release(IN.RIGHT);
    tick(6);
    expect(out.at(-1)).toEqual([12, IN.LEFT]);
    hold.releaseAll();
    expect(hold.held(IN.LEFT)).toBe(false);
  });

  it('steps down every three steps with no delay', () => {
    const { out, hold, tick } = rig();
    hold.press(IN.DOWN);
    tick(6);
    expect(out).toEqual([[0, 5], [3, 5], [6, 5]]);
  });

  it('does not repeat a drop or a turn', () => {
    const { out, hold, tick } = rig();
    hold.press(IN.DROP);
    hold.press(IN.CW);
    tick(60);
    expect(out).toHaveLength(2);
  });
});

describe('the input queue', () => {
  it('swallows drops in the first six steps after a spawn', () => {
    const q = createInputQueue();
    q.push(IN.LEFT);
    q.push(IN.DROP);
    expect(q.take(5)).toEqual([IN.LEFT]);
    q.push(IN.DROP);
    expect(q.take(6)).toEqual([IN.DROP]);
  });

  it('passes at most eight a step and carries the rest', () => {
    const q = createInputQueue();
    for (let i = 0; i < 11; i++) q.push(IN.RIGHT);
    expect(q.take(20)).toHaveLength(8);
    expect(q.take(20)).toHaveLength(3);
    q.push(IN.LEFT);
    q.clear();
    expect(q.take(20)).toHaveLength(0);
  });
});
