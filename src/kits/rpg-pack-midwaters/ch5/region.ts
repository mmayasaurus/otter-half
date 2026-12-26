import type { ConditionDef, ExpeditionPlan, NpcDef, RegionDef, TraderDef } from '@/kits/rpg-engine';
import { art } from '../shared/art';
import { expeditions } from '../shared/build';

export const region: RegionDef = {
  id: 'emberglass-springs', name: 'Emberglass Springs', art: 'region-emberglass-springs', conditionId: 'ch5-lukewarm',
  blurb: 'Volcanic baths and glassblowers. Famous for being hot. Currently famous for other reasons.',
  rules: {
    weights: { untangle: 54, scene: 24, knotty: 0, cache: 12, trader: 10 },
    fallbacks: [['.S.', 'UU.', 'U.U', 'C.S', '.M.', 'UU.', '.TS', 'U.U', '.F.']],
  },
};

export const conditions: ConditionDef[] = [{
  id: 'ch5-lukewarm', name: 'Lukewarm', kind: 'region', notInSnarl: true,
  desc: 'You start 1 Focus down. The first cash-in of a partner\'s mark gives you both 1 Focus.',
  rules: [{ k: 'start', focus: -1 }, { k: 'onPartnerCash', who: 'both', focus: 1, once: 'battle' }],
}];

/** The eight node scenes in pool order. */
export const nodeIds = ['ch5-n-towel-diplomacy', 'ch5-n-blown-glass', 'ch5-n-cold-feet', 'ch5-n-thermometer', 'ch5-n-steam-room',
  'ch5-n-the-queue', 'ch5-n-pumice', 'ch5-n-glass-eye'];

export const plans: ExpeditionPlan[] = expeditions('ch5', {
  titles: ['The Lower Pools', 'Glassblowers Row', 'The Vents', 'Between the Houses'], levels: [15, 16, 16, 16],
  nodes: nodeIds, turnTogether: true,
});

export const npcs: NpcDef[] = [
  { id: 'ch5-saffron', name: 'Saffron Thwart', species: 'newt', role: 'keeper of the Simmer bathhouse',
    regionId: 'emberglass-springs', art: art('folk-newt-1', 'ch5-saffron') },
  { id: 'ch5-juniper', name: 'Juniper Keel', species: 'newt', role: 'keeper of the Steep bathhouse',
    regionId: 'emberglass-springs', art: art('folk-newt-2', 'ch5-juniper') },
  { id: 'ch5-basil', name: 'Basil Thimble', species: 'newt', role: 'a regular at both houses, on alternate days',
    regionId: 'emberglass-springs', art: art('folk-newt-3', 'ch5-basil') },
  { id: 'ch5-ash', name: 'Ash Ratline', species: 'newt', role: 'apprentice glassblower, bottles mostly',
    regionId: 'emberglass-springs', art: art('folk-newt-4', 'ch5-ash') },
];

export const trader: TraderDef = {
  id: 'ch5-trader', npcId: 'barnaby-crank', shell: 'a glass fishing float',
  greetings: [
    'Barnaby Crank. Yes, I can see you. Everyone can see everyone. It is a glass shell.',
    'Careful, it is slippery in here. And out there. It is a slippery business.',
    'I have towels from both houses. I am not saying which are which. I am also not washing them again.',
    'Everything is half price for being half warm. The prices were doubled this morning.',
  ],
  stock: [
    { baseId: 'ch5-it-warm-stone', price: 'large', limit: 1 },
    { materialId: 'tumbled-glass', n: 3, price: 'small', limit: 2 },
    { materialId: 'spare-line', n: 3, price: 'small', limit: 2 },
  ],
};
