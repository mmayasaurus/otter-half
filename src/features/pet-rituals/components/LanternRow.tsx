// One small thing of Lantern Hour: a lantern to light, or (with children) a row that opens in place.
import type { ReactNode } from 'react';
import { cx } from '@/core/ui';
import { LANTERN_COPY } from '../content/lantern';
import type { LanternItem } from '../content/lantern';
import { LanternBulb } from './LanternGarland';
import './rituals.css';

export interface LanternRowProps {
  item: LanternItem;
  ticked: boolean;
  onToggle(): void;
  /** Set for a row that opens instead of lighting. */
  open?: boolean;
  children?: ReactNode;
}
export function LanternRow({ item, ticked, onToggle, open, children }: LanternRowProps): ReactNode {
  return (
    <li className={cx('rt @container rounded-card border border-line bg-surface shadow-card', ticked && 'rt-row--lit')} data-row={item.id}>
      <button type="button" aria-pressed={open === undefined ? ticked : undefined} aria-expanded={open} onClick={onToggle}
        className="flex min-h-16 w-full items-center gap-3 rounded-card px-3 py-2 text-left">
        <svg className="h-[48px] w-[44px] shrink-0" viewBox="-20 -10 40 46" aria-hidden="true"><g className="rt-bulb" data-lit={ticked || undefined}><LanternBulb lit={ticked} /></g></svg>
        <span className="min-w-0 flex-1">
          <span className="block font-bold text-ink">{item.label}</span>
          <span className="block text-sm text-ink-2">{item.hint}</span>
        </span>
        <span className="sr-only" aria-live="polite">{ticked ? LANTERN_COPY.lit : LANTERN_COPY.notLit}</span>
        <span aria-hidden="true" className="hidden text-xl @2xs:block">{item.icon}</span>
      </button>
      {children && <div className="px-3 pb-3">{children}</div>}
    </li>
  );
}
