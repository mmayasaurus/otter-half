// A small catalog and a context for the unit tests.
import type { ItemDef } from '@/kits/pet-goods-kit';
import type { Catalog, MarketCtx, TableSlot } from './types';

const base = { blurb: 'A thing.', rarity: 'common' as const };
const wear = (id: string, shells: number): ItemDef => ({ ...base, id, name: id, kind: 'wearable', sources: ['market'], price: { shells }, wearable: { wearableId: id, slot: 'neck' } });
const decor = (id: string, shells: number): ItemDef => ({ ...base, id, name: id, kind: 'decor', sources: ['market'], price: { shells }, decor: { zone: 'floor', w: 1, h: 1 } });

const list: ItemDef[] = [
  wear('scarf', 30), wear('hat', 60),
  { ...wear('ribbon', 50), variants: [{ id: 'moss', name: 'Moss', tint: 'moss' }, { id: 'coral', name: 'Coral', tint: 'coral' }] },
  decor('stool', 40), decor('lamp', 80), decor('dish', 20),
  { ...base, id: 'throw', name: 'throw', kind: 'blanket', sources: ['market'], price: { shells: 100 } },
  { ...base, id: 'pair', name: 'pair', kind: 'decor', duo: true, sources: ['pearl-shelf'], price: { pearls: 6 }, decor: { zone: 'hang', w: 2, h: 1 } },
  { ...base, id: 'stone', name: 'stone', kind: 'keepstone', sources: ['keystone'] },
  { ...base, id: 'feather', name: 'feather', kind: 'keepsake', sources: ['voyage'] },
  { ...base, id: 'paper', name: 'paper', kind: 'wrap', sources: ['starter'] },
];
export const TEST_CATALOG: Catalog = Object.fromEntries(list.map((d) => [d.id, d]));
export const def = (id: string): ItemDef => TEST_CATALOG[id] as ItemDef;
export const slots = (...ids: string[]): TableSlot[] => ids.map((itemId) => ({ itemId }));

/** `owned` entries read 'item@owner' or 'item#tint@owner'. */
export function makeCtx(patch: Partial<Omit<MarketCtx, 'owns'>> & { owned?: string[] } = {}): MarketCtx {
  const { owned = [], ...rest } = patch;
  const have = owned.map((s) => {
    const [thing = '', owner = ''] = s.split('@');
    const [itemId = '', variant] = thing.split('#');
    return { itemId, variant, owner };
  });
  return {
    today: '2026-01-14', tables: [slots('scarf', 'hat', 'ribbon', 'stool', 'lamp', 'throw')], staples: ['dish'], myWishes: [], partnerWishes: [],
    me: 'a', partner: 'b', online: true, wallet: { shells: 500, pearls: 20 }, ...rest,
    owns: (id, who, variant) => have.some((o) => o.itemId === id && (who === 'either' || o.owner === who)
      && (variant === undefined || (variant === null ? !o.variant : o.variant === variant))),
  };
}
