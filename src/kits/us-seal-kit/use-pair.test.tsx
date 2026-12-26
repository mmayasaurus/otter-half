// @vitest-environment happy-dom
// The hook against a client that behaves like the real one: load() asks the server only once, a refused batch brings
// back nothing but the document it tripped over, and refresh() really asks.
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, expect, it, vi } from 'vitest';
import type { BatchOp } from '@/core/sdk';
import type { SealedPair } from './types';
import { FakeServer, type CachedDoc } from './testing/fake';

vi.setConfig({ testTimeout: 60_000 });
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const C = 'x.answers';

const w = vi.hoisted(() => ({
  server: undefined as unknown as FakeServer, cache: new Map<string, CachedDoc>(), docs: [] as unknown[],
  subs: new Set<() => void>(), refreshes: 0, reachable: true,
}));
const changed = (): void => {
  w.docs = [...w.cache].map(([k, d]) => ({ id: k.slice(C.length + 1), coll: C, locked: false, ...d }));
  for (const cb of [...w.subs]) cb();
};
const pull = (): void => { w.cache = w.server.visibleTo('a'); changed(); };

vi.mock('@/core/sdk', async (original) => {
  const { useSyncExternalStore } = await import('react');
  const subscribe = (cb: () => void) => { w.subs.add(cb); return () => { w.subs.delete(cb); }; };
  return {
    ...(await original<object>()),
    now: () => w.server.now, useMe: () => ({ id: 'a' }), useConnection: () => ({ online: true }),
    useCollection: () => ({ docs: useSyncExternalStore(subscribe, () => w.docs), loading: false }),
    connection: { get: () => ({ online: true }), subscribe: () => () => {} },
    db: {
      list: () => w.docs, isLoading: () => false, load: async () => {}, flush: async () => {},
      refresh: async () => { w.refreshes++; if (w.reachable) pull(); return w.reachable; },
      batch: async (ops: BatchOp[]) => {
        try {
          w.server.apply(ops, 'a');
        } catch (e) {
          const fresh = w.server.visibleTo('a');
          for (const op of ops) {
            const k = `${op.coll}/${op.id}`;
            const doc = fresh.get(k);
            if (doc && doc.rev !== w.cache.get(k)?.rev) { w.cache.set(k, doc); break; }
          }
          changed();
          throw e;
        }
        pull();
      },
    },
  };
});
const { useSealedPair } = await import('./use-pair');

let pair: SealedPair<{ text: string }>;
function Probe(): null { pair = useSealedPair<{ text: string }>(C, 'p1'); return null; }
const partnerSeals = (): void => w.server.apply([
  { op: 'set', coll: C, id: 'p1.p.b', data: { v: 1, kind: 'part', sealed: true, pairId: 'p1', by: 'b', body: { text: 'theirs' }, sealedAt: 2, terms: { rule: { type: 'both-in' }, lapseHours: 72 } } },
  { op: 'merge', coll: C, id: 'p1.g', patch: { touch: { b: 2 } } },
], 'b');
const code = async (work: () => Promise<void>): Promise<unknown> => {
  let out: unknown = 'ok';
  await act(async () => { await work().catch((e: { code?: string }) => { out = e.code; }); });
  return out;
};

beforeEach(async () => {
  w.server = new FakeServer(); w.cache = new Map(); w.docs = []; w.refreshes = 0; w.reachable = true;
  await act(async () => { createRoot(document.createElement('div')).render(<Probe />); });
  await act(async () => { await pair.seal({ text: 'mine' }); });
});

it('a seal that beat my unsend wins, although the refusal itself does not mention the partner', async () => {
  expect(pair.state.status).toBe('mine-only');
  partnerSeals(); // this phone has not heard
  expect(await code(pair.unsend)).toBe('already-open');
  expect(w.server.rows.has(`${C}/p1.p.a`)).toBe(true);
  expect(pair.state.theirs?.body).toEqual({ text: 'theirs' });
});
it('gives up as offline, and takes nothing back, when the reload cannot reach the server', async () => {
  partnerSeals();
  w.reachable = false;
  expect(await code(pair.unsend)).toBe('offline');
  expect(w.server.rows.has(`${C}/p1.p.a`)).toBe(true);
});
it('without a rival, unsend puts the words back in the draft', async () => {
  expect(await code(pair.unsend)).toBe('ok');
  expect(pair.state).toMatchObject({ status: 'empty', draft: { text: 'mine' } });
});
