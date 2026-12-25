// My private document (`meta-rhythm.pace/{me}`): pace, last stamp day, and counts only I can read.
import { COLL } from './config';
import { crew, db } from './platform';
import type { BatchOp } from './platform';
import type { MyRhythm } from './docs';

/** Merge first (which creates the document as private), then count. One atomic batch. */
export async function writeMine(patch: Partial<MyRhythm>, inc: readonly string[] = []): Promise<void> {
  const c = crew();
  if (!c) return;
  const ops: BatchOp[] = [
    { op: 'merge', coll: COLL.pace, id: c.me, patch: { ...patch }, opts: { private: true } },
    ...inc.map((field): BatchOp => ({ op: 'inc', coll: COLL.pace, id: c.me, field, by: 1 })),
  ];
  await db.batch(ops);
}
