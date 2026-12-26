// Number Nibbles (spec 4.4): ten sums, three answers each.
import { rng } from '@/core/gamekit';
import { CARDS } from '../../content/cards';
import { EASE, isPaid } from '../ease';
import { clampInt, joinLine, seconds } from '../judge';
import { TICK } from '../types';
import type { Ease, SplashRules, TapeEvent } from '../types';

export const PICK = 1;
export const SUMS = 10;
export const REVEAL_MS = 500;
const TAIL_MS = 350;
const BASE_MS = 20_000;

export interface Sum { a: number; b: number; op: '+' | '−' | '×'; answer: number; choices: number[] }
export interface NumberNibblesPrompt { sums: Sum[] }
export interface NumberNibblesState {
  /** The sum on the slate; SUMS when all are answered. */
  i: number;
  /** Choices of this sum that sank after a forgiven slip. */
  crossed: number[];
  results: boolean[];
  /** Showing the right answer until this moment. */
  lockUntil: number;
  slips: number;
  answeredAt: number;
}

export function generate(seed: number): NumberNibblesPrompt {
  const r = rng(seed).fork('prompt');
  const sums = Array.from({ length: SUMS }, (_, i): Sum => {
    let a: number;
    let b: number;
    let op: Sum['op'] = '+';
    if (i < 4) {
      a = r.int(2, 9);
      b = r.int(2, 9);
    } else if (i < 7) {
      if (r.chance(0.5)) {
        a = r.int(12, 39);
        b = r.int(3, 9);
      } else {
        op = '−';
        a = r.int(11, 20);
        b = r.int(2, 9);
      }
    } else {
      op = '×';
      a = r.int(3, 9);
      b = r.int(2, 6);
    }
    const answer = op === '+' ? a + b : op === '−' ? a - b : a * b;
    const wrong = r.shuffle([answer + 1, answer - 1, answer + 2, answer - 2, answer + 10, answer - 10]).filter((n) => n >= 1).slice(0, 2);
    return { a, b, op, answer, choices: [answer, ...wrong].sort((x, y) => x - y) };
  });
  return { sums };
}

const init = (): NumberNibblesState => ({ i: 0, crossed: [], results: [], lockUntil: 0, slips: 0, answeredAt: -1 });

const advance = (s: NumberNibblesState, t: number): NumberNibblesState =>
  (s.lockUntil > 0 && t >= s.lockUntil ? { ...s, i: s.i + 1, crossed: [], lockUntil: 0 } : s);

export function step(p: NumberNibblesPrompt, state: NumberNibblesState, ev: TapeEvent, ease: Ease): NumberNibblesState {
  const [t, code, a = -1] = ev;
  const s = advance(state, t);
  if (code === TICK || code !== PICK) return s;
  const sum = p.sums[s.i];
  if (!sum || s.lockUntil > 0 || s.crossed.includes(a) || sum.choices[a] === undefined) return s;
  const last = s.i === SUMS - 1;
  if (sum.choices[a] === sum.answer) {
    return { ...s, i: s.i + 1, crossed: [], results: [...s.results, true], answeredAt: last ? t : -1 };
  }
  const slips = s.slips + 1;
  if (!isPaid(slips, ease)) return { ...s, slips, crossed: [...s.crossed, a] };
  return { ...s, slips, crossed: [...s.crossed, a], results: [...s.results, false], lockUntil: t + REVEAL_MS, answeredAt: last ? t : -1 };
}

export function settle(_p: NumberNibblesPrompt, s: NumberNibblesState) {
  const correct = s.results.filter(Boolean).length;
  const all = s.answeredAt >= 0;
  const bonus = all ? Math.floor((clampInt(Math.floor((BASE_MS - s.answeredAt) / 50), 0, 200) * correct) / SUMS) : 0;
  return {
    points: 80 * correct + bonus, raw: correct, slips: s.slips,
    line: joinLine(`${correct} of ${SUMS}`, all ? seconds(s.answeredAt) : 'tide\'s out'),
  };
}

export const numberNibbles: SplashRules<NumberNibblesPrompt, NumberNibblesState> = {
  id: 'number-nibbles', family: 'mind', windowMs: BASE_MS, usesExtra: true, ...CARDS['number-nibbles'],
  generate, init, step, settle,
  progress: (_p, s) => ({ p: s.results.length * 10 }),
  endsAt: (_p, s) => (s.answeredAt < 0 ? undefined : Math.max(s.lockUntil, s.answeredAt + TAIL_MS, s.i < SUMS ? s.answeredAt + REVEAL_MS : 0)),
  bot: (p, level, random) => {
    const [think, right] = { calm: [2500, 0.75], rolling: [1900, 0.85], choppy: [1300, 0.96] }[level] as [number, number];
    const tape: TapeEvent[] = [];
    let s = init();
    let t = 0;
    while (s.answeredAt < 0 && t < 60_000) {
      t = Math.max(t, s.lockUntil) + random.int(Math.floor(think * 0.75), Math.floor(think * 1.25));
      const at = advance(s, t);
      const sum = p.sums[at.i]!;
      const left = sum.choices.map((_, i) => i).filter((i) => !at.crossed.includes(i));
      const good = sum.choices.indexOf(sum.answer);
      const others = left.filter((i) => i !== good);
      const pick = random.chance(right) || others.length === 0 ? good : random.pick(others);
      tape.push([t, PICK, pick]);
      s = step(p, s, [t, PICK, pick], EASE.rolling);
    }
    return tape;
  },
};
