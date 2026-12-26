// One quiz body, loaded when it is first needed and kept for the visit.
import { useCallback, useEffect, useState } from 'react';
import { loadQuiz } from '../deck';
import type { Quiz } from '../types';

const loaded = new Map<string, Quiz>();
export type QuizState = { status: 'loading' | 'error'; quiz?: undefined; retry: () => void } | { status: 'ready'; quiz: Quiz; retry: () => void };

/** Several at once, for lists. Only the ones that have arrived are in the map. */
export function useQuizzes(ids: readonly string[]): { quizzes: ReadonlyMap<string, Quiz>; failed: boolean; retry: () => void } {
  const key = [...new Set(ids)].sort().join(' ');
  const [state, setState] = useState({ n: 0, failed: false });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const missing = key.split(' ').filter((id) => id && !loaded.has(id));
    if (!missing.length) return undefined;
    let alive = true;
    void Promise.allSettled(missing.map(async (id) => { loaded.set(id, await loadQuiz(id)); })).then((results) => {
      const broken = results.filter((r) => r.status === 'rejected');
      for (const r of broken) console.warn('[party-how-we-float] a quiz did not load', (r as PromiseRejectedResult).reason);
      if (alive) setState((s) => ({ n: s.n + 1, failed: broken.length > 0 }));
    });
    return () => { alive = false; };
  }, [key, attempt]);
  const retry = useCallback(() => { setState((s) => ({ ...s, failed: false })); setAttempt((n) => n + 1); }, []);
  return { quizzes: loaded, failed: state.failed, retry };
}

export function useQuiz(id: string): QuizState {
  const { quizzes, failed, retry } = useQuizzes([id]);
  const quiz = quizzes.get(id);
  return quiz ? { status: 'ready', quiz, retry } : { status: failed ? 'error' : 'loading', retry };
}
