// A short list of timed steps that always finishes: if the component goes away half-way, the steps marked
// `always` still run, so nothing a feature waits for is lost.
import { useCallback, useEffect, useRef } from 'react';

export interface Step { at: number; run: () => void; always?: boolean }

export function useTimeline(): (steps: Step[]) => void {
  const pending = useRef(new Map<Step, ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const steps = pending.current;
    return () => {
      const left = [...steps].sort(([a], [b]) => a.at - b.at);
      steps.clear();
      for (const [step, timer] of left) {
        clearTimeout(timer);
        if (step.always) step.run();
      }
    };
  }, []);
  return useCallback((steps: Step[]) => {
    for (const step of steps) {
      if (step.at <= 0) {
        step.run();
        continue;
      }
      pending.current.set(step, setTimeout(() => {
        pending.current.delete(step);
        step.run();
      }, step.at));
    }
  }, []);
}
