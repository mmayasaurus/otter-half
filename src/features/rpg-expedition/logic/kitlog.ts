// Remembering what was lately broken down: rpg-save keeps no list of it, so each phone compares its Kitbag with last time.
import type { ItemInstance, MemberId } from '@/kits/rpg-engine';
import { seedOf } from './adapt';
import { V } from './types';
import type { ItemSeedLike, KitLogDoc, LatelyEntry } from './types';

const ITEMS_MAX = 80;
const LATELY_MAX = 5;

/**
 * `items` is everything BOTH heroes own: a gift is still there under its new owner and is not gone. The first run only
 * remembers. Returns null when there is nothing new to store.
 */
export function diffKit(old: KitLogDoc | undefined, items: readonly ItemInstance[], me: MemberId, now: number): KitLogDoc | null {
  const everywhere = new Set(items.map((i) => i.uid));
  const mine = items.filter((i) => i.ownerId === me && i.rarity < 3 && !i.twinOf).sort((a, b) => b.foundAt - a.foundAt || (a.uid < b.uid ? -1 : 1));
  const next: Record<string, ItemSeedLike> = Object.fromEntries(mine.slice(0, ITEMS_MAX).map((i) => [i.uid, seedOf(i)]));
  const gone: LatelyEntry[] = Object.entries(old?.items ?? {})
    .filter(([uid, item]) => !everywhere.has(uid) && item.rarity < 3).map(([uid, item]) => ({ uid, item, at: now }));
  const doc: KitLogDoc = { v: V, memberId: me, items: next, lately: [...gone, ...(old?.lately ?? [])].slice(0, LATELY_MAX) };
  const same = old && !gone.length && JSON.stringify(sorted(old.items)) === JSON.stringify(sorted(next));
  return same ? null : doc;
}
const sorted = (r: Record<string, ItemSeedLike>): [string, ItemSeedLike][] => Object.keys(r).sort().map((k) => [k, seedOf(r[k]!)]);
