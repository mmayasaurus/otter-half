// Which tables are out, and what lies on them (spec 4.2). Pure: the kit's dealer comes in as an argument.
import type { ItemId } from '@/kits/pet-goods-kit';
import { MAX_TABLES, SEEN_MAX } from './constants';
import type { Catalog, MarketDay, MemberId, TableSlot } from './types';

const TABLE_SIZE = 8;
/** Further reshuffles tried to fill a fresh table once repeats are taken out. */
const REFILLS = 3;

const askedBy = (doc: MarketDay | undefined, memberIds: readonly MemberId[]): number =>
  memberIds.filter((id) => doc?.fresh?.[id] !== undefined).length;

/** How many tables are out: the first, plus one for each current member who asked. */
export function stallPages(doc: MarketDay | undefined, memberIds: readonly MemberId[]): number {
  return Math.min(MAX_TABLES, 1 + askedBy(doc, memberIds));
}

export function canAskFresh(doc: MarketDay | undefined, myId: MemberId, memberIds: readonly MemberId[]): boolean {
  return doc?.fresh?.[myId] === undefined && stallPages(doc, memberIds) < MAX_TABLES;
}

const sellable = (slot: TableSlot, catalog: Catalog): boolean =>
  Object.prototype.hasOwnProperty.call(catalog, slot.itemId) && catalog[slot.itemId]?.price !== undefined;

/**
 * The tables of a day, first table first. `deal(n)` is the kit's `dailyStall` with `reshuffle: n`. Raw reshuffles
 * overlap (one slot is the same in all of them), so later tables skip what already lies on an earlier one.
 */
export function stallTables<S extends TableSlot>(deal: (reshuffle: number) => readonly S[], count: number, catalog: Catalog): S[][] {
  const tables: S[][] = [];
  const used = new Set<ItemId>();
  for (let page = 0; page < Math.min(count, MAX_TABLES); page++) {
    const table: S[] = [];
    const rounds = page === 0 ? 1 : 1 + REFILLS;
    for (let r = 0; r < rounds && table.length < TABLE_SIZE; r++) {
      for (const slot of deal(page + r * MAX_TABLES)) {
        if (table.length >= TABLE_SIZE) break;
        if (used.has(slot.itemId) || !sellable(slot, catalog)) continue;
        used.add(slot.itemId);
        table.push(slot);
      }
    }
    tables.push(table);
  }
  return tables;
}

/** Wearables go to Quill, everything else to Marigold; the order is kept and unknown ids are left out. */
export function splitStall<S extends TableSlot>(slots: readonly S[], catalog: Catalog): { quill: S[]; marigold: S[] } {
  const quill: S[] = [];
  const marigold: S[] = [];
  for (const slot of slots) {
    const def = Object.prototype.hasOwnProperty.call(catalog, slot.itemId) ? catalog[slot.itemId] : undefined;
    if (def) (def.kind === 'wearable' ? quill : marigold).push(slot);
  }
  return { quill, marigold };
}

/** The `seen` list to store, or null when the stored one already covers every table that is out. */
export function unionSeen(stored: readonly ItemId[] | undefined, tables: readonly (readonly TableSlot[])[]): ItemId[] | null {
  const have = new Set(stored ?? []);
  const out = tables.flat().map((s) => s.itemId);
  if (out.every((id) => have.has(id))) return null;
  return [...new Set([...out, ...have])].slice(0, SEEN_MAX);
}
