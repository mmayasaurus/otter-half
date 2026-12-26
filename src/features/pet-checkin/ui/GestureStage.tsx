// One gesture as a tiny performance: the reactor's otter, its face, its call, and for some a small burst (4.10, 8).
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { celebrate, haptics, useReducedMotion } from '@/core/fx';
import { Otter, OtterPair, playOtterCall } from '@/kits/pet-otter-kit';
import { GESTURES } from '../content/reactions';
import type { GestureId } from '../content/reactions';
import type { MemberId } from '../types';
import { Waves } from './Waves';
import './fluff.css';

export const isGesture = (id: string | undefined): id is GestureId => id !== undefined && Object.prototype.hasOwnProperty.call(GESTURES, id);

export function Lantern({ size = 44 }: { size?: number }): ReactNode {
  const reduced = useReducedMotion();
  return (
    <svg width={size} height={size * 1.4} viewBox="0 0 40 56" aria-hidden="true" focusable="false">
      <circle cx={20} cy={31} r={19} fill="var(--oh-shell)" opacity={reduced ? 0.35 : undefined} className={reduced ? undefined : 'fu-glow'} style={{ fillOpacity: 0.35 }} />
      <path d="M13 12 Q20 1 27 12" fill="none" stroke="var(--oh-ink)" strokeWidth={2.4} strokeLinecap="round" />
      <path d="M11 13 H29 L31 18 H9Z M9 44 H31 L29 49 H11Z" fill="var(--oh-ink)" stroke="var(--oh-ink)" strokeWidth={2} strokeLinejoin="round" />
      <rect x={11} y={18} width={18} height={26} rx={3} fill="var(--oh-shell-soft)" stroke="var(--oh-ink)" strokeWidth={2.4} />
      <path d="M20 23 Q26 31 20 39 Q14 31 20 23Z" fill="var(--oh-shell)" />
    </svg>
  );
}

/** The still picture of a gesture, for lists. */
export function GesturePicture({ gesture, from, size = 72, animate = false, label }: { gesture: GestureId; from: MemberId; size?: number; animate?: boolean; label?: string }): ReactNode {
  const g = GESTURES[gesture];
  return (
    <span className="relative inline-flex shrink-0 items-end">
      <Otter memberId={from} size={size} pose={g.pose} face={g.face} animate={animate} label={label ?? g.label} />
      {gesture === 'lantern' && <span className="absolute bottom-0 right-0"><Lantern size={size * 0.3} /></span>}
    </span>
  );
}

const LENGTH_MS = 2400;
/** Plays once, then calls onDone. Give it a new key to play again. */
export function GestureStage({ gesture, from, name, onDone }: { gesture: GestureId; from: MemberId; name: string; onDone(): void }): ReactNode {
  const g = GESTURES[gesture];
  const box = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);
  useEffect(() => {
    const start = setTimeout(() => {
      if (g.call) playOtterCall(g.call, { memberId: from });
      haptics.light();
      if (g.burst) celebrate(g.burst, { origin: box.current, count: 24 });
    }, 80);
    const end = setTimeout(() => done.current(), LENGTH_MS);
    return () => {
      clearTimeout(start);
      clearTimeout(end);
    };
  }, [g, from]);
  return (
    <div ref={box} role="status" className="fu-pop relative flex flex-col items-center overflow-hidden rounded-card bg-cove-soft px-4 pb-3 pt-2">
      <Waves height={64} />
      <div className="relative">
        {g.pair ? <OtterPair scene="hug" size={230} label={`${name}: ${g.label}`} /> : <GesturePicture gesture={gesture} from={from} size={148} animate label={`${name}: ${g.label}`} />}
      </div>
      <p className="relative font-display text-xl font-semibold text-ink">{g.label}</p>
    </div>
  );
}
