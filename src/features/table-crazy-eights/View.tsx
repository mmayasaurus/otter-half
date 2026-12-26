// The table: my cards, the other fan, stock, pile and the suit to follow. It draws the position it is given and turns taps
// into proposals; whose turn it is, when a proposal counts and everything around the table belong to the shell.
import { useEffect, useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import { ArrowDownUp } from 'lucide-react';
import { haptics, useReducedMotion } from '@/core/fx';
import { Badge, Button, cx } from '@/core/ui';
import { Hand, OpponentHand, Pile, cardName, cardSfx, topOf, useCardStyle, useHandOrder, type CardId, type Suit } from '@/kits/table-cards-kit';
import { otherSeat, type Seat } from '@/kits/table-core-kit';
import type { ViewProps } from '@/kits/table-shell-kit';
import { Between, endFromLog } from './Between';
import { SuitBadge, SuitPicker, SuitShape } from './SuitPicker';
import { TEXT, cardsText } from './content';
import { followLine } from './lines';
import { MAX_DRAWS, canDraw, encode, explainIllegal, fits, isEight, target } from './rules';
import type { CrazyEvent, CrazyMove, CrazyState } from './rules';
import { tapPlan } from './tapPlan';
import { hop, usePlayback } from './usePlayback';
import './crazy.css';

/** How long a card that does not fit stays up before it settles back. */
const NOT_THIS_ONE_MS = 260;
const RAISED = '0px -6px';
/** The card the Tide would take. */
const HINTED = '0px -14px';
const PILE_SHOWN = 3;
/** More cards than this and the kit lays the hand in two rows, which leaves less room above it. */
const ONE_ROW = 10;

export function View(p: ViewProps<CrazyState, CrazyMove, CrazyEvent>): ReactElement {
  const { view, me, session, names, playing, proposed } = p;
  const them = otherSeat(me);
  const table = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLParagraphElement>(null);
  const still = useReducedMotion() || p.comfort.speed === 'off';
  const { leftHanded } = useCardStyle();
  const show = usePlayback(p, table);
  const { dealing } = show;
  const ready = p.interactive && !dealing && !playing;
  const mine = view.hands[me];
  const order = useHandOrder(`crazy-eights:${session.matchId}:${view.handNo}`, mine, { initial: 'suit' });

  // ---- which card is up ----
  const [lifted, setLifted] = useState<CardId | null>(null);
  const offered = proposed?.t === 'play' ? proposed : null;
  const wanted = lifted ?? offered?.card ?? null;
  const up = wanted !== null && mine.includes(wanted) ? wanted : null;
  const playable = ready ? mine.filter((c) => fits(view, c)) : [];
  const upFits = up !== null && playable.includes(up);
  const needsSuit = (c: CardId): boolean => isEight(c) && mine.length > 1;
  const picking = up !== null && upFits && needsSuit(up);

  const lower = (): void => {
    setLifted(null);
    if (proposed) p.cancel();
  };
  // Play was refused, taken back or cancelled: the card settles back into the hand
  const had = useRef({ ready, offered: offered !== null });
  useEffect(() => {
    const was = had.current;
    had.current = { ready, offered: offered !== null };
    if (ready && !offered && (!was.ready || was.offered)) setLifted(null);
  }, [ready, offered]);
  const settle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(settle.current), []);

  const lift = (c: CardId): void => {
    clearTimeout(settle.current);
    setLifted(c);
    cardSfx.lift();
    const move: CrazyMove = { t: 'play', card: c };
    if (needsSuit(c) || tapPlan(p.policyFor(move), false) === 'lift') {
      if (proposed) p.cancel();
      return;
    }
    p.propose(move);
    if (p.policyFor(move) === 'explicit') p.say(TEXT.lastCard);
  };

  /** The second tap on a card, a tap on the pile, or a card dragged up. */
  const play = (c: CardId): void => {
    if (needsSuit(c)) {
      if (up === c) lower();
      else lift(c);
      return;
    }
    const move: CrazyMove = { t: 'play', card: c };
    const policy = p.policyFor(move);
    if (up !== c && tapPlan(policy, false) === 'lift+propose') lift(c);
    else if (tapPlan(policy, true) === 'use-play-button') p.say(TEXT.lastCard);
    else {
      setLifted(c);
      p.propose(move);
      if (offered && p.comfort.confirm === 'always') p.say(TEXT.pressPlay);
    }
  };

  const tap = (c: CardId): void => {
    if (!ready) {
      if (up !== c) setLifted(c);
      else {
        setLifted(null);
        if (p.phase === 'waiting') p.propose({ t: 'play', card: c }); // the shell says whose go it is
      }
      return;
    }
    if (playable.includes(c)) {
      lift(c);
      return;
    }
    if (proposed) p.cancel();
    setLifted(c);
    clearTimeout(settle.current);
    settle.current = setTimeout(() => setLifted((now) => (now === c ? null : now)), NOT_THIS_ONE_MS);
    p.why(explainIllegal(view, { t: 'play', card: c }, me, names));
  };

  const direct = (move: CrazyMove): void => {
    if (!ready) return;
    setLifted(null);
    if (proposed) p.cancel();
    p.propose(move, { direct: true });
  };

  // ---- small touches ----
  // cards that fit sit a little higher; the kit owns the rest of their place in the fan
  const fitting = playable.join();
  const hinted = ready && p.hint?.t === 'play' ? String(p.hint.card) : null;
  useLayoutEffect(() => {
    const high = new Set(fitting.split(','));
    for (const el of table.current?.querySelectorAll<HTMLElement>('[data-hand-index]') ?? []) {
      const card = el.querySelector<HTMLElement>('[data-tc-card]')?.dataset.tcCard ?? '';
      el.style.translate = card === hinted ? HINTED : high.has(card) ? RAISED : '';
    }
  }, [fitting, hinted, order.ordered]);
  // a drawn card that fits hops once
  const { newest } = order;
  const hopped = useRef<CardId | null>(null);
  useEffect(() => {
    if (newest === null || newest === hopped.current || !ready) return;
    hopped.current = newest;
    if (view.drawn > 0 && fits(view, newest)) hop(table.current?.querySelector(`[data-tc-zone="hand"] [data-tc-card="${newest}"]`)?.closest('[data-hand-index]'));
  }, [newest, ready, view]);
  // after my play the place to read on is the line under the pile
  const played = playing?.some((e) => e.t === 'play' && e.seat === me) === true;
  useEffect(() => {
    if (!played) return;
    return () => {
      const at = document.activeElement;
      if (!at || at === document.body || table.current?.contains(at)) line.current?.focus({ preventScroll: true });
    };
  }, [played]);

  // ---- what to draw ----
  const counted = useRef(0);
  if (show.ending) counted.current = show.ending.hand; // its cards are turning up now, and go on doing so in the next position
  const end = show.ending ?? (view.phase === 'play' || dealing ? null : endFromLog(view));
  const root = {
    ref: table, 'data-testid': 'ce-table', 'data-phase': view.phase, 'data-hand-no': view.handNo, 'data-legal': ready ? p.legal.map(encode).join(' ') : '',
    'data-count-me': mine.length, 'data-count-them': view.hands[them].length, 'data-stock': view.stock.length,
  };
  if (end) {
    const tide = session.seats[0].who === 'tide' ? 0 : session.seats[1].who === 'tide' ? 1 : undefined;
    return (
      <div {...root} className="relative flex size-full max-w-md flex-col items-center overflow-y-auto">
        <Between
          key={end.hand} end={end} me={me} names={names} looks={[session.seats[0].otter, session.seats[1].otter]} tide={tide} goal={target(view.rules)}
          show={!still && counted.current === end.hand} pace={p.comfort.speed === 'off' ? 0 : 1 / p.comfort.speed}
          dealer={view.phase === 'between' && !playing ? view.turn : null} canDeal={ready} onDeal={() => direct({ t: 'next' })}
        />
        {show.layer}
      </div>
    );
  }

  const myTurn = view.turn === me && p.phase !== 'over' && p.phase !== 'shelved';
  const drawable = view.drawn < MAX_DRAWS && canDraw(view);
  const passable = p.legal.some((m) => m.t === 'pass');
  const left = MAX_DRAWS - view.drawn;
  const theirs = view.hands[them].length;
  const stock = dealing ? 38 : view.stock.length;
  const by = view.namedBy === null ? null : view.namedBy === me ? 'you' : names[view.namedBy];
  const advice = ready ? p.hint : null;
  const words = dealing ? '' : !advice ? followLine(view, me, names)
    : advice.t === 'play' ? TEXT.hintPlay(cardName(advice.card), advice.suit) : advice.t === 'draw' ? TEXT.hintDraw : TEXT.hintPass;
  const stockPile = <Pile faceDown label={TEXT.stock} count={stock} zone="stock" glow={ready && drawable && (playable.length === 0 || p.hint?.t === 'draw')} />;
  const pile = dealing ? [] : view.pile;

  return (
    <div
      {...root} className="relative flex size-full max-w-md flex-col"
      onClick={(e) => {
        if (dealing) show.skip();
        else if (up !== null && !(e.target as Element).closest('button')) lower();
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || up === null) return;
        e.stopPropagation();
        lower();
      }}
    >
      <div className="flex min-h-0 flex-1 flex-col justify-evenly gap-1">
        <div className="relative flex shrink-0 justify-center">
          <OpponentHand count={dealing ? 0 : theirs} name={names[them]} thinking={!myTurn && !playing && session.seats[them].who === 'tide' && view.phase === 'play'} />
          {theirs === 1 && !dealing && <Badge tone="shell" className="ce-drop absolute top-1/2 left-[calc(50%+3rem)] -translate-y-1/2">{TEXT.lastCardTag}</Badge>}
        </div>

        <div className="relative flex shrink-0 items-start justify-between px-3">
          <div className="relative w-[5.5rem] shrink-0">
            {dealing && dealing.buried > 0 && (
              <span aria-hidden="true" className="ce-peek absolute top-1 left-3 grid h-14 w-10 place-items-center rounded-lg bg-surface font-display text-2xl font-bold text-accent shadow-card ring-1 ring-line">8</span>
            )}
            {myTurn && drawable && !dealing ? (
              <button
                type="button" aria-label={view.stock.length > 0 ? TEXT.stockLabel(view.stock.length, left) : TEXT.shuffleLabel(left)} aria-disabled={!ready || undefined}
                className="rounded-control transition-transform active:scale-[.97]" onClick={() => direct({ t: 'draw' })} data-testid="ce-stock"
              >
                {stockPile}
              </button>
            ) : stockPile}
          </div>
          <div className="flex w-[7.75rem] shrink-0 justify-center" data-testid="ce-pile">
            <Pile
              label={TEXT.pile} count={pile.length} cards={pile.slice(-PILE_SHOWN)} top={topOf(pile)} fan={PILE_SHOWN} zone="discard" glow={upFits && !picking}
              {...(upFits && !picking ? { onTap: () => play(up), action: undefined } : {})}
            />
          </div>
          <div className="relative flex w-[5.5rem] shrink-0 justify-center pt-1">
            <div className={cx(dealing && 'invisible')}><SuitBadge suit={view.suit} by={by} /></div>
            {show.bloom && !still && <Bloom suit={show.bloom} />}
          </div>
        </div>

        <p ref={line} tabIndex={-1} className="min-h-6 shrink-0 px-4 text-center text-base leading-6 font-semibold text-balance outline-none" data-testid="ce-line">{words}</p>
      </div>

      {picking && (
        <SuitPicker
          rest={mine.filter((c) => c !== up)} chosen={offered?.card === up ? (offered.suit ?? null) : null} hints={p.hints}
          onPick={(suit) => {
            haptics.tap();
            p.propose({ t: 'play', card: up, suit });
          }}
        />
      )}
      <div className={cx('ce-hand relative shrink-0', picking && mine.length > ONE_ROW && '-mt-3.5', offered !== null && !needsSuit(offered.card) && 'ce-bob')}>
        {!picking && (
          <div className={cx('pointer-events-none absolute inset-x-3 top-0 z-10 flex h-11 items-center gap-2 *:pointer-events-auto', leftHanded && 'flex-row-reverse')}>
            {myTurn && !dealing && (
              passable ? (
                <Button size="sm" className="min-h-11" onClick={() => direct({ t: 'pass' })} data-testid="ce-pass">{TEXT.pass}</Button>
              ) : (
                <Button
                  size="sm" variant={ready && playable.length === 0 ? 'primary' : 'secondary'} className="min-h-11 whitespace-nowrap" disabled={!drawable} aria-disabled={!ready || undefined}
                  onClick={() => direct({ t: 'draw' })} data-testid="ce-draw"
                >
                  {!drawable ? TEXT.noMore : view.stock.length === 0 ? TEXT.shuffleAndDraw : TEXT.draw(left)}
                </Button>
              )
            )}
            {up === null && !dealing && (
              <>
                {mine.length === 1 ? <Badge tone="shell" className="ce-drop">{TEXT.lastCardTag}</Badge> : view.stock.length > 0 && <span className="min-w-0 truncate text-sm font-semibold text-ink-2" data-testid="ce-count">{cardsText(mine.length)}</span>}
                <span className="flex-1" />
                {mine.length > 1 && (
                  <Button size="sm" variant="ghost" icon={ArrowDownUp} className="min-h-11 whitespace-nowrap" onClick={() => order.sortBy(order.mode === 'suit' ? 'rank' : 'suit')}>
                    {order.mode === 'suit' ? TEXT.sortRanks : TEXT.sortSuits}
                  </Button>
                )}
              </>
            )}
          </div>
        )}
        <Hand
          cards={dealing ? [] : order.ordered} selected={up === null ? [] : [up]} playable={ready ? playable : undefined} disabled={!ready} newest={order.newest}
          onTap={tap} onPlay={play} onReorder={picking ? undefined : order.setOrder}
        />
      </div>
      {show.layer}
    </div>
  );
}

/** The named suit grows out of the card and settles into the badge. */
function Bloom({ suit }: { suit: Suit }): ReactElement {
  return <span aria-hidden="true" className="ce-bloom pointer-events-none absolute top-2 left-1/2 z-10"><SuitShape suit={suit} size={44} /></span>;
}
