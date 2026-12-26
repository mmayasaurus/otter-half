import type { ConditionDef, NpcDef, RegionDef } from '@/kits/rpg-engine';
import { artOf, chapterLoot, regionCondition, storyPlans, storyRules, trader, type ShallowsChapter } from '../_kit';

export const region: RegionDef = {
  id: 'tin-whistle-cliffs', name: 'Tin Whistle Cliffs', art: 'region-tin-whistle-cliffs', conditionId: 'ch3-turned-wind',
  blurb: 'A town on ledges, all stairs and bunting, where the post goes out every morning and is home for lunch.',
  rules: storyRules([54, 20, 10, 16], '.S. .UU U.U .CS .M. U.U UU. T.S .F.'),
};

export const conditions: ConditionDef[] = [
  regionCondition('ch3-turned-wind', 'Turned Wind', 'Every fourth round runs Slow first, Swift last. A flag warns you two rounds ahead.',
    { rules: [{ k: 'reverseOrderEvery', n: 4 }] }),
];

export const chapter: ShallowsChapter = {
  id: 'ch3', index: 3, title: 'Postage Due', regionId: 'tin-whistle-cliffs', levels: [12, 15],
  tieupSceneId: 'ch3-tieup', snarlId: 'ch3-return-to-sender',
  tendingIds: ['ch3-t-reply-paid', 'ch3-t-tuesday-flight', 'ch3-t-pinned'],
  unlocks: ['waymarks'],
  expeditions: storyPlans('ch3', {
    titles: ['Return Flights', 'Two Forms, One Pencil', 'The Back Room', 'To the Far Stack'], levels: [12, 13, 13, 14],
    u: ['ch3-enc-light-airs', 'ch3-enc-returned-mail', 'ch3-enc-cross-winds', 'ch3-enc-gossip-column', 'ch3-enc-held-post',
      'ch3-enc-ledge-traffic', 'ch3-enc-two-huffs', 'ch3-enc-undeliverable'],
    k: ['ch3-enc-tantrum', 'ch3-enc-umbrella-stand', 'ch3-enc-back-room'],
    scenes: ['ch3-s-sorting-floor', 'ch3-s-launch-ledge', 'ch3-s-window-three', 'ch3-s-shelf-of-maybe', 'ch3-s-stair-of-hats',
      'ch3-s-hawser-inkwell', 'ch3-s-barnaby-mailbox'],
    pinnedScene: 'ch3-s-yarrow-tuesday', snarlEnc: 'ch3-enc-return-to-sender',
  }),
  lessons: { 'ch3-enc-light-airs': ['ch3-speed-order'] },
  regroup: {
    lines: [
      'You regroup at the Kettle. It whistles in a way that might be sympathy.',
      'A puffin stamps you both "Try Again" and wishes you a pleasant afternoon.',
      'Biscuit, sit, breathe. The wind has gone round to the other side of the rock to do the same.',
      'Fray has been blown flat against the tent and is making the best of the view.',
    ],
    hints: {
      'ch3-enc-tantrum': ['It is loudest just before it stops. Guard the big one, then go together.'],
      'ch3-enc-umbrella-stand': ['The two keys slip away unless you both reach for the same one. Umbrella last.'],
      'ch3-enc-back-room': ['Settle the Sulk first. The other two are worse with company.'],
      'ch3-enc-return-to-sender': ['Watch for the flag on the round counter. On a turned round the big one lands first, so untie a round early.'],
    },
  },
  together: {
    crossroads: 'There is a form at the counter with room for two names.',
    snarl: 'Return to Sender will be back. That is what it does.',
    tieup: 'One of you has the wind. One of you has the letter.',
  },
  feed: {
    snarl: 'The wind has read its last address.',
    tied: 'Every letter left Tin Whistle Cliffs at once. One went by hand.',
  },
  recap: [
    'The wind had turned, and every letter in Tin Whistle Cliffs came home again. The puffins were very tired and had a form.',
    'At the bottom of the pile was one letter that was never posted. I have three guesses. All of them are in the Yarn. None of them are right.',
    'It went by hand in the end. There are two stairs up to the Far Stack and the heroes took all three.',
  ],
  beats: { arrive: 'ch3-arrive', settle: ['ch3-settle'], turn: 'ch3-turn', plan: 'ch3-plan', tieup: 'ch3-tieup' },
  questIds: ['ch3-q-second-wind', 'ch3-q-triplicate', 'ch3-q-insufficient-address', 'ch3-q-unclaimed-hours', 'ch3-q-parcel-of-wind'],
  festival: {
    oona: 'Oona Tack is reading the toasts from the launch ledge. The wind takes them out to sea, which was the aim.',
    toast: 'One line for the other Tender. No form required. Oona will read it with feeling.',
    star: 'There is a star over the Far Stack that has not been filed. Hawser has left the line for its name blank.',
    pickListId: 'ch3-bunk',
  },
};

export const npcs: NpcDef[] = [
  { id: 'ch3-yarrow-lanyard', name: 'Yarrow Lanyard', species: 'puffin', role: 'junior sorter', regionId: 'tin-whistle-cliffs', art: artOf('ch3-yarrow-lanyard') },
  { id: 'ch3-briar-capstan', name: 'Briar Capstan', species: 'gannet', role: 'signal keeper on the Far Stack', regionId: 'tin-whistle-cliffs', art: artOf('ch3-briar-capstan') },
];

export const lootTables = chapterLoot('ch3');
export const traders = [trader('ch3', 'a mailbox', [
  'Everything here was returned to sender. Today I am the sender.',
  'Post something in me and I will put a price on it.',
  'Last collection was at noon. I collected a hat.',
  'It is not stolen. It is insufficiently addressed.',
], ['ch3-cap-of-the-updraft', 'ch3-regulation-mailbag'], ['weathered-plank', 'tumbled-glass'])];
export const caches = [{ id: 'ch3-cache', lootTableId: 'ch3-loot-cache', finds: [
  'An envelope with nothing in it and your names on it. Barnaby denies everything.',
  'A crate stamped FRAGILE, THIS WAY UP and SORRY. It is upside down. It is fine.',
  'A nest made entirely of returned party invitations. Nobody is home. They are at a party.',
  'A plank with forty stamps on it. Somebody tried to post a plank. It did not go.',
  'A drawer of very small mailbags, for very small mail.',
  'A pane of old window glass, wrapped in the bunting from a year nobody has written on it.',
] }];
