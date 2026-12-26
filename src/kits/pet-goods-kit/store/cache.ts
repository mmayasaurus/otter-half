// Reads over the local cache, shared by the store and the hooks.
import type { MemberId } from '../types';
import { COLL } from '../logic/docs';
import type { GiftDoc, OwnedDoc, PocketDoc, Row, WishDoc, AskDoc } from '../logic/docs';
import { isGiftDoc } from '../logic/giftState';
import { isOwnedDoc, visibleRows } from '../logic/visibility';
import { isWishDoc } from '../logic/wishRules';
import type { GoodsDb } from './deps';
import { changed } from './held';
import type { Held } from './held';

interface DocLike { id: string; data: unknown; locked?: boolean }
const memo = new WeakMap<readonly DocLike[], Row<unknown>[]>();

/** Documents that pass `guard`, as rows. Remembered per list, so every card on a screen shares the work. */
export function rowsOf<T>(docs: readonly DocLike[], guard: (data: unknown) => data is T): Row<T>[] {
  const hit = memo.get(docs);
  if (hit) return hit as Row<T>[];
  const rows: Row<T>[] = [];
  for (const d of docs) if (!d.locked && guard(d.data)) rows.push({ id: d.id, data: d.data });
  if (docs.length) memo.set(docs, rows);
  return rows;
}

export function isPocketDoc(data: unknown): data is PocketDoc {
  return Boolean(data) && typeof data === 'object' && typeof (data as Partial<PocketDoc>).arrivedAt === 'number';
}
export function isAskDoc(data: unknown): data is AskDoc {
  if (!data || typeof data !== 'object') return false;
  const a = data as Partial<AskDoc>;
  return typeof a.by === 'string' && typeof a.itemId === 'string' && typeof a.at === 'number' && typeof a.state === 'string';
}

export const pocketMap = (docs: readonly DocLike[]): Map<string, PocketDoc> => new Map(rowsOf(docs, isPocketDoc).map((r) => [r.id, r.data]));
export const openedIds = (pockets: ReadonlyMap<string, PocketDoc>): Set<string> => {
  const out = new Set<string>();
  for (const [id, p] of pockets) if (p.openedAt !== undefined) out.add(id);
  return out;
};

export interface Cache {
  /** synced things, and those this phone is still handing out */
  owned(): Row<OwnedDoc>[];
  gifts(): Row<GiftDoc>[];
  pockets(): Map<string, PocketDoc>;
  wishes(): Row<WishDoc>[];
  asks(): Row<AskDoc>[];
  opened(): Set<string>;
  ownedRow(id: string): Row<OwnedDoc> | undefined;
  /** what `me` can see, without things bought to give */
  shelf(me: MemberId): Row<OwnedDoc>[];
}

export function makeCache(db: GoodsDb, held: Held): Cache {
  const cache: Cache = {
    owned: () => held.over(rowsOf(db.list(COLL.owned), isOwnedDoc)),
    gifts: () => rowsOf(db.list(COLL.gifts), isGiftDoc),
    pockets: () => pocketMap(db.list(COLL.pocket)),
    wishes: () => rowsOf(db.list(COLL.wishes), isWishDoc),
    asks: () => rowsOf(db.list(COLL.asks), isAskDoc),
    opened: () => openedIds(cache.pockets()),
    ownedRow: (id) => {
      const data: unknown = db.get(COLL.owned, id)?.data;
      if (isOwnedDoc(data)) return { id, data };
      const g = held.get(id);
      return g && { id, data: changed(g.doc, g.change) };
    },
    shelf: (me) => visibleRows(cache.owned(), me, cache.opened()).filter((r) => !r.data.stash),
  };
  return cache;
}
