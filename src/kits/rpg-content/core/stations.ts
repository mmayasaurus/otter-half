import type { Id, StationDef } from '@/kits/rpg-engine';

type Cost = [shells: number, line: number, glass?: number, plank?: number, salt?: number];
const MATS = ['spare-line', 'tumbled-glass', 'weathered-plank', 'ember-salt'] as const;

const station = (id: Id, name: string, desc: string, gives: StationDef['gives'], costs: [Cost, Cost, Cost, Cost]): StationDef => ({
  id, name, desc, gives,
  levels: costs.map(([shells, ...mats]) => ({
    shells, mats: Object.fromEntries(mats.flatMap((n, i) => (n ? [[MATS[i]!, n]] : []))) as Record<Id, number>,
  })),
});

/** Costs of levels 2 to 5 and what each level gives: the lodge's own table (rpg-lodge 4.2). */
export const stations: StationDef[] = [
  station('workbench', 'Workbench', 'Where gear is mended, matched and argued with.',
    ['Upgrades to +2', 'Upgrades to +3', 'Upgrades to +4, with two keys', 'Upgrades to +5, with two keys', 'One extra spare line from every spare taken apart'],
    [[60, 8, 0, 3], [120, 12, 2, 6], [240, 16, 4, 9, 1], [400, 20, 6, 12, 2]]),
  station('galley', 'Galley', 'One stove, two ladles, no recorded casualties among the pots.',
    ['1 meal aboard each trip', 'Second-tier recipes', '2 meals aboard each trip', 'Third-tier recipes', '3 meals aboard each trip'],
    [[60, 6, 4, 1], [120, 8, 8, 2], [240, 10, 12, 4, 1], [400, 12, 16, 6, 2]]),
  station('chart-table', 'Chart Table', 'The chart is accurate. The sea is still being consulted.',
    ['See what is up to 2 rows ahead', 'See what is up to 3 rows ahead', 'See what is up to 4 rows ahead', 'See what is up to 5 rows ahead', 'See what is up to 6 rows ahead'],
    [[60, 10, 2, 1], [120, 16, 4, 2], [240, 22, 6, 3, 1], [400, 28, 8, 4, 2]]),
  station('glasshouse', 'Glasshouse', 'Mostly windows, partly soil, entirely patient.',
    ['3 plots', '4 plots', '5 plots, uncommon seeds', '6 plots', '8 plots, rare seeds'],
    [[60, 4, 6, 1], [120, 6, 10, 3], [240, 8, 14, 5, 1], [400, 10, 18, 7, 2]]),
  station('bunkroom', 'Bunkroom', 'Two hammocks, one good blanket, a standing negotiation.',
    ['1 Banked Assist', 'A second Banked Assist', 'A fourth Standing Order', 'A second errand each', 'Errands bring one more find'],
    [[60, 10, 0, 3], [120, 16, 2, 5], [240, 22, 3, 8, 1], [400, 28, 4, 10, 2]]),
  station('hearth', 'Hearth', 'Where the Yarn is kept, and occasionally corrected.',
    ['The Yarn, as written', 'A picture on every scene page', 'Margin notes by Dabble on every Splice', 'Margin notes in Lost and Settled', 'A last word on every tied island'],
    [[60, 6, 2, 3], [120, 10, 4, 5], [240, 14, 6, 7, 1], [400, 18, 8, 9, 2]]),
];
