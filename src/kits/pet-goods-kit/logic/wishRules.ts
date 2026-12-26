// Wish list rules (spec 4.8). Pure.
import type { ItemDef, ItemId, MemberId } from '../types';
import { MAX_WISHES, WISH_GRANTED_KEEP } from './docs';
import type { Row, WishDoc } from './docs';

export function isWishDoc(data: unknown): data is WishDoc {
  if (!data || typeof data !== 'object') return false;
  const w = data as Partial<WishDoc>;
  return typeof w.by === 'string' && typeof w.itemId === 'string' && typeof w.at === 'number';
}

const oldestFirst = (a: Row<WishDoc>, b: Row<WishDoc>): number => a.data.at - b.data.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

export function wishesBy(wishes: readonly Row<WishDoc>[], who: MemberId): Row<WishDoc>[] {
  return wishes.filter((w) => isWishDoc(w.data) && w.data.by === who).sort(oldestFirst);
}

/** Anything with a price can be wished for. */
export function canWish(def: ItemDef | undefined): boolean {
  return Boolean(def?.price && (def.price.shells !== undefined || def.price.pearls !== undefined));
}

export type WishAction = 'remove' | 'full' | 'add' | 'not-wishable';

/** Wishes nobody has granted yet: the ones the cap counts. */
export const openWishes = (wishes: readonly Row<WishDoc>[], who: MemberId): Row<WishDoc>[] => wishesBy(wishes, who).filter((w) => !w.data.grantedBy);

/**
 * What a tap on the heart does. The cap counts only wishes nobody has granted yet. One whose parcel I have opened is
 * over: its heart is empty, so a tap wishes anew.
 */
export function wishAction(
  mine: readonly Row<WishDoc>[], itemId: ItemId, def: ItemDef | undefined, openedGiftIds: ReadonlySet<string> = new Set(),
): WishAction {
  if (mine.some((w) => w.data.itemId === itemId && !(w.data.grantedBy && openedGiftIds.has(w.data.grantedBy)))) return 'remove';
  if (!canWish(def)) return 'not-wishable';
  return mine.filter((w) => !w.data.grantedBy).length >= MAX_WISHES ? 'full' : 'add';
}

/**
 * The list a viewer sees. Looking at my own: ungranted wishes, plus granted ones whose parcel I have not
 * opened (they must keep looking like ordinary wishes). Looking at my partner's: only what is still ungranted.
 */
export function shownWishes(
  wishes: readonly Row<WishDoc>[], who: MemberId, viewer: MemberId, openedGiftIds: ReadonlySet<string>,
): ItemId[] {
  return wishesBy(wishes, who)
    .filter((w) => !w.data.grantedBy || (viewer === who && !openedGiftIds.has(w.data.grantedBy)))
    .map((w) => w.data.itemId);
}

/** Wish documents to delete at start-up: long-granted ones, and my ungranted ones beyond the oldest three. */
export function wishHousekeeping(wishes: readonly Row<WishDoc>[], me: MemberId, now: number): string[] {
  const out: string[] = [];
  for (const w of wishes) {
    if (isWishDoc(w.data) && w.data.grantedAt !== undefined && now - w.data.grantedAt > WISH_GRANTED_KEEP) out.push(w.id);
  }
  wishesBy(wishes, me).filter((w) => !w.data.grantedBy).slice(MAX_WISHES).forEach((w) => out.push(w.id));
  return [...new Set(out)];
}
