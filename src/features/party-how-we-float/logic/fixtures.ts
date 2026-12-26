// Small answers for the unit tests.
import type { Entry, FloatAnswer, LineQuiz, Three } from '../types';

export const pick = (opt: string): FloatAnswer => ({ k: 'pick', opt });
export const typed = (other: string): FloatAnswer => ({ k: 'pick', other });
export const slide = (v: number): FloatAnswer => ({ k: 'slide', v });
export const toss = (opt: 'a' | 'b'): FloatAnswer => ({ k: 'toss', opt });
export const rank = (...top: Three): FloatAnswer => ({ k: 'rank', top });

export type Sheet = Record<string, FloatAnswer | null | [FloatAnswer, string]>;

/** A sealed pack from answers by question id; everything else is skipped. */
export function pack(steps: readonly string[], memberId: string, sheet: Sheet, sealedAt = 1000): Entry[] {
  return steps.map((id, step) => {
    const said = sheet[id] ?? null;
    return Array.isArray(said) ? { step, memberId, answer: said[0], note: said[1], sealedAt } : { step, memberId, answer: said, sealedAt };
  });
}
export const stepsOf = (quiz: LineQuiz): string[] => quiz.questions.filter((q) => !q.retired).map((q) => q.id);
