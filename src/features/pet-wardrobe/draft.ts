// The try-on draft: only the slots that differ from the saved outfit; null means "take it off". Pure (spec 4.2).
import type { WearSlot, WearableId } from '@/kits/pet-otter-kit';
import { SLOT_ORDER } from './own';
import type { Worn } from './own';

export type DraftWorn = Partial<Record<WearSlot, WearableId | null>>;

export function effective(saved: Worn, draft: DraftWorn): Worn {
  const out: Worn = {};
  for (const slot of SLOT_ORDER) {
    const tried = draft[slot];
    const id = tried === undefined ? saved[slot] : tried;
    if (id) out[slot] = id;
  }
  return out;
}

/** Tapping what is on takes it off; anything else goes on. The result never repeats the saved outfit. */
export function tryOn(saved: Worn, draft: DraftWorn, slot: WearSlot, id: WearableId | null): DraftWorn {
  const current = effective(saved, draft)[slot];
  const next = id !== null && id === current ? null : id;
  return renormalise(saved, { ...draft, [slot]: next });
}

/** The same draft against a saved outfit that may have changed underneath it. Returns `draft` itself when nothing moved. */
export function renormalise(saved: Worn, draft: DraftWorn): DraftWorn {
  const out: DraftWorn = {};
  let same = true;
  for (const slot of SLOT_ORDER) {
    const tried = draft[slot];
    if (tried === undefined) continue;
    if ((tried ?? null) === (saved[slot] ?? null)) same = false;
    else out[slot] = tried;
  }
  return same ? draft : out;
}

/** The draft that turns `saved` into `target`; slots the target does not mention go bare. */
export function draftTo(saved: Worn, target: Worn): DraftWorn {
  const out: DraftWorn = {};
  for (const slot of SLOT_ORDER) {
    const want = target[slot] ?? null;
    if (want !== (saved[slot] ?? null)) out[slot] = want;
  }
  return out;
}

export const isDirty = (draft: DraftWorn): boolean => Object.values(draft).some((v) => v !== undefined);
