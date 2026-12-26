/** Chapter 2, What I Thought You Said: The Mutterings. */
import { definePack } from '@/kits/rpg-content';
import { beats } from './beats';
import { encounters, moves, rumor, thePull } from './encounters';
import { items, lessons, pickLists, twins } from './items';
import { banter, camps, lifeScenes, prompts, quests, tending } from './life';
import { nodes } from './nodes';
import { caches, chapter, conditions, lootTables, npcs, region, traders } from './region';

export const ch2 = definePack({
  id: 'ch2', chapter, region, conditions, npcs, encounters, moves, snarls: [rumor.def], pulls: [thePull],
  scenes: [...beats, ...nodes, ...lifeScenes], camps, banter, prompts, quests, tending, items, twins, lootTables, traders, caches,
  pickLists, lessons, lines: rumor.lines, extras: { looks: rumor.looks },
});
