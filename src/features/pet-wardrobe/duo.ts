// Things made in twos: which worn pieces of two otters match. Pure (spec 4.6).
import type { ItemDef, ItemId } from '@/kits/pet-goods-kit';
import type { WearSlot, WearableId } from '@/kits/pet-otter-kit';
import { SLOT_ORDER } from './own';
import type { Worn } from './own';

export interface DuoMatch { slotA: WearSlot; slotB: WearSlot; itemA: ItemId; itemB: ItemId }
type Index = Readonly<Record<WearableId, ItemDef>>;

/** Both are two-otter items, and they are the same item or halves of the same set. */
export function duoPair(a: ItemDef | undefined, b: ItemDef | undefined): boolean {
  if (!a?.duo || !b?.duo) return false;
  return a.id === b.id || (Boolean(a.set) && a.set === b.set);
}

function pairs(a: Worn, b: Worn, index: Index): DuoMatch[] {
  const used = new Set<WearSlot>();
  const out: DuoMatch[] = [];
  for (const slotA of SLOT_ORDER) {
    const defA = index[a[slotA] ?? ''];
    if (!defA) continue;
    const slotB = SLOT_ORDER.find((s) => !used.has(s) && duoPair(defA, index[b[s] ?? '']));
    const defB = slotB && index[b[slotB] ?? ''];
    if (!slotB || !defB) continue;
    used.add(slotB);
    out.push({ slotA, slotB, itemA: defA.id, itemB: defB.id });
  }
  return out;
}

export const duoMatches = (a: Worn, b: Worn, index: Index): DuoMatch[] => pairs(a, b, index);

/** The first of the partner's worn pieces this one would match. */
export function matchesWorn(wearableId: WearableId, partnerWorn: Worn, index: Index): boolean {
  return SLOT_ORDER.some((slot) => duoPair(index[wearableId], index[partnerWorn[slot] ?? '']));
}
