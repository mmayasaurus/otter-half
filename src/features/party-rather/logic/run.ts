// The Split Second run as a reducer (spec 4.2). Times come in with the events (performance.now()); nothing here
// reads a clock, so a run can be replayed in a test.
import { COUNTDOWN_MS, GAP_MS, TAP_GUARD_MS } from '../config';
import type { SplitAnswer } from './types';

export type SplitPace = 'brisk' | 'easy' | 'untimed';
export const PACES: readonly SplitPace[] = ['brisk', 'easy', 'untimed'];
export const WINDOW_MS: Record<SplitPace, number | null> = { brisk: 3000, easy: 5000, untimed: null };

export type RunPhase = 'ready' | 'countdown' | 'pair' | 'gap' | 'paused' | 'done';
export interface RunState {
  phase: RunPhase;
  /** The pair on screen (during a gap: the one just answered). */
  index: number;
  window: number | null;
  /** Pairs I never want to see; they count as passed by. */
  hidden: readonly boolean[];
  /** countdown: when it ends · pair: when it appeared · gap: when it began */
  at: number;
  picks: string;
  t: number[];
}
export type RunEvent =
  | { type: 'start'; at: number; goAt?: number }
  | { type: 'tick'; at: number }
  | { type: 'pick'; side: 'L' | 'R'; at: number }
  | { type: 'skip'; at: number }
  | { type: 'hide'; at: number }
  | { type: 'resume'; at: number };

export function newRun(hidden: readonly boolean[], pace: SplitPace): RunState {
  return { phase: 'ready', index: 0, window: WINDOW_MS[pace], hidden, at: 0, picks: '', t: [] };
}

const T_MAX = 50;
const tenths = (ms: number): number => Math.min(T_MAX, Math.max(0, Math.round(ms / 100)));

/** Shows the next pair from `index` on, passing over the hidden ones. */
function show(s: RunState, index: number, at: number): RunState {
  let { picks } = s;
  const t = [...s.t];
  let i = index;
  while (i < s.hidden.length && s.hidden[i]) {
    picks += '-';
    t.push(tenths(s.window ?? 0));
    i += 1;
  }
  return i >= s.hidden.length
    ? { ...s, phase: 'done', index: s.hidden.length - 1, at, picks, t }
    : { ...s, phase: 'pair', index: i, at, picks, t };
}

const record = (s: RunState, mark: 'L' | 'R' | '-', elapsed: number, at: number): RunState => ({
  ...s, phase: 'gap', at, picks: s.picks + mark, t: [...s.t, tenths(elapsed)],
});

export function runReduce(s: RunState, e: RunEvent): RunState {
  switch (e.type) {
    case 'start':
      if (s.phase !== 'ready') return s;
      return { ...s, phase: 'countdown', at: e.goAt !== undefined && e.goAt > e.at ? e.goAt : e.at + COUNTDOWN_MS };
    case 'tick':
      if (s.phase === 'countdown') return e.at >= s.at ? show(s, 0, e.at) : s;
      if (s.phase === 'gap') return e.at - s.at >= GAP_MS ? show(s, s.index + 1, e.at) : s;
      if (s.phase === 'pair' && s.window !== null && e.at - s.at >= s.window) return record(s, '-', s.window, e.at);
      return s;
    case 'pick':
      if (s.phase !== 'pair' || e.at - s.at < TAP_GUARD_MS) return s;
      return record(s, e.side, e.at - s.at, e.at);
    case 'skip':
      if (s.phase !== 'pair' || s.window !== null || e.at - s.at < TAP_GUARD_MS) return s;
      return record(s, '-', e.at - s.at, e.at);
    case 'hide':
      if (s.phase === 'pair') return { ...s, phase: 'paused', at: e.at };
      if (s.phase === 'gap') { // the pair on screen is answered already: come back to the next one
        const next = show(s, s.index + 1, e.at);
        return next.phase === 'done' ? next : { ...next, phase: 'paused' };
      }
      return s;
    case 'resume':
      return s.phase === 'paused' ? { ...s, phase: 'pair', at: e.at } : s;
  }
}

export function remaining(s: RunState, at: number): number {
  if (s.window === null) return 0;
  if (s.phase === 'pair') return Math.max(0, s.window - (at - s.at));
  return s.phase === 'paused' ? s.window : 0;
}

export function answerOf(s: RunState): SplitAnswer {
  return { picks: s.picks, t: s.t, w: s.window === null ? 0 : tenths(s.window) };
}
