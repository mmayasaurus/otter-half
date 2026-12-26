// The wearable overlay (spec 4.1 and 6.6). Art, slot and name live in the otter kit; rarity, price, sources and
// blurb live here. A wearable without a row gets a stable default row; a row without a wearable is dropped.
import type { WearableDef } from '@/kits/pet-otter-kit';
import { fnv1a32 } from '../logic/hash';
import type { ItemDef, ItemSource, Price, Rarity } from '../types';

export interface WearableRow { rarity: Rarity; price?: Price; sources: ItemSource[]; blurb: string; set?: string; duo?: boolean }

const row = (rarity: Rarity, shells: number | null, blurb: string, sources: ItemSource[] = ['market'], set?: string): WearableRow =>
  ({ rarity, sources, blurb, ...(shells === null ? {} : { price: { shells } }), ...(set ? { set } : {}) });
const pair = (rarity: Rarity, pearls: number, blurb: string): WearableRow =>
  ({ rarity, price: { pearls }, sources: ['pearl-shelf'], blurb, duo: true });

export const WEARABLE_ROWS: Readonly<Record<string, WearableRow>> = {
  // common
  'scarf-kelp-frond': row('common', 30, 'Damp, green, surprisingly warm.', ['starter', 'market'], 'kelp-craft'),
  'hat-limpet': row('common', 45, 'A hat that used to be a house.', ['market'], 'shell-shimmer'),
  'ring-rope': row('common', 25, 'Formal wear, as far as tails go.', ['market'], 'old-pilings'),
  'cuffs-braid': row('common', 35, 'Three strands each. Wrists feel organised.', ['market'], 'kelp-craft'),
  'string-buttons': row('common', 50, 'Every button has a past. None will discuss it.', ['market', 'season'], 'old-pilings'),
  'specs-driftwood': row('common', 55, 'Improves the view, and the opinions.', ['market'], 'driftwood-wrack'),
  'pinwheel-shell': row('common', 40, 'Runs on breath, breeze and good moods.', ['market'], 'shell-shimmer'),
  'vest-cork': row('common', 60, 'Floats even when you would rather not.', ['market'], 'old-pilings'),
  // uncommon
  'crown-seagrass': row('uncommon', 90, 'Royalty of a very small kingdom.', ['market', 'season'], 'kelp-craft'),
  'monocle-seaglass': row('uncommon', 110, 'For inspecting snacks properly.', ['market'], 'shell-shimmer'),
  'mitts-snowflake': row('uncommon', 100, 'Paws up. Paws warm.', ['market', 'season'], 'first-things'),
  'satchel-wrack': row('uncommon', 120, 'Holds one of everything the tide left.', ['market'], 'driftwood-wrack'),
  'lantern-bulb': row('uncommon', 130, 'For dusk, or for looking important in caves.', ['market'], 'kelp-craft'),
  // rare
  'cape-reed-rain': row('rare', 220, 'Rain goes round it. Mostly.', ['market'], 'river-cabin'),
  'pack-scallop': row('rare', 300, 'Roomy, ribbed, faintly heroic from behind.', ['market'], 'shell-shimmer'),
  // treasure, from the Lantern Float
  'lantern-tail': row('treasure', null, 'So whoever is behind you knows the way.', ['season'], 'kelp-craft'),
  // welcome gifts: given once, never sold
  'bow-kelp-ribbon': row('uncommon', null, 'Goes with everything.', ['welcome']),
  'charm-raft-key': row('uncommon', null, 'Opens one raft. The one you share.', ['welcome']),
  // two-otter pairs, live as soon as the otter kit draws them
  'scarf-twin-tide': pair('uncommon', 6, 'Two scarves off the same tide.'),
  'charm-half-shell': pair('rare', 9, 'Half each. They click together when nobody is looking.'),
};

const RESERVED = ['decor-', 'duo-', 'keep-', 'postcard-', 'stone-', 'blanket-', 'wrap-'];
export const hasReservedPrefix = (id: string): boolean => RESERVED.some((p) => id.startsWith(p));

/** The stable fallback for a wearable nobody has written a row for, so everything the otter kit draws can be had. */
export function defaultWearableRow(wearableId: string): WearableRow {
  const h = fnv1a32(wearableId);
  const kind = h % 10;
  if (kind <= 5) return row('common', 20 + (h % 9) * 5, 'Fresh off the wrack line. Fits.');
  if (kind <= 8) return row('uncommon', 80 + (h % 8) * 10, 'Not many of these about.');
  return row('rare', 200 + (h % 9) * 25, 'The sort of thing you save for good weather.');
}

export function joinWearables(
  wearables: Readonly<Record<string, Pick<WearableDef, 'id' | 'slot' | 'name'>>>,
  rows: Readonly<Record<string, WearableRow>> = WEARABLE_ROWS,
): ItemDef[] {
  return Object.values(wearables).map((w) => {
    const r = rows[w.id] ?? defaultWearableRow(w.id);
    const def: ItemDef = {
      id: w.id, kind: 'wearable', name: w.name, blurb: r.blurb, rarity: r.rarity, sources: r.sources,
      wearable: { wearableId: w.id, slot: w.slot },
    };
    if (r.price) def.price = r.price;
    if (r.set) def.set = r.set;
    if (r.duo) def.duo = true;
    return def;
  });
}
