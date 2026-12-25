import { useMemo } from 'react';
import { ChevronRight } from 'lucide-react';
import { useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Section, cx } from '@/core/ui';
import { Shell } from '../art/Shells';
import { shoreCountLabel, stripPreview } from '../logic/shoreline';
import type { ShoreDay } from '../logic/shoreline';

const SHELL_PX = 27;

export function ShorelineStrip({ days }: { days: ShoreDay[] }) {
  const nav = useNav();
  const still = useReducedMotion();
  const spots = useMemo(() => stripPreview(days), [days]);
  const newest = spots.at(-1);
  return (
    <Section title="Shoreline">
      <button
        type="button" onClick={() => nav.go('/shoreline')} data-testid="shore-strip"
        className="block w-full overflow-hidden rounded-card border border-line bg-shell-soft text-left"
      >
        <span className="flex items-center justify-between gap-2 px-4 pt-3">
          {days.length > 0 && <span className="font-bold text-ink" data-testid="shore-count">{shoreCountLabel(days.length)}</span>}
          <span className="ml-auto flex flex-none items-center text-sm font-bold text-ink-2">
            Walk the shoreline<ChevronRight className="size-4" aria-hidden="true" />
          </span>
        </span>
        <span className="relative mt-1 block h-[74px]" aria-hidden="true">
          <svg viewBox="0 0 340 74" preserveAspectRatio="none" className="absolute inset-0 size-full">
            <path d="M0 58 Q30 48 60 57 T120 57 T180 57 T240 57 T300 57 T360 57 V74 H0 Z" fill="var(--oh-cove)" opacity="0.22" />
            <path d="M0 65 Q30 56 60 64 T120 64 T180 64 T240 64 T300 64 T360 64 V74 H0 Z" fill="var(--oh-cove)" opacity="0.4" />
          </svg>
          {spots.map((s) => (
            <span
              key={s.raftDay} className="absolute" style={{ left: `calc(${s.x * 100}% - ${SHELL_PX / 2}px)`, top: s.y - 6 }}
            >
              {s === newest && <span className={cx('absolute -inset-1.5 rounded-pill bg-surface opacity-70', !still && 'dip-glint')} />}
              <Shell shape={s.shape} tone={s.tone} rot={s.rot} size={SHELL_PX * s.scale} className="relative" />
            </span>
          ))}
        </span>
        {days.length === 0 && <span className="block px-4 pb-3 pt-1 text-sm text-ink-2">Your beach starts with the first day you both dip.</span>}
      </button>
    </Section>
  );
}
