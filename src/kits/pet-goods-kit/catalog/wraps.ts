// Gift wraps (spec 6.5). All six are free to use in v1, so none has a price.
import type { ItemDef, ItemSource } from '../types';

const w = (id: string, name: string, blurb: string, sources: ItemSource[] = ['starter']): ItemDef =>
  ({ id: `wrap-${id}`, kind: 'wrap', name, blurb, rarity: 'common', set: 'wraps', sources });

export const WRAPS: ItemDef[] = [
  w('kelp-ribbon', 'Kelp Ribbon', 'Tied once, properly.'),
  w('sailcloth-twine', 'Sailcloth and Twine', 'Seen some weather. Gift-wraps beautifully.'),
  w('net-bundle', 'Net Bundle', 'You can nearly see in. That is the fun of it.'),
  w('shell-lid-box', 'Shell-Lid Box', 'Opens with a small, important clink.'),
  w('lantern-paper', 'Lantern Paper', 'Glows a bit if you hold it to the light.'),
  w('driftwood-box', 'Driftwood Box', 'Sturdy. Almost a gift by itself.'),
];
