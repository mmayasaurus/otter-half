// The only doors to a veiled word (spec 4.3, 11.5). While a round is open the guesser's side may use `shapeOf`
// (blanks, lengths, hinted letters); `wordOf` refuses to answer anyone but the drawer until there is an outcome.
import type { RoundView } from './types';
import { unveil } from './veil';
import { blanksLabel, maskOf, shapeText } from './words';
import type { MaskCell } from './words';

export function shapeOf(r: Pick<RoundView, 'state'>): { cells: MaskCell[]; label: string; text: string } {
  const answer = unveil(r.state.a, r.state.k);
  return { cells: maskOf(answer, r.state.hints), label: blanksLabel(answer, r.state.hints), text: shapeText(answer) };
}
export function wordOf(r: Pick<RoundView, 'state' | 'iDraw'>): string | null {
  return r.iDraw || r.state.outcome !== null ? unveil(r.state.a, r.state.k) : null;
}
