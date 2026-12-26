// The bag as data: what is new, what is spare, what order things come in. No React, no clock, no dice.
import { itemStatPct } from '@/kits/rpg-engine';
import type { ContentIndex, ItemInstance, MemberId, Slot } from '@/kits/rpg-engine';
import { COPY, say } from '../copy';
import { slotOf, starterIds, yieldOf } from './adapt';
import type { DeliveryDoc } from './delivery';

export const CAPACITY = 60;
export const NUDGE_AT = 45;
export const BATCH_MAX = 12;

export type Marks = Readonly<Record<string, 1>>;
export type Worn = Partial<Record<Slot, ItemInstance>>;
export const wornUids = (worn: Worn): Set<string> => new Set(Object.values(worn).map((i) => i.uid));

const byUid = (a: { uid: string }, b: { uid: string }): number => (a.uid < b.uid ? 1 : a.uid > b.uid ? -1 : 0);
const newest = (a: ItemInstance, b: ItemInstance): number => b.foundAt - a.foundAt || byUid(a, b);

// ---- what is new

export type ItemKind = 'gift' | 'found' | 'plain';
export const kindOf = (i: ItemInstance, me: MemberId): ItemKind =>
  (i.giftedBy !== undefined && i.giftedBy !== me ? 'gift' : i.foundBy !== me ? 'found' : 'plain');

export type Entry = { k: 'gift' | 'found'; key: string; item: ItemInstance } | { k: 'bundle'; key: string; delivery: DeliveryDoc };

/** Not opened, and not worn: something on my back is no surprise any more. */
export const isNew = (i: ItemInstance, seen: Marks, worn: Set<string>): boolean => !seen[i.uid] && !worn.has(i.uid);

/** Parcels waiting for me: gifts, then bundles, then finds. */
export function tray(o: { items: ItemInstance[]; deliveries: DeliveryDoc[]; seen: Marks; worn: Set<string>; me: MemberId }): Entry[] {
  const fresh = o.items.filter((i) => i.ownerId === o.me && isNew(i, o.seen, o.worn));
  const of = (k: 'gift' | 'found') => fresh.filter((i) => kindOf(i, o.me) === k);
  return [
    ...of('gift').sort(byUid).map((item): Entry => ({ k: 'gift', key: item.uid, item })),
    ...o.deliveries.filter((d) => d.to === o.me && d.state === 'sent').sort((a, b) => b.at - a.at || (a.id < b.id ? 1 : -1))
      .map((delivery): Entry => ({ k: 'bundle', key: delivery.id, delivery })),
    ...of('found').sort(newest).map((item): Entry => ({ k: 'found', key: item.uid, item })),
  ];
}

/** Marks of things I no longer own. Empty while the bag looks empty: that may only be a cold cache. */
export function staleMarks(marks: Marks, items: ItemInstance[]): string[] {
  if (!items.length) return [];
  const mine = new Set(items.map((i) => i.uid));
  return Object.keys(marks).filter((uid) => !mine.has(uid));
}

// ---- looking through the bag

export type SortBy = 'new' | 'strength' | 'level';
export type Filter = 'trait' | 'twin' | 'gift' | 'kept';
export const SORTS: readonly SortBy[] = ['new', 'strength', 'level'];
export const FILTERS: readonly Filter[] = ['trait', 'twin', 'gift', 'kept'];

const ORDER: Record<SortBy, (a: ItemInstance, b: ItemInstance) => number> = {
  new: newest,
  strength: (a, b) => itemStatPct(b) - itemStatPct(a) || b.rarity - a.rarity || byUid(a, b),
  level: (a, b) => b.ilvl - a.ilvl || newest(a, b),
};
const isTwinHalf = (i: ItemInstance, c: ContentIndex): boolean => c.get<{ twin?: unknown }>('item', i.baseId)?.twin !== undefined;

/** Filters add up: two ticks show what is both. */
export function look(items: ItemInstance[], o: { slot?: Slot; sort: SortBy; filters: readonly Filter[]; pins: Marks; c: ContentIndex }): ItemInstance[] {
  const has: Record<Filter, (i: ItemInstance) => boolean> = {
    trait: (i) => i.traitId !== undefined, twin: (i) => isTwinHalf(i, o.c), gift: (i) => i.giftedBy !== undefined, kept: (i) => Boolean(o.pins[i.uid]),
  };
  return items.filter((i) => (!o.slot || slotOf(i, o.c) === o.slot) && o.filters.every((f) => has[f](i))).sort(ORDER[o.sort]);
}

export type Badge = 'worn' | 'new' | 'gift' | 'kept';
export function badgeOf(i: ItemInstance, o: { worn: Set<string>; seen: Marks; pins: Marks; mine: boolean }): Badge | undefined {
  if (o.worn.has(i.uid)) return 'worn';
  if (o.mine && isNew(i, o.seen, o.worn)) return 'new';
  if (i.giftedBy !== undefined) return 'gift';
  return o.mine && o.pins[i.uid] ? 'kept' : undefined;
}

// ---- where it came from

export function ownerLine(i: ItemInstance, name: (id: MemberId) => string): string {
  const [a, b] = i.craftedBy ?? [];
  if (a && b) return say(COPY.madeByTwo, { a: name(a), b: name(b) });
  if (i.giftedBy) return say(COPY.giftFrom, { giver: name(i.giftedBy) });
  if (a) return say(COPY.madeByOne, { maker: name(a) });
  if (i.foundBy !== i.ownerId) return say(COPY.pickedUpBy, { finder: name(i.foundBy) });
  return say(COPY.foundBy, { owner: name(i.ownerId) });
}

/** What the other bag got out of the same find. */
export const sameHaul = (i: ItemInstance, others: ItemInstance[]): ItemInstance[] => others
  .filter((o) => o.uid !== i.uid && o.ownerId !== i.ownerId && o.foundAt === i.foundAt && o.foundBy === i.foundBy).sort(byUid).slice(0, 2);

// ---- spares

/** Can `i` be taken apart at all? Worn, Twin, Storied and unknown things cannot. */
export const canBreak = (i: ItemInstance, worn: Set<string>, c: ContentIndex): boolean => !worn.has(i.uid) && Object.keys(yieldOf(i, c)).length > 0;

/** `b` does everything `a` does, and one of the two is always the better one. */
export function covers(b: ItemInstance, a: ItemInstance, c: ContentIndex): boolean {
  if (a.uid === b.uid) return false;
  const slot = slotOf(a, c);
  if (!slot || slotOf(b, c) !== slot || a.stat.id !== b.stat.id) return false;
  if (a.traitId !== undefined && a.traitId !== b.traitId) return false;
  const [pa, pb] = [itemStatPct(a), itemStatPct(b)];
  if (pa !== pb) return pb > pa;
  if (a.traitId === undefined && b.traitId !== undefined) return true;
  return b.uid < a.uid;
}

/** The careful list: when in doubt, a thing stays unticked. */
export function spares(items: ItemInstance[], o: { worn: Set<string>; seen: Marks; pins: Marks; c: ContentIndex }): ItemInstance[] {
  const starters = starterIds(o.c);
  return items.filter((a) =>
    canBreak(a, o.worn, o.c) && a.rarity <= 1 && a.plus === 0 && !o.pins[a.uid] && !isNew(a, o.seen, o.worn) &&
    a.giftedBy === undefined && !a.craftedBy?.length && !starters.has(a.baseId) && items.some((b) => covers(b, a, o.c)));
}

export type TidyCard = { k: 'spares'; n: number } | { k: 'full' };
/** A nudge, never a wall: nothing is ever refused because the bag is full. */
export function tidyCard(owned: number, suggestions: number): TidyCard | null {
  if (owned >= CAPACITY) return { k: 'full' };
  return owned >= NUDGE_AT && suggestions > 0 ? { k: 'spares', n: suggestions } : null;
}
