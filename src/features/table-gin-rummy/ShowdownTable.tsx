// Two hands face up: what each side made, what was laid off, and what is left (spec 3.5).
import { useId, type ReactElement, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { PawPrint } from 'lucide-react';
import { useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { MeldRow, OpponentHand, meldKind, sortHand, type CardId } from '@/kits/table-cards-kit';
import { otherSeat, type Seat } from '@/kits/table-core-kit';
import { PANEL, UI } from './content';
import { SETTLED, type Step } from './playback';
import type { Showdown } from './rules';
import { totalOf } from './showdown';

/** The knocker's melds with the other side's strays in them. */
export function meldsWithLaid(show: Showdown): CardId[][] {
  return show.melds[show.by].map((meld, i) => {
    const all = [...meld, ...show.laid.filter((l) => l.meld === i).map((l) => l.card)];
    return meldKind(meld) === 'run' ? all.sort((a, b) => a - b) : all;
  });
}

export function ShowdownTable({ show, me, names, colors, step = SETTLED, middle, tight }: {
  show: Showdown;
  me: Seat;
  names: readonly [string, string];
  colors?: readonly [string, string];
  step?: Step;
  /** Between the two hands. */
  middle?: ReactNode;
  tight?: boolean;
}): ReactElement {
  const still = useReducedMotion();
  const id = useId();
  const laid = show.laid.map((l) => l.card);

  const side = (seat: Seat): ReactElement => {
    const knocked = seat === show.by;
    const open = step >= (knocked ? 1 : 2);
    const settled = step >= 3;
    const melds = knocked && settled ? meldsWithLaid(show) : show.melds[seat];
    const loose = sortHand(!knocked && settled ? show.loose[seat].filter((c) => !laid.includes(c)) : show.loose[seat], 'rank');
    const total = settled ? show.left[seat] : totalOf(show.loose[seat]);
    // the points pass by the knocker on their way to an undercut
    const holds = step >= 5 ? seat === show.to : step === 4 && seat === show.by;
    return (
      <section key={seat} aria-label={PANEL.shown(names[seat])} className="flex w-full flex-col gap-1" data-seat={seat} data-knocked={knocked || undefined}>
        <div className="flex min-h-7 items-center justify-between gap-2 px-1">
          <h3 className="min-w-0 truncate font-body text-sm font-bold text-ink-2">{names[seat]}</h3>
          <div className="flex items-center gap-2">
            {holds && (
              <motion.span
                layoutId={still ? undefined : `${id}-points`} initial={still ? { opacity: 0 } : { opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }}
                className="nums rounded-pill bg-good px-2.5 text-sm leading-6 font-extrabold text-good-ink" data-points
              >
                +{show.points}
              </motion.span>
            )}
            {open && <span className={cx('nums text-sm font-bold', total === 0 ? 'text-good' : 'text-ink')} data-left>{total === 0 ? UI.allMatched : `${UI.unmatched} ${total}`}</span>}
          </div>
        </div>
        {open ? (
          <motion.div
            className="relative"
            initial={step === SETTLED ? false : still ? { opacity: 0 } : { opacity: 0, y: seat === me ? 26 : -26, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
          >
            <MeldRow
              melds={melds} owner={seat} zone={`show-${seat}`} size="sm" label={PANEL.shown(names[seat])}
              fresh={knocked && settled ? laid : undefined} loose={{ cards: loose, label: PANEL.loose }}
            />
            {show.how === 'gin' && knocked && settled && !still && (
              <span aria-hidden="true" className="pointer-events-none absolute inset-0 z-40 overflow-hidden rounded-control">
                <motion.span
                  className="absolute inset-y-0 -left-1/3 w-1/3 -skew-x-12 bg-linear-to-r from-transparent via-surface/70 to-transparent"
                  initial={{ x: 0 }} animate={{ x: '430%' }} transition={{ duration: 0.9, ease: 'easeInOut' }}
                />
              </span>
            )}
          </motion.div>
        ) : (
          <OpponentHand count={10} name={names[seat]} zone={`show-${seat}`} />
        )}
      </section>
    );
  };

  return (
    <div className={cx('flex w-full flex-col', tight ? 'gap-2' : 'min-h-0 flex-1 justify-evenly gap-1')} data-showdown={show.no} data-step={step}>
      {side(otherSeat(me))}
      <div className="flex min-h-8 items-center justify-center gap-2 text-center">
        <motion.span
          aria-hidden="true" className={cx('shrink-0', !colors && 'text-tone')} style={colors ? { color: colors[show.by] } : undefined}
          initial={still || step === SETTLED ? false : { opacity: 0, scale: 1.6, rotate: -20 }} animate={{ opacity: 1, scale: 1, rotate: -12 }} transition={{ duration: 0.25 }}
        >
          <PawPrint size={22} strokeWidth={2.4} fill={show.by === 0 ? 'currentColor' : 'none'} />
        </motion.span>
        {middle}
      </div>
      {side(me)}
    </div>
  );
}
