// The lifetime count of days with both partners in them (spec 4.3). It only grows.
import { useEffect, useRef, useState } from 'react';
import { useSession } from '@/core/sdk';
import { num } from '@/core/copy';
import { useReducedMotion } from '@/core/fx';
import { useTideChart } from '../hooks';
import { t } from '../strings';
import { ShellMark } from './art';

/** The shown number; `rose` is true for a moment after it went up. */
function useRising(value: number): boolean {
  const before = useRef(value);
  const [rose, setRose] = useState(false);
  useEffect(() => {
    const up = value > before.current && before.current > 0;
    before.current = value;
    if (!up) return;
    setRose(true);
    const timer = setTimeout(() => setRose(false), 700);
    return () => clearTimeout(timer);
  }, [value]);
  return rose;
}

export function TogetherDays({ size = 'sm' }: { size?: 'sm' | 'lg' }) {
  const { togetherDays, nextMilestone } = useTideChart();
  const { partner } = useSession();
  return <DaysCount size={size} n={togetherDays} next={nextMilestone} paired={partner !== null} />;
}

export function DaysCount({ size, n: togetherDays, next: nextMilestone, paired: partner }: {
  size: 'sm' | 'lg'; n: number; next: number; paired: boolean;
}) {
  const rose = useRising(togetherDays);
  const calm = useReducedMotion();
  const number = (
    <span
      className="inline-block font-display font-bold tabular-nums text-ink transition-transform duration-300 ease-squish"
      style={{ transform: rose && !calm ? 'scale(1.18)' : undefined }}
    >
      {num(togetherDays)}
    </span>
  );
  if (size === 'sm') {
    return (
      <span
        className="inline-flex w-fit max-w-full items-center gap-[8px] rounded-pill bg-shell-soft py-1.5 pl-[10px] pr-[14px] text-[0.95rem] text-ink"
        role="img" aria-label={t('days.aria', { n: togetherDays })}
      >
        <ShellMark mark="both" size={20} />
        <span className="text-lg leading-none">{number}</span>
        <span className="min-w-0 font-semibold leading-tight">{t('days.label', { n: togetherDays })}</span>
      </span>
    );
  }
  return (
    <div className="flex flex-col items-center gap-1 text-center">
      <span className="text-[3.5rem] leading-none">{number}</span>
      <span className="font-display text-xl font-semibold text-ink">{t('days.label', { n: togetherDays })}</span>
      <p className="text-[0.95rem] text-ink-2">{t(!partner ? 'days.floating' : togetherDays === 0 ? 'days.zero' : 'days.sub')}</p>
      {partner && <p className="text-sm font-semibold text-ink-2">{t('days.next', { n: nextMilestone })}</p>}
    </div>
  );
}
