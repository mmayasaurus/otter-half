// Pure Paw Hold rules: the press reducer and what the pad shows (spec 4.5).
import { RHYTHM } from './config';
import { EMPTY_PAW_STATE } from './docs';
import type { PawState } from './docs';
import type { DayKey, MemberId, PawPadState } from './types';

export type PressOutcome = 'already' | 'opened' | 'kept' | 'joined';
export interface Press { by: MemberId; day: DayKey; at: number }
export interface PressResult { outcome: PressOutcome; state: PawState; pairId: string | null; live: boolean }

export function normalizePaw(raw: Partial<PawState> | null | undefined): PawState {
  if (!raw) return EMPTY_PAW_STATE;
  return { waiting: raw.waiting ?? null, seen: raw.seen ?? {}, holds: Number(raw.holds) || 0, last: raw.last ?? null };
}

export function resolvePress(input: PawState | null | undefined, press: Press): PressResult {
  const state = normalizePaw(input);
  const { by, day, at } = press;
  const seenDay = state.seen[by];
  if (seenDay !== undefined && seenDay >= day) return { outcome: 'already', state, pairId: null, live: false };
  const seen = { ...state.seen, [by]: day };
  const waiting = state.waiting;
  if (!waiting) {
    const pairId = `paw:${by}:${day}`;
    return { outcome: 'opened', state: { ...state, seen, waiting: { by, day, at, pairId } }, pairId, live: false };
  }
  if (waiting.by === by) {
    return {
      outcome: 'kept',
      state: { ...state, seen, waiting: { ...waiting, touchedAt: Math.max(at, waiting.touchedAt ?? waiting.at) } },
      pairId: waiting.pairId,
      live: false,
    };
  }
  const live = Math.abs(at - (waiting.touchedAt ?? waiting.at)) <= RHYTHM.paw.liveWindowMs;
  return {
    outcome: 'joined',
    state: {
      waiting: null,
      seen,
      holds: state.holds + 1,
      last: { pairId: waiting.pairId, at, live, days: { [waiting.by]: waiting.day, [by]: day } },
    },
    pairId: waiting.pairId,
    live,
  };
}

export interface PadView {
  state: PawPadState;
  canPress: boolean;
  mine: boolean;
  theirs: boolean;
  complete: boolean;
  metToday: boolean;
  /** My waiting print is from an earlier day: softer glow, "hold again to keep it warm". */
  mineFromEarlier: boolean;
  /** I opened a print on an earlier day and it was joined during my today. */
  foundPairToday: boolean;
  liveHold: boolean;
  holds: number;
}

export function padView(input: PawState | null | undefined, ctx: {
  me: MemberId; partner: MemberId | null; today: DayKey;
  /** Labels of my presses saved on this phone and not yet resolved. */
  pendingDays: readonly DayKey[];
  /** My label for the instant the last hold completed (dayKeyAt(last.at, myZone)), or null. */
  lastMetDay: DayKey | null;
}): PadView {
  const state = normalizePaw(input);
  const { me, partner, today, pendingDays } = ctx;
  const pressedToday = state.seen[me] === today || pendingDays.includes(today);
  const completeToday = state.last?.days[me] === today;
  const theirsWaiting = partner !== null && state.waiting?.by === partner;
  const mineWaiting = state.waiting?.by === me || pendingDays.length > 0;
  const metToday = state.last !== null && ctx.lastMetDay === today;
  const pad: PawPadState = completeToday ? 'complete' : theirsWaiting ? 'theirs-waiting' : mineWaiting ? 'mine-waiting' : 'open';
  return {
    state: pad,
    canPress: !pressedToday,
    mine: pressedToday,
    theirs: theirsWaiting || completeToday,
    complete: completeToday,
    metToday,
    mineFromEarlier: pad === 'mine-waiting' && !pressedToday,
    foundPairToday: metToday && !completeToday && state.last?.days[me] !== undefined,
    liveHold: Boolean(state.last?.live) && (completeToday || metToday),
    holds: state.holds,
  };
}
