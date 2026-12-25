import { describe, expect, it } from 'vitest';
import type { BatchOp, Doc } from '@/core/sdk';
import { DAY_MS, pruneInk, pruneWashes, purgeEmptyDoodles, purgeUnpinned, sweep, type TidyDeps } from './housekeeping';

const NOW = 100 * DAY_MS;

function world(seed: Record<string, Record<string, Record<string, unknown>>>, opts: { caughtUp?: boolean } = {}) {
  const data = structuredClone(seed);
  const blobs: string[] = [];
  const doc = (coll: string, id: string): Doc => ({ coll, id, data: data[coll][id], rev: 1, createdAt: 0, createdBy: '', updatedAt: 0, updatedBy: '', private: false, locked: false, pending: false });
  const deps: TidyDeps = {
    me: 'ari',
    now: () => NOW,
    fetch: async <T,>(coll: string) => Object.keys(data[coll] ?? {}).sort().map((id) => doc(coll, id)) as Doc<T>[],
    batch: async (ops: BatchOp[]) => {
      expect(ops.length).toBeLessThanOrEqual(100);
      for (const op of ops) if (op.op === 'del') delete data[op.coll]?.[op.id];
    },
    removeBlob: async (id) => void blobs.push(id),
    keptBlob: (id) => id === 'framed',
    caughtUp: () => opts.caughtUp ?? true,
  };
  return { deps, data, blobs };
}
const base = (more: Record<string, unknown>) => ({ x: 0, y: 0, w: 400, rot: 0, z: 1, by: 'ari', pinnedAt: 1, freshAt: 1, freshBy: 'ari', ...more });

describe('purgeUnpinned', () => {
  it('removes a pin with its ink and pictures after 30 days, not before', async () => {
    const ink = Object.fromEntries(Array.from({ length: 230 }, (_, i) => [`s${i}`, { by: 'ari', at: 1, pen: 'ink', w: 2, p: 'AAAA' }]));
    const w = world({
      'us-board.items': {
        old: base({ kind: 'doodle', deletedAt: NOW - 30 * DAY_MS - 1, keepBlob: 'png' }),
        pic: base({ kind: 'photo', blob: 'jpg', pw: 1, ph: 1, deletedAt: NOW - 31 * DAY_MS }),
        young: base({ kind: 'photo', blob: 'keep', pw: 1, ph: 1, deletedAt: NOW - 30 * DAY_MS + 1 }),
        here: base({ kind: 'note', text: 'hi', color: 'sand' }),
      },
      'us-board.ink.old': ink,
    });
    expect(await purgeUnpinned(w.deps)).toBe(2);
    expect(Object.keys(w.data['us-board.items'])).toEqual(['young', 'here']);
    expect(Object.keys(w.data['us-board.ink.old'])).toEqual([]);
    expect(w.blobs.sort()).toEqual(['jpg', 'png']);
  });
});

it('keeps a picture that a keepsake still shows', async () => {
  const w = world({ 'us-board.items': { pic: base({ kind: 'photo', blob: 'framed', pw: 1, ph: 1, deletedAt: 1 }) } });
  expect(await purgeUnpinned(w.deps)).toBe(1);
  expect(w.blobs).toEqual([]);
});

describe('purgeEmptyDoodles', () => {
  const seed = {
    'us-board.items': {
      blank: base({ kind: 'doodle' }),
      drawn: base({ kind: 'doodle' }),
      theirs: base({ kind: 'doodle', by: 'sam' }),
      gift: base({ kind: 'doodle', gift: { to: 'sam' } }),
      fresh: base({ kind: 'doodle', pinnedAt: NOW - 1000, freshAt: NOW - 1000 }),
    },
    'us-board.ink.drawn': { a: { by: 'ari', at: 1, pen: 'ink', w: 1, p: 'AAAA' } },
  };
  it('takes only my old, never-touched pages', async () => {
    const w = world(seed);
    expect(await purgeEmptyDoodles(w.deps)).toBe(1);
    expect(Object.keys(w.data['us-board.items'])).toEqual(['drawn', 'theirs', 'gift', 'fresh']);
  });
  it('never guesses while the phone is behind', async () => {
    const w = world(seed, { caughtUp: false });
    expect(await purgeEmptyDoodles(w.deps)).toBe(0);
  });
});

it('prunes hidden strokes and old clears', async () => {
  const w = world({ 'us-board.ink.d': { a: { by: 'sam', at: 1, pen: 'ink', w: 1, p: 'AAAA' }, b: { by: 'sam', at: 2, k: 'clear' }, c: { by: 'ari', at: NOW, pen: 'ink', w: 1, p: 'AAAA' } } });
  expect(await pruneInk(w.deps, ['d'])).toBe(2);
  expect(Object.keys(w.data['us-board.ink.d'])).toEqual(['c']);
});

it('prunes washes that were brought back long ago or hold nothing', async () => {
  const w = world({
    'us-board.archive': {
      full: { at: 5 }, empty: { at: 6 }, undoneOld: { at: 7, undoneAt: 8 }, undoneNew: { at: NOW - 2 * DAY_MS, undoneAt: NOW - DAY_MS },
    },
    'us-board.items': { a: base({ kind: 'note', text: 'x', color: 'sand', washId: 'full' }) },
  });
  expect(await pruneWashes(w.deps)).toBe(2);
  expect(Object.keys(w.data['us-board.archive'])).toEqual(['full', 'undoneNew']);
});

it('carries on when one step fails', async () => {
  const w = world({ 'us-board.items': { pic: base({ kind: 'photo', blob: 'x', pw: 1, ph: 1, deletedAt: 1 }), blank: base({ kind: 'doodle' }) } });
  w.deps.removeBlob = async () => Promise.reject(new Error('offline'));
  await sweep(w.deps, []);
  expect(Object.keys(w.data['us-board.items'])).toEqual(['pic']);
});
