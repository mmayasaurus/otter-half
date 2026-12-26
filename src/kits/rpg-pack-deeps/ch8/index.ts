// Chapter 8, Lost and Found (Belowdecks). Complete by itself: labels that quote older chapters have a plain version too.
import type { NpcDef, RegionDef } from '@/kits/rpg-engine';
import { definePack } from '@/kits/rpg-content';
import { farPools, layout, poolScenes, storyPlans, withLooks } from '../_kit';
import { encounters, extras, looseEnds, moves, pull, theUnsaid } from './battles';
import { itemLooks, items, lootTables, trader, twins } from './gear';
import { story } from './scenes';
import { camp, errandScenes, errands, oddJobs, quests, tending, tendingScenes } from './side';
import { banter, feed, lines, prompts, recap, regroup, together } from './text';

const pool = poolScenes(story);
const angler = (id: string, name: string, n: 1 | 2 | 3 | 4, role: string): NpcDef => ({ id, name, species: 'anglerfish', role, regionId: 'belowdecks', art: `folk-angler-${n}` });
const npcs: NpcDef[] = [
  angler('ch8-comfrey', 'Comfrey Davit', 3, 'head keeper, who has never thrown a thing away'),
  angler('ch8-nettle', 'Nettle Grommet', 2, 'keeper of the night desk, who will need a description'),
  angler('ch8-dill', 'Dill Lantern', 4, 'trainee, with a very small lamp'),
];

const region: RegionDef = { id: 'belowdecks', name: 'Belowdecks', art: 'region-belowdecks',
  blurb: 'Everything ever dropped overboard, kept, dusted and labeled. Some of it has gone for a walk.',
  rules: {
    weights: { untangle: 44, scene: 24, knotty: 6, cache: 20, trader: 6 },
    fallbacks: [layout('.S. UU. U.U C.S .M. U.U .UU S.C .F.'), layout('.S. U.U C.C UU. .M. .UU U.U C.S .F.')],
    far: farPools('ch8', encounters, pool),
  } };

export const ch8 = definePack({
  id: 'ch8',
  chapter: { id: 'ch8', index: 8, title: 'Lost and Found', regionId: 'belowdecks', levels: [20, 22],
    expeditions: storyPlans('ch8', ['Going Down', 'Left at the Umbrellas', 'The Quiet Aisle', 'Just About to Say'], 20, encounters, pool),
    snarlId: 'ch8-unsaid', tieupSceneId: 'ch8-tieup', tendingIds: tending.map((t) => t.id), regroup, together, feed, recap,
    unsaid: { later: 'ch8-tend-two-pages' } },
  region, npcs, looseEnds, moves, encounters, snarls: [theUnsaid], pulls: [pull],
  scenes: [...story, ...errandScenes, ...tendingScenes], camps: [camp], banter: [banter], prompts, quests, oddJobs, errands, tending,
  lootTables, items, twins, traders: [trader], lines, extras: withLooks(extras, itemLooks),
});
