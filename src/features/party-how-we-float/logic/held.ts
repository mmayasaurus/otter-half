// The held answer (spec 5.4). Play Kit commits a pack the moment its last step is sealed, so exactly one answer stays in
// this screen's memory until "Seal it". This is the only place that decides which one. Pure.
import type { FloatAnswer } from '../types';

export interface Given { step: number; answer: FloatAnswer | null; note?: string }
export type Op = { do: 'unseal'; step: number } | ({ do: 'seal' } & Given);

/**
 * What to do when `next` is answered. `drafted` are the steps already in my draft, `held` the answer kept back so far.
 * The operations run in order; afterwards `held` is what the screen has to remember.
 */
export function place(count: number, drafted: ReadonlySet<number>, held: Given | null, next: Given): { ops: Op[]; held: Given | null } {
  if (held?.step === next.step) return { ops: [], held: next };
  const ops: Op[] = [];
  const inDraft = new Set(drafted);
  if (inDraft.delete(next.step)) ops.push({ do: 'unseal', step: next.step });
  if (held) {
    ops.push({ do: 'seal', ...held });
    inDraft.add(held.step);
  }
  if (inDraft.size === count - 1) return { ops, held: next };
  return { ops: [...ops, { do: 'seal', ...next }], held: null };
}
