// The few drawn marks of this module.
import { cx } from '@/core/ui';

export function WaveGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 16" aria-hidden="true" focusable="false" fill="none" className={cx('h-4 w-10', className)}>
      <path d="M1 11c4 0 5-6 9-6s4 5 8 5 5-6 9-6 4 5 8 5c1.7 0 2.8-.4 4-1.2" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

/** A tick that draws itself. */
export function TickGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false" fill="none" className={cx('tt-tick h-5 w-5', className)}>
      <path pathLength={1} d="M4 10.8 8.3 15 16 5.8" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CrossGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false" fill="none" className={cx('h-5 w-5', className)}>
      <path d="m5.5 5.5 9 9m0-9-9 9" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

/** A loop of rope: whole, or frayed once it has been used up. */
export function RopeGlyph({ frayed, className }: { frayed?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeLinecap="round"
      className={cx('h-6 w-6', frayed ? 'text-ink-3' : 'text-warn', className)}>
      {frayed ? (
        <>
          <path d="M12 21v-6" strokeWidth="3.2" />
          <path d="m12 15-4-5m4 5-1.3-7M12 15l1.5-6.5M12 15l4.5-4.5" strokeWidth="1.5" />
        </>
      ) : (
        <>
          <path d="M3 20C9.5 19 17.5 14.5 17.5 8.8a5.5 5.5 0 0 0-11 0C6.5 14.5 14.5 19 21 20" strokeWidth="3" strokeLinejoin="round" />
          <path d="m9 4.6 1.5 1.6m4.5-1.8-.8 2" stroke="var(--oh-surface)" strokeWidth="1.3" />
        </>
      )}
    </svg>
  );
}

/** A shell while a question is unanswered, a pearl once one of you knew it. */
export function ShellDot({ state }: { state: 'todo' | 'done' | 'pearl' | 'washed' }) {
  if (state === 'pearl') {
    return (
      <svg viewBox="0 0 28 28" aria-hidden="true" focusable="false" className="h-7 w-7 text-pearl">
        <circle cx="14" cy="14" r="10" fill="currentColor" fillOpacity="0.28" stroke="currentColor" strokeWidth="2.2" />
        <path d="M9.5 12.5a5 5 0 0 1 4-3.7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      </svg>
    );
  }
  const quiet = state === 'todo' || state === 'washed';
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" focusable="false" className={cx('h-7 w-7', quiet ? 'text-line-strong' : 'text-shell')} fill="none">
      <path d="M14 23.5 3.8 13.2C4 7.6 8.5 4 14 4s10 3.6 10.2 9.2L14 23.5Z" fill="currentColor" fillOpacity={quiet ? 0 : 0.28}
        stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeDasharray={state === 'washed' ? '3 3' : undefined} />
      <path d="M14 23V5.5M14 23 8.3 6.3M14 23l5.7-16.7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}
