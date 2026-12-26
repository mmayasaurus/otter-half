// The partner's recorded run, gliding along next to mine. Decoration only: it makes no sound.
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { cx, DEFAULT_OTTER_LOOK, OtterAvatar } from '@/core/ui';
import { ghostIndexAt, scoreAfter } from '../ghost';
import { duoLine, fill, S } from '../strings';
import type { GhostBarProps } from '../types';
import { useDuoMembers } from './members';

export function GhostBar({ run, elapsedMs, member, label, myScore, scale, compact = false }: GhostBarProps) {
  const { me, partner } = useDuoMembers();
  const still = useReducedMotion();
  const ghost = member ?? (me && run.by === me.id ? me : partner);

  const count = ghostIndexAt(run, elapsedMs);
  const done = elapsedMs >= run.durationMs;
  const score = done ? run.finalScore : scoreAfter(run, count);
  const max = Math.max(scale ?? Math.max(run.finalScore, myScore ?? 0), 1);
  const share = (n: number): number => Math.min(Math.max(n / max, 0), 1);

  const name = label ?? duoLine('ghost.label', '', { p: ghost?.name ?? '' });
  const shown = done && label === undefined ? duoLine('ghost.done', `${run.by}${run.durationMs}`, { p: ghost?.name ?? '' }) : name;
  // The otter is 24 px wide and must stay inside the track.
  const left = (n: number): string => `calc(${(share(n) * 100).toFixed(2)}% - ${(share(n) * 28).toFixed(2)}px + 2px)`;

  return (
    <div className={cx('min-w-0', compact && 'flex items-center gap-2')}>
      {!compact && (
        <div className="mb-1 flex items-baseline justify-between gap-3 text-sm" aria-hidden="true">
          <span className="min-w-0 truncate font-bold text-ink-2">{shown}</span>
          <span className="nums shrink-0 font-bold">{score}</span>
        </div>
      )}
      <div
        role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.min(Math.max(score, 0), max)}
        aria-label={fill(S.ghostPoints, { label: shown, n: score })}
        className={cx('relative min-w-0 grow rounded-pill bg-surface-2', compact ? 'h-[24px]' : 'h-[36px]')}
      >
        <span className="absolute inset-x-3 top-1/2 h-0 -translate-y-1/2 border-t-2 border-dotted border-line-strong/50" />
        <motion.span
          className="absolute inset-y-0 left-0 rounded-pill bg-cove-soft"
          initial={false} animate={{ width: `calc(${(share(score) * 100).toFixed(2)}% - ${(share(score) * 28).toFixed(2)}px + 28px)` }}
          transition={{ duration: still ? 0 : 0.25, ease: 'easeOut' }}
        />
        {myScore !== undefined && (
          <motion.span
            className="absolute inset-y-1 w-1.5 rounded-pill bg-primary" data-mine
            initial={false} animate={{ left: `calc(${(share(myScore) * 100).toFixed(2)}% - ${(share(myScore) * 28).toFixed(2)}px + 11px)` }}
            transition={{ duration: still ? 0 : 0.25, ease: 'easeOut' }}
          />
        )}
        <motion.span className="absolute top-1/2 -mt-[12px] h-[24px] w-[24px]" initial={false} animate={{ left: left(score) }} transition={{ duration: still ? 0 : 0.25, ease: 'easeOut' }}>
          {count > 0 && !done && !still && (
            <motion.span
              key={`ripple${count}`} className="absolute inset-0 rounded-pill border-2 border-cove"
              initial={{ scale: 0.8, opacity: 0.7 }} animate={{ scale: 1.7, opacity: 0 }} transition={{ duration: 0.5 }}
            />
          )}
          <motion.span
            key={still ? 'still' : count}
            className={cx('grid h-[24px] w-[24px] place-items-center overflow-hidden rounded-pill border border-dashed border-ink-3', done ? 'opacity-85' : 'opacity-60')}
            initial={false} animate={still || count === 0 ? { y: 0 } : { y: [0, -4, 0] }} transition={{ duration: 0.25 }}
          >
            <OtterAvatar look={ghost?.otter ?? DEFAULT_OTTER_LOOK} size={24} animated={false} mood={done ? 'sleepy' : 'calm'} />
          </motion.span>
        </motion.span>
      </div>
      {compact && <span className="nums min-w-6 shrink-0 text-right text-sm font-bold" aria-hidden="true">{score}</span>}
    </div>
  );
}
