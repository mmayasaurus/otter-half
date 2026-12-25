// Feedback: Badge, ProgressBar, ProgressRing, EmptyState, Spinner, Skeleton, Countdown, TimeAgo, Currency.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { now } from '@/core/sdk';
import { cx, type Tone } from './internal';
import { formatCount, formatDate, formatDuration, formatRelative, formatTime, type DurationStyle } from './format';
import { renderIcon, type IconLike } from './icon';

/* ------------------------------------------------ Badge ------------------------------------------------ */

export interface BadgeProps {
  children?: ReactNode;
  /** A number instead of children: hidden at 0, capped at `max`. */
  count?: number;
  /** Default 99 → '99+'. */
  max?: number;
  /** Just a dot. Give it a `label`. */
  dot?: boolean;
  icon?: IconLike;
  tone?: Tone;
  /** 'soft' (default) · 'solid' for counts that want attention · 'outline'. */
  variant?: 'soft' | 'solid' | 'outline';
  /** What a dot or a bare number means, for screen readers. */
  label?: string;
  className?: string;
}

export function Badge({ children, count, max = 99, dot, icon, tone, variant = 'soft', label, className }: BadgeProps) {
  if (count !== undefined && !(count > 0) && !dot) return null;
  const text = count !== undefined ? (count > max ? `${max}+` : String(count)) : children;
  return (
    <span
      className={cx('oh-badge', className)}
      data-tone={tone}
      data-variant={variant}
      data-dot={dot ? 'true' : undefined}
      data-count={count !== undefined ? 'true' : undefined}
      role={dot && label ? 'img' : undefined}
      aria-label={dot ? label : undefined}
    >
      {!dot && (
        <>
          {renderIcon(icon ?? null)}
          {label ? <span aria-hidden="true">{text}</span> : text}
          {label && <span className="oh-sr">{label}</span>}
        </>
      )}
    </span>
  );
}

/* ------------------------------------------------ Progress ------------------------------------------------ */

export function progressFraction(value: number, max: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(max) || max <= 0) return 0;
  return Math.min(1, Math.max(0, value / max));
}

export interface ProgressBarProps {
  /** 0 … `max`. */
  value: number;
  /** Default 1, so a 0–1 fraction works as is. */
  max?: number;
  /** Required for screen readers: what is progressing. */
  label: string;
  /** Show the percentage (`true`) or your own text ('3 of 10') on the right. */
  showValue?: boolean | string;
  size?: 'sm' | 'md' | 'lg';
  tone?: Tone;
  className?: string;
}

export function ProgressBar({ value, max = 1, label, showValue, size = 'md', tone, className }: ProgressBarProps) {
  const f = progressFraction(value, max);
  const percent = Math.round(f * 100);
  const text = typeof showValue === 'string' ? showValue : `${percent}%`;
  return (
    <div className={cx('oh-progress', className)} data-size={size} data-tone={tone}>
      <div className="oh-progress__track" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-valuetext={text}>
        <div className="oh-progress__fill" data-some={f > 0 ? 'true' : undefined} style={{ width: `${f * 100}%` }} />
      </div>
      {showValue && (
        <span className="oh-progress__value" aria-hidden="true">
          {text}
        </span>
      )}
    </div>
  );
}

export interface ProgressRingProps {
  value: number;
  max?: number;
  label: string;
  /** Diameter in px. Default 56. */
  size?: number;
  /** Ring width in px. Default about a ninth of the size. */
  stroke?: number;
  tone?: Tone;
  /** Centre content: a number, an emoji, an OtterAvatar. */
  children?: ReactNode;
  className?: string;
}

export function ProgressRing({ value, max = 1, label, size = 56, stroke, tone, children, className }: ProgressRingProps) {
  const f = progressFraction(value, max);
  const w = stroke ?? Math.max(3, Math.round(size / 9));
  const r = (size - w) / 2;
  const c = 2 * Math.PI * r;
  const percent = Math.round(f * 100);
  return (
    <span
      className={cx('oh-ring', className)}
      data-tone={tone}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle className="oh-ring__track" cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={w} />
        <circle
          className="oh-ring__arc"
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={w}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - f)}
          opacity={f > 0 ? 1 : 0}
        />
      </svg>
      {children != null && (
        <span className="oh-ring__center" style={{ fontSize: size * 0.28 }}>
          {children}
        </span>
      )}
    </span>
  );
}

/* ------------------------------------------------ EmptyState ------------------------------------------------ */

export interface EmptyStateProps {
  /** An emoji, a Lucide icon or an <OtterAvatar/>. */
  icon?: IconLike;
  title: ReactNode;
  body?: ReactNode;
  /** Usually one Button. */
  action?: ReactNode;
  /** Smaller, for inside a Card or Sheet. */
  compact?: boolean;
  tone?: Tone;
  className?: string;
}

export function EmptyState({ icon, title, body, action, compact, tone, className }: EmptyStateProps) {
  return (
    <div className={cx('oh-empty', className)} data-compact={compact ? 'true' : undefined} data-tone={tone}>
      {icon != null && icon !== false && (
        <div className="oh-empty__icon" aria-hidden="true">
          {renderIcon(icon)}
        </div>
      )}
      <h2 className="oh-empty__title">{title}</h2>
      {body != null && body !== false && <p className="oh-empty__body">{body}</p>}
      {action != null && action !== false && <div className="oh-empty__action">{action}</div>}
    </div>
  );
}

/* ------------------------------------------------ Spinner, Skeleton ------------------------------------------------ */

export interface SpinnerProps {
  /** Px. Default 24. */
  size?: number;
  /** Announced to screen readers. Default 'Loading'. */
  label?: string;
  /** Use the surrounding text colour instead of the tone. */
  inherit?: boolean;
  className?: string;
}

/** Three rising bubbles. Only for waits the person caused; synced data shows from cache at once. */
export function Spinner({ size = 24, label = 'Loading', inherit, className }: SpinnerProps) {
  return (
    <span className={cx('oh-spinner', className)} role="status" data-inherit={inherit ? 'true' : undefined} style={{ ['--spin-size' as string]: `${size}px` }}>
      <i />
      <i />
      <i />
      <span className="oh-sr">{label}</span>
    </span>
  );
}

export interface SkeletonProps {
  /** 'block' (default) · 'text' (use `lines`) · 'circle' · 'card'. */
  variant?: 'block' | 'text' | 'circle' | 'card';
  width?: number | string;
  height?: number | string;
  /** For 'text': number of lines; the last one is shorter. */
  lines?: number;
  className?: string;
  style?: CSSProperties;
}

/** A shimmering stand-in for content that is on its way. */
export function Skeleton({ variant = 'block', width, height, lines = 1, className, style }: SkeletonProps) {
  if (variant === 'text' && lines > 1) {
    return (
      <span aria-hidden="true" className={cx('block', className)} style={{ width, ...style }}>
        {Array.from({ length: lines }, (_, i) => (
          <span key={i} className="oh-skeleton" data-variant="text" style={{ width: i === lines - 1 ? '62%' : '100%' }} />
        ))}
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      className={cx('oh-skeleton', className)}
      data-variant={variant}
      style={{ width, height: height ?? (variant === 'circle' ? width : undefined), ...style }}
    />
  );
}

/* ------------------------------------------------ Time ------------------------------------------------ */

/** Re-renders on a schedule and returns the server-synchronised time. `next` gives ms until the next change (null = stop). */
function useTicker(next: (t: number) => number | null): number {
  const [t, setT] = useState(() => now());
  const fn = useRef(next);
  fn.current = next;
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      const wait = fn.current(now());
      if (wait === null) return;
      timer = setTimeout(tick, Math.min(Math.max(wait, 50), 3_600_000));
    };
    const tick = () => {
      setT(now());
      schedule();
    };
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      clearTimeout(timer);
      tick();
    };
    tick();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);
  return t;
}

export interface CountdownProps {
  /** The moment to count down to, epoch ms on the server clock (`now() + …`). */
  to: number;
  /** Called once when it reaches zero (also when it mounts already past). */
  onEnd?: () => void;
  /** 'clock' 4:05 (default) · 'short' 4m 5s · 'long' 4 minutes. */
  format?: DurationStyle;
  /** Turn red for the last n ms. */
  urgentUnder?: number;
  /** Shown at zero instead of 0:00. */
  doneLabel?: ReactNode;
  className?: string;
}

export function Countdown({ to, onEnd, format = 'clock', urgentUnder, doneLabel, className }: CountdownProps) {
  return <CountdownInner key={to} to={to} onEnd={onEnd} format={format} urgentUnder={urgentUnder} doneLabel={doneLabel} className={className} />;
}

function CountdownInner({ to, onEnd, format = 'clock', urgentUnder, doneLabel, className }: CountdownProps) {
  const t = useTicker((n) => {
    const left = to - n;
    if (left <= 0) return null;
    return left % 1000 || 1000;
  });
  const left = Math.max(0, to - t);
  const done = left <= 0;
  const end = useRef(onEnd);
  end.current = onEnd;
  const fired = useRef(false);
  useEffect(() => {
    if (!done || fired.current) return;
    fired.current = true;
    end.current?.();
  }, [done]);
  return (
    <span className={cx('oh-count', className)} role="timer" data-format={format} data-urgent={!done && urgentUnder !== undefined && left <= urgentUnder ? 'true' : undefined}>
      {done && doneLabel !== undefined ? doneLabel : formatDuration(left, format, 'ceil')}
    </span>
  );
}

export interface TimeAgoProps {
  /** Epoch ms. */
  ts: number;
  className?: string;
}

/** '5 min ago', kept fresh while it is on screen. */
export function TimeAgo({ ts, className }: TimeAgoProps) {
  const t = useTicker((n) => (Math.abs(n - ts) < 3_600_000 ? 20_000 : 300_000));
  if (!Number.isFinite(ts)) return null;
  return (
    <time dateTime={new Date(ts).toISOString()} title={`${formatDate(ts, t)}, ${formatTime(ts)}`} className={className}>
      {formatRelative(ts, t)}
    </time>
  );
}

/* ------------------------------------------------ Currency ------------------------------------------------ */

export type CurrencyKind = 'shells' | 'pearls';

/** The Shell coin or the Pearl on its own. */
export function CurrencyIcon({ kind, size = 20, className }: { kind: CurrencyKind; size?: number; className?: string }) {
  return kind === 'shells' ? (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <path d="M12 21.4 8.9 20.2C3.4 17.6 1.2 9.9 4.6 6 6.2 3.1 9.4 2.4 12 2.4s5.8.7 7.4 3.6c3.4 3.9 1.2 11.6-4.3 14.2Z" fill="#f5c24b" stroke="#a86f00" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M12 19.4V5.2M10.4 19 6.6 8M13.6 19l3.8-11" stroke="#b97d08" strokeWidth="1.5" strokeLinecap="round" fill="none" />
      <path d="M8.4 20h7.2" stroke="#a86f00" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  ) : (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <circle cx="12" cy="12" r="9.4" fill="#d9c8f6" stroke="#7455b8" strokeWidth="1.5" />
      <path d="M19.6 13.2c-.6 4-3.6 6.6-7.4 6.6-2 0-3.8-.8-5-2 5.4 1 10-.8 12.4-4.6Z" fill="#b59be6" />
      <path d="M7 10.8c.5-2.3 2-3.9 4.2-4.4" stroke="#fff" strokeWidth="2.3" strokeLinecap="round" fill="none" />
      <circle cx="15.4" cy="7.9" r="1.1" fill="#fff" />
    </svg>
  );
}

export interface CurrencyProps {
  kind: CurrencyKind;
  amount: number;
  size?: 'sm' | 'md' | 'lg';
  /** On a tinted pill (headers, price tags). */
  pill?: boolean;
  /** Write out 'Shells' / 'Pearls'. */
  showLabel?: boolean;
  /** '+5' for gains. */
  signed?: boolean;
  className?: string;
}

export function Currency({ kind, amount, size = 'md', pill, showLabel, signed, className }: CurrencyProps) {
  const one = Math.abs(amount) === 1;
  const word = kind === 'shells' ? (one ? 'Shell' : 'Shells') : one ? 'Pearl' : 'Pearls';
  const text = `${signed && amount > 0 ? '+' : ''}${formatCount(amount)}`;
  return (
    <span className={cx('oh-currency', className)} data-size={size} data-pill={pill ? 'true' : undefined} data-tone={kind === 'shells' ? 'shell' : 'pearl'}>
      <CurrencyIcon kind={kind} />
      <span className="oh-currency__amount">{text}</span>{' '}
      <span className={showLabel ? 'oh-currency__label' : 'oh-sr'}>{word}</span>
    </span>
  );
}
