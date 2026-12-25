// Blankets (spec 6.5).
import type { ItemDef } from '../types';

export const BLANKETS: ItemDef[] = [
  { id: 'blanket-kelp-weave', kind: 'blanket', name: 'Kelp-Weave Blanket', blurb: 'Heavy in the good way.', rarity: 'common', set: 'blankets', sources: ['starter'] },
  { id: 'blanket-fog-grey-throw', kind: 'blanket', name: 'Fog-Grey Throw', blurb: 'Like weather, but you can fold it.', rarity: 'uncommon', set: 'blankets', sources: ['market'], price: { shells: 100 } },
  { id: 'blanket-patch-and-patch', kind: 'blanket', name: 'Patch-and-Patch Blanket', blurb: 'Every square was something else first.', rarity: 'rare', set: 'blankets', sources: ['market'], price: { shells: 220 } },
  { id: 'blanket-loom', kind: 'blanket', name: 'Loom Blanket', blurb: 'Woven a row at a time, by the two of you.', rarity: 'treasure', set: 'blankets', sources: ['loom'], multi: true },
];
