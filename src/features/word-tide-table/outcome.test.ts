// Closing and settling a day (spec 4.8): the guards that keep a real day from being filed as an empty one.
import { beforeEach, describe, expect, it, vi } from 'vitest';

interface Stored { data: Record<string, unknown>; rev: number }
type Obj = Record<string, unknown>;

/** A tiny shared store: merge patches, compare-and-set, and a clock the tests move. */
const sea = vi.hoisted(() => ({
  docs: new Map<string, { data: Record<string, unknown>; rev: number }>(),
  at: 0,
  writes: [] as string[],
  /** Runs once, just before the next compare-and-set: what the other device or phone managed to do first. */
  meanwhile: null as (() => void) | null,
}));
vi.mock('@/core/sdk', async (original) => {
  const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
  // Like the real thing, a null in a patch removes the key.
  const merged = (base: unknown, patch: unknown): unknown => {
    if (!isObj(patch)) return patch;
    const out: Obj = isObj(base) ? { ...base } : {};
    for (const [k, v] of Object.entries(patch)) {
      if (v === null) delete out[k];
      else out[k] = merged(out[k], v);
    }
    return out;
  };
  const put = (coll: string, id: string, data: unknown): Stored => {
    const key = `${coll}/${id}`;
    const doc = { data: JSON.parse(JSON.stringify(data)) as Obj, rev: (sea.docs.get(key)?.rev ?? 0) + 1 };
    sea.docs.set(key, doc);
    sea.writes.push(key);
    return doc;
  };
  return {
    ...(await original<object>()),
    now: () => sea.at,
    db: {
      load: () => Promise.resolve(),
      get: (coll: string, id: string) => sea.docs.get(`${coll}/${id}`),
      merge: (coll: string, id: string, patch: unknown) => Promise.resolve(put(coll, id, merged(sea.docs.get(`${coll}/${id}`)?.data, patch))),
      update: (coll: string, id: string, fn: (cur: unknown) => unknown) => {
        sea.meanwhile?.();
        sea.meanwhile = null;
        const next = fn(sea.docs.get(`${coll}/${id}`)?.data);
        return Promise.resolve(next === undefined ? sea.docs.get(`${coll}/${id}`) : put(coll, id, next));
      },
    },
  };
});
const wordMoment = vi.hoisted(() => vi.fn((_module: string, event: { type: string }): Promise<{ shells: number; pearls: number; xp: number; skipped?: string }> =>
  Promise.resolve({ shells: 0, pearls: event.type === 'together' ? 1 : 0, xp: 0 })));
const CLOSE = 1_000_000;
vi.mock('@/kits/word-duo-kit', async (original) => ({ ...(await original<object>()), raftDayClose: () => 1_000_000, wordMoment }));

import { DuoError, type SealedHandle } from '@/kits/word-duo-kit';
import { closeDay, payDay, settleDay } from './outcome';
import { closingResult, storedResult } from './rules';
import type { DayProgress, DayRecord, DayResult, OpenTable } from './types';

const DAY = '2027-01-12';
const PROGRESS = `word-tide-table.progress/${DAY}.me`;
const RECORD = `word-tide-table.days/${DAY}`;
const table: OpenTable = {
  code: { len: 5, answer: 'marsh' },
  tangle: { letters: 'ntralen', answer: 'lantern', lockIndex: 3 },
  stones: { start: 'salt', target: 'mist', par: 3, commonPath: ['malt', 'mast', 'mist'] },
};
const full: DayProgress = {
  dayKey: DAY,
  code: { guesses: ['marsh'], startedAt: 1, endedAt: 2, solved: true },
  tangle: { startedAt: 1, calm: false, nudges: [], tries: 0, endedAt: 2, ms: 20_000, solved: true },
  stones: { startedAt: 1, path: ['malt', 'mast', 'mist'], laid: ['malt', 'mast', 'mist'], lifts: 0, otter: false, endedAt: 2, solved: true },
};
const part: DayProgress = { dayKey: DAY, code: full.code };
const result = (member: string, progress: DayProgress = full): DayResult => closingResult(DAY, member, progress, table, 5);

/** The sealed round as this phone sees it. */
function round(mine: DayResult | null = null) {
  const state = { mine };
  const submit = vi.fn((r: DayResult) => {
    if (sea.at >= CLOSE) return Promise.reject(new DuoError('closed', 'closed'));
    state.mine = r;
    return Promise.resolve({ completedPair: false });
  });
  const handle = () => ({ round: { mine: state.mine }, submit }) as unknown as SealedHandle<DayResult>;
  return { state, submit, handle };
}
const store = (key: string, data: object): void => void sea.docs.set(key, { data: data as Obj, rev: 1 });
const record = (): DayRecord | undefined => sea.docs.get(RECORD)?.data as DayRecord | undefined;
const progress = (): DayProgress | undefined => sea.docs.get(PROGRESS)?.data as DayProgress | undefined;
const events = (): string[] => wordMoment.mock.calls.map(([, e]) => e.type);

beforeEach(() => {
  sea.docs.clear();
  sea.writes.length = 0;
  sea.meanwhile = null;
  sea.at = CLOSE + 1;
  wordMoment.mockClear();
});

describe('closeDay', () => {
  it('files an untouched day without a result, a reward or a word about it', async () => {
    const r = round();
    await closeDay(DAY, 'me', table, r.handle);
    expect(r.submit).not.toHaveBeenCalled();
    expect(record()?.members?.me).toEqual({ drops: [null, null, null], total: 0, complete: false });
    expect(progress()?.submittedAt).toBeUndefined();
    expect(events()).toEqual([]);
  });
  it('sends a part-played day through the record once the round has closed', async () => {
    store(PROGRESS, part);
    await closeDay(DAY, 'me', table, round().handle);
    expect(record()?.members?.me).toMatchObject({ drops: [3, null, null], total: 3, complete: false, late: { member: 'me', total: 3 } });
    expect(progress()?.submittedAt).toBe(sea.at);
    expect(events()).toEqual([]);
    // What the partner's phone reads back is the whole result again, with its untouched bites as null.
    expect(storedResult(record()?.members?.me?.late)).toStrictEqual({ ...result('me', part), finishedAt: sea.at });
  });
  it('leaves a part-played day alone while the grace is running', async () => {
    sea.at = CLOSE - 1;
    store(PROGRESS, part);
    await closeDay(DAY, 'me', table, round().handle);
    expect(sea.writes).toEqual([]);
  });
  it('still seals a finished day within the grace, and pays it once', async () => {
    sea.at = CLOSE - 1;
    store(PROGRESS, full);
    const r = round();
    await closeDay(DAY, 'me', table, r.handle);
    expect(r.submit).toHaveBeenCalledTimes(1);
    expect(record()?.members?.me).toEqual({ drops: [3, 3, 3], total: 9, complete: true });
    expect(events()).toEqual(['finished', 'best']);
    await closeDay(DAY, 'me', table, r.handle);
    expect(r.submit).toHaveBeenCalledTimes(1);
    expect(events()).toEqual(['finished', 'best']);
  });
  it('keeps a result that is already sealed', async () => {
    const r = round(result('me'));
    await closeDay(DAY, 'me', table, r.handle);
    expect(r.submit).not.toHaveBeenCalled();
    expect(record()?.members?.me).toEqual({ drops: [3, 3, 3], total: 9, complete: true });
  });
  it('never overwrites a day played on my other device', async () => {
    const r = round();
    // This phone knew of nothing; the compare-and-set brings the real progress along.
    sea.meanwhile = () => store(PROGRESS, { ...full, submittedAt: 7 });
    await closeDay(DAY, 'me', table, r.handle);
    expect(r.submit).not.toHaveBeenCalled();
    expect(record()).toBeUndefined();
    expect(progress()).toMatchObject({ submittedAt: 7, code: full.code });
  });
});

describe('settleDay', () => {
  it('names the tide, pays the pair and keeps what each of you filed', async () => {
    const late = result('you', full);
    store(RECORD, { dayKey: DAY, members: { you: { drops: [3, 3, 3], total: 9, complete: true, late } } });
    await settleDay(result('me'), result('you'), 10);
    expect(record()).toMatchObject({ bothPlayed: true, combined: 18, tide: 'king', settled: true, count: 10, paid: true, pearls: 1, members: { me: { total: 9 }, you: { late } } });
    expect(wordMoment.mock.calls.map(([, e]) => ('key' in e ? e.key : e.type))).toEqual(['together', `king-tide:${DAY}`, 'tally:10']);
  });
  it('does nothing when the other phone was first', async () => {
    sea.meanwhile = () => store(RECORD, { dayKey: DAY, settled: true });
    await settleDay(result('me'), result('you'), 10);
    expect(sea.writes).toEqual([]);
    expect(events()).toEqual([]);
  });
  it('posts nothing for an ordinary day', async () => {
    await settleDay(result('me', part), result('you'), 4);
    expect(record()).toMatchObject({ combined: 12, tide: 'flood' });
    expect(events()).toEqual(['together']);
  });
  it('is not marked paid when the app is closed before the calls are made', async () => {
    wordMoment.mockImplementationOnce(() => Promise.reject(new Error('closed')));
    await expect(settleDay(result('me'), result('you'), 10)).rejects.toThrow();
    expect(record()).toMatchObject({ settled: true, combined: 18, count: 10 });
    expect(record()?.paid).toBeUndefined();
  });
});

describe('payDay', () => {
  it('makes the calls a closed app never got to', async () => {
    store(RECORD, { dayKey: DAY, settled: true, combined: 18 });
    await payDay(DAY, 18, null);
    expect(events()).toEqual(['together', 'milestone']);
    expect(record()).toMatchObject({ settled: true, paid: true, pearls: 1 });
  });
  it('leaves the day to the other phone when this one had already begun', async () => {
    store(RECORD, { dayKey: DAY, settled: true, combined: 18 });
    wordMoment.mockImplementationOnce(() => Promise.resolve({ shells: 0, pearls: 0, xp: 0, skipped: 'duplicate' }));
    await payDay(DAY, 18, null);
    expect(events()).toEqual(['together', 'milestone']);
    expect(record()?.paid).toBeUndefined();
  });
});
