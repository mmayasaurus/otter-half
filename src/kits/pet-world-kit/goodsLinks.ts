// Every link from this kit's world into the goods catalog (`pet-goods-kit`) lives in this one file.
// Rules (spec 6.10): catalog ids win; this kit never invents an ItemId. `goodsLinks.test.ts` checks every id
// against the real CATALOG with the expected kind; at runtime a link that does not resolve is treated as absent.
import type { ItemId } from './types';

/** kind `postcard`, one per destination. Cove's Edge is home water and has no postcard in the catalog. */
export const POSTCARD_OF: Readonly<Record<string, ItemId>> = {
  'tall-green': 'postcard-tall-green',
  'slowwater-slough': 'postcard-slowwater-slough',
  'clam-shallows': 'postcard-clam-shallows',
  'old-pilings': 'postcard-old-pilings',
  'mussel-steps': 'postcard-mussel-steps',
  'hush-grotto': 'postcard-hush-grotto',
  'glimmer-bight': 'postcard-glimmer-bight',
};

/** kind `keepsake`, source includes `voyage`: the thing a discovery lets the otters bring home. */
export const KEEPSAKE_OF: Readonly<Record<string, ItemId>> = {
  'tg-canopy-bead': 'keep-canopy-bead',
  'ss-loaned-feather': 'keep-herons-loan',
  'op-anchor-button': 'keep-four-hole-button',
  'hg-echo-shell': 'keep-echo-shell',
  'gb-stirred-stars': 'keep-jar-of-glimmer',
};

/** kind `keepsake`, common or uncommon, source includes `voyage`: small things the tide left at each place. */
export const SIDE_FINDS: Readonly<Record<string, ItemId[]>> = {
  'cove-edge': [],
  'tall-green': ['keep-stipe-whistle'],
  'slowwater-slough': [],
  'clam-shallows': [],
  'old-pilings': [],
  'mussel-steps': [],
  'hush-grotto': [],
  'glimmer-bight': [],
};

/** source includes `season`: steps 2, 4 and 6 of each track, in that order. */
export const SEASON_ITEMS: Readonly<Record<string, ItemId[]>> = {
  'lantern-float': [],
  'welling-table': [],
  'high-canopy': [],
  'wrack-fair': [],
};

/** source includes `keystone`: what a revived cove sends to the Raft. Chapter 1 coves only in v1. */
export const COVE_ITEMS: Readonly<Record<string, ItemId[]>> = {
  'thimble-cove': [],
  'lantern-notch': [],
  'kettle-bay': [],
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
