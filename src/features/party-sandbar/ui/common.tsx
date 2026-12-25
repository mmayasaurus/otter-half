// Small pieces several Sandbar screens share.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useReducedMotion } from '@/core/fx';
import { useConnection, type Member } from '@/core/sdk';
import { Badge, cx, formatDay } from '@/core/ui';
import type { Who } from '@/kits/party-stage-kit';
import type { HeartState } from '../model/shelf';
import { COMMON, SHELF } from '../strings';
import './sandbar.css';

export const whoOf = (m: Member): Who => ({ id: m.id, name: m.name, color: m.color, otter: m.otter });

/** A day for the middle of a sentence: "today", "yesterday", "Tuesday", "Mon, Mar 3". */
export function dayWord(ts: number): string {
  const d = formatDay(ts);
  return d === 'Today' || d === 'Yesterday' ? d.toLowerCase() : d;
}

/** Class names that only apply while motion is allowed. */
export function useMotion(): (classes: string) => string | undefined {
  const reduced = useReducedMotion();
  return (classes) => (reduced ? undefined : classes);
}

export const PRESS = 'transition-transform duration-200 ease-squish active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100';

/** One quiet chip while there is no connection. Nothing is ever disabled. */
export function OfflineChip() {
  const { online } = useConnection();
  if (online) return null;
  return <div className="px-4 pb-2" role="status"><Badge tone="neutral">{COMMON.offline}</Badge></div>;
}

const HEART = 'M12 20.6 C5 15.8 2.6 12.4 2.6 8.7 C2.6 5.8 4.8 3.8 7.4 3.8 C9.4 3.8 11 4.9 12 6.7 C13 4.9 14.6 3.8 16.6 3.8 C19.2 3.8 21.4 5.8 21.4 8.7 C21.4 12.4 19 15.8 12 20.6 Z';

/** Outline, half, full: the count is in the shape and in the number, never in the colour alone. */
export function HeartShape({ count, size = 18, className }: { count: 0 | 1 | 2; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={cx('flex-none text-accent', className)}>
      {count === 2 && <path d={HEART} fill="currentColor" />}
      {count === 1 && <path d={HEART} fill="currentColor" style={{ clipPath: 'inset(0 50% 0 0)' }} />}
      <path d={HEART} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

export function HeartMarker({ hearts, className }: { hearts: HeartState; className?: string }) {
  const motion = useMotion();
  const first = useRef(true);
  const [beat, setBeat] = useState(0);
  useEffect(() => {
    if (first.current) first.current = false;
    else setBeat((n) => n + 1);
  }, [hearts.count]);
  return (
    <span role="img" aria-label={SHELF.marker[hearts.count]} data-hearts={hearts.count}
      className={cx('inline-flex h-7 items-center gap-1 rounded-pill bg-surface px-2 text-xs font-extrabold text-ink shadow-card', className)}>
      <span key={beat} className={cx('flex', beat > 0 && motion('sb-squash'))}><HeartShape count={hearts.count} size={16} /></span>
      {hearts.count > 0 && <span className="nums" aria-hidden="true">{hearts.count}</span>}
    </span>
  );
}

/** The two-line name-and-hint button used by the away and both-here cards. */
export function OptionRow({ glyph, title, hint, onClick, testId }: { glyph: string; title: string; hint?: string; onClick: () => void; testId?: string }) {
  return (
    <button type="button" onClick={onClick} data-option={testId}
      className={cx('flex min-h-14 w-full items-center gap-3 rounded-control border-2 border-line bg-surface px-3 py-2 text-left', PRESS)}>
      <span aria-hidden="true" className="grid size-10 flex-none place-items-center rounded-control bg-tone-soft text-xl">{glyph}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold leading-tight text-ink">{title}</span>
        {hint && <span className="mt-0.5 block text-sm leading-tight text-ink-2">{hint}</span>}
      </span>
    </button>
  );
}

/** A small ring of droplets where a bubble used to be. */
export function DropletRing({ className }: { className?: string }) {
  const motion = useMotion();
  const on = motion('sb-drop');
  if (!on) return null;
  return (
    <span aria-hidden="true" className={cx('pointer-events-none absolute grid place-items-center', className)}>
      {Array.from({ length: 9 }, (_, i) => {
        const a = (i / 9) * Math.PI * 2;
        const r = i % 2 ? 40 : 30;
        return (
          <span key={i} className={cx('absolute size-2.5 rounded-full border-2 border-primary bg-primary-soft', on)}
            style={{ '--dx': `${Math.round(Math.cos(a) * r)}px`, '--dy': `${Math.round(Math.sin(a) * r)}px` } as CSSProperties} />
        );
      })}
    </span>
  );
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <span className="block text-xs font-extrabold tracking-wide text-tone">{children}</span>;
}
