// The end of a hand: a line to laugh at, both hands, and every step of the sum (spec 3.5). It lies over the table, not over
// the turn bar, and stays until somebody closes it.
import { useEffect, useRef, type ReactElement } from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { Button, cx } from '@/core/ui';
import { otherSeat, type Seat } from '@/kits/table-core-kit';
import { RaceTrack, ScoreSheet } from '@/kits/table-shell-kit';
import { PANEL } from './content';
import { headline, type GinState } from './rules';
import { ShowdownTable } from './ShowdownTable';
import { itemise } from './summary';

export function HandPanel({ view, me, names, colors, again, onClose }: {
  view: GinState;
  me: Seat;
  names: [string, string];
  colors: [string, string];
  /** Opened from "Last hand": nothing is dealt when it closes. */
  again: boolean;
  onClose(): void;
}): ReactElement | null {
  const show = view.last;
  const title = useRef<HTMLHeadingElement>(null);
  const still = useReducedMotion();
  useEffect(() => title.current?.focus({ preventScroll: true }), []);
  if (!show) return null;
  const mineFirst = <T,>(both: readonly [T, T]): [T, T] => [both[me], both[otherSeat(me)]];
  const after: [number, number] = [...show.before];
  after[show.to] += show.points;
  const { target } = view.rules;
  return (
    <motion.section
      aria-label={PANEL.region(show.no)} data-testid="gin-panel" className="absolute inset-0 z-60 flex flex-col bg-bg"
      initial={still ? { opacity: 0 } : { y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-3 pt-3 pb-3 *:shrink-0">
        <h2 ref={title} tabIndex={-1} className="text-center font-display text-xl leading-tight text-balance outline-none" data-hand-headline>
          {headline(view, show.no, show.how, names, show.to)}
        </h2>
        <ShowdownTable show={show} me={me} names={names} colors={colors} tight />
        <ScoreSheet columns={mineFirst(names)} rows={itemise(show).map((r) => ({ label: r.label, values: mineFirst(r.values) }))} />
        {target > 1 && (
          <div>
            <RaceTrack target={target} scores={after} previous={show.before} names={names} />
            <p className="flex justify-center gap-4 text-xs font-bold text-ink-2" aria-hidden="true">
              {names.map((name, seat) => (
                <span key={seat} className="inline-flex min-w-0 items-center gap-1.5">
                  <span className={cx('size-2.5 shrink-0', seat === 0 ? 'rounded-pill bg-primary' : 'rounded-[3px] bg-accent')} />
                  <span className="truncate">{name}</span>
                </span>
              ))}
            </p>
          </div>
        )}
        {!view.end && !again && <p className="text-center text-sm text-ink-2">{PANEL.nextDeal(names[show.to])}</p>}
      </div>
      <div className="shrink-0 border-t border-line bg-surface px-3 py-2">
        <Button block onClick={onClose} data-testid="gin-deal-in">{again ? PANEL.back : PANEL.dealMeIn}</Button>
      </div>
    </motion.section>
  );
}
