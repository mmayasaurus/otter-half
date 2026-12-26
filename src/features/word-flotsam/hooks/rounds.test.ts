// What my phone reports about a revealed round must be said once, and survive the app closing in the middle of it.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Member } from '@/core/sdk';
import { loadTestDictionary } from '@/kits/word-kit/testing';
import { COLL } from '../config';
import { FIXTURE_A } from '../logic/fixtures';
import { solve } from '../logic/rack';
import { rawScore } from '../logic/score';
import type { FlotsamEntry, RackPayload, RoundDoc, UntangleEntry } from '../logic/types';
import { bankRound, reportRack, reportUntangle, sendChallenge, type RoundRef } from './rounds';
import { closeRun, reportSolo } from './solo';

type Data = Record<string, unknown>;
const h = vi.hoisted(() => ({
  docs: new Map<string, Record<string, unknown>>(),
  moments: [] as string[],
  feed: [] as string[],
  notices: [] as string[],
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
      isLoading: () => false,
      get: (coll: string, id: string) => (h.docs.has(at(coll, id)) ? { id, data: h.docs.get(at(coll, id)) } : undefined),
      set: async (coll: string, id: string, data: Data) => void h.docs.set(at(coll, id), data),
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
vi.mock('@/core/services', async (original) => ({
  ...(await original<object>()),
  activity: { post: async (p: { key: string }) => void h.feed.push(p.key) },
  notify: { partner: async (p: { key: string; title: string; body: string }) => void h.notices.push(`${p.key}|${p.title}|${p.body}`), clear: async () => undefined },
}));
vi.mock('@/kits/word-kit', async (original) => ({ ...(await original<object>()), recordFind: async () => ({ first: false, confirmed: true }) }));
vi.mock('@/kits/word-duo-kit', async (original) => ({
  ...(await original<object>()),
  wordMoment: (_id: string, event: { type: string; key?: string; reason?: string; outcome?: string; mode?: string }) => {
    if (h.moments.length >= h.closeAfter) return new Promise(() => undefined);
    h.moments.push([event.type, event.key ?? event.reason ?? event.outcome ?? event.mode].filter(Boolean).join(':'));
    return Promise.resolve({ shells: 0, pearls: event.type === 'together' ? 1 : 0, xp: 0 });
  },
}));
vi.mock('./local', () => ({ dropLocal: async () => undefined, saveSendable: async () => undefined }));

const dict = loadTestDictionary();
const me = { id: 'm1', name: 'One' } as unknown as Member;
const partner = { id: 'm2', name: 'Two' } as unknown as Member;
const byLength: Record<string, number> = {};
for (const w of solve(dict, FIXTURE_A.letters).common) byLength[w.length] = (byLength[w.length] ?? 0) + 1;
const rack: RackPayload = { letters: [...FIXTURE_A.letters], seconds: 90, byLength, commonCount: 0, maxCommonScore: 0, catchCount: 1, name: 'Test' };
const entry = (words: readonly string[]): FlotsamEntry => ({
  v: 1, words: [...words], raw: rawScore(words), catchAt: words.some((w) => w.length === 7) ? 500 : null, startedAt: 0, endedAt: 9000, endedBy: 'early', dictVersion: 'd',
});
const round: RoundDoc = { v: 1, kind: 'rack', name: 'Test', style: 'clash', way: 'ghost', createdBy: 'm1', createdAt: 0, status: 'open' };
const ref: RoundRef = { roundId: 'r', round, me, partner };
const other: RoundRef = { roundId: 'r', round, me: partner, partner: me };
const [sam, robin] = [entry(FIXTURE_A.sam), entry(FIXTURE_A.robin)];
const doc = (coll: string, id: string) => h.docs.get(`${coll}/${id}`);

beforeEach(() => {
  h.docs.clear();
  h.docs.set(`${COLL.rounds}/r`, { ...round });
  for (const id of ['m1', 'm2']) h.docs.set(`${COLL.runs}/r.${id}`, { round: 'r', member: id });
  h.moments.length = h.feed.length = h.notices.length = 0;
  h.closeAfter = Number.POSITIVE_INFINITY;
});

describe('reportRack', () => {
  it('says everything once, and only one phone speaks for both', async () => {
    expect(await reportRack(ref, dict, rack, sam, robin)).toBe(1);
    expect(h.moments).toEqual(['finished:loss', 'best:raw', 'together:catch']);
    expect(await reportRack(other, dict, rack, robin, sam)).toBe(0);
    expect(h.moments.slice(3)).toEqual(['finished:win', 'best:raw']);
    expect(h.feed).toHaveLength(1);
    for (const [r, x, y] of [[ref, sam, robin], [other, robin, sam]] as const) await reportRack(r, dict, rack, x, y);
    expect(h.moments).toHaveLength(5);
    expect(doc(COLL.records, 'm1')).toMatchObject({ words: 5, catches: 1, bestRaw: 22, longest: { w: 'lantern' } });
    expect(doc(COLL.records, 'm2')).toMatchObject({ words: 6, catches: 1, bestRaw: 24 });
  });

  it.each([0, 1, 2])('is taken up again when the app closed after %i moments', async (n) => {
    h.closeAfter = n;
    void reportRack(ref, dict, rack, sam, robin);
    await new Promise((done) => setTimeout(done, 20));
    expect(doc(COLL.runs, 'r.m1')?.reported).toBeUndefined();
    h.closeAfter = Number.POSITIVE_INFINITY;
    h.moments.length = 0;
    await reportRack(ref, dict, rack, sam, robin);
    expect(h.moments).toContain('together:catch');
    expect(doc(COLL.records, 'm1')?.words).toBe(5);
  });

  it('keeps shorter racks out of the best score, and counts words sent from a Solo run once', async () => {
    h.docs.set(`${COLL.runs}/r.m1`, { round: 'r', member: 'm1', fromSolo: true });
    await reportRack(ref, dict, { ...rack, seconds: 70 }, sam, entry(['tan']));
    expect(h.moments).toEqual(['finished:win']);
    expect(doc(COLL.records, 'm1')).toEqual({ longest: { w: 'lantern', at: 1000 } });
  });
});

describe('reportUntangle', () => {
  const ten = (totalMs: number, skips = 0): UntangleEntry => ({ v: 1, times: [], answers: [], skips, elapsedMs: totalMs, totalMs, startedAt: 0, endedAt: totalMs, endedBy: 'done' });
  it('asks for a Pearl only when nobody skipped', async () => {
    await reportUntangle(ref, ten(60_000), ten(61_000, 1));
    expect(h.moments).toEqual(['finished:win', 'best:untangle']);
    await reportUntangle(other, ten(61_000), ten(60_000));
    expect(h.moments.slice(2)).toEqual(['finished:loss', 'best:untangle', 'together:untangle']);
    expect(doc(COLL.records, 'm1')?.bestUntangleMs).toBe(60_000);
  });
});

describe('bankRound', () => {
  it('leaves the round open until the solo result has been reported, and pays once', async () => {
    h.closeAfter = 0;
    void bankRound(ref, dict, sam, 90);
    await new Promise((done) => setTimeout(done, 20));
    expect(doc(COLL.rounds, 'r')?.status).toBe('open');
    h.closeAfter = Number.POSITIVE_INFINITY;
    await bankRound(ref, dict, sam, 90);
    await bankRound(ref, dict, sam, 90);
    expect(h.moments).toEqual(['finished:solo']);
    expect(doc(COLL.rounds, 'r')).toMatchObject({ status: 'banked', bankedBy: 'm1' });
    expect(doc(COLL.records, 'm1')?.words).toBe(5);
  });
});

describe('sendChallenge', () => {
  it('goes out once, under the key of the plain notice', async () => {
    await sendChallenge(ref, 'No pressure. Some pressure.');
    await sendChallenge(ref, 'Again');
    expect(h.notices).toEqual(['word-flotsam:ghost:r:m2|One sent you a Flotsam challenge|No pressure. Some pressure.']);
    expect(h.feed).toEqual(['word-flotsam:challenge:r']);
  });
});

describe('a Solo run', () => {
  const haul = { words: ['lantern', 'learn'], raw: 13, catchAt: 400, ghost: [] };
  const done = { payload: rack, haul, startedAt: 0, endedAt: 9000, early: true, got: null, swept: false };
  const run = { runId: 'x', calm: false, floats: 2, index: 1, phase: 'over' as const, rack, startedAt: 0, endsAt: 9000, haul, cleared: 5, score: 65, done: [done, done, done, done, done] };
  it('is saved as a best and reported once', async () => {
    await closeRun(run, dict, 'm1');
    const saved = doc(COLL.solo, 'x') as unknown as Parameters<typeof reportSolo>[1];
    expect(saved).toMatchObject({ cleared: 5, best: true, words: 10 });
    await reportSolo('x', saved);
    await reportSolo('x', saved);
    expect(h.moments).toEqual(['finished:solo', 'best:raw', 'best:solo-racks']);
    expect(h.feed).toEqual(['word-flotsam:solo:m1:5']);
    expect(doc(COLL.records, 'm1')).toMatchObject({ bestSolo: { cleared: 5, score: 65 }, bestRaw: 13, words: 10, catches: 5 });
  });
  it('never makes a calm run a best', async () => {
    await closeRun({ ...run, calm: true, endsAt: 0 }, dict, 'm1');
    const saved = doc(COLL.solo, 'x') as unknown as Parameters<typeof reportSolo>[1];
    expect(saved.best).toBeUndefined();
    await reportSolo('x', saved);
    expect(h.moments).toEqual(['finished:solo']);
    expect(h.feed).toEqual([]);
  });
});
