import { useMe, usePartner } from '@/core/sdk';
import { cx } from '@/core/ui';
import { DAILY_N } from '../config';
import { useTallies } from '../hooks/useFinish';

/** What the two of you have done here. "x of y", never a percentage. */
export function Totals({ className }: { className?: string }) {
  const me = useMe();
  const partner = usePartner();
  const t = useTallies();
  if (!t.dailies && !t.duels && !t.climbBest) return null;
  const rows: [string, string][] = [
    ...(t.dailies ? [['Dailies together', `${t.dailies} · ${t.dailyKnown} of ${t.dailies * DAILY_N} known between you`] as [string, string]] : []),
    ...(t.duels && partner ? [['Duels', `you ${t.duelWins[me.id] ?? 0} · ${partner.name} ${t.duelWins[partner.id] ?? 0} · level ${t.duelLevel}`] as [string, string]] : []),
    ...(t.climbBest ? [['Best climb', `step ${t.climbBest} · ${t.summits} ${t.summits === 1 ? 'summit' : 'summits'}`] as [string, string]] : []),
  ];
  return (
    <dl data-totals="" className={cx('flex flex-col gap-2 rounded-card bg-surface p-4 shadow-card', className)}>
      {rows.map(([label, value]) => (
        <div key={label} className="flex flex-wrap items-baseline justify-between gap-x-3">
          <dt className="text-sm font-bold text-ink-2">{label}</dt>
          <dd className="nums text-base font-bold text-ink [overflow-wrap:anywhere]">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
