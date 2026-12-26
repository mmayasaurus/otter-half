// The clock of the reveal: which moment is on screen, and what comes next. Pure tables plus one small hook.
import { useCallback, useEffect, useRef, useState } from 'react';
import { REVEAL } from '../config';

export type RevealStage = 'shut' | 'lead' | '3' | '2' | '1' | 'parting' | 'open' | 'verdict';

const NEXT: Partial<Record<RevealStage, { after: number; to: RevealStage }>> = {
  lead: { after: REVEAL.lead, to: '3' },
  '3': { after: REVEAL.count, to: '2' },
  '2': { after: REVEAL.count, to: '1' },
  '1': { after: REVEAL.count, to: 'parting' },
  parting: { after: REVEAL.curtain, to: 'open' },
  open: { after: REVEAL.verdict, to: 'verdict' },
};

export function nextStage(stage: RevealStage, quick: boolean): { after: number; to: RevealStage } | null {
  if (stage === 'open' && quick) return { after: REVEAL.fade, to: 'verdict' };
  return NEXT[stage] ?? null;
}

export const isCovered = (stage: RevealStage): boolean => stage !== 'parting' && stage !== 'open' && stage !== 'verdict';

export interface RevealClock {
  stage: RevealStage;
  /** Whether this run goes without curtain and countdown. */
  quick: boolean;
  /** Whether a tap jumped over the curtain in this run. */
  skipped: boolean;
  /** Counts replays, so effects can tell one run from the next. */
  run: number;
  skip(): void;
  replay(): void;
}

export function useRevealClock({ ready, quick, onStage }: { ready: boolean; quick: boolean; onStage: (stage: RevealStage, quick: boolean, run: number) => void }): RevealClock {
  const first = (q: boolean): RevealStage => (q ? 'open' : 'lead');
  const [state, setState] = useState(() => ({ stage: ready ? first(quick) : ('shut' as RevealStage), quick, run: 0, skipped: false }));
  const announce = useRef(onStage);
  const announced = useRef('');
  useEffect(() => {
    announce.current = onStage;
  });

  if (ready && state.stage === 'shut') setState({ ...state, stage: first(quick), quick });

  const { stage, run } = state;
  useEffect(() => {
    const id = `${run}:${stage}`;
    if (announced.current !== id) {
      announced.current = id;
      announce.current(stage, state.quick, run);
    }
    const next = nextStage(stage, state.quick);
    if (!next) return;
    const timer = setTimeout(() => setState((s) => (s.stage === stage && s.run === run ? { ...s, stage: next.to } : s)), next.after);
    return () => clearTimeout(timer);
  }, [stage, run, state.quick]);

  const skip = useCallback(() => setState((s) => (s.stage === 'shut' || s.stage === 'verdict' ? s : { ...s, stage: 'open', skipped: true })), []);
  // Asking to watch it again means the whole thing, also when the countdown is normally skipped.
  const replay = useCallback(() => setState((s) => ({ stage: 'lead', quick: false, run: s.run + 1, skipped: false })), []);
  return { stage, quick: state.quick, skipped: state.skipped, run, skip, replay };
}

/**
 * Whether Done may appear. After a skip it waits until no finger has come down for a moment: somebody tapping quickly at
 * the curtain would otherwise press it, unseen, and close results they have not read. `touch` reports such a tap.
 */
export function useSettled(finished: boolean, skipped: boolean): { settled: boolean; touch: () => void } {
  const [still, setStill] = useState(false);
  const [taps, setTaps] = useState(0);
  const waiting = finished && skipped;
  if (!waiting && still) setStill(false);
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => setStill(true), REVEAL.settle);
    return () => clearTimeout(timer);
  }, [waiting, taps]);
  const touch = useCallback(() => setTaps((n) => n + 1), []);
  return { settled: finished && (!skipped || still), touch };
}
