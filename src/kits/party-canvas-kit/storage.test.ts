import { describe, expect, it, vi } from 'vitest';
import type { BatchOp, Doc } from '@/core/sdk';
import { decodeDrawing } from './codec';
import { LIMITS } from './constants';
import { fixtureHeavy, fixtureLine, fixtureOtter } from './fixtures';
import { chunkIndex, deleteFrom, inkShard, readChunks, revealIn, saveTo, splitChunks } from './storage';
import type { ChunkDb } from './storage';
import type { Drawing, DrawingChunkDoc } from './types';

// Plain computing, no waiting: on a crowded machine it can take longer than the default 5 s.
vi.setConfig({ testTimeout: 30_000 });

const COLL = 'party-canvas-kit.test';
type ChunkRow = Doc<DrawingChunkDoc>;

/** A small collection in memory. `cold` hides its content until load(), like a collection nobody has opened. */
function memory(cold = false) {
  const rows = new Map<string, ChunkRow>();
  const batches: BatchOp[][] = [];
  let loaded = !cold;
  const store: ChunkDb = {
    list: () => (loaded ? [...rows.values()] : []),
    isLoading: () => !loaded,
    load: async () => {
      loaded = true;
    },
    reveal: async (_c, id) => {
      const row = rows.get(id);
      if (row) rows.set(id, { ...row, private: false });
    },
    batch: async (ops) => {
      batches.push(ops);
      for (const op of ops) {
        if (op.op === 'del') rows.delete(op.id);
        else if (op.op === 'set') rows.set(op.id, { id: op.id, coll: op.coll, data: op.data, private: op.opts?.private } as unknown as ChunkRow);
      }
    },
  };
  return { store, rows, batches };
}
const read = (rows: Map<string, ChunkRow>, id: string): Drawing | string => {
  const r = readChunks([...rows.values()], id);
  return r.status === 'whole' ? decodeDrawing(r.encoded) : r.status;
};

describe('storage', () => {
  it('saves in documents of at most 6 KB and reads the same drawing back', async () => {
    const m = memory();
    for (const [id, d] of Object.entries({ small: fixtureLine(), otter: fixtureOtter() })) {
      await saveTo(m.store, COLL, id, d);
      expect(read(m.rows, id)).toEqual(d);
    }
    const info = await saveTo(m.store, COLL, 'big', fixtureHeavy());
    expect(info.chunks).toBeGreaterThan(1);
    expect(info.chars).toBeLessThanOrEqual(LIMITS.SAVE_MAX_CHARS);
    for (const row of m.rows.values()) expect(JSON.stringify(row.data).length).toBeLessThanOrEqual(6144);
    expect(m.batches).toHaveLength(3);
  });
  it('leaves no stale chunk behind, warm or cold', async () => {
    for (const cold of [false, true]) {
      const m = memory(cold);
      const other = memory();
      await saveTo(other.store, COLL, 'one', fixtureHeavy());
      for (const [k, v] of other.rows) m.rows.set(k, v);
      expect(m.rows.size).toBeGreaterThan(1);
      await saveTo(m.store, COLL, 'one', fixtureLine());
      expect(read(m.rows, 'one')).toEqual(fixtureLine());
      await new Promise((r) => setTimeout(r, 0));
      expect([...m.rows.keys()]).toEqual(['one.c0']);
    }
  });
  it('reports what is missing, locked, half here or damaged', () => {
    const encoded = 'x'.repeat(15000);
    const docs = splitChunks(encoded).map((data, i) => ({ id: `a.c${i}`, data }) as unknown as ChunkRow);
    expect(docs).toHaveLength(3);
    expect(readChunks(docs, 'a')).toMatchObject({ status: 'whole', encoded });
    expect(readChunks([], 'a').status).toBe('missing');
    expect(readChunks(docs, 'b').status).toBe('missing');
    expect(readChunks(docs.slice(1), 'a').status).toBe('arriving');
    expect(readChunks(docs.slice(0, 2), 'a').status).toBe('arriving');
    const mixed = [docs[0], { ...docs[1], data: { ...docs[1].data, sum: 1 } } as ChunkRow, docs[2]];
    expect(readChunks(mixed, 'a').status).toBe('arriving');
    const damaged = [docs[0], { ...docs[1], data: { ...docs[1].data, data: 'y'.repeat(5900) } } as ChunkRow, docs[2]];
    expect(readChunks(damaged, 'a').status).toBe('arriving');
    expect(readChunks([{ ...docs[0], data: null, locked: true } as unknown as ChunkRow, docs[1]], 'a').status).toBe('locked');
  });
  it('always seals exactly two chunks under their own seal keys', async () => {
    const m = memory();
    for (const d of [fixtureLine(), fixtureHeavy()]) {
      m.batches.length = 0;
      expect((await saveTo(m.store, COLL, 'duo.me', d, { sealed: 'round-1' })).chunks).toBe(2);
      expect(m.batches[0].map((op) => (op.op === 'set' ? op.opts : null))).toEqual([{ sealed: 'round-1.c0' }, { sealed: 'round-1.c1' }]);
      expect(typeof read(m.rows, 'duo.me')).toBe('object');
    }
  });
  it('keeps private drawings private until revealed, and deletes only its own chunks', async () => {
    const m = memory();
    await saveTo(m.store, COLL, 'a', fixtureOtter(), { private: true });
    await saveTo(m.store, COLL, 'a.b', fixtureLine());
    expect([...m.rows.values()].filter((r) => r.private).length).toBeGreaterThan(0);
    await revealIn(m.store, COLL, 'a');
    expect([...m.rows.values()].some((r) => r.private)).toBe(false);
    await deleteFrom(m.store, COLL, 'a');
    expect([...m.rows.keys()]).toEqual(['a.b.c0']);
  });
  it('checks ids and names shards by month', async () => {
    const { store } = memory();
    for (const id of ['', 'a b', 'x'.repeat(73), 'a/b']) await expect(saveTo(store, COLL, id, fixtureLine())).rejects.toThrow(RangeError);
    expect([chunkIndex('a.c12', 'a'), chunkIndex('a.cx', 'a'), chunkIndex('ab.c1', 'a')]).toEqual([12, -1, -1]);
    expect(inkShard('party-doodle.ink', Date.UTC(2026, 11, 31, 23, 59))).toBe('party-doodle.ink.2026-12');
  });
});
