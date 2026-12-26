/** Chapter 3, Postage Due: Tin Whistle Cliffs. */
import { definePack } from '@/kits/rpg-content';
import { beats } from './beats';
import { encounters, moves, returnToSender, thePull } from './encounters';
import { items, lessons, pickLists, twins } from './items';
import { banter, camps, lifeScenes, prompts, quests, tending } from './life';
import { nodes } from './nodes';
import { caches, chapter, conditions, lootTables, npcs, region, traders } from './region';

export const ch3 = definePack({
  id: 'ch3', chapter, region, conditions, npcs, encounters, moves, snarls: [returnToSender.def], pulls: [thePull],
  scenes: [...beats, ...nodes, ...lifeScenes], camps, banter, prompts, quests, tending, items, twins, lootTables, traders, caches,
  pickLists, lessons, lines: returnToSender.lines, extras: { looks: returnToSender.looks },
});
