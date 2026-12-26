import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { SEA_AFTER_MS, createSeaWatch } from './sea';

vi.mock('@/core/sdk', () => ({ connection: { get: () => ({ online: true }), subscribe: () => () => undefined } }));

const world = { online: true, visible: true };
let tell: () => void;
const start = () => {
  const watch = createSeaWatch({ online: () => world.online, visible: () => world.visible, listen: (fn) => void (tell = fn) });
  const seen: boolean[] = [];
  watch.subscribe(() => seen.push(watch.get()));
  return { watch, seen };
};
const change = (next: Partial<typeof world>) => {
  Object.assign(world, next);
  tell();
};
beforeEach(() => {
  vi.useFakeTimers();
  Object.assign(world, { online: true, visible: true });
});
afterEach(() => void vi.useRealTimers());

it('a one-second blip changes nothing', () => {
  const { watch, seen } = start();
  change({ online: false });
  vi.advanceTimersByTime(1000);
  expect(watch.get()).toBe(false);
  change({ online: true });
  vi.advanceTimersByTime(60_000);
  expect(watch.get()).toBe(false);
  expect(seen).toEqual([]);
});

it('two seconds without a connection is at sea, and coming back ends it at once', () => {
  const { watch, seen } = start();
  change({ online: false });
  vi.advanceTimersByTime(1500);
  tell(); // other news about the connection does not start the wait again
  vi.advanceTimersByTime(SEA_AFTER_MS - 1500);
  expect(watch.get()).toBe(true);
  change({ online: true });
  expect(watch.get()).toBe(false);
  expect(seen).toEqual([true, false]);
});

it('a cold start is not at sea until two seconds have passed', () => {
  world.online = false;
  const { watch } = start();
  expect(watch.get()).toBe(false);
  vi.advanceTimersByTime(SEA_AFTER_MS);
  expect(watch.get()).toBe(true);
});

it('time in the background does not count', () => {
  const { watch, seen } = start();
  change({ online: false, visible: false });
  vi.advanceTimersByTime(60_000);
  change({ visible: true });
  vi.advanceTimersByTime(1000);
  change({ online: true });
  expect(watch.get()).toBe(false);
  expect(seen).toEqual([]);
});
