// Granting and reading things (spec 4.2, 4.3).
import type { Json } from '@/core/sdk';
import { COLL } from '../logic/docs';
import type { OwnedDoc } from '../logic/docs';
import { firstUsableGrantId, keyedDocId } from '../logic/ids';
import { pickUnownedFrom, resolveGrantVariant } from '../logic/pick';
import { cleanMeta, hasCopy, rawRows, toOwnedItem } from '../logic/visibility';
import type { Granted, GrantOpts, ItemId, MemberId, MetaPatch, OwnedItem } from '../types';
import type { Boot } from './boot';
import type { Cache } from './cache';
import type { GoodsDeps } from './deps';
import { GoodsError } from './errors';

export interface Inventory {
  grantItem(itemId: ItemId, opts: GrantOpts): Promise<Granted>;
  pickUnowned(pool: ItemId[], seed: string, opts?: { for?: MemberId | 'raft' | 'either' }): ItemId | null;
  getOwned(ownedId: string): OwnedItem | undefined;
  owns(itemId: ItemId, who?: MemberId | 'raft' | 'either', variant?: string): boolean;
  setMeta(ownedId: string, patch: MetaPatch): Promise<void>;
  markInUse(ownedId: string, tag: string | null): Promise<void>;
}

export function makeInventory(d: GoodsDeps, cache: Cache, boot: Boot): Inventory {
  async function grantItem(itemId: ItemId, opts: GrantOpts): Promise<Granted> {
    await boot.ready();
    const def = Object.prototype.hasOwnProperty.call(d.catalog, itemId) ? d.catalog[itemId] : undefined;
    if (!def) throw new GoodsError('unknown-item', `There is no item called "${itemId}"`);
    if (opts.variant !== undefined && !def.variants?.some((v) => v.id === opts.variant)) {
      throw new GoodsError('unknown-item', `"${itemId}" has no variant "${opts.variant}"`);
    }
    if (def.multi && !opts.key) throw new GoodsError('key-required', `Every ${def.name} is one of a kind, so granting one needs a key`);

    const raw = rawRows(cache.owned());
    if (opts.key) {
      const same = raw.find((r) => r.data.key === opts.key && r.data.itemId === itemId);
      if (same) return { ...toOwnedItem(same), fresh: false };
    }
    let id: string;
    let variant = opts.variant;
    if (def.multi) {
      id = keyedDocId(itemId, opts.key as string);
      const there = cache.ownedRow(id);
      if (there) return { ...toOwnedItem(there), fresh: false };
    } else {
      const form = resolveGrantVariant(def, raw, opts.to, opts.variant);
      if (form === 'have-all') {
        const base = raw.find((r) => r.data.itemId === itemId && r.data.owner === opts.to && !r.data.variant);
        if (base) return { ...toOwnedItem(base), fresh: false };
      } else variant = form.variant;
      if (variant !== undefined && hasCopy(raw, itemId, opts.to, variant)) {
        const copy = raw.find((r) => r.data.itemId === itemId && r.data.owner === opts.to && r.data.variant === variant);
        if (copy) return { ...toOwnedItem(copy), fresh: false };
      }
      id = firstUsableGrantId(opts.to, itemId, variant, (docId) => cache.ownedRow(docId)?.data.owner).id;
    }

    const doc: OwnedDoc = { itemId, owner: opts.to, acquiredAt: d.now(), via: opts.via };
    if (variant) doc.variant = variant;
    if (opts.key) doc.key = opts.key;
    const meta = cleanMeta(opts.meta);
    if (meta) doc.meta = meta;
    await d.db.set(COLL.owned, id, doc as unknown as Json);
    const item = toOwnedItem({ id, data: doc });
    if (!opts.quiet) d.toast(item);
    return { ...item, fresh: true };
  }

  async function patch(ownedId: string, change: Json): Promise<void> {
    await boot.ready();
    // a merge would create a stray document for an id that is gone
    if (!cache.ownedRow(ownedId)) throw new GoodsError('not-yours', `There is no owned thing with the id "${ownedId}"`);
    await d.db.merge(COLL.owned, ownedId, change);
  }

  return {
    grantItem,
    pickUnowned: (pool, seed, opts) => pickUnownedFrom(pool, seed, rawRows(cache.owned()), d.catalog, d.makeRng, opts?.for ?? 'either'),
    getOwned(ownedId) {
      const row = cache.ownedRow(ownedId);
      return row && !row.data.hold ? toOwnedItem(row) : undefined;
    },
    owns(itemId, who = 'either', variant) {
      const me = d.me()?.id;
      return me ? hasCopy(cache.shelf(me), itemId, who, variant) : false;
    },
    async setMeta(ownedId, change) {
      const out: Record<string, string | number | null> = {};
      for (const [k, v] of Object.entries(change)) {
        if (v === null) out[k] = null;
        else Object.assign(out, cleanMeta({ [k]: v }));
      }
      await boot.ready();
      const cur = cache.ownedRow(ownedId)?.data.meta ?? {};
      const room = 8 - Object.keys(cur).filter((k) => out[k] !== null).length;
      let added = 0;
      for (const k of Object.keys(out)) if (out[k] !== null && !(k in cur) && ++added > room) delete out[k];
      if (Object.keys(out).length) await patch(ownedId, { meta: out });
    },
    markInUse: (ownedId, tag) => patch(ownedId, { inUse: tag }),
  };
}
