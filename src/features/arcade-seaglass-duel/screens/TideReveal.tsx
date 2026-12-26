// Opening a settled challenge together, then both biggest splashes (spec 3.7).
import { useEffect, useState, type ReactNode } from 'react';
import { Button, Screen } from '@/core/ui';
import { ChallengeReveal, useChallenge, type ChallengeView } from '@/kits/arcade-kit';
import { tide } from '../content';
import { BothSplashes } from '../ui/SplashPanels';

/** The kit's opening (swim, shells, scores, knot) gets the stage to itself first. */
const OPENING_MS = 4200;

/** True once both scores have been opened on this phone and the ceremony has had its time. */
export function useOpened(view: ChallengeView | undefined): boolean {
  const open = view?.status === 'revealed' && view.seen;
  const [before] = useState(open);
  const [ready, setReady] = useState(open);
  useEffect(() => {
    if (!open || ready) return undefined;
    const timer = setTimeout(() => setReady(true), before ? 0 : OPENING_MS);
    return () => clearTimeout(timer);
  }, [open, ready, before]);
  return Boolean(open && ready);
}

/** Under the results of a dip that belonged to a challenge: nothing of the partner's until it is open. */
export function ResultSplashes({ challengeId, fallback }: { challengeId: string; fallback: ReactNode }) {
  const view = useChallenge(challengeId);
  const opened = useOpened(view);
  if (view?.status === 'revealed') return opened ? <BothSplashes view={view} autoPlay /> : null;
  return fallback;
}

export function TideReveal({ view, onBack, onFresh }: { view: ChallengeView; onBack: () => void; onFresh: () => void }) {
  const opened = useOpened(view);
  const [autoPlay] = useState(!view.seen);
  return (
    <Screen
      title={tide.title} back={onBack} tone="play"
      footer={(
        <div className="flex gap-2">
          <Button variant="secondary" onClick={onBack}>{tide.back}</Button>
          <Button className="flex-1" onClick={onFresh}>{tide.fresh}</Button>
        </div>
      )}
    >
      <div className="flex flex-col gap-4 pt-4" data-testid="tot-reveal">
        <ChallengeReveal view={view} onDone={onBack} />
        {opened && <BothSplashes view={view} autoPlay={autoPlay} />}
      </div>
    </Screen>
  );
}
