// Tide Order (spec 4.4): twelve bubbles up, twelve bubbles down.
import { rng } from '@/core/gamekit';
import { CARDS } from '../../content/cards';
import { EASE, isPaid } from '../ease';
import { clampInt, joinLine, seconds, slipWords } from '../judge';
import { TICK } from '../types';
import type { Ease, SplashRules, TapeEvent } from '../types';

export const POP = 1;
export const PER_BOARD = 12;
export const BUBBLES = 2 * PER_BOARD;
export const FIELD = { w: 1000, h: 1200 } as const;
export const RADIUS = 90;
export const GAP_MS = 400;
const REACH = 1.15;
const COLS = 4;
const ROWS = 5;
const BASE_MS = 20_000;
const FULL_MS = 12_000;
const TAIL_MS = 350;

/** `label` 1..12; `x`, `y` in units of FIELD. */
export interface Bubble { label: number; x: number; y: number }
export interface TideOrderPrompt { boards: [Bubble[], Bubble[]] }
export interface TideOrderState {
  board: 0 | 1;
  /** Popped on this board. */
  popped: number;
  total: number;
  slips: number;
  lockUntil: number;
  /** The label that wobbles after a slip; 0 = none. */
  wrong: number;
  /** The ebb board is there from this moment. */
  opensAt: number;
  doneAt: number;
}

export function generate(seed: number): TideOrderPrompt {
  const r = rng(seed).fork('prompt');
  const board = (): Bubble[] => r.shuffle(Array.from({ length: COLS * ROWS }, (_, c) => c)).slice(0, PER_BOARD).map((cell, i) => ({
    label: i + 1,
    x: (cell % COLS) * 250 + 125 + r.int(-25, 25),
    y: Math.floor(cell / COLS) * 240 + 120 + r.int(-25, 25),
  }));
  return { boards: [board(), board()] };
}

const init = (): TideOrderState => ({ board: 0, popped: 0, total: 0, slips: 0, lockUntil: 0, wrong: 0, opensAt: 0, doneAt: -1 });

/** The label that is due: 1 up to 12 on the flood, 12 down to 1 on the ebb. 0 when the board is clear. */
export const dueLabel = (s: TideOrderState): number => (s.popped >= PER_BOARD ? 0 : s.board === 0 ? s.popped + 1 : PER_BOARD - s.popped);
export const isPopped = (s: TideOrderState, label: number): boolean => (s.board === 0 ? label <= s.popped : label > PER_BOARD - s.popped);

export function step(_p: TideOrderPrompt, state: TideOrderState, ev: TapeEvent, ease: Ease): TideOrderState {
  const [t, code, label = 0] = ev;
  let s = state;
  if (s.lockUntil > 0 && t >= s.lockUntil) s = { ...s, lockUntil: 0, wrong: 0 };
  if (s.board === 0 && s.popped === PER_BOARD && t >= s.opensAt) s = { ...s, board: 1, popped: 0 };
  if (code === TICK || code !== POP || s.lockUntil > 0) return s;
  const due = dueLabel(s);
  if (due === 0 || label < 1 || label > PER_BOARD || isPopped(s, label)) return s;
  if (label !== due) {
    const slips = s.slips + 1;
    return { ...s, slips, wrong: label, lockUntil: isPaid(slips, ease) ? t + ease.slipMs : 0 };
  }
  const popped = s.popped + 1;
  const clear = popped === PER_BOARD;
  return {
    ...s, popped, total: s.total + 1, wrong: 0,
    opensAt: clear && s.board === 0 ? t + GAP_MS : s.opensAt, doneAt: clear && s.board === 1 ? t : -1,
  };
}

export function settle(_p: TideOrderPrompt, s: TideOrderState) {
  const speed = s.doneAt < 0 ? 0 : clampInt(Math.floor(((BASE_MS - s.doneAt) * 500) / FULL_MS), 0, 500);
  return {
    points: Math.floor((s.total * 500) / BUBBLES) + speed, raw: s.total, slips: s.slips,
    line: joinLine(
      `${s.total} ${s.total === 1 ? 'bubble' : 'bubbles'}`, s.doneAt < 0 ? 'tide\'s out' : seconds(s.doneAt), s.slips > 0 && slipWords(s.slips),
    ),
  };
}

/** The bubble under a touch, in FIELD units: the nearest centre within reach, or nothing on open water. */
export function hitBubble(bubbles: readonly Bubble[], x: number, y: number): Bubble | null {
  let best: Bubble | null = null;
  let bestD = (RADIUS * REACH) ** 2;
  for (const b of bubbles) {
    const d = (b.x - x) ** 2 + (b.y - y) ** 2;
    if (d <= bestD) {
      best = b;
      bestD = d;
    }
  }
  return best;
}

export const tideOrder: SplashRules<TideOrderPrompt, TideOrderState> = {
  id: 'tide-order', family: 'fingers', windowMs: BASE_MS, usesExtra: true, ...CARDS['tide-order'],
  generate, init, step, settle,
  progress: (_p, s) => ({ p: Math.floor((s.total * 100) / BUBBLES) }),
  endsAt: (_p, s) => (s.doneAt < 0 ? undefined : s.doneAt + TAIL_MS),
  bot: (_p, level, random) => {
    const [pace, slip] = { calm: [760, 0.05], rolling: [580, 0.03], choppy: [430, 0.01] }[level] as [number, number];
    const tape: TapeEvent[] = [];
    let s = init();
    let t = 0;
    while (s.doneAt < 0) {
      t += random.int(Math.floor(pace * 0.75), Math.floor(pace * 1.25));
      if (s.popped === PER_BOARD) t = Math.max(t, s.opensAt);
      s = step(_p, s, [t, TICK], EASE.rolling);
      const due = dueLabel(s);
      const others = Array.from({ length: PER_BOARD }, (_, i) => i + 1).filter((l) => l !== due && !isPopped(s, l));
      if (random.chance(slip) && others.length > 0) {
        const wrong = random.pick(others);
        tape.push([t, POP, wrong]);
        s = step(_p, s, [t, POP, wrong], EASE.rolling);
        t = Math.max(t + 150, s.lockUntil);
      }
      tape.push([t, POP, due]);
      s = step(_p, s, [t, POP, due], EASE.rolling);
    }
    return tape;
  },
};
