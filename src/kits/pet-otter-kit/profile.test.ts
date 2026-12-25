// The store against a tiny in-memory SDK: who may write, what the first write stores, and how the queue drains.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { OtterDoc } from './types';

type Rec = { data: Record<string, unknown>; rev: number };
const fake = vi.hoisted(() => {
  class ConflictError extends Error {}
  class OfflineError extends Error {}
  const server = new Map<string, Rec>();
  const seen = new Map<string, Rec>();
  const log: string[] = [];
  const state = { online: true, today: '2026-12-25', posts: [] as { key: string; text: string }[], subs: new Set<() => void>(), next: 1 };
  const patch = (into: unknown, p: unknown): unknown => {
    if (!p || typeof p !== 'object' || Array.isArray(p)) return p;
    const out: Record<string, unknown> = into && typeof into === 'object' ? { ...(into as object) } : {};
    for (const [k, v] of Object.entries(p)) if (v === null) delete out[k]; else if (v !== undefined) out[k] = patch(out[k], v);
    return out;
  };
  type Op = { op: string; coll: string; id: string; data?: unknown; patch?: unknown; opts?: { ifRev?: number } };
  const apply = (ops: Op[]): void => {
    if (ops.some((o) => o.opts?.ifRev !== undefined)) {
      if (!state.online) throw new OfflineError();
      if (ops.some((o) => o.opts?.ifRev !== undefined && (server.get(`${o.coll}/${o.id}`)?.rev ?? 0) !== o.opts.ifRev)) throw new ConflictError();
    }
    for (const o of ops) {
      const key = `${o.coll}/${o.id}`;
      log.push(`${o.op} ${key}`);
      if (o.op === 'del') { server.delete(key); seen.delete(key); continue; }
      const was = server.get(key);
      const rec = { data: (o.op === 'set' ? o.data : patch(was?.data, o.patch)) as Record<string, unknown>, rev: (was?.rev ?? 0) + 1 };
      server.set(key, rec);
      seen.set(key, rec);
    }
  };
  const doc = (key: string, r: Rec): object => ({ id: key.split('/')[1], coll: key.split('/')[0], ...r });
  const db = {
    get: (coll: string, id: string) => { const r = seen.get(`${coll}/${id}`); return r && doc(`${coll}/${id}`, r); },
    list: (coll: string) => [...seen].filter(([k]) => k.startsWith(`${coll}/`)).sort().map(([k, r]) => doc(k, r)),
    load: async (coll: string) => { if (state.online) for (const [k, r] of server) if (k.startsWith(`${coll}/`)) seen.set(k, r); },
    set: async (coll: string, id: string, data: unknown, opts?: { ifRev?: number }) => apply([{ op: 'set', coll, id, data, opts }]),
    merge: async (coll: string, id: string, p: unknown, opts?: { ifRev?: number }) => apply([{ op: 'merge', coll, id, patch: p, opts }]),
    add: async (coll: string, data: unknown) => apply([{ op: 'set', coll, id: `n${state.next++}`, data }]),
    del: async (coll: string, id: string) => apply([{ op: 'del', coll, id }]),
    batch: async (ops: Op[]) => apply(ops),
    subscribe: (_c: string, cb: () => void) => { state.subs.add(cb); return () => state.subs.delete(cb); },
  };
  const me = { id: 'me', name: 'Avery', color: '#111111', joinedAt: 5, otter: { fur: '#1', belly: '#2' } };
  const partner = { id: 'you', name: 'Robin', color: '#222222', joinedAt: 6, otter: { fur: '#1', belly: '#2' } };
  const mirrored: unknown[] = [];
  const session = { get: () => ({ me, partner, space: { members: [me, partner] } }), updateMe: async (v: unknown) => { mirrored.push(v); } };
  return { ConflictError, OfflineError, server, seen, log, state, db, session, mirrored };
});
vi.mock('@/core/sdk', () => ({
  ConflictError: fake.ConflictError, OfflineError: fake.OfflineError, db: fake.db, session: fake.session, now: () => 1_000_000_000_000,
  useSession: vi.fn(), useDoc: vi.fn(), useConnection: vi.fn(),
}));
vi.mock('@/core/services', () => ({
  day: { today: () => fake.state.today },
  activity: { post: async (p: { key: string; text: string }) => { if (!fake.state.posts.some((q) => q.key === p.key)) fake.state.posts.push(p); return p.key; } },
}));

const { NUDGES, OTTERS, NUDGES_PER_DAY, createOtter, drainNudges, equip, nudgeTraits, saveLook, saveOtter, setGrowth } = await import('./profile');
const { defaultDraft, provisionalProfile } = await import('./profile.logic');
const mine = (): OtterDoc => fake.server.get(`${OTTERS}/me`)!.data as unknown as OtterDoc;

beforeEach(() => {
  fake.server.clear(); fake.seen.clear(); fake.log.length = 0; fake.mirrored.length = 0;
  Object.assign(fake.state, { online: true, today: '2026-12-25', posts: [], next: 1 });
});

describe('first writes', () => {
  it('store the whole provisional otter with the change', async () => {
    await equip('neck', 'scarf-kelp-frond');
    const p = provisionalProfile('me', 5);
    expect(mine()).toMatchObject({ v: 1, name: p.name, traits: p.traits, bornAt: 1_000_000_000_000, look: { coat: p.look.coat, bibSeed: 'me', worn: { neck: 'scarf-kelp-frond' } } });
    expect(mine()).not.toHaveProperty('provisional');
    await saveOtter({ name: ' Kombu ' });
    await equip('neck', null);
    expect(mine()).toMatchObject({ name: 'Kombu', look: { worn: {} } });
  });
  it('never overwrite an otter this phone has not downloaded', async () => {
    await createOtter({ ...defaultDraft('me'), name: 'Kombu' });
    fake.seen.clear();
    fake.state.online = false;
    await saveLook({ coat: 'midnight' });
    expect(mine()).toMatchObject({ name: 'Kombu', look: { coat: 'midnight', bibSeed: 'me' } });
  });
  it('create keeps an otter my other phone has just made', async () => {
    await createOtter({ ...defaultDraft('me'), name: 'Kombu' });
    await setGrowth('me', 30);
    fake.seen.clear();
    const load = vi.spyOn(fake.db, 'load').mockResolvedValueOnce(undefined); // it has not reached this phone yet
    await createOtter({ ...defaultDraft('me'), name: 'Dulse' });
    load.mockRestore();
    expect(mine()).toMatchObject({ name: 'Dulse', stage: 'forager', tideDays: 30 });
  });
  it('create posts once and keeps growth when it runs again', async () => {
    await createOtter({ ...defaultDraft('me'), name: 'Kombu' });
    await setGrowth('me', 30);
    await createOtter({ ...defaultDraft('me'), name: 'Dulse' });
    expect(mine()).toMatchObject({ name: 'Dulse', stage: 'forager', tideDays: 30 });
    expect(fake.state.posts.map((p) => p.key)).toEqual(['pet-otter-kit:born:me', 'pet-otter-kit:stage:me:forager']);
  });
});

describe('refusals', () => {
  it('name the reason and change nothing', async () => {
    await expect(setGrowth('you', 5)).rejects.toMatchObject({ code: 'not-yours' });
    await expect(setGrowth('me', Number.NaN)).rejects.toMatchObject({ code: 'bad-value' });
    await expect(equip('head', 'scarf-kelp-frond')).rejects.toMatchObject({ code: 'bad-slot' });
    await expect(equip('knee' as 'head', null)).rejects.toMatchObject({ code: 'bad-slot' });
    await expect(equip('head', 'toString')).rejects.toMatchObject({ code: 'unknown-item' });
    await expect(saveLook({ coat: 'plaid' as 'kelp' })).rejects.toMatchObject({ code: 'bad-value' });
    await expect(saveOtter({ name: '' })).rejects.toMatchObject({ code: 'bad-name' });
    await expect(nudgeTraits('stranger', { pluck: 1 }, 'x')).rejects.toMatchObject({ code: 'not-yours' });
    expect(fake.server.size).toBe(0);
  });
});

describe('growth', () => {
  it('moves forward only, and a corrected day can go down', async () => {
    expect(await setGrowth('me', 5)).toEqual({ stage: 'paddler', stageChanged: true });
    expect(await setGrowth('me', 5)).toEqual({ stage: 'paddler', stageChanged: false });
    expect(await setGrowth('me', 4)).toEqual({ stage: 'paddler', stageChanged: false });
    expect(mine()).toMatchObject({ tideDays: 4, stage: 'paddler' });
    expect(fake.state.posts).toHaveLength(1);
  });
});

describe('nudges', () => {
  it('cap my own otter per day and start afresh the next', async () => {
    const start = provisionalProfile('me', 5).traits.wonder;
    for (let i = 0; i < 4; i++) await nudgeTraits('me', { wonder: 3 }, 'x');
    expect(mine().traits.wonder).toBe(start + 6);
    fake.state.today = '2026-12-26';
    expect((await nudgeTraits('me', { wonder: 3 }, 'x')).wonder).toBe(start + 9);
    expect(mine().traitDay).toMatchObject({ day: '2026-12-26', moved: { wonder: 3, pluck: 0 } });
  });
  it('queue for my partner, adding only', async () => {
    const t = await nudgeTraits('you', { tenderness: 3, pluck: -3 }, 'pet-voyages:reply');
    expect(t.tenderness).toBe(provisionalProfile('you', 6).traits.tenderness + 2);
    expect([...fake.server.values()].map((r) => r.data)).toEqual([{ to: 'you', delta: { tenderness: 2 }, reason: 'pet-voyages:reply', at: 1_000_000_000_000 }]);
  });
  it('apply mine once, at most twenty a day, and sweep out old ones', async () => {
    const put = (id: string, to: string, at = 1_000_000_000_000 - 1): void => { fake.server.set(`${NUDGES}/${id}`, { data: { to, delta: { stillness: 1 }, reason: 'x', at }, rev: 1 }); };
    for (let i = 0; i < 22; i++) put(`a${String(i).padStart(2, '0')}`, 'me');
    put('theirs', 'you');
    put('stale', 'you', 1);
    await drainNudges();
    expect(mine().traits.stillness).toBe(provisionalProfile('me', 5).traits.stillness + 6);
    expect(mine().traitDay?.fromPartner).toBe(NUDGES_PER_DAY);
    expect([...fake.server.keys()].filter((k) => k.startsWith(NUDGES)).sort()).toEqual([`${NUDGES}/a20`, `${NUDGES}/a21`, `${NUDGES}/theirs`]);
    fake.state.today = '2026-12-26';
    await drainNudges();
    expect([...fake.server.keys()].filter((k) => k.startsWith(NUDGES))).toEqual([`${NUDGES}/theirs`]);
  });
  it('leave the queue alone while offline or when another tab was first', async () => {
    await saveOtter({ name: 'Kombu' });
    const before = mine().traits.pluck;
    fake.server.set(`${NUDGES}/a`, { data: { to: 'me', delta: { pluck: 2 }, at: 1_000_000_000_000, reason: 'x' }, rev: 1 });
    await fake.db.load(NUDGES);
    fake.state.online = false;
    await drainNudges();
    expect(mine().traits.pluck).toBe(before);
    fake.state.online = true;
    fake.server.delete(`${NUDGES}/a`); // the other tab consumed it; this one still sees it
    await drainNudges();
    expect(mine().traits.pluck).toBe(before);
  });
});
