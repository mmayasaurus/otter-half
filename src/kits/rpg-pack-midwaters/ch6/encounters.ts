import type { LooseEndDef } from '@/kits/rpg-engine';
import { always, atFocus, enc, FRESHER, under } from '../shared/build';

export const looseEnds: LooseEndDef[] = [
  { id: 'ch6-le-small-talk', name: 'Small Talk', family: 'murmurs', tier: 3, archetype: 'slippery', behaviors: ['mimic'],
    ai: [atFocus(1, 'mv-whisper', 'mostFocus'), always('mv-repeat-it-wrong', FRESHER)],
    becomes: 'keep-true-word', lootTableId: 'loot-murmurs-high', art: 'le-murmurs' },
  { id: 'ch6-le-comfort-zone', name: 'Comfort Zone', family: 'clingers', tier: 4, archetype: 'knotty', behaviors: ['cling'],
    ai: [always('mv-latch-on', FRESHER), always('mv-squeeze', 'threatening'), under(40, 'mv-curl-up', 'self'), always('mv-fuss', FRESHER)],
    becomes: 'keep-sturdy-patch', lootTableId: 'loot-clingers-high', art: 'le-clingers' },
];

export const cards: Record<string, string[]> = {
  'ch6-le-small-talk': ['With 1 Focus saved, whispers to whoever has the most.', 'Otherwise says it again, slightly wrong.'],
  'ch6-le-comfort-zone': ['Latches on to the fresher one.', 'Squeezes whoever it is holding.', 'Under 40 percent, it curls up.', 'Fusses, if there is nothing else to do.'],
};
export const looks: Record<string, string> = {
  'ch6-le-small-talk': 'Three little bubbles, all about the weather.',
  'ch6-le-comfort-zone': 'A very large cushion with a grip.',
};
export const settleLines: Record<string, string> = {
  'ch6-le-small-talk': 'It asks one real question, and waits.',
  'ch6-le-comfort-zone': 'It fits in a bag. It was always meant to be portable.',
};
export const codexLines: Record<string, string> = {
  'ch6-le-small-talk': 'There has been no weather here for forty years. It has not let that slow it down.',
  'ch6-le-comfort-zone': 'Extremely comfortable. Would only like to know where you are going, and for how long.',
};

const K = { lootTableId: 'ch6-loot-knotty' };
export const encounters = [
  enc('ch6-enc-u1', 17, ['le-encore', 'le-encore', 'ch6-le-small-talk']),
  enc('ch6-enc-u2', 17, ['le-same-old', 'le-encore']),
  enc('ch6-enc-u3', 17, ['le-later', 'le-wind-up-worry', 'le-broken-record']),
  enc('ch6-enc-u4', 17, ['ch6-le-small-talk', 'ch6-le-small-talk', 'le-sulk']),
  enc('ch6-enc-u5', 17, ['le-same-old', 'le-limpet']),
  enc('ch6-enc-u6', 18, ['le-encore', 'le-broken-record', 'le-broken-record', 'ch6-le-small-talk']),
  enc('ch6-enc-u7', 18, ['le-not-now', 'le-alarm-cluck', 'le-broken-record']),
  enc('ch6-enc-u8', 18, ['le-tall-tale', 'ch6-le-small-talk', 'le-broken-record']),
  enc('ch6-enc-k1', 17, ['le-told-you-so', 'le-encore'], K),
  enc('ch6-enc-k2', 17, ['ch6-le-comfort-zone', 'le-encore'], K),
  enc('ch6-enc-k3', 18, ['le-someday', 'le-broken-record', 'ch6-le-small-talk'], K),
  enc('ch6-enc-snarl', 18, ['le-encore'], { snarl: 'ch6-rut', lootTableId: 'ch6-loot-snarl' }),
];
