// Decor: 40 pieces and the 8 two-otter pieces of the Pearl shelf (spec 6.1). Footprints are in Holt grid cells.
import { paletteName } from '../art/palettes';
import type { DecorZone, ItemDef, ItemSource, PaletteId, Rarity, Variant } from '../types';

/** Tint variants named after their palette. */
export function tints(...ids: PaletteId[]): Variant[] {
  return ids.map((id) => ({ id, name: paletteName(id), tint: id }));
}

type Extra = {
  sources?: ItemSource[]; animated?: boolean; sound?: 'chimes' | 'pebbles' | 'bell'; tints?: PaletteId[];
};

function d(
  id: string, name: string, zone: DecorZone, size: [w: number, h: number], rarity: Rarity, shells: number | null,
  set: string, blurb: string, x: Extra = {},
): ItemDef {
  const def: ItemDef = {
    id: `decor-${id}`, kind: 'decor', name, blurb, rarity, set, sources: x.sources ?? ['market'],
    decor: { zone, w: size[0], h: size[1] },
  };
  if (shells !== null) def.price = { shells };
  if (x.animated && def.decor) def.decor.animated = true;
  if (x.sound && def.decor) def.decor.sound = x.sound;
  if (x.tints) def.variants = tints(...x.tints);
  return def;
}

function duo(id: string, name: string, zone: DecorZone, size: [w: number, h: number], pearls: number, rarity: Rarity, blurb: string, animated = false): ItemDef {
  return {
    id: `duo-${id}`, kind: 'decor', name, blurb, rarity, sources: ['pearl-shelf'], price: { pearls }, duo: true,
    decor: animated ? { zone, w: size[0], h: size[1], animated } : { zone, w: size[0], h: size[1] },
  };
}

export const DECOR: ItemDef[] = [
  // common, 18
  d('reed-mat', 'Reed Mat', 'rug', [2, 1], 'common', 30, 'first-things', 'Woven tight. Smells faintly of summer.', { sources: ['starter', 'market'], tints: ['moss', 'coral'] }),
  d('holdfast-stool', 'Holdfast Stool', 'floor', [1, 1], 'common', 30, 'kelp-craft', 'Grips the floor like it means it.', { sources: ['starter', 'market'] }),
  d('bulb-lantern', 'Bulb Lantern', 'hang', [1, 1], 'common', 40, 'kelp-craft', "A kelp float with a glow-worm's worth of light.", { sources: ['starter', 'market'], animated: true, tints: ['coral', 'seaglass'] }),
  d('driftwood-shelf', 'Driftwood Shelf', 'wall', [2, 1], 'common', 30, 'driftwood-wrack', 'Holds small things and one large opinion.', { sources: ['starter', 'market'] }),
  d('barnacle-planter', 'Barnacle Planter', 'shelf', [1, 1], 'common', 35, 'tidepool', "Something small is growing in it. It won't say what.", { sources: ['market', 'tide-pool'] }),
  d('well-chewed-stool', 'Well-Chewed Stool', 'floor', [1, 1], 'common', 40, 'river-cabin', 'Somebody upriver takes furniture personally.'),
  d('mossy-stones', 'Mossy Stones', 'floor', [1, 1], 'common', 25, 'river-cabin', 'Three rocks and a soft green blanket. They look settled.'),
  d('cork-garland', 'Cork-Float Garland', 'hang', [2, 1], 'common', 45, 'old-pilings', 'Retired from the fishing trade. Taken up parties.', { animated: true }),
  d('kelp-pennant', 'Kelp Pennant', 'water', [1, 2], 'common', 35, 'kelp-craft', 'Flies underwater, in very slow wind.', { sources: ['market', 'season'], animated: true }),
  d('float-ring', 'Float Ring', 'water', [1, 1], 'common', 40, 'old-pilings', 'For drifting on purpose.', { animated: true, tints: ['seaglass', 'lantern'] }),
  d('scallop-dish', 'Scallop Dish', 'shelf', [1, 1], 'common', 20, 'shell-shimmer', 'For snacks, buttons, or one very good pebble.'),
  d('mended-net', 'Mended Net', 'wall', [2, 1], 'common', 25, 'old-pilings', 'More mend than net by now. Better for it.'),
  d('low-tide-rug', 'Low-Tide Rug', 'rug', [2, 1], 'common', 45, 'first-things', 'The colour of wet sand, minus the wet sand.', { tints: ['sunwarm', 'midnight'] }),
  d('root-coat-rack', 'Root Coat Rack', 'wall', [2, 1], 'common', 50, 'river-cabin', 'Nobody here owns a coat. It holds scarves and hope.'),
  d('cork-raftlet', 'Cork Raftlet', 'water', [2, 1], 'common', 50, 'old-pilings', 'Carries one snack, or one ambitious crab.', { animated: true }),
  d('braided-garland', 'Braided Garland', 'hang', [2, 1], 'common', 35, 'kelp-craft', 'Three strands, no plan, lovely result.', { sources: ['market', 'season'], animated: true, tints: ['coral', 'midnight'] }),
  d('jar-of-buttons', 'Jar of Buttons', 'shelf', [1, 1], 'common', 45, 'old-pilings', 'A quiet sort of treasure. Rattles when you walk past.'),
  d('reed-bolster', 'Reed Bolster', 'floor', [2, 1], 'common', 55, 'river-cabin', 'Long enough to lean on together.', { tints: ['coral', 'storm'] }),
  // uncommon, 12
  d('anemone-cushion', 'Anemone Cushion', 'floor', [1, 1], 'uncommon', 90, 'tidepool', 'Frilly outside. Excellent for sitting on.', { tints: ['storm', 'seaglass'] }),
  d('sea-star-rug', 'Sea-Star Rug', 'rug', [2, 2], 'uncommon', 120, 'tidepool', 'Five arms, zero complaints.', { tints: ['lantern', 'storm'] }),
  d('shell-chimes', 'Shell Chimes', 'hang', [1, 1], 'uncommon', 110, 'shell-shimmer', 'Tap them. They have opinions about the wind.', { animated: true, sound: 'chimes' }),
  d('net-hammock', 'Net Hammock', 'hang', [2, 1], 'uncommon', 130, 'driftwood-wrack', 'Caught: one otter, asleep.', { animated: true, tints: ['ember', 'seaglass'] }),
  d('snow-lantern', 'Snow Lantern', 'floor', [1, 1], 'uncommon', 100, 'first-things', 'A small light in a big hat of snow.', { sources: ['market', 'season'], animated: true, tints: ['shellpink', 'foam'] }),
  d('fog-bell', 'Fog Bell', 'hang', [1, 1], 'uncommon', 140, 'old-pilings', 'One low note. It means: this way home.', { sound: 'bell' }),
  d('urchin-lamp', 'Urchin-Shell Lamp', 'shelf', [1, 1], 'uncommon', 120, 'tidepool', 'Long since empty. Now full of evening.', { sources: ['market', 'tide-pool'], animated: true }),
  d('tide-clock', 'Tide Clock', 'wall', [1, 1], 'uncommon', 110, 'shell-shimmer', 'No numbers on it. It says in, or out. That covers it.'),
  d('tiny-sled', 'Tiny Sled', 'floor', [2, 1], 'uncommon', 90, 'river-cabin', 'Works on snow, mud and any floor with ambition.', { sources: ['market', 'season'] }),
  d('ripple-runner', 'Ripple Runner', 'rug', [3, 1], 'uncommon', 95, 'driftwood-wrack', 'Follow it far enough and there may be a snack.'),
  d('eelgrass-patch', 'Eelgrass Patch', 'water', [2, 1], 'uncommon', 85, 'tidepool', 'Sways at nothing. Very good listener.', { sources: ['market', 'tide-pool', 'season'], animated: true }),
  d('sand-dollar-mat', 'Sand-Dollar Mat', 'rug', [1, 1], 'uncommon', 85, 'shell-shimmer', 'Round, pale, polite underfoot.'),
  // rare, 7
  d('bottle-glass-window', 'Bottle-Glass Window', 'wall', [2, 2], 'rare', 260, 'old-pilings', 'Turns the afternoon green.'),
  d('pebble-xylophone', 'Pebble Xylophone', 'floor', [2, 1], 'rare', 280, 'driftwood-wrack', 'Four notes. All of them correct.', { sound: 'pebbles' }),
  d('rope-swing', 'Rope Swing', 'hang', [1, 2], 'rare', 240, 'driftwood-wrack', 'Back, forth, reconsider, repeat.', { animated: true }),
  d('shimmer-mirror', 'Shimmer Mirror', 'wall', [1, 2], 'rare', 300, 'shell-shimmer', 'Shows you exactly as you are, plus a little sea.'),
  d('lantern-buoy', 'Lantern Buoy', 'water', [1, 1], 'rare', 320, 'old-pilings', 'Keeps the dark company until morning.', { animated: true }),
  d('kelp-terrarium', 'Kelp Terrarium', 'shelf', [1, 1], 'rare', 220, 'kelp-craft', 'A whole forest, seen from very far away.', { sources: ['market', 'tide-pool'] }),
  d('sea-fan-screen', 'Sea-Fan Screen', 'floor', [2, 2], 'rare', 350, 'tidepool', 'For changing behind. Or just being mysterious.', { sources: ['market', 'tide-pool'] }),
  // treasure, 3
  d('tide-pool-basin', 'Tide-Pool Basin', 'floor', [2, 1], 'treasure', null, 'tidepool', 'A whole small sea, indoors. Please do not splash. Much.', { sources: ['tide-pool'], animated: true }),
  d('lantern-tree', 'Lantern Tree', 'floor', [2, 3], 'treasure', null, 'driftwood-wrack', 'You both built it. It looks after the evenings now.', { sources: ['build'], animated: true }),
  d('canopy-hammock', 'Canopy Hammock', 'hang', [3, 1], 'treasure', null, 'kelp-craft', 'Woven from the top of the forest. Naps have a view.', { sources: ['season'], animated: true }),
];

export const DUO_DECOR: ItemDef[] = [
  duo('two-cup-shelf', 'Two-Cup Shelf', 'wall', [2, 1], 3, 'common', 'A cup each. No labels needed.'),
  duo('raft-knot', 'The Raft Knot', 'wall', [1, 1], 5, 'uncommon', 'Two ropes that agreed on something.'),
  duo('paw-and-paw-rug', 'Paw-and-Paw Rug', 'rug', [3, 2], 6, 'uncommon', 'Room for four paws. Or eight.'),
  duo('tandem-float', 'Tandem Float', 'water', [3, 1], 8, 'uncommon', 'Two seats, one drift.', true),
  duo('side-by-side-couch', 'Side-by-Side Couch', 'floor', [3, 1], 10, 'rare', 'A reed bed built for leaning.'),
  duo('double-hammock', 'Double Hammock', 'hang', [3, 1], 12, 'rare', 'Sags exactly in the middle. On purpose.', true),
  duo('twin-lantern-arch', 'Twin Lantern Arch', 'floor', [3, 2], 15, 'rare', 'One lantern each. They light at the same time.', true),
  duo('moonwatch-window', 'Moonwatch Window', 'wall', [2, 2], 20, 'rare', 'Wide enough for two noses.', true),
];
