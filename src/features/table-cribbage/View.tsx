// The cribbage table: the race, the crib, the count and my hand. Panels for the show and for counting lie on top.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent, type ReactElement } from 'react';
import { haptics, useReducedMotion } from '@/core/fx';
import { usePref } from '@/core/prefs';
import { OtterAvatar, cx } from '@/core/ui';
import { HIDDEN, otherSeat, type Seat } from '@/kits/table-core-kit';
import { CardChips, Hand, OpponentHand, PlayingCard, cardName, cardShort, cardSfx, pipValue, sortHand, useHandOrder, type CardId } from '@/kits/table-cards-kit';
import { RaceTrack, TideMark, type ViewProps } from '@/kits/table-shell-kit';
import { CribStack, SeatMark, Well } from './art';
import { COACH, DISCARD, TABLE, WHY, SHOW, fill, plural, possessive } from './content';
import { CountPanel } from './CountPanel';
import { scoreLine, scoresBefore } from './playback';
import { endingLine } from './recap';
import { currentCount, gainOf, nonDealer, type CribEvent, type CribMove, type CribState } from './rules';
import { LIMIT, pegTotal } from './score';
import { ShowPanel, type Found } from './ShowPanel';
import { usePlayback } from './usePlayback';
import './cribbage.css';

type Props = ViewProps<CribState, CribMove, CribEvent>;

const NO_FOUND: Found = { hand: [], crib: [] };
/** Matches whose opening deal has been seen since the app was opened. */
const greeted = new Set<string>();

/** The height this View has been given; 0 until it is known. */
function useHeight(el: { current: HTMLElement | null }): number {
  const [height, setHeight] = useState(0);
  useLayoutEffect(() => {
    const box = el.current;
    if (!box) return;
    setHeight(box.clientHeight);
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => setHeight(box.clientHeight));
    observer.observe(box);
    return () => observer.disconnect();
  }, [el]);
  return height;
}

export function View(p: Props): ReactElement {
  const { session, view, me, legal, interactive, propose, proposed, cancel, why, say, names, comfort, hints } = p;
  const { matchId } = session;
  const other = otherSeat(me);
  const root = useRef<HTMLDivElement>(null);
  const height = useHeight(root);
  const roomy = height === 0 || height >= 420;
  const tools = height >= 480;
  const captioned = height === 0 || height >= 392;

  // ---- lifted cards ------------------------------------------------------------------------------------------
  const [picked, setPicked] = useState<CardId[]>([]);
  const held = view.hand[me];
  const lifted = useMemo(() => picked.filter((c) => held.includes(c)), [picked, held]);
  const away = useRef<CardId[]>([]);
  if (view.phase === 'toss' && lifted.length === 2) away.current = lifted;

  const pb = usePlayback({ view, me, playing: p.playing, onPlayed: p.onPlayed, speed: comfort.speed, newest: session.view, away, root });
  const table = pb.table;
  const tossing = view.phase === 'toss';
  const laying = view.phase === 'play';
  const over = view.over !== null;
  const count = currentCount(table);

  const ownCancel = useRef(false);
  const drop = useCallback(() => {
    if (!proposed) return;
    ownCancel.current = true;
    cancel();
  }, [proposed, cancel]);
  const had = useRef(proposed);
  const { busy } = session;
  useEffect(() => {
    const before = had.current;
    had.current = proposed;
    if (!before || proposed) return;
    // Undo in the turn bar puts the cards back; a commit takes them away by itself
    if (!ownCancel.current && !busy) setPicked([]);
    ownCancel.current = false;
  }, [proposed, busy]);

  const lay = (card: CardId): void => propose({ t: 'play', card }, comfort.confirm === 'always' ? undefined : { direct: true });
  const canLay = (card: CardId): boolean => legal.some((m) => m.t === 'play' && m.card === card);
  const onlyGo = laying && legal.length === 1 && legal[0]!.t === 'go';

  const tap = (card: CardId): void => {
    if (tossing) {
      if (view.laid[me].length) return;
      const next = lifted.includes(card) ? lifted.filter((c) => c !== card) : [...lifted.slice(-1), card];
      setPicked(next);
      if (!interactive) return;
      if (next.length === 2) {
        const slots = next.map((c) => held.indexOf(c)).sort((a, b) => a - b) as [number, number];
        propose({ t: 'crib', slots });
      } else drop();
      return;
    }
    if (interactive && !canLay(card)) {
      why(fill(WHY.over31, { n: count + pipValue(card) }));
      return;
    }
    if (lifted.includes(card)) {
      setPicked([]);
      drop();
      return;
    }
    setPicked([card]);
    if (!interactive) return;
    propose({ t: 'play', card });
    if (hints && [5, 21].includes(count + pipValue(card))) once(`ten.${matchId}`, () => say(COACH.ten));
  };

  // one card that fits, or one lifted while waiting: it is offered at once, and still mine to lay
  const offered = useRef('');
  useEffect(() => {
    if (!interactive || !laying || proposed) return;
    const key = `${matchId}.${session.commitNo}`;
    if (offered.current === key) return;
    offered.current = key;
    const early = legal.find((m) => m.t === 'play' && m.card === lifted[0]);
    const move = early ?? (legal.length === 1 ? legal[0]! : null);
    if (!move) {
      setPicked([]);
      return;
    }
    if (move.t === 'play') setPicked([move.card]);
    propose(move);
  }, [interactive, laying, proposed, matchId, session.commitNo, legal, lifted, propose]);

  // ---- panels ------------------------------------------------------------------------------------------------
  const [seen, setSeen] = usePref(`table-cribbage.seen.${matchId}`, 0);
  const [claims, setClaims] = usePref<(Found & { dealNo: number }) | null>(`table-cribbage.count.${matchId}`, null);
  const [again, setAgain] = useState(false);
  const owing = view.owes[me] && !over;
  const candidate = pb.show ?? view.show;
  const show = candidate && !owing && (candidate.dealNo > seen || again) ? candidate : null;
  const found = show && claims?.dealNo === show.dealNo ? claims : null;
  const newest = pb.show ? session.view : view;
  const covered = owing || (show !== null && !again);
  const paneled = owing || show !== null;

  const showsChips = show !== null && show.parts.some((x) => x.pts > 0);
  useEffect(() => {
    if (hints && showsChips && !pb.show) once(`chips.${matchId}`, () => say(COACH.chips));
  }, [hints, showsChips, pb.show, matchId, say]);

  // ---- the deal ----------------------------------------------------------------------------------------------
  const order = useHandOrder(`table-cribbage.${matchId}.${view.dealNo}`, held, { initial: 'rank' });
  const [dealing, setDealing] = useState(
    () => p.phase === 'play' && view.dealNo === 1 && view.phase === 'toss' && view.laid[me].length === 0 && !greeted.has(matchId),
  );
  const { dealOut, release } = pb;
  const pack = useRef({ mine: order.ordered, theirs: view.hand[other].length });
  pack.current = { mine: order.ordered, theirs: view.hand[other].length };
  useEffect(() => {
    greeted.add(matchId);
    if (!dealing) return;
    let live = true;
    cardSfx.shuffle();
    void dealOut(pack.current.mine, pack.current.theirs).then(() => {
      if (live) setDealing(false);
    });
    return () => {
      live = false;
    };
  }, [dealing, dealOut, matchId]);
  const dealt = useRef(dealing);
  useLayoutEffect(() => {
    if (dealing) {
      dealt.current = true;
      return;
    }
    if (!dealt.current) return;
    dealt.current = false;
    release();
    if (!document.activeElement || document.activeElement === document.body) {
      root.current?.querySelector<HTMLElement>('[data-tc-zone="hand"] button')?.focus({ preventScroll: true });
    }
  }, [dealing, release]);

  const closeShow = (): void => {
    if (again) {
      setAgain(false);
      return;
    }
    setSeen(show!.dealNo);
    if (newest.over) return;
    setPicked([]);
    setDealing(true);
  };

  // ---- drawing -----------------------------------------------------------------------------------------------
  const target = view.rules.target;
  const marks = target === 121 ? [30, 60, 90] : [30];
  const mine = covered || dealing ? [] : table === view ? order.ordered : order.ordered.filter((c) => table.hand[me].includes(c));
  const theirs = covered || dealing ? 0 : table.hand[other].length;
  const ready = laying && interactive && lifted.length === 1 && canLay(lifted[0]!) ? lifted[0]! : null;
  const cribCards = [...table.laid[0], ...table.laid[1]];
  const cribOwner = possessive(names[table.dealer]);
  const cribText = over && cribCards.length
    ? fill(TABLE.cribOpen, { N: cribOwner, list: cribCards.map(cardShort).join(' ') })
    : cribCards.length ? fill(TABLE.cribLabel, { N: cribOwner, cards: plural(cribCards.length, 'card') }) : fill(TABLE.cribEmpty, { N: cribOwner });

  const past = !p.playing && laying ? (p.lastEvents ?? []).filter((e) => e.t === 'score') : [];
  const lines = p.playing ? pb.lines : past.map(scoreLine).filter(Boolean);
  const scorer = p.playing ? pb.scorer : (past.at(-1)?.seat ?? null);
  const quiet = laying && count === 0 && !p.playing && view.turn !== null ? (view.turn === me ? TABLE.leadMine : fill(TABLE.leadTheirs, { N: names[view.turn] })) : '';
  const caption = over && !p.playing ? endingLine(view, names) : lines.join(' · ') || quiet;

  const emptyTap = (e: MouseEvent): void => {
    if (!proposed || (e.target as Element).closest('button')) return;
    setPicked([]);
    drop();
  };

  return (
    <div ref={root} className="crib-table relative isolate flex min-h-0 w-full max-w-[480px] flex-1 flex-col" data-testid="crib-table" data-deal={view.dealNo} data-phase={view.phase}>
      <div className={cx('flex min-h-0 flex-1 flex-col', dealing && 'crib-dealing')} inert={paneled} onClick={emptyTap}>
        <div className="flex shrink-0 justify-center px-4"><RaceTrack target={target} scores={table.scores} previous={scoresBefore(view.scores, p.playing ? null : p.lastEvents)} marks={marks} names={names} /></div>
        <div className="flex h-16 shrink-0 items-center gap-1 pr-3">
          <div className={cx('relative min-w-0 flex-1 transition-transform', pb.lean && 'translate-y-0.5')}>
            <OpponentHand count={theirs} name={names[other]} revealed={over && theirs > 0 && !p.playing ? sortHand(table.hand[other], 'rank') : undefined} thinking={laying && view.turn === other && !p.playing && !over} />
            {pb.bubble === other && <Bubble className="top-1 right-2" />}
          </div>
          <CribStack cards={covered || dealing ? [] : over ? cribCards : cribCards.map(() => HIDDEN)} label={cribText} />
          <p className="flex w-20 items-start gap-1 text-sm leading-tight font-semibold" aria-hidden="true"><SeatMark seat={table.dealer} className="mt-0.5" /><span className="line-clamp-3 min-w-0 break-words">{fill(TABLE.crib, { N: cribOwner })}</span></p>
        </div>
        <div className="flex min-h-0 flex-1 flex-col justify-center gap-1.5 px-3">
          <div className="flex items-center gap-2">
            <CutCard card={covered ? HIDDEN : table.cut} turned={table.turned && !covered} />
            {table.phase === 'toss' && !over ? (
              <Discard
                view={view} me={me} names={names} lifted={lifted} order={order.ordered} seat={session.seats[other]} hidden={covered || dealing}
                onLast={view.show && !covered && !dealing ? () => setAgain(true) : undefined}
              />
            ) : (
              <>
                <CountRow table={table} me={me} names={names} />
                <CountWell
                  count={count} ready={ready} table={table} active={interactive && laying} flash={pb.flash} go={onlyGo && interactive}
                  onPress={interactive && laying ? () => {
                    if (onlyGo) propose({ t: 'go' }, comfort.confirm === 'always' ? undefined : { direct: true });
                    else if (ready !== null) lay(ready);
                    else why(WHY.pickFirst);
                  } : undefined}
                />
              </>
            )}
          </div>
          {table.phase !== 'toss' && (
            <p className="flex h-6 items-center justify-center gap-2 text-sm text-ink-2 opacity-75" data-testid="earlier">
              {table.from > 0 && <><span>{TABLE.earlier}</span><CardChips cards={table.pile.slice(0, table.from).map((x) => x.c)} /></>}
            </p>
          )}
        </div>
        {captioned && (
          <p className="flex h-5 shrink-0 items-center justify-center gap-1.5 px-3 text-sm font-semibold" data-testid="crib-caption">
            {caption && <span key={caption} className="crib-roll flex min-w-0 items-center gap-1.5">{scorer !== null && !over && <SeatMark seat={scorer} />}<span className="truncate">{caption}</span></span>}
          </p>
        )}
        <div className={cx('relative shrink-0 transition-transform', pb.lean && '-translate-y-0.5')}>
          <Hand
            cards={mine} selected={lifted} playable={interactive && laying ? legal.flatMap((m) => (m.t === 'play' ? [m.card] : [])) : undefined}
            onTap={tap} onPlay={laying ? lay : undefined} multi={tossing} disabled={!interactive || p.playing !== null} size={roomy ? 'lg' : 'md'}
            {...(tools ? { onReorder: order.setOrder, sortButton: true, sortMode: order.mode, onSort: order.sortBy } : {})}
          />
          {pb.bubble === me && <Bubble className="-top-2 left-1/2" />}
          {mine.length === 0 && !covered && !dealing && !p.playing && !over && <p className="absolute inset-x-0 bottom-10 text-center text-sm text-ink-2">{TABLE.handEmpty}</p>}
        </div>
      </div>
      {pb.layer}
      {owing && view.show && (
        <CountPanel
          key={`count${view.show.dealNo}`} dealNo={view.show.dealNo}
          sets={view.show.parts.filter((x) => x.who === me).map((x) => ({ kind: x.kind, set: { four: x.cards, cut: view.show!.cut, crib: x.kind === 'crib' } }))}
          found={claims?.dealNo === view.show.dealNo ? claims : NO_FOUND}
          onFound={(next) => setClaims({ dealNo: view.show!.dealNo, hand: next.hand, crib: next.crib })}
          onDone={(points) => propose({ t: 'count', found: points }, { direct: true })}
          ready={interactive && !busy} offline={!session.online && session.mode !== 'solo'} look={session.seats[me].otter} why={why} say={say}
        />
      )}
      {show && (
        <ShowPanel
          key={`show${show.dealNo}`} show={show} me={me} names={names} target={target} marks={marks} found={found} winner={newest.over?.winner ?? null}
          speed={comfort.speed} tight={height > 0 && height < 500} seats={height >= 580 ? session.seats : null} arrive={!again} nextLabel={newest.over || again ? SHOW.close : SHOW.next} onNext={closeShow} say={say}
        />
      )}
    </div>
  );
}

const said = new Set<string>();
/** Learner lines are for the first time only. */
function once(key: string, fn: () => void): void {
  if (said.has(key)) return;
  said.add(key);
  fn();
}

function Bubble({ className }: { className: string }): ReactElement {
  return <span className={cx('crib-bubble pointer-events-none absolute z-20 rounded-card rounded-bl-none bg-accent-soft px-3 py-1 font-display text-lg text-ink shadow-card', className)} aria-hidden="true">{TABLE.goBubble}</span>;
}

function CutCard({ card, turned }: { card: CardId; turned: boolean }): ReactElement {
  return (
    <div className="flex shrink-0 flex-col items-center gap-0.5" data-testid="cut" role="img" aria-label={turned ? fill(TABLE.cutShown, { C: cardName(card) }) : TABLE.cutHidden}>
      <div data-tc-zone="cut" aria-hidden="true"><PlayingCard id={turned ? card : HIDDEN} size="md" flip={turned} /></div>
      <span aria-hidden="true" className="text-sm leading-none text-ink-2">{TABLE.cut}</span>
    </div>
  );
}

const CARD_W = 62;
const CARD_H = 87;
/** Where the cards of a count lie: side by side while there is room, then closer together. */
function rowAt(n: number, width: number): { left: number; step: number } {
  const step = n > 1 ? Math.min(34, (width - CARD_W) / (n - 1)) : 0;
  return { left: (width - CARD_W - step * (n - 1)) / 2, step };
}

function CountRow({ table, me, names }: { table: CribState; me: Seat; names: [string, string] }): ReactElement {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(150);
  const reduced = useReducedMotion();
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => el.clientWidth > 0 && setWidth(el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const cards = table.pile.slice(table.from);
  const now = rowAt(cards.length, width);
  const next = rowAt(cards.length + 1, width);
  const drop = (by: Seat): number => (by === me ? 12 : 9);
  return (
    <div ref={box} role="group" aria-label={cards.length ? TABLE.thisCount : TABLE.noneYet} data-tc-zone="count" className="relative min-w-0 flex-1" style={{ height: CARD_H + 22 }}>
      {cards.length === 0 && <span aria-hidden="true" className="absolute inset-x-1 inset-y-2 rounded-card border-2 border-dashed border-line-strong opacity-70" />}
      {cards.map((x, i) => (
        <div key={x.c} className={cx('absolute left-0', !reduced && 'transition-transform duration-200')} style={{ top: drop(x.by), transform: `translateX(${now.left + now.step * i}px)` }}>
          <PlayingCard id={x.c} size="md" label={fill(TABLE.laidBy, { C: cardName(x.c), N: names[x.by] })} />
          <SeatMark seat={x.by} size={14} className={cx('absolute left-1.5', x.by === me ? '-bottom-2.5' : '-top-2.5')} />
        </div>
      ))}
      <span data-tc-land="" className="pointer-events-none absolute top-2.5" style={{ left: next.left + next.step * cards.length, width: CARD_W, height: CARD_H }} />
    </div>
  );
}

function CountWell({ count, ready, table, active, flash, go, onPress }: {
  count: number; ready: CardId | null; table: CribState; active: boolean; flash: boolean; go: boolean; onPress?: () => void;
}): ReactElement {
  const after = ready === null ? null : count + pipValue(ready);
  const pts = ready === null ? 0 : pegTotal(gainOf(table, ready));
  const label = go
    ? TABLE.sayGo
    : ready === null
      ? fill(TABLE.count, { n: count })
      : fill(pts ? TABLE.layPoints : TABLE.lay, { C: cardName(ready), n: after!, pts: pts === 1 ? TABLE.onePoint : fill(TABLE.points, { n: pts }) });
  const press = onPress && (() => {
    haptics.tap();
    onPress();
  });
  return (
    <div className="relative shrink-0" data-testid="count" data-count={count} data-full={count === LIMIT || undefined}>
      <Well active={active} ready={ready !== null || go} flash={flash} label={label} onPress={press}>
        {go ? <span className="font-display text-3xl">{TABLE.go}</span> : (
          <>
            <span key={count} className="crib-roll nums font-display text-[34px]">{count}</span>
            <span className={cx('nums text-sm font-bold', after === null && 'font-semibold opacity-75')}>{after === null ? TABLE.countIdle : fill(TABLE.countAfter, { n: after })}</span>
          </>
        )}
      </Well>
      {pts > 0 && <span aria-hidden="true" className="crib-pop nums absolute -top-2 -right-1 rounded-pill bg-accent px-2 py-0.5 text-sm font-bold text-accent-ink shadow-card">{`+${pts}`}</span>}
    </div>
  );
}

function Discard({ view, me, names, lifted, order, seat, hidden, onLast }: {
  view: CribState; me: Seat; names: [string, string]; lifted: CardId[]; order: CardId[]; seat: Props['session']['seats'][0]; hidden: boolean; onLast?: () => void;
}): ReactElement {
  const other = otherSeat(me);
  const done = view.laid[me].length > 0;
  const tide = seat.who === 'tide';
  const N = names[other];
  const text = done
    ? tide ? DISCARD.waitingTide : fill(view.owes[other] ? DISCARD.waitingCount : DISCARD.waiting, { N })
    : lifted.length === 1 ? DISCARD.oneMore
      : lifted.length === 2 ? DISCARD.keeping.split('{cards}')[0]!.trim()
        : view.dealer === me ? DISCARD.mine : fill(DISCARD.theirs, { N: possessive(names[nonDealer(view) === me ? view.dealer : other]) });
  return (
    <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5" data-testid="crib-discard">
      {!hidden && (
        <div className="flex w-full items-center gap-2 rounded-card bg-surface p-2.5 shadow-card">
          {done && (tide ? <TideMark size={44} thinking /> : <OtterAvatar look={seat.otter} size={44} mood="calm" />)}
          <div key={text} className="crib-roll min-w-0 flex-1" aria-live="polite">
            <p className="font-display text-base leading-tight">{text}</p>
            {!done && lifted.length === 2 && <p className="mt-1"><CardChips cards={order.filter((c) => !lifted.includes(c))} wrap /></p>}
            {!done && lifted.length === 0 && view.laid[other].length > 0 && <p className="mt-0.5 text-sm leading-tight text-ink-2">{fill(DISCARD.partnerIn, { N: possessive(N) })}</p>}
          </div>
        </div>
      )}
      {onLast && <button type="button" onClick={onLast} className="relative self-end px-1 text-sm font-bold text-primary after:absolute after:-inset-3">{TABLE.lastCount}</button>}
    </div>
  );
}
