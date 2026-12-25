// Small shared pieces: the urchin counter, paw pads, the clock, the otter's line and the two-tone bar.
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { cx, formatDuration } from '@/core/ui';

const SPIKES = Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2);

export function UrchinIcon({ size = 20, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className={cx('flex-none', className)}>
      <g stroke="var(--oh-adventure)" strokeWidth="2" strokeLinecap="round">
        {SPIKES.map((a) => <line key={a} x1={12 + Math.cos(a) * 6} y1={12 + Math.sin(a) * 6} x2={12 + Math.cos(a) * 10.6} y2={12 + Math.sin(a) * 10.6} />)}
      </g>
      <circle cx="12" cy="12" r="7" fill="var(--oh-adventure)" />
      <path d="M7.8 12q1.7 1.8 3.4 0M12.8 12q1.7 1.8 3.4 0" stroke="var(--oh-surface)" strokeWidth="1.4" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function UrchinCount({ left }: { left: number }) {
  return (
    <span className="flex flex-none items-center gap-1" data-testid="uh-urchins" aria-label={`${left} urchins unmarked`} role="img">
      <UrchinIcon />
      <span className="font-display text-lg leading-none nums" aria-hidden="true">{left}</span>
    </span>
  );
}

export function PawPads({ ouches, limit }: { ouches: number; limit: number }) {
  return (
    <span className="flex flex-none items-center gap-0.5" role="img" aria-label={`${Math.min(ouches, limit)} of ${limit} ouches`} data-testid="uh-pads" data-ouches={ouches}>
      {Array.from({ length: limit }, (_, i) => {
        const on = i < ouches;
        return (
          <svg key={i} viewBox="0 0 24 24" width={18} height={18} aria-hidden="true">
            <g fill={on ? 'var(--oh-accent)' : 'none'} stroke={on ? 'var(--oh-accent)' : 'var(--oh-ink-3)'} strokeWidth="1.8">
              <ellipse cx="12" cy="16" rx="5.6" ry="4.6" />
              <circle cx="4.6" cy="10" r="2" /><circle cx="9.3" cy="5.8" r="2.1" /><circle cx="14.7" cy="5.8" r="2.1" /><circle cx="19.4" cy="10" r="2" />
            </g>
          </svg>
        );
      })}
    </span>
  );
}

/** Re-reads a clock four times a second without redrawing anything else. */
export function useTicking(read: () => number, running: boolean): number {
  const [ms, setMs] = useState(read);
  useEffect(() => {
    setMs(read());
    if (!running) return undefined;
    const timer = setInterval(() => setMs(read()), 250);
    return () => clearInterval(timer);
  }, [read, running]);
  return ms;
}

export function TideClock({ read, running }: { read: () => number; running: boolean }) {
  const ms = useTicking(read, running);
  return <span className="flex-none font-display text-lg leading-none nums" data-testid="uh-clock">{formatDuration(ms, 'clock', 'floor')}</span>;
}

/** One line above the board, as if the otter said it. The space is reserved, so the board never jumps. */
export function SpeechLine({ text, loud }: { text: ReactNode; loud?: boolean }) {
  const still = useReducedMotion();
  return (
    <div className="flex h-11 flex-none items-center justify-center px-4" data-testid="uh-line">
      <AnimatePresence mode="popLayout" initial={false}>
        {text && (
          <motion.p
            key={typeof text === 'string' ? text : 'node'}
            initial={{ opacity: 0, y: still ? 0 : 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.16 }}
            className={cx('max-w-full text-balance rounded-card px-3 py-1 text-center text-sm font-semibold leading-tight', loud ? 'bg-accent-soft text-ink' : 'text-ink-2')}
          >
            {text}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Who opened how much: two colours, no numbers. */
export function PawsBar({ mine, theirs, colors, label, className }: { mine: number; theirs: number; colors: [string, string]; label: string; className?: string }) {
  const total = mine + theirs;
  const share = total === 0 ? 50 : (mine / total) * 100;
  return (
    <div role="img" aria-label={label} className={cx('flex h-3 overflow-hidden rounded-pill border border-line-strong bg-surface-2', className)}>
      {total > 0 && (
        <>
          <span style={{ width: `${share}%`, background: colors[0] }} />
          <span className="flex-1" style={{ background: colors[1] }} />
        </>
      )}
    </div>
  );
}
