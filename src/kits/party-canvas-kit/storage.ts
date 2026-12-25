// Canvas Kit — keeping drawings as documents: chunks under the caller's collection, and the hooks that read them.
import { useMemo, useRef } from 'react';
import { db, useCollection, useConnection } from '@/core/sdk';
import type { BatchOp, Doc, Json, WriteOpts } from '@/core/sdk';
import { decodeDrawing, fnv1a } from './codec';
import { LIMITS, RULES } from './constants';
import { fit } from './fit';
import type { Drawing, DrawingChunkDoc, SaveInfo, SaveOptions, StoredDrawingState } from './types';

/** The part of the SDK's `db` this module writes through; the unit tests pass a small in-memory one. */
export interface ChunkDb {
  list(coll: string): Doc<DrawingChunkDoc>[];
  load(coll: string): Promise<void>;
  isLoading(coll: string): boolean;
  batch(ops: BatchOp[]): Promise<void>;
  reveal(coll: string, id: string): Promise<unknown>;
}

const ID = /^[A-Za-z0-9._-]+$/;
function checkId(id: string): void {
  if (typeof id !== 'string' || id.length < 1 || id.length > RULES.ID_MAX || !ID.test(id)) {
    throw new RangeError(`A drawing id is 1 to ${RULES.ID_MAX} characters of A-Z a-z 0-9 . _ -`);
  }
}

/** Index of a chunk document of drawing `id`, or -1 when the document is something else. */
export function chunkIndex(docId: string, id: string): number {
  if (!docId.startsWith(`${id}.c`)) return -1;
  const rest = docId.slice(id.length + 2);
  return /^\d{1,3}$/.test(rest) ? Number(rest) : -1;
}

/** Split an encoded drawing. `exact` forces that many chunks (the last ones may be empty). */
export function splitChunks(encoded: string, exact?: number): DrawingChunkDoc[] {
  const n = exact ?? Math.max(1, Math.ceil(encoded.length / LIMITS.CHUNK_CHARS));
  const sum = fnv1a(encoded);
  return Array.from({ length: n }, (_, i) => ({
    k: 'ink' as const, v: 1 as const, i, n, len: encoded.length, sum,
    data: encoded.slice(i * LIMITS.CHUNK_CHARS, (i + 1) * LIMITS.CHUNK_CHARS),
  }));
}

export type ChunkRead =
  | { status: 'missing' | 'locked' | 'arriving' }
  | { status: 'whole'; sum: number; encoded: string };

/**
 * What the chunk documents of one drawing add up to. The first chunk says how many there are; higher-numbered
 * leftovers of an earlier, longer save are ignored.
 */
export function readChunks(docs: readonly Doc<DrawingChunkDoc>[], id: string): ChunkRead {
  const found = new Map<number, Doc<DrawingChunkDoc>>();
  for (const d of docs) {
    const i = chunkIndex(d.id, id);
    if (i >= 0) found.set(i, d);
  }
  if (found.size === 0) return { status: 'missing' };
  for (const d of found.values()) if (d.locked) return { status: 'locked' };
  const head = found.get(0)?.data;
  if (!head) return { status: 'arriving' };
  let encoded = '';
  for (let i = 0; i < head.n; i++) {
    const c = found.get(i)?.data;
    if (!c || c.sum !== head.sum || c.n !== head.n || c.len !== head.len || typeof c.data !== 'string') return { status: 'arriving' };
    encoded += c.data;
  }
  if (encoded.length !== head.len || fnv1a(encoded) !== head.sum) return { status: 'arriving' };
  return { status: 'whole', sum: head.sum, encoded };
}

const staleIds = (store: ChunkDb, coll: string, id: string, from: number): string[] =>
  store.list(coll).filter((d) => !d.locked && chunkIndex(d.id, id) >= from).map((d) => d.id);

export async function saveTo(store: ChunkDb, coll: string, id: string, d: Drawing, opts: SaveOptions = {}): Promise<SaveInfo> {
  checkId(id);
  const sealed = opts.sealed;
  const max = sealed ? LIMITS.SEALED_CHUNKS * LIMITS.CHUNK_CHARS : LIMITS.SAVE_MAX_CHARS;
  const { encoded, epsilon } = fit(d, max, true);
  const chunks = splitChunks(encoded, sealed ? LIMITS.SEALED_CHUNKS : undefined);
  const ops: BatchOp[] = chunks.map((c, i) => {
    const write: WriteOpts | undefined = sealed ? { sealed: `${sealed}.c${i}` } : opts.private ? { private: true } : undefined;
    return { op: 'set', coll, id: `${id}.c${i}`, data: c as unknown as Json, ...(write ? { opts: write } : {}) };
  });
  for (const stale of staleIds(store, coll, id, chunks.length)) ops.push({ op: 'del', coll, id: stale });
  const unread = store.isLoading(coll);
  await store.batch(ops);
  if (unread) {
    // The collection was not in memory, so leftovers of an earlier save were out of sight. Look again once it
    // is, without holding the caller up. Readers ignore leftovers, so this is only housekeeping.
    void store.load(coll).then(() => {
      const mine = readChunks(store.list(coll), id);
      if (mine.status !== 'whole' || mine.encoded !== encoded) return undefined; // saved again meanwhile
      const late = staleIds(store, coll, id, chunks.length);
      return late.length > 0 ? store.batch(late.map((x) => ({ op: 'del' as const, coll, id: x }))) : undefined;
    }).catch(() => undefined);
  }
  return { chunks: chunks.length, chars: encoded.length, epsilon };
}

export async function revealIn(store: ChunkDb, coll: string, id: string): Promise<void> {
  checkId(id);
  await store.load(coll);
  const hidden = store.list(coll).filter((d) => d.private && !d.locked && chunkIndex(d.id, id) >= 0);
  await Promise.all(hidden.map((d) => store.reveal(coll, d.id)));
}

export async function deleteFrom(store: ChunkDb, coll: string, id: string): Promise<void> {
  checkId(id);
  if (store.isLoading(coll)) await store.load(coll);
  const ids = staleIds(store, coll, id, 0);
  if (ids.length > 0) await store.batch(ids.map((x) => ({ op: 'del' as const, coll, id: x })));
}

/**
 * Writes chunk documents `<id>.c0 … <id>.c<n-1>` (each at most 6 KB) under `collection`, and deletes stale
 * higher-numbered chunks of an earlier save. Resolves as soon as it is applied on this phone, online or not.
 */
export function saveDrawing(collection: string, id: string, d: Drawing, opts?: SaveOptions): Promise<SaveInfo> {
  return saveTo(db, collection, id, d, opts);
}
/** Make a private drawing visible to the partner. Needs the server: rejects with OfflineError when offline. */
export function revealDrawing(collection: string, id: string): Promise<void> {
  return revealIn(db, collection, id);
}
export function deleteDrawing(collection: string, id: string): Promise<void> {
  return deleteFrom(db, collection, id);
}

const LOADING: StoredDrawingState = { status: 'loading' };
const MISSING: StoredDrawingState = { status: 'missing' };
const ARRIVING: StoredDrawingState = { status: 'arriving' };
const LOCKED: StoredDrawingState = { status: 'locked' };

/** A stored drawing and how far along it is. Without an id nothing is looked up and the status is 'missing'. */
export function useStoredDrawingState(collection: string, id: string | null | undefined): StoredDrawingState {
  const { docs, loading } = useCollection<DrawingChunkDoc>(collection);
  const { online, syncing } = useConnection();
  const cache = useRef<{ key: string; state: StoredDrawingState } | null>(null);
  const read = useMemo((): ChunkRead => (id && collection ? readChunks(docs, id) : { status: 'missing' }), [docs, id, collection]);

  // On a new device a collection is briefly read but empty while the server is asked: that is not "missing" yet.
  const settled = useRef('');
  const place = `${collection}/${id ?? ''}`;
  if (!loading && !(online && syncing)) settled.current = place;

  if (!id || !collection) return MISSING;
  if (loading) return LOADING;
  switch (read.status) {
    case 'missing': return settled.current === place ? MISSING : LOADING;
    case 'locked': return LOCKED;
    case 'arriving': return ARRIVING;
    case 'whole': {
      const key = `${place}#${read.sum}`;
      if (cache.current?.key !== key) cache.current = { key, state: decodeStored(read.encoded, place) };
      return cache.current.state;
    }
  }
}

function decodeStored(encoded: string, place: string): StoredDrawingState {
  try {
    return { status: 'ready', drawing: decodeDrawing(encoded) };
  } catch {
    console.warn(`[party-canvas-kit] the stored drawing ${place} cannot be read`);
    return MISSING;
  }
}

export function useStoredDrawing(collection: string, id: string): Drawing | undefined {
  return useStoredDrawingState(collection, id).drawing;
}

/** `<base>.<YYYY-MM>` from a server timestamp (UTC month), so drawing collections stay small. */
export function inkShard(base: string, at: number): string {
  return `${base}.${new Date(at).toISOString().slice(0, 7)}`;
}
