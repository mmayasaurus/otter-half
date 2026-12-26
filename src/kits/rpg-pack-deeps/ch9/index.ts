// Chapter 9, The Long Hold (The First Mooring). Two expeditions, no Snarl, one last pull, and everything Far Lines needs.
import type { ExpeditionPlan, RegionDef } from '@/kits/rpg-engine';
import { definePack } from '@/kits/rpg-content';
import { farPools, layout, poolScenes } from '../_kit';
import { encounters, pull } from './battles';
import { conditions } from './far';
import { itemLooks, items, lootTables, recipes } from './gear';
import { story } from './scenes';
import { camp, errandScenes, oddJobs, quests, tending, tendingScenes } from './side';
import { banter, feed, prompts, recap, together } from './text';

const pool = poolScenes(story);
const [errand, slack] = ['ch9-enc-last-errand', 'ch9-enc-the-slack'];

const expeditions: ExpeditionPlan[] = [
  { index: 0, kind: 'story', title: 'The Oldest Rope', level: 22, rows: 9,
    pins: [
      { row: 0, kind: 'scene', defId: 'ch9-arrive' }, { row: 3, kind: 'scene', defId: 'ch9-hale' }, { row: 4, kind: 'camp', defId: 'ch9-camp' },
      { row: 7, kind: 'scene', defId: 'ch9-one-end' }, { row: 8, kind: 'knotty', defId: slack }],
    pools: { untangle: encounters.map((e) => e.id).filter((id) => id !== errand && id !== slack), scene: pool, cache: ['ch9-loot-cache'] } },
  // Every row is a pin, so nothing is drawn; the untangling is the gentlest in the pack.
  { index: 1, kind: 'short', title: 'Back Shortly', level: 24, rows: 5,
    pins: [
      { row: 0, kind: 'scene', defId: 'ch9-far-light' }, { row: 1, kind: 'untangle', defId: errand }, { row: 2, kind: 'scene', defId: 'ch9-word-back', together: true },
      { row: 3, kind: 'camp', defId: 'ch9-camp' }, { row: 4, kind: 'tieup', defId: 'ch9-tieup', together: true }],
    pools: { untangle: [errand], scene: pool, cache: ['ch9-loot-cache'] } },
];

const region: RegionDef = { id: 'the-first-mooring', name: 'The First Mooring', art: 'region-the-first-mooring',
  blurb: 'A root, and the first knot, and every line in the sea. They all hang a little low.',
  rules: {
    weights: { untangle: 56, scene: 30, cache: 14 },
    fightsPerRoute: [1, 5], // the second expedition has one untangling in all
    fallbacks: [layout('.S. U.U UU. .S. .M. UU. U.U .S. .F.')],
    far: farPools('ch9', encounters, pool, false),
  } };

export const ch9 = definePack({
  id: 'ch9',
  chapter: { id: 'ch9', index: 9, title: 'The Long Hold', regionId: 'the-first-mooring', levels: [22, 24], expeditions,
    tieupSceneId: 'ch9-tieup', festivalSceneId: 'ch9-epilogue', tendingIds: tending.map((t) => t.id), together, feed, recap,
    finale: { latePaw: 'ch9-tieup' } },
  region, encounters, pulls: [pull],
  scenes: [...story, ...errandScenes, ...tendingScenes], camps: [camp], banter: [banter], prompts, quests, oddJobs, tending,
  lootTables, items, recipes, conditions, extras: { looks: itemLooks },
});
