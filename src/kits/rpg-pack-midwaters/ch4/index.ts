// Chapter 4, A Place for Everything (Ledger Shoals). Complete by itself: it refers only to core and to `ch4-` ids.
import type { ChapterInput } from '../shared/build';
import { beats } from './beats';
import { cards, codexLines, encounters, looks, looseEnds, settleLines } from './encounters';
import { items, tables, twins } from './gear';
import { banterSet, camp, errandScenes, pickList, quests, tending, tendingScenes } from './life';
import { nodes } from './nodes';
import { conditions, npcs, plans, region, trader } from './region';
import { moves, pull, snarl, snarlLines, snarlLook } from './snarl';
import { feed, lines, prompts, recap, regroup, together } from './text';

export const ch4: ChapterInput = {
  id: 'ch4',
  chapter: {
    id: 'ch4', index: 4, title: 'A Place for Everything', regionId: region.id, levels: [14, 15], expeditions: plans,
    snarlId: snarl.id, tieupSceneId: 'ch4-b4', festivalSceneId: 'ch4-fest', tendingIds: tending.map((t) => t.id),
    regroup, together, feed, recap,
  },
  region, conditions, npcs, looseEnds, moves, encounters, snarls: [snarl], pulls: [pull],
  scenes: [...beats, ...nodes, ...errandScenes, ...tendingScenes],
  camps: [camp], banter: [banterSet], prompts, quests, tending, traders: [trader], pickLists: [pickList],
  items, twins, lootTables: tables,
  lines: { ...snarlLines, ...lines },
  extras: { cards, looks: { ...looks, [snarl.id]: snarlLook }, settleLines, codexLines },
};
