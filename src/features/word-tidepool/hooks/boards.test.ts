// What my phone reports about a revealed board must survive the app closing in the middle of it.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Member } from '@/core/sdk';
import { COLL } from '../config';
import type { SetDoc, TidepoolEntry } from '../logic/types';
import { bankSet, reportBoard, type BoardRef } from './boards';

type Data = Record<string, unknown>;
const h = vi.hoisted(() => ({
  docs: new Map<string, Record<string, unknown>>(),
  moments: [] as string[],
  /** how many moments go through before the "app closes": the next one never answers */
  closeAfter: Number.POSITIVE_INFINITY,
}));

vi.mock('@/core/sdk', async (original) => {
  const at = (coll: string, id: string): string => `${coll}/${id}`;
  return {
    ...(await original<object>()),
    now: () => 1000,
    db: {
      load: async () => undefined,
      get: (coll: string, id: string) => (h.docs.has(at(coll, id)) ? { id, data: h.docs.get(at(coll, id)) } : undefined),
      merge: async (coll: string, id: string, patch: Data) => void h.docs.set(at(coll, id), { ...h.docs.get(at(coll, id)), ...patch }),
      inc: async (coll: string, id: string, field: string, by: number) => {
        const old = h.docs.get(at(coll, id)) ?? {};
        h.docs.set(at(coll, id), { ...old, [field]: Number(old[field] ?? 0) + by });
      },
      update: async (coll: string, id: string, fn: (cur: Data | undefined) => Data | undefined) => {
        const next = fn(h.docs.get(at(coll, id)));
        if (next) h.docs.set(at(coll, id), next);
      },
    },
  };
});

vi.mock('@/kits/word-duo-kit', async (original) => ({
  ...(await original<object>()),
  wordMoment: (_id: string, event: { type: string; key?: string }) => {
    if (h.moments.length >= h.closeAfter) return new Promise(() => undefined);
    h.moments.push(event.key ? `${event.type}:${event.key}` : event.type);
    return Promise.resolve({ shells: 0, pearls: 0, xp: 0 });
  },
}));

const me = { id: 'm1', name: 'One' } as unknown as Member;
const partner = { id: 'm2', name: 'Two' } as unknown as Member;
const entry = (...words: string[]): TidepoolEntry => ({
  v: 1, words: words.map((w, i) => [w, i * 1000]), asked: [], raw: words.length, startedAt: 0, endedAt: 9000, endedBy: 'early', dictVersion: 'd',
});
const board = (winner: string) => ({
  score: { m1: 1, m2: 0 }, raw: { m1: 1, m2: 0 }, count: { m1: 1, m2: 0 }, shared: 0, winner, best: { m1: 'tide', m2: '' },
});
const set: SetDoc = {
  v: 1, style: 'clash', board: 'pool', way: 'ghost', length: 3, name: 'Test', createdBy: 'm1', createdAt: 0, status: 'open', boards: { 1: board('m1') },
};
const ref: BoardRef = { setId: 's', n: 2, set, me, partner };
const run = () => h.docs.get(`${COLL.runs}/s.2.m1`);
const words = () => h.docs.get(`${COLL.records}/m1`)?.words;

describe('reportBoard', () => {
  beforeEach(() => {
    h.docs.clear();
    h.docs.set(`${COLL.runs}/s.2.m1`, { round: 's.2' });
    h.docs.set(`${COLL.sets}/s`, { ...set });
    h.moments.length = 0;
    h.closeAfter = Number.POSITIVE_INFINITY;
  });

  it('says everything once: the round, the best, the set, the words', async () => {
    await reportBoard(ref, entry('wave'), entry());
    expect(h.moments).toEqual(['finished', 'best:raw-pool', 'milestone:set:s']);
    expect(run()?.reported).toBe(true);
    expect(words()).toBe(1);
    await reportBoard(ref, entry('wave'), entry());
    expect(h.moments).toHaveLength(3);
    expect(words()).toBe(1);
  });

  it.each([0, 1, 2])('is taken up again when the app closed after %i moments', async (n) => {
    h.closeAfter = n;
    void reportBoard(ref, entry('wave'), entry());
    await new Promise((done) => setTimeout(done, 20));
    expect(h.moments).toHaveLength(n);
    expect(run()?.reported).toBeUndefined();
    h.closeAfter = Number.POSITIVE_INFINITY;
    h.moments.length = 0;
    await reportBoard(ref, entry('wave'), entry());
    expect(h.moments).toContain('milestone:set:s');
    expect(run()?.reported).toBe(true);
    expect(words()).toBe(1);
  });
});

describe('bankSet', () => {
  const day = 24 * 3600e3;
  const old: SetDoc = { ...set, length: 1, boards: undefined, played: { m1: { 1: 1000 - 4 * day } } };
  const status = () => h.docs.get(`${COLL.sets}/s`)?.status;

  beforeEach(() => {
    h.docs.clear();
    h.docs.set(`${COLL.runs}/s.1.m1`, { round: 's.1' });
    h.docs.set(`${COLL.sets}/s`, { ...old });
    h.moments.length = 0;
    h.closeAfter = Number.POSITIVE_INFINITY;
  });

  it('leaves the set open until the solo run has been reported', async () => {
    h.closeAfter = 0;
    void bankSet({ setId: 's', set: old, me, partner: null }, () => entry('wave'));
    await new Promise((done) => setTimeout(done, 20));
    expect(status()).toBe('open');
    h.closeAfter = Number.POSITIVE_INFINITY;
    await bankSet({ setId: 's', set: old, me, partner: null }, () => entry('wave'));
    expect(h.moments).toEqual(['finished']);
    expect(status()).toBe('banked');
    expect(words()).toBe(1);
  });
});
