// Six one-tap otters above the message box (spec 4.7).
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { useWavesLeftToday } from '@/kits/us-common-kit';
import { TAP_COOLDOWN_MS } from '../model';
import type { QuickTapId } from '../model';
import { QUICK_TAPS } from '../content/quickTaps';

export function QuickTapTray({ onTap, invite, waves }: { onTap(tap: QuickTapId): void; invite: boolean; waves: boolean }): ReactElement {
  const reduced = useReducedMotion();
  const left = useWavesLeftToday();
  const [resting, setResting] = useState<ReadonlySet<QuickTapId>>(new Set());
  /** the same set, known before the next render: two fingers can be quicker than that */
  const busy = useRef(new Set<QuickTapId>());
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const all = timers.current;
    return () => all.forEach(clearTimeout);
  }, []);

  const tap = (id: QuickTapId): void => {
    if (busy.current.has(id)) return;
    busy.current.add(id);
    setResting((s) => new Set(s).add(id));
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      busy.current.delete(id);
      setResting((s) => {
        const next = new Set(s);
        next.delete(id);
        return next;
      });
    }, TAP_COOLDOWN_MS);
    timers.current.add(timer);
    onTap(id);
  };

  return (
    <motion.div
      className="scrollbar-none flex gap-2 overflow-x-auto px-4 py-0.5" role="group" aria-label="One-tap otters"
      animate={invite && !reduced ? { scale: [1, 1.04, 1] } : undefined} transition={{ duration: 0.7, delay: 0.8 }}
    >
      {QUICK_TAPS.map((q) => {
        const rest = resting.has(q.id);
        const dots = q.id === 'wave' && waves;
        return (
          <button
            key={q.id} type="button" onClick={() => tap(q.id)} aria-disabled={rest}
            aria-label={dots ? `${q.a11y}, ${left} left today` : q.a11y}
            className={cx(
              'relative inline-flex h-[clamp(44px,2.75rem,60px)] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-pill border border-line bg-surface px-3.5 text-sm font-bold text-ink transition-transform duration-150 active:scale-95',
              rest && 'text-ink-2',
            )}
          >
            <span aria-hidden="true" className="text-lg leading-none">{q.emoji}</span>
            <span aria-hidden="true">{q.chip}</span>
            {dots ? (
              <span aria-hidden="true" className="absolute inset-x-0 bottom-[4px] flex justify-center gap-[3px]">
                {[0, 1, 2].map((i) => <span key={i} className={cx('size-[4px] rounded-pill', i < left ? 'bg-primary' : 'bg-line-strong')} />)}
              </span>
            ) : null}
            {rest ? (
              <svg className="pointer-events-none absolute inset-0 size-full overflow-visible fill-none stroke-primary" aria-hidden="true">
                <motion.rect
                  x="0" y="0" width="100%" height="100%" rx="30" strokeWidth="2.5" strokeLinecap="round"
                  initial={{ pathLength: 1 }} animate={{ pathLength: 0 }} transition={{ duration: TAP_COOLDOWN_MS / 1000, ease: 'linear' }}
                />
              </svg>
            ) : null}
          </button>
        );
      })}
    </motion.div>
  );
}
