import { useMemo } from 'react';
import { ChevronRight } from 'lucide-react';
import { useReducedMotion } from '@/core/fx';
import { Section, cx } from '@/core/ui';
import { Shell, ShellOutline } from '../art/Shells';
import { useWays } from '../hooks/useWays';
import { shoreCountLabel, stripPreview } from '../logic/shoreline';
import type { ShoreDay } from '../logic/shoreline';

const SHELL_PX = 27;

export function ShorelineStrip({ days }: { days: ShoreDay[] }) {
  const { enter } = useWays();
  const still = useReducedMotion();
  const spots = useMemo(() => stripPreview(days), [days]);
  const newest = spots.at(-1);
  return (
    <Section title="Shoreline">
      <button
        type="button" onClick={() => enter('/shoreline')} data-testid="shore-strip"
        className="block w-full overflow-hidden rounded-card border border-line text-left dip-sand"
      >
        {newest ? (
          <span className="flex items-center gap-2 px-4 pt-3">
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block font-bold text-ink" data-testid="shore-count">{shoreCountLabel(days.length)}</span>
              <span className="block text-sm text-ink-2">Walk the shoreline</span>
            </span>
            <ChevronRight className="size-5 flex-none text-ink-2" aria-hidden="true" />
          </span>
        ) : (
          <span className="flex items-center gap-3 px-4 pt-4">
            <ShellOutline size={40} className="flex-none -rotate-12" />
            <span className="min-w-0 text-ink">Your beach starts with the first day you both dip.</span>
          </span>
        )}
        <span className={cx('relative mt-1 block', newest ? 'h-[74px]' : 'h-9')} aria-hidden="true">
          <svg viewBox="0 0 340 74" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-[74px] w-full">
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
      </button>
    </Section>
  );
}
