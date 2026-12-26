import type { JSX, ReactNode } from 'react';
import { cx } from '@/core/ui';

/** The quay a Tender stands on: sky, two rows of water and planks, all from the theme's own colors. */
export function Backdrop({ children, className }: { children: ReactNode; className?: string }): JSX.Element {
  return (
    <div className={cx('relative isolate overflow-hidden bg-cove-soft', className)}>
      <svg aria-hidden className="absolute inset-0 -z-10 size-full" viewBox="0 0 400 168" preserveAspectRatio="xMidYMax slice">
        <circle cx="318" cy="40" r="19" className="fill-shell-soft dark:fill-shell dark:opacity-70" />
        <g className="fill-surface opacity-65 dark:fill-ink dark:opacity-15">
          <path d="M48 38c4-11 19-12 24-3 9-4 17 2 16 9H40c-3 0-2-6 8-6Z" />
          <path d="M214 24c3-7 13-8 17-2 6-2 11 1 11 6h-34c-2 0-2-4 6-4Z" />
        </g>
        <path d="M-10 92c22-7 44-7 66 0s44 7 66 0 44-7 66 0 44 7 66 0 44-7 66 0 44 7 66 0 44-7 66 0v80H-10Z" fill="var(--oh-cove)" opacity=".2" />
        <path d="M-30 108c22-7 44-7 66 0s44 7 66 0 44-7 66 0 44 7 66 0 44-7 66 0 44 7 66 0 44-7 66 0v64H-30Z" fill="var(--oh-cove)" opacity=".22" />
        <path d="M0 134h400v40H0Z" fill="var(--oh-surface-2)" />
        <path d="M0 134h400M0 152h400M58 134v18M146 134v18M242 134v18M338 134v18M22 152v20M104 152v20M198 152v20M296 152v20M382 152v20" stroke="var(--oh-line-strong)" strokeOpacity=".35" strokeWidth="1.5" />
      </svg>
      {children}
    </div>
  );
}
