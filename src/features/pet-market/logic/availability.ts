// Where an item stands today, and who can do what with it (spec 4.3, 4.4). Pure.
import type { ItemDef, ItemId } from '@/kits/pet-goods-kit';
import type { Availability, ItemActions, MarketCtx } from './types';

const isPearl = (def: ItemDef): boolean => def.duo === true || def.price?.pearls !== undefined;

/** First match wins: a staple that also lies on a table is a staple. */
export function availability(def: ItemDef | undefined, ctx: Pick<MarketCtx, 'tables' | 'staples' | 'myWishes' | 'partnerWishes'>): Availability {
  if (!def?.price || def.kind === 'keepstone' || def.kind === 'postcard') return { kind: 'unsold' };
  if (def.sources.includes('pearl-shelf')) return { kind: 'pearl' };
  if (!def.sources.includes('market')) return { kind: 'unsold' };
  if (ctx.staples.includes(def.id)) return { kind: 'staple' };
  const page = ctx.tables.findIndex((t) => t.some((s) => s.itemId === def.id));
  if (page >= 0) return { kind: 'table', page };
  const by: ('me' | 'partner')[] = [];
  if (ctx.myWishes.includes(def.id)) by.push('me');
  if (ctx.partnerWishes.includes(def.id)) by.push('partner');
  return by.length ? { kind: 'held', by } : { kind: 'away' };
}

export const purchasable = (where: Availability): boolean => where.kind !== 'unsold' && where.kind !== 'away';

/** The form an ownership question is about: a tint, the untinted form of something that has tints, or any form. */
export const formOf = (def: ItemDef, variant: string | undefined): string | null | undefined =>
  variant ?? (def.variants?.length ? null : undefined);

export const partnerHasIt = (def: ItemDef, variant: string | undefined, ctx: MarketCtx): boolean =>
  ctx.partner !== null && ctx.owns(def.id, ctx.partner, formOf(def, variant));

export function actionsFor(def: ItemDef | undefined, variant: string | undefined, ctx: MarketCtx): ItemActions {
  const where = availability(def, ctx);
  const wished = def !== undefined && ctx.myWishes.includes(def.id);
  if (!def || where.kind === 'unsold') {
    return { forMe: 'no', forRaft: 'no', gift: 'no', heart: wished ? 'remove' : 'no', currency: 'shells', price: 0 };
  }
  const pearl = isPearl(def);
  const currency = def.price?.pearls !== undefined ? 'pearls' : 'shells';
  const price = def.price?.pearls ?? def.price?.shells ?? 0;
  const form = formOf(def, variant);
  const mine = ctx.owns(def.id, ctx.me, form);
  const raft = ctx.owns(def.id, 'raft', form);

  const out: ItemActions = { forMe: 'no', forRaft: 'no', gift: 'no', heart: 'no', currency, price };
  if (pearl) out.forRaft = ctx.owns(def.id, 'either') ? 'owned' : 'buy';
  else if (def.kind === 'wearable') out.forMe = mine ? 'owned' : 'buy';
  else if (def.kind === 'blanket') out.forRaft = raft || mine ? 'owned' : 'buy';
  else if (def.kind === 'decor') {
    out.forMe = mine ? 'another' : 'buy';
    out.forRaft = 'buy';
  }

  const giftable = !pearl && (def.kind === 'wearable' || def.kind === 'decor' || def.kind === 'blanket');
  if (giftable && ctx.partner !== null && !(def.kind === 'wearable' && partnerHasIt(def, variant, ctx))) out.gift = 'yes';

  const have = def.kind === 'blanket' ? raft || mine : mine;
  if (wished) out.heart = 'remove';
  else if (giftable && purchasable(where) && !have) out.heart = 'add';

  const short = Math.max(0, price - ctx.wallet[currency]);
  if (where.kind === 'away') out.blocked = 'away';
  else if (!ctx.online) out.blocked = 'offline';
  else if (short > 0) {
    out.blocked = 'funds';
    out.short = short;
  }
  return out;
}

/** The part of a wish list worth showing: known things, without wearables the list's owner already has. */
export function shownWishes(ids: readonly ItemId[], owner: string, catalog: Readonly<Record<ItemId, ItemDef>>, owns: MarketCtx['owns']): ItemId[] {
  return ids.filter((id) => {
    const def = Object.prototype.hasOwnProperty.call(catalog, id) ? catalog[id] : undefined;
    return def !== undefined && !(def.kind === 'wearable' && owns(id, owner));
  });
}

/** Tells two versions of a wish list apart; the order of hearts does not matter. */
export const fingerprint = (ids: readonly ItemId[]): string => [...ids].sort().join(',');
