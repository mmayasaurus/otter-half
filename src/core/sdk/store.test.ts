// The watch over IndexedDB: a request that never answers fails, a page that was frozen for a while does not.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { orHang } from './store';

describe('orHang', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('passes an answer on and leaves no timer behind', async () => {
    await expect(orHang(Promise.resolve(7))).resolves.toBe(7);
    await expect(orHang(Promise.reject(new Error('full')))).rejects.toThrow('full');
    await vi.advanceTimersByTimeAsync(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('gives up after ten seconds of a running page', async () => {
    const result = orHang(new Promise<never>(() => undefined)).catch((error: Error) => error.message);
    await vi.advanceTimersByTimeAsync(9_900);
    expect(vi.getTimerCount()).toBe(1);
    await vi.advanceTimersByTimeAsync(200);
    await expect(result).resolves.toBe('IndexedDB did not answer');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('one overdue tick after a long sleep is not ten seconds of silence', async () => {
    let answer: (value: string) => void = () => undefined;
    const result = orHang(new Promise<string>((resolve) => (answer = resolve)));
    vi.advanceTimersToNextTimer(); // the page wakes up: the overdue tick comes first, the answer right behind it
    answer('here');
    await expect(result).resolves.toBe('here');
  });
});
