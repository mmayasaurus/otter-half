// Sentences about stalks, for screens and for screen readers. "We" wording only.
import { formatDate } from '@/core/ui';
import { COPY, POOLS } from '../content/copy';
import { fill, pick } from './text';
import type { Stage, StalkView } from './types';
import type { Growing } from './useGarden';

const count = (n: number, one: string, many: string): string => (n === 1 ? one : fill(many, { n }));
export const lanternWords = (n: number): string => count(n, COPY.lanternsOne, COPY.lanterns);
export const spanWords = (v: Pick<StalkView, 'spans'>, plantedDay: string): string =>
  v.spans === 0 ? fill(COPY.grownNone, { date: formatDate(plantedDay) }) : fill(v.spans === 1 ? COPY.grownOne : COPY.grown, { n: v.spans, date: formatDate(plantedDay) });
export const frondWords = (n: number): string => count(n, COPY.frondsOne, COPY.fronds);
export const stageLine = (g: Growing, today: string): string => pick(POOLS[`stage.${g.view.stage}`], `${g.item.id}${today}`);

const WHERE: Record<Stage, string> = {
  holdfast: 'is holding on to its rock', sprout: 'is a young sprout', frond: 'is about halfway to the canopy', tall: 'is nearly at the surface', canopy: 'is in the canopy',
};
const SHORT: Record<Stage, string> = { holdfast: 'just planted', sprout: 'sprout', frond: 'halfway up', tall: 'nearly at the surface', canopy: 'in the canopy' };
const NUMBERS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];

/** "A wander, sprout, 1 lantern, open details" */
export function stalkLabel(g: Growing, opens = true): string {
  return [g.item.title, SHORT[g.view.stage], g.view.lanterns ? lanternWords(g.view.lanterns) : '', opens ? 'open details' : ''].filter(Boolean).join(', ');
}
/** The whole scene in a few sentences. */
export function sceneLabel(growing: readonly Growing[], sky: string): string {
  const n = growing.length;
  const head = `${COPY.title}. ${n === 0 ? 'Bare seabed, good light.' : `${NUMBERS[n] ?? n} ${n === 1 ? 'holdfast' : 'holdfasts'}.`}`;
  const each = growing.map((g) => `${g.item.title} ${WHERE[g.view.stage]}${g.view.lanterns ? ` with ${lanternWords(g.view.lanterns)}` : ''}.`);
  return [head, ...each, sky].join(' ');
}
