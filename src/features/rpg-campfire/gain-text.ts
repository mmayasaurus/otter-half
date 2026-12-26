// What a camp gives, in words.
import { t } from './strings';
import type { ActionId, Gain } from './types';

/** The content's own names for what a camp gives. */
export interface Words { buff(id: string): { name: string; desc: string } | undefined; supply(id: string): { name: string } | undefined }

export function gainText(g: Gain, v: Words): string {
  switch (g.k) {
    case 'tether': return t('gain.tether', { n: g.n });
    case 'grit': return t('gain.grit', { n: g.n });
    case 'supply': return t('gain.supply', { n: g.n, item: v.supply(g.id)?.name ?? g.id });
    case 'buff': return t('gain.buff', { item: v.buff(g.id)?.name ?? g.id });
    case 'paws': return t('gain.paws', { n: g.n });
    case 'full': return t('gain.full');
    case 'company': return t('gain.company');
  }
}
const USUAL: Record<ActionId, Gain['k']> = { cook: 'buff', mend: 'buff', scout: 'buff', tinker: 'supply', tale: 'tether' };
/** What this job would do right now, in the words of whatever it gives. */
export function effectLine(action: ActionId, g: Gain, v: Words): string {
  if (g.k === 'company') return t('row.company');
  if (g.k === 'full') return t('row.full');
  if (g.k !== USUAL[action]) return t('row.moved', { gain: gainText(g, v) });
  return g.k === 'buff' ? v.buff(g.id)?.desc ?? t('row.gain', { gain: gainText(g, v) }) : t('row.gain', { gain: gainText(g, v) });
}
