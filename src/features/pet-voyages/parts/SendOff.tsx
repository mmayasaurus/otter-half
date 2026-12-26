// About two seconds of leaving: a wave, a wobble, and off to the right.
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { playOtterCall } from '@/kits/pet-otter-kit';
import { PlaceArt } from './PlaceArt';
import { Boat } from './Boat';
import type { Passenger } from './Boat';
import type { TideLevel, TimeOfDay } from '@/kits/pet-world-kit';
import type { Named } from '../data/store';

export function SendOff({ destinationId, timeOfDay, tide, crew, me, joined, line, named, quiet, onDone }: {
  destinationId: string; timeOfDay: TimeOfDay; tide: TideLevel; crew: readonly Passenger[]; me: string; joined: boolean; line: string; named: (id: string) => Named; quiet: boolean; onDone: () => void;
}): ReactNode {
  const reduced = useReducedMotion();
  const done = useRef(onDone);
  useEffect(() => { done.current = onDone; }, [onDone]);
  useEffect(() => {
    sfx.play('splash');
    haptics.light();
    if (joined && !quiet) playOtterCall('chuckle', { memberId: me });
    const timer = setTimeout(() => done.current(), 2300);
    return () => clearTimeout(timer);
  }, [joined, quiet, me]);
  return (
    <div role="status" className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-bg" data-testid="send-off" onClick={() => done.current()}>
      <PlaceArt id={destinationId} height={window.innerHeight} timeOfDay={timeOfDay} tide={tide} className="!absolute inset-0" />
      <div className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/60 to-transparent" aria-hidden="true" />
      <div className={cx('relative mt-auto flex flex-col items-center gap-8 px-6 pb-[22vh]', reduced && 'pvy-still')}>
        <div className="pvy-sail"><Boat crew={crew} named={named} size={230} pose={joined ? 'slide' : 'wave'} still={reduced} /></div>
        <p className="pvy-rise max-w-xs text-center font-display text-xl font-semibold text-balance text-white [text-shadow:0_1px_4px_rgb(0_0_0/0.6)]">{line}</p>
      </div>
    </div>
  );
}
