import type { LooseEndDef } from '@/kits/rpg-engine';
import { always, atFocus, enc, FRESHER, under, WEARIER } from '../shared/build';

export const looseEnds: LooseEndDef[] = [
  { id: 'ch4-le-red-tape', name: 'Red Tape', family: 'ravels', tier: 3, archetype: 'bruiser', behaviors: ['repeat-lock'],
    ai: [atFocus(2, 'mv-pull-tight', WEARIER), atFocus(1, 'mv-tie-in-a-loop', 'mostFocus'), always('mv-fuss', FRESHER)],
    becomes: 'keep-good-length', lootTableId: 'loot-ravels-high', art: 'le-ravels' },
  { id: 'ch4-le-loose-leaf', name: 'Loose Leaf', family: 'left-behinds', tier: 3, archetype: 'slippery', behaviors: ['flees-unless-cornered'],
    ai: [under(50, 'mv-scurry', 'self'), always('mv-underfoot', FRESHER)],
    becomes: 'keep-claim-ticket', lootTableId: 'loot-left-behinds-high', art: 'le-left-behinds' },
];

export const cards: Record<string, string[]> = {
  'ch4-le-red-tape': ['With 2 Focus saved, pulls tight on the wearier one.', 'Loops whoever has the most Focus.', 'Otherwise fusses at whoever looks fresher.'],
  'ch4-le-loose-leaf': ['Half found, it tucks itself in somewhere.', 'Gets under the feet of the fresher one.'],
};
export const looks: Record<string, string> = {
  'ch4-le-red-tape': 'A long red ribbon wound round nothing, twice.',
  'ch4-le-loose-leaf': 'A page on small stick legs, looking for its book.',
};
export const settleLines: Record<string, string> = {
  'ch4-le-red-tape': 'It lies flat. It would like it noted that it lay flat.',
  'ch4-le-loose-leaf': 'Page 112. Somebody will be glad of it.',
};
export const codexLines: Record<string, string> = {
  'ch4-le-red-tape': 'Tied round an important parcel. The parcel was collected years ago.',
  'ch4-le-loose-leaf': 'Fell out at the good part, and has been trying to find out what happens.',
};

const K = { lootTableId: 'ch4-loot-knotty' };
export const encounters = [
  enc('ch4-enc-u1', 14, ['le-wind-up-worry', 'le-wind-up-worry', 'le-odd-sock']),
  enc('ch4-enc-u2', 14, ['ch4-le-red-tape', 'le-stray-thread']),
  enc('ch4-enc-u3', 14, ['le-alarm-cluck', 'le-wind-up-worry', 'le-wind-up-worry']),
  enc('ch4-enc-u4', 14, ['ch4-le-loose-leaf', 'ch4-le-loose-leaf', 'le-hearsay']),
  enc('ch4-enc-u5', 14, ['le-overthinker', 'le-wind-up-worry']),
  enc('ch4-enc-u6', 15, ['le-odd-sock', 'le-lone-mitten', 'ch4-le-loose-leaf', 'le-wind-up-worry']),
  enc('ch4-enc-u7', 15, ['le-overthinker', 'le-wind-up-worry', 'le-alarm-cluck']),
  enc('ch4-enc-u8', 15, ['ch4-le-red-tape', 'ch4-le-loose-leaf', 'le-half-truth']),
  enc('ch4-enc-k1', 14, ['le-kettle-left-on', 'le-wind-up-worry'], K),
  enc('ch4-enc-k2', 14, ['le-granny-knot', 'ch4-le-red-tape'], K),
  enc('ch4-enc-k3', 15, ['le-umbrella-in-june', 'le-plot-twist'], K),
  enc('ch4-enc-snarl', 15, [], { snarl: 'ch4-misfile', lootTableId: 'ch4-loot-snarl' }),
];
