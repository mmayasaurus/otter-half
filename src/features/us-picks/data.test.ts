// The guard against a database that behaves like the old one: undefined from the updater deletes the document.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PickDoc } from './types';

const h = vi.hoisted(() => {
  class ConflictError extends Error {}
  class OfflineError extends Error {}
  const docs = new Map<string, { data: unknown; rev: number }>();
  const state = { offline: false, race: null as null | (() => void), ids: 0 };
  return { ConflictError, OfflineError, docs, state, sent: [] as { title: string; key: string; kind: string; body?: string }[], cleared: [] as string[], toasts: [] as string[] };
});

vi.mock('@/core/sdk', () => {
  type Obj = Record<string, unknown>;
  const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
  const patched = (old: unknown, patch: unknown): unknown => {
    if (!isObj(patch)) return patch;
    const out: Obj = isObj(old) ? { ...old } : {};
    for (const [k, v] of Object.entries(patch)) {
      if (v === null) delete out[k];
      else out[k] = patched(out[k], v);
    }
    return out;
  };
  const put = (key: string, data: unknown): void => void h.docs.set(key, { data: structuredClone(data), rev: (h.docs.get(key)?.rev ?? 0) + 1 });
  return {
    ConflictError: h.ConflictError, OfflineError: h.OfflineError,
    now: () => 1_800_000_000_000, newId: () => `n${++h.state.ids}`,
    db: {
      get: (coll: string, id: string) => h.docs.get(`${coll}/${id}`),
      async set(coll: string, id: string, data: unknown) { put(`${coll}/${id}`, data); },
      async merge(coll: string, id: string, patch: unknown) { put(`${coll}/${id}`, patched(h.docs.get(`${coll}/${id}`)?.data, patch)); },
      async del(coll: string, id: string) { h.docs.delete(`${coll}/${id}`); },
      async refresh() { return true; },
      async batch(ops: { op: string; coll: string; id: string; data?: unknown; patch?: unknown; opts?: { ifRev?: number } }[]) {
        if (h.state.offline) throw new h.OfflineError();
        h.state.race?.();
        h.state.race = null;
        for (const o of ops) if (o.opts?.ifRev !== undefined && o.opts.ifRev !== (h.docs.get(`${o.coll}/${o.id}`)?.rev ?? 0)) throw new h.ConflictError();
        for (const o of ops) put(`${o.coll}/${o.id}`, o.op === 'set' ? o.data : patched(h.docs.get(`${o.coll}/${o.id}`)?.data, o.patch));
      },
      async update(coll: string, id: string, fn: (cur: unknown) => unknown) {
        if (h.state.offline) throw new h.OfflineError();
        h.state.race?.();
        h.state.race = null;
        const next = fn(structuredClone(h.docs.get(`${coll}/${id}`)?.data));
        if (next === undefined || next === null) {
          h.docs.delete(`${coll}/${id}`);
          return undefined;
        }
        put(`${coll}/${id}`, next);
        return h.docs.get(`${coll}/${id}`);
      },
    },
  };
});
vi.mock('@/core/services', () => ({
  day: { today: () => '2026-05-12', key: () => '2026-05-12' },
  notify: { partner: async (n: { title: string; key: string; kind: string }) => void h.sent.push(n), clear: async (k: string) => void h.cleared.push(k) },
}));
vi.mock('@/core/ui', async (original) => ({ ...(await original<object>()), toast: (m: string) => void h.toasts.push(m) }));

const { act, castVote, freshPick, lockHalf, runPick, spin, startPick } = await import('./data');
const { ANA, BO, pickOf } = await import('./logic/fixtures');

const ana = { me: { id: ANA, name: 'Ana' }, partner: { id: BO, name: 'Bo' } };
const bo = { me: ana.partner, partner: ana.me };
const KEY = 'us-picks.picks/pick-1';
const put = (patch: Parameters<typeof pickOf>[0]): PickDoc => {
  const { id: _id, ...doc } = pickOf(patch);
  h.docs.set(KEY, { data: doc, rev: 1 });
  return doc;
};
const stored = (id = 'pick-1'): PickDoc | undefined => h.docs.get(`us-picks.picks/${id}`)?.data as PickDoc | undefined;
const ctx = { me: ANA, partner: BO, now: 5, nonce: 'x' };
const strike = { mode: 'strike', stage: 'strike', strike: { lister: ANA, striker: BO } } as const;

beforeEach(() => {
  h.docs.clear();
  h.sent.length = h.cleared.length = h.toasts.length = 0;
  Object.assign(h.state, { offline: false, race: null });
});

describe('runPick', () => {
  it('returns null for an illegal move and leaves the pick exactly as it was', async () => {
    const before = put(strike);
    expect(await runPick('pick-1', { type: 'strike', ids: ['o01'] }, ctx)).toBeNull();
    expect(stored()).toEqual(before);
    expect(await runPick('nobody', { type: 'shelve' }, ctx)).toBeNull();
  });
  it('passes "out of range" on', async () => {
    put(strike);
    h.state.offline = true;
    await expect(runPick('pick-1', { type: 'shelve' }, ctx)).rejects.toBeInstanceOf(h.OfflineError);
    expect(await act(bo, 'pick-1', { type: 'strike', ids: [] })).toBe('offline');
    expect(stored()).toBeDefined();
  });
});

describe('act', () => {
  it('lets one of two racing moves win, and only the winner speaks', async () => {
    put(strike);
    expect(await act(bo, 'pick-1', { type: 'strike', ids: ['o02'] })).toBe('won');
    expect(await act(ana, 'pick-1', { type: 'tide-strike' })).toBe('lost');
    expect(stored()).toMatchObject({ stage: 'choose', strike: { struck: ['o02'], struckBy: BO } });
    expect(h.sent.map((n) => [n.title, n.key])).toEqual([['Yours to choose', `us-picks:pick-1:${ANA}`]]);
  });
  it('never puts the answer in a notice, and remembers it in the set', async () => {
    h.docs.set('us-picks.sets/s1', { data: { name: 'Fridays', options: {} }, rev: 1 });
    put({ ...strike, stage: 'choose', setId: 's1' });
    expect(await act(ana, 'pick-1', { type: 'choose', id: 'o01' })).toBe('won');
    expect(h.sent).toHaveLength(1);
    expect(h.sent[0]).toMatchObject({ title: "It's settled", kind: 'gift' });
    expect(JSON.stringify(h.sent)).not.toContain('Tacos');
    expect(h.docs.get('us-picks.sets/s1')?.data).toMatchObject({ last: { title: 'Tacos', pickId: 'pick-1' } });
  });
  it('clears both notices when it is called off', async () => {
    put({});
    await act(ana, 'pick-1', { type: 'shelve' });
    expect(h.cleared.sort()).toEqual([`us-picks:pick-1:${ANA}`, `us-picks:pick-1:${BO}`]);
    expect(h.sent).toEqual([]);
  });
});

describe('the tide out of range', () => {
  it('is a plain write, one notice line a day, the same answer from either phone', () => {
    h.state.offline = true;
    const p = pickOf({ mode: 'tide', stage: 'tide', tide: { tool: 'wheel' } });
    put({ mode: 'tide', stage: 'tide', tide: { tool: 'wheel' } });
    spin(ana, p);
    const first = stored()?.result?.winner;
    expect(first).toBeDefined();
    spin(bo, p);
    expect(stored()?.result?.winner).toBe(first);
    expect(h.sent.map((n) => n.key)).toEqual([`us-picks:tide:2026-05-12:${BO}`, `us-picks:tide:2026-05-12:${ANA}`]);
  });
});

describe('fresh handful', () => {
  const hand = ['Rice', 'Peas', 'Kale'].map((title) => ({ title }));
  it('makes one new pick, wherever both of you tap', async () => {
    put({ stage: 'none', deckId: 'food' });
    h.state.race = () => {
      h.docs.set(KEY, { data: { ...stored(), status: 'shelved', nextId: 'theirs' }, rev: 2 });
    };
    expect(await freshPick(ana, pickOf({ stage: 'none' }), hand)).toEqual({ id: 'theirs' });
    expect([...h.docs.keys()].filter((k) => k.startsWith('us-picks.picks/'))).toEqual([KEY]);
    expect(h.sent).toEqual([]);
  });
  it('puts the old one away and asks again', async () => {
    put({ stage: 'none', deckId: 'food' });
    const r = await freshPick(ana, pickOf({ stage: 'none', deckId: 'food' }), hand);
    expect(typeof r).toBe('object');
    const id = (r as { id: string }).id;
    expect(stored()).toMatchObject({ status: 'shelved', nextId: id });
    expect(stored(id)).toMatchObject({ stage: 'swipe', deckId: 'food', order: ['o01', 'o02', 'o03'] });
  });
});

describe('halves', () => {
  it('keeps Maybe out of the open deck, and tells the near deck only at the lock', () => {
    put({ titles: ['A', 'B', 'C'] });
    const main = { myVotes: {} as Record<string, 'yes' | 'no' | 'later'>, matches: [], vote: (id: string, v: 'yes' | 'no' | 'later') => void (main.myVotes[id] = v) };
    const deck = main as unknown as Parameters<typeof castVote>[2];
    castVote('pick-1', ANA, deck, 'o01', 'yes');
    castVote('pick-1', ANA, deck, 'o02', 'maybe');
    castVote('pick-1', ANA, deck, 'o03', 'no');
    expect(main.myVotes).toEqual({ o01: 'yes', o02: 'no', o03: 'no' });
    const near: Record<string, string> = {};
    lockHalf('pick-1', ANA, main, { vote: (id, v) => void (near[id] = v) });
    expect(near).toEqual({ o01: 'yes', o02: 'yes', o03: 'no' });
    expect(stored()?.halves?.swipe?.[ANA]).toBeDefined();
    lockHalf('pick-1', ANA, main, { vote: () => expect.unreachable('a half locks once') });
  });
});

describe('startPick', () => {
  it('tells the partner what is asked of them, and nobody when there is nobody', () => {
    const base = { question: 'Dinner?', emoji: '🍜', options: ['A', 'B', 'C'].map((title) => ({ title })) };
    startPick(ana, { ...base, mode: 'swipe' });
    startPick(ana, { ...base, mode: 'strike' });
    startPick(ana, { ...base, mode: 'strike', lister: BO });
    startPick(ana, { ...base, mode: 'tide' });
    startPick({ ...ana, partner: null }, { ...base, mode: 'swipe' });
    expect(h.sent.map((n) => n.title)).toEqual(['Ana has a question for you two', 'Your turn to strike', 'Ana wants your shortlist']);
  });
});
