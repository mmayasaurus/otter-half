// Art recipes: layers of primitives on a 100 by 100 view box, back to front (spec 4.9).
import type { ArtLayer, ArtRecipe, PaletteId, PrimitiveId } from '../types';

type More = Pick<ArtLayer, 'r' | 'flip' | 'c' | 'c2' | 'pat'>;
export const l = (p: PrimitiveId, v: number, x: number, y: number, s: number, more: More = {}): ArtLayer => ({ p, v, x, y, s, ...more });
export const art = (pal: PaletteId, layers: ArtLayer[], anim?: ArtRecipe['anim']): ArtRecipe => (anim ? { pal, layers, anim } : { pal, layers });

const DECOR_ART: Record<string, ArtRecipe> = {
  // welcome gifts
  'decor-lantern-jar': art('lantern', [
    l('rope', 5, 50, 19, 0.6, { c: 'd', c2: 'c' }), l('glass', 4, 50, 58, 1.42, { c: 'b', c2: 'c' }), l('bulb', 0, 50, 66, 0.72, { c: 'a', c2: 'c' }),
  ], 'glow'),
  'decor-tin-kettle': art('slate', [
    l('rope', 5, 50, 36, 0.92, { c: 'c', c2: 'c' }), l('plank', 0, 84, 50, 0.5, { r: -48, c: 'a' }), l('cushion', 4, 48, 64, 1.2, { c: 'b', c2: 'a' }),
    l('glass', 3, 48, 46, 0.34, { c: 'c' }),
  ]),
  // first things
  'decor-reed-mat': art('reed', [l('rug', 1, 50, 52, 1.5, { pat: 'weave' })]),
  'decor-low-tide-rug': art('sand', [l('rug', 0, 50, 52, 1.55, { c2: 'c', pat: 'wave' })]),
  'decor-snow-lantern': art('lantern', [
    l('cushion', 4, 50, 68, 1.25, { c: 'e', c2: 'e' }), l('bulb', 3, 50, 58, 0.7, { c: 'a', c2: 'c' }),
    l('cushion', 0, 50, 34, 0.92, { c: 'e', c2: 'b' }),
  ], 'glow'),
  // kelp craft
  'decor-holdfast-stool': art('kelp', [
    l('plank', 4, 50, 65, 1.02, { c: 'c' }), l('plant', 0, 80, 54, 0.6, { r: 28, c: 'b' }), l('cushion', 0, 50, 38, 1.15),
  ]),
  'decor-bulb-lantern': art('lantern', [
    l('rope', 0, 50, 12, 0.5, { r: 90, c: 'c' }), l('plant', 0, 65, 32, 0.5, { r: 52, c: 'c' }), l('bulb', 0, 50, 57, 1.35, { c2: 'c' }),
  ], 'glow'),
  'decor-kelp-pennant': art('kelp', [
    l('plank', 2, 26, 56, 1.45, { c: 'c' }), l('plant', 0, 58, 40, 1.15, { r: 74 }), l('bulb', 0, 26, 21, 0.45, { c: 'c' }),
  ], 'sway'),
  'decor-braided-garland': art('kelp', [
    l('rope', 1, 50, 42, 1.65, { c: 'b', c2: 'a' }), l('rope', 1, 50, 50, 1.65, { c: 'c', c2: 'b' }),
    l('plant', 0, 12, 44, 0.75, { r: 180 }), l('plant', 0, 88, 44, 0.75, { r: 180, flip: true }), l('shell', 0, 50, 64, 0.55, { c: 'c', c2: 'e' }),
  ], 'sway'),
  'decor-kelp-terrarium': art('seaglass', [
    l('glass', 4, 50, 50, 1.55, { c: 'b', c2: 'c' }), l('plant', 1, 60, 57, 0.72, { c: 'a', c2: 'c' }),
    l('plant', 0, 42, 54, 0.8, { c: 'c' }), l('plant', 5, 50, 78, 0.72, { c: 'c' }),
  ]),
  'decor-canopy-hammock': art('kelp', [
    l('bulb', 2, 50, 26, 1.46, { c: 'c', c2: 'b' }), l('rope', 4, 50, 58, 1.46, { c: 'b', c2: 'a' }),
    l('cushion', 2, 50, 66, 0.72, { c: 'c', c2: 'b' }), l('plant', 0, 15, 48, 0.72, { r: 196 }), l('plant', 0, 85, 48, 0.72, { r: 164, flip: true }),
  ], 'sway'),
  // driftwood and wrack
  'decor-driftwood-shelf': art('driftwood', [
    l('shelf', 0, 50, 62, 1.5), l('shell', 0, 31, 40, 0.52, { c: 'e', c2: 'b' }), l('stone', 0, 53, 44, 0.44, { c: 'c' }), l('glass', 1, 74, 36, 0.5, { c: 'b', c2: 'c' }),
  ]),
  'decor-net-hammock': art('foam', [
    l('rope', 1, 50, 32, 1.65, { c: 'c' }), l('rope', 4, 50, 56, 1.5, { c: 'c', c2: 'a' }), l('cushion', 0, 62, 60, 0.75, { c: 'b', c2: 'c' }),
  ], 'sway'),
  'decor-ripple-runner': art('seaglass', [l('rug', 4, 50, 50, 1.55, { c2: 'c', pat: 'wave' })]),
  'decor-pebble-xylophone': art('storm', [
    l('plank', 0, 50, 38, 1.4, { c: 'c' }), l('plank', 0, 50, 72, 1.6, { c: 'c' }), l('stone', 0, 18, 55, 0.98, { r: 90, c: 'e' }),
    l('stone', 0, 43, 55, 0.84, { r: 90, c: 'b', c2: 'a' }), l('stone', 0, 65, 55, 0.7, { r: 90, c: 'a', c2: 'c' }), l('stone', 0, 84, 55, 0.56, { r: 90, c: 'e' }),
  ]),
  'decor-rope-swing': art('sunwarm', [
    l('rope', 0, 29, 36, 1.2, { r: 90, c: 'b', c2: 'a' }), l('rope', 0, 71, 36, 1.2, { r: 90, c: 'b', c2: 'a' }),
    l('plank', 1, 50, 76, 1.05, { c: 'c' }), l('cushion', 0, 50, 64, 0.72, { c: 'a', c2: 'b' }),
  ], 'sway'),
  'decor-lantern-tree': art('lantern', [
    l('plant', 5, 50, 84, 1.1, { c: 'c' }), l('plank', 3, 50, 54, 1.35, { c: 'c' }), l('plant', 0, 20, 18, 0.55, { r: -40, c: 'b' }), l('plant', 0, 82, 20, 0.55, { r: 44, c: 'b' }),
    l('bulb', 1, 24, 44, 0.62, { c2: 'c' }), l('bulb', 1, 79, 46, 0.62, { c2: 'c' }), l('bulb', 0, 50, 22, 0.72, { c2: 'c' }),
  ], 'glow'),
  // shell shimmer
  'decor-scallop-dish': art('shellpink', [
    l('shell', 0, 50, 48, 1.5), l('stone', 0, 40, 58, 0.36, { c: 'c' }), l('button', 1, 59, 60, 0.4, { c: 'e' }),
  ]),
  'decor-shell-chimes': art('pearl', [
    l('rope', 0, 26, 36, 0.55, { r: 90, c: 'c' }), l('rope', 0, 50, 42, 0.8, { r: 90, c: 'c' }), l('rope', 0, 74, 36, 0.5, { r: 90, c: 'c' }),
    l('plank', 0, 50, 17, 1.15, { c: 'b' }), l('shell', 0, 26, 62, 0.6, { c: 'b', c2: 'c' }), l('shell', 1, 50, 76, 0.66), l('shell', 3, 74, 60, 0.52, { c: 'e', c2: 'a' }),
  ], 'sway'),
  'decor-tide-clock': art('foam', [
    l('button', 4, 50, 50, 2.05, { c: 'b', c2: 'a' }), l('rug', 4, 50, 66, 0.72, { c: 'c', c2: 'e', pat: 'wave' }), l('shell', 0, 50, 27, 0.36, { c: 'c', c2: 'e' }),
    l('plank', 0, 58, 42, 0.44, { r: -46, c: 'd' }), l('button', 4, 50, 50, 0.26, { c: 'e', c2: 'c' }),
  ]),
  'decor-sand-dollar-mat': art('sand', [l('shell', 6, 50, 50, 1.72, { c: 'b', c2: 'c' })]),
  'decor-shimmer-mirror': art('pearl', [
    l('rug', 0, 50, 54, 1.42, { r: 90, c: 'e', c2: 'c' }), l('stone', 0, 50, 90, 0.42, { c: 'c' }), l('shell', 0, 50, 13, 0.6, { c: 'b', c2: 'c' }),
  ]),
  // tidepool
  'decor-barnacle-planter': art('seaglass', [l('plant', 4, 50, 50, 1.5, { c: 'b', c2: 'c' })]),
  'decor-anemone-cushion': art('coral', [
    l('cushion', 3, 50, 58, 1.5, { c2: 'b', pat: 'dots' }), l('cushion', 0, 50, 50, 0.86, { c: 'b', c2: 'c' }),
  ]),
  'decor-sea-star-rug': art('coral', [l('rug', 2, 50, 54, 1.6)]),
  'decor-urchin-lamp': art('shellpink', [l('plank', 0, 50, 84, 0.85, { c: 'c' }), l('plank', 2, 50, 74, 0.36, { c: 'c' }), l('shell', 5, 50, 46, 1.4, { c2: 'e' })], 'glow'),
  'decor-eelgrass-patch': art('moss', [
    l('plant', 1, 24, 58, 0.9, { flip: true }), l('plant', 1, 76, 59, 0.85), l('plant', 1, 50, 50, 1.25), l('stone', 1, 50, 85, 1.25, { c: 'c' }),
  ], 'sway'),
  'decor-sea-fan-screen': art('coral', [
    l('plank', 0, 50, 88, 1.5, { c: 'c' }), l('plant', 3, 23, 56, 1.05, { c: 'b' }), l('plant', 3, 77, 56, 1.05, { flip: true, c: 'b' }), l('plant', 3, 50, 46, 1.35, { c2: 'c' }),
  ]),
  'decor-tide-pool-basin': art('seaglass', [
    l('rug', 0, 50, 60, 1.6, { c2: 'c', pat: 'wave' }), l('plant', 2, 30, 48, 0.62, { c: 'e', c2: 'b' }), l('plant', 1, 72, 42, 0.62, { c: 'c' }),
    l('stone', 1, 48, 82, 0.62, { c: 'c' }), l('shell', 6, 55, 60, 0.32, { c: 'e', c2: 'c' }), l('stone', 0, 14, 70, 0.4, { c: 'c' }), l('stone', 0, 87, 70, 0.4, { c: 'c' }),
  ], 'twinkle'),
  // river cabin
  'decor-well-chewed-stool': art('driftwood', [
    l('plank', 2, 30, 62, 0.86, { r: 6, c: 'c' }), l('plank', 2, 70, 62, 0.86, { r: -6, c: 'c' }), l('plank', 1, 50, 40, 1.45), l('stone', 1, 50, 86, 0.28, { c: 'b' }), l('stone', 1, 86, 87, 0.22, { r: 20, c: 'e' }),
  ]),
  'decor-mossy-stones': art('moss', [
    l('stone', 0, 29, 66, 0.95, { c: 'e', c2: 'b' }), l('stone', 2, 74, 68, 0.84, { c: 'e', c2: 'b' }), l('stone', 0, 51, 50, 1.12, { c: 'e', c2: 'b' }), l('plant', 5, 50, 33, 1),
  ]),
  'decor-root-coat-rack': art('driftwood', [
    l('plank', 1, 50, 36, 1.55), l('plank', 2, 24, 52, 0.42, { c: 'c' }), l('plank', 2, 50, 52, 0.42, { c: 'c' }), l('plank', 2, 76, 52, 0.42, { c: 'c' }), l('rope', 2, 24, 70, 0.52, { c: 'b', c2: 'c' }), l('feather', 0, 76, 74, 0.55, { r: 190, c: 'e' }),
  ]),
  'decor-reed-bolster': art('reed', [l('cushion', 2, 50, 54, 1.5, { c2: 'c', pat: 'stripe' })]),
  'decor-tiny-sled': art('ember', [
    l('plank', 0, 50, 80, 1.45, { c: 'c' }), l('plank', 2, 30, 70, 0.4, { c: 'c' }), l('plank', 2, 70, 70, 0.4, { c: 'c' }), l('plank', 0, 50, 58, 1.5), l('rope', 1, 82, 38, 0.55, { r: -28, c: 'b' }), l('cushion', 2, 42, 40, 0.92, { c: 'b', c2: 'a', pat: 'check' }),
  ]),
  // old pilings
  'decor-cork-garland': art('driftwood', [
    l('rope', 1, 50, 42, 1.65, { c: 'e', c2: 'b' }), l('button', 3, 21, 44, 0.48, { r: 24, c2: 'b' }), l('button', 3, 40, 53, 0.52, { r: 8, c: 'b', c2: 'e' }), l('button', 3, 61, 53, 0.52, { r: -8, c2: 'b' }), l('button', 3, 80, 44, 0.48, { r: -24, c: 'b', c2: 'e' }),
  ], 'sway'),
  'decor-float-ring': art('coral', [l('rope', 5, 50, 50, 1.55, { c: 'e', c2: 'a' }), l('rope', 1, 50, 88, 0.95, { c: 'c' })], 'bob'),
  'decor-mended-net': art('storm', [
    l('rope', 4, 50, 50, 1.6, { c: 'b' }), l('cushion', 1, 61, 48, 0.4, { r: 10, c: 'e', c2: 'a', pat: 'check' }), l('rope', 3, 34, 34, 0.46, { c: 'e', c2: 'b' }),
  ]),
  'decor-cork-raftlet': art('driftwood', [
    l('plank', 0, 52, 52, 1.35, { c: 'b' }), l('plank', 0, 49, 62, 1.45), l('plank', 0, 51, 73, 1.5, { c: 'b' }), l('rope', 0, 26, 62, 0.62, { r: 90, c: 'e' }), l('rope', 0, 75, 62, 0.62, { r: 90, c: 'e' }), l('shell', 3, 50, 38, 0.62, { c: 'e' }),
  ], 'bob'),
  'decor-jar-of-buttons': art('seaglass', [
    l('glass', 4, 50, 50, 1.55, { c: 'e', c2: 'c' }), l('button', 1, 38, 74, 0.46), l('button', 0, 60, 73, 0.5, { c: 'c' }), l('button', 4, 46, 55, 0.4, { c: 'b' }), l('button', 1, 63, 52, 0.38, { c: 'c' }), l('button', 0, 35, 47, 0.28),
  ]),
  'decor-fog-bell': art('sunwarm', [l('rope', 0, 50, 14, 0.42, { r: 90, c: 'b' }), l('plank', 0, 50, 10, 0.95, { c: 'c' }), l('button', 5, 50, 58, 1.42)], 'sway'),
  'decor-bottle-glass-window': art('seaglass', [
    l('shelf', 4, 50, 50, 1.55, { c: 'c', c2: 'b' }), l('glass', 0, 35, 37, 0.66), l('glass', 0, 62, 36, 0.62, { r: 60, c: 'c' }), l('glass', 0, 36, 64, 0.64, { r: 130, c: 'e' }), l('glass', 0, 64, 63, 0.66, { r: 200, c: 'b' }), l('glass', 3, 50, 50, 0.3, { c: 'c' }),
  ]),
  'decor-lantern-buoy': art('lantern', [
    l('plank', 2, 50, 58, 0.62, { c: 'c' }), l('button', 3, 50, 77, 1.25, { c: 'c' }), l('bulb', 0, 50, 34, 0.98, { c2: 'c' }),
  ], 'bob'),
  // two of you
  'duo-two-cup-shelf': art('sunwarm', [
    l('shelf', 0, 50, 68, 1.5, { c: 'c', c2: 'b' }), l('rope', 5, 14, 42, 0.32, { c: 'a' }), l('rope', 5, 86, 42, 0.32, { c: 'b' }), l('button', 3, 31, 41, 0.72, { c2: 'e' }), l('button', 3, 69, 41, 0.72, { c: 'b', c2: 'e' }),
  ]),
  'duo-raft-knot': art('coral', [l('button', 4, 50, 50, 1.95, { c: 'e', c2: 'b' }), l('rope', 3, 50, 50, 1.5, { c2: 'c' })]),
  'duo-paw-and-paw-rug': art('shellpink', [
    l('rug', 1, 50, 52, 1.55, { c: 'b' }), l('stone', 0, 34, 58, 0.42, { c: 'c' }), l('plant', 5, 34, 45, 0.36, { c: 'c' }), l('stone', 0, 66, 58, 0.42, { c: 'a' }), l('plant', 5, 66, 45, 0.36, { c: 'a' }),
  ]),
  'duo-tandem-float': art('lantern', [
    l('rope', 5, 28, 56, 0.98, { c: 'e', c2: 'a' }), l('rope', 5, 72, 56, 0.98, { c: 'e', c2: 'c' }), l('cushion', 0, 28, 50, 0.6), l('cushion', 0, 72, 50, 0.6, { c: 'c' }), l('rope', 3, 50, 56, 0.36, { c: 'b', c2: 'b' }),
  ], 'bob'),
  'duo-side-by-side-couch': art('reed', [
    l('plank', 0, 50, 80, 1.55, { c: 'c' }), l('cushion', 2, 50, 42, 1.55, { c: 'b', c2: 'a', pat: 'weave' }), l('cushion', 0, 30, 64, 0.8), l('cushion', 0, 70, 64, 0.8), l('cushion', 1, 27, 44, 0.42, { r: -10, c: 'e', c2: 'c', pat: 'stripe' }), l('cushion', 1, 73, 44, 0.42, { r: 10, c: 'c', c2: 'b', pat: 'dots' }),
  ]),
  'duo-double-hammock': art('storm', [
    l('rope', 1, 50, 30, 1.65, { c: 'e', c2: 'b' }), l('rope', 4, 50, 56, 1.55, { c: 'b', c2: 'a' }), l('cushion', 0, 32, 56, 0.66, { r: 12, c: 'e' }), l('cushion', 0, 68, 56, 0.66, { r: -12 }),
  ], 'sway'),
  'duo-twin-lantern-arch': art('lantern', [
    l('plank', 4, 50, 54, 1.5, { c: 'c' }), l('bulb', 0, 38, 54, 0.62, { c2: 'c' }), l('bulb', 0, 62, 54, 0.62, { c2: 'c' }), l('plant', 5, 14, 92, 0.42, { c: 'b' }), l('plant', 5, 86, 92, 0.42, { c: 'b' }),
  ], 'glow'),
  'duo-moonwatch-window': art('midnight', [
    l('shelf', 4, 50, 50, 1.55, { c: 'b', c2: 'a' }), l('button', 4, 61, 38, 0.52, { c: 'c', c2: 'c' }), l('stone', 1, 50, 72, 0.96, { c: 'a', c2: 'b' }), l('plant', 0, 28, 62, 0.42, { c: 'b' }),
  ], 'twinkle'),
};

const KEEPSAKE_ART: Record<string, ArtRecipe> = {
  // the tall green
  'keep-stipe-whistle': art('kelp', [l('plank', 2, 52, 50, 1.45, { r: 40, c: 'b' }), l('button', 4, 44, 40, 0.18, { c: 'd', c2: 'd' }), l('button', 4, 57, 56, 0.18, { c: 'd', c2: 'd' })]),
  'keep-bulb-rattle': art('reed', [l('bulb', 0, 50, 48, 1.4, { c2: 'c', pat: 'speckle' })]),
  'keep-ribbon-of-kelp': art('kelp', [l('plant', 0, 50, 50, 1.45)]),
  'keep-canopy-bead': art('moss', [l('glass', 3, 50, 50, 1.6)]),
  'keep-climbers-shell': art('sunwarm', [l('plant', 0, 32, 48, 1.05, { r: -10, c: 'b' }), l('shell', 1, 58, 52, 1.15)]),
  'keep-topmost-blade': art('lantern', [l('button', 4, 50, 46, 1.75, { c: 'e', c2: 'b' }), l('plant', 0, 50, 50, 1.4, { r: 12, c: 'a' })]),
  // slowwater slough
  'keep-eelgrass-braid': art('moss', [l('plant', 1, 50, 38, 1.1), l('rope', 3, 50, 72, 0.72, { c: 'e', c2: 'b' })]),
  'keep-mud-marble': art('driftwood', [l('button', 4, 50, 50, 1.55, { c: 'c', c2: 'a' }), l('stone', 1, 50, 60, 0.6, { c: 'a' })]),
  'keep-cattail-fluff': art('sand', [l('feather', 1, 50, 50, 1.45, { c: 'b' })]),
  'keep-herons-loan': art('storm', [l('feather', 0, 50, 50, 1.4, { r: 24, c: 'b' })]),
  'keep-slipper-shells': art('shellpink', [l('shell', 4, 54, 72, 1.15, { c: 'c' }), l('shell', 4, 46, 52, 1), l('shell', 4, 52, 33, 0.84, { c: 'b', c2: 'a' })]),
  'keep-still-water-bead': art('foam', [l('rug', 0, 50, 68, 1.25, { c: 'e' }), l('glass', 3, 50, 44, 1.45, { c: 'a' })]),
  // clam shallows
  'keep-half-a-clam': art('sand', [l('shell', 3, 50, 50, 1.55, { c2: 'c' })]),
  'keep-ripple-stone': art('driftwood', [l('stone', 4, 50, 50, 1.5, { c: 'b', c2: 'a' })]),
  'keep-worn-ring': art('coral', [l('rope', 5, 50, 50, 1.45, { c: 'b', c2: 'b' })]),
  'keep-whole-sand-dollar': art('foam', [l('shell', 6, 50, 50, 1.6, { c: 'e', c2: 'c' })]),
  'keep-moon-snail-house': art('storm', [l('shell', 1, 50, 50, 1.5, { c: 'b', c2: 'c' })]),
  'keep-painted-scallop': art('coral', [l('shell', 0, 50, 48, 1.55, { c: 'c', c2: 'b' })]),
  // mussel steps
  'keep-blue-mussel-chip': art('midnight', [l('shell', 4, 50, 50, 1.7, { c: 'b', c2: 'e' })]),
  'keep-barnacle-crown': art('foam', [l('shell', 2, 28, 58, 0.8), l('shell', 2, 72, 58, 0.8), l('shell', 2, 50, 48, 1.15, { c2: 'c' })]),
  'keep-anvil-flake': art('slate', [l('glass', 0, 50, 50, 1.5, { c: 'c', c2: 'b' })]),
  'keep-spray-glass': art('foam', [l('glass', 0, 50, 50, 1.6, { c: 'c', c2: 'a' })]),
  'keep-gull-feather': art('foam', [l('feather', 2, 50, 50, 1.4, { r: -24, c: 'b', c2: 'c' })]),
  'keep-lopsided-pearl': art('pearl', [l('shell', 3, 50, 62, 1.45, { c: 'c' }), l('glass', 3, 51, 46, 0.86, { c: 'b' })]),
  // the old pilings
  'keep-four-hole-button': art('sunwarm', [l('button', 1, 50, 50, 1.65)]),
  'keep-cork-float': art('sand', [l('rope', 0, 50, 20, 0.62, { r: 90, c: 'c' }), l('button', 3, 50, 56, 1.45, { c: 'c' })]),
  'keep-old-rope-knot': art('reed', [l('rope', 3, 50, 50, 1.55)]),
  'keep-net-toggle': art('ember', [l('rope', 1, 50, 38, 1.35, { c: 'b' }), l('button', 2, 50, 54, 1.45)]),
  'keep-green-bottle': art('moss', [l('glass', 1, 50, 50, 1.45, { r: 16, c: 'b', c2: 'e' })]),
  'keep-thumb-bell': art('lantern', [l('button', 5, 50, 52, 1.55)]),
  // hush grotto
  'keep-drip-stone': art('sand', [l('stone', 5, 50, 52, 1.45, { c: 'c' })]),
  'keep-dark-pebble': art('storm', [l('stone', 0, 50, 50, 1.6, { c: 'c' })]),
  'keep-cave-moss': art('moss', [l('plant', 5, 50, 52, 1.55)]),
  'keep-echo-shell': art('seaglass', [l('shell', 1, 44, 50, 1.45), l('rope', 5, 84, 50, 0.3, { c: 'b' })]),
  'keep-faint-bead': art('seaglass', [l('button', 4, 50, 50, 1.9, { c: 'e', c2: 'b' }), l('glass', 3, 50, 50, 1, { c: 'a' })]),
  'keep-banded-agate': art('ember', [l('rug', 3, 50, 50, 1.45, { c: 'b', c2: 'c' })]),
  // glimmer bight
  'keep-night-shell': art('midnight', [l('shell', 0, 50, 48, 1.55, { c: 'b', c2: 'a' })]),
  'keep-glitter-pebble': art('midnight', [l('stone', 2, 50, 50, 1.5, { c: 'b', c2: 'c' })]),
  'keep-silver-weed': art('foam', [l('plant', 1, 50, 50, 1.45, { c: 'b', c2: 'c' })]),
  'keep-moon-button': art('pearl', [l('button', 0, 50, 50, 1.65, { c: 'b' })]),
  'keep-comet-feather': art('midnight', [l('feather', 0, 42, 56, 1.25, { r: 38, c: 'b' }), l('rug', 2, 69, 27, 0.68, { c: 'c', c2: 'e' })], 'twinkle'),
  'keep-star-in-glass': art('midnight', [l('glass', 3, 50, 50, 1.65, { c: 'b' }), l('rug', 2, 50, 50, 0.62, { c: 'c', c2: 'e' })], 'twinkle'),
  'keep-jar-of-glimmer': art('midnight', [l('glass', 4, 50, 50, 1.6, { c: 'b', c2: 'c' }), l('stone', 1, 50, 80, 0.86, { c: 'a' }), l('glass', 3, 42, 58, 0.26, { c: 'c' }), l('glass', 3, 60, 48, 0.2, { c: 'e' })], 'twinkle'),
  // cove's edge
  'keep-sea-glass-bead': art('seaglass', [l('glass', 3, 50, 50, 1.6)]),
  'keep-driftwood-spoon': art('driftwood', [l('plank', 2, 44, 60, 1.05, { r: 38 }), l('stone', 0, 66, 30, 0.86, { r: -50 })]),
  'keep-morning-limpet': art('sunwarm', [l('shell', 2, 50, 50, 1.6)]),
  'keep-two-tone-stone': art('slate', [l('stone', 0, 50, 50, 1.55, { c: 'e' }), l('stone', 1, 50, 61, 1.05, { c: 'c' })]),
  'keep-tidy-kelp-knot': art('kelp', [l('plant', 0, 72, 44, 0.8, { r: 64, c: 'b' }), l('rope', 3, 46, 54, 1.35)]),
  'keep-horizon-glass': art('foam', [l('glass', 3, 50, 50, 1.75, { c: 'e' }), l('rope', 1, 50, 56, 0.9, { c: 'c', c2: 'b' })]),
  // first things
  'keep-smooth-pebble': art('storm', [l('stone', 0, 50, 50, 1.6, { c: 'b' })]),
  'keep-cork-boat': art('sunwarm', [l('feather', 0, 54, 36, 0.95, { r: 8, c: 'e' }), l('button', 3, 50, 70, 1.35, { c: 'c' })]),
  'keep-blue-string': art('storm', [l('rope', 3, 50, 50, 1.5, { c2: 'a' })]),
  // the wrack line
  'keep-knot-of-nothing': art('ember', [l('rope', 3, 46, 46, 1.2, { r: 24, c: 'b' }), l('rope', 3, 56, 56, 0.95, { r: -50, c: 'a', c2: 'b' })]),
  'keep-other-button': art('coral', [l('button', 0, 50, 50, 1.65, { c2: 'e' })]),
  'keep-note-folded-small': art('sand', [l('plank', 0, 50, 68, 1.05, { r: -5, c: 'b' }), l('plank', 0, 51, 54, 1.05, { r: 5, c: 'e' }), l('plank', 0, 50, 39, 1.05, { r: -4, c: 'e' })]),
  'keep-bottle-with-a-view': art('foam', [l('glass', 1, 50, 50, 1.5, { c: 'c', c2: 'b' }), l('stone', 1, 50, 80, 0.5, { c: 'e' })]),
  'keep-letter-from-the-tide': art('seaglass', [l('rug', 1, 50, 52, 1.4, { r: -6, c: 'e', c2: 'a', pat: 'wave' }), l('shell', 0, 50, 54, 0.62, { c: 'a', c2: 'c' })]),
  // the rock pool
  'keep-outgrown-house': art('coral', [l('shell', 1, 50, 52, 1.5, { r: -30, c: 'b', c2: 'c' })]),
  'keep-star-stone': art('slate', [l('rug', 2, 50, 54, 1.55, { c: 'b', c2: 'c' })]),
  'keep-slice-of-pool': art('foam', [l('rug', 0, 50, 54, 1.55, { c: 'c', c2: 'a' }), l('plant', 1, 64, 40, 0.5, { c: 'a' }), l('shell', 6, 38, 54, 0.3, { c: 'e' })]),
  'keep-unbroken-spiral': art('lantern', [l('button', 4, 50, 50, 2, { c: 'e', c2: 'e' }), l('shell', 1, 50, 50, 1.45, { c2: 'e' })]),
  // the turning year
  'keep-wish-wick': art('sunwarm', [l('bulb', 3, 50, 54, 1.4), l('rope', 0, 50, 14, 0.32, { r: 90, c: 'e' })], 'glow'),
  'keep-first-bloom-cup': art('moss', [l('plant', 4, 50, 50, 1.5, { c: 'e', c2: 'b' })]),
  'keep-long-light-disc': art('lantern', [l('rug', 3, 50, 50, 1.55, { c2: 'b' })]),
  'keep-fair-token': art('ember', [l('button', 4, 50, 50, 1.65, { c: 'b' }), l('rug', 2, 50, 51, 0.6, { c: 'a' })]),
  // the cousins
  'keep-thimble-boat': art('reed', [l('feather', 0, 56, 36, 0.95, { r: 14, c: 'e' }), l('cushion', 2, 50, 70, 1.35, { c2: 'c', pat: 'stripe' })]),
  'keep-slide-stone': art('storm', [l('stone', 1, 50, 52, 1.65, { r: -14, c: 'b' })]),
  'keep-notch-lantern': art('lantern', [l('shelf', 2, 50, 76, 0.95, { c: 'c' }), l('bulb', 0, 50, 42, 1.12, { c2: 'c' })], 'glow'),
  'keep-reed-couch-ring': art('reed', [l('rope', 5, 50, 50, 1.55, { c2: 'c' })]),
  'keep-juggling-stones': art('storm', [l('stone', 0, 27, 62, 0.72, { c: 'c' }), l('stone', 0, 73, 60, 0.72, { c: 'b' }), l('stone', 2, 50, 32, 0.76, { c: 'a' })]),
  'keep-driftwood-heart': art('driftwood', [l('stone', 3, 50, 50, 1.6)]),
  'keep-lucky-striped-pebble': art('foam', [l('stone', 4, 50, 50, 1.6, { c2: 'e' })]),
  'keep-kettle-cup': art('ember', [l('rope', 5, 82, 54, 0.5, { c: 'a' }), l('button', 3, 47, 56, 1.4, { c2: 'e' }), l('feather', 1, 47, 28, 0.52, { c: 'e' })]),
};

const KEEPSTONE_ART: Record<string, ArtRecipe> = {
  'stone-speckled-granite': art('slate', [l('stone', 2, 50, 50, 1.65, { c: 'b', c2: 'e' })]),
  'stone-tumbled-smooth': art('seaglass', [l('stone', 0, 50, 50, 1.7, { c: 'b' })]),
  'stone-heart-ish': art('shellpink', [l('stone', 3, 50, 50, 1.7)]),
  'stone-tide-striped': art('storm', [l('stone', 4, 50, 50, 1.7, { c: 'b', c2: 'c' })]),
  'stone-drum': art('driftwood', [l('stone', 1, 50, 58, 1.7, { c: 'c' }), l('stone', 1, 50, 46, 1.62, { c: 'b' })]),
  'stone-fossil-print': art('sand', [l('stone', 0, 50, 50, 1.7), l('shell', 1, 51, 50, 0.72, { r: 24, c: 'c', c2: 'b' })]),
  'stone-moon-quartz': art('pearl', [l('stone', 0, 50, 50, 1.7, { c: 'b', c2: 'a' })], 'twinkle'),
  'stone-ring-basalt': art('slate', [l('stone', 6, 50, 50, 1.7, { c: 'c', c2: 'e' })]),
};

export const RECIPES: Readonly<Record<string, ArtRecipe>> = { ...DECOR_ART, ...KEEPSAKE_ART, ...KEEPSTONE_ART };

/** Drawn for an id this build does not know: a small closed parcel, never a broken picture. */
export const UNKNOWN_RECIPE: ArtRecipe = art('reed', [l('shelf', 2, 50, 56, 1.3), l('rope', 3, 50, 34, 0.8, { c: 'b' })]);
