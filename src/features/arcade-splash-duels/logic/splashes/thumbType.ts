// Thumb Type (spec 4.4): five short words on our own keyboard.
import { rng } from '@/core/gamekit';
import { CARDS } from '../../content/cards';
import { WORDS } from '../../content/words';
import { EASE, isPaid } from '../ease';
import { clampInt, joinLine, seconds, slipWords } from '../judge';
import { TICK } from '../types';
import type { Ease, SplashRules, TapeEvent } from '../types';

export const KEY = 1;
export const KEY_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'] as const;
const BASE_MS = 20_000;
const FULL_MS = 14_000;
const TAIL_MS = 450;

export interface ThumbTypePrompt { words: string[] }
export interface ThumbTypeState {
  /** The word on the sign; words.length when all are typed. */
  word: number;
  /** Letters of it that are in. */
  at: number;
  typed: number;
  slips: number;
  lockUntil: number;
  /** The last wrong letter, for the shake; cleared by the next right one. */
  wrong: number;
  doneAt: number;
}

export const letterCode = (letter: string): number => letter.charCodeAt(0) - 97;
export const codeLetter = (code: number): string => String.fromCharCode(97 + code);

export function generate(seed: number): ThumbTypePrompt {
  const r = rng(seed).fork('prompt');
  const lengths = [r.chance(0.5) ? 3 : 4, 4, 5, 5, 6] as const;
  const words: string[] = [];
  for (const length of lengths) words.push(r.pick(WORDS[length].filter((w) => !words.includes(w))));
  return { words };
}

const init = (): ThumbTypeState => ({ word: 0, at: 0, typed: 0, slips: 0, lockUntil: 0, wrong: -1, doneAt: -1 });

export function step(p: ThumbTypePrompt, state: ThumbTypeState, ev: TapeEvent, ease: Ease): ThumbTypeState {
  const [t, code, a = -1] = ev;
  const s = state.lockUntil > 0 && t >= state.lockUntil ? { ...state, lockUntil: 0, wrong: -1 } : state;
  const word = p.words[s.word];
  if (code === TICK || code !== KEY || word === undefined || s.lockUntil > 0) return s;
  if (letterCode(word[s.at]!) !== a) {
    const slips = s.slips + 1;
    return { ...s, slips, wrong: a, lockUntil: isPaid(slips, ease) ? t + ease.slipMs : 0 };
  }
  const full = s.at + 1 === word.length;
  const next = { ...s, typed: s.typed + 1, wrong: -1, at: full ? 0 : s.at + 1, word: full ? s.word + 1 : s.word };
  return next.word === p.words.length ? { ...next, doneAt: t } : next;
}

const lettersOf = (p: ThumbTypePrompt): number => p.words.reduce((n, w) => n + w.length, 0);

export function settle(p: ThumbTypePrompt, s: ThumbTypeState) {
  const speed = s.doneAt < 0 ? 0 : clampInt(Math.floor(((BASE_MS - s.doneAt) * 500) / FULL_MS), 0, 500);
  return {
    points: Math.floor((s.typed * 500) / lettersOf(p)) + speed, raw: s.typed, slips: s.slips,
    line: joinLine(
      `${s.word} ${s.word === 1 ? 'word' : 'words'}`, s.doneAt < 0 ? 'tide\'s out' : seconds(s.doneAt), s.slips > 0 && slipWords(s.slips),
    ),
  };
}

/** Keys that touch a key on the same row or the row beside it. */
export function neighbourKeys(letter: string): string[] {
  const row = KEY_ROWS.findIndex((keys) => keys.includes(letter));
  if (row < 0) return [];
  const x = KEY_ROWS[row]!.indexOf(letter) + (10 - KEY_ROWS[row]!.length) / 2;
  return KEY_ROWS.flatMap((keys, r) => [...keys].filter((k, i) =>
    k !== letter && Math.abs(r - row) <= 1 && Math.abs(i + (10 - keys.length) / 2 - x) <= (r === row ? 1 : 0.75)));
}

export const thumbType: SplashRules<ThumbTypePrompt, ThumbTypeState> = {
  id: 'thumb-type', family: 'fingers', windowMs: BASE_MS, usesExtra: true, ...CARDS['thumb-type'],
  generate, init, step, settle,
  progress: (p, s) => ({ p: Math.floor((s.typed * 100) / lettersOf(p)) }),
  endsAt: (_p, s) => (s.doneAt < 0 ? undefined : s.doneAt + TAIL_MS),
  bot: (p, level, random) => {
    const [pace, slip] = { calm: [760, 0.06], rolling: [560, 0.04], choppy: [400, 0.02] }[level] as [number, number];
    const tape: TapeEvent[] = [];
    let t = 0;
    let slips = 0;
    for (const letter of p.words.join('')) {
      t += random.int(Math.floor(pace * 0.75), Math.floor(pace * 1.25));
      if (random.chance(slip)) {
        slips += 1;
        const wrongAt = t - 150;
        tape.push([wrongAt, KEY, letterCode(random.pick(neighbourKeys(letter)))]);
        if (isPaid(slips, EASE.rolling)) t = Math.max(t, wrongAt + EASE.rolling.slipMs);
      }
      tape.push([t, KEY, letterCode(letter)]);
    }
    return tape;
  },
};
