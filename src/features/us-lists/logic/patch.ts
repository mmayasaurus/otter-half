// JSON merge patch, the way db.merge applies it (null removes a key, arrays replace, objects merge). Pure.
// Planners use it to preview their own writes (two "milk" in one multi-add) and tests use it as a tiny server.
import type { BatchOp, Json } from '@/core/sdk';

type Obj = { [key: string]: Json };
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

export function applyPatch<T>(target: T | undefined, patch: Json): T {
  if (!isObj(patch)) return patch as unknown as T;
  const out: Obj = isObj(target) ? { ...(target as unknown as Obj) } : {};
  for (const [k, v] of Object.entries(patch)) {
    if (v === null) delete out[k];
    else if (isObj(v)) out[k] = applyPatch(out[k] as Json | undefined, v) as Json;
    else out[k] = v;
  }
  return out as unknown as T;
}

/** Apply batch ops to a plain in-memory store keyed `coll/id` (set, merge, del; inc on top-level fields). */
export function applyOps(store: Map<string, unknown>, ops: readonly BatchOp[]): void {
  for (const op of ops) {
    const key = `${op.coll}/${op.id}`;
    if (op.op === 'set') store.set(key, op.data);
    else if (op.op === 'merge') store.set(key, applyPatch(store.get(key), op.patch));
    else if (op.op === 'del') store.delete(key);
    else {
      const cur = (store.get(key) ?? {}) as Record<string, unknown>;
      const n = typeof cur[op.field] === 'number' ? (cur[op.field] as number) : 0;
      store.set(key, { ...cur, [op.field]: n + op.by });
    }
  }
}
