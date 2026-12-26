// The welcome gifts: one from the welcome basket and a charm on Raft key day, once per member and never sold.
// They belong to no set, because a member receives one of the six and could never complete it.
// The bow and the key charm are wearables: their rows are in catalog/wearables.ts.
import type { ItemDef } from '../types';

export const WELCOME: ItemDef[] = [
  { id: 'keep-driftwood-heart', kind: 'keepsake', name: 'Driftwood Heart', blurb: 'Found on the beach. It was already this shape.', rarity: 'uncommon', sources: ['welcome'] },
  { id: 'keep-lucky-striped-pebble', kind: 'keepsake', name: 'Lucky Striped Pebble', blurb: 'For the pocket. Otters keep their favourites.', rarity: 'uncommon', sources: ['welcome'] },
  { id: 'decor-lantern-jar', kind: 'decor', name: 'Lantern Jar', blurb: 'For reading under the blanket.', rarity: 'uncommon', sources: ['welcome'], decor: { zone: 'floor', w: 1, h: 1, animated: true } },
  { id: 'decor-tin-kettle', kind: 'decor', name: 'Tiny Tin Kettle', blurb: 'Holds exactly two cups.', rarity: 'uncommon', sources: ['welcome'], decor: { zone: 'shelf', w: 1, h: 1 } },
  { id: 'blanket-star-patch', kind: 'blanket', name: 'Star-Patch Blanket', blurb: 'Big enough for two, just about.', rarity: 'uncommon', sources: ['welcome'] },
];
