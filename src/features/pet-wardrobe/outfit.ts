// Whole outfits: planning the writes, comparing looks, naming them. Pure (spec 4.3 and 4.4).
import { rng } from '@/core/gamekit';
import type { OtterLook, WearSlot, WearableId } from '@/kits/pet-otter-kit';
import { FIRST, SECOND } from './content';
import { SLOT_ORDER, canWear } from './own';
import type { Pieces, Worn } from './own';

export type CoatPart = Pick<OtterLook, 'coat' | 'muzzle' | 'eyes' | 'whiskers' | 'cheeks'>;
export const COAT_KEYS = ['coat', 'muzzle', 'eyes', 'whiskers', 'cheeks'] as const;

export interface LookDoc {
  v: 1;
  /** 1 to 24 code points */
  name: string;
  /** an absent slot is bare */
  worn: Worn;
  coat?: CoatPart;
  /** the last time I switched to it */
  wornAt?: number;
}

export interface Away { slot: WearSlot; wearableId: WearableId; name?: string }
export interface OutfitPlan { equips: [WearSlot, WearableId | null][]; away: Away[] }

export const NAME_MAX = 24;

/** The smallest set of writes from `current` to `target`. A piece I cannot wear leaves its slot bare and is reported. */
export function planOutfit(target: Worn, current: Worn, mine: Pieces, names: Readonly<Record<WearableId, string>>): OutfitPlan {
  const equips: OutfitPlan['equips'] = [];
  const away: Away[] = [];
  for (const slot of SLOT_ORDER) {
    let want: WearableId | null = target[slot] ?? null;
    const on = current[slot] ?? null;
    if (want && want !== on && !canWear(mine, slot, want)) {
      const known = Object.prototype.hasOwnProperty.call(names, want) ? names[want] : undefined;
      away.push({ slot, wearableId: want, ...(known ? { name: known } : {}) });
      want = null;
    }
    if (want !== on) equips.push([slot, want]);
  }
  return { equips, away };
}

export const sameWorn = (a: Worn, b: Worn): boolean => SLOT_ORDER.every((slot) => (a[slot] ?? null) === (b[slot] ?? null));

export function sameLook(a: { worn: Worn; coat?: CoatPart }, b: { worn: Worn; coat?: CoatPart }): boolean {
  if (!sameWorn(a.worn, b.worn) || Boolean(a.coat) !== Boolean(b.coat)) return false;
  return COAT_KEYS.every((key) => a.coat?.[key] === b.coat?.[key]);
}

export const coatOf = (look: CoatPart): CoatPart => ({
  coat: look.coat, muzzle: look.muzzle, eyes: look.eyes, whiskers: look.whiskers, cheeks: look.cheeks,
});

/** Only the coat and feature fields that differ. */
export function coatPatch(want: CoatPart, current: CoatPart): Partial<CoatPart> {
  return Object.fromEntries(COAT_KEYS.filter((k) => want[k] !== undefined && want[k] !== current[k]).map((k) => [k, want[k]]));
}

/** Tidy a typed name; '' when nothing usable is left. */
export function cleanLookName(raw: string): string {
  const tidy = raw.replace(/\s+/gu, ' ').replace(/\p{Cc}/gu, '').trim();
  return Array.from(tidy).slice(0, NAME_MAX).join('').trim();
}

export function suggestLookName(seed: string): string {
  const r = rng(seed);
  return `${FIRST[r.int(0, FIRST.length - 1)]} ${SECOND[r.int(0, SECOND.length - 1)]}`;
}

export const pieceCount = (worn: Worn): number => SLOT_ORDER.filter((slot) => worn[slot]).length;

/** Pieces of a look that would stay behind if it were worn now. */
export function elsewhere(worn: Worn, current: Worn, mine: Pieces): number {
  return planOutfit(worn, current, mine, {}).away.length;
}
