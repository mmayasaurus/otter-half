// Chapter 6, Going in Circles (The Becalm). Complete by itself: it refers only to core and to `ch6-` ids.
import type { ChapterInput } from '../shared/build';
import { beats } from './beats';
import { cards, codexLines, encounters, looks, looseEnds, settleLines } from './encounters';
import { items, tables, twins } from './gear';
import { banterSet, camp, errandScenes, pickList, quests, tending, tendingScenes } from './life';
import { nodes } from './nodes';
import { conditions, npcs, plans, region, trader } from './region';
import { moves, pull, snarl, snarlLines, snarlLook } from './snarl';
import { feed, lines, prompts, recap, regroup, together } from './text';

export const ch6: ChapterInput = {
  id: 'ch6',
  chapter: {
    id: 'ch6', index: 6, title: 'Going in Circles', regionId: region.id, levels: [17, 18], expeditions: plans,
    snarlId: snarl.id, tieupSceneId: 'ch6-b4', festivalSceneId: 'ch6-fest', tendingIds: tending.map((t) => t.id),
    regroup, together, feed, recap,
  },
  region, conditions, npcs, looseEnds, moves, encounters, snarls: [snarl], pulls: [pull],
  scenes: [...beats, ...nodes, ...errandScenes, ...tendingScenes],
  camps: [camp], banter: [banterSet], prompts, quests, tending, traders: [trader], pickLists: [pickList],
  items, twins, lootTables: tables,
  lines: { ...snarlLines, ...lines },
  extras: { cards, looks: { ...looks, [snarl.id]: snarlLook }, settleLines, codexLines },
};
