// Small shared pieces used across the shell's screens.
import type { CSSProperties, ReactNode } from 'react';
import { cx } from '@/core/ui';
import type { Category, Feature } from '@/core/registry';
import { badgeLabel } from '../logic/inbox';

/** Tailwind classes per category (written out in full so the compiler sees them). */
export const CATEGORY_STYLE: Record<Category, { soft: string; text: string; solid: string; ring: string }> = {
  cove: { soft: 'bg-cove-soft', text: 'text-cove', solid: 'bg-cove text-cove-ink', ring: 'border-cove' },
  together: { soft: 'bg-together-soft', text: 'text-together', solid: 'bg-together text-together-ink', ring: 'border-together' },
  play: { soft: 'bg-play-soft', text: 'text-play', solid: 'bg-play text-play-ink', ring: 'border-play' },
  adventure: { soft: 'bg-adventure-soft', text: 'text-adventure', solid: 'bg-adventure text-adventure-ink', ring: 'border-adventure' },
  system: { soft: 'bg-primary-soft', text: 'text-primary', solid: 'bg-primary text-primary-ink', ring: 'border-primary' },
};

/** A pebble shape: corners cut a little unevenly, like something worn smooth by the sea. */
export const PEBBLE: CSSProperties = { borderRadius: '42% 58% 55% 45% / 52% 44% 56% 48%' };

/** A feature's emoji on a tinted pebble. */
export function FeatureIcon({ feature, size = 48, className }: { feature: Pick<Feature, 'icon' | 'category'>; size?: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cx('grid shrink-0 place-items-center leading-none', CATEGORY_STYLE[feature.category].soft, className)}
      style={{ ...PEBBLE, width: size, height: size, fontSize: Math.round(size * 0.52) }}
    >
      {feature.icon}
    </span>
  );
}

/** The little number on a tile or tab. Renders nothing for zero. */
export function CountDot({ count, className, label }: { count: number; className?: string; label?: string }) {
  const text = badgeLabel(count);
  if (!text) return null;
  return (
    <span
      className={cx(
        'nums grid h-[1.15rem] min-w-[1.15rem] place-items-center rounded-pill bg-accent px-1 text-[0.68rem] font-extrabold leading-none text-accent-ink',
        className,
      )}
    >
      <span aria-hidden="true">{text}</span>
      <span className="sr-only">{label ?? `${count} new`}</span>
    </span>
  );
}

/** A quiet heading above a block on Home and in Settings. */
export function BlockTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-2.5 flex min-h-7 items-center justify-between gap-3 px-1">
      <h2 className="font-display text-[1.18rem] font-semibold leading-tight text-ink">{children}</h2>
      {action && <div className="-my-2">{action}</div>}
    </div>
  );
}

/** A text-only link-style button used for "See all" and similar. */
export function TextAction({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="-my-2 whitespace-nowrap rounded-pill px-2 py-2 text-sm font-bold text-primary underline-offset-4 active:underline">
      {children}
    </button>
  );
}

/** Join a title and a detail into one line without doubling punctuation: "Your move. Sam played e4". */
export function sentence(title: string, detail?: string | null): string {
  const a = title.trim();
  const b = (detail ?? '').trim();
  if (!b) return a;
  return /[.!?…:]$/.test(a) ? `${a} ${b}` : `${a}. ${b}`;
}
