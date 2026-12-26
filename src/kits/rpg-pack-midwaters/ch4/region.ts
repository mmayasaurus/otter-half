import type { ConditionDef, ExpeditionPlan, NpcDef, RegionDef, TraderDef } from '@/kits/rpg-engine';
import { art } from '../shared/art';
import { expeditions } from '../shared/build';

export const region: RegionDef = {
  id: 'ledger-shoals', name: 'Ledger Shoals', art: 'region-ledger-shoals', conditionId: 'ch4-unbound',
  blurb: 'A half-sunk archive. One of everything, labeled. The labels are coming off.',
  rules: {
    weights: { untangle: 52, scene: 24, knotty: 0, cache: 16, trader: 8 },
    fallbacks: [['.S.', 'U.U', 'UU.', 'S.C', '.M.', 'U.U', 'C.S', 'UU.', '.F.']],
  },
};

export const conditions: ConditionDef[] = [{
  id: 'ch4-unbound', name: 'Unbound', kind: 'region', notInSnarl: true,
  desc: 'Marks last one round less. Cash the one your partner left and you get 1 Focus back.',
  rules: [{ k: 'markTurns', delta: -1 }, { k: 'onPartnerCash', who: 'self', focus: 1, once: 'round' }],
}];

/** The eight node scenes in pool order. */
export const nodeIds = ['ch4-n-shelf-life', 'ch4-n-high-shelf', 'ch4-n-quiet-room', 'ch4-n-door-formerly', 'ch4-n-misc',
  'ch4-n-salvage-rights', 'ch4-n-nap-bridge', 'ch4-n-the-fine'];

export const plans: ExpeditionPlan[] = expeditions('ch4', {
  titles: ['Accessions', 'The Wet Stacks', 'Cross-References', 'The Card Room'], levels: [14, 14, 15, 15],
  nodes: nodeIds, turnTogether: true,
});

export const npcs: NpcDef[] = [
  { id: 'ch4-clove', name: 'Clove Fathom', species: 'hermit crab', role: 'Head of Accessions for the Tidy',
    regionId: 'ledger-shoals', art: art('folk-crab-1', 'ch4-clove') },
  { id: 'ch4-thrift', name: 'Thrift Halyard', species: 'gull', role: 'head of the Pickings',
    regionId: 'ledger-shoals', art: art('folk-gull-1', 'ch4-thrift') },
  { id: 'ch4-bracken', name: 'Bracken Rowlock', species: 'hermit crab', role: 'junior archivist, filed under Miscellaneous',
    regionId: 'ledger-shoals', art: art('folk-crab-2', 'ch4-bracken') },
  { id: 'ch4-teasel', name: 'Teasel Luff', species: 'gull', role: 'junior salvager',
    regionId: 'ledger-shoals', art: art('folk-gull-2', 'ch4-teasel') },
  { id: 'ch4-spoon', name: 'The Spoon', species: 'spoon', role: 'a boat, by its own account',
    regionId: 'ledger-shoals', art: art('npc-spoon', 'ch4-spoon') },
];

export const trader: TraderDef = {
  id: 'ch4-trader', npcId: 'barnaby-crank', shell: 'a card-index drawer',
  greetings: [
    'Barnaby Crank. Filed under B. Also under C, and under Not Again.',
    'Browse freely. The drawer sticks. Think of it as security.',
    'Everything here was cataloged once. Then I got to know it.',
    'I had a sign. It has decided it is a tray. The prices are on the tray.',
  ],
  stock: [
    { baseId: 'ch4-it-library-card', price: 'large', limit: 1 },
    { materialId: 'weathered-plank', n: 3, price: 'small', limit: 2 },
    { materialId: 'tumbled-glass', n: 3, price: 'small', limit: 2 },
  ],
};
