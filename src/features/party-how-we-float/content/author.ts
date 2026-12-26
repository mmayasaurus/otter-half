// Short forms for writing quizzes. Option ids are letters by position: add new options at the end, never reorder.
import type { At, Band, Line, Option, Pattern, PickQuestion, RankQuestion, SlideQuestion, TossQuestion, Try } from '../types';

type Choice = [text: string, at?: At];
const LETTERS = 'abcdef';
const options = (list: Choice[]): Option[] => list.map(([text, at], i) => ({ id: LETTERS[i]!, text, ...(at ? { at } : {}) }));

export interface Author {
  pick(n: number, text: string, label: string, nudge: string, list: Choice[]): PickQuestion;
  rank(n: number, text: string, label: string, nudge: string, list: Choice[]): RankQuestion;
  slide(n: number, text: string, label: string, nudge: string, low: string, high: string, line: string, flip?: true): SlideQuestion;
  toss(n: number, text: string, label: string, nudge: string, a: [string, At], b: [string, At]): TossQuestion;
}

export function author(slug: string): Author {
  const base = (n: number, text: string, label: string, nudge: string) => ({ id: `${slug}.q${String(n).padStart(2, '0')}`, text, label, nudge });
  return {
    pick: (n, text, label, nudge, list) => ({ ...base(n, text, label, nudge), form: 'pick', options: options(list) }),
    rank: (n, text, label, nudge, list) => ({ ...base(n, text, label, nudge), form: 'rank', items: options(list) }),
    slide: (n, text, label, nudge, low, high, line, flip) => ({ ...base(n, text, label, nudge), form: 'slide', low, high, line, ...(flip ? { flip } : {}) }),
    toss: (n, text, label, nudge, a, b) => ({ ...base(n, text, label, nudge), form: 'toss', a: { text: a[0], at: a[1] }, b: { text: b[0], at: b[1] } }),
  };
}

/** Sentences in the order nearLow, nearMid, nearHigh, apart, opposite. */
export function line(id: string, low: string, high: string, texts: [string, string, string, string, string]): Line {
  const [nearLow, nearMid, nearHigh, apart, opposite] = texts;
  return { id, low, high, texts: { nearLow, nearMid, nearHigh, apart, opposite } satisfies Record<Band, string> };
}

type Titled = [title: string, text: string];
export function openers(o: Record<Pattern, Titled>): Record<Pattern, { title: string; text: string }> {
  const of = ([title, text]: Titled) => ({ title, text });
  return { calm: of(o.calm), blend: of(o.blend), stretch: of(o.stretch), poles: of(o.poles) };
}

/** Ideas for a gap on one line, or for anybody (`any`). */
export function tries(slug: string, list: [text: string, line: string][]): Try[] {
  return list.map(([text, l], i) => ({ id: `${slug}.t${i + 1}`, text, when: l === 'any' ? 'any' : { line: l, bands: ['apart', 'opposite'] } }));
}
