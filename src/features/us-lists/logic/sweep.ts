// Clear basket, Clear done, auto-sweep and Uncheck all (spec 4.6). Pure planners returning batches.
import type { BatchOp, Json } from '@/core/sdk';
import { addDays } from '@/kits/us-plan-kit';
import { AUTO_SWEEP_MS, BUY_KEEP_DAYS, COLL, SWEEP_CHUNK } from '../constants';
import type { BuyDoc, ItemDoc, LocalDay, SectionId } from '../types';
import type { ItemRow } from './itemState';
import { inBasket } from './itemState';

export interface SweepContext {
  now: number;
  today: LocalDay;
  /** record buy history (groceries only) */
  history: boolean;
  /** the history document id for a title (shared or the private variant) */
  historyId(title: string): string;
  /** cached history doc, to prune old buy days */
  existingHistory(id: string): BuyDoc | undefined;
  /** private list: history documents are created private */
  isPrivate?: boolean;
}

/** The history patch for one bought name: idempotent per local day, prunes days older than 180. */
export function buyPatch(title: string, norm: string, section: SectionId, existing: BuyDoc | undefined, now: number, today: LocalDay): Json {
  const buys: Record<string, Json> = { [today]: 1 };
  const floor = addDays(today, -BUY_KEEP_DAYS);
  for (const d of Object.keys(existing?.buys ?? {})) if (d < floor) buys[d] = null;
  return { kind: 'buy', title, norm, section, lastAt: now, buys };
}

/** Sweep ticked rows: each gets `clearedAt`, groceries also feed the history. Chunks of ≤ 50 items per batch. */
export function planSweep(rows: readonly ItemRow[], ctx: SweepContext): BatchOp[][] {
  const batches: BatchOp[][] = [];
  const targets = rows.filter(inBasket);
  for (let i = 0; i < targets.length; i += SWEEP_CHUNK) {
    const ops: BatchOp[] = [];
    const seenHistory = new Set<string>();
    for (const r of targets.slice(i, i + SWEEP_CHUNK)) {
      ops.push({ op: 'merge', coll: COLL.items, id: r.id, patch: { clearedAt: ctx.now } });
      if (!ctx.history) continue;
      const hid = ctx.historyId(r.data.title);
      if (seenHistory.has(hid)) continue;
      seenHistory.add(hid);
      const existing = ctx.existingHistory(hid);
      ops.push({
        op: 'merge', coll: COLL.history, id: hid,
        patch: buyPatch(r.data.title, r.data.norm, r.data.section ?? 'other', existing, ctx.now, ctx.today),
        ...(ctx.isPrivate && !existing ? { opts: { private: true } } : {}),
      });
    }
    batches.push(ops);
  }
  return batches;
}

/**
 * Undo of a sweep: the rows come back; the history entry stays (harmless). `rows` are the rows as they were
 * before the sweep: their earlier `clearedAt` is put back, so adds from past shops do not count as fresh again.
 */
export function planUnsweep(rows: readonly { id: string; data: Pick<ItemDoc, 'clearedAt'> }[]): BatchOp[] {
  return rows.map((r) => ({ op: 'merge', coll: COLL.items, id: r.id, patch: { clearedAt: r.data.clearedAt ?? null } }));
}

/** Basket rows old enough to be swept silently when a grocery list is opened. */
export function autoSweepTargets(rows: readonly ItemRow[], now: number): ItemRow[] {
  return rows.filter((r) => inBasket(r) && typeof r.data.doneAt === 'number' && r.data.doneAt < now - AUTO_SWEEP_MS);
}

/** "Uncheck all": every ticked visible row is un-ticked in one batch; returns the ops and what to redo on Undo. */
export function planUncheckAll(rows: readonly ItemRow[]): { ops: BatchOp[]; undo: BatchOp[] } {
  const ticked = rows.filter(inBasket);
  return {
    ops: ticked.map((r) => ({ op: 'merge', coll: COLL.items, id: r.id, patch: { done: false, doneAt: null, doneBy: null } })),
    undo: ticked.map((r) => ({
      op: 'merge', coll: COLL.items, id: r.id,
      patch: { done: true, doneAt: r.data.doneAt ?? null, doneBy: r.data.doneBy ?? null },
    })),
  };
}

export const tickPatch = (me: string, now: number): Json => ({ done: true, doneAt: now, doneBy: me, flare: null });
export const untickPatch = (): Json => ({ done: false, doneAt: null, doneBy: null });

/** Undo of a tick: back to exactly what the row was, including a flare the tick had answered. */
export const undoTickPatch = (before: Pick<ItemDoc, 'done' | 'doneAt' | 'doneBy' | 'flare'>): Json => ({
  done: before.done === true,
  doneAt: before.doneAt ?? null,
  doneBy: before.doneBy ?? null,
  flare: before.flare ? { by: before.flare.by, at: before.flare.at } : null,
});
