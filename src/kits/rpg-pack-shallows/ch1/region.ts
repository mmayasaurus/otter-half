import type { ConditionDef, NpcDef, RegionDef } from '@/kits/rpg-engine';
import { artOf, chapterLoot, regionCondition, storyPlans, storyRules, trader, type ShallowsChapter } from '../_kit';

export const region: RegionDef = {
  id: 'greenhush', name: 'Greenhush', art: 'region-greenhush', conditionId: 'ch1-thick-growth',
  blurb: 'A garden under the sea, or a sea under a garden. The lamps are lit at noon.',
  rules: storyRules([56, 20, 16, 8], '.S. U.U UU. C.S .M. UU. S.C .UU .F.'),
};

export const conditions: ConditionDef[] = [
  regionCondition('ch1-thick-growth', 'Thick Growth', 'The kelp holds on to everything. Marks last one round longer.',
    { rules: [{ k: 'markTurns', delta: 1 }] }),
];

const [u1, u2, u3, u4, u5, u6, u7, u8] = ['ch1-enc-stray-shoots', 'ch1-enc-lost-and-leafy', 'ch1-enc-stuck-fast', 'ch1-enc-splice-school',
  'ch1-enc-mitten-weather', 'ch1-enc-undergrowth', 'ch1-enc-deep-shade', 'ch1-enc-thicket'] as const;

export const chapter: ShallowsChapter = {
  id: 'ch1', index: 1, title: 'Too Much of a Good Thing', regionId: 'greenhush', levels: [4, 9],
  tieupSceneId: 'ch1-tieup', snarlId: 'ch1-overgrowth',
  tendingIds: ['ch1-t-year-ten', 'ch1-t-wrasse-notes', 'ch1-t-first-bed'],
  expeditions: storyPlans('ch1', {
    titles: ['Noon, With Lamps', 'The Pruning Circle', 'The Potting Shed', 'Tall Ones First'], levels: [4, 5, 6, 7],
    u: [u1, u2, u3, u4, u5, u6, u7, u8], k: ['ch1-enc-granny-knot', 'ch1-enc-grudge', 'ch1-enc-shed-door'],
    scenes: ['ch1-s-window', 'ch1-s-wrasse', 'ch1-s-labels', 'ch1-s-compost', 'ch1-s-lamp-oil', 'ch1-s-old-bed', 'ch1-s-barnaby-pot'],
    pinnedScene: 'ch1-s-night-shears', secondPin: u4, snarlEnc: 'ch1-enc-overgrowth',
  }),
  lessons: {
    [u1]: ['ch1-cash-in', 'ch1-tether'],
    // The Splice lesson waits for the third pip of Tether, whichever untangling that turns up in.
    ...Object.fromEntries([u4, u5, u6, u7, u8, 'ch1-enc-grudge', 'ch1-enc-shed-door'].map((id) => [id, ['ch1-splice']])),
    'ch1-enc-overgrowth': ['ch1-knots', 'ch1-splice'],
  },
  regroup: {
    lines: [
      'You regroup at the Kettle. It whistles in a way that might be sympathy.',
      'Nobody is cross. The kelp is not even sure you were there.',
      'A gardener has left two biscuit-shaped seed cakes by the fire. They are for planting. You check first.',
      'Fray has untangled itself from both of you and is pretending that was the plan.',
    ],
    hints: {
      'ch1-enc-granny-knot': ['Leave a mark for your partner to cash. It holds on, but it does not hold on to both of you.'],
      'ch1-enc-grudge': ['A Grudge remembers one of you. Let the other one do the talking for a round.'],
      'ch1-enc-shed-door': ['Settle the small one first. The big one is only the door.'],
      'ch1-enc-overgrowth': ['Each loop has an owner. You take yours, they take theirs. If Fray has the other end, give its Standing Orders a rule for when Knots are showing.'],
    },
  },
  together: {
    crossroads: 'The Pruning Circle would like a second opinion. Two, if possible.',
    snarl: 'The Overgrowth will keep. It is good at that.',
    tieup: 'A notebook and a pair of shears. One of you reads.',
  },
  feed: {
    snarl: 'The Overgrowth is settled. Greenhush has a sky.',
    tied: 'It is noon in Greenhush, at noon. {a} and {b} had a hand in it.',
  },
  recap: [
    'Greenhush was a garden that won. Everyone was too fond of the kelp to cut it, and nobody could see lunch.',
    'The old teacher had left a list. It was in the shed. The shed was, I admit, under some kelp.',
    'The heroes cut four fronds and left one. I counted twice and got five and three.',
  ],
  beats: { arrive: 'ch1-arrive', settle: ['ch1-settle'], turn: 'ch1-turn', plan: 'ch1-plan', tieup: 'ch1-tieup' },
  questIds: ['ch1-q-second-opinion', 'ch1-q-night-shears', 'ch1-q-form-3-g', 'ch1-q-lamp-round', 'ch1-q-cuttings'],
  festival: {
    oona: 'Oona Tack has brought the ferry round to read the toasts. There is a frond on the funnel. It is staying.',
    toast: 'One line for the other Tender. Oona will read it to the whole garden, including the parts that are asleep.',
    star: 'There are stars over Greenhush. Nobody here has seen one in years. The new one wants a name.',
    pickListId: 'ch1-bunk',
  },
};

const urchin = (id: string, name: string, role: string): NpcDef => ({ id, name, species: 'urchin', role, regionId: 'greenhush', art: artOf(id) });
export const npcs: NpcDef[] = [
  urchin('ch1-clover-thimble', 'Clover Thimble', 'acting head gardener'),
  urchin('ch1-burdock-shackle', 'Burdock Shackle', 'apprentice gardener'),
  urchin('ch1-samphire-thole', 'Samphire Thole', 'retired teacher'),
  { id: 'ch1-the-wrasse', name: 'The Wrasse', species: 'wrasse', role: 'observer', regionId: 'greenhush', art: artOf('ch1-the-wrasse') },
];

export const lootTables = chapterLoot('ch1');
export const traders = [trader('ch1', 'a flowerpot', [
  'Mind the soil. It is load-bearing.',
  'I am an annual. I come back every year with the same stock.',
  'That packet has no label. That is why it costs what it costs.',
  'Water me and I will haggle.',
], ['ch1-seed-packet-unlabeled', 'ch1-blunt-shears'], ['spare-line', 'weathered-plank'])];
export const caches = [{ id: 'ch1-cache', lootTableId: 'ch1-loot-cache', finds: [
  'A trowel, stuck upright in a bed, with a note: "Back in a minute." The note is yellow.',
  'A coil of garden line, labeled "Garden line". The label is labeled "Label".',
  'A shelf the kelp has grown round, and through, and is now holding up.',
  'Somebody\'s lunch box, very old, containing one seed and high hopes.',
  'A bench nobody has seen since the wet year. It has been saving two seats.',
  'A watering can. Underwater. You decide not to raise it.',
] }];
