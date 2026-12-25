// Changing an otter's look without disturbing anything the shell does not know about: looks may carry extra
// cosmetic ids from other parts of the app, and those must survive an edit here.
import { MEMBER_COLORS, OTTER_COSMETICS, OTTER_EYES, OTTER_FURS } from '@/core/ui';
import type { OtterLook } from '@/core/sdk';

export type LookSlot = 'eyes' | 'hat' | 'accessory' | 'held' | 'pattern';

export function withSlot(look: OtterLook, slot: Exclude<LookSlot, 'eyes'>, id: string | null): OtterLook {
  const next: OtterLook = { ...look };
  if (id === null) delete next[slot];
  else next[slot] = id;
  return next;
}

export function sameFur(look: OtterLook, fur: { fur: string; belly: string }): boolean {
  return look.fur.toLowerCase() === fur.fur.toLowerCase() && look.belly.toLowerCase() === fur.belly.toLowerCase();
}

function pick<T>(list: readonly T[], random: () => number): T {
  return list[Math.min(list.length - 1, Math.floor(random() * list.length))];
}

/** A fresh, tasteful combination: new fur every time, and only sometimes something in each slot. */
export function randomLook(current: OtterLook, random: () => number): OtterLook {
  const furs = OTTER_FURS.filter((f) => !sameFur(current, f));
  const fur = pick(furs, random);
  let next: OtterLook = { ...current, fur: fur.fur, belly: fur.belly, eyes: pick(OTTER_EYES, random).id };
  const chance: Record<Exclude<LookSlot, 'eyes'>, number> = { hat: 0.55, accessory: 0.45, held: 0.35, pattern: 0.5 };
  for (const slot of ['hat', 'accessory', 'held', 'pattern'] as const) {
    next = withSlot(next, slot, random() < chance[slot] ? pick(OTTER_COSMETICS[slot], random).id : null);
  }
  return next;
}

export function randomColor(random: () => number): string {
  return pick(MEMBER_COLORS, random).color;
}
