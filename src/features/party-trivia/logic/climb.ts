// The Climb: twelve steps, three ropes, one team. Pure, and shared by the match, the live room and the tests.
import { IllegalMove } from '@/core/match/game';
import { NOTE_MAX } from '../config';
import type { ClimbCfg, ClimbEvent, ClimbLast, ClimbLogRow, ClimbMove, ClimbState, Difficulty, Seat, StepItem } from './types';
import { halve } from './step';

const other = (seat: Seat): Seat => (seat === 0 ? 1 : 0);
/** Alternation counts every question opened, repeats and replacements included. */
export const answererOf = (t: number): Seat => ((t - 1) % 2) as Seat;

export function climbStart(cfg: ClimbCfg, first: StepItem): ClimbState {
  return {
    v: 1, cfg, phase: 'question', step: 1, best: 0, ropes: cfg.ropes, ledge: 0, safetyUsed: false, t: 1,
    answerer: answererOf(1), asked: false, tools: [{ half: true, swap: true }, { half: true, swap: true }],
    q: first, hidden: [], log: [],
  };
}

export function climbTurn(s: ClimbState): Seat | null {
  if (s.phase === 'over') return null;
  return s.phase === 'asked' ? other(s.answerer) : s.answerer;
}

export function starsFor(cfg: ClimbCfg, best: number): 0 | 1 | 2 | 3 {
  return cfg.stars.filter((at) => best >= at).length as 0 | 1 | 2 | 3;
}

/** The tool the helper spent on the current question, if any. */
function toolUsed(s: ClimbState): 'half' | 'swap' | undefined {
  if (s.hidden.length) return 'half';
  return s.answerer !== answererOf(s.t) ? 'swap' : undefined;
}

interface After { step: number; best: number; ropes: number; ledge: number; safetyUsed: boolean; event: ClimbEvent; end?: 'summit' | 'ropes' }

/** Where the team stands after an answer, before the next question is opened. */
function after(s: ClimbState, ok: boolean): After {
  const base = { step: s.step, best: s.best, ropes: s.ropes, ledge: s.ledge, safetyUsed: s.safetyUsed };
  if (ok) {
    const best = Math.max(s.best, s.step);
    if (s.step === s.cfg.steps) return { ...base, best, event: 'summit', end: 'summit' };
    const isLedge = s.cfg.ledges.includes(s.step);
    const isStar = best > s.best && s.cfg.stars.includes(s.step);
    return {
      ...base, best, step: s.step + 1, ledge: isLedge ? Math.max(s.ledge, s.step) : s.ledge,
      event: isStar ? 'star' : isLedge ? 'ledge' : 'up',
    };
  }
  const ropes = s.ropes - 1;
  if (ropes > 0) return { ...base, ropes, event: 'rope' };
  if (s.ledge > 0 && !s.safetyUsed) return { ...base, step: s.ledge + 1, ropes: 1, safetyUsed: true, event: 'fall' };
  return { ...base, ropes: 0, event: 'out', end: 'ropes' };
}

const tierAt = (cfg: ClimbCfg, step: number): Difficulty => cfg.tiers[step - 1]!;

/** Whether this pick ends the climb and, if not, how hard the question to draw is. */
export function climbPeek(s: ClimbState, pick: number): { over: boolean; nextTier?: Difficulty } {
  const next = after(s, pick === s.q.a);
  return next.end ? { over: true } : { over: false, nextTier: tierAt(s.cfg, next.step) };
}
/** The tier a replacement needs when the current question is passed. */
export const passTier = (s: ClimbState): Difficulty => tierAt(s.cfg, s.step);

function trimmed(note: string | undefined, from: Seat): { note?: { from: Seat; text: string } } {
  const text = [...(note ?? '').trim()].slice(0, NOTE_MAX).join('');
  return text ? { note: { from, text } } : {};
}

function open(s: ClimbState, q: StepItem | undefined): ClimbState {
  if (!q) throw new IllegalMove('The next question is missing. Try that again.');
  const { note: _note, ...rest } = s;
  const t = s.t + 1;
  return { ...rest, phase: 'question', t, answerer: answererOf(t), asked: false, q, hidden: [] };
}

export function climbReduce(s: ClimbState, m: ClimbMove, seat: Seat, shuffle: <T>(list: T[]) => T[]): ClimbState {
  if (s.phase === 'over') throw new IllegalMove('This climb is finished.');
  if (climbTurn(s) !== seat) throw new IllegalMove('It is not your move just now.');
  switch (m.t) {
    case 'stop':
      return { ...s, phase: 'over', end: 'called' };
    case 'pass': {
      const last: ClimbLast = { item: s.q, by: s.answerer, pick: null, ok: false, void: true, event: 'void' };
      const log: ClimbLogRow[] = [...s.log, { id: s.q.id, d: s.q.d, by: s.answerer, ok: false, void: true }];
      return open({ ...s, last, log }, m.next);
    }
    case 'ask':
      if (s.phase !== 'question') throw new IllegalMove('A hand is already on its way.');
      if (s.asked) throw new IllegalMove('You have already asked for a hand on this one.');
      return { ...s, phase: 'asked', asked: true };
    case 'half':
    case 'swap':
    case 'back': {
      if (s.phase !== 'asked') throw new IllegalMove('Wait to be asked for a hand.');
      const back: ClimbState = { ...s, phase: 'question', ...trimmed(m.note, seat) };
      if (m.t === 'back') return back;
      if (!s.tools[seat][m.t]) throw new IllegalMove('You have already used that one on this climb.');
      const tools = s.tools.map((held, i) => (i === seat ? { ...held, [m.t]: false } : held)) as ClimbState['tools'];
      return m.t === 'half' ? { ...back, tools, hidden: halve(s.q, shuffle) } : { ...back, tools, answerer: seat };
    }
    case 'answer': {
      if (s.phase !== 'question') throw new IllegalMove('Your partner is lending a hand first.');
      if (!Number.isInteger(m.pick) || m.pick < 0 || m.pick > 3 || s.hidden.includes(m.pick)) {
        throw new IllegalMove('Pick one of the options on the board.');
      }
      const ok = m.pick === s.q.a;
      const { event, end, ...pos } = after(s, ok);
      const tool = toolUsed(s);
      const next: ClimbState = {
        ...s, ...pos,
        last: { item: s.q, by: seat, pick: m.pick, ok, event },
        log: [...s.log, { id: s.q.id, d: s.q.d, by: seat, ok, ...(tool ? { tool } : {}) }],
      };
      return end ? { ...next, phase: 'over', end } : open(next, m.next);
    }
  }
}

export const SHORT_MIN = 3;
export const SHORT_MAX = 7;
export const SHORT_DEFAULT = 5;

/** The five-minute climb a Moonpath stage asks for. */
export function shortCfg(rounds: number | undefined): ClimbCfg {
  const wanted = Number.isFinite(rounds) ? Math.round(rounds!) : SHORT_DEFAULT;
  const n = Math.min(SHORT_MAX, Math.max(SHORT_MIN, wanted));
  const easy = Math.floor(0.4 * n);
  const hard = Math.max(1, Math.round(0.2 * n));
  return {
    steps: n, ropes: 2, ledges: [], stars: [Math.ceil(0.6 * n), n - 1, n],
    tiers: Array.from({ length: n }, (_, i) => (i < easy ? 1 : i >= n - hard ? 3 : 2)),
  };
}

/** Questions that were really answered (passes do not count). */
export const answeredCount = (s: ClimbState): number => s.log.filter((row) => !row.void).length;
