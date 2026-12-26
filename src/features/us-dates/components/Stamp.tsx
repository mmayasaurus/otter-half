// A passport stamp: two broken ink rings, the card's emoji, what kind it was and the day (spec 6.4).
import { useId, type ReactElement } from 'react';
import { motion } from 'motion/react';
import { rng } from '@/core/gamekit';
import { useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import type { Member } from '@/core/sdk';
import { CATEGORY, longDay } from '../copy';
import { inkedDay } from '../logic/dates';
import { doneState, isFirst } from '../logic/done';
import type { DoneDoc, LocalDay, Row } from '../types';
import { INK, Paw } from './art';

const at = (r: number, deg: number): string => {
  const a = (deg * Math.PI) / 180;
  return `${(48 + r * Math.cos(a)).toFixed(2)} ${(48 + r * Math.sin(a)).toFixed(2)}`;
};
const arc = (r: number, from: number, to: number): string => `M${at(r, from)}A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${at(r, to)}`;

/** The ring with four to six places where the ink did not take. */
function ring(seed: string, r: number): string {
  const dice = rng(`${seed}:ring${r}`);
  const n = dice.int(4, 6);
  const start = dice.int(0, 359);
  return Array.from({ length: n }, (_, i) => {
    const from = start + (360 / n) * i + dice.int(0, 16);
    return arc(r, from, start + (360 / n) * (i + 1) - dice.int(2, 9));
  }).join('');
}
const BURST = Array.from({ length: 16 }, (_, i) => {
  const a = (i * Math.PI) / 8;
  const r = i % 2 ? 9.5 : 14;
  return `${(14 + r * Math.cos(a)).toFixed(1)},${(14 + r * Math.sin(a)).toFixed(1)}`;
}).join(' ');

export function stampLabel(s: Row<DoneDoc>, today: LocalDay): string {
  return `${s.title}, ${CATEGORY[s.cat].label}, ${longDay(s.day, today)}${isFirst(s) ? ', a first' : ''}${doneState(s) === 'both' ? ', stamped by both' : ''}`;
}

export function Stamp({ stamp, today, size = 96, land = false, decorative = false }: {
  stamp: Row<DoneDoc>;
  today: LocalDay;
  size?: number;
  /** comes down with a thump instead of just being there */
  land?: boolean;
  decorative?: boolean;
}): ReactElement {
  const id = useId();
  const still = useReducedMotion();
  const turn = rng(stamp.id).int(-8, 8);
  const first = isFirst(stamp);
  return (
    <motion.svg
      viewBox="-6 -6 108 108" width={size} height={size}
      {...(decorative ? { 'aria-hidden': true } : { role: 'img', 'aria-label': stampLabel(stamp, today) })}
      className={cx('max-w-full overflow-visible', INK[stamp.cat])}
      initial={!land ? false : still ? { opacity: 0, rotate: turn } : { opacity: 0, scale: 1.4, rotate: turn + 6 }}
      animate={{ opacity: 1, scale: 1, rotate: turn }}
      transition={still ? { duration: 0.2 } : { type: 'spring', stiffness: 520, damping: 22 }}
    >
      <circle cx="48" cy="48" r="45" fill="var(--oh-surface)" />
      <g fill="none" stroke="currentColor" strokeLinecap="round">
        <path d={ring(stamp.id, 45)} strokeWidth="3" />
        <path d={ring(stamp.id, 40.5)} strokeWidth="1.3" />
      </g>
      <defs>
        <path id={`${id}t`} d={arc(30.5, 180, 360)} />
        <path id={`${id}b`} d={`M${at(37, 180)}A37 37 0 0 0 ${at(37, 0)}`} />
      </defs>
      <g fill="currentColor" fontFamily="var(--font-body)" fontWeight="800" textAnchor="middle" aria-hidden="true">
        <text fontSize="7.6" letterSpacing="0.5"><textPath href={`#${id}t`} startOffset="50%">{CATEGORY[stamp.cat].label.toUpperCase()}</textPath></text>
        <text fontSize="7.4" letterSpacing="0.4"><textPath href={`#${id}b`} startOffset="50%">{inkedDay(stamp.day)}</textPath></text>
      </g>
      <text x="48" y="50" fontSize="30" textAnchor="middle" dominantBaseline="central" aria-hidden="true">{stamp.emoji}</text>
      {first && (
        <motion.g initial={land && !still ? { rotate: -360, scale: 0.2 } : false} animate={{ rotate: 0, scale: 1 }} transition={{ duration: 0.4, delay: 0.15 }}
          style={{ transformBox: 'fill-box', transformOrigin: 'center' }}>
          <g transform="translate(72 -6)">
            <polygon points={BURST} fill="var(--oh-accent)" stroke="var(--oh-surface)" strokeWidth="1.2" />
            <text x="14" y="14.4" fontSize="5.4" fontWeight="900" fontFamily="var(--font-body)" fill="var(--oh-accent-ink)" textAnchor="middle" dominantBaseline="central" aria-hidden="true">FIRST</text>
          </g>
        </motion.g>
      )}
    </motion.svg>
  );
}

/** Both paws under a stamp. The names go with them where there is room; elsewhere the stamp's own label says it. */
export function Paws({ stamp, people, size = 18, names = false }: { stamp: Pick<DoneDoc, 'marks'>; people: readonly Member[]; size?: number; names?: boolean }): ReactElement {
  return (
    <span className={cx('inline-flex items-center', names ? 'flex-wrap justify-center gap-x-5 gap-y-1' : 'gap-1')} aria-hidden={names ? undefined : true}>
      {people.map((m) => {
        const inked = stamp.marks[m.id] !== undefined;
        return (
          <span key={m.id} className="inline-flex items-center gap-1.5">
            <Paw color={inked ? m.color : undefined} size={size} />
            {names && <span className={cx('text-sm font-semibold', inked ? 'text-ink' : 'text-ink-3')}>{m.name}{inked ? '' : ' (room for a paw)'}</span>}
          </span>
        );
      })}
    </span>
  );
}
