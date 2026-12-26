// Chapter 9: two pieces of late gear, and the four Storied pieces that partners make together after the story.
import type { Id, ItemBaseDef, RecipeDef } from '@/kits/rpg-engine';
import { cacheTable, late, storied } from '../_kit';
import { farTables } from './far';

export const items: ItemBaseDef[] = [
  late(22, ['knot-sense', 'clean-release'], { id: 'ch9-it-old-coil', name: 'Coil, Often Mended', slot: 'tool', stat: 'power', art: 'heaving-line-tarred',
    text: 'More mend than rope, and stronger for it.' }),
  late(22, ['toasty', 'good-company'], { id: 'ch9-it-second-cup', name: 'The Second Cup', slot: 'charm', stat: 'poise', art: 'cup-copper',
    text: 'Kept clean, on the off chance.' }),
  storied('bright-idea', { id: 'ch9-st-lantern', name: 'Lantern That Waits', slot: 'tool', stat: 'power', art: 'lantern-pole-brass',
    text: 'Stays on until everybody is in.' }),
  storied('second-wind', { id: 'ch9-st-gansey', name: 'Gansey for Bad Weather', slot: 'garb', stat: 'poise', art: 'gansey-oat',
    text: 'Knitted by a sandpiper who denies it.' }),
  storied('good-company', { id: 'ch9-st-compass', name: 'Compass, Points Home', slot: 'charm', stat: 'power', art: 'compass-brass',
    text: 'Useless for north.' }),
  storied('lends-a-paw', { id: 'ch9-st-strand', name: 'Strand of the First Line', slot: 'memento', stat: 'ward', art: 'jar-bright',
    text: 'Fray checked it over and approved.' }),
];

/** What the pictures show, for whoever cannot see them. */
export const itemLooks: Record<Id, string> = { 'ch9-it-second-cup': 'A copper cup, clean and dry, hanging by its handle.' };

/** Two-key: each partner puts in the same, and it opens once the last chapter is tied up. */
const recipe = (slug: string, each: Record<Id, number>): RecipeDef => ({ id: `ch9-rc-${slug}`, kind: 'craft', resultBaseId: `ch9-st-${slug}`, resultRarity: 3, each,
  station: 'workbench', stationLevel: 5, requires: { flag: 'sys-tied-ch9' } });
export const recipes: RecipeDef[] = [
  recipe('lantern', { 'ember-salt': 3, 'tumbled-glass': 6, 'spare-part': 2 }),
  recipe('gansey', { 'ember-salt': 3, 'spare-line': 14, 'claim-ticket': 2 }),
  recipe('compass', { 'ember-salt': 4, 'tumbled-glass': 4, 'fresh-idea': 2 }),
  recipe('strand', { 'ember-salt': 5, 'spare-line': 10, 'weathered-plank': 4 }),
];
export const lootTables = [cacheTable('ch9'), ...farTables];
