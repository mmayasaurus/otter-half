// Every link from this kit's world into the goods catalog (`pet-goods-kit`) lives in this one file.
// Rules (spec 6.10): catalog ids win; this kit never invents an ItemId. `tracks.test.ts` checks every id
// against the real CATALOG with the expected kind; at runtime a link that does not resolve is treated as absent.
import type { ItemId } from './types';

/** kind `postcard`, one per destination. */
export const POSTCARD_OF: Readonly<Record<string, ItemId>> = {
  'cove-edge': 'postcard-cove-edge',
  'tall-green': 'postcard-tall-green',
  'slowwater-slough': 'postcard-slowwater-slough',
  'clam-shallows': 'postcard-clam-shallows',
  'old-pilings': 'postcard-old-pilings',
  'mussel-steps': 'postcard-mussel-steps',
  'hush-grotto': 'postcard-hush-grotto',
  'glimmer-bight': 'postcard-glimmer-bight',
};

/**
 * kind `keepsake`, source includes `voyage`: the thing a discovery lets the otters bring home. Objects come first;
 * each place's one rare find hangs on a rare or treasure discovery there, because side finds are never rare.
 */
export const KEEPSAKE_OF: Readonly<Record<string, ItemId>> = {
  'ce-glass-bead': 'keep-sea-glass-bead',
  'ce-kelp-knot': 'keep-tidy-kelp-knot',
  'ce-far-bell': 'keep-horizon-glass',
  'tg-canopy-bead': 'keep-canopy-bead',
  'tg-stipe-flute': 'keep-stipe-whistle',
  'tg-creaking-stalks': 'keep-topmost-blade',
  'ss-loaned-feather': 'keep-herons-loan',
  'ss-sweet-seam': 'keep-still-water-bead',
  'cs-sand-dollar': 'keep-whole-sand-dollar',
  'cs-driftwood-spoon': 'keep-driftwood-spoon',
  'cs-ripple-map': 'keep-painted-scallop',
  'op-knotted-rope': 'keep-old-rope-knot',
  'op-pebble-juggler': 'keep-thumb-bell',
  'ms-anvil-stone': 'keep-anvil-flake',
  'ms-applause': 'keep-lopsided-pearl',
  'hg-echo-shell': 'keep-echo-shell',
  'hg-drip-clock': 'keep-drip-stone',
  'hg-moon-door': 'keep-banded-agate',
  'gb-float-glass': 'keep-star-in-glass',
  'gb-stirred-stars': 'keep-jar-of-glimmer',
};

/** kind `keepsake`, common or uncommon, source includes `voyage`: small things the tide left at each place. */
export const SIDE_FINDS: Readonly<Record<string, ItemId[]>> = {
  // two of its own, and a cork float that has drifted over from the pilings
  'cove-edge': ['keep-morning-limpet', 'keep-two-tone-stone', 'keep-cork-float'],
  'tall-green': ['keep-bulb-rattle', 'keep-ribbon-of-kelp', 'keep-climbers-shell'],
  'slowwater-slough': ['keep-eelgrass-braid', 'keep-mud-marble', 'keep-cattail-fluff', 'keep-slipper-shells'],
  'clam-shallows': ['keep-half-a-clam', 'keep-ripple-stone', 'keep-worn-ring', 'keep-moon-snail-house'],
  'old-pilings': ['keep-four-hole-button', 'keep-cork-float', 'keep-net-toggle', 'keep-green-bottle'],
  'mussel-steps': ['keep-blue-mussel-chip', 'keep-barnacle-crown', 'keep-spray-glass', 'keep-gull-feather'],
  'hush-grotto': ['keep-dark-pebble', 'keep-cave-moss', 'keep-faint-bead'],
  'glimmer-bight': ['keep-night-shell', 'keep-glitter-pebble', 'keep-silver-weed', 'keep-moon-button', 'keep-comet-feather'],
};

/** source includes `season`: steps 2, 4 and 6 of each track, in that order. */
export const SEASON_ITEMS: Readonly<Record<string, ItemId[]>> = {
  'lantern-float': ['decor-snow-lantern', 'lantern-tail', 'keep-wish-wick'],
  'welling-table': ['decor-braided-garland', 'crown-seagrass', 'keep-first-bloom-cup'],
  'high-canopy': ['decor-eelgrass-patch', 'keep-long-light-disc', 'decor-canopy-hammock'],
  'wrack-fair': ['string-buttons', 'decor-kelp-pennant', 'keep-fair-token'],
};

/** source includes `keystone`: what a revived cove sends to the Raft. Chapter 1 coves only in v1. */
export const COVE_ITEMS: Readonly<Record<string, ItemId[]>> = {
  'thimble-cove': ['keep-slide-stone', 'keep-thimble-boat'],
  'lantern-notch': ['keep-reed-couch-ring', 'keep-notch-lantern'],
  'kettle-bay': ['keep-juggling-stones', 'keep-kettle-cup'],
};

/** Every linked id with the catalog kind it is expected to have, for the link test and the request note. */
export function allLinks(): { id: ItemId; kind: 'postcard' | 'keepsake' | 'any'; from: string }[] {
  const out: { id: ItemId; kind: 'postcard' | 'keepsake' | 'any'; from: string }[] = [];
  for (const [k, id] of Object.entries(POSTCARD_OF)) out.push({ id, kind: 'postcard', from: `POSTCARD_OF.${k}` });
  for (const [k, id] of Object.entries(KEEPSAKE_OF)) out.push({ id, kind: 'keepsake', from: `KEEPSAKE_OF.${k}` });
  for (const [k, ids] of Object.entries(SIDE_FINDS)) for (const id of ids) out.push({ id, kind: 'keepsake', from: `SIDE_FINDS.${k}` });
  for (const [k, ids] of Object.entries(SEASON_ITEMS)) for (const id of ids) out.push({ id, kind: 'any', from: `SEASON_ITEMS.${k}` });
  for (const [k, ids] of Object.entries(COVE_ITEMS)) for (const id of ids) out.push({ id, kind: 'any', from: `COVE_ITEMS.${k}` });
  return out;
}
