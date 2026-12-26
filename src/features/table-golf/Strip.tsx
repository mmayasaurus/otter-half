// The line between the partner's cards and mine. Which text it shows is decided in one pure function (spec 3.4).
import { useId, type ReactElement } from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { Button, cx } from '@/core/ui';
import { otherSeat, type Seat } from '@/kits/table-core-kit';
import { cardName } from '@/kits/table-cards-kit';
import { STRIP } from './content';
import { SUNSET, game, hasTurnedUp, isLastTurn, isPaired, pileTop, showing, wouldClose } from './rules';
import type { GolfMove, GolfState } from './rules';
import { useCount } from './useCount';

export type StripText =
  | { k: 'throw' }
  | { k: 'last'; text: string }
  | { k: 'warn' | 'plain'; text: string }
  | { k: 'hole'; left: string | null; mine: number; theirs: number };

/** "six", "sun joker". */
export const shortName = (card: number): string => cardName(card).split(' of ')[0]!;

/** What my proposal would do, as far as anybody can know. Never a word about what lies face down. */
export function effectOf(s: GolfState, me: Seat, m: GolfMove): string {
  if (m.t === 'toss') return m.flip === null ? STRIP.letsGo(shortName(s.held!)) : STRIP.turnsUp;
  if (m.t !== 'take' && m.t !== 'swap') return '';
  const card = m.t === 'take' ? pileTop(s)! : s.held!;
  const cells = s.grids[me].map((c, i) => (i === m.cell ? card : c));
  const up = s.up[me].map((u, i) => u || i === m.cell);
  if (s.up[me][m.cell]) return STRIP.wouldBe(showing(s.grids[me], s.up[me]), showing(cells, up));
  return isPaired(cells, up, m.cell) ? STRIP.makesPair(shortName(card)) : STRIP.mystery(shortName(card));
}

export function stripText(o: {
  s: GolfState; me: Seat; partner: string; offer: GolfMove | null; throwing: boolean; lifted: boolean; picked: number; mayAct: boolean; ended: boolean; note: string | null;
}): StripText {
  const { s, me, offer } = o;
  const them = otherSeat(me);
  if (s.over || s.holes.length === s.hole) {
    const h = s.holes[s.holes.length - 1]!;
    return { k: 'plain', text: STRIP.finished(s.holes.length, h.strokes[me], h.strokes[them]) };
  }
  if (o.throwing && !offer) return { k: 'throw' };
  if (offer && wouldClose(s, offer)) return { k: 'warn', text: STRIP.closes(o.partner) };
  if (o.note) return { k: 'plain', text: o.note };
  if (isLastTurn(s) && !o.ended && !(offer && s.turn === me)) return s.turn === me ? { k: 'last', text: STRIP.lastMine } : { k: 'warn', text: STRIP.lastTheirs(o.partner) };
  if (offer && offer.t !== 'draw' && offer.t !== 'up') return { k: 'plain', text: effectOf(s, me, offer) };
  if (o.lifted) return { k: 'plain', text: STRIP.placeTake(shortName(pileTop(s)!)) };
  if (o.mayAct && !hasTurnedUp(s, me)) return { k: 'plain', text: STRIP.pickTwo(offer?.t === 'up' ? 2 : o.picked) };
  const left = SUNSET - s.turns;
  if (s.closer === null && left <= 6 && game.toMove(s) !== 'both' && !o.ended) return { k: 'warn', text: STRIP.sunset(left) };
  return {
    k: 'hole', left: s.rules.holes > 1 ? STRIP.hole(s.hole, s.rules.holes) : null,
    mine: showing(s.grids[me], s.up[me]), theirs: showing(s.grids[them], s.up[them]),
  };
}

export function Strip({ text, mustFlip, still, onLeave, onKeep }: { text: StripText; mustFlip: boolean; still: boolean; onLeave(): void; onKeep(): void }): ReactElement {
  const reduced = useReducedMotion();
  return (
    <div className="flex min-h-11 w-full shrink-0 items-center justify-center" data-strip={text.k}>
      {text.k === 'throw' && (
        <div className="flex w-full flex-wrap items-center justify-center gap-1.5">
          <p className="min-w-0 text-sm leading-tight font-bold">{mustFlip ? STRIP.pickOne : STRIP.turnOneUp}</p>
          {!mustFlip && <Button size="sm" variant="secondary" className="min-h-11 px-3 whitespace-nowrap" onClick={onLeave}>{STRIP.leaveDown}</Button>}
          <Button size="sm" variant="ghost" className="min-h-11 px-3 whitespace-nowrap" onClick={onKeep}>{STRIP.keepIt}</Button>
        </div>
      )}
      <div aria-live="polite" className={cx('flex w-full justify-center', text.k === 'throw' && 'sr-only')}>
        {text.k === 'last' ? (
          <motion.p
            key="last" initial={reduced ? { opacity: 0 } : { opacity: 0, x: -60 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.32, ease: 'easeOut' }}
            className="relative mt-1.5 w-full rounded-b-control bg-accent px-3 pt-1 pb-2 text-center font-display text-[min(1.125rem,24px)] leading-tight font-bold text-accent-ink" data-last-banner=""
          >
            <WaveEdge />
            {text.text}
          </motion.p>
        ) : text.k === 'hole' ? (
          <p className="nums text-center text-[min(0.875rem,22px)] leading-tight text-ink-2">
            {text.left && <><span className="font-bold text-ink">{text.left}</span><span aria-hidden="true" className="px-2">·</span></>}
            <Showing mine={text.mine} theirs={text.theirs} still={still || reduced} />
          </p>
        ) : text.k === 'throw' ? null : (
          <p className={cx('nums px-3 text-center text-[min(0.875rem,22px)] leading-tight text-balance', text.k === 'warn' ? 'rounded-control bg-warn-soft py-1.5 font-bold text-ink' : 'font-semibold')}>{text.text}</p>
        )}
      </div>
    </div>
  );
}

/** Both sides' strokes on the table. They count to a new value; a screen reader hears only that value. */
function Showing({ mine, theirs, still }: { mine: number; theirs: number; still: boolean }): ReactElement {
  const [a, b] = [useCount(mine, mine, still), useCount(theirs, theirs, still)];
  return (
    <>
      <span aria-hidden="true">{STRIP.showing(a, b)}</span>
      <span className="sr-only">{STRIP.showing(mine, theirs)}</span>
    </>
  );
}

function WaveEdge(): ReactElement {
  const id = useId();
  return (
    <svg aria-hidden="true" className="absolute inset-x-0 -top-[7px] h-2 w-full text-accent" height={8}>
      <defs>
        <pattern id={id} width={24} height={8} patternUnits="userSpaceOnUse"><path d="M0 8V5C4 0 8 0 12 4S20 8 24 5V8Z" fill="currentColor" /></pattern>
      </defs>
      <rect width="100%" height={8} fill={`url(#${id})`} />
    </svg>
  );
}
