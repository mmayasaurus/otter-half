/** Chapter 1, Too Much of a Good Thing: Greenhush. */
import { definePack } from '@/kits/rpg-content';
import { beats } from './beats';
import { encounters, moves, overgrowth, thePull } from './encounters';
import { items, lessons, pickLists, twins } from './items';
import { banter, camps, lifeScenes, prompts, quests, tending } from './life';
import { nodes } from './nodes';
import { caches, chapter, conditions, lootTables, npcs, region, traders } from './region';

export const ch1 = definePack({
  id: 'ch1', chapter, region, conditions, npcs, encounters, moves, snarls: [overgrowth.def], pulls: [thePull],
  scenes: [...beats, ...nodes, ...lifeScenes], camps, banter, prompts, quests, tending, items, twins, lootTables, traders, caches,
  pickLists, lessons, lines: overgrowth.lines, extras: { looks: overgrowth.looks },
});
