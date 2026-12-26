// From answers to spots, bands and the opener's pattern (spec 4.3 and 4.4). Pure.
import type { Band, FloatAnswer, Line, LineId, LineQuiz, Pattern, Question } from '../types';

const RANK_WEIGHTS = [3, 2, 1] as const;
export const MIN_CONTRIBUTIONS = 2;
export const NEAR = 20;
export const FAR = 50;

/** What one answer says about one line, 0..100, or null when it says nothing. */
export function contribution(q: Question, answer: FloatAnswer | null | undefined, line: LineId): number | null {
  if (!answer) return null;
  switch (q.form) {
    case 'pick':
      return answer.k === 'pick' && 'opt' in answer ? q.options.find((o) => o.id === answer.opt)?.at?.[line] ?? null : null;
    case 'slide':
      if (answer.k !== 'slide' || q.line !== line) return null;
      return q.flip ? 100 - answer.v : answer.v;
    case 'rank': {
      if (answer.k !== 'rank') return null;
      let sum = 0;
      let weights = 0;
      answer.top.forEach((id, i) => {
        const at = q.items.find((o) => o.id === id)?.at?.[line];
        if (at === undefined) return;
        sum += at * RANK_WEIGHTS[i]!;
        weights += RANK_WEIGHTS[i]!;
      });
      return weights ? sum / weights : null;
    }
    case 'toss':
      return answer.k === 'toss' ? q[answer.opt].at[line] ?? null : null;
  }
}

export type AnswerOf = (questionId: string) => FloatAnswer | null | undefined;

/** A person's spot on a line, or null with fewer than two contributions. */
export function spotOf(questions: readonly Question[], line: LineId, answerOf: AnswerOf): number | null {
  const said = questions.map((q) => contribution(q, answerOf(q.id), line)).filter((v): v is number => v !== null);
  if (said.length < MIN_CONTRIBUTIONS) return null;
  return Math.floor(said.reduce((a, b) => a + b, 0) / said.length + 0.5);
}

export function bandOf(a: number, b: number): Band {
  const d = Math.abs(a - b);
  if (d >= FAR) return 'opposite';
  if (d > NEAR) return 'apart';
  const m = (a + b) / 2;
  return m < 40 ? 'nearLow' : m > 60 ? 'nearHigh' : 'nearMid';
}

export function patternOf(bands: readonly Band[]): Pattern | 'light' {
  if (!bands.length) return 'light';
  if (bands.filter((b) => b === 'opposite').length >= 2) return 'poles';
  const near = bands.filter((b) => b.startsWith('near')).length;
  if (near === bands.length) return 'calm';
  return near === 0 ? 'stretch' : 'blend';
}

const LIGHT = { title: 'A light dip', text: "You both kept this one loose. Here's what washed up." };

export type Places = Record<LineId, Record<string, number>>;

export interface PlacedLine { line: Line; band: Band | null; spots: Record<string, number> | null }

/** Every line of the quiz with both spots and its band; null where either person has no spot. */
export function placedLines(quiz: LineQuiz, places: Places, a: string, b: string): PlacedLine[] {
  return quiz.lines.map((line) => {
    const spots = places[line.id];
    const x = spots?.[a];
    const y = spots?.[b];
    if (!spots || x === undefined || y === undefined) return { line, band: null, spots: null };
    return { line, band: bandOf(x, y), spots };
  });
}

export function openerOf(quiz: LineQuiz, lines: readonly PlacedLine[]): { title: string; text: string } {
  const pattern = patternOf(lines.map((l) => l.band).filter((b): b is Band => b !== null));
  return pattern === 'light' ? LIGHT : quiz.openers[pattern];
}

export const UNPLACED = "Not enough to place this one, and that's fine.";

/** The bundled sentence for a line, with the names of whoever sits nearer each end. */
export function lineText(p: PlacedLine, a: { id: string; name: string }, b: { id: string; name: string }): string {
  if (!p.band || !p.spots) return UNPLACED;
  const [low, high] = p.spots[a.id]! <= p.spots[b.id]! ? [a, b] : [b, a];
  const names: Record<string, string> = { low: low.name, high: high.name };
  return p.line.texts[p.band].replace(/\{(low|high)\}/g, (_, end: string) => names[end]!);
}
