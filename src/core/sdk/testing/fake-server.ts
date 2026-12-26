// A stand-in for one Raft's Durable Object in unit tests.
import { applyData, type BatchResult, type DocsPage, type WireDoc, type WireOp } from '../protocol';

/** The server's side of the protocol, reduced to what the engine can observe. */
export class FakeServer {
  seq = 0;
  docs = new Map<string, WireDoc>();
  applied = new Set<string>();
  fetches: Array<{ coll: string; since: number }> = [];
  reset = false;

  write(id: string, ops: WireOp[], by: string): BatchResult {
    if (this.applied.has(id)) return { ok: true, seq: this.seq, docs: ops.flatMap((o) => this.docs.get(`${o.coll}/${o.id}`) ?? []) };
    const staged = new Map<string, WireDoc>();
    let seq = this.seq;
    for (const op of ops) {
      const key = `${op.coll}/${op.id}`;
      const cur = staged.get(key) ?? this.docs.get(key);
      const live = cur && !cur.deleted ? cur : undefined;
      if ('ifRev' in op && op.ifRev !== undefined && op.ifRev !== (live?.rev ?? 0)) {
        return { ok: false, error: { code: 'conflict', message: 'conflict' }, docs: cur ? [cur] : [] };
      }
      if (op.op === 'set' && op.data === 'refuse') return { ok: false, error: { code: 'forbidden', message: 'no' } };
      const data = applyData(live?.data, op);
      staged.set(key, {
        coll: op.coll, id: op.id, data: data ?? null, rev: (cur?.rev ?? 0) + 1, seq: ++seq,
        createdAt: live?.createdAt ?? 1, createdBy: live?.createdBy ?? by, updatedAt: 2, updatedBy: by,
        private: false, locked: false, deleted: data === undefined,
      });
    }
    this.seq = seq;
    this.applied.add(id);
    for (const [k, d] of staged) this.docs.set(k, d);
    return { ok: true, seq, docs: [...staged.values()] };
  }

  page(coll: string, since: number): DocsPage {
    this.fetches.push({ coll, since });
    const from = this.reset ? 0 : since;
    const docs = [...this.docs.values()].filter((d) => d.coll === coll && d.seq > from && !(from === 0 && d.deleted));
    return { seq: this.seq, reset: this.reset && since > 0, more: false, docs: structuredClone(docs) };
  }
}
