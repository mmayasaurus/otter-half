// How much of each length is out of the sand: "4 · 3/11". Everyday words only, the same totals on both phones.
import { cx } from '@/core/ui';
import type { Bucket } from '../logic/rack';
import { CatchFlag } from './art';

const NAME: Readonly<Record<number, string>> = { 4: 'Four', 5: 'Five', 6: 'Six', 7: 'Seven' };

export const chartText = (chart: readonly Bucket[]): string => chart.map((b) => `${NAME[b.length] ?? b.length} letters: ${b.found} of ${b.total}.`).join(' ');

export function TideChart({ chart, caught, hidden = false }: { chart: readonly Bucket[]; caught: boolean; hidden?: boolean }) {
  return (
    <div className="flex flex-wrap justify-center gap-1.5" role="img" aria-label={hidden ? 'Tide chart' : `Tide chart. ${chartText(chart)}${caught ? ' You have the catch.' : ''}`} data-testid="tide-chart">
      {chart.map((b) => (
        <span key={b.length} className={cx('relative inline-flex h-7 items-center gap-1 overflow-hidden rounded-pill border-2 bg-surface px-2 text-sm', b.found === b.total ? 'border-good' : 'border-line')}>
          <span className="absolute inset-y-0 left-0 bg-cove-soft transition-[width] duration-300" style={{ width: `${(100 * b.found) / b.total}%` }} />
          <span key={b.found} className={cx('nums relative inline-flex items-center gap-1', b.found > 0 && 'flotsam-pop')}>
            <b>{b.length}</b>
            {b.length === 7 && <CatchFlag filled={caught} size={14} />}
            <span className="text-ink-2">{hidden ? '·' : `${b.found}/${b.total}`}</span>
          </span>
        </span>
      ))}
    </div>
  );
}
