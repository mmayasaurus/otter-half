// Replaying a stored turn, and deciding what a phone has to show to catch up with the document (spec 4.6 and 4.7). Pure.
import { applyMove, deserializeState, serializeState } from '@/kits/arcade-seaglass-kit';
import type { Move, SgState, Step } from '@/kits/arcade-seaglass-kit';
import { SWAPS_PER_TURN } from './constants';
import { gainOf, type Colours, type DuelState, type Pair, type Recap, type SeatNo } from './duel';

export interface ReplayedSwap { state: SgState; steps: Step[]; gain: Pair }
export interface ReplayedTurn { swaps: ReplayedSwap[]; packed: string }

/** Plays a stored turn again. Throws when a swap does not fit the board. */
export function replayRecap(recap: Pick<Recap, 'before' | 'moves'>, colours: Colours): ReplayedTurn {
  let state = deserializeState(recap.before);
  const swaps = recap.moves.map((move): ReplayedSwap => {
    const r = applyMove(state, move);
    if (!r.tally.valid) throw new Error('A stored swap does not fit its board');
    state = r.state;
    return { state, steps: r.steps, gain: gainOf(r.tally.byGlass, colours) };
  });
  return { swaps, packed: serializeState(state) };
}

export type CatchUp =
  | { kind: 'none' }
  | { kind: 'adopt'; packed: string }
  | { kind: 'play'; from: string; moves: Move[]; gains: Pair[]; seat: SeatNo };

export const recapComplete = (recap: Recap | null): recap is Recap => recap !== null && recap.moves.length === SWAPS_PER_TURN;

/** A whole turn of the other seat, that this phone has not watched yet. */
export function isUnseenTurn(s: DuelState, mySeat: SeatNo | null, seenTurn: number): boolean {
  return mySeat !== null && recapComplete(s.recap) && s.recap.seat !== mySeat && s.recap.turn > seenTurn;
}

const adopt = (s: DuelState): CatchUp => ({ kind: 'adopt', packed: s.packed });

/** From the shown board to the stored one: nothing, an animation of the missing swaps, or a silent change. */
export function planCatchUp(shown: string | null, s: DuelState, opts: { replayUnseenTurn: boolean }): CatchUp {
  if (shown === s.packed) return { kind: 'none' };
  const { recap } = s;
  if (!recap) return adopt(s);
  const from = (i: number, packed: string): CatchUp => ({
    kind: 'play', from: packed, moves: recap.moves.slice(i), gains: recap.gains.slice(i), seat: recap.seat,
  });
  if (shown === null) return opts.replayUnseenTurn ? from(0, recap.before) : adopt(s);
  if (shown === recap.before) return from(0, shown);
  try {
    for (let i = 1; i < recap.moves.length; i++) {
      if (replayRecap({ before: recap.before, moves: recap.moves.slice(0, i) }, s.colours).packed === shown) return from(i, shown);
    }
  } catch {
    return adopt(s);
  }
  return adopt(s);
}

/** Meters before the swaps of a plan: the stored ones are the values after the last swap. */
export function metersBefore(meters: Pair, gains: readonly Pair[]): Pair {
  return gains.reduce<Pair>((m, g) => [m[0] - g[0], m[1] - g[1]], [meters[0], meters[1]]);
}
