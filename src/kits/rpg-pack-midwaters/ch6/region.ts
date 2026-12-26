import type { ConditionDef, ExpeditionPlan, NpcDef, RegionDef, TraderDef } from '@/kits/rpg-engine';
import { art } from '../shared/art';
import { expeditions } from '../shared/build';

export const region: RegionDef = {
  id: 'the-becalm', name: 'The Becalm', art: 'region-the-becalm', conditionId: 'ch6-no-wind',
  blurb: 'Ships that stopped so long ago they are a town now. Lovely this time of year. Every time of year.',
  rules: {
    weights: { untangle: 46, scene: 32, knotty: 0, cache: 12, trader: 10 },
    fallbacks: [['.S.', 'U.U', 'S.S', 'UU.', '.M.', 'U.U', 'S.T', '.UU', '.F.']],
  },
};

export const conditions: ConditionDef[] = [{
  id: 'ch6-no-wind', name: 'No Wind', kind: 'region', notInSnarl: true,
  desc: 'After a Guard, your next action is Swift and lands 25 percent stronger.',
  rules: [{ k: 'restUp', pct: 25 }],
}];

/** The eight node scenes in pool order. */
export const nodeIds = ['ch6-n-tuesday', 'ch6-n-the-usual', 'ch6-n-rowing-club', 'ch6-n-weather-report', 'ch6-n-one-way-wheel',
  'ch6-n-figurehead', 'ch6-n-sitting-out', 'ch6-n-kite'];

export const plans: ExpeditionPlan[] = expeditions('ch6', {
  titles: ['The Outer Ring', 'Standstill Proper', 'The Long Way Round', 'The Middle of It'], levels: [17, 17, 18, 18],
  nodes: nodeIds, turnTogether: false,
});

export const npcs: NpcDef[] = [
  { id: 'ch6-gale', name: 'Gale Painter', species: 'sea turtle', role: 'harbormaster of the Standstill',
    regionId: 'the-becalm', art: art('folk-turtle-4', 'ch6-gale') },
  { id: 'ch6-barley', name: 'Barley Sheet', species: 'cormorant', role: 'baker of one excellent loaf',
    regionId: 'the-becalm', art: art('folk-gull-3', 'ch6-barley') },
  { id: 'ch6-breeze', name: 'Breeze Lanyard', species: 'tern', role: 'born here, and doubtful about wind',
    regionId: 'the-becalm', art: art('folk-gull-4', 'ch6-breeze') },
  { id: 'ch6-figurehead', name: 'The Figurehead', species: 'carved heron', role: 'narrator of one horizon',
    regionId: 'the-becalm', art: art('npc-figurehead', 'ch6-figurehead') },
];

export const trader: TraderDef = {
  id: 'ch6-trader', npcId: 'barnaby-crank', shell: 'a ship\'s bell',
  greetings: [
    'Barnaby Crank. Do not knock. I mean it. It is a bell.',
    'You were in yesterday. Or I was. Somebody was, and they left happy.',
    'Business is steady here. I sold a hat in the spring. The same hat came back. We are both pleased.',
    'Take your time. There is a great deal of it about, and I cannot shift it.',
  ],
  stock: [
    { baseId: 'ch6-it-timetable', price: 'large', limit: 1 },
    { materialId: 'spare-line', n: 3, price: 'small', limit: 2 },
    { materialId: 'weathered-plank', n: 3, price: 'small', limit: 2 },
  ],
};
