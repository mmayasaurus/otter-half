// Heave Ho (spec 4.4): tap on the swell. Twenty pull beats and four flat ones on which the paws rest.
import { rng } from '@/core/gamekit';
import { CARDS } from '../../content/cards';
import { isPaid } from '../ease';
import { clampInt, joinLine, slipWords } from '../judge';
import { EASE } from '../ease';
import { TICK } from '../types';
import type { Ease, SplashRules, TapeEvent } from '../types';

export const TAP = 1;
export const COUNT_IN = 4;
export const BEATS = 24;
const LULLS = 4;
export const MAX_PULL = 60;

export interface HeaveHoPrompt {
  bpm: number;
  beatMs: number;
  /** Beat indices without a crest, ascending. */
  lulls: number[];
}
export type BeatMark = 'perfect' | 'good' | 'slip';
export interface HeaveHoState {
  marks: Array<BeatMark | null>;
  perfects: number;
  goods: number;
  slips: number;
  paid: number;
  /** The beat the clock is nearest to; negative during the count-in. For the picture and the progress bar. */
  beat: number;
}

export function generate(seed: number): HeaveHoPrompt {
  const r = rng(seed).fork('prompt');
  const bpm = r.pick([84, 96, 108]);
  const lulls: number[] = [];
  for (const k of r.shuffle(Array.from({ length: BEATS - 4 }, (_, i) => i + 4))) {
    if (lulls.length < LULLS && !lulls.some((l) => Math.abs(l - k) <= 1)) lulls.push(k);
  }
  return { bpm, beatMs: Math.floor(60_000 / bpm), lulls: lulls.sort((a, b) => a - b) };
}

export const beatTime = (p: HeaveHoPrompt, k: number): number => (COUNT_IN + k) * p.beatMs;
export const nearestBeat = (p: HeaveHoPrompt, t: number): number =>
  Math.floor((t - COUNT_IN * p.beatMs + Math.floor(p.beatMs / 2)) / p.beatMs);
export const pullOf = (s: Pick<HeaveHoState, 'perfects' | 'goods' | 'paid'>): number => Math.max(0, 3 * s.perfects + s.goods - s.paid);

const init = (): HeaveHoState => ({ marks: Array<BeatMark | null>(BEATS).fill(null), perfects: 0, goods: 0, slips: 0, paid: 0, beat: -COUNT_IN });

export function step(p: HeaveHoPrompt, state: HeaveHoState, ev: TapeEvent, ease: Ease): HeaveHoState {
  const [t, code] = ev;
  const k = nearestBeat(p, t);
  const s = k > state.beat ? { ...state, beat: k } : state;
  if (code === TICK || code !== TAP || k < 0 || k >= BEATS) return s;
  const d = Math.abs(t - beatTime(p, k));
  const seen = s.marks[k] !== null;
  const lull = p.lulls.includes(k);
  const mark: BeatMark = seen || lull || d > ease.goodMs ? 'slip' : d <= ease.perfectMs ? 'perfect' : 'good';
  const marks = seen ? s.marks : s.marks.map((m, i) => (i === k ? mark : m));
  if (mark === 'perfect') return { ...s, marks, perfects: s.perfects + 1 };
  if (mark === 'good') return { ...s, marks, goods: s.goods + 1 };
  const slips = s.slips + 1;
  return { ...s, marks, slips, paid: s.paid + (isPaid(slips, ease) ? 1 : 0) };
}

export function settle(_p: HeaveHoPrompt, s: HeaveHoState) {
  const pull = pullOf(s);
  return {
    points: Math.floor((pull * 1000) / MAX_PULL), raw: pull, slips: s.slips,
    line: joinLine(`${s.perfects} perfect`, `${s.goods} good`, s.slips > 0 && slipWords(s.slips)),
  };
}

export const heaveHo: SplashRules<HeaveHoPrompt, HeaveHoState> = {
  id: 'heave-ho', family: 'reflex', windowMs: 20_500, usesExtra: false, ...CARDS['heave-ho'],
  generate, init, step, settle,
  progress: (_p, s) => ({ p: clampInt(Math.floor((s.beat * 100) / (BEATS - 1)), 0, 100), x: pullOf(s) }),
  endsAt: (p, _s, ease) => beatTime(p, BEATS - 1) + ease.goodMs + 1,
  bot: (p, level, random) => {
    const skill = { calm: [30, 40, 10], rolling: [50, 35, 5], choppy: [72, 22, 2] }[level] as [number, number, number];
    const tape: TapeEvent[] = [];
    for (let k = 0; k < BEATS; k++) {
      const at = beatTime(p, k);
      const roll = random.int(0, 99);
      const near = random.int(-40, 40);
      const wide = random.int(EASE.rolling.perfectMs + 10, 130) * (random.chance(0.5) ? 1 : -1);
      if (p.lulls.includes(k)) {
        if (roll < skill[2]) tape.push([at + near, TAP]);
      } else if (roll < skill[0]) tape.push([at + near, TAP]);
      else if (roll < skill[0] + skill[1]) tape.push([at + wide, TAP]);
    }
    return tape;
  },
};
