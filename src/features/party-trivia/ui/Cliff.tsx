// The cliff: every step as a foothold, ledges to rest on, stars beside their steps and the lamp at the top.
import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { PartnerOtter, type Who } from '@/kits/party-stage-kit';
import { starsFor } from '../logic/climb';
import type { ClimbState } from '../logic/types';
import { RopeGlyph } from './glyphs';
import './trivia.css';

const NUMBERS = ['No', 'One', 'Two', 'Three'] as const;
const small = (n: number): string => (NUMBERS[n] ?? String(n)).toLowerCase();

export const ropeWords = (n: number): string => `${NUMBERS[n] ?? n} ${n === 1 ? 'rope' : 'ropes'} left`;
export function cliffText(s: ClimbState): string {
  const stars = starsFor(s.cfg, s.best);
  return `Step ${s.step} of ${s.cfg.steps}. ${ropeWords(s.ropes)}. ${stars ? `${NUMBERS[stars]} ${stars === 1 ? 'star' : 'stars'}.` : 'No stars yet.'}`;
}
/** What just happened, in one line. */
export function eventLine(s: ClimbState): string {
  const stars = starsFor(s.cfg, s.best);
  switch (s.last?.event) {
    case 'summit': return 'The lighthouse. You are at the very top.';
    case 'star': return `Step ${s.best}. ${NUMBERS[stars]} ${stars === 1 ? 'star' : 'stars'}.`;
    case 'ledge': return `Step ${s.best}, and a ledge to rest on. It will catch you once.`;
    case 'up': return `Step ${s.best} cleared. On you go.`;
    case 'rope': return `That one slipped. ${ropeWords(s.ropes)}.`;
    case 'fall': return `Last rope gone. Back to the ledge at step ${s.ledge}, with one rope.`;
    case 'out': return `That was the last rope. You got to step ${s.best}.`;
    case 'void': return 'That one washed out. No rope spent, fresh question.';
    default: return '';
  }
}

export function Ropes({ left, of }: { left: number; of: number }) {
  return (
    <span className="flex flex-wrap items-center gap-x-1.5" data-ropes={left}>
      <span className="flex" aria-hidden="true">{Array.from({ length: of }, (_, i) => <RopeGlyph key={i} frayed={i >= left} />)}</span>
      <span className="text-sm font-bold text-ink">{left} <span className="sr-only">{left === 1 ? 'rope' : 'ropes'} left</span><span aria-hidden="true">{left === 1 ? 'rope' : 'ropes'}</span></span>
    </span>
  );
}

const W = 72;
const GAP = 34;
const TOP = 58;
const xOf = (step: number): number => (step % 2 ? 24 : 48);

export function Cliff({ state, people, className }: { state: ClimbState; people: readonly [Who, Who]; className?: string }) {
  const reduced = useReducedMotion();
  const { cfg, best } = state;
  const height = TOP + cfg.steps * GAP + 30;
  const yOf = (step: number): number => height - 28 - step * GAP;
  const done = state.phase === 'over';
  const stand = done ? best : state.step - 1;
  const top = best >= cfg.steps;
  // A step up is a hop; a drop back to a ledge is a slow slide.
  const before = useRef(stand);
  const [sliding, setSliding] = useState(false);
  useEffect(() => {
    setSliding(stand < before.current);
    before.current = stand;
  }, [stand]);
  const path = `M${xOf(0)} ${yOf(0)}${Array.from({ length: cfg.steps }, (_, i) => ` L${xOf(i + 1)} ${yOf(i + 1)}`).join('')}`;
  const stars = starsFor(cfg, best);
  return (
    <div role="img" aria-label={cliffText(state)} data-cliff={stand} className={cx('relative flex-none', className)} style={{ width: W, height }}>
      <svg viewBox={`0 0 ${W} ${height}`} width={W} height={height} aria-hidden="true" focusable="false">
        <path d={`M4 ${height} V${TOP + 14} Q6 ${TOP} 20 ${TOP - 4} H56 Q68 ${TOP + 2} 68 ${TOP + 22} V${height} Z`} fill="var(--oh-surface-2)" stroke="var(--oh-line)" strokeWidth="1.5" />
        <path d={`M4 ${height - 8} q8 -7 16 0 t16 0 t16 0 t16 0 V${height} H4 Z`} fill="var(--oh-primary)" opacity="0.35" />
        {/* the lighthouse */}
        <g transform={`translate(36 ${TOP - 6})`}>
          {top ? <path className="tt-lamp" d="M0 -40 L-34 -52 V-28 Z M0 -40 L34 -52 V-28 Z" fill="var(--oh-shell)" opacity="0.7" /> : null}
          <path d="M-8 0 L-5 -32 H5 L8 0 Z" fill="var(--oh-surface)" stroke="var(--oh-line-strong)" strokeWidth="1.5" />
          <path d="M-7 -10 H7 L6.2 -18 H-6.2 Z" fill="var(--oh-tone)" />
          <rect x="-5" y="-43" width="10" height="11" rx="2" fill={top ? 'var(--oh-shell)' : 'var(--oh-surface)'} stroke="var(--oh-line-strong)" strokeWidth="1.5" />
          <path d="M-7 -43 L0 -50 L7 -43 Z" fill="var(--oh-tone)" />
        </g>
        <path d={path} fill="none" stroke="var(--oh-line-strong)" strokeWidth="2" strokeDasharray="1 6" strokeLinecap="round" />
        {Array.from({ length: cfg.steps }, (_, i) => {
          const n = i + 1;
          const ledge = cfg.ledges.includes(n);
          const star = cfg.stars.includes(n);
          const x = xOf(n);
          const y = yOf(n);
          const cleared = n <= best;
          return (
            <g key={n}>
              {ledge ? <rect x={x - 19} y={y - 4.5} width="38" height="9" rx="4.5" fill={cleared ? 'var(--oh-tone)' : 'var(--oh-surface)'} stroke="var(--oh-line-strong)" strokeWidth="1.5" />
                : <circle cx={x} cy={y} r="6.5" fill={cleared ? 'var(--oh-tone)' : 'var(--oh-surface)'} stroke="var(--oh-line-strong)" strokeWidth="1.5" />}
              {star ? <Star x={x === 24 ? 56 : 14} y={y} lit={cleared} /> : null}
            </g>
          );
        })}
      </svg>
      <motion.div className="absolute left-0 top-0" initial={false}
        animate={{ x: xOf(stand) - 28, y: yOf(stand) - 33 }}
        transition={reduced ? { duration: 0 } : sliding ? { duration: 1.1, ease: 'easeInOut' } : { type: 'spring', stiffness: 170, damping: 15 }}>
        <span className="relative flex w-14 justify-between">
          <svg viewBox="0 0 56 28" className="absolute inset-0 h-7 w-14 text-warn" aria-hidden="true" focusable="false"><path d="M16 21 q12 5 24 0" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" /></svg>
          {people.map((who) => <PartnerOtter key={who.id} who={who} size={28} mood={state.last?.ok ? 'delighted' : 'idle'} silent />)}
        </span>
      </motion.div>
      <span className="sr-only">{stars ? `${small(stars)} stars` : ''}</span>
    </div>
  );
}

function Star({ x, y, lit }: { x: number; y: number; lit: boolean }) {
  return (
    <path transform={`translate(${x} ${y})`} d="M0 -7 2.1 -2.3 7 -1.9 3.3 1.4 4.4 6.3 0 3.6 -4.4 6.3 -3.3 1.4 -7 -1.9 -2.1 -2.300Z"
      fill={lit ? 'var(--oh-shell)' : 'none'} stroke={lit ? 'var(--oh-shell)' : 'var(--oh-line-strong)'} strokeWidth="1.4" strokeLinejoin="round" />
  );
}
