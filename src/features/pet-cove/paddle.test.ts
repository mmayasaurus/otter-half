// Founding, the parcel and the find against a tiny in-memory Raft: what is written, what is granted, how often.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  docs: new Map<string, unknown>(),
  granted: [] as { id: string; key: string }[],
  rewards: [] as string[],
  feed: [] as string[],
  time: 1_800_000_000_000,
  grantFails: false,
  offline: false,
}));

vi.mock('@/core/sdk', async (original) => {
  const real = await original<typeof import('@/core/sdk')>();
  const at = (coll: string, id: string): string => `${coll}/${id}`;
  const needSignal = (): void => { if (h.offline) throw new real.OfflineError('no signal'); };
  const wrap = (data: unknown): unknown => (data === undefined ? undefined : { data });
  return {
    ...real,
    now: () => h.time,
    db: {
      ...real.db,
      load: async () => undefined,
      get: (coll: string, id: string) => wrap(h.docs.get(at(coll, id))),
      set: async (coll: string, id: string, data: unknown, opts?: { ifRev?: number }) => {
        needSignal();
        if (opts?.ifRev === 0 && h.docs.has(at(coll, id))) throw new real.ConflictError('taken');
        h.docs.set(at(coll, id), data);
        return wrap(data);
      },
      update: async (coll: string, id: string, fn: (cur: unknown) => unknown) => {
        needSignal();
        const next = fn(structuredClone(h.docs.get(at(coll, id))));
        if (next === null) h.docs.delete(at(coll, id));
        else if (next !== undefined) h.docs.set(at(coll, id), next);
        return wrap(h.docs.get(at(coll, id)));
      },
    },
  };
});
vi.mock('@/core/services', async (original) => ({
  ...await original<typeof import('@/core/services')>(),
  rewards: { grant: async (r: { key: string }) => { if (!h.rewards.includes(r.key)) h.rewards.push(r.key); return {}; } },
  activity: { post: async (p: { key: string }) => { if (!h.feed.includes(p.key)) h.feed.push(p.key); } },
}));
vi.mock('@/kits/pet-goods-kit', async (original) => ({
  ...await original<typeof import('@/kits/pet-goods-kit')>(),
  goodsReady: async () => undefined,
  // the kit's own promise: the same key is the same thing, once
  grantItem: async (id: string, opts: { key: string }) => {
    if (h.grantFails) throw new Error('the shelf fell over');
    if (!h.granted.some((g) => g.key === opts.key)) h.granted.push({ id, key: opts.key });
  },
}));

const { found, keepFind, leaveParcel, openWelcome, settleFirsts } = await import('./paddle');
type Cove = import('./types').CoveDoc;
type Mine = import('./types').MyCoveDoc;

const COVE = 'pet-cove.cove/main';
const MINE = 'pet-cove.me/b';
const cove = (): Cove => h.docs.get(COVE) as Cove;
const mine = (): Mine => h.docs.get(MINE) as Mine;
const paddling = (find = 'shells'): void => {
  h.docs.set(MINE, { v: 1, firstRun: { state: 'returned', paddle: { leftAt: 0, backAt: 1, storyId: 0, findItemId: find } } });
};

beforeEach(() => {
  h.docs.clear();
  h.granted.length = h.rewards.length = h.feed.length = 0;
  h.grantFails = h.offline = false;
});

describe('founding', () => {
  it('has exactly one founder', async () => {
    expect(await found('a')).toBe('mine');
    expect(await found('b')).toBe('theirs');
    expect(cove().foundedBy).toBe('a');
    expect(h.feed).toEqual(['pet-cove:founded']);
  });
  it('waits for a signal', async () => {
    h.offline = true;
    expect(await found('a')).toBe('pending');
    expect(h.docs.size).toBe(0);
  });
});

describe('the welcome parcel', () => {
  it('gives the second partner what the founder left, and one Pearl', async () => {
    await found('a');
    expect(await leaveParcel('a', 'moon-shell', '  Hello you  ')).toBe(true);
    expect(await openWelcome('b', 'raft')).toMatchObject({ from: 'a', itemId: 'moon-shell', note: 'Hello you', claimedBy: 'b' });
    expect(h.granted).toEqual([{ id: 'moon-shell', key: 'cove:welcome' }]);
    expect(h.rewards).toEqual(['pet-cove:both-home']);
    expect(await leaveParcel('a', 'other', '')).toBe(false);
    expect(cove().welcome?.itemId).toBe('moon-shell');
  });
  it('is filled by the neighbours when nothing was left', async () => {
    await found('a');
    expect(await openWelcome('b', 'raft')).toMatchObject({ from: 'neighbours', claimedBy: 'b' });
    expect(h.granted).toHaveLength(1);
  });
  it('never belongs to the founder, and opening nothing deletes nothing', async () => {
    await found('a');
    expect(await openWelcome('a', 'raft')).toBeNull();
    expect(cove().foundedBy).toBe('a');
    expect(await leaveParcel('b', 'x', '')).toBe(false);
  });
  it('can be opened again when handing it over failed the first time', async () => {
    await found('a');
    h.grantFails = true;
    await expect(openWelcome('b', 'raft')).rejects.toThrow();
    h.grantFails = false;
    expect(await openWelcome('b', 'raft')).toMatchObject({ claimedBy: 'b' });
    expect(h.granted).toHaveLength(1);
  });
});

describe('the find', () => {
  it('is kept once, also with two devices', async () => {
    paddling('moon-shell');
    expect(await Promise.all([keepFind('b'), keepFind('b')])).toEqual([true, true]);
    expect(h.granted).toEqual([{ id: 'moon-shell', key: 'cove:first:b' }]);
    expect(mine().firstRun.state).toBe('done');
  });
  it('turns into Shells when there was nothing new to bring', async () => {
    paddling();
    await keepFind('b');
    expect(h.rewards).toEqual(['pet-cove:first-find:b']);
    expect(h.granted).toEqual([]);
  });
  it('stays put without a signal, and leaves someone without a paddle alone', async () => {
    paddling('moon-shell');
    h.offline = true;
    await expect(keepFind('b')).rejects.toThrow();
    expect(mine().firstRun.state).toBe('returned');
    h.offline = false;
    h.docs.set(MINE, { v: 1, firstRun: { state: 'met' } });
    expect(await keepFind('b')).toBe(false);
    expect(mine().firstRun.state).toBe('met');
  });
});

describe('settleFirsts', () => {
  it('finishes a hand-over that was cut short', async () => {
    paddling('moon-shell');
    h.grantFails = true;
    await expect(keepFind('b')).rejects.toThrow();
    h.grantFails = false;
    await settleFirsts('b', mine().firstRun, undefined);
    await settleFirsts('b', mine().firstRun, undefined);
    expect(h.granted).toEqual([{ id: 'moon-shell', key: 'cove:first:b' }]);
  });
  it('leaves alone what is still wrapped, what is not mine and what is long done', async () => {
    paddling('moon-shell');
    await found('a');
    await settleFirsts('b', mine().firstRun, cove());
    await openWelcome('b', 'raft');
    h.granted.length = 0;
    await settleFirsts('a', { state: 'done' }, cove());
    h.time += 8 * 86_400_000;
    await settleFirsts('b', { state: 'done' }, cove());
    expect(h.granted).toEqual([]);
  });
});
