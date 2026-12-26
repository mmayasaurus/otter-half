// One level on the chart: a real button with both partners' star arcs, the gold pin, and everything said in words.
import { memo } from 'react';
import { Flag, Waves } from 'lucide-react';
import { motion } from 'motion/react';
import type { Member } from '@/core/sdk';
import { cx } from '@/core/ui';
import type { LevelMarks } from '../../logic/chart';
import { GoldPin, starsWord } from '../bits';

const R = 25;
/** Three arcs per half: the left half is mine, the right half my partner's, filled from the bottom up. */
function arc(side: 'left' | 'right', i: number): string {
  const gap = 5;
  const span = (180 - 4 * gap) / 3;
  const from = 90 + gap + i * (span + gap);
  const pt = (deg: number): string => {
    const a = ((side === 'left' ? deg : 180 - deg) * Math.PI) / 180;
    return `${(29 + R * Math.cos(a)).toFixed(2)} ${(29 + R * Math.sin(a)).toFixed(2)}`;
  };
  return `M${pt(from)}A${R} ${R} 0 0 ${side === 'left' ? 1 : 0} ${pt(from + span)}`;
}
const LEFT = [0, 1, 2].map((i) => arc('left', i));
const RIGHT = [0, 1, 2].map((i) => arc('right', i));

export function nodeLabel(q: { n: number; choppy: boolean; open: boolean; frontier: boolean; marks?: LevelMarks; partner: string | null; passed: boolean }): string {
  const bits = [`Level ${q.n}${q.choppy ? ', choppy water' : ''}.`];
  if (!q.open) return `${bits[0]} Not open yet.`;
  if (q.frontier) bits.push('Next to chart.');
  bits.push(q.marks?.mine ? `You: ${starsWord(q.marks.mine.stars)}.` : 'You: not sailed yet.');
  if (q.partner) bits.push(q.marks?.theirs ? `${q.partner}: ${starsWord(q.marks.theirs.stars)}.` : `${q.partner}: not sailed yet.`);
  if (q.marks?.mine && q.marks.theirs) bits.push('Paired.');
  if (q.passed) bits.push(`${q.partner ?? 'Your partner'} passed this one to you.`);
  return bits.join(' ');
}

export interface LevelNodeProps {
  n: number; x: number; bottom: number; open: boolean; frontier: boolean; choppy: boolean;
  marks: LevelMarks | undefined; me: Member; partner: Member | null; passed: boolean;
  /** 0 = clear, 1 = nearly lost in the fog. */
  fog: number;
  /** The gold pin drops in with a small bounce. */
  stamp: number | null;
  onPick(n: number): void;
}

export const LevelNode = memo(function LevelNode(p: LevelNodeProps) {
  const { n, marks, me, partner } = p;
  const paired = !!marks?.mine && !!marks.theirs;
  const label = nodeLabel({ n, choppy: p.choppy, open: p.open, frontier: p.frontier, marks, partner: partner?.name ?? null, passed: p.passed });
  const seg = (d: string, on: boolean, color: string, key: string) => (
    <path key={key} d={d} fill="none" strokeWidth={6} strokeLinecap="round" stroke={on ? color : undefined} className={on ? undefined : 'stroke-line-strong opacity-50'} />
  );
  return (
    <button
      type="button" aria-label={label} onClick={() => p.onPick(n)} data-testid={`sgv-node-${n}`}
      data-state={p.open ? (p.frontier ? 'next' : 'open') : 'locked'} data-paired={paired || undefined}
      className="absolute z-[2] flex size-[58px] -translate-x-1/2 translate-y-1/2 items-center justify-center rounded-pill outline-offset-2 active:scale-95"
      style={{ left: p.x, bottom: p.bottom, opacity: 1 - p.fog * 0.85 }}
    >
      {!p.open ? (
        <span className="flex size-9 items-center justify-center rounded-pill border-2 border-dashed border-line-strong bg-surface-2 font-display text-sm text-ink-2">{n}</span>
      ) : (
        <>
          {p.frontier && <span className="sgv-ring absolute inset-1 rounded-pill border-4 border-tone" aria-hidden="true" />}
          <svg viewBox="0 0 58 58" className="absolute inset-0 overflow-visible" aria-hidden="true">
            <circle cx="29" cy="29" r="28.5" className="fill-surface" />
            {LEFT.map((d, i) => seg(d, (marks?.mine?.stars ?? 0) > i, me.color, `l${i}`))}
            {RIGHT.map((d, i) => seg(d, (marks?.theirs?.stars ?? 0) > i, partner?.color ?? 'transparent', `r${i}`))}
          </svg>
          <span className={cx('relative font-display text-xl leading-none', p.frontier ? 'text-tone' : 'text-ink')}>{n}</span>
          {(marks?.mine || marks?.theirs) && (
            <span className="absolute inset-x-1.5 -bottom-2 flex justify-between text-[0.625rem] font-extrabold leading-none" aria-hidden="true">
              <span className={cx('rounded-pill bg-surface px-1 py-0.5', !marks.mine && 'invisible')}>{me.name.slice(0, 1).toUpperCase()}</span>
              <span className={cx('rounded-pill bg-surface px-1 py-0.5', !marks.theirs && 'invisible')}>{partner?.name.slice(0, 1).toUpperCase()}</span>
            </span>
          )}
          {paired && (
            <motion.span
              key={p.stamp ?? 'still'}
              className="absolute -top-2.5 left-1/2 -ml-[11px]" aria-hidden="true"
              initial={p.stamp === null ? false : { y: -40, scale: 1.9, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 420, damping: 13, delay: (p.stamp ?? 0) * 0.35 + 0.3 }}
            >
              <GoldPin size={22} />
            </motion.span>
          )}
          {p.frontier && <span className="absolute -top-3 rounded-pill bg-tone px-2 py-0.5 text-[0.6875rem] font-extrabold leading-tight text-tone-ink" aria-hidden="true">next</span>}
        </>
      )}
      {p.choppy && <Waves size={18} strokeWidth={2.8} aria-hidden="true" className={cx('absolute -right-2 -top-1', p.open ? 'text-primary' : 'text-ink-3')} />}
      {p.passed && (
        <span className="absolute -left-4 -top-1 rounded-pill border-2 border-surface p-1" style={{ background: partner?.color }} aria-hidden="true">
          <Flag size={12} strokeWidth={3} className="text-[#22303C]" />
        </span>
      )}
    </button>
  );
});
