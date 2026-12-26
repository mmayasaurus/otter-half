import { describe, expect, it } from 'vitest';
import { ASK_AGAIN_MS, createGateClock } from './gate-clock';

const T0 = 1_700_000_000_000;
const HOUR = 3_600_000;

/** A phone with a clock that can be set, sleep that stops the monotonic clock, and a server that knows the truth. */
function phone(o: { wallError?: number; offline?: boolean; trip?: number } = {}) {
  const p = { real: 0, asleep: 0, wallError: o.wallError ?? 0, offset: 0, offline: o.offline ?? false, asked: 0 };
  const wall = (): number => T0 + p.real + p.wallError;
  const clock = createGateClock({
    wall, mono: () => p.real - p.asleep, estimate: () => wall() + p.offset,
    ask: async () => {
      p.asked += 1;
      p.real += o.trip ?? 0;
      return p.offline ? null : T0 + p.real;
    },
  });
  const settle = async (): Promise<void> => { clock.check(); for (let i = 0; i < 5; i++) await Promise.resolve(); };
  return { p, clock, settle, off: () => clock.read() - (T0 + p.real) };
}

describe('the gate clock', () => {
  it('uses the SDK estimate until the server has answered, then counts on from its answer', async () => {
    const { p, clock, settle, off } = phone({ wallError: 3 * HOUR });
    expect(off()).toBe(3 * HOUR);
    await settle();
    expect(off()).toBe(0);
    p.real += HOUR;
    expect(off()).toBe(0);
    await settle();
    expect(p.asked).toBe(1); // nothing changed, so nothing to ask
    expect(clock.version()).toBe(1);
  });
  it('takes the answer as the time of its arrival, however long the trip was', async () => {
    const { settle, off } = phone({ wallError: HOUR, trip: 4_000 });
    await settle();
    expect(off()).toBe(0);
  });
  it('a clock moved forwards or back while the app is open changes nothing, before or after the server answers', async () => {
    for (const jump of [3 * HOUR, -3 * HOUR, 5 * 60_000]) {
      const { p, settle, off } = phone();
      await settle();
      p.wallError = jump;
      expect(off()).toBe(0);
      await settle();
      expect(off()).toBe(0);
      expect(p.asked).toBe(2);
    }
  });
  it('after sleep it is late, never early, until the server answers', async () => {
    const { p, settle, off } = phone();
    await settle();
    p.real += 8 * HOUR;
    p.asleep += 8 * HOUR;
    expect(off()).toBe(-8 * HOUR);
    await settle();
    expect(off()).toBe(0);
  });
  it('out of range after sleep, the phone\'s own time counts, so a letter that is due still opens', async () => {
    const { p, settle, off } = phone();
    await settle();
    p.offline = true;
    p.real += 8 * HOUR;
    p.asleep += 8 * HOUR;
    await settle();
    expect(off()).toBe(0);
  });
  it('out of range, a clock set back never closes what time has already opened', async () => {
    const { p, settle, off } = phone();
    await settle();
    p.offline = true;
    p.wallError = -3 * HOUR;
    await settle();
    expect(off()).toBe(0);
  });
  it('back in range the server is asked again, but not in a loop', async () => {
    const { p, settle, off } = phone({ offline: true, wallError: HOUR });
    await settle();
    await settle();
    expect(p.asked).toBe(1);
    p.offline = false;
    p.real += ASK_AGAIN_MS;
    await settle();
    expect(p.asked).toBe(2);
    expect(off()).toBe(0);
  });
  it('tells whoever is waiting when an answer has moved the reading', async () => {
    const { clock, settle } = phone();
    let told = 0;
    const off = clock.subscribe(() => { told += 1; });
    await settle();
    expect(told).toBe(1);
    off();
  });
});
