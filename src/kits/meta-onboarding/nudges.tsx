// The one question about nudges, asked from wherever it makes sense (invite, games crate, planks). Either answer
// counts as an answer; which one it was stays between the person and their phone.
import { useState, type ReactElement } from 'react';
import { useMine } from './hooks';
import { useEnv } from './ports';

export function useNudges(moment: 'first-turn' | 'paired' | 'settings'): {
  /** The question is still open and can be asked right here. */
  open: boolean;
  /** This build has nudges, whatever was answered. */
  available: boolean;
  ask(): void;
  decline(): void;
  element: ReactElement | null;
} {
  const push = useEnv().hooks.usePush();
  const { mine, loading, patch } = useMine();
  const [asking, setAsking] = useState(false);
  const ready = push !== null && push !== 'loading';
  const answer = () => { setAsking(false); void patch({ nudgesAnswered: true }); };
  return {
    available: ready,
    open: ready && !loading && !mine.nudgesAnswered && push.state() === 'not-asked',
    ask: () => setAsking(true),
    decline: answer,
    element: ready && asking ? <push.Explainer moment={moment} onDone={answer} /> : null,
  };
}
