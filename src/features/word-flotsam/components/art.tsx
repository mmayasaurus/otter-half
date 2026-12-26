// The beach's own drawings: waterline, driftwood, flags, floats and the how-to pictures. All in code, all in theme colours.
import type { ReactNode } from 'react';
import type { OtterLook } from '@/core/sdk';
import { cx, OtterAvatar } from '@/core/ui';
import type { HowToStep } from '@/kits/word-play-kit';
import { HOW_TO } from '../data/copy';

/** Two rows of small waves, edge to edge. */
export function Waterline({ className }: { className?: string }) {
  const wave = (y: number, shift: number): string => `M${-20 + shift} ${y} ${Array.from({ length: 14 }, () => 'q10 -8 20 0 t20 0').join(' ')}`;
  return (
    <svg viewBox="0 0 320 34" preserveAspectRatio="none" className={cx('block h-8 w-full', className)} aria-hidden="true">
      <path d={`${wave(12, 0)} V34 H-20 Z`} className="fill-cove-soft" />
      <path d={wave(12, 0)} fill="none" className="stroke-cove" strokeWidth="2.5" strokeLinecap="round" />
      <path d={wave(24, -12)} fill="none" className="stroke-cove" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
    </svg>
  );
}

/** The flag that stands for the catch: hollow until it is found. */
export function CatchFlag({ filled, size = 16, className }: { filled: boolean; size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} className={cx('inline-block shrink-0', className)} aria-hidden="true">
      <path d="M4 15 V2" className="stroke-ink-2" strokeWidth="2" strokeLinecap="round" />
      <path d="M4.5 2.5 L13.5 5 L4.5 8.5 Z" className={cx('stroke-ink-2', filled ? 'fill-accent' : 'fill-surface')} strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

/** A driftwood plank with a few letters stranded on it. */
export function Driftwood({ className, letters = 'TIDE' }: { className?: string; letters?: string }) {
  return (
    <svg viewBox="0 0 220 92" className={cx('overflow-visible', className)} aria-hidden="true">
      <path d="M0 78 q14 -9 28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 V92 H0 Z" className="fill-cove-soft" />
      <path d="M18 60 C16 48 24 44 40 45 L176 38 C198 37 206 44 205 54 C204 66 196 70 180 70 L42 75 C26 76 19 72 18 60 Z" className="fill-line-strong" opacity="0.55" />
      <path d="M36 56 q40 -6 84 -4 M60 66 q50 -2 118 -8 M150 48 q22 -2 38 2" fill="none" className="stroke-ink-3" strokeWidth="2.5" strokeLinecap="round" opacity="0.6" />
      <circle cx="186" cy="55" r="5" fill="none" className="stroke-ink-3" strokeWidth="2.5" opacity="0.6" />
      {[...letters].slice(0, 4).map((ch, i) => (
        <g key={i} transform={`translate(${58 + i * 32} ${[34, 28, 33, 25][i]}) rotate(${[-9, 6, -4, 10][i]})`}>
          <rect x="-13" y="-13" width="26" height="26" rx="9" className="fill-surface stroke-line-strong" strokeWidth="2" />
          <text y="5" textAnchor="middle" className="fill-ink font-display text-[15px] font-bold">{ch}</text>
        </g>
      ))}
      <path d="M0 80 q14 -9 28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0" fill="none" className="stroke-cove" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

/** The otters of the Raft, combing. */
export function BeachScene({ looks }: { looks: readonly OtterLook[] }) {
  return (
    <div className="mx-auto w-64" aria-hidden="true">
      <div className="flex justify-center gap-8">{looks.map((look, i) => <OtterAvatar key={i} look={look} size={84} mood={i === 0 ? 'happy' : 'excited'} />)}</div>
      <Driftwood className="relative -mt-3 w-full" />
    </div>
  );
}

function Float({ sunk, sinking, bob }: { sunk: boolean; sinking: boolean; bob: boolean }) {
  return (
    <span className="relative inline-block">
      {sinking && <span className="flotsam-bubble absolute -top-1 left-1/2 h-2 w-2 rounded-pill border-2 border-cove" />}
      <svg viewBox="0 0 28 34" width="28" height="34" className={cx(sinking ? 'flotsam-sink' : sunk ? '' : bob && 'flotsam-bob')}>
        {sunk ? (
          <g>
            <circle cx="14" cy="21" r="8.5" className="fill-surface-2 stroke-ink-3" strokeWidth="2" strokeDasharray="3 3" />
            <path d="M10.5 17.5 L17.5 24.5 M17.5 17.5 L10.5 24.5" className="stroke-ink-2" strokeWidth="2.5" strokeLinecap="round" />
          </g>
        ) : (
          <g>
            <path d="M14 7 V2" className="stroke-ink-2" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="14" cy="16" r="10" className="fill-accent stroke-ink-2" strokeWidth="2" />
            <path d="M4.2 14.5 H23.8 V19 H4.4 Z" className="fill-surface" />
          </g>
        )}
        <path d="M0 27 q3.5 -4 7 0 t7 0 t7 0 t7 0" fill="none" className="stroke-cove" strokeWidth="2.5" />
      </svg>
    </span>
  );
}

/** Three floats on a line. `justLost` lets the last lost one go under before your eyes. */
export function Floats({ left, of = 3, justLost = false, bob = false, className }: { left: number; of?: number; justLost?: boolean; bob?: boolean; className?: string }) {
  return (
    <span className={cx('inline-flex gap-0.5', className)} role="img" aria-label={`${left} of ${of} floats left`} data-testid="floats" data-left={left}>
      {Array.from({ length: of }, (_, i) => <Float key={i} sunk={i >= left} sinking={justLost && i === left} bob={bob} />)}
    </span>
  );
}

function Tiles({ letters, up = [] }: { letters: string; up?: readonly number[] }) {
  return (
    <svg viewBox={`0 0 ${letters.length * 22} 40`} className="h-10" aria-hidden="true">
      {[...letters].map((ch, i) => (
        <g key={i} transform={`translate(${11 + i * 22} ${up.includes(i) ? 14 : 25})`}>
          <rect x="-9" y="-9" width="18" height="18" rx="6" className={up.includes(i) ? 'fill-primary-soft stroke-primary' : 'fill-surface-2 stroke-line-strong'} strokeWidth="1.8" />
          <text y="4" textAnchor="middle" className="fill-ink text-[11px] font-bold">{ch}</text>
        </g>
      ))}
    </svg>
  );
}

function Points() {
  return (
    <svg viewBox="0 0 150 40" className="h-10" aria-hidden="true">
      {[[3, 1], [4, 2], [5, 4], [6, 6], [7, 9]].map(([n, p], i) => (
        <g key={n} transform={`translate(${i * 30} 0)`}>
          <rect x="4" y={31 - p * 2.1} width="20" height={p * 2.1} rx="4" className={n === 7 ? 'fill-accent' : 'fill-cove'} opacity={n === 7 ? 1 : 0.6} />
          <text x="14" y={27.5 - p * 2.1} textAnchor="middle" className="fill-ink text-[9px] font-bold">{p}</text>
          <text x="14" y="39" textAnchor="middle" className="fill-ink-2 text-[8px]">{n}</text>
        </g>
      ))}
    </svg>
  );
}

function Meeting() {
  const chip = (x: number, y: number, tone: string, sign: string): ReactNode => (
    <g transform={`translate(${x} ${y})`}>
      <rect x="-20" y="-9" width="40" height="18" rx="9" className={tone} strokeWidth="2" />
      <text y="4" textAnchor="middle" className="fill-ink text-[10px] font-bold">{sign}</text>
    </g>
  );
  return (
    <svg viewBox="0 0 150 40" className="h-10" aria-hidden="true">
      {chip(30, 20, 'fill-cove-soft stroke-cove', '±0')}
      {chip(110, 20, 'fill-accent-soft stroke-accent', '×2')}
      <path d="M62 20 H78" className="stroke-ink-3" strokeWidth="2" strokeDasharray="2 4" strokeLinecap="round" />
    </svg>
  );
}

function Trail() {
  return (
    <svg viewBox="0 0 150 40" className="h-10" aria-hidden="true">
      <path d="M6 32 H144" className="stroke-line-strong" strokeWidth="3" strokeDasharray="2 7" strokeLinecap="round" />
      <circle cx="58" cy="20" r="9" className="fill-surface-2 stroke-ink-3" strokeWidth="2" strokeDasharray="3 3" />
      <circle cx="96" cy="20" r="9" className="fill-primary-soft stroke-primary" strokeWidth="2" />
      <path d="M128 32 V8 L142 13 L128 18" className="fill-accent stroke-ink-2" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

const ART: readonly ReactNode[] = [<Tiles key="0" letters="NTAREIL" up={[2, 3, 4]} />, <Tiles key="1" letters="RTANEIL" up={[0]} />, <Points key="2" />, <Meeting key="3" />, <Trail key="4" />];
export const HOW_TO_STEPS: HowToStep[] = HOW_TO.map((text, i) => ({ text, art: ART[i] }));
