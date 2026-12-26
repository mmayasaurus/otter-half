// One useful sentence after a regroup.
import { rollInt } from '@/kits/rpg-engine';
import type { ChapterDef, Id } from '@/kits/rpg-engine';
import type { HintId } from '../strings';
import type { ExchangeTally } from './types';

export type HintChoice = { k: 'pack'; text: string } | { k: 'own'; id: HintId };
export function hintFor(o: { encounterId: Id; chapter?: Pick<ChapterDef, 'regroup'>; sum: ExchangeTally; tether: number; seed: string }): HintChoice {
  const pack = o.chapter?.regroup?.hints[o.encounterId] ?? [];
  if (pack.length) return { k: 'pack', text: pack[rollInt(o.seed, 'hint', pack.length)]! };
  const own = (id: HintId): HintChoice => ({ k: 'own', id });
  if (o.sum.landedTied > 0) return own('knots');
  if (o.sum.landedBare > 0) return own('windup');
  if (o.sum.cashes === 0) return own('cash');
  if (o.tether >= 3) return own('tether');
  if (o.sum.frazzled >= 2) return own('rally');
  if (o.sum.ignored > 0) return own('repeat');
  return own(o.sum.guards === 0 ? 'focus' : 'general');
}
