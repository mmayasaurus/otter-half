// The catalog: every row joined into one record, and the lookups over it (spec 3.1).
import { WEARABLES } from '@/kits/pet-otter-kit';
import type { DecorZone, ItemDef, ItemId, ItemMeta, ItemSource, Price, Rarity, SetDef } from '../types';
import { BLANKETS } from './blankets';
import { DECOR, DUO_DECOR } from './decor';
import { KEEPSAKES } from './keepsakes';
import { KEEPSTONES } from './keepstones';
import { POSTCARDS } from './postcards';
import { buildSets } from './sets';
import { joinWearables } from './wearables';
import { WELCOME } from './welcome';
import { WRAPS } from './wraps';

const byId = (a: ItemDef, b: ItemDef): number => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/** Every item except the wearables, whose rows depend on what the otter kit ships. */
export const HOUSE_ITEMS: readonly ItemDef[] = [
  ...DECOR, ...DUO_DECOR, ...KEEPSAKES, ...POSTCARDS, ...KEEPSTONES, ...WRAPS, ...BLANKETS, ...WELCOME,
];

export function buildCatalog(items: readonly ItemDef[]): Readonly<Record<ItemId, ItemDef>> {
  return Object.freeze(Object.fromEntries(items.map((d) => [d.id, Object.freeze(d)])));
}

const ALL: readonly ItemDef[] = [...HOUSE_ITEMS, ...joinWearables(WEARABLES)].sort(byId);

export const CATALOG: Readonly<Record<ItemId, ItemDef>> = buildCatalog(ALL);
export const SETS: readonly SetDef[] = buildSets(ALL);
export const DEFAULT_WRAP: ItemId = 'wrap-kelp-ribbon';
/** Shells, in steps of 5. */
export const PRICE_BANDS: Record<Exclude<Rarity, 'treasure'>, [min: number, max: number]> = {
  common: [20, 60], uncommon: [80, 150], rare: [200, 400],
};
export const STARTER_KIT: { member: ItemId[]; raft: ItemId[] } = {
  member: ['scarf-kelp-frond', 'decor-reed-mat', 'decor-holdfast-stool', 'keep-smooth-pebble'],
  raft: ['decor-driftwood-shelf', 'decor-bulb-lantern', 'blanket-kelp-weave'],
};
/** Cheap, cheerful and always worth stocking: what a market can keep on the counter every day. */
export const STAPLES: readonly ItemId[] = [
  'decor-scallop-dish', 'decor-mossy-stones', 'decor-mended-net', 'ring-rope', 'decor-reed-mat',
  'decor-holdfast-stool', 'decor-driftwood-shelf', 'scarf-kelp-frond',
].filter((id) => CATALOG[id] !== undefined);

export function getItem(id: ItemId): ItemDef | undefined {
  return Object.prototype.hasOwnProperty.call(CATALOG, id) ? CATALOG[id] : undefined;
}

export type ItemFilter = Partial<Pick<ItemDef, 'kind' | 'rarity' | 'set' | 'duo'>>
  & { source?: ItemSource; zone?: DecorZone; forSale?: boolean };

/** `forSale` means "has a price", in Shells or Pearls. Sorted by id. */
export function findItems(filter: ItemFilter): ItemDef[] {
  return ALL.filter((d) =>
    (filter.kind === undefined || d.kind === filter.kind)
    && (filter.rarity === undefined || d.rarity === filter.rarity)
    && (filter.set === undefined || d.set === filter.set)
    && (filter.duo === undefined || Boolean(d.duo) === filter.duo)
    && (filter.source === undefined || d.sources.includes(filter.source))
    && (filter.zone === undefined || d.decor?.zone === filter.zone)
    && (filter.forSale === undefined || Boolean(d.price) === filter.forSale));
}

export function pearlShelf(): ItemDef[] {
  return findItems({ source: 'pearl-shelf' }).sort((a, b) => (a.price?.pearls ?? 0) - (b.price?.pearls ?? 0) || byId(a, b));
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "Anemone Cushion (Storm)", "The Tall Green, at dusk", and for a loom blanket its own name or its day. */
export function itemName(id: ItemId, variant?: string, meta?: ItemMeta): string {
  const def = getItem(id);
  if (!def) return 'A wrapped something';
  let name = def.name;
  if (def.multi && meta) {
    if (typeof meta.name === 'string' && meta.name.trim()) name = meta.name.trim().slice(0, 40);
    else {
      const m = typeof meta.day === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(meta.day) : null;
      const month = m ? MONTHS[Number(m[2]) - 1] : undefined;
      if (m && month) name = `Blanket of ${Number(m[3])} ${month}`;
    }
  }
  const v = variant ? def.variants?.find((x) => x.id === variant) : undefined;
  if (!v) return name;
  return def.kind === 'postcard' ? `${name}, ${v.name}` : `${name} (${v.name})`;
}

export function priceOf(id: ItemId): Price | undefined {
  return getItem(id)?.price;
}
