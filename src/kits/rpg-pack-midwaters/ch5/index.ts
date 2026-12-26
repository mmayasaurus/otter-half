// Chapter 5, Lukewarm (Emberglass Springs). Complete by itself: it refers only to core and to `ch5-` ids.
import type { ChapterInput } from '../shared/build';
import { beats } from './beats';
import { cards, codexLines, encounters, looks, looseEnds, settleLines } from './encounters';
import { items, tables, twins } from './gear';
import { banterSet, camp, errandScenes, pickList, quests, tending, tendingScenes } from './life';
import { nodes } from './nodes';
import { conditions, npcs, plans, region, trader } from './region';
import { moves, pull, snarl, snarlLines, snarlLook } from './snarl';
import { feed, lines, prompts, recap, regroup, together } from './text';

export const ch5: ChapterInput = {
  id: 'ch5',
  chapter: {
    id: 'ch5', index: 5, title: 'Lukewarm', regionId: region.id, levels: [15, 17], expeditions: plans,
    snarlId: snarl.id, tieupSceneId: 'ch5-b4', festivalSceneId: 'ch5-fest', tendingIds: tending.map((t) => t.id),
    regroup, together, feed, recap,
  },
  region, conditions, npcs, looseEnds, moves, encounters, snarls: [snarl], pulls: [pull],
  scenes: [...beats, ...nodes, ...errandScenes, ...tendingScenes],
  camps: [camp], banter: [banterSet], prompts, quests, tending, traders: [trader], pickLists: [pickList],
  items, twins, lootTables: tables,
  lines: { ...snarlLines, ...lines },
  extras: { cards, looks: { ...looks, [snarl.id]: snarlLook }, settleLines, codexLines },
};
