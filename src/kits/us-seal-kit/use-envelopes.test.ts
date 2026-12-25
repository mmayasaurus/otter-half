import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { UsRef } from '@/kits/us-common-kit';

/** A tiny shared store: two members, private documents, revisions and merge semantics like the SDK's. */
const store = vi.hoisted(() => {
  type Row = { id: string; data: Record<string, unknown>; rev: number; owner?: string };
  const colls = new Map<string, Map<string, Row>>();
  const s = { me: 'a', now: 1_000_000, before: undefined as undefined | (() => void), offline: false };
  const rows = (c: string): Map<string, Row> => { let m = colls.get(c); if (!m) colls.set(c, (m = new Map())); return m; };
  const visible = (r?: Row): Row | undefined => (r && (!r.owner || r.owner === s.me) ? r : undefined);
  const named = (name: string): Error => Object.assign(new Error(name), { name });
  const set = async (c: string, id: string, data: Record<string, unknown>, o?: { private?: boolean; ifRev?: number }): Promise<void> => {
    const hook = s.before; s.before = undefined; hook?.();
    if (o?.ifRev !== undefined) {
      if (s.offline) throw named('OfflineError');
      if ((rows(c).get(id)?.rev ?? 0) !== o.ifRev) throw named('ConflictError');
    }
    const old = rows(c).get(id);
    rows(c).set(id, { id, data: structuredClone(data), rev: (old?.rev ?? 0) + 1, owner: old ? old.owner : o?.private ? s.me : undefined });
  };
  const merge = async (c: string, id: string, patch: Record<string, unknown>): Promise<void> => {
    const old = rows(c).get(id);
    const data = { ...old?.data, ...patch };
    for (const k of Object.keys(data)) if (data[k] === null) delete data[k];
    rows(c).set(id, { id, data, rev: (old?.rev ?? 0) + 1, owner: old?.owner });
  };
  const db = {
    set, merge,
    get: (c: string, id: string) => visible(rows(c).get(id)),
    list: (c: string) => [...rows(c).values()].filter((r) => visible(r)),
    isLoading: () => false,
    batch: async (ops: { op: string; coll: string; id: string; data?: never; patch?: never; opts?: { private?: boolean } }[]) => {
      for (const o of ops) {
        if (o.op === 'set') await set(o.coll, o.id, o.data!, o.opts);
        else if (o.op === 'merge') await merge(o.coll, o.id, o.patch!);
        else rows(o.coll).delete(o.id);
      }
    },
  };
  return { s, db, colls };
});
vi.mock('@/kits/us-common-kit', () => ({ refKey: (r: UsRef) => `${r.module}:${r.kind}:${r.id}` }));
vi.mock('@/core/sdk', async (original) => {
  let n = 0;
  return {
    ...(await original<object>()), db: store.db, now: () => store.s.now, newId: () => `env${++n}`,
    session: { subscribe: () => () => {}, get: () => ({ me: { id: store.s.me }, partner: { id: store.s.me === 'a' ? 'b' : 'a' } }) },
  };
});

const { sealEnvelope, openEnvelope, tellSenderNow, editEnvelope, releaseEnvelope, unsendEnvelope, markDone, DONE } = await import('./use-envelopes');
const C = 'test.letters';
const as = (who: 'a' | 'b'): void => { store.s.me = who; };
const seen = (who: 'a' | 'b'): string => { const me = store.s.me; as(who); const out = JSON.stringify(store.db.list(C)); as(me as 'a'); return out; };
const code = async (p: Promise<unknown>): Promise<unknown> => p.then(() => 'ok', (e: { code?: string }) => e.code);
const REF: UsRef = { module: 'us-dates', kind: 'date', id: 'd1', title: 'the walk' };

beforeEach(() => { store.colls.clear(); Object.assign(store.s, { me: 'a', now: 1_000_000, before: undefined, offline: false }); });

describe('courtesy envelopes', () => {
  it('open only by the reader, only when due; the second call changes nothing', async () => {
    const id = await sealEnvelope(C, { label: 'Soon', rule: { type: 'at', when: 1_005_000 }, body: { text: 'x' } });
    expect(await code(openEnvelope(C, id))).toBe('not-yours');
    as('b');
    expect(await code(openEnvelope(C, id))).toBe('not-open-yet');
    store.s.now = 1_005_000;
    expect(await openEnvelope(C, id)).toEqual({ told: true });
    store.s.now = 1_009_000;
    expect(await openEnvelope(C, id, { tellSender: false })).toEqual({ told: true });
    expect(store.db.get(C, id)?.data.openedAt).toBe(1_005_000);
  });
  it('a quiet open leaves nothing the author can see, until they are told', async () => {
    const id = await sealEnvelope(C, { label: 'Mood', rule: { type: 'reader-choice', label: 'it rains' }, body: { text: 'x' } });
    const before = seen('a');
    as('b');
    expect(await openEnvelope(C, id)).toEqual({ told: false });
    expect(seen('a')).toBe(before);
    store.s.now += 5000;
    await tellSenderNow(C, id);
    expect(store.db.get(C, id)?.data.openedAt).toBe(1_000_000);
  });
  it('an edit replaces the body whole, and loses to a told open', async () => {
    const id = await sealEnvelope(C, { label: 'L', rule: { type: 'reader-choice', label: 'x' }, body: { text: 'old', photo: 'p1' } });
    await editEnvelope(C, id, { body: { text: 'new' } });
    expect(store.db.get(C, id)?.data.body).toEqual({ text: 'new' });
    store.s.before = () => void store.db.merge(C, id, { openedAt: 5 });
    expect(await code(editEnvelope(C, id, { body: { text: 'late' } }))).toBe('already-open');
    expect(store.db.get(C, id)?.data.body).toEqual({ text: 'new' });
  });
  it('an edit offline is refused; the partner cannot edit or unsend', async () => {
    const id = await sealEnvelope(C, { label: 'L', rule: { type: 'reader-choice', label: 'x' }, body: { text: 'old' } });
    store.s.offline = true;
    expect(await code(editEnvelope(C, id, { label: 'M' }))).toBe('offline');
    as('b');
    expect(await code(editEnvelope(C, id, { label: 'M' }))).toBe('not-yours');
    expect(await code(unsendEnvelope(C, id))).toBe('not-yours');
  });
  it('unsend removes the body and says which case it was', async () => {
    const id = await sealEnvelope(C, { label: 'L', rule: { type: 'reader-choice', label: 'x' }, body: { text: 'secret' } });
    as('b'); await openEnvelope(C, id, { tellSender: true }); as('a');
    expect(await unsendEnvelope(C, id)).toBe('removed-after-open');
    expect(seen('b')).not.toContain('secret');
    as('b');
    expect(await code(openEnvelope(C, id))).toBe('nothing-sealed');
  });
});

describe('strict envelopes', () => {
  const make = (announce: boolean) => sealEnvelope(C, { label: 'Hush', rule: { type: 'author' }, body: { text: 'plan' }, announce });
  it('unannounced: the partner has nothing at all, also after an unsend', async () => {
    const id = await make(false);
    expect(seen('b')).toBe('[]');
    expect(await unsendEnvelope(C, id)).toBe('removed-unopened');
    expect(seen('b')).toBe('[]');
    expect(seen('a')).toBe('[]');
  });
  it('announced: a card without the body, before and after an edit; the body only on release', async () => {
    const id = await make(true);
    await editEnvelope(C, id, { label: 'Hush now', body: { text: 'better plan' } });
    expect(seen('b')).toContain('Hush now');
    expect(seen('b')).not.toContain('plan');
    await releaseEnvelope(C, id);
    await releaseEnvelope(C, id);
    expect(seen('b')).toContain('better plan');
    as('b');
    expect(await openEnvelope(C, id)).toEqual({ told: true });
  });
  it('a courtesy envelope cannot be released', async () => {
    const id = await sealEnvelope(C, { label: 'L', rule: { type: 'on-day', day: '2030-01-01' }, body: { text: 'x' } });
    expect(await code(releaseEnvelope(C, id))).toBe('bad-rule');
  });
});

describe('markDone', () => {
  it('opens "after" envelopes; the first marker stands, also when both phones mark it at once or offline', async () => {
    const id = await sealEnvelope(C, { label: 'After', rule: { type: 'after', ref: REF }, body: { text: 'x' } });
    as('b');
    expect(await code(openEnvelope(C, id))).toBe('not-open-yet');
    await markDone(REF);
    store.s.now += 1000;
    await markDone(REF);
    expect(store.db.list(DONE).map((d) => d.data.doneAt)).toEqual([1_000_000]);
    expect(await code(openEnvelope(C, id))).toBe('ok');
    store.s.offline = true;
    await markDone({ ...REF, id: 'd2' });
    expect(store.db.list(DONE)).toHaveLength(2);
  });
});
