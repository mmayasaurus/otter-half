// Shell Count (spec 4.4): shells for a blink, then a wave, then "how many?".
import { rng } from '@/core/gamekit';
import { CARDS } from '../../content/cards';
import { EASE, isPaid } from '../ease';
import { joinLine } from '../judge';
import { TICK } from '../types';
import type { Ease, SplashRules, TapeEvent } from '../types';

export const PICK = 1;
export const PEEKS = 5;
export const COLS = 6;
export const ROWS = 5;
export const RIPPLE_MS = 500;
export const ANSWER_MS = 2500;
export const REVEAL_MS = 500;

/** `x`, `y`: per mille of the field, the centre of the item. */
export interface Item { kind: 'shell' | 'pebble'; x: number; y: number; turn: number }
export interface Peek { n: number; items: Item[]; choices: number[] }
export interface ShellCountPrompt { peeks: Peek[] }
export interface ShellCountState {
  /** The current peek; PEEKS when all are over. */
  i: number;
  /** When its ripples began. */
  start: number;
  crossed: number[];
  /** The peek is over and the shells are shown again since `endedAt`. `pick` is -1 for a timeout. */
  endedAt: number;
  pick: number;
  right: number;
  points: number;
  slips: number;
  results: boolean[];
}

const CELL_X = 1000 / COLS;
const CELL_Y = 1000 / ROWS;

export function generate(seed: number): ShellCountPrompt {
  const r = rng(seed).fork('prompt');
  const peeks = Array.from({ length: PEEKS }, (_, i): Peek => {
    const n = r.int(4 + i, 7 + i);
    const pebbles = i >= 2 ? r.int(2, 4) : 0;
    const cells = r.shuffle(Array.from({ length: COLS * ROWS }, (_v, c) => c)).slice(0, n + pebbles);
    const items = cells.map((cell, k): Item => ({
      kind: k < n ? 'shell' : 'pebble',
      x: Math.floor(((cell % COLS) + 0.5) * CELL_X) + r.int(-20, 20),
      y: Math.floor((Math.floor(cell / COLS) + 0.5) * CELL_Y) + r.int(-24, 24),
      turn: r.int(-40, 40),
    }));
    const choices = [n, ...r.shuffle([n - 2, n - 1, n + 1, n + 2]).slice(0, 2)].sort((a, b) => a - b);
    return { n, items, choices };
  });
  return { peeks };
}

export const flashMs = (ease: Ease): number => Math.floor((1000 * ease.showPct) / 100);
/** When the wave has covered the shells and the answers wake up. */
export const coverAt = (start: number, ease: Ease): number => start + RIPPLE_MS + flashMs(ease);

export type PeekPhase = 'ripples' | 'shells' | 'answer' | 'reveal' | 'over';
export function phaseAt(s: ShellCountState, t: number, ease: Ease): PeekPhase {
  if (s.i >= PEEKS) return 'over';
  if (s.endedAt >= 0) return 'reveal';
  if (t < s.start + RIPPLE_MS) return 'ripples';
  return t < coverAt(s.start, ease) ? 'shells' : 'answer';
}

const init = (): ShellCountState => ({ i: 0, start: 0, crossed: [], endedAt: -1, pick: -1, right: 0, points: 0, slips: 0, results: [] });

const end = (s: ShellCountState, at: number, pick: number, points: number): ShellCountState => ({
  ...s, endedAt: at, pick, points: s.points + points, right: s.right + (points > 0 ? 1 : 0), results: [...s.results, points > 0],
});

function advance(state: ShellCountState, t: number, ease: Ease): ShellCountState {
  let s = state;
  while (s.i < PEEKS) {
    if (s.endedAt < 0) {
      const out = coverAt(s.start, ease) + ANSWER_MS;
      if (t < out) break;
      s = end(s, out, -1, 0);
    } else {
      const next = s.endedAt + REVEAL_MS;
      if (t < next) break;
      s = { ...s, i: s.i + 1, start: next, crossed: [], endedAt: -1, pick: -1 };
    }
  }
  return s;
}

export function step(p: ShellCountPrompt, state: ShellCountState, ev: TapeEvent, ease: Ease): ShellCountState {
  const [t, code, a = -1] = ev;
  const s = advance(state, t, ease);
  if (code === TICK || code !== PICK || phaseAt(s, t, ease) !== 'answer') return s;
  const peek = p.peeks[s.i]!;
  if (peek.choices[a] === undefined || s.crossed.includes(a)) return s;
  if (peek.choices[a] === peek.n) {
    const answerMs = t - coverAt(s.start, ease);
    return end(s, t, a, 160 + Math.floor(((ANSWER_MS - answerMs) * 40) / ANSWER_MS));
  }
  const slips = s.slips + 1;
  return isPaid(slips, ease) ? { ...end(s, t, a, 0), slips } : { ...s, slips, crossed: [...s.crossed, a] };
}

export function settle(_p: ShellCountPrompt, s: ShellCountState) {
  return { points: s.points, raw: s.right, slips: s.slips, line: joinLine(`${s.right} of ${PEEKS}`) };
}

export const shellCount: SplashRules<ShellCountPrompt, ShellCountState> = {
  id: 'shell-count', family: 'mind', windowMs: 24_500, usesExtra: false, ...CARDS['shell-count'],
  generate, init, step, settle,
  progress: (_p, s) => ({ p: s.results.length * 20 }),
  endsAt: (_p, s) => (s.i >= PEEKS ? s.start : undefined),
  bot: (p, level, random) => {
    const [think, right] = { calm: [1500, 0.55], rolling: [1100, 0.7], choppy: [750, 0.9] }[level] as [number, number];
    const ease = EASE.rolling;
    const tape: TapeEvent[] = [];
    let s = init();
    for (let i = 0; i < PEEKS; i++) {
      const peek = p.peeks[i]!;
      let t = coverAt(s.start, ease);
      while (s.i === i && s.endedAt < 0) {
        t += random.int(Math.floor(think * 0.75), Math.floor(think * 1.25));
        const left = peek.choices.map((_, c) => c).filter((c) => !s.crossed.includes(c));
        const good = peek.choices.indexOf(peek.n);
        const others = left.filter((c) => c !== good);
        const pick = random.chance(right) || others.length === 0 ? good : random.pick(others);
        if (t < coverAt(s.start, ease) + ANSWER_MS) tape.push([t, PICK, pick]);
        s = step(p, s, [t, PICK, pick], ease);
      }
      if (s.i === i) s = advance(s, s.endedAt + REVEAL_MS, ease);
    }
    return tape;
  },
};
