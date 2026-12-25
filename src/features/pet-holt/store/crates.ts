// Housewarming crates: opening one, and finishing one that was interrupted (spec 4.10).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ConflictError, OfflineError, db, now, useCollection } from '@/core/sdk';
import { CATALOG, STARTER_KIT, goodsReady, grantItem, type OwnedItem } from '@/kits/pet-goods-kit';
import { MINE_WANTS, RAFT_WANTS, cratePool, pickCrate, type PoolItem } from '../logic/crates';
import { pieceDef } from '../logic/pieces';
import type { CrateDoc, ItemId, MemberId } from '../types';

export const BUILDS = 'pet-holt.builds';
export type CrateKind = 'mine' | 'raft';
export type OpenResult = { ok: true; items: ItemId[]; byMe: boolean } | { ok: false; reason: 'offline' | 'empty' };

const isCrate = (data: unknown): data is CrateDoc => typeof data === 'object' && data !== null
  && (data as CrateDoc).kind === 'crate' && Array.isArray((data as CrateDoc).items);

const POOL: PoolItem[] = Object.values(CATALOG).flatMap((item) => {
  const def = item.kind === 'decor' && item.rarity === 'common' ? pieceDef(item) : null;
  return def ? [{ id: item.id, zone: def.zone, starter: item.sources.includes('starter'), price: item.price?.shells ?? 999 }] : [];
});
const starterIds = new Set<ItemId>([...STARTER_KIT.member, ...STARTER_KIT.raft]);

async function fill(crateId: string, items: readonly ItemId[], to: MemberId | 'raft'): Promise<void> {
  for (const id of items) await grantItem(id, { to, via: 'starter', key: `holt-crate:${crateId}`, quiet: true });
}

export interface Crates { mine: boolean; raft: boolean; open(kind: CrateKind): Promise<OpenResult> }

export function useCrates(me: MemberId, spaceId: string, owned: readonly OwnedItem[], ready: boolean): Crates {
  const { docs, loading } = useCollection<CrateDoc>(BUILDS);
  const [busy, setBusy] = useState<CrateKind | null>(null);
  const crates = useMemo(() => new Map(docs.filter((d) => isCrate(d.data)).map((d) => [d.id, d.data])), [docs]);
  const mineId = `crate-${me}`;

  // a crate I opened whose contents never all arrived (the app closed in between): hand them over now
  const checked = useRef(new Set<string>());
  useEffect(() => {
    if (!ready || busy) return;
    for (const [id, crate] of crates) {
      if (crate.openedBy !== me || checked.current.has(id)) continue;
      checked.current.add(id);
      const to = id === 'crate-raft' ? 'raft' : me;
      const lost = crate.items.filter((item) => !owned.some((o) => o.itemId === item && o.owner === to));
      if (lost.length) void fill(id, lost, to).catch((error: unknown) => console.warn('[pet-holt] crate repair waits for a signal', error));
    }
  }, [ready, crates, owned, me, busy]);

  const open = useCallback(async (kind: CrateKind): Promise<OpenResult> => {
    const id = kind === 'raft' ? 'crate-raft' : `crate-${me}`;
    setBusy(kind);
    checked.current.add(id);
    try {
      await goodsReady();
      const wants = kind === 'raft' ? RAFT_WANTS : MINE_WANTS;
      const have = new Set<ItemId>([...starterIds, ...owned.map((o) => o.itemId)]);
      const opened = db.list<CrateDoc>(BUILDS).filter((d) => isCrate(d.data)).flatMap((d) => d.data.items);
      const items = pickCrate(cratePool(POOL, wants, have), kind === 'raft' ? `crate:raft:${spaceId}` : `crate:${me}`, wants, opened);
      if (!items.length) return { ok: false, reason: 'empty' };
      const crate: CrateDoc = { kind: 'crate', openedBy: me, openedAt: now(), items };
      try {
        await db.set(BUILDS, id, crate, { ifRev: 0 });
      } catch (error) {
        if (error instanceof OfflineError) return { ok: false, reason: 'offline' };
        if (!(error instanceof ConflictError)) throw error;
        const there = db.get<CrateDoc>(BUILDS, id)?.data;
        return there && isCrate(there) ? { ok: true, items: there.items, byMe: there.openedBy === me } : { ok: false, reason: 'offline' };
      }
      await fill(id, items, kind === 'raft' ? 'raft' : me);
      return { ok: true, items, byMe: true };
    } finally {
      setBusy(null);
    }
  }, [me, spaceId, owned]);

  return { mine: ready && !loading && !crates.has(mineId), raft: ready && !loading && !crates.has('crate-raft'), open };
}
