// Step 3: a dive, a splash, and off round the point. The ring stays to keep their place.
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Button, Stack, cx, toast } from '@/core/ui';
import { useWhereabouts } from '@/kits/pet-cove-kit';
import { Otter } from '@/kits/pet-otter-kit';
import { launchPaddle } from '../paddle';
import { Ring } from '../scene/props';
import { Water, useSceneBox } from '../scene/Scene';
import { useScene } from '../scene/useScene';
import { useCove } from '../state';
import { S } from '../strings';
import { canLeaveWelcome } from './firstRun';

type Beat = 'ready' | 'dive' | 'away' | 'gone';

export function Off(): ReactNode {
  const nav = useNav();
  const reduced = useReducedMotion();
  const { me, myName, cove, firstRun, step } = useCove();
  const where = useWhereabouts(me.id);
  const { backdrop } = useScene();
  const box = useSceneBox();
  const [arrivedBefore] = useState(() => firstRun.state !== 'tiny-done');
  const [beat, setBeat] = useState<Beat>(arrivedBefore ? 'gone' : 'ready');
  const [busyOut] = useState(() => where.state === 'voyage' && firstRun.state !== 'paddling');
  const started = useRef(false);

  useEffect(() => {
    if (arrivedBefore || started.current) return;
    started.current = true;
    launchPaddle(me.id, where, step).catch((error: unknown) => {
      console.warn('[pet-cove] the first paddle did not leave', error);
      toast(S.kitError);
      step({ type: 'skip' }); // the Float then offers the rest of first run on a card
      nav.go('/', { replace: true });
    });
  }, [arrivedBefore, me.id, where, step, nav]);

  useEffect(() => {
    if (arrivedBefore || busyOut) return;
    const at = (ms: number, b: Beat, sound = false): ReturnType<typeof setTimeout> => setTimeout(() => { if (sound) sfx.play('splash'); setBeat(b); }, ms);
    const timers = reduced ? [at(700, 'gone', true)] : [at(900, 'dive', true), at(1300, 'away'), at(2900, 'gone')];
    return () => timers.forEach(clearTimeout);
  }, [arrivedBefore, busyOut, reduced]);

  // The Float takes this step's place in the history, so that going back from the gift step lands there.
  const toGift = (): void => {
    nav.go('/', { replace: true });
    nav.go('/first/gift');
  };
  const gone = beat === 'gone';
  const leaving = firstRun.state === 'tiny-done'; // for a moment, until the launch is on record
  const travel = { '--pc-off': `${Math.round(box.width * 1.2)}px` } as CSSProperties;
  return (
    <>
      <div ref={box.ref} className="relative w-full overflow-hidden" style={{ height: box.height }} data-beat={beat}>
        <Water backdrop={backdrop} width={box.width} height={box.height} />
        {(beat === 'away' || gone) && !busyOut && (
          <div className={cx('absolute top-[62%] left-1/2 -translate-x-1/2 -translate-y-1/2', reduced && 'pc-fade')}><Ring size={132} color={me.color} seed={me.id} /></div>
        )}
        {!gone && (
          <div className="absolute top-[58%] left-1/2 -translate-x-1/2 -translate-y-1/2">
            <div className={cx('relative', beat === 'away' && 'pc-off')} style={travel}>
              {beat === 'away' && (
                <svg className="absolute top-[58%] right-[62%]" width={150} height={64} viewBox="0 0 150 64" aria-hidden="true">
                  <path d="M148 32Q90 26 6 4M148 34Q90 40 6 60M140 33Q100 32 50 26M140 34Q100 37 50 42" fill="none" stroke="#fff" strokeWidth={4} strokeLinecap="round" opacity={0.7} />
                </svg>
              )}
              <Otter memberId={me.id} pose={beat === 'dive' ? 'dive' : beat === 'away' ? 'slide' : 'float'} face="delighted" size={160} label="" />
            </div>
          </div>
        )}
      </div>
      <Stack gap={4} className="relative z-10 -mt-5 rounded-t-[1.75rem] bg-bg px-5 pt-7 pb-10 text-center">
        <h2 className="m-0 text-2xl leading-snug">{busyOut ? S.offBusy(myName) : S.offLead(myName)}</h2>
        {!busyOut && <p role="status" className="m-0 text-balance text-ink-2">{S.offLine}</p>}
        <Button block size="lg" disabled={leaving} onClick={() => nav.go('/', { replace: true })}>{S.offLook}</Button>
        {canLeaveWelcome(cove, me.id) && !cove?.welcome && (
          <Button block variant="secondary" icon="🌿" disabled={leaving} onClick={toGift}>{S.cardGift}</Button>
        )}
      </Stack>
    </>
  );
}
