import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RETRY_MS, createSyncStore } from './sync-logic';

const C = 'x.answers';
function setup(online = true) {
  const net = { online, cb: (): void => {}, asked: [] as { coll: string; answer: (ok: boolean) => void; fail: () => void }[] };
  const store = createSyncStore({
    online: () => net.online,
    onConnection: (cb) => { net.cb = cb; return () => {}; },
    refresh: (coll) => new Promise((resolve, reject) => { net.asked.push({ coll, answer: resolve, fail: () => reject(new Error('signed out')) }); }),
  });
  const turn = (on: boolean): void => { net.online = on; net.cb(); };
  const settle = (): Promise<unknown> => vi.advanceTimersByTimeAsync(0);
  return { net, store, turn, settle };
}
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('sync store', () => {
  it('is current only once the server has answered', async () => {
    const { net, store, settle } = setup();
    const cb = vi.fn();
    store.watch(C, cb);
    expect(store.isCurrent(C)).toBe(false);
    net.asked[0]!.answer(true);
    await settle();
    expect(store.isCurrent(C)).toBe(true);
    expect(cb).toHaveBeenCalledTimes(1);
  });
  it('asks once however many hooks watch, and not again when a screen is reopened', async () => {
    const { net, store, settle } = setup();
    const off = store.watch(C, () => {});
    store.watch(C, () => {})();
    net.asked[0]!.answer(true);
    await settle();
    off();
    store.watch(C, () => {});
    expect(net.asked).toHaveLength(1);
    expect(store.isCurrent(C)).toBe(true);
  });
  it('keeps collections apart', async () => {
    const { net, store, settle } = setup();
    store.watch(C, () => {});
    store.watch('y.answers', () => {});
    net.asked[1]!.answer(true);
    await settle();
    expect([store.isCurrent(C), store.isCurrent('y.answers')]).toEqual([false, true]);
  });
  it('is never current offline; losing the connection resets it and the next one asks again', async () => {
    const { net, store, turn, settle } = setup(false);
    const cb = vi.fn();
    store.watch(C, cb);
    expect(net.asked).toHaveLength(0);
    turn(true);
    net.asked[0]!.answer(true);
    await settle();
    turn(false);
    expect(store.isCurrent(C)).toBe(false);
    expect(cb).toHaveBeenCalledTimes(2);
    turn(true);
    expect(store.isCurrent(C)).toBe(false);
    expect(net.asked).toHaveLength(2);
  });
  it('ignores an answer that belongs to an earlier connection', async () => {
    const { net, store, turn, settle } = setup();
    store.watch(C, () => {});
    turn(false);
    turn(true);
    net.asked[0]!.answer(true);
    await settle();
    expect(store.isCurrent(C)).toBe(false);
    net.asked[1]!.answer(true);
    await settle();
    expect(store.isCurrent(C)).toBe(true);
  });
  it('tries again after a failed or refused answer, but not for a screen that has gone', async () => {
    const { net, store, settle } = setup();
    const off = store.watch(C, () => {});
    net.asked[0]!.answer(false);
    await settle();
    expect(store.isCurrent(C)).toBe(false);
    await vi.advanceTimersByTimeAsync(RETRY_MS);
    expect(net.asked).toHaveLength(2);
    net.asked[1]!.fail();
    await settle();
    off();
    await vi.advanceTimersByTimeAsync(RETRY_MS);
    expect(net.asked).toHaveLength(2);
  });
});
