// The table (spec section 3): the far hand, two piles, the strip and my cards. It reads the masked view of one seat and
// proposes moves; the shell confirms, commits and stores them.
import { useCallback, useLayoutEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { motion } from 'motion/react';
import { History, ScrollText } from 'lucide-react';
import { useReducedMotion } from '@/core/fx';
import { Button, cx } from '@/core/ui';
import { Hand, OpponentHand, Pile, cardShort, meldKind, topOf, useHandOrder, type CardId } from '@/kits/table-cards-kit';
import { otherSeat, type Seat } from '@/kits/table-core-kit';
import type { ViewProps } from '@/kits/table-shell-kit';
import { CAPTION, LOG, TIDE_WOULD, UI, WHY } from './content';
import { arrange, knockPlan, makeMeld, spokenHand, splitMeld, stripOf, totalWithout, type Manual } from './grouping';
import { HandPanel } from './HandPanel';
import { LookBack } from './LookBack';
import { usePlayback } from './playback';
import { headline, mayTake, shedable, type GinEvent, type GinMove, type GinState } from './rules';
import { ShowdownTable } from './ShowdownTable';
import { best } from './showdown';
import { Strip, type StripControl } from './Strip';

type Props = ViewProps<GinState, GinMove, GinEvent>;

/** Below this the piles are drawn small (spec 3.2). */
const ROOMY_PX = 425;
/** A quick double tap is not a decision. */
const SECOND_TAP_MS = 350;

/** Nothing has happened in this hand yet. */
const untouched = (s: GinState): boolean => !s.end && s.turns === 0 && s.passes === 0 && s.phase !== 'shed';

export function View(p: Props): ReactElement {
  // a rematch or a fresh practice game starts with a clean slate, whatever its id
  return <Table key={`${p.session.matchId}/${p.view.base.seed}`} {...p} />;
}

function useRoomy(): [(el: HTMLElement | null) => void, boolean] {
  const [roomy, setRoomy] = useState(true);
  const watching = useRef<ResizeObserver | null>(null);
  const ref = useCallback((el: HTMLElement | null) => {
    watching.current?.disconnect();
    watching.current = null;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const look = (height: number): void => setRoomy(height === 0 || height >= ROOMY_PX);
    look(el.clientHeight);
    watching.current = new ResizeObserver(([entry]) => entry && look(entry.contentRect.height));
    watching.current.observe(el);
  }, []);
  return [ref, roomy];
}

function Table(p: Props): ReactElement {
  const { session, view, me, interactive, playing, phase, names, comfort, propose, cancel, why, say } = p;
  const far = otherSeat(me);
  const still = useReducedMotion();
  const cards = view.hands[me];
  const colors: [string, string] = [session.seats[0].color, session.seats[1].color];

  // ---- what only this phone knows ----------------------------------------------------------------------------
  const order = useHandOrder(`${session.matchId}.${me}`, cards);
  const handKey = cards.join();
  const [grouped, setGrouped] = useState<{ no: number; groups: Manual }>({ no: view.no, groups: null });
  const manual = grouped.no === view.no ? grouped.groups : null;
  const setManual = (groups: Manual): void => setGrouped({ no: view.no, groups });
  const [arranging, setArranging] = useState<{ no: number; lifted: CardId[] } | null>(null);
  const tray = arranging?.no === view.no && phase !== 'over' ? arranging : null;
  const [planned, setPlanned] = useState<{ hand: string; card: CardId } | null>(null);
  const [shownNo, setShownNo] = useState(view.last?.no ?? 0);
  const [opened, setOpened] = useState<number | null>(null);
  const [again, setAgain] = useState(false);
  const [looking, setLooking] = useState(false);

  // ---- the hand panel (spec 3.5) -------------------------------------------------------------------------------
  const lastNo = view.last?.no ?? 0;
  const unseen = lastNo > shownNo && !view.end;
  if (unseen && !playing && phase !== 'catchup' && opened !== lastNo) setOpened(lastNo);
  const panel = (unseen && opened === lastNo) || (again && view.last !== null && !view.end);

  // ---- motion --------------------------------------------------------------------------------------------------
  const root = useRef<HTMLDivElement | null>(null);
  const [measure, roomy] = useRoomy();
  const calm = phase === 'play' || phase === 'waiting';
  const play = usePlayback({
    view, me, playing, onPlayed: p.onPlayed, speed: comfort.speed, table: root,
    opening: calm && !playing && untouched(view) && !unseen ? order.ordered : null,
    onWashedOut: (no) => say(headline(view, no, 'void', names, null)),
  });
  const { dealIn } = play;
  // after a washed-out hand the next one is dealt straight away; after a knock it waits for the panel
  const seenNo = useRef(view.no);
  useLayoutEffect(() => {
    if (seenNo.current === view.no) return;
    seenNo.current = view.no;
    if (calm && !unseen && untouched(view)) dealIn(order.ordered);
  });
  const close = (): void => {
    if (!again && untouched(view)) dealIn(order.ordered);
    setShownNo(lastNo);
    setAgain(false);
    requestAnimationFrame(() => root.current?.querySelector<HTMLElement>('[data-tc-zone="hand"] button, [data-testid="gin-strip"] button')?.focus({ preventScroll: true }));
  };

  // ---- the card about to go --------------------------------------------------------------------------------------
  // A move on its way has left `proposed` already, but its card must stay where it was lifted until it flies.
  const sent = useRef<GinMove | null>(null);
  const pending = p.proposed ?? (session.busy || playing ? sent.current : null);
  useLayoutEffect(() => {
    sent.current = pending;
  });
  const shedding = view.phase === 'shed' && view.turn === me && cards.length > 10;
  const knocking = pending?.t === 'knock' && shedding ? pending : null;
  const lifted = shedding && pending && 'card' in pending ? pending.card : planned?.hand === handKey ? planned.card : null;
  const tappedAt = useRef(0);

  const arranged = useMemo(() => {
    if (knocking) return knocking.melds ? arrange(cards.filter((c) => c !== knocking.card), knocking.melds) : arrange(cards.filter((c) => c !== knocking.card), null);
    return arrange(cards, manual);
    // the cards are what `handKey` spells
  }, [handKey, manual, knocking]);
  const strip = useMemo(() => stripOf(view, me, manual, lifted), [view, me, manual, lifted]);
  const plan = useMemo(() => (shedding ? knockPlan(view, me, manual) : null), [shedding, view, me, manual]);

  const tapCard = (card: CardId): void => {
    if (tray) {
      setArranging({ ...tray, lifted: tray.lifted.includes(card) ? tray.lifted.filter((c) => c !== card) : [...tray.lifted, card] });
      return;
    }
    if (playing || session.busy) return;
    if (!interactive || !shedding) {
      if (interactive) say(WHY.drawFirst);
      setPlanned(lifted === card ? null : { hand: handKey, card });
      return;
    }
    if (card === view.took) {
      why(WHY.justTook);
      return;
    }
    if (knocking) {
      if (card === knocking.card) return; // only the button puts a knock down
      const other = knockPlan(view, me, manual, card);
      if (other) propose(other.move);
      else {
        propose({ t: 'discard', card });
        why(UI.tooHeavy(cardShort(card), totalWithout(cards, manual, card)));
      }
      return;
    }
    tappedAt.current = Date.now();
    propose({ t: 'discard', card });
  };

  /** The shell lets multi-step games commit by its own button only, so a second tap is settled here (README). */
  const layDown = (card: CardId): void => {
    if (view.stock.length <= 2 || p.policyFor({ t: 'discard', card }) === 'explicit') say(UI.endsHand);
    else propose({ t: 'discard', card }, { direct: true });
  };
  const playCard = (card: CardId): void => {
    if (pending?.t === 'discard' && pending.card === card) {
      if (Date.now() - tappedAt.current >= SECOND_TAP_MS && comfort.confirm !== 'always') layDown(card);
    } else tapCard(card);
  };

  const tapPile = (which: 'draw' | 'take'): void => {
    if (!interactive) return;
    if (which === 'take' && pending?.t === 'discard' && shedding) {
      layDown(pending.card);
      return;
    }
    if (which === 'take' && knocking) return;
    const line = shedding ? WHY.drawnAlready : which === 'draw' ? (view.phase === 'offer' ? WHY.onOffer : null) : mayTake(view) ? null : WHY.passedOn;
    if (line) why(line);
    else propose({ t: which }, { direct: true });
  };

  // ---- the strip ---------------------------------------------------------------------------------------------------
  const control: StripControl =
    tray ? { kind: 'done', onPress: () => setArranging(null) }
    : !interactive ? null
    : view.phase === 'offer' ? { kind: 'pass', onPress: () => propose({ t: 'pass' }, { direct: true }) }
    : knocking ? { kind: 'notYet', onPress: cancel }
    : plan ? { kind: 'knock', gin: plan.total === 0, total: plan.total, onPress: () => propose(plan.move) }
    : null;
  const hintLine = ((): string | null => {
    const h = p.hint;
    if (!h || !interactive) return null;
    if (h.t === 'discard' || h.t === 'knock') return TIDE_WOULD[h.t](cardShort(h.card));
    return TIDE_WOULD[h.t];
  })();
  const caption =
    tray ? null
    : hintLine ??
      (!interactive || !p.hints || plan || lifted !== null ? null
      : view.phase === 'offer' ? CAPTION.offer
      : view.phase === 'draw' ? (mayTake(view) ? CAPTION.draw : CAPTION.stockOnly)
      : CAPTION.shed);
  const quiet = !tray && pending === null;

  // ---- drawing -----------------------------------------------------------------------------------------------------
  const { stage, dealing } = play;
  const finale = phase === 'over' && view.end !== null ? view.last : null;
  const onTable = stage?.show ?? (finale && !playing ? finale : null);
  if (onTable) {
    return (
      <div ref={root} className="relative flex size-full min-h-0 flex-col px-3 py-1" data-gin-table>
        <ShowdownTable
          show={onTable} me={me} names={names} colors={colors} step={stage?.step}
          middle={(
            <p className="font-display text-lg leading-tight text-balance" data-hand-headline={finale ? '' : undefined}>
              {finale ? headline(view, finale.no, finale.how, names, finale.to) : onTable.how === 'gin' ? LOG.gin(names[onTable.by]) : LOG.knock(names[onTable.by], onTable.left[onTable.by])}
            </p>
          )}
        />
        {play.layer}
      </div>
    );
  }

  const top = topOf(view.discard);
  const takeable = interactive && mayTake(view);
  const drawable = interactive && view.phase === 'draw';
  const target = interactive && shedding && pending?.t === 'discard';
  const size = roomy ? 'md' : 'sm';
  const swept = play.washing ? (still ? { opacity: 0 } : { opacity: 0, y: -30, scale: 0.92 }) : { opacity: 1, y: 0, scale: 1 };
  const corner = 'w-20 flex-col gap-0.5! px-1! text-xs leading-tight';
  const makeable = tray !== null && meldKind(tray.lifted) !== null;
  const groupsNow = manual ?? best(cards).melds;
  const splitable = tray !== null && splitMeld(groupsNow, tray.lifted) !== null;

  return (
    <div ref={(el) => { root.current = el; measure(el); }} className="relative flex size-full min-h-0 flex-col" data-gin-table onClickCapture={dealing ? play.hurry : undefined}>
      <div className="flex min-h-0 flex-1 flex-col justify-between" inert={panel}>
        <motion.div className="relative flex shrink-0 justify-center" animate={swept} transition={{ duration: play.washing ? 0.35 : 0 }}>
          <OpponentHand count={dealing ? 0 : view.hands[far].length} name={names[far]} zone="opp" thinking={!playing && view.turn === far && session.seats[far].who === 'tide'} />
          {play.passer !== null && <PassBubble far={play.passer === far} />}
        </motion.div>

        {tray ? (
          <div className="mx-3 flex shrink-0 flex-col gap-2 rounded-card border border-line bg-surface p-3" role="group" aria-label={UI.arrange}>
            <p className="text-sm leading-tight text-ink-2">{tray.lifted.length > 1 && !makeable && !splitable ? UI.notAMeld : UI.arrangeHelp}</p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" className="flex-1" disabled={!makeable} onClick={() => { setManual(makeMeld(groupsNow, tray.lifted)); setArranging({ ...tray, lifted: [] }); }}>{UI.make}</Button>
              <Button size="sm" variant="secondary" disabled={!splitable} onClick={() => { setManual(splitMeld(groupsNow, tray.lifted)); setArranging({ ...tray, lifted: [] }); }}>{UI.split}</Button>
              <Button size="sm" variant="secondary" disabled={manual === null} onClick={() => { setManual(null); setArranging({ ...tray, lifted: [] }); }}>{strip.tidy === null ? UI.tidy : UI.tidyTo(strip.tidy)}</Button>
            </div>
          </div>
        ) : (
          <motion.div className={cx('flex shrink-0 items-start justify-between px-2', comfort.leftHanded && 'flex-row-reverse')} animate={swept} transition={{ duration: play.washing ? 0.35 : 0 }}>
            <span className="flex w-20 justify-center">
              {view.last && <Button variant="ghost" size="sm" icon={ScrollText} className={corner} onClick={() => setAgain(true)}>{UI.lastHand}</Button>}
            </span>
            <span className="flex items-start gap-5">
              <Pile label={UI.stock} zone="stock" faceDown count={view.stock.length} size={size} glow={drawable} action={drawable ? UI.draw : undefined} onTap={() => tapPile('draw')} disabled={!interactive} />
              <span className={cx('block', play.passer !== null && !still && 'translate-y-1 transition-transform duration-150')}>
                <Pile
                  label={UI.discard} zone="discard" count={view.discard.length} top={top} cards={view.discard.slice(-2)} size={size} glow={takeable}
                  action={takeable ? UI.take : target ? UI.letGo : undefined} onTap={() => tapPile('take')} disabled={!interactive}
                />
              </span>
            </span>
            <span className="flex w-20 justify-center">
              {(view.discard.length > 1 || view.picked[0].length + view.picked[1].length > 0) && (
                <Button variant="ghost" size="sm" icon={History} className={corner} onClick={() => setLooking(true)} data-testid="gin-lookback">{UI.lookBack}</Button>
              )}
            </span>
          </motion.div>
        )}

        <div className="shrink-0">
          {phase === 'over' ? null : dealing || unseen ? (
            <div className="flex min-h-11 items-center px-3 text-sm text-ink-2" data-testid="gin-strip">{UI.gathering}</div>
          ) : (
            <Strip
              strip={strip} knocking={knocking ? arranged.total : null} note={caption} control={control} mirrored={comfort.leftHanded} spoken={spokenHand(arranged)}
              onTidy={quiet && manual !== null && strip.tidy !== null ? () => setManual(null) : undefined}
              onSort={quiet ? () => order.sortBy(order.mode === 'suit' ? 'rank' : 'suit') : undefined} sortLabel={order.mode === 'suit' ? UI.byRank : UI.bySuit}
              onArrange={quiet && !playing ? () => { setPlanned(null); setArranging({ no: view.no, lifted: [] }); } : undefined}
            />
          )}
          <motion.div animate={swept} transition={{ duration: play.washing ? 0.35 : 0 }}>
            <Hand
              zone="hand" cards={dealing || unseen ? [] : order.ordered} groups={arranged.melds} newest={order.newest} sortMode={order.mode}
              selected={tray ? tray.lifted : lifted === null ? [] : [lifted]} playable={interactive && shedding && !tray ? shedable(view, me) : undefined}
              multi={tray !== null} disabled={!interactive || !shedding} onTap={tapCard} onPlay={tray ? undefined : playCard}
              onReorder={tray ? order.setOrder : undefined} sortButton={tray !== null} onSort={order.sortBy}
            />
          </motion.div>
        </div>
      </div>
      {play.layer}
      {panel && <HandPanel view={view} me={me} names={names} colors={colors} again={again} onClose={close} />}
      <LookBack view={view} me={me} names={names} open={looking} onClose={() => setLooking(false)} />
    </div>
  );
}

function PassBubble({ far }: { far: boolean }): ReactElement {
  return (
    <motion.span
      initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} data-pass
      className={cx('absolute left-1/2 z-30 -translate-x-1/2 rounded-pill bg-surface px-4 py-1.5 font-display text-lg font-bold text-ink shadow-pop ring-1 ring-line', far ? 'top-3' : 'top-52')}
    >
      {UI.pass}
    </motion.span>
  );
}
