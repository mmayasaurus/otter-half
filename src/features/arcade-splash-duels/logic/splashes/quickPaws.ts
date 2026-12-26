// Quick Paws (spec 4.4): tap when the fish jumps. Five jumps, two leaves that are not fish.
import { rng } from '@/core/gamekit';
import { CARDS } from '../../content/cards';
import { isPaid } from '../ease';
import { clampInt, joinLine } from '../judge';
import { TICK } from '../types';
import type { SplashRules, TapeEvent } from '../types';

export const SHOWN = 1;
export const TAP = 2;
export const JUMPS = 5;
export const UP_MS = 1000;
export const LEAF_MS = 350;
const TOO_FAST_MS = 100;
const ECHO_MS = 400;
const TAIL_MS = 300;

export interface QuickPawsPrompt {
  jumpAt: number[];
  /** `at`: when the leaf flicks up; `jump`: the jump it belongs to. */
  leaves: Array<{ jump: number; at: number }>;
}
export interface QuickPawsState {
  /** When each fish was drawn; -1 = not yet. */
  shown: number[];
  /** Reaction per jump; -1 = not caught. */
  caught: number[];
  dived: boolean[];
  /** Paid slips charged to each jump. */
  paid: number[];
  slips: number;
  lastCatchAt: number;
}

export function generate(seed: number): QuickPawsPrompt {
  const r = rng(seed).fork('prompt');
  const jumpAt = [r.int(1500, 3000)];
  for (let i = 1; i < JUMPS; i++) jumpAt.push(jumpAt[i - 1]! + r.int(2400, 4400));
  const leaves = r.sample([1, 2, 3, 4], 2).sort((a, b) => a - b).map((jump) => ({ jump, at: jumpAt[jump]! - r.int(800, 1400) }));
  return { jumpAt, leaves };
}

const init = (): QuickPawsState => ({
  shown: Array<number>(JUMPS).fill(-1), caught: Array<number>(JUMPS).fill(-1), dived: Array<boolean>(JUMPS).fill(false),
  paid: Array<number>(JUMPS).fill(0), slips: 0, lastCatchAt: -1,
});

const put = <T>(list: readonly T[], i: number, value: T): T[] => list.map((v, k) => (k === i ? value : v));

/** Fish that have been up for a second go under again. */
function advance(s: QuickPawsState, t: number): QuickPawsState {
  let { dived } = s;
  for (let i = 0; i < JUMPS; i++) {
    if (!dived[i] && s.caught[i]! < 0 && s.shown[i]! >= 0 && t >= s.shown[i]! + UP_MS) dived = put(dived, i, true);
  }
  return dived === s.dived ? s : { ...s, dived };
}

export function step(_p: QuickPawsPrompt, state: QuickPawsState, ev: TapeEvent, ease: Parameters<typeof isPaid>[1]): QuickPawsState {
  const [t, code, a = -1] = ev;
  const s = advance(state, t);
  if (code === TICK) return s;
  if (code === SHOWN) return s.shown[a] === -1 ? { ...s, shown: put(s.shown, a, t) } : s;
  if (code !== TAP) return s;
  const open = s.shown.findIndex((at, i) => at >= 0 && t >= at && !s.dived[i] && s.caught[i]! < 0);
  const slipOn = (i: number): QuickPawsState => {
    const slips = s.slips + 1;
    return { ...s, slips, paid: isPaid(slips, ease) ? put(s.paid, i, s.paid[i]! + 1) : s.paid };
  };
  if (open >= 0) {
    const d = t - s.shown[open]!;
    return d < TOO_FAST_MS ? slipOn(open) : { ...s, caught: put(s.caught, open, d), lastCatchAt: t };
  }
  if (s.lastCatchAt >= 0 && t - s.lastCatchAt <= ECHO_MS) return s;
  const next = s.caught.findIndex((c, i) => c < 0 && !s.dived[i]);
  return next < 0 ? s : slipOn(next);
}

export function settle(_p: QuickPawsPrompt, s: QuickPawsState, ease: { slipMs: number }) {
  let sum = 0;
  for (let i = 0; i < JUMPS; i++) sum += s.caught[i]! >= 0 ? Math.min(UP_MS, s.caught[i]! + ease.slipMs * s.paid[i]!) : UP_MS;
  const avg = Math.floor(sum / JUMPS);
  return {
    points: clampInt(Math.floor(((1000 - avg) * 5) / 4), 0, 1000), raw: avg, slips: s.slips,
    line: joinLine(`avg ${avg} ms`, s.slips > 0 && `${s.slips} false ${s.slips === 1 ? 'start' : 'starts'}`),
  };
}

export const quickPaws: SplashRules<QuickPawsPrompt, QuickPawsState> = {
  id: 'quick-paws', family: 'reflex', windowMs: 22_000, usesExtra: false, ...CARDS['quick-paws'],
  generate, init, step, settle,
  progress: (_p, s) => ({ p: 20 * s.caught.filter((c, i) => c >= 0 || s.dived[i]).length }),
  endsAt: (_p, s) => {
    const last = JUMPS - 1;
    if (s.caught[last]! >= 0) return s.shown[last]! + s.caught[last]! + TAIL_MS;
    return s.dived[last] ? s.shown[last]! + UP_MS + TAIL_MS : undefined;
  },
  bot: (p, level, random) => {
    const skill = {
      calm: { miss: 0.06, from: 480, to: 640, early: 0.08 },
      rolling: { miss: 0.03, from: 360, to: 480, early: 0.04 },
      choppy: { miss: 0.01, from: 270, to: 360, early: 0.02 },
    }[level];
    const tape: TapeEvent[] = [];
    for (let i = 0; i < JUMPS; i++) {
      const at = p.jumpAt[i]!;
      const early = random.chance(skill.early);
      const ahead = random.int(300, 900);
      const miss = random.chance(skill.miss);
      const reaction = random.int(skill.from, skill.to);
      if (early) tape.push([at - ahead, TAP]);
      tape.push([at, SHOWN, i]);
      if (!miss) tape.push([at + reaction, TAP]);
    }
    return tape;
  },
};
