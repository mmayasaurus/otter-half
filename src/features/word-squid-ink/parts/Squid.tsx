// The squid who got to the note first. Two colours, eight arms, one expression at a time.
import { cx } from '@/core/ui';

export type SquidMood = 'idle' | 'pleased' | 'sheepish';

const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
/** Where the eyes go for a key, -1 to 1 across the keyboard. */
export function gazeOf(key: string | null): number {
  const row = ROWS.find((r) => key && r.includes(key));
  return row && key ? (row.indexOf(key) / (row.length - 1)) * 2 - 1 : 0;
}

export function Squid({ mood = 'idle', lookAt = null, size = 56, className }: { mood?: SquidMood; lookAt?: string | null; size?: number; className?: string }) {
  const gaze = gazeOf(lookAt);
  return (
    <svg viewBox="0 0 64 72" width={(size * 64) / 72} height={size} className={cx('text-pearl', className)} aria-hidden="true">
      <g className="sq-bob">
        <g key={mood} className={mood === 'idle' ? undefined : 'sq-mood'}>
          <g fill="none" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round">
            <path d="M18 46c-3 6-9 6-10 13" /><path d="M24 49c-1 7-6 9-5 17" /><path d="M32 50c0 7-1 11 0 18" /><path d="M40 49c1 7 6 9 5 17" /><path d="M46 46c3 6 9 6 10 13" />
          </g>
          <path d="M32 3C20 10 14 20 14 33c0 11 7 18 18 18s18-7 18-18C50 20 44 10 32 3z" fill="currentColor" />
          <path d="M16 20C9 18 7 23 5 29c5 1 8 0 10-1zM48 20c7-2 9 3 11 9-5 1-8 0-10-1z" fill="currentColor" />
          <path d="M26 13c-3 3-5 7-6 11" fill="none" stroke="var(--oh-pearl-ink)" strokeOpacity="0.45" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="24.5" cy="34" r="5.6" fill="var(--oh-pearl-ink)" /><circle cx="39.5" cy="34" r="5.6" fill="var(--oh-pearl-ink)" />
          <g className="sq-eyes" fill="var(--oh-pearl)" style={{ transform: `translate(${gaze * 2.4}px, ${lookAt ? 2 : 0}px)` }}>
            <circle cx="24.5" cy="34" r="2.7" /><circle cx="39.5" cy="34" r="2.7" />
          </g>
          {mood === 'pleased' && <path d="M27 43q5 5 10 0" fill="none" stroke="var(--oh-pearl-ink)" strokeWidth="2.4" strokeLinecap="round" />}
          {mood === 'idle' && <path d="M29.5 44h5" stroke="var(--oh-pearl-ink)" strokeWidth="2.4" strokeLinecap="round" />}
          {mood === 'sheepish' && (
            <>
              <path d="M28.5 45q1.8-2.4 3.5 0t3.5 0" fill="none" stroke="var(--oh-pearl-ink)" strokeWidth="2.2" strokeLinecap="round" />
              <path d="M19 26.5l7-2M45 26.5l-7-2" stroke="var(--oh-pearl-ink)" strokeWidth="2.2" strokeLinecap="round" />
            </>
          )}
        </g>
      </g>
    </svg>
  );
}
