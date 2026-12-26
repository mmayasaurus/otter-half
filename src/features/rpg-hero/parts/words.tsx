import type { JSX } from 'react';
import { cx } from '@/core/ui';
import type { MarkId } from '@/kits/rpg-engine';
import { MarkChip } from '@/kits/rpg-ui';

/** A line with one part in bold: "Seawall Whipping when you open". */
export function Bold({ text, bold }: { text: string; bold: string }): JSX.Element {
  const at = text.indexOf(bold);
  if (at < 0) return <>{text}</>;
  return <>{text.slice(0, at)}<strong className="font-bold text-ink">{bold}</strong>{text.slice(at + bold.length)}</>;
}

export function Marks({ label, marks }: { label: string; marks: readonly MarkId[] }): JSX.Element {
  return (
    <span className="inline-flex flex-wrap items-center gap-1 text-xs font-bold text-ink-2">
      {label}{marks.map((m) => <MarkChip key={m} mark={m} size="sm" />)}
    </span>
  );
}

/** Names a small block without a box around it. */
export function Label({ children, className }: { children: string; className?: string }): JSX.Element {
  return <h3 className={cx('font-display text-base leading-tight font-semibold', className)}>{children}</h3>;
}
