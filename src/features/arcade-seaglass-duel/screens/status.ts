// What the frame's banner says at any moment on a passed board (the table in spec 3.3). Pure.
import type { TurnBanner } from '@/core/match';
import { result, resultLine, strip } from '../content';
import { MAX_ROUNDS } from '../rules/constants';
import { otherSeat, type DuelState, type SeatNo } from '../rules/duel';
import type { StageView } from '../ui/stage';

export interface StatusInput {
  state: DuelState;
  view: Pick<StageView, 'phase' | 'watch' | 'sending' | 'round'>;
  /** The stored board is on screen and nothing moves. */
  rested: boolean;
  mySeat: SeatNo | null;
  /** By seat; "the otter" in a practice match. */
  names: [string, string];
  practice: boolean;
  online: boolean;
  /** The partner has this board open. */
  here: boolean;
  /** Set when the match has ended; `resignedBy` when somebody let it drift. */
  over: boolean;
  resignedBy: SeatNo | null;
  /** The line of the moment: a gift, a milestone, what the last turn did. */
  line: string | null;
}

export function statusOf(s: StatusInput): TurnBanner {
  const { state, view, mySeat, names } = s;
  const line = s.line ?? undefined;
  if (view.phase === 'watch' && view.watch) {
    const mine = view.watch.seat === mySeat;
    return {
      tone: 'them', detail: line,
      title: mine ? `Your turn · swap ${view.watch.swap} of ${view.watch.of}` : strip.watching(names[view.watch.seat], view.watch.swap, view.watch.of),
    };
  }
  if (s.over && s.rested) {
    if (s.resignedBy !== null) return { tone: 'neutral', title: s.practice ? result.resignedPractice : result.resigned(names[s.resignedBy]) };
    if (state.over) {
      const title = resultLine(state.over, state.meters, { names, mySeat, practice: s.practice });
      return { tone: state.over.winner === mySeat ? 'good' : 'neutral', title };
    }
    return { tone: 'neutral', title: strip.calledOff };
  }
  if (mySeat === null) return { tone: 'neutral', title: strip.shore, detail: line };
  if (view.phase === 'mine') {
    // The turn passes only when the cascade has settled, so the words wait for it too.
    if (view.sending) return { tone: 'you', title: strip.sending, detail: line };
    return { tone: 'you', title: strip.settling, detail: line };
  }
  if (state.turnSeat === mySeat) {
    if (!s.online) return { tone: 'them', title: strip.offline };
    const hint = line ?? (state.turnsDone < 2 && state.swapsLeft === 2 ? strip.first : view.round === MAX_ROUNDS ? strip.lastRound : undefined);
    return { tone: 'you', title: strip.mine(state.swapsLeft), detail: hint };
  }
  const name = names[otherSeat(mySeat)];
  if (s.practice) return { tone: 'them', title: s.online ? strip.otter : strip.offline, detail: s.online ? line : undefined };
  return { tone: 'them', title: s.here ? strip.here(name) : strip.away(name), detail: line };
}
