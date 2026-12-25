// My otter on its back with today's finds on its chest, and one line beside it.
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { Otter, playOtterCall } from '@/kits/pet-otter-kit';
import type { OtterFace, OtterPose } from '@/kits/pet-otter-kit';
import { findFor } from '../content/areas';
import { OTTER_GREETINGS, pick } from '../content/copy';
import type { TodayFind } from '../logic/today';
import { FindArt } from './FindArt';
import './forage.css';

const MAX_FINDS = 6;
/** where each find sits on the belly, in percent of the otter's box */
const SPOTS = [[50, 46], [40, 53], [60, 53], [45, 63], [56, 64], [50, 55]] as const;

export interface Dive {
  /** the care entry that caused it */
  id: string;
  tiny: boolean;
  line: string;
}

export interface CatchStripProps {
  memberId: string;
  finds: readonly TodayFind[];
  /** what to say when nothing has been gathered yet */
  invitation: string;
  /** the tick being celebrated right now, if any */
  dive?: Dive | null;
  /** the once-a-day "belly full" line; the otter throws its paws up while it is there */
  belly?: string | null;
}

export function CatchStrip({ memberId, finds, invitation, dive, belly }: CatchStripProps): ReactNode {
  const reduced = useReducedMotion();
  const [phase, setPhase] = useState<'float' | 'dive' | 'surface'>('float');
  const [line, setLine] = useState<string | null>(null);
  const greeted = useRef(0);

  useEffect(() => {
    if (!dive) return;
    const total = dive.tiny ? 500 : 800;
    const under = reduced ? 0 : total * 0.45;
    setLine(dive.line);
    setPhase(reduced ? 'surface' : 'dive');
    const timers = [
      setTimeout(() => setPhase('surface'), under),
      setTimeout(() => setPhase('float'), total + 700),
      setTimeout(() => setLine(null), 4200),
    ];
    return () => timers.forEach(clearTimeout);
  }, [dive, reduced]);

  const greet = (): void => {
    playOtterCall('chuckle', { memberId });
    greeted.current += 1;
    setLine(OTTER_GREETINGS[greeted.current % OTTER_GREETINGS.length]);
  };

  const count = finds.length;
  const pose: OtterPose = belly && phase === 'float' ? 'paws-up' : phase;
  const face: OtterFace | undefined = belly ? 'delighted' : phase === 'surface' ? 'proud' : undefined;
  const shown = finds.slice(-MAX_FINDS);
  // The newest find arrives with the otter, not before it.
  const visible = phase === 'dive' ? shown.slice(0, -1) : shown;
  const say = belly ?? line;

  return (
    <div className="flex items-center gap-3" data-still={reduced || undefined}>
      <div className="relative size-26 shrink-0">
        <svg className="absolute inset-x-0 bottom-1 h-10 w-full overflow-visible" viewBox="0 0 104 40" aria-hidden="true">
          <ellipse cx="52" cy="22" rx="50" ry="13" fill="var(--oh-cove-soft)" />
          {phase === 'dive' && dive && [0, 1].map((n) => (
            <ellipse key={`${dive.id}${n}`} className="pg-ripple" cx="52" cy="20" rx="46" ry="12" fill="none" stroke="var(--oh-cove)" strokeWidth="2" />
          ))}
        </svg>
        <motion.div className="absolute inset-0" animate={reduced ? { y: 0 } : { y: phase === 'dive' ? 12 : phase === 'surface' ? -5 : 0 }}
          transition={{ type: 'spring', stiffness: 320, damping: 16 }}>
          <Otter memberId={memberId} pose={pose} face={face} size={104} animate onTap={greet} />
          {pose === 'float' && (
            <span className="pointer-events-none absolute inset-0" aria-hidden="true">
              {visible.map((f, i) => (
                <span key={f.entryId} className="pg-find absolute" style={{ left: `calc(${SPOTS[i][0]}% - ${f.tiny ? 7 : 9}px)`, top: `calc(${SPOTS[i][1]}% - ${f.tiny ? 7 : 9}px)` }}>
                  <FindArt find={findFor(f.areaId).find} size={f.tiny ? 14 : 18} />
                </span>
              ))}
            </span>
          )}
        </motion.div>
      </div>
      <div className="min-w-0 flex-1" aria-live="polite">
        {count > 0 && (
          <p className="font-display text-lg text-ink">
            {count} gathered today{count > MAX_FINDS && <span className="ml-1.5 align-middle font-body text-sm font-bold text-ink-2">+{count - MAX_FINDS} in the pocket</span>}
          </p>
        )}
        {(say || count === 0) && <p className={cx(count === 0 ? 'font-display text-lg text-ink' : 'text-sm text-ink-2')}>{say ?? invitation}</p>}
      </div>
    </div>
  );
}

export function invitationFor(pool: readonly string[], today: string): string {
  return pick(pool, today);
}
