import type { ConditionDef, NpcDef, RegionDef } from '@/kits/rpg-engine';
import { artOf, chapterLoot, regionCondition, storyPlans, storyRules, trader, type ShallowsChapter } from '../_kit';

export const region: RegionDef = {
  id: 'the-mutterings', name: 'The Mutterings', art: 'region-the-mutterings', conditionId: 'ch2-say-it-twice',
  blurb: 'A night market on stilts, a great deal of fog, and somebody saying something, possibly to you.',
  rules: storyRules([50, 28, 10, 12], '.S. UU. S.S U.U .M. .UU T.C U.U .F.'),
};

export const conditions: ConditionDef[] = [
  regionCondition('ch2-say-it-twice', 'Say It Twice', 'Nobody hears anything the first time. You may pin two Signals to a plan.',
    { rules: [{ k: 'signalsPerPlan', value: 2 }] }),
];

export const chapter: ShallowsChapter = {
  id: 'ch2', index: 2, title: 'What I Thought You Said', regionId: 'the-mutterings', levels: [9, 12],
  tieupSceneId: 'ch2-tieup', snarlId: 'ch2-rumor',
  tendingIds: ['ch2-t-two-stalls', 'ch2-t-gulls', 'ch2-t-clear-night'],
  unlocks: ['gullible'],
  expeditions: storyPlans('ch2', {
    titles: ['The Small Hours Market', 'First Pair Free', 'What Sedge Said', 'The Same Sentence'], levels: [9, 10, 10, 11],
    u: ['ch2-enc-heard-it-here', 'ch2-enc-reed-rustle', 'ch2-enc-market-quarrel', 'ch2-enc-lost-in-fog', 'ch2-enc-second-hand',
      'ch2-enc-stall-and-stall', 'ch2-enc-whisper-row', 'ch2-enc-thick-of-it'],
    k: ['ch2-enc-fish-story', 'ch2-enc-grudge-in-fog', 'ch2-enc-whole-story'],
    scenes: ['ch2-s-two-queues', 'ch2-s-earplug-stand', 'ch2-s-gull-telephone', 'ch2-s-soup-line', 'ch2-s-echo-reeds', 'ch2-s-sorrel-tea',
      'ch2-s-barnaby-lantern'],
    pinnedScene: 'ch2-s-lantern-boat', snarlEnc: 'ch2-enc-rumor',
  }),
  lessons: { 'ch2-enc-heard-it-here': ['ch2-signals'] },
  regroup: {
    lines: [
      'You regroup at the Kettle. It whistles in a way that might be sympathy.',
      'The fog says you did very well. The fog is not a reliable source, but it is nice to hear.',
      'Marigold\'s note in the kit says: "Again, but slower." It has always said that.',
      'Fray has tied itself round both mugs, so that nobody can leave the fire too soon.',
    ],
    hints: {
      'ch2-enc-fish-story': ['It repeats what loosened it last. Finish with your basic move and that is all it learns.'],
      'ch2-enc-grudge-in-fog': ['A Grudge remembers one of you. Settle the whispers first, then take turns with it.'],
      'ch2-enc-whole-story': ['Three voices. Pick one, both of you, and let the other two talk.'],
      'ch2-enc-rumor': ['In the last stretch the loops want untying in the same round. Pin the Untying Signal so you both go at once.'],
    },
  },
  together: {
    crossroads: 'The market has a question. It has been asked twice, differently.',
    snarl: 'The Rumor is still going round. It will come past again.',
    tieup: 'Two stalls, two sentences. Yours is ready.',
  },
  feed: {
    snarl: 'The Rumor is settled. Nobody can say what it was.',
    tied: 'The Mutterings can hear itself. The soup was never the problem.',
  },
  recap: [
    'There was a market that had split in two over something a frog said. Or did not say. It was foggy.',
    'It turned out the fog only hands you what you were already braced for. I was braced for a biscuit.',
    'Sedge crossed the square in eleven steps. I counted ten, but I started late.',
  ],
  beats: { arrive: 'ch2-arrive', settle: ['ch2-settle'], turn: 'ch2-turn', plan: 'ch2-plan', tieup: 'ch2-tieup' },
  questIds: ['ch2-q-quiet-shift', 'ch2-q-soup-of-record', 'ch2-q-proofs', 'ch2-q-lantern-round', 'ch2-q-told-the-gulls'],
  festival: {
    oona: 'Oona Tack reads the toasts from the soup counter. For once, everybody hears it the first time.',
    toast: 'One line for the other Tender. Say it plainly. Oona will do the volume.',
    star: 'The fog has gone, and there is a star nobody had been told about. It wants a name before the gulls give it one.',
    pickListId: 'ch2-bunk',
  },
};

const local = (id: string, name: string, species: string, role: string): NpcDef => ({ id, name, species, role, regionId: 'the-mutterings', art: artOf(id) });
export const npcs: NpcDef[] = [
  local('ch2-mallow-grommet', 'Mallow Grommet', 'toad', 'soup stall keeper'),
  local('ch2-sedge-halyard', 'Sedge Halyard', 'marsh frog', 'lantern stall keeper'),
  local('ch2-tansy-fender', 'Tansy Fender', 'harbor seal', 'junior associate, the Clean Break Company'),
  local('ch2-the-gullible', 'The Gullible', 'gulls', 'news service'),
];

export const lootTables = chapterLoot('ch2');
export const traders = [trader('ch2', 'a lantern', [
  'I heard you needed things. I may have heard wrong. Buy something anyway.',
  'I am lit from within. It is mostly the candle.',
  'Speak up. No, that is worse. Point.',
  'Everything here fell off the back of a boat. I was in the boat.',
], ['ch2-complimentary-earplugs', 'ch2-reed-whistle'], ['tumbled-glass', 'spare-line'])];
export const caches = [{ id: 'ch2-cache', lootTableId: 'ch2-loot-cache', finds: [
  'A jar of sea glass labeled "for later". It is later.',
  'A lost umbrella, a found umbrella, and a note explaining which is which. The note is wet.',
  'A basket hung under the walkway. Someone has been lowering it and nobody has been looking up.',
  'A sign reading "SHOUT FOR SERVICE". Under it, a smaller sign: "Not that loud".',
  'A bundle addressed to "whoever hears this". You did not hear it. You tripped on it.',
  'A drawer in a stilt. Who puts a drawer in a stilt? Somebody with line to spare.',
] }];
