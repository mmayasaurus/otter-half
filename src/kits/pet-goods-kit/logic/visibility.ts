// Who sees what (spec 4.2). Pure.
import type { ItemDef, ItemId, ItemKind, MemberId, OwnedItem } from '../types';
import type { OwnedDoc, Row } from './docs';

export function isLive(d: OwnedDoc): boolean {
  return !d.hold;
}

/** The list filter for viewer `me`. */
export function visible(me: MemberId, d: OwnedDoc, openedGiftIds: ReadonlySet<string>): boolean {
  return !d.hold
    && (!d.stash || d.owner === me)
    && !(d.wrappedIn !== undefined && d.owner === me && !openedGiftIds.has(d.wrappedIn));
}

export function isOwnedDoc(data: unknown): data is OwnedDoc {
  if (!data || typeof data !== 'object') return false;
  const d = data as Partial<OwnedDoc>;
  return typeof d.itemId === 'string' && typeof d.owner === 'string' && typeof d.acquiredAt === 'number';
}

export function toOwnedItem(row: Row<OwnedDoc>): OwnedItem {
  const d = row.data;
  const out: OwnedItem = { id: row.id, itemId: d.itemId, owner: d.owner, acquiredAt: d.acquiredAt, via: d.via };
  if (d.variant) out.variant = d.variant;
  if (d.giftedBy) out.giftedBy = d.giftedBy;
  if (d.note) out.note = d.note;
  if (d.inUse) out.inUse = d.inUse;
  if (d.meta && Object.keys(d.meta).length) out.meta = d.meta;
  return out;
}

export type Who = MemberId | 'raft' | 'either' | 'any';

/** Raw ownership: every live document, stash and wrapped parcels included. */
export function rawRows(rows: readonly Row<OwnedDoc>[]): Row<OwnedDoc>[] {
  return rows.filter((r) => isOwnedDoc(r.data) && isLive(r.data));
}

export function visibleRows(rows: readonly Row<OwnedDoc>[], me: MemberId, opened: ReadonlySet<string>): Row<OwnedDoc>[] {
  return rows.filter((r) => isOwnedDoc(r.data) && visible(me, r.data, opened));
}

function ownerMatches(owner: string, who: Who): boolean {
  return who === 'either' || who === 'any' || owner === who;
}

/**
 * Does a copy exist among `rows`? `variant` undefined = any form; null = the base form only; a string = that tint.
 */
export function hasCopy(rows: readonly Row<OwnedDoc>[], itemId: ItemId, who: Who, variant?: string | null): boolean {
  return rows.some((r) => r.data.itemId === itemId && ownerMatches(r.data.owner, who)
    && (variant === undefined || (variant === null ? !r.data.variant : r.data.variant === variant)));
}

export interface InventoryFilter { kind?: ItemKind; owner?: MemberId | 'raft' | 'any'; set?: string }

/** `useInventory`: visible things, without my own stash, unknown ids left out, oldest first. */
export function inventory(
  rows: readonly Row<OwnedDoc>[], me: MemberId, opened: ReadonlySet<string>,
  catalog: Readonly<Record<ItemId, ItemDef>>, filter: InventoryFilter = {},
): OwnedItem[] {
  const owner = filter.owner ?? 'any';
  return visibleRows(rows, me, opened)
    .filter((r) => {
      const def = catalog[r.data.itemId];
      if (!def) return false;
      if (r.data.stash) return false;
      if (owner !== 'any' && r.data.owner !== owner) return false;
      if (filter.kind && def.kind !== filter.kind) return false;
      if (filter.set && def.set !== filter.set) return false;
      return true;
    })
    .sort((a, b) => a.data.acquiredAt - b.data.acquiredAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .map(toOwnedItem);
}

/** Groups copies of the same item and tint. A gifted copy (with its note) leads its group. */
export function groupByItem(items: readonly OwnedItem[]): { itemId: ItemId; variant?: string; copies: OwnedItem[] }[] {
  const groups = new Map<string, { itemId: ItemId; variant?: string; copies: OwnedItem[] }>();
  for (const it of items) {
    const key = `${it.itemId}#${it.variant ?? ''}`;
    let g = groups.get(key);
    if (!g) {
      g = it.variant ? { itemId: it.itemId, variant: it.variant, copies: [] } : { itemId: it.itemId, copies: [] };
      groups.set(key, g);
    }
    g.copies.push(it);
  }
  for (const g of groups.values()) {
    g.copies.sort((a, b) => Number(Boolean(b.giftedBy)) - Number(Boolean(a.giftedBy)) || a.acquiredAt - b.acquiredAt);
  }
  return [...groups.values()];
}

export function ownership(
  rows: readonly Row<OwnedDoc>[], me: MemberId, partner: MemberId | null, opened: ReadonlySet<string>,
  itemId: ItemId, variant?: string,
): { mine: boolean; theirs: boolean; raft: boolean; copies: number } {
  const vis = visibleRows(rows, me, opened).filter((r) => r.data.itemId === itemId
    && !r.data.stash && (variant === undefined || r.data.variant === variant));
  return {
    mine: vis.some((r) => r.data.owner === me),
    theirs: partner !== null && vis.some((r) => r.data.owner === partner),
    raft: vis.some((r) => r.data.owner === 'raft'),
    copies: vis.length,
  };
}

/** Clips a meta object to the stored limits: 8 keys, strings of 140 chars, finite numbers. */
export function cleanMeta(meta: Record<string, unknown> | undefined): Record<string, string | number> | undefined {
  if (!meta) return undefined;
  const out: Record<string, string | number> = {};
  let n = 0;
  for (const [k, v] of Object.entries(meta)) {
    if (n >= 8) break;
    if (typeof v === 'string') { out[k] = v.slice(0, 140); n++; }
    else if (typeof v === 'number' && Number.isFinite(v)) { out[k] = v; n++; }
  }
  return n ? out : undefined;
}
