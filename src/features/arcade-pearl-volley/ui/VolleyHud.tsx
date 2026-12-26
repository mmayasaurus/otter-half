import { cx } from '@/core/ui';
import { copy } from '../content/copy';
import { WIN_SCORE } from '../logic/tuning';
import type { SeatLook } from './drawCourt';

/** Seven shells. Mine fill solid, the other side's as rings, so the two never depend on colour. */
function Pips({ look, n, mine, left }: { look: SeatLook; n: number; mine: boolean; left: boolean }) {
  return (
    <span className={cx('flex min-w-0 flex-col gap-0.5', left ? 'items-end' : 'items-start')}>
      <span className="max-w-20 truncate text-xs font-bold leading-none text-ink-2">{look.name}</span>
      <span className={cx('flex gap-0.5', left && 'flex-row-reverse')} role="img" aria-label={copy.pips(look.name, n)}>
        {Array.from({ length: WIN_SCORE }, (_, i) => (
          <span
            key={i} className={cx('size-2.5 rounded-pill border-2 transition-colors duration-300', i >= n && 'border-line-strong')}
            style={i < n ? { borderColor: look.color, background: mine ? look.color : 'transparent', borderWidth: mine ? 2 : 3 } : undefined}
          />
        ))}
      </span>
    </span>
  );
}

/** The near end of the phone on the left. `meNear`: that end is mine. */
export function VersusHud({ near, far, score, meNear }: { near: SeatLook; far: SeatLook; score: readonly [number, number]; meNear: boolean }) {
  return (
    <div className="flex items-center justify-center gap-2.5" data-testid="pv-hud">
      <Pips look={near} n={score[0]} mine={meNear} left />
      <span className="whitespace-nowrap font-display text-2xl leading-none nums" aria-hidden="true" data-testid="pv-score">{score[0]} – {score[1]}</span>
      <span className="sr-only" role="status">{copy.spoken(score[0], score[1])}</span>
      <Pips look={far} n={score[1]} mine={!meNear} left={false} />
    </div>
  );
}

export function RallyHud({ n, best }: { n: number; best: number | undefined }) {
  return (
    <div className="flex items-baseline justify-center gap-3" data-testid="pv-hud">
      <span className="text-sm font-bold text-ink-2">{copy.count}</span>
      <span className="font-display text-3xl leading-none nums" data-testid="pv-count">{n}</span>
      <span className="text-sm font-bold text-ink-2 nums">{best ? copy.best(Math.max(best, n)) : copy.noBest}</span>
    </div>
  );
}
