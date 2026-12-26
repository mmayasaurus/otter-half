// The end of a hand: who takes it, the cards that were left turning up one by one, the race, and the button for the next deal.
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { haptics, sfx } from '@/core/fx';
import { Button, OtterAvatar, cx } from '@/core/ui';
import { PlayingCard, cardShort, sortHand, type CardId } from '@/kits/table-cards-kit';
import { otherSeat, type Seat } from '@/kits/table-core-kit';
import { RaceTrack, TideMark } from '@/kits/table-shell-kit';
import type { OtterLook } from '@/core/sdk';
import { BETWEEN } from './content';
import { revealTimes } from './reveal';
import { isEight, points, total, type CrazyEvent, type CrazyState } from './rules';

export interface HandEnd {
  hand: number;
  winner: Seat | null;
  why: 'out' | 'count';
  points: number;
  left: [CardId[], CardId[]];
  scores: [number, number];
}

export const endFromEvent = (e: CrazyEvent & { t: 'hand' }): HandEnd => e;
/** The hand that has just been played, from a position after it. */
export function endFromLog(s: CrazyState): HandEnd | null {
  const last = s.log[s.log.length - 1];
  return last ? { ...last, scores: s.scores } : null;
}

export interface BetweenProps {
  end: HandEnd;
  me: Seat;
  names: [string, string];
  looks: [OtterLook | null, OtterLook | null];
  /** The seat the Tide sits on, if it plays. */
  tide?: Seat;
  /** Points to race to; null for a single hand. */
  goal: number | null;
  /** Turn the cards up one by one. Otherwise they simply lie there. */
  show: boolean;
  /** Times are multiplied by this. */
  pace: number;
  /** Who deals next; null when the match is over. */
  dealer: Seat | null;
  canDeal: boolean;
  onDeal(): void;
}

export function Between(p: BetweenProps): ReactElement {
  const { end, me, names } = p;
  // whoever went out holds nothing, so there is one row; after a count there are two, mine last
  const rows = useMemo(
    () => ([otherSeat(me), me] as Seat[]).filter((seat) => end.why === 'count' || seat !== end.winner).map((seat) => ({ seat, cards: sortHand(end.left[seat], 'suit') })),
    [end, me],
  );
  const cards = useMemo(() => rows.flatMap((r) => r.cards), [rows]);
  const [up, setUp] = useState(p.show ? 0 : cards.length);
  const still = useRef({ cards, pace: p.pace, winner: end.winner, me, race: p.goal !== null && end.points > 0 }).current;
  useEffect(() => {
    if (!p.show) return;
    const timers = revealTimes(still.cards).map((ms, i) =>
      setTimeout(() => {
        setUp(i + 1);
        sfx.play('coin', { pitch: (isEight(still.cards[i]!) ? 1.3 : 1) + i * 0.04, volume: 0.6 });
        if (i < still.cards.length - 1) return;
        if (still.winner === still.me) haptics.success();
        if (still.race) sfx.play('pop', { delay: 0.25 }); // the marker sets off
      }, ms * still.pace));
    return () => timers.forEach(clearTimeout);
  }, [p.show, still]);
  const done = up >= cards.length;
  const before: [number, number] = [end.scores[0], end.scores[1]];
  if (end.winner !== null) before[end.winner] -= end.points;

  // two hands on the table leave less room for everything else
  const tight = rows.length > 1;
  const face = (seat: Seat): ReactElement => {
    const size = tight ? 36 : 48;
    return seat === p.tide ? <TideMark key={seat} size={size} />
      : <OtterAvatar key={seat} look={p.looks[seat]} size={size} mood={end.winner === seat ? 'excited' : end.winner === null ? 'love' : 'happy'} />;
  };
  const heading = <h2 className="min-w-0 font-display text-2xl leading-tight font-bold text-balance break-words">{end.winner === null ? BETWEEN.tie(end.hand) : BETWEEN.takes(names[end.winner], end.hand)}</h2>;
  const them = otherSeat(me);

  let first = 0;
  return (
    <div className="my-auto flex w-full shrink-0 flex-col items-center gap-2.5 px-4 py-1 text-center" data-testid="ce-between" data-counted={done}>
      {tight ? (
        <div className="flex max-w-full items-center justify-center gap-3"><span aria-hidden="true">{face(me)}</span>{heading}<span aria-hidden="true">{face(them)}</span></div>
      ) : (
        <>
          <div className="flex items-end justify-center gap-3" aria-hidden="true">{face(me)}{face(them)}</div>
          {heading}
        </>
      )}
      {rows.map(({ seat, cards: held }) => {
        const from = first;
        first += held.length;
        const shown = held.slice(0, Math.max(0, up - from));
        const small = tight || held.length > 14;
        return (
          <div key={seat} className="w-full" data-left={seat}>
            <p className="text-sm font-semibold text-ink-2">
              {BETWEEN.held(names[seat])}
              {tight && <span className="nums ml-2 font-bold text-ink" aria-hidden="true" data-total>{BETWEEN.points(total(shown))}</span>}
            </p>
            <p className="sr-only">{held.map((c) => `${cardShort(c)} ${points(c)}`).join(' · ')} = {total(held)}</p>
            <div className={cx('mt-1.5 flex flex-wrap items-start justify-center gap-y-1', small ? 'gap-x-1' : 'gap-x-1.5')} aria-hidden="true">
              {held.map((c, i) => (
                <span key={c} className="flex flex-col items-center">
                  <span className={cx(p.show && i < shown.length && 'ce-turn')} key={i < shown.length ? 'up' : 'down'}>
                    <PlayingCard id={c} size={small ? 28 : 38} faceDown={i >= shown.length} flip={false} />
                  </span>
                  <span className={cx('nums mt-0.5 text-xs leading-none font-bold', isEight(c) ? 'text-accent' : 'text-ink-2', i >= shown.length && 'invisible')}>{points(c)}</span>
                </span>
              ))}
            </div>
            {!tight && <p className="nums mt-1 font-display text-xl leading-tight font-bold" aria-hidden="true" data-total>{BETWEEN.points(total(shown))}</p>}
          </div>
        );
      })}
      {end.why === 'count' && (
        <p className={cx('text-sm font-semibold', !done && 'invisible')}>{end.winner === null ? BETWEEN.noPoints : BETWEEN.difference(end.points)}</p>
      )}
      {p.goal !== null && (
        <div className="flex w-full flex-col items-center">
          <p className="text-xs font-semibold text-ink-2">{BETWEEN.goal(p.goal)}</p>
          {/* the step is made once the cards are counted */}
          <RaceTrack target={p.goal} scores={done ? end.scores : before} previous={before} names={names} />
        </div>
      )}
      {p.dealer === null ? null : p.dealer === me ? (
        <Button block className="max-w-xs" onClick={p.onDeal} disabled={!p.canDeal} data-testid="ce-deal">{BETWEEN.deal}</Button>
      ) : (
        <p className="flex min-h-12 items-center text-sm font-semibold text-ink-2" data-testid="ce-deal-wait">{BETWEEN.waiting(names[p.dealer])}</p>
      )}
    </div>
  );
}
