// The store against a tiny in-memory SDK: who may write, what the first write stores, and how the queue drains.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { OtterDoc } from './types';

type Rec = { data: Record<string, unknown>; rev: number; by?: string };
const fake = vi.hoisted(() => {
  class ConflictError extends Error {}
  class OfflineError extends Error {}
  const server = new Map<string, Rec>();
  const seen = new Map<string, Rec>();
  const log: string[] = [];
  const state = { by: 'me', online: true, reachable: true, today: '2026-12-25', posts: [] as { key: string; text: string }[], subs: new Set<() => void>(), next: 1 };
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
      const at = o.op === 'set' || !was;
      const rec = { by: at ? state.by : was!.by, data: (o.op === 'set' ? o.data : patch(was?.data, o.patch)) as Record<string, unknown>, rev: (was?.rev ?? 0) + 1 };
      server.set(key, rec);
      seen.set(key, rec);
    }
  };
  const doc = (key: string, r: Rec): object => ({ id: key.split('/')[1], coll: key.split('/')[0], createdBy: r.by, ...r });
  // While the server cannot be reached, plain writes show here (rev 0 when it never saw the document) and wait.
  const waiting: Op[] = [];
  const queue = (ops: Op[]): void => {
    if (state.reachable) return apply(ops);
    if (ops.some((o) => o.opts?.ifRev !== undefined)) throw new OfflineError();
    waiting.push(...ops);
    for (const o of ops) {
      const key = `${o.coll}/${o.id}`;
      const was = seen.get(key);
      seen.set(key, { by: was?.by ?? state.by, data: (o.op === 'set' ? o.data : patch(was?.data, o.patch)) as Record<string, unknown>, rev: was?.rev ?? 0 });
    }
  };
  const connect = (): void => { state.reachable = true; apply(waiting.splice(0)); };
  const db = {
    get: (coll: string, id: string) => { const r = seen.get(`${coll}/${id}`); return r && doc(`${coll}/${id}`, r); },
    list: (coll: string) => [...seen].filter(([k]) => k.startsWith(`${coll}/`)).sort().map(([k, r]) => doc(k, r)),
    load: async (coll: string) => { if (state.online && state.reachable) for (const [k, r] of server) if (k.startsWith(`${coll}/`)) seen.set(k, r); },
    refresh: async (coll: string) => { await db.load(coll); return state.online && state.reachable; },
    update: async (coll: string, id: string, fn: (cur: unknown) => unknown) => {
      if (!state.reachable) throw new OfflineError();
      const next = fn(server.get(`${coll}/${id}`)?.data);
      if (next !== undefined) apply([{ op: 'set', coll, id, data: next }]);
    },
    set: async (coll: string, id: string, data: unknown, opts?: { ifRev?: number }) => queue([{ op: 'set', coll, id, data, opts }]),
    merge: async (coll: string, id: string, p: unknown, opts?: { ifRev?: number }) => queue([{ op: 'merge', coll, id, patch: p, opts }]),
    add: async (coll: string, data: unknown) => queue([{ op: 'set', coll, id: `n${state.next++}`, data }]),
    del: async (coll: string, id: string) => apply([{ op: 'del', coll, id }]),
    batch: async (ops: Op[]) => queue(ops),
    subscribe: (_c: string, cb: () => void) => { state.subs.add(cb); return () => state.subs.delete(cb); },
  };
  const me = { id: 'me', name: 'Avery', color: '#111111', joinedAt: 5, otter: { fur: '#1', belly: '#2' } };
  const partner = { id: 'you', name: 'Robin', color: '#222222', joinedAt: 6, otter: { fur: '#1', belly: '#2' } };
  const mirrored: unknown[] = [];
  const session = { get: () => ({ me, partner, space: { members: [me, partner] } }), updateMe: async (v: unknown) => { mirrored.push(v); } };
  return { connect, waiting, ConflictError, OfflineError, server, seen, log, state, db, session, mirrored };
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
  fake.server.clear(); fake.seen.clear(); fake.log.length = 0; fake.mirrored.length = 0; fake.waiting.length = 0;
  Object.assign(fake.state, { by: 'me', online: true, reachable: true, today: '2026-12-25', posts: [], next: 1 });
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
  it('create waits once, not three times, on a connection that hangs', async () => {
    vi.useFakeTimers();
    const { load, refresh } = fake.db;
    const never = (): Promise<never> => new Promise(() => undefined);
    Object.assign(fake.db, { load: never, refresh: never });
    fake.state.reachable = false;
    try {
      let made: unknown;
      void createOtter({ ...defaultDraft('me'), name: 'Kombu' }).then((p) => { made = p; });
      await vi.advanceTimersByTimeAsync(4100);
      expect(made).toMatchObject({ name: 'Kombu' });
    } finally {
      Object.assign(fake.db, { load, refresh });
      vi.useRealTimers();
    }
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

describe('a phone that has never reached the data', () => {
  /** Kombu, a Keystone in ember with a hat, made on another phone; then this one, empty and cut off. */
  const newPhone = async (): Promise<OtterDoc> => {
    await createOtter({ ...defaultDraft('me'), name: 'Kombu', leaning: 'pluck', look: { ...defaultDraft('me').look, coat: 'ember' } });
    await setGrowth('me', 95);
    await equip('head', 'hat-limpet');
    const kombu = { ...mine(), bornAt: 5, stageAt: { fluff: 5, keystone: 9 } };
    fake.server.get(`${OTTERS}/me`)!.data = kombu as unknown as Record<string, unknown>;
    fake.seen.clear();
    fake.state.posts.length = 0;
    fake.state.reachable = false;
    return kombu;
  };
  it('never replaces a grown otter with a fresh one', async () => {
    const kombu = await newPhone();
    const shown = await createOtter({ ...defaultDraft('me'), name: 'Second', leaning: 'wonder' });
    expect(shown.name).toBe('Second');
    expect(fake.state.posts).toEqual([]);
    fake.connect();
    await drainNudges();
    expect(mine()).toEqual({ ...kombu, name: 'Second', look: { ...kombu.look, coat: defaultDraft('me').look.coat } });
    expect(fake.state.posts).toEqual([]);
  });
  it('still makes a first otter, whole and welcomed once it has arrived', async () => {
    fake.state.reachable = false;
    await createOtter({ ...defaultDraft('me'), name: 'Dulse', leaning: 'wonder', pronouns: { subject: 'xe', object: 'xem', possessive: 'xyr' } });
    await equip('neck', 'scarf-kelp-frond');
    expect(fake.state.posts).toEqual([]);
    fake.connect();
    await drainNudges();
    await drainNudges();
    const p = provisionalProfile('me', 5);
    expect(mine()).toMatchObject({ v: 1, memberId: 'me', stage: 'fluff', tideDays: 0, leaning: 'wonder', bornAt: 1_000_000_000_000, traits: { ...p.traits, wonder: p.traits.wonder + 10 }, look: { bibSeed: 'me', worn: { neck: 'scarf-kelp-frond' } } });
    expect(mine().pronouns).toEqual({ subject: 'xe', object: 'xem', possessive: 'xyr', plural: false });
    expect(mine()).not.toHaveProperty('creating');
    expect(fake.state.posts.map((x) => x.text)).toEqual(['welcomed an otter named Dulse']);
  });
  it('does not guess at growth: nothing is written, and the next call gets it right', async () => {
    const kombu = await newPhone();
    expect(await setGrowth('me', 5)).toMatchObject({ stageChanged: false });
    expect(fake.waiting).toEqual([]);
    fake.connect();
    expect(await setGrowth('me', 96)).toEqual({ stage: 'keystone', stageChanged: false });
    expect(mine()).toEqual({ ...kombu, tideDays: 96 });
    expect(fake.state.posts).toEqual([]);
  });
  it('adds a nudge of its own to the traits that are really there', async () => {
    const kombu = await newPhone();
    await nudgeTraits('me', { wonder: 3, stillness: -2 }, 'x');
    fake.connect();
    await drainNudges();
    expect(mine().traits).toEqual({ ...kombu.traits, wonder: kombu.traits.wonder + 3, stillness: kombu.traits.stillness - 2 });
    expect(mine().traitDay).toMatchObject({ fromPartner: 0 });
    expect([...fake.server.keys()]).toEqual([`${OTTERS}/me`]);
  });
});

describe('the identity mirror', () => {
  it('follows my otter even back to a look it has already sent, and never shows a guess', async () => {
    vi.useFakeTimers();
    try {
      const me = fake.session.get().me;
      const settle = async (): Promise<unknown> => { await vi.advanceTimersByTimeAsync(600); me.otter = (fake.mirrored.at(-1) as { otter: typeof me.otter }).otter; return (me.otter as { coat?: string }).coat; };
      await createOtter({ ...defaultDraft('me'), look: { ...defaultDraft('me').look, coat: 'ember' } });
      expect(await settle()).toBe('ember');
      await saveLook({ coat: 'midnight' }); // as if from my other phone, which mirrors it itself
      me.otter = { ...me.otter, coat: 'midnight' } as typeof me.otter;
      await saveLook({ coat: 'ember' });
      expect(await settle()).toBe('ember');
      expect(fake.mirrored).toHaveLength(2);
      fake.seen.clear();
      fake.state.reachable = false;
      await saveLook({ cheeks: 'freckles' });
      await vi.advanceTimersByTimeAsync(600);
      expect(fake.mirrored).toHaveLength(2);
    } finally {
      vi.useRealTimers();
    }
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
  it('announces a stage once when it is reported twice at the same time', async () => {
    const both = await Promise.all([setGrowth('me', 5), setGrowth('me', 5)]);
    expect(both.map((r) => r.stageChanged)).toEqual([true, false]);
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
  it('all count when they are fired together', async () => {
    const start = provisionalProfile('me', 5).traits.wonder;
    await Promise.all([1, 2, 3].map(() => nudgeTraits('me', { wonder: 2 }, 'x')));
    expect(mine().traits.wonder).toBe(start + 6);
  });
  it('of mine and of my partner’s both count when they meet', async () => {
    await createOtter(defaultDraft('me'));
    const start = mine().traits.wonder;
    fake.state.by = 'them';
    await fake.db.add(NUDGES, { to: 'me', delta: { wonder: 1 }, reason: 'x', at: 1_000_000_000_000 });
    fake.state.by = 'me';
    await Promise.all([drainNudges(), nudgeTraits('me', { wonder: 2 }, 'x')]);
    expect(mine().traits.wonder).toBe(start + 3);
    expect(mine().traitDay).toMatchObject({ fromPartner: 1 });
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
