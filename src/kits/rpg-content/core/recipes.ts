import type { Id, RecipeDef } from '@/kits/rpg-engine';

type Cost = [line?: number, glass?: number, plank?: number, salt?: number];
const MATS = ['spare-line', 'tumbled-glass', 'weathered-plank', 'ember-salt'] as const;
const cost = (c: Cost, extra?: Record<Id, number>): Record<Id, number> =>
  ({ ...Object.fromEntries(c.flatMap((n, i) => (n ? [[MATS[i]!, n]] : []))), ...extra });

const upgrade = (toPlus: 1 | 2 | 3 | 4 | 5, stationLevel: 1 | 2 | 3 | 4, c: Cost): RecipeDef =>
  ({ id: `rc-plus-${toPlus}`, kind: 'upgrade', toPlus, station: 'workbench', stationLevel, [toPlus > 3 ? 'each' : 'cost']: cost(c) });
const craft = (slug: string, stationLevel: 1 | 2, c: Cost, ingredient: Id): RecipeDef =>
  ({ id: `rc-${slug}`, kind: 'craft', resultBaseId: `it-${slug}`, resultRarity: 1, cost: cost(c, { [ingredient]: 1 }), station: 'workbench', stationLevel });
/** Both partners give the same share; the Mooring Festival of that island unlocks it. */
const storied = (slug: string, chapterId: Id, stationLevel: 1 | 2 | 3, c: Cost, extra: Record<Id, number>): RecipeDef =>
  ({ id: `rc-${slug}`, kind: 'craft', resultBaseId: `it-${slug}`, resultRarity: 3, each: cost(c, extra), station: 'workbench', stationLevel, requires: { flag: `sys-tied-${chapterId}` } });

export const recipes: RecipeDef[] = [
  upgrade(1, 1, [3]),
  upgrade(2, 1, [5, 1]),
  upgrade(3, 2, [6, 3, 1]),
  upgrade(4, 3, [0, 0, 2, 1]),
  upgrade(5, 4, [0, 4, 0, 2]),
  craft('good-barrel-lid', 1, [4, 0, 4], 'spare-part'),
  craft('borrowed-line', 1, [12], 'claim-ticket'),
  craft('eleven-pocket-apron', 1, [6, 2], 'fresh-idea'),
  craft('sensible-vest', 1, [6, 0, 3], 'claim-ticket'),
  craft('nice-door-bell', 2, [4, 4], 'spare-part'),
  craft('working-whistle', 1, [3, 3], 'spare-part'),
  craft('jar-of-evening', 1, [2, 5], 'fresh-idea'),
  craft('kindness-receipt', 1, [6, 1], 'claim-ticket'),
  storied('oar-for-two', 'ch0', 1, [6, 0, 2], { 'claim-ticket': 1 }),
  storied('mended-apron', 'ch1', 1, [10, 2, 0, 1], { 'fresh-idea': 1 }),
  storied('matched-pendant', 'ch2', 2, [6, 6, 0, 1], { 'claim-ticket': 1 }),
  storied('festival-jar', 'ch3', 2, [4, 8, 0, 2], { 'fresh-idea': 1 }),
];
