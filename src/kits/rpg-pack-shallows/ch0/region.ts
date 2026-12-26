import type { ConditionDef, NpcDef, RegionDef } from '@/kits/rpg-engine';
import { artOf, chapterLoot, regionCondition, trader, type ShallowsChapter } from '../_kit';

export const region: RegionDef = {
  id: 'pebble-harbor', name: 'Pebble Harbor', art: 'region-pebble-harbor', conditionId: 'ch0-home-waters',
  blurb: 'A harbor you can see end to end. One quay, one ferry, one ropewalk, and a great deal of rope.',
  // The chapter is five rows with everything pinned but one: the engine's usual three to five untanglings do not apply.
  rules: { weights: { scene: 1 }, nodesPerRow: [2, 2], fightsPerRoute: [1, 1] },
};

export const conditions: ConditionDef[] = [
  regionCondition('ch0-home-waters', 'Home Waters', 'The harbor likes you already. Loose Ends rattle you a fifth less here.', { foeHitPct: 80 }),
];

export const chapter: ShallowsChapter = {
  id: 'ch0', index: 0, title: 'Two Ends', regionId: 'pebble-harbor', levels: [1, 4],
  prologueSceneId: 'ch0-sworn-in', tieupSceneId: 'ch0-tieup', snarlId: 'ch0-harbor-knot',
  tendingIds: ['ch0-t-ladder', 'ch0-t-second-coat', 'ch0-t-biscuits'],
  unlocks: ['yarn'],
  expeditions: [{
    index: 0, kind: 'short', title: 'The Harbor in a Ball', level: 1, rows: 5,
    pins: [
      { row: 0, kind: 'scene', defId: 'ch0-quay' },
      { row: 1, kind: 'untangle', defId: 'ch0-enc-loose-threads', then: { kind: 'untangle', defId: 'ch0-enc-sock-drawer' } },
      { row: 3, kind: 'camp', defId: 'ch0-camp', then: { kind: 'scene', defId: 'ch0-turn' } },
      { row: 4, kind: 'snarl', defId: 'ch0-enc-harbor-knot', together: true, then: { kind: 'tieup', defId: 'ch0-tieup' } },
    ],
    pools: { scene: ['ch0-chandlery', 'ch0-ferry-queue'] },
  }],
  lessons: {
    'ch0-enc-loose-threads': ['ch0-basic', 'ch0-sealed-plans', 'ch0-marks', 'ch0-fray-holds'],
    'ch0-enc-sock-drawer': ['ch0-fray-holds'],
    'ch0-enc-harbor-knot': ['ch0-guard', 'ch0-rally', 'ch0-fray-holds'],
  },
  regroup: {
    lines: [
      'You regroup at the Kettle. It whistles in a way that might be sympathy.',
      'Biscuit, sit, breathe. The Knot is not going anywhere. That is rather its whole trouble.',
      'Fray has untangled itself from both of you and is pretending that was the plan.',
      'A note in the kit, in Marigold\'s hand, says: "Again, but slower." It has always said that.',
    ],
    hints: {
      'ch0-enc-loose-threads': ['Pick the same thread, both of you. One gone is half the noise.'],
      'ch0-enc-sock-drawer': ['An Odd Sock wanders off unless you both reach for the same one.'],
      'ch0-enc-harbor-knot': ['Any mark slips a loop. If two are still tied when it lands, Guard.'],
    },
  },
  together: {
    crossroads: 'A decision at the quay. It wants two votes.',
    snarl: 'The Harbor Knot is ready when you both are.',
    tieup: 'Two ends, one rope. Pull when you are both about.',
  },
  feed: {
    snarl: 'The Harbor Knot is settled. A ferry was involved.',
    tied: 'Pebble Harbor is tied. The ladder is home. {star} is on the chart.',
  },
  recap: [
    'Two new Tenders signed Form 7-C, and a rope end signed on by itself.',
    'The harbor was in a ball. The ball had a ladder in it. The ladder had been borrowed for twenty years, or twenty-one.',
    'Bramble has the ladder back. Fennel has it on loan again. I am told this is progress.',
  ],
  beats: { arrive: 'ch0-sworn-in', settle: ['ch0-chandlery', 'ch0-ferry-queue'], turn: 'ch0-turn', tieup: 'ch0-tieup' },
  questIds: ['ch0-q-sole-mates', 'ch0-q-biscuit-run'],
  festival: {
    oona: 'Oona Tack has climbed onto the ferry roof to read the toasts. The ferry has a perfectly good deck.',
    toast: 'One line for the other Tender. Oona will read it out. Oona reads everything out.',
    star: 'A star has come out over the harbor that is not on the chart. Dabble wants a name for it. Spelling will be attempted.',
    pickListId: 'ch0-bunk',
  },
};

export const npcs: NpcDef[] = [
  { id: 'ch0-bramble-cleat', name: 'Bramble Cleat', species: 'oystercatcher', role: 'chandler', regionId: 'pebble-harbor', art: artOf('ch0-bramble-cleat') },
  { id: 'ch0-fennel-bowline', name: 'Fennel Bowline', species: 'sea turtle', role: 'ferry painter', regionId: 'pebble-harbor', art: artOf('ch0-fennel-bowline') },
];

export const lootTables = chapterLoot('ch0');
export const traders = [trader('ch0', 'a teapot', [
  'Barnaby Crank. Everything you need, most of it yours already.',
  'Do not lift the lid. I am in here, and so is the lunch.',
  'Prices are in Shells, or a good story. You look like you have Shells.',
  'That boathook belongs to Bramble. That is why it is such good value.',
], ['ch0-borrowed-boathook', 'ch0-standard-issue-coil'], ['spare-line', 'weathered-plank'])];
export const caches = [{ id: 'ch0-cache', lootTableId: 'ch0-loot-cache', finds: [
  'A coil of line under a crate, tied in a bow by someone optimistic.',
  'A plank with a tide table penciled on it. The tides are wrong. The plank is fine.',
  'A lost property box. Inside is a smaller lost property box, which is what was lost.',
  'A bucket labeled "Not a bucket". It is a bucket. There is line in it.',
  'Someone has filed the driftwood by size. You take a medium.',
  'A biscuit tin. You both know better by now. Under it, though: rope.',
] }];
