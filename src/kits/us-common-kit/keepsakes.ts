// Keepsakes store (spec 4.5). The rules are in keepRules.ts.
import { useMemo } from 'react';
import { db, now, useCollection, useDoc, type Doc, type Json } from '@/core/sdk';
import { people, usePeople } from './ctx';
import { keepsakeId } from './ids';
import { KEEP_SIDE_MAX, planKeep, queryKeepsakes, type KeepsakeDoc } from './keepRules';
import { COLL, cached } from './platform';
import { cut } from './text';
import type { KeepInput, Keepsake, KeepResult, KeepsakeQuery, UsRef } from './types';

type JsonObject = { [key: string]: Json };

/** Put something in the scrapbook. One source has one keepsake however often, and from wherever, it is kept. */
export async function keep(k: KeepInput, o: { auto?: boolean } = {}): Promise<KeepResult> {
  if (!people()) return { ok: false, reason: 'invalid' };
  const first = planKeep(null, k, { auto: o.auto, at: now() });
  if (!first.ok) return first;
  await cached(COLL.keepsakes);
  const plan = planKeep(db.get<KeepsakeDoc>(COLL.keepsakes, first.id)?.data, k, { auto: o.auto, at: now() });
  if (!plan.ok) return plan;
  // A merge even for the first keep: when both phones keep the same thing offline, both partners' sides survive.
  const change = plan.write ?? plan.patch;
  if (change) await db.merge(COLL.keepsakes, plan.id, change as unknown as JsonObject);
  return { ok: true, id: plan.id };
}

export async function unkeep(source: UsRef): Promise<void> {
  if (!people()) return;
  await cached(COLL.keepsakes);
  const doc = db.get<KeepsakeDoc>(COLL.keepsakes, keepsakeId(source));
  if (doc && doc.data.deletedAt == null) await db.merge(COLL.keepsakes, doc.id, { deletedAt: now() });
}

const kept = (doc: Doc<KeepsakeDoc> | undefined): boolean => doc?.data != null && doc.data.deletedAt == null;

/** Sync, from the cache. */
export function isKept(source: UsRef): boolean {
  return people() != null && kept(db.get<KeepsakeDoc>(COLL.keepsakes, keepsakeId(source)));
}

export function useIsKept(source: UsRef): boolean {
  usePeople();
  return kept(useDoc<KeepsakeDoc>(COLL.keepsakes, keepsakeId(source)).doc);
}

/** My own line on something that is kept. Null takes it away. The partner's line is never touched. */
export async function setMySide(source: UsRef, line: string | null): Promise<void> {
  const p = people();
  if (!p) return;
  await cached(COLL.keepsakes);
  const id = keepsakeId(source);
  if (!kept(db.get<KeepsakeDoc>(COLL.keepsakes, id))) return;
  await db.merge(COLL.keepsakes, id, { sides: { [p.me.id]: (line && cut(line, KEEP_SIDE_MAX)) || null } });
}

const lists = new WeakMap<object, Keepsake[]>();

/** The scrapbook stream, newest day first. */
export function useKeepsakes(q: KeepsakeQuery = {}): Keepsake[] {
  usePeople();
  const { docs } = useCollection<KeepsakeDoc>(COLL.keepsakes);
  const query = JSON.stringify(q);
  return useMemo(() => {
    let all = lists.get(docs);
    if (!all) lists.set(docs, (all = docs.filter((d) => d.data).map((d) => ({ ...d.data, id: d.id, pending: d.pending }))));
    return queryKeepsakes(all, JSON.parse(query) as KeepsakeQuery);
  }, [docs, query]);
}
