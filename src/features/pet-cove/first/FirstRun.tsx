// First run (spec 3.11): arrive, meet, one tiny thing, a first paddle. Under a minute, four taps, and every step
// can be skipped. Each step survives a reload: where a person belongs is read from their private doc.
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { Button, Screen, Skeleton } from '@/core/ui';
import { useCove } from '../state';
import { S } from '../strings';
import type { FirstRun as FirstRunState } from '../types';
import { Arrive } from './Arrive';
import { firstRoute } from './firstRun';
import { GiftStep } from './Gift';
import { Meet } from './Meet';
import { Off } from './Off';
import { Tiny } from './Tiny';

/** The step that belongs on screen, or the path to go to instead. */
function place(step: string, { state, paddle }: FirstRunState, role: string): { show: string } | { to: string } {
  const early = state === 'new' || state === 'met' || state === 'tiny-done' || state === 'skipped';
  if (step === 'arrive') return role === 'founder' ? { to: '/first' } : { show: 'arrive' };
  if (step === 'meet') return { show: 'meet' }; // also the way in from an otter without a name
  if (step === 'tiny') return state === 'met' ? { show: 'tiny' } : { to: early ? '/first' : '/' };
  if (step === 'off') return state === 'tiny-done' || state === 'paddling' || (state === 'done' && !paddle) ? { show: 'off' } : { to: early ? '/first' : '/' };
  if (step === 'gift') return role === 'founder' ? { show: 'gift' } : { to: '/' };
  return { to: '' };
}

export default function FirstRun({ step }: { step: string }): ReactNode {
  const nav = useNav();
  const { ready, firstRun, role, step: move } = useCove();
  const spot = ready ? place(step, firstRun, role) : null;
  const to = spot && 'to' in spot ? spot.to : null;
  useEffect(() => {
    if (to === null) return;
    if (to !== '') { nav.go(to, { replace: true }); return; }
    // the bare /first: pick up where they left off
    nav.go(firstRoute(firstRun.state === 'skipped' ? move({ type: 'resume' }) : firstRun, role), { replace: true });
  }, [to, nav, firstRun, role, move]);

  // The paddle-off scene must not restart when its own launch moves the state on.
  const [skipping, setSkipping] = useState(false);
  const canSkip = firstRun.state === 'new' || firstRun.state === 'met' || firstRun.state === 'tiny-done' || firstRun.state === 'skipped';
  const skip = (): void => {
    setSkipping(true);
    move({ type: 'skip' });
    nav.go('/', { replace: true });
  };
  const show = spot && 'show' in spot ? spot.show : null;
  return (
    <Screen title={S.title} tone="cove" padded={false} back={!canSkip}
      actions={canSkip && step !== 'gift' ? <Button size="sm" variant="ghost" onClick={skip}>{S.skip}</Button> : undefined}>
      {!show || skipping ? <div className="p-4" aria-hidden="true"><Skeleton height={320} /></div>
        : show === 'arrive' ? <Arrive />
          : show === 'meet' ? <Meet />
            : show === 'tiny' ? <Tiny />
              : show === 'off' ? <Off /> : <GiftStep />}
    </Screen>
  );
}
