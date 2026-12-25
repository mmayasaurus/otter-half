// How glass lies in the jar (spec 4.7): seeded slots, the same heap on both phones. Pure.
import { rng } from '@/core/gamekit';
import type { ThanksView } from '@/kits/us-common-kit';
import { byWritten } from './pieces';

export const ROWS = [5, 6, 6, 6, 5, 4] as const;
export const PILE_MAX = ROWS.reduce<number>((a, b) => a + b, 0);
const JITTER = 4;
const TURN = 35;

export interface Slot {
  id: string;
  x: number;
  y: number;
  rot: number;
  size: number;
}

/** Slot `index` in the 200 × 240 jar drawing, filled from the bottom row up. */
export function slotAt(index: number, id: string, size: number): Slot {
  let row = 0;
  let col = index;
  while (row < ROWS.length - 1 && col >= ROWS[row]) {
    col -= ROWS[row];
    row += 1;
  }
  const dice = rng(`pile:${id}`);
  const jx = dice.range(-JITTER, JITTER);
  const jy = dice.range(-JITTER, JITTER);
  const rot = dice.range(-TURN, TURN);
  return { id, x: 100 + (col - (ROWS[row] - 1) / 2) * 20 + jx, y: 204 - row * 21 + jy, rot, size };
}

/** The newest 32 pieces in their slots. More than that and the jar is simply brimming. */
export function pileOf(pieces: readonly Pick<ThanksView, 'id' | 'at' | 'kind'>[]): { slots: Slot[]; brimming: boolean } {
  const sorted = [...pieces].sort((a, b) => byWritten(a as ThanksView, b as ThanksView));
  const shown = sorted.slice(-PILE_MAX);
  return { slots: shown.map((t, i) => slotAt(i, t.id, t.kind === 'stamp' ? 10 : 18)), brimming: sorted.length > PILE_MAX };
}

export const jarLabel = (count: number, brimming: boolean): string =>
  brimming ? 'The jar is brimming' : count > 0 ? 'The jar has glass in it' : 'The jar is empty';
