import { describe, expect, it } from 'vitest';
import { loadIndex, manifest } from '@/kits/rpg-content';
import { countable, needsPartner } from './evidence';
import type { BoardDoc, Job } from './model';
import { jobsOf } from './normalize';
import { BANK, RECENT, drawPair, fileJobs, isHome, newBoard, swapJob, topUp } from './draw';
import { POOL, T0, DAY, ctx, dayKey, job } from './testkit';

const first = (): BoardDoc => topUp(undefined, 'm-a', ctx());
const ids = (b: BoardDoc): string[] => b.jobs.map((s) => s.jobId);

describe('topUp', () => {
  it('chalks three on the first day, dated from the start of that day', () => {
    const b = first();
    expect(b.jobs.map((s) => s.seq)).toEqual([1, 2, 3]);
    expect(b).toMatchObject({ day: dayKey(0), seq: 4, filed: 0 });
    for (const s of b.jobs) expect(s).toMatchObject({ day: dayKey(0), since: T0 });
    expect(new Set(ids(b)).size).toBe(3);
  });
  it('changes nothing twice a day, or when the clock goes back', () => {
    const b = first();
    expect(topUp(b, 'm-a', ctx())).toBe(b);
    expect(topUp(b, 'm-a', ctx(-1))).toBe(b);
  });
  it.each([[1, 6], [2, 9], [3, 9], [30, 9]])('after %i days there are %i', (days, n) => {
    const b = topUp(first(), 'm-a', ctx(days));
    expect(b.jobs).toHaveLength(n);
    expect(new Set(ids(b)).size).toBe(n);
  });
  it('brings the jobs of up to three days to an empty slate', () => {
    const empty = { ...first(), jobs: [] };
    expect([1, 2, 3, 30].map((d) => topUp(empty, 'm-a', ctx(d)).jobs.length)).toEqual([3, 6, 9, 9]);
  });
  it('draws nothing on a full slate, and still knows the day', () => {
    const full = topUp(first(), 'm-a', ctx(3));
    const next = topUp(full, 'm-a', ctx(4));
    expect(next.jobs).toEqual(full.jobs);
    expect(next).toMatchObject({ day: dayKey(4), seq: full.seq });
    expect(full.jobs).toHaveLength(BANK);
  });
  it('keeps an empty pool empty', () => {
    expect(topUp(undefined, 'm-a', ctx(0, { jobs: [] }))).toMatchObject({ jobs: [], seq: 1, day: dayKey(0) });
  });
  it('is the same on every device and different for the partner', () => {
    expect(topUp(undefined, 'm-a', ctx(0, { jobs: [...POOL].reverse() }))).toEqual(first());
    expect(ids(topUp(undefined, 'm-b', ctx()))).not.toEqual(ids(first()));
  });
  it('starts a lost board far past every old key', () => {
    expect(topUp(undefined, 'm-a', ctx(), 1_780_000_001).jobs[0]!.seq).toBe(1_780_000_001);
  });
  it('writes down where a counter stood', () => {
    const only = ctx(0, { jobs: [job('h-fish', { k: 'fish' }), job('t-splice', { k: 'splice' })] });
    const b = topUp(undefined, 'm-a', only);
    expect(b.jobs.find((s) => s.jobId === 'h-fish')!.base).toBe(7);
    expect(b.jobs.find((s) => s.jobId === 't-splice')).not.toHaveProperty('base');
  });
});

describe('drawing', () => {
  /** Files everything every day for a long time. */
  function life(days: number, pool: readonly Job[], over = {}): Job[] {
    let b = newBoard('m-a', dayKey(-1));
    const out: Job[] = [];
    for (let d = 0; d < days; d++) {
      b = topUp(b, 'm-a', ctx(d, { jobs: pool, ...over }));
      out.push(...b.jobs.map((s) => pool.find((j) => j.id === s.jobId)!));
      b = fileJobs(b, b.jobs.map((s) => s.seq)) ?? b;
    }
    return out;
  }
  it('reaches every solo job of the pool, and no pair job', () => {
    const seen = new Set(life(700, POOL).map((j) => j.id));
    expect([...seen].sort()).toEqual(POOL.filter((j) => !j.pair).map((j) => j.id).sort());
  });
  it('gives each page a job for home and one for the trail, and asks nothing twice', async () => {
    const all = jobsOf(await loadIndex(manifest.chapters.map((c) => c.id)));
    const built = (id: string): boolean => !['rpg-fishing', 'rpg-galley'].includes(id);
    const drawn = life(400, all, { chapterIndex: 9, countable: (j: Job) => countable(j, built), needsPartner });
    for (let i = 0; i < drawn.length; i += 3) {
      const page = drawn.slice(i, i + 3);
      expect(page.some(isHome), page.map((j) => j.id).join()).toBe(true);
      expect(page.every(isHome)).toBe(false);
      expect(new Set(page.map((j) => j.goal.k)).size).toBe(3);
    }
  });
  it('undoes the page rule before it leaves a gap', () => {
    const b = topUp(undefined, 'm-a', ctx(0, { jobs: ['a', 'b', 'c'].map((x) => job(x, { k: 'splice' })) }));
    expect(ids(b).sort()).toEqual(['a', 'b', 'c']);
  });
  it('lets a small pool come round again, oldest first', () => {
    const drawn = life(20, POOL.slice(0, 4));
    expect(drawn).toHaveLength(60);
  });
  it('leaves out what cannot be counted, comes later, is withdrawn or needs a partner', () => {
    const pool = [job('no', { k: 'cook' }), job('late', { k: 'splice' }, { minChapter: 3 }), job('old', { k: 'splice' }, { gone: true }), job('gift', { k: 'gift' }), job('yes', { k: 'untie' })];
    const b = topUp(undefined, 'm-a', ctx(0, { jobs: pool, partnerPlays: false, countable: (j) => j.id !== 'no' }));
    expect(ids(b)).toEqual(['yes']);
  });
});

describe('swapping and filing', () => {
  it('swaps one a day, and the old one stays away for twelve draws', () => {
    const pool = Array.from({ length: 30 }, (_, i) => job(`j${i}`, { k: i % 2 ? 'gift' : 'splice' }));
    const at = (n: number) => ctx(n, { jobs: pool });
    let b = topUp(undefined, 'm-a', at(0));
    const gone = b.jobs[0]!;
    b = swapJob(b, gone.seq, at(0))!;
    expect(b.jobs.map((s) => s.seq)).toEqual([2, 3, 4]);
    expect(swapJob(b, 2, at(0))).toBeNull();
    const from = b.seq;
    const later: string[] = [];
    for (let d = 1; b.seq - from < RECENT; d++) {
      b = topUp(fileJobs(b, b.jobs.map((s) => s.seq)) ?? b, 'm-a', at(d));
      later.push(...ids(b));
    }
    expect(later.slice(0, RECENT)).not.toContain(gone.jobId);
    expect(swapJob(b, b.jobs[0]!.seq, at(20))).not.toBeNull();
  });
  it('does not swap what is not there, or into nothing', () => {
    const b = first();
    expect(swapJob(b, 99, ctx())).toBeNull();
    expect(swapJob(b, 1, ctx(0, { jobs: POOL.filter((j) => ids(b).includes(j.id)) }))).toBeNull();
  });
  it('files once', () => {
    const b = fileJobs(first(), [2])!;
    expect(b).toMatchObject({ filed: 1, seq: 4 });
    expect(fileJobs(b, [2])).toBeNull();
  });
});

describe('the pair form', () => {
  it('numbers forms from one and does not repeat the last', () => {
    const one = drawPair(undefined, ctx())!;
    expect(one).toMatchObject({ n: 1, since: T0, filed: null });
    const two = drawPair({ ...one, filed: { day: dayKey(0), at: T0, by: 'm-a' } }, ctx(1))!;
    expect(two).toMatchObject({ n: 2, since: T0 + DAY, filed: null });
    expect(two.jobId).not.toBe(one.jobId);
    expect(POOL.find((j) => j.id === two.jobId)!.pair).toBe(true);
  });
  it('comes round again when it has to, and is absent without pair jobs', () => {
    let doc = drawPair(undefined, ctx())!;
    for (let i = 1; i < 12; i++) doc = drawPair(doc, ctx(i))!;
    expect(doc.recent).toHaveLength(6);
    expect(drawPair(undefined, ctx(0, { jobs: [] }))).toBeUndefined();
  });
});
