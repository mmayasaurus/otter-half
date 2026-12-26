import type { LooseEndDef } from '@/kits/rpg-engine';
import { always, enc, FRESHER } from '../shared/build';

export const looseEnds: LooseEndDef[] = [
  { id: 'ch5-le-lukewarm-front', name: 'Lukewarm Front', family: 'squalls', tier: 3, archetype: 'plain', behaviors: ['weather'],
    ai: [always('mv-turn-the-weather', 'self'), always('mv-pelt', FRESHER)], params: { weatherId: 'drizzle' },
    becomes: 'keep-fair-weather', lootTableId: 'loot-squalls-high', art: 'le-squalls' },
  { id: 'ch5-le-old-score', name: 'Old Score', family: 'clingers', tier: 3, archetype: 'bruiser', behaviors: ['cling'],
    ai: [always('mv-latch-on', FRESHER), always('mv-squeeze', 'threatening'), always('mv-fuss', FRESHER)],
    becomes: 'keep-sturdy-patch', lootTableId: 'loot-clingers-high', art: 'le-clingers' },
];

export const cards: Record<string, string[]> = {
  'ch5-le-lukewarm-front': ['Brings its own drizzle, if there is none.', 'Otherwise drips on both of you, evenly.'],
  'ch5-le-old-score': ['Latches on to the fresher one.', 'Squeezes whoever it is holding.', 'Fusses, if there is nobody left to hold.'],
};
export const looks: Record<string, string> = {
  'ch5-le-lukewarm-front': 'A small cloud that cannot decide.',
  'ch5-le-old-score': 'A dome with tally marks all over it.',
};
export const settleLines: Record<string, string> = {
  'ch5-le-lukewarm-front': 'It decides. It is a nice day.',
  'ch5-le-old-score': 'Settled. Nobody remembers the number.',
};
export const codexLines: Record<string, string> = {
  'ch5-le-lukewarm-front': 'Neither one thing nor the other, and very worried about offending either.',
  'ch5-le-old-score': 'Has kept count since the beginning. Has lost count of what.',
};

const K = { lootTableId: 'ch5-loot-knotty' };
export const encounters = [
  enc('ch5-enc-u1', 15, ['le-later', 'le-odd-sock', 'le-lone-mitten']),
  enc('ch5-enc-u2', 15, ['ch5-le-old-score', 'ch5-le-lukewarm-front']),
  enc('ch5-enc-u3', 15, ['le-snooze', 'le-wind-up-worry', 'le-alarm-cluck']),
  enc('ch5-enc-u4', 16, ['ch5-le-lukewarm-front', 'le-key-to-nothing', 'le-half-truth']),
  enc('ch5-enc-u5', 16, ['le-not-now', 'le-huff']),
  enc('ch5-enc-u6', 16, ['le-snooze', 'ch5-le-lukewarm-front', 'le-stray-thread']),
  enc('ch5-enc-u7', 16, ['le-not-now', 'le-wind-up-worry', 'le-alarm-cluck']),
  enc('ch5-enc-u8', 16, ['ch5-le-old-score', 'le-hearsay', 'le-half-truth']),
  enc('ch5-enc-k1', 15, ['le-tantrum', 'le-later'], K),
  enc('ch5-enc-k2', 16, ['le-someday', 'ch5-le-old-score'], K),
  enc('ch5-enc-k3', 16, ['le-grudge', 'ch5-le-lukewarm-front', 'le-snooze'], K),
  enc('ch5-enc-snarl', 17, [], { snarl: 'ch5-cold-shoulder', lootTableId: 'ch5-loot-snarl' }),
];
