// The seams to the goods kit, the Cove kit and the synced settings. A renamed field over there is a fix in this file.
import { useEffect, useMemo, useState } from 'react';
import { db, useDoc } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { useCovePresence, useCoveSettings } from '@/kits/pet-cove-kit';
import { CATALOG, findItems, getItem, useGoodsReady, useInventory } from '@/kits/pet-goods-kit';
import type { ItemDef, ItemId } from '@/kits/pet-goods-kit';
import { WEARABLES } from '@/kits/pet-otter-kit';
import type { WearableId } from '@/kits/pet-otter-kit';
import type { SeenMarks } from './about';
import { itemIndex, noPieces, piecesFor } from './own';
import type { Pieces } from './own';

export { ItemArt, ItemCard, RarityDot } from '@/kits/pet-goods-kit';
export { useCovePresence };

/** Which catalog row a wearable belongs to. */
export const ITEM_OF: Readonly<Record<WearableId, ItemDef>> = itemIndex(CATALOG);
export const NAMES: Readonly<Record<WearableId, string>> = Object.fromEntries([
  ...Object.values(WEARABLES).map((w) => [w.id, w.name] as const),
  ...Object.entries(ITEM_OF).map(([id, def]) => [id, def.name] as const),
]);
export const nameOf = (id: WearableId): string => NAMES[id] ?? 'Something new';

const warned = new Set<string>();
function warnOnce(message: string): void {
  if (!import.meta.env.DEV || warned.has(message)) return;
  warned.add(message);
  console.warn(`[pet-wardrobe] ${message}`);
}

/** The pieces a member can wear: their own and the Raft's. `ready` turns true once the shelves have been read. */
export function usePieces(memberId: string | undefined): { pieces: Pieces; ready: boolean } {
  const ready = useGoodsReady();
  const inventory = useInventory({ kind: 'wearable', owner: 'any' });
  const pieces = useMemo(
    () => (memberId ? piecesFor(memberId, inventory, CATALOG, WEARABLES, warnOnce) : noPieces()),
    [memberId, inventory],
  );
  return { pieces, ready: ready || inventory.length > 0 };
}

/** Keepstones to choose from: the ones marked free to choose here, plus any this member or the Raft has found. */
export function useStones(memberId: string): ItemDef[] {
  const owned = useInventory({ kind: 'keepstone', owner: 'any' });
  return useMemo(() => {
    const free = findItems({ kind: 'keepstone', source: 'starter' });
    const found = owned.filter((o) => o.owner === memberId || o.owner === 'raft').flatMap((o) => getItem(o.itemId) ?? []);
    return [...new Map([...free, ...found].map((d) => [d.id, d])).values()];
  }, [owned, memberId]);
}

export const stoneOf = (id: ItemId | undefined): ItemDef | undefined => {
  const def = id ? getItem(id) : undefined;
  return def?.kind === 'keepstone' ? def : undefined;
};

export const useQuietCalls = (): boolean => useCoveSettings()[0].quietCalls;

// ---- what I have seen, and how I like the pool ----------------------------------------------------------------

const ME = 'pet-wardrobe.me';
const PREFS = 'pet-wardrobe.prefs';
export const POSES = ['sit', 'float', 'paws-up', 'cheer'] as const;
export type PoolPose = (typeof POSES)[number];
export interface Prefs { autoCeremony: boolean; pose: PoolPose }
const DEFAULT_PREFS: Prefs = { autoCeremony: true, pose: 'sit' };
const NOTHING_SEEN: SeenMarks = {};

export function usePrefs(): [Prefs, (patch: Partial<Prefs>) => void] {
  const [stored, save] = useMySetting<Partial<Prefs>>(PREFS, DEFAULT_PREFS);
  const prefs = useMemo<Prefs>(() => ({
    autoCeremony: stored.autoCeremony !== false,
    pose: POSES.find((p) => p === stored.pose) ?? 'sit',
  }), [stored]);
  return [prefs, (patch) => void save({ ...prefs, ...patch })];
}

/**
 * The ceremonies this person has watched. `ready` matters: until the document has been looked for on the server too,
 * "nothing seen" would look like a first visit and replay a ceremony on a second phone.
 */
export function useSeen(memberId: string): { seen: SeenMarks; ready: boolean } {
  const { data } = useDoc<SeenMarks>(ME, memberId);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let here = true;
    db.load(ME).then(() => {
      if (here) setReady(true);
    }, (error: unknown) => console.warn('[pet-wardrobe] ceremony marks not read yet:', error));
    return () => {
      here = false;
    };
  }, []);
  return { seen: data ?? NOTHING_SEEN, ready };
}

/** One field at a time, and never downwards. */
export async function markSeen(memberId: string, whose: keyof SeenMarks, stageIdx: number): Promise<void> {
  if ((db.get<SeenMarks>(ME, memberId)?.data?.[whose] ?? -1) >= stageIdx) return;
  await db.merge<SeenMarks>(ME, memberId, { [whose]: stageIdx }, { private: true });
}
