// What two duelling phones tell each other. Pure: messages from the other phone are checked before they are used.

import { decodeCells, encodeCells } from './coop';
import { emptyMini, type MiniPicture } from './render/mini';
import { kindAt, kindIndex, type Rot } from './pieces';
import { TIDE_MAX } from './rules';
import type { SimState } from './sim';
import { queuedRows } from './swell';
import type { DuelOutcome } from './content';

export type DuelEvent =
  | { k: 'swell'; rows: number }
  | { k: 'washed'; score: number }
  /** The answer to a splash: what the side still standing had. Only for the round's card. */
  | { k: 'stood'; score: number }
  | { k: 'pause'; on: boolean };

/** The partner's mini well, about three times a second. */
export interface DuelView {
  /** The 128 cells, packed. */
  c: string;
  /** Tide, score, rows in the incoming queue. */
  t: number;
  s: number;
  q: number;
  /** The falling piece: kind, rotation, x, y. */
  p: [kind: number, rot: number, x: number, y: number] | null;
}

export function viewOf(s: SimState): DuelView {
  const p = s.piece;
  return {
    c: encodeCells(s.cells), t: s.tide, s: s.score, q: queuedRows(s.swellQueue),
    p: p ? [kindIndex(p.kind), p.rot, p.x, p.y] : null,
  };
}

const whole = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n);

/** Their picture, or an empty well for anything we cannot read. */
export function pictureOf(view: DuelView | undefined): MiniPicture & { score: number; queued: number } {
  const cells = decodeCells(view?.c);
  if (!view || !cells) return { ...emptyMini(), score: 0, queued: 0 };
  const kind = Array.isArray(view.p) ? kindAt(view.p[0]) : null;
  const [, rot, x, y] = view.p ?? [0, 0, 0, 0];
  const piece = kind && whole(rot) && whole(x) && whole(y) ? { kind, rot: (((rot % 4) + 4) % 4) as Rot, x, y } : null;
  return {
    cells, piece, tide: whole(view.t) ? Math.min(TIDE_MAX, Math.max(0, view.t)) : 0,
    score: whole(view.s) ? view.s : 0, queued: whole(view.q) ? view.q : 0,
  };
}

/** How a round was decided, for its line of copy. */
export function decidedBy(winner: string | 'tie', bothWashed: boolean): DuelOutcome {
  return winner === 'tie' ? 'tie' : bothWashed ? 'points' : 'survived';
}
