import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDocsLoader } from './loader';
import type { DocsPage, DocsQuery } from './protocol';

const page = (seq: number): DocsPage => ({ seq, reset: false, more: false, docs: [] });
const q = (coll: string): DocsQuery => ({ coll, since: 0 });

describe('docs loader', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('answers what is asked within one window with one request', async () => {
    const ask = vi.fn(async (qs: DocsQuery[]) => qs.map((_, i) => page(i)));
    const load = createDocsLoader(ask, { max: 200 });
    const first = load(q('a'));
    await vi.advanceTimersByTimeAsync(10);
    const second = load(q('b'));
    await vi.advanceTimersByTimeAsync(5);
    expect(await Promise.all([first, second])).toEqual([page(0), page(1)]);
    expect(ask).toHaveBeenCalledTimes(1);
  });

  it('collects while a request is on its way, but not for ever', async () => {
    const answers: Array<() => void> = [];
    const ask = vi.fn((qs: DocsQuery[]) => new Promise<DocsPage[]>((done) => answers.push(() => done(qs.map(() => page(1))))));
    const load = createDocsLoader(ask, { max: 200, patience: 1_000 });
    void load(q('a'));
    await vi.advanceTimersByTimeAsync(15);
    void load(q('b'));
    await vi.advanceTimersByTimeAsync(300);
    void load(q('c'));
    expect(ask).toHaveBeenCalledTimes(1);
    answers[0]!();
    await vi.advanceTimersByTimeAsync(1);
    expect(ask.mock.calls.map(([qs]) => qs.map((x) => x.coll))).toEqual([['a'], ['b', 'c']]);
    void load(q('d')); // the second request hangs
    await vi.advanceTimersByTimeAsync(1_000);
    expect(ask).toHaveBeenCalledTimes(3);
  });

  it('asks again for what an answer left out, and splits what is too long', async () => {
    const sizes: number[] = [];
    const load = createDocsLoader(async (qs) => {
      sizes.push(qs.length);
      return qs.slice(0, 2).map((x) => page(Number(x.coll)));
    }, { max: 3 });
    const all = Promise.all(Array.from({ length: 5 }, (_, i) => load(q(String(i)))));
    await vi.advanceTimersByTimeAsync(2_000);
    expect((await all).map((p) => p.seq)).toEqual([0, 1, 2, 3, 4]);
    expect(sizes).toEqual([3, 3, 1]);
  });

  it('a failed request fails its own questions only', async () => {
    let fail = true;
    const load = createDocsLoader(async (qs) => {
      if (fail) throw new Error('down');
      return qs.map(() => page(7));
    }, { max: 200 });
    const lost = expect(load(q('a'))).rejects.toThrow('down');
    await vi.advanceTimersByTimeAsync(20);
    await lost;
    fail = false;
    const next = load(q('b'));
    await vi.advanceTimersByTimeAsync(20);
    expect(await next).toEqual(page(7));
  });
});
