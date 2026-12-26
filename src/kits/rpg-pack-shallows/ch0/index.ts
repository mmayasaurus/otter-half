/** Chapter 0, Two Ends: Pebble Harbor. */
import { definePack } from '@/kits/rpg-content';
import { beats } from './beats';
import { encounters, knot, moves, thePull } from './encounters';
import { items, lessons, pickLists, twins } from './items';
import { banter, camps, lifeScenes, prompts, quests, tending } from './life';
import { caches, chapter, conditions, lootTables, npcs, region, traders } from './region';

export const ch0 = definePack({
  id: 'ch0', chapter, region, conditions, npcs, encounters, moves, snarls: [knot.def], pulls: [thePull],
  scenes: [...beats, ...lifeScenes], camps, banter, prompts, quests, tending, items, twins, lootTables, traders, caches,
  pickLists, lessons, lines: knot.lines, extras: { looks: knot.looks },
});
