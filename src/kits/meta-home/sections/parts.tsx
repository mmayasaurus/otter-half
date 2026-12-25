// Small shared pieces of the Float's sections.
import { useId } from 'react';
import type { ReactNode } from 'react';
import { cx } from '@/core/ui';

/** A section with its heading; the heading names the region. */
export function Block({ title, action, hidden, children, className }: {
  title: string;
  action?: ReactNode;
  /** Keep the heading for screen readers only. */
  hidden?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={className}>
      <div className={cx('flex min-h-9 items-center justify-between gap-3', hidden && 'sr-only')}>
        <h2 id={id} className="min-w-0 font-display text-[1.2rem] font-semibold leading-tight text-ink">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Quiet underlined-on-press text button with a full 44 px target. */
export function TextButton({ children, onClick, className, ...rest }: {
  children: ReactNode;
  onClick(): void;
  className?: string;
  'aria-expanded'?: boolean;
  'aria-label'?: string;
}) {
  return (
    <button type="button" onClick={onClick} {...rest} className={cx('-mx-2 inline-flex min-h-11 items-center gap-1.5 rounded-control px-2 text-[0.95rem] font-extrabold text-primary active:underline', className)}>
      {children}
    </button>
  );
}

/** A caption with "Got it": coach lines and the plain welcome card share it. */
export function Hint({ children, action, onAction }: { children: ReactNode; action: string; onAction(): void }) {
  return (
    <div className="flex items-center gap-2 rounded-[1.4rem_1.4rem_1.4rem_0.5rem] bg-primary-soft py-1 pl-4 pr-1.5 text-ink">
      <p className="min-w-0 flex-1 py-1.5 text-[0.95rem] leading-snug">{children}</p>
      <button type="button" onClick={onAction} className="min-h-11 shrink-0 rounded-pill px-3 font-extrabold text-primary active:underline">{action}</button>
    </div>
  );
}
