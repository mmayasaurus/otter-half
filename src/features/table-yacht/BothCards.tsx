// Both cards side by side, the turn ribbon, and what the table turns into when a match is over.
import { useEffect, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { Columns2 } from 'lucide-react';
import { Button, EmptyState, OtterAvatar, Sheet, Skeleton, cx } from '@/core/ui';
import { RollsButton, collectRolls } from '@/kits/table-dice-kit';
import type { RollRecord } from '@/kits/table-dice-kit';
import { otherSeat } from '@/kits/table-core-kit';
import type { Seat, TableSession } from '@/kits/table-core-kit';
import { ScoreSheet, TideMark } from '@/kits/table-shell-kit';
import { BEST, LINES, METER, SHEET, boxName } from './content';
import { MiniDice, SeatMark } from './marks';
import { BONUS_AT, bonus, upper } from './points';
import { cardOf, inPlay, totalOf } from './rules';
import type { YachtEvent, YachtMove, YachtState } from './rules';
import { moment, turnsPlayed } from './story';

type Session = TableSession<YachtState, YachtMove, YachtEvent>;
type Names = [string, string];

/** Same turn, same row: mine on the left, theirs on the right. Rows nobody has reached are not drawn. */
export function TurnRibbon({ state, me, names }: { state: YachtState; me: Seat; names: Names }): ReactElement {
  const turns = turnsPlayed(state);
  const rows = Array.from({ length: Math.max(0, ...turns.map((t) => t.turn)) }, (_, i) => i + 1);
  const seats = [me, otherSeat(me)] as const;
  return (
    <ol className="flex flex-col gap-1.5" aria-label={SHEET.ribbon}>
      {rows.map((n) => (
        <li key={n} className="grid grid-cols-[minmax(0,1fr)_1.5rem_minmax(0,1fr)] items-stretch gap-1" data-turn-row={n}>
          {seats.map((seat, side) => {
            const t = turns.find((x) => x.turn === n && x.seat === seat);
            return (
              <div key={seat} className={cx('contents', side === 1 && '[&>*]:order-3')}>
                {side === 0 && <span className="nums order-2 self-center text-center text-xs font-bold text-ink-3">{n}</span>}
                <div className={cx('min-w-0 rounded-lg px-2 py-1', side === 0 && 'order-1', t ? 'bg-surface-2' : 'border border-dashed border-line')}>
                  {t ? (
                    <>
                      <span className="sr-only">{`${names[seat]}, turn ${n}: ${t.dice.join(', ')}. ${boxName(t.box)}, ${t.points}.`}</span>
                      <MiniDice dice={t.dice} size={16} />
                      <span className="mt-0.5 flex items-baseline justify-between gap-1 text-[13px] leading-[18px]" aria-hidden="true">
                        <span className="truncate text-ink-2">{boxName(t.box)}</span>
                        <span className={cx('nums font-display text-[15px] font-bold', t.points === 0 && 'text-ink-3')}>{t.points}</span>
                      </span>
                    </>
                  ) : <span className="text-xs text-ink-3">{SHEET.notYet}</span>}
                </div>
              </div>
            );
          })}
        </li>
      ))}
    </ol>
  );
}

function Rolls({ session, names }: { session: Session; names: Names }): ReactElement | null {
  const [rolls, setRolls] = useState<RollRecord[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const read = useRef(session);
  read.current = session;
  useEffect(() => {
    let live = true;
    read.current.history().then(
      (turns) => {
        if (!live) return;
        setFailed(false);
        setRolls(collectRolls(turns));
      },
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [session.matchId, session.commitNo, attempt]);
  if (rolls) return <RollsButton rolls={rolls} names={names} />;
  if (failed) {
    return (
      <div className="flex items-center justify-between gap-2 text-sm text-ink-2" role="status">
        <p>{SHEET.noRolls}</p>
        <Button size="sm" variant="secondary" onClick={() => setAttempt((n) => n + 1)}>{SHEET.again}</Button>
      </div>
    );
  }
  return <Skeleton width={96} height={36} aria-label={SHEET.fetching} />;
}

export function BothCards({ open, onClose, state, me, names, session }: { open: boolean; onClose(): void; state: YachtState; me: Seat; names: Names; session: Session }): ReactElement {
  return (
    <Sheet open={open} onClose={onClose} title={SHEET.title} size={state.log.length > 0 ? 'full' : 'auto'}>
      {state.log.length === 0 ? (
        <EmptyState compact title={SHEET.empty} />
      ) : (
        <div className="flex flex-col gap-4 pb-2" data-both-cards>
          <Cards state={state} me={me} names={names} />
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-lg font-bold">{SHEET.ribbon}</h3>
            <Rolls session={session} names={names} />
          </div>
          <TurnRibbon state={state} me={me} names={names} />
        </div>
      )}
    </Sheet>
  );
}

function Cards({ state, me, names }: { state: YachtState; me: Seat; names: Names }): ReactElement {
  const order = [me, otherSeat(me)] as const;
  const pair = <T,>(of: (seat: Seat) => T): [T, T] => [of(order[0]), of(order[1])];
  const rows = inPlay(state).map((b) => ({ label: boxName(b), values: pair((seat) => cardOf(state, seat)[b] ?? '·') }));
  return (
    <ScoreSheet
      columns={pair((seat) => names[seat])} totals={pair((seat) => totalOf(state, seat))}
      rows={[
        ...rows,
        ...(state.card === 'full' ? [{ label: METER.name, hint: SHEET.bonusHint, values: pair((seat) => { const card = cardOf(state, seat); return bonus(card) || `${upper(card)}/${BONUS_AT}`; }) }] : []),
        ...(state.extra[0] || state.extra[1] ? [{ label: LINES.headStart, values: pair((seat) => state.extra[seat]) }] : []),
      ]}
    />
  );
}

/** Behind the result card: both totals, one line to remember, and every turn. */
export function Finished({ state, me, names, session, best, onOpen }: { state: YachtState; me: Seat; names: Names; session: Session; best: string | null; onOpen(): void }): ReactElement {
  const line = moment(state, names);
  const seats = [me, otherSeat(me)] as const;
  const top = Math.max(totalOf(state, 0), totalOf(state, 1));
  return (
    <div className="flex h-full min-h-0 w-full max-w-[440px] flex-col gap-2 px-4 py-2" data-finished>
      <div className="grid shrink-0 grid-cols-2 gap-2">
        {seats.map((seat) => {
          const info = session.seats[seat];
          const total = totalOf(state, seat);
          return (
            <div key={seat} className="flex min-w-0 items-center gap-2 rounded-card bg-surface p-2.5 shadow-card">
              {info.who === 'tide' ? <TideMark size={44} /> : <OtterAvatar look={info.otter} size={44} mood={total === top ? 'happy' : 'calm'} />}
              <div className="min-w-0">
                <p className="flex items-center gap-1 text-sm font-semibold text-ink-2"><SeatMark seat={seat} /><span className="truncate">{names[seat]}</span></p>
                <p className="nums font-display text-[34px] leading-9 font-bold" data-final={seat}>{total}</p>
              </div>
            </div>
          );
        })}
      </div>
      {line && <p className="shrink-0 px-1 text-center font-display text-[17px] leading-snug text-balance" data-moment>{line}</p>}
      {best && <p className="shrink-0 self-center rounded-pill bg-shell-soft px-3 py-1 text-sm font-bold text-ink" data-best>{best}</p>}
      {state.log.length > 0 && (
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-control" tabIndex={0} role="region" aria-label={SHEET.ribbon}>
          <TurnRibbon state={state} me={me} names={names} />
        </div>
      )}
      <Button variant="ghost" size="sm" className="shrink-0 self-center" icon={Columns2} onClick={onOpen}>{SHEET.title}</Button>
    </div>
  );
}

export const bestLine = (total: number, here: 'first' | 'better' | null): string | null =>
  (here === null ? null : here === 'first' ? BEST.first(total) : BEST.better(total));
