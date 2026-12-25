// A bank item becomes a dealt question here: options shuffled once, by seed, and never again.
import { rng } from '@/core/gamekit';
import type { TriviaItem } from '../content/types';
import type { OptionIndex, StepItem } from './types';

export function toStep(item: TriviaItem, seed: string): StepItem {
  const opts = rng(`${seed}:${item.id}`).shuffle([item.answer, ...item.distractors]) as StepItem['opts'];
  return {
    id: item.id,
    cat: item.category,
    d: item.difficulty,
    q: item.q,
    opts,
    a: opts.indexOf(item.answer) as OptionIndex,
    explain: item.explain,
    ...(item.topics?.length ? { topics: item.topics } : {}),
    ...(item.numeric ? { num: { value: item.numeric.value, ...(item.numeric.unit ? { unit: item.numeric.unit } : {}) } } : {}),
  };
}

/** The two wrong options that half and half washes away, in ascending order. */
export function halve(item: Pick<StepItem, 'a'>, shuffle: <T>(list: T[]) => T[]): number[] {
  return shuffle([0, 1, 2, 3].filter((i) => i !== item.a)).slice(0, 2).sort((a, b) => a - b);
}

/** Whether a question touches any of these fences (spec 4.9). */
export function touchesFence(item: Pick<StepItem, 'topics'>, fences: ReadonlySet<string>): boolean {
  return (item.topics ?? []).some((topic) => fences.has(topic));
}
