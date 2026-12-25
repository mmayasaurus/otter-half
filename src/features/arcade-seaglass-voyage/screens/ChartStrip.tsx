// The lobby's window onto the chart: the five levels around the frontier, both boats, and one tap to sail on.
import { motion } from 'motion/react';
import { useNav } from '@/core/nav';
import { Button, cx } from '@/core/ui';
import { useCalmEffects } from '@/kits/arcade-board-kit';
import { copy } from '../content/copy';
import type { Voyage } from '../data/store';
import { OPEN_SEA } from '../logic/constants';
import { campaignLen } from '../logic/levels';
import { GoldPin, StarRow } from './bits';
import { placeName } from './level/Intro';
import { BoatArt } from './map/Boat';

const SHOWN = 5;
const LIFT = [6, 18, 10, 20, 8];

export function ChartStrip({ voyage }: { voyage: Voyage }) {
  const nav = useNav();
  const calm = useCalmEffects();
  const { chart, me, partner } = voyage;
  const last = OPEN_SEA ? Number.POSITIVE_INFINITY : campaignLen();
  const first = Math.max(1, Math.min(chart.next - 2, last - SHOWN + 1));
  const levels = Array.from({ length: SHOWN }, (_, i) => first + i).filter((n) => n <= last);
  return (
    <div className="flex flex-col gap-3" data-testid="sgv-strip">
      <button
        type="button" onClick={() => nav.go('/map')} aria-label={`Open the chart. ${placeName(chart.next)}, Level ${chart.next} is next.`}
        className={cx('sgv-water relative block w-full overflow-hidden rounded-card bg-primary-soft text-left', calm && 'sgv-still')}
      >
        <span className="flex items-baseline justify-between px-4 pt-3">
          <span className="font-display text-lg">{placeName(chart.next)}</span>
          <span className="text-sm font-bold text-primary">Open the chart</span>
        </span>
        <span className="relative mx-3 mb-3 mt-1 flex h-24 items-end justify-around">
          <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 78C10 78 12 66 30 66S44 76 50 76 62 62 70 62 88 78 100 76" fill="none" vectorEffect="non-scaling-stroke" className="stroke-primary opacity-50" strokeWidth="4" strokeDasharray="2 9" strokeLinecap="round" />
          </svg>
          {levels.map((n, i) => {
            const marks = chart.marks.get(n);
            const open = n <= chart.unlocked;
            const mine = chart.boat.me === n;
            const theirs = partner !== null && chart.boat.partner === n;
            return (
              <span key={n} className="relative flex flex-1 flex-col items-center" style={{ paddingBottom: LIFT[i] }}>
                <span className="mb-0.5 flex h-9 items-end justify-center">
                  {mine && <motion.span initial={calm ? false : { opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}><BoatArt member={me} mood="happy" size={24} /></motion.span>}
                  {theirs && partner && <span className={cx(mine && '-ml-4')}><BoatArt member={partner} mood="calm" size={24} /></span>}
                </span>
                <span className={cx(
                  'relative flex size-9 items-center justify-center rounded-pill border-2 font-display',
                  n === chart.next ? 'border-tone bg-tone text-tone-ink' : open ? 'border-primary bg-surface' : 'border-dashed border-line-strong bg-surface-2 text-sm text-ink-2',
                )}
                >
                  {n}
                  {marks?.mine && marks.theirs && <GoldPin size={16} className="absolute -right-1.5 -top-1.5" />}
                </span>
                {marks?.mine && <span className="absolute bottom-0"><StarRow n={marks.mine.stars} size={11} label="" /></span>}
              </span>
            );
          })}
        </span>
      </button>
      <Button block size="lg" onClick={() => nav.go(`/level/${chart.next}`)}>{copy.sailOn(chart.next)}</Button>
    </div>
  );
}
