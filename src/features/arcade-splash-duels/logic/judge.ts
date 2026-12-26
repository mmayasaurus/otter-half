// The score is a pure function of the tape (spec 4.1, rules 2 and 3).
import { windowFor } from './ease';
import { TICK } from './types';
import type { Ease, SplashRules, SplashScore, Tape, TapeEvent } from './types';

/** Fold a tape. Events at or after `endMs` change nothing. */
export function foldTape<P, S>(rules: SplashRules<P, S>, prompt: P, tape: Tape, ease: Ease, endMs: number): S {
  let state = rules.init(prompt);
  for (const ev of tape) {
    if (ev[0] < endMs) state = rules.step(prompt, state, ev, ease);
  }
  return rules.step(prompt, state, [endMs, TICK], ease);
}

export function judge<P, S>(rules: SplashRules<P, S>, prompt: P, tape: Tape, ease: Ease, endMs: number): SplashScore {
  return rules.settle(prompt, foldTape(rules, prompt, tape, ease, endMs), ease, windowFor(rules, ease));
}

/** The same tape with a tick every `everyMs`, the way a screen sees it. For the invariance tests. */
export function withTicks(tape: Tape, endMs: number, everyMs = 16): Tape {
  const out: TapeEvent[] = [];
  let next = everyMs;
  for (const ev of tape) {
    for (; next <= ev[0] && next < endMs; next += everyMs) out.push([next, TICK]);
    out.push(ev);
  }
  for (; next < endMs; next += everyMs) out.push([next, TICK]);
  return out;
}

/** What a frame needs to know: whole ms on the splash clock, never before the event that came before it. */
export function tapStamp(stamp: number, zero: number, last: number): number {
  return Math.max(0, last, Math.floor(stamp - zero));
}

const tenths = (ms: number): string => (Math.floor(ms / 100) / 10).toFixed(1);
export const seconds = (ms: number): string => `${tenths(ms)} s`;
export const slipWords = (n: number): string => `${n} ${n === 1 ? 'slip' : 'slips'}`;
export const joinLine = (...parts: Array<string | false | undefined>): string => parts.filter(Boolean).join(' · ');
export const clampInt = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
