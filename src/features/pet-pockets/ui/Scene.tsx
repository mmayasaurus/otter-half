// The water between us: both otters on the waterline, calls and answers, and what is in my pocket (spec 3.1).
import type { CSSProperties, ReactNode } from 'react';
import type { Member } from '@/core/sdk';
import { cx } from '@/core/ui';
import { useTides, useWhereabouts } from '@/kits/pet-cove-kit';
import { ItemArt } from '@/kits/pet-goods-kit';
import { FloatBackdrop, Otter, OtterReaction, describeOtter, useMyOtter, usePartnerOtter } from '@/kits/pet-otter-kit';
import type { FloatBackdropProps, OtterFace, OtterPose } from '@/kits/pet-otter-kit';
import { useMinuteHour } from './useMinuteHour';
import { S } from '../content/strings';
import type { TrayEntry } from '../logic/parcels';
import type { ItemId, OtterCall } from '../types';

const SIZE = 120;
const WATER = '46%';
const timeOfDay = (hour: number): FloatBackdropProps['timeOfDay'] =>
  hour >= 5 && hour <= 7 ? 'dawn' : hour >= 8 && hour <= 16 ? 'day' : hour >= 17 && hour <= 19 ? 'dusk' : 'night';
const THEIRS: Record<string, { pose: OtterPose; face?: OtterFace; size?: number }> = {
  home: { pose: 'float' }, resting: { pose: 'nap-blanket' }, asleep: { pose: 'sleep-kelp' }, sheltering: { pose: 'float', face: 'calm' }, voyage: { pose: 'wave', size: SIZE * 0.8 },
};

export interface Performance { key: string; call: OtterCall }
export interface Tuck { key: string; wrap: ItemId; paper: boolean }

function Spot({ x, children }: { x: string; children: ReactNode }): ReactNode {
  return <div className="absolute" style={{ left: x, top: WATER, transform: 'translate(-50%, -50%)' }}>{children}</div>;
}

const ring = (size: number): CSSProperties => ({ width: size, height: size * 0.42, borderRadius: '50%', borderWidth: 3 });

export function Scene({ me, partner, mine, theirs, silent, cheering, ringKey, awayKey, captions, tray, tuck, onMineDone, onTheirsDone, onTuckDone, onOpenPocket }: {
  me: Member; partner: Member | null;
  mine: Performance | null; theirs: Performance | null;
  silent: boolean;
  cheering: boolean;
  /** the answer ring between the otters */
  ringKey: number;
  /** ripples leaving my otter after a send */
  awayKey: string | null;
  captions: ReactNode;
  tray: readonly TrayEntry[];
  tuck: Tuck | null;
  onMineDone(): void; onTheirsDone(): void; onTuckDone(): void; onOpenPocket(): void;
}): ReactNode {
  const hour = useMinuteHour();
  const { together } = useTides();
  const myProfile = useMyOtter();
  const theirProfile = usePartnerOtter();
  const where = useWhereabouts(partner?.id ?? me.id).state;
  const them = THEIRS[partner ? where : 'home'] ?? { pose: 'float' as const };
  const kelp = Math.min(1, Math.max(0.15, together / 90));
  const myX = partner ? '30%' : '50%';
  const myPose: OtterPose = cheering ? 'cheer' : tuck ? 'carry' : 'float';
  const theirPose: OtterPose = cheering ? 'cheer' : them.pose;
  const lines = [
    myProfile && describeOtter(myProfile, myPose),
    partner && theirProfile && describeOtter(theirProfile, theirPose, them.face),
    tray.length > 0 && S.home.sceneBulge,
  ].filter(Boolean).join(' ');

  return (
    <section aria-label={lines} data-testid="scene" className="relative -mx-4 -mt-4 overflow-hidden">
      <FloatBackdrop timeOfDay={timeOfDay(hour)} kelp={kelp} aspect={1.55} />
      {awayKey && partner && [0, 1, 2].map((n) => (
        <span key={`${awayKey}.${n}`} aria-hidden="true" data-n={n} className="pk-ring-away absolute border-pearl-soft"
          style={{ ...ring(96), left: 'calc(30% - 48px)', top: 'calc(46% - 2px)' }} />
      ))}
      {ringKey > 0 && partner && (
        <span key={ringKey} aria-hidden="true" data-testid="answer-ring" className="pk-ring absolute border-shell-soft" style={{ ...ring(230), left: 'calc(50% - 115px)', top: 'calc(46% - 36px)' }} />
      )}
      <Spot x={myX}>
        <span className="relative block" style={{ width: SIZE, height: SIZE }}>
          {mine
            ? <OtterReaction key={mine.key} memberId={me.id} call={mine.call} size={SIZE} silent={silent} onDone={onMineDone} />
            : <Otter memberId={me.id} pose={myPose} {...(tuck && !cheering ? { face: 'cheeky' as const } : {})} size={SIZE} facing="right" />}
          {tray.length > 0 && !mine && !tuck && (
            <button type="button" aria-label={S.home.bulge} onClick={onOpenPocket}
              className="absolute z-10 grid min-h-11 min-w-11 place-items-center rounded-pill focus-visible:outline-3 focus-visible:outline-tone"
              style={{ left: '39%', top: '56%', transform: 'translate(-50%, -50%)' }}>
              <span className="flex -space-x-2 rounded-pill bg-surface/85 px-1.5 py-1 shadow-card">
                {tray.map((e, i) => (
                  <span key={e.key} className="pk-bob" style={{ animationDelay: `${i * -0.9}s` }}><ItemArt itemId={e.wrap} size={20} decorative /></span>
                ))}
              </span>
            </button>
          )}
        </span>
      </Spot>
      {partner && (
        <Spot x="70%">
          {theirs
            ? <OtterReaction key={theirs.key} memberId={partner.id} call={theirs.call} size={SIZE} silent={silent} onDone={onTheirsDone} />
            : <Otter memberId={partner.id} pose={theirPose} {...(them.face && !cheering ? { face: them.face } : {})} size={them.size ?? SIZE} facing="left" />}
        </Spot>
      )}
      {tuck && (
        <span key={tuck.key} aria-hidden="true" data-testid="tuck" className="pointer-events-none absolute" style={{ left: 'calc(30% - 4px)', top: 'calc(46% - 34px)' }}>
          {tuck.paper && <span className="pk-fold absolute -top-8 left-0 h-14 w-11 rounded-sm bg-surface shadow-card" />}
          <span className={cx('pk-across block')} onAnimationEnd={onTuckDone}><ItemArt itemId={tuck.wrap} size={52} decorative /></span>
        </span>
      )}
      {captions && <div className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-col items-end gap-1">{captions}</div>}
      {!captions && partner && where === 'voyage' && (
        <p className="absolute inset-x-3 bottom-3 text-center text-sm font-bold text-ink"><span className="rounded-pill bg-surface px-3 py-1.5 shadow-card">{S.home.voyage(theirProfile?.name ?? S.anOtter)}</span></p>
      )}
    </section>
  );
}
