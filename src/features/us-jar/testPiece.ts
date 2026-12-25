// Test helper: a thank-you as the kit's hook hands it over.
import type { ThanksView } from '@/kits/us-common-kit';

let seq = 0;
export const ME = 'me';
export const YOU = 'you';
export function piece(over: Partial<ThanksView> = {}): ThanksView {
  seq += 1;
  return { id: `t${String(seq).padStart(4, '0')}`, from: YOU, to: ME, at: seq, kind: 'note', text: 'tea', sealed: false, ...over };
}
