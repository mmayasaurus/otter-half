// The core pure function of the module (spec 4.2): every action writes its own field and visibility is derived,
// so late offline writes cannot resurrect or lose rows.
import type { AddStamp, Amount, ItemDoc, MemberId, Row } from '../types';
import { amountsLabel, stampAmounts, sumAmounts, withDelta } from './amounts';

export interface ItemView {
  /** listed at all (not removed, not swept) */
  visible: boolean;
  removed: boolean;
  cleared: boolean;
  lastAdd: number;
  /** members who added it in this cycle, oldest add first */
  adders: MemberId[];
  /** paw dots on an open row: who added since it was last ticked (or the latest adder) */
  paws: MemberId[];
  /** both partners added it since it was last ticked */
  twin: boolean;
  /** the first amount, stepper included */
  qty?: number;
  unit?: string;
  /** amounts of another kind, which cannot be added to the first */
  more?: Amount[];
}

const validStamp = (s: unknown): s is AddStamp =>
  typeof s === 'object' && s !== null && typeof (s as AddStamp).at === 'number';

export function itemView(d: ItemDoc | null | undefined): ItemView | null {
  if (!d || typeof d !== 'object' || !d.listId || !d.title || !d.adds || typeof d.adds !== 'object') return null;
  const members = Object.keys(d.adds).filter((m) => validStamp(d.adds[m]));
  if (members.length === 0) return null;
  const at = (m: MemberId): number => d.adds[m].at;
  const byAddTime = (a: MemberId, b: MemberId): number => at(a) - at(b) || (a < b ? -1 : a > b ? 1 : 0);
  const lastAdd = Math.max(...members.map(at));
  const removed = d.deletedAt != null && d.deletedAt >= lastAdd;
  const cleared = d.clearedAt != null && d.clearedAt >= lastAdd;
  const cycleFloor = Math.max(d.clearedAt ?? 0, d.deletedAt ?? 0); // adds at or below this belong to past cycles
  const adders = members.filter((m) => at(m) > cycleFloor).sort(byAddTime);
  const freshFloor = Math.max(cycleFloor, d.doneAt ?? 0);
  const fresh = adders.filter((m) => at(m) > freshFloor); // added since it was last ticked
  const adj = typeof d.adj === 'number' ? d.adj : 0;
  const [stated, ...more] = statedAmounts(d, adders);
  const first = stated || adj !== 0 ? withDelta(stated ?? { qty: 1 }, adj) : undefined;
  return {
    visible: !removed && !cleared,
    removed,
    cleared,
    lastAdd,
    adders,
    paws: fresh.length ? fresh : adders.slice(-1),
    twin: fresh.length === 2,
    qty: first?.qty,
    unit: first?.unit,
    more: more.length ? more : undefined,
  };
}

/** What this cycle's adders asked for, added up, before the stepper. */
export const statedAmounts = (d: Pick<ItemDoc, 'adds'>, adders: readonly MemberId[]): Amount[] =>
  sumAmounts(adders.flatMap((m) => stampAmounts(d.adds[m])));

/** Everything a row asks for, the stepper included; empty when nobody named a quantity. */
export const viewAmounts = (v: Pick<ItemView, 'qty' | 'unit' | 'more'>): Amount[] =>
  (v.qty == null ? [] : [{ qty: v.qty, unit: v.unit }, ...(v.more ?? [])]);

/** The floor below which adds belong to past cycles (see itemView). */
export function cycleFloorOf(d: ItemDoc): number {
  return Math.max(d.clearedAt ?? 0, d.deletedAt ?? 0);
}

export interface ItemRow extends Row<ItemDoc> { view: ItemView }

/** Rows that pass itemView, in document order. Malformed documents are dropped. */
export function toItemRows(docs: readonly { id: string; data: ItemDoc; pending: boolean; rev: number; private: boolean }[]): ItemRow[] {
  const out: ItemRow[] = [];
  for (const d of docs) {
    const view = itemView(d.data);
    if (view) out.push({ id: d.id, data: d.data, pending: d.pending, rev: d.rev, isPrivate: d.private, view });
  }
  return out;
}

export const isOpen = (r: ItemRow): boolean => r.view.visible && !r.data.done;
export const inBasket = (r: ItemRow): boolean => r.view.visible && r.data.done === true;

/** Code-unit comparison of position keys, ties broken by id (both phones agree). Missing keys sort last. */
export function byPos(a: { id: string; data: { pos?: string } }, b: { id: string; data: { pos?: string } }): number {
  const pa = a.data.pos;
  const pb = b.data.pos;
  if (pa !== pb) {
    if (!pa) return 1;
    if (!pb) return -1;
    return pa < pb ? -1 : 1;
  }
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export function sortRows<T extends { id: string; data: { pos?: string } }>(rows: readonly T[]): T[] {
  return [...rows].sort(byPos);
}

/** The greatest position key among rows (null when there are none) — new rows append after it. */
export function lastPos(rows: readonly { data: { pos?: string } }[]): string | null {
  let best: string | null = null;
  for (const r of rows) if (r.data.pos && (best === null || r.data.pos > best)) best = r.data.pos;
  return best;
}

/** Quantity chip text: "×2", "2 kg", "2 + 1 bag", or '' when there is nothing to show. */
export const qtyLabel = (view: Pick<ItemView, 'qty' | 'unit' | 'more'>): string => amountsLabel(viewAmounts(view));

/** Basket rows, newest tick first. */
export function basketRows(rows: readonly ItemRow[]): ItemRow[] {
  return rows.filter(inBasket).sort((a, b) => (b.data.doneAt ?? 0) - (a.data.doneAt ?? 0) || byPos(a, b));
}
