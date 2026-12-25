// Shared fixtures for this folder's unit tests: a tiny in-memory store and builders. Not imported by the app.
import type { BatchOp } from '@/core/sdk';
import { normalizeName } from '@/kits/us-plan-kit';
import { COLL } from '../constants';
import type { ItemDoc, ListKind } from '../types';
import { planAdd } from './add';
import type { AddContext, AddInput, AddPlan } from './add';
import { lastPos, toItemRows } from './itemState';
import type { ItemRow } from './itemState';
import { applyOps } from './patch';
import { sectionFor } from './sections';

export const ME = 'm-ana';
export const YOU = 'm-sam';
export const T0 = 1_800_000_000_000;
export const TODAY = '2027-01-15'; // a Friday

export const item = (title: string, over: Partial<ItemDoc> = {}): ItemDoc => ({
  listId: 'L', title, norm: normalizeName(title), pos: 'a0', done: false, adds: { [ME]: { at: T0 } }, ...over,
});

export const row = (id: string, title: string, over: Partial<ItemDoc> = {}): ItemRow =>
  toItemRows([{ id, data: item(title, over), pending: false, rev: 1, private: false }])[0];

/** A tiny server: documents by `coll/id`, with an adder for either partner. */
export class Store {
  readonly docs = new Map<string, unknown>();
  apply(ops: readonly BatchOp[]): void {
    applyOps(this.docs, ops);
  }
  get<T>(coll: string, id: string): T | undefined {
    return this.docs.get(`${coll}/${id}`) as T | undefined;
  }
  rows(listId = 'L'): ItemRow[] {
    const out: { id: string; data: ItemDoc; pending: boolean; rev: number; private: boolean }[] = [];
    for (const [key, data] of this.docs) {
      if (key.startsWith(`${COLL.items}/`)) out.push({ id: key.slice(COLL.items.length + 1), data: data as ItemDoc, pending: false, rev: 1, private: false });
    }
    return toItemRows(out).filter((r) => r.data.listId === listId);
  }
  ctx(me: string, now: number, kind: ListKind = 'groceries', over: Partial<AddContext> = {}): AddContext {
    let n = 0;
    return {
      listId: 'L', kind, me, now, today: TODAY,
      existing: (id) => this.get<ItemDoc>(COLL.items, id),
      lastPos: (group) => lastPos(this.rows().filter((r) => (kind === 'groceries' ? r.data.section === group : kind === 'packing' ? r.data.col === group : true))),
      sectionFor: (title) => sectionFor(title),
      newId: () => `id-${now}-${n++}`,
      ...over,
    };
  }
  add(me: string, now: number, inputs: AddInput[], kind: ListKind = 'groceries', over: Partial<AddContext> = {}): AddPlan {
    const plan = planAdd(inputs, this.ctx(me, now, kind, over));
    this.apply(plan.ops);
    return plan;
  }
}
