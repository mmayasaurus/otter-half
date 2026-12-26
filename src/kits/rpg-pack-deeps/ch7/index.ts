// Chapter 7, Lanterns (Winterline). Complete by itself.
import type { NpcDef, RegionDef } from '@/kits/rpg-engine';
import { definePack } from '@/kits/rpg-content';
import { farPools, layout, poolScenes, storyPlans, withLooks } from '../_kit';
import { encounters, extras, longQuiet, looseEnds, moves, pull } from './battles';
import { itemLooks, items, lootTables, trader, twins } from './gear';
import { story } from './scenes';
import { camp, errandScenes, errands, oddJobs, quests, tending, tendingScenes } from './side';
import { banter, feed, lines, prompts, recap, regroup, together } from './text';

const pool = poolScenes(story);
const seal = (id: string, name: string, n: 1 | 2 | 3 | 4, role: string): NpcDef => ({ id, name, species: 'seal', role, regionId: 'winterline', art: `folk-seal-${n}` });
const npcs: NpcDef[] = [
  seal('ch7-rowan', 'Rowan Cleat', 1, 'keeper of the north half of a lamp shop'),
  seal('ch7-aster', 'Aster Bowline', 3, 'keeper of the south half of the same lamp shop'),
  seal('ch7-hazel', 'Hazel Fathom', 2, 'oldest of the Ice-Hole Club, usually asleep, always right'),
  seal('ch7-snowdrop', 'Snowdrop Transom', 4, 'youngest of the Club, and counter of chimneys'),
];

const region: RegionDef = { id: 'winterline', name: 'Winterline', art: 'region-winterline',
  blurb: 'Two halves of one village, drifting. Each has a lantern out, for no particular reason.',
  rules: {
    weights: { untangle: 50, scene: 26, knotty: 6, cache: 8, trader: 10 }, laneTags: ['north', 'open', 'south'],
    fallbacks: [layout('.S. U.U UU. S.T .M. UU. U.U S.C .F.'), layout('.S. UU. S.C U.U .M. U.U UU. C.S .F.')],
    far: farPools('ch7', encounters, pool),
  } };

export const ch7 = definePack({
  id: 'ch7',
  chapter: { id: 'ch7', index: 7, title: 'Lanterns', regionId: 'winterline', levels: [18, 20],
    expeditions: storyPlans('ch7', ['Two Lights', 'The Other Half', 'The Ice Between', 'Lit at Eight'], 18, encounters, pool),
    snarlId: 'ch7-long-quiet', tieupSceneId: 'ch7-tieup', tendingIds: tending.map((t) => t.id), regroup, together, feed, recap },
  region, npcs, looseEnds, moves, encounters, snarls: [longQuiet], pulls: [pull],
  scenes: [...story, ...errandScenes, ...tendingScenes], camps: [camp], banter: [banter], prompts, quests, oddJobs, errands, tending,
  lootTables, items, twins, traders: [trader], lines, extras: withLooks(extras, itemLooks),
});
