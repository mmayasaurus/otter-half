// The last seven days as seven shells (spec 4.4), and the sheet that explains them.
import { useEffect, useRef, useState } from 'react';
import { RewardChips } from '@/core/rewards';
import { Button, Sheet, cx } from '@/core/ui';
import { LABEL } from '@/core/copy';
import { useReducedMotion } from '@/core/fx';
import { onMoment } from '../ceremonies';
import { weekdayOf } from '../daykey';
import { useTideChart, useZonesDiffer } from '../hooks';
import { t } from '../strings';
import type { ChartDay, DayKey, RewardReceipt } from '../types';
import { ShellMark } from './art';
import { sounds } from './sound';
import { useSurface } from './surface';
import { TogetherDays } from './TogetherDays';

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
const INITIALS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;

export function dayAria(d: ChartDay): string {
  const weekday = WEEKDAYS[weekdayOf(d.day)];
  const label = t(d.before ? 'chart.day.before.aria' : `chart.day.${d.mark}.aria`, { weekday });
  return d.isToday ? t('chart.day.today.aria', { label }) : label;
}

/** Which shell is lighting right now, and the receipt to show with it. */
function useLighting(days: readonly ChartDay[]): { day: DayKey | null; receipt?: RewardReceipt } {
  const [lit, setLit] = useState<{ day: DayKey | null; receipt?: RewardReceipt }>({ day: null });
  useEffect(() => onMoment('both', (m) => {
    setLit({ day: m.day, receipt: m.receipt });
    sounds.lit();
  }), []);
  useEffect(() => {
    if (lit.day === null) return;
    const timer = setTimeout(() => setLit({ day: null }), 4200);
    return () => clearTimeout(timer);
  }, [lit]);
  const today = days[days.length - 1];
  const before = useRef(today?.mark);
  useEffect(() => {
    if (before.current === 'none' && today?.mark === 'one') sounds.halfLit();
    before.current = today?.mark;
  }, [today?.mark]);
  return lit;
}

export function TideChart({ compact = false }: { compact?: boolean }) {
  useSurface('chart');
  const { days, loading } = useTideChart();
  const lit = useLighting(days);
  const [open, setOpen] = useState(false);
  const calm = useReducedMotion();
  return (
    <div className={compact ? 'inline-flex flex-col' : 'flex w-full flex-col gap-3'}>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="relative min-h-11 rounded-control px-1 py-1.5 text-left transition-transform active:scale-[0.985]"
        aria-label={t('chart.open.aria')}
        aria-haspopup="dialog"
      >
        <ChartRow days={days} compact={compact} loading={loading} litDay={calm ? null : lit.day} />
      </button>
      <ChartList days={days} />
      {lit.receipt && <RewardChips anchor="inline" receipt={{ ...lit.receipt, quiet: false }} />}
      {!compact && <TogetherDays size="sm" />}
      <TideChartSheet open={open} onClose={() => setOpen(false)} days={days} />
    </div>
  );
}

/** The seven shells themselves. */
export function ChartRow({ days, compact = false, loading = false, litDay = null }: {
  days: readonly ChartDay[]; compact?: boolean; loading?: boolean; litDay?: DayKey | null;
}) {
  return (
    <span className={cx('grid', compact ? 'grid-cols-[repeat(7,minmax(0,24px))] gap-x-[3px]' : 'grid-cols-7 gap-x-[4px]', loading && 'mr-soft')}>
      {days.map((d) => (
        <span key={d.day} className={cx('flex min-w-0 flex-col items-center', !compact && 'gap-2')}>
          <ShellMark
            mark={loading ? 'none' : d.mark} before={!loading && d.before} size={compact ? 20 : 36} today={d.isToday}
            lighting={litDay === d.day} fit
          />
          {!compact && (
            <span className={cx('text-xs', d.isToday ? 'font-extrabold text-ink' : 'font-semibold text-ink-3')} aria-hidden="true">
              {INITIALS[weekdayOf(d.day)]}
            </span>
          )}
        </span>
      ))}
    </span>
  );
}

/** The chart in words, for screen readers. */
function ChartList({ days }: { days: readonly ChartDay[] }) {
  return (
    <ul className="sr-only" aria-label={t('chart.aria')}>
      {days.map((d) => <li key={d.day}>{dayAria(d)}</li>)}
    </ul>
  );
}

const LEGEND = ['both', 'one', 'none', 'ashore'] as const;

export function TideChartSheet({ open, onClose, days }: { open: boolean; onClose(): void; days: readonly ChartDay[] }) {
  const far = useZonesDiffer();
  return (
    <Sheet open={open} onClose={onClose} title={t('chart.title')} footer={<Button block variant="secondary" onClick={onClose}>{LABEL.close}</Button>}>
      <div className="flex flex-col gap-5 pb-2">
        <div className="rounded-card bg-surface-2 px-2 pb-3 pt-4" aria-hidden="true"><ChartRow days={days} /></div>
        <TogetherDays size="lg" />
        <p className="text-ink-2">{t('chart.body')}</p>
        <ul className="grid grid-cols-1 gap-3 min-[340px]:grid-cols-2">
          {LEGEND.map((mark) => (
            <li key={mark} className="flex items-center gap-3 text-[0.95rem] text-ink">
              <ShellMark mark={mark} size={28} /> {t(`chart.legend.${mark}`)}
            </li>
          ))}
          <li className="flex items-center gap-3 text-[0.95rem] text-ink">
            <span className="mx-[3px] inline-block size-[22px] rounded-full border-2 border-primary" aria-hidden="true" /> {t('chart.legend.today')}
          </li>
          {days.some((d) => d.before) && (
            <li className="flex items-center gap-3 text-[0.95rem] text-ink"><ShellMark mark="none" before size={28} /> {t('chart.legend.before')}</li>
          )}
        </ul>
        <p className="text-sm text-ink-2">{t('chart.footnote')}</p>
        {far && <p className="text-sm text-ink-2">{t('chart.far')}</p>}
      </div>
    </Sheet>
  );
}
