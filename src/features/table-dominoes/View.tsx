// The table: the other hand on top, the chain in the middle, my rack below, and the round card over it (spec section 3).
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactElement } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowDownUp } from 'lucide-react';
import { haptics, sfx } from '@/core/fx';
import { Button, DEFAULT_OTTER_LOOK, OtterAvatar, Skeleton, cx } from '@/core/ui';
import { otherSeat, type Seat } from '@/kits/table-core-kit';
import type { ViewProps } from '@/kits/table-shell-kit';
import { Chain, type Origin } from './Chain';
import { TEXT, WHY } from './content';
import { ACTION, GAP, STRIP, chainHeight, fit, rackShape } from './layout';
import { Rack, rackSpot, type Fits, type RackTile } from './Rack';
import { RoundCard, RoundsSheet } from './RoundCard';
import { FLOOR, ends, fitsAt, shorterArm } from './rules';
import type { DominoEvent, DominoMove, DominoState, End, LineTile } from './rules';
import { TileBack, TileUp } from './Tile';
import { isFace, numberWords, numbersIn, tileWords } from './tiles';
import { usePlayback, type Fx } from './usePlayback';

type Props = ViewProps<DominoState, DominoMove, DominoEvent>;

const PAD = 16;
const MAX_WIDTH = 520;
const BACKS_SHOWN = 10;
/** A drawn tile glows this long before it takes its sorted place. */
const GLOW_MS = 600;
/** From this many tiles in one draw, an otter cannot look. */
const TOO_MANY = 3;
const SORT_KEY = 'table-dominoes.sort';
type SortBy = 'id' | 'fits';

function isView(x: unknown): x is DominoState {
  const s = x as Partial<DominoState> | null;
  return Array.isArray(s?.hands?.[0]) && Array.isArray(s.hands[1]) && Array.isArray(s.line) && Array.isArray(s.bones) && Array.isArray(s.rounds);
}

function readSort(): SortBy {
  try {
    return localStorage.getItem(SORT_KEY) === 'fits' ? 'fits' : 'id';
  } catch {
    return 'id'; // no storage: a convenience only
  }
}

export function View(p: Props): ReactElement {
  if (!isView(p.view)) throw new Error(TEXT.badView); // the shell's error card is better than half a table
  if (p.phase === 'loading') return <Resting />;
  return <Table key={`${p.session.matchId}/${p.view.cur.seed}`} {...p} />;
}

function Resting(): ReactElement {
  return (
    <div className="flex size-full items-end justify-center gap-2 p-4" aria-hidden="true">
      {Array.from({ length: 7 }, (_, i) => <Skeleton key={i} width={36} height={72} />)}
    </div>
  );
}

function useBox(): [React.RefObject<HTMLDivElement | null>, { W: number; H: number }] {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ W: 328, H: 436 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = (): void => {
      if (el.clientWidth > 0 && el.clientHeight > 0) setBox((b) => (b.W === el.clientWidth && b.H === el.clientHeight ? b : { W: el.clientWidth, H: el.clientHeight }));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, box];
}

function Table(p: Props): ReactElement {
  const { view, me, interactive, playing, propose, proposed, cancel, why, say, phase, names, session, hint } = p;
  const other = otherSeat(me);
  const [box, { W, H }] = useBox();

  // ---- the round card ------------------------------------------------------------------------------------------
  // whoever arrives on a finished round has not read it yet: the card then stays although the other side deals
  const [seenRound, setSeenRound] = useState(() => view.rounds.length - (view.phase === 'between' ? 1 : 0));
  const over = view.phase === 'over' || phase === 'over';
  const card = !over && view.rounds.length > 0 && (view.phase === 'between' || seenRound < view.rounds.length);
  // the finished line stays under the card, even when the next round has begun
  const [finished, setFinished] = useState<DominoState | null>(null);
  if (view.phase === 'between' && finished !== view) setFinished(view);
  const kept = finished?.rounds.length === view.rounds.length ? finished : null;

  // ---- my proposal ---------------------------------------------------------------------------------------------
  // A move that ends the round is not shown before the server has it. Until then my tile stays where I put it.
  const held = useRef<{ move: DominoMove; view: DominoState } | null>(null);
  if (proposed) held.current = { move: proposed, view };
  const mineLying = proposed ?? ((session.busy || playing) && held.current?.view === view ? held.current.move : null);
  const ghost = mineLying?.t === 'play' ? mineLying : null;
  useEffect(() => {
    if (!proposed && !session.busy && !playing) held.current = null;
  }, [proposed, session.busy, playing]);

  const { shown, fx, pace, still } = usePlayback({
    view, me, playing, onPlayed: p.onPlayed, speed: p.comfort.speed, covered: card, ready: (tile) => ghost?.tile === tile,
  });
  // a match that was called off keeps its view masked; the whole truth is in the Fair Shake
  const opened = phase === 'over' && !playing ? session.fair.finalState : null;
  const table: DominoState = card && kept ? kept : opened && isView(opened) ? opened : shown;

  // ---- picking -------------------------------------------------------------------------------------------------
  const live = interactive && !card && !playing && view.phase === 'play';
  const [picked, setPicked] = useState<number | null>(null);
  if (picked !== null && (!live || !view.hands[me].includes(picked))) setPicked(null);
  const [sheet, setSheet] = useState(false);
  const [sortBy, setSortBy] = useState(readSort);
  const mayDraw = live && p.legal.length === 1 && p.legal[0]!.t === 'draw';
  const lead = live && view.line.length === 0;

  const touch = (): void => {
    haptics.tap();
    sfx.play('tap');
  };
  const onTile = (tile: number): void => {
    if (ghost?.tile === tile || picked === tile) {
      setPicked(null);
      if (proposed) cancel();
      return;
    }
    const at = fitsAt(view, tile);
    const e = ends(view);
    if (live && at === 'LR' && e && e[0] !== e[1]) {
      if (proposed) cancel();
      setPicked(tile);
      touch();
      return;
    }
    setPicked(null);
    if (live && at !== '') touch();
    // a tile that does not fit is proposed too: the shell then says why not, or whose go it is
    propose({ t: 'play', tile, end: at === 'LR' ? shorterArm(view) : at === 'L' ? 'L' : 'R' });
  };
  const onEnd = (end: End): void => {
    const e = ends(view);
    if (!live) {
      if (e) say(TEXT.end(end, end === 'L' ? e[0] : e[1]));
      return;
    }
    const tile = picked ?? ghost?.tile;
    if (tile === undefined) {
      why(WHY.pickFirst);
      return;
    }
    setPicked(null);
    touch();
    propose({ t: 'play', tile, end });
  };
  const putDown = (): void => {
    setPicked(null);
    if (proposed) cancel();
  };

  // ---- drawn tiles glow, are read out once, and one of them gets the focus -----------------------------------------
  const drawn = fx?.t === 'draw' && fx.seat === me ? fx : null;
  const [glow, setGlow] = useState<readonly number[]>([]);
  if (drawn && drawn.tiles.length && glow !== drawn.tiles) setGlow(drawn.tiles);
  const told = useRef<readonly number[] | null>(null);
  useEffect(() => {
    if (playing || glow.length === 0) return;
    if (told.current !== glow) {
      told.current = glow;
      const list = glow.map(tileWords);
      const fits = glow.findLast((id) => view.phase === 'play' && fitsAt(view, id) !== '');
      say(TEXT.youDrew(list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0]!, fits === undefined ? null : TEXT.cap(tileWords(fits))));
    }
    const timer = setTimeout(() => setGlow([]), GLOW_MS);
    return () => clearTimeout(timer);
  }, [playing, glow, view, say]);
  const focus = live && glow.length > 0 ? (glow.findLast((id) => fitsAt(view, id) !== '') ?? null) : null;

  // ---- the deal ------------------------------------------------------------------------------------------------
  const [firstRound] = useState(view.round);
  const untouched = view.phase === 'play' && view.rounds.length === 0 && view.line.length <= 1 && session.commitNo === 0;
  const deal = view.round !== firstRound || untouched;
  const [opening, setOpening] = useState(untouched && view.line.length === 1);
  const dealing = deal && !card && view.phase === 'play';
  const dealtRound = useRef<number | null>(null);
  useEffect(() => {
    if (!dealing || dealtRound.current === view.round) return;
    const fresh = view.line.length <= 1 && view.hands[0].length + view.hands[1].length >= 12;
    if (!fresh) return;
    dealtRound.current = view.round;
    sfx.play('whoosh', { volume: 0.6 });
    if (pace > 0) for (let i = 0; i < 7; i++) sfx.play('flip', { volume: 0.35, delay: (0.12 + i * 0.045) * pace, pitch: 0.95 + i * 0.02 });
  }, [dealing, view.round, view.line.length, view.hands, pace]);
  useEffect(() => {
    if (!opening) return;
    const land = setTimeout(() => {
      sfx.play('place', { pitch: 0.7 });
      haptics.medium();
    }, still ? 0 : 500 * pace + 340);
    const done = setTimeout(() => setOpening(false), still ? 50 : 500 * pace + 500);
    return () => {
      clearTimeout(land);
      clearTimeout(done);
    };
  }, [opening, still, pace]);

  // ---- my rack -------------------------------------------------------------------------------------------------
  const hand = table.hands[me];
  const e = ends(view);
  const rack = useMemo((): RackTile[] => {
    const reach = (id: number): Fits => (live ? fitsAt(view, id) : '');
    const settled = hand.filter((id) => !glow.includes(id));
    const order = sortBy === 'fits' && live && e ? [...settled.filter((id) => reach(id) !== ''), ...settled.filter((id) => reach(id) === '')] : settled;
    return [...order, ...glow.filter((id) => hand.includes(id))].map((id) => ({
      id, fits: reach(id), picked: picked === id, away: ghost?.tile === id, fresh: glow.includes(id), hinted: live && hint?.t === 'play' && hint.tile === id,
    }));
  }, [hand, glow, live, view, sortBy, e, picked, ghost, hint]);
  const shape = rackShape(Math.max(1, rack.length), W);
  const chainH = chainHeight(H, shape.height, card);
  const chainTop = STRIP + GAP;
  const rackTop = chainTop + chainH + GAP + ACTION + GAP;

  // where a tile was on this phone before it moved, in px of the chain area
  const places = useRef(new Map<number, Origin>());
  useEffect(() => {
    if (card) return;
    places.current = new Map(rack.map((t, i) => {
      const at = rackSpot(i, rack.length, W, shape);
      return [t.id, { x: at.x, y: at.y + rackTop - chainTop, w: shape.tile.w }];
    }));
  });
  const originOf = (tile: number): Origin => places.current.get(tile) ?? { x: 34, y: -GAP - STRIP / 2, w: 12 };

  // ---- the chain only ever shrinks within a round --------------------------------------------------------------
  const [cap, setCap] = useState({ round: table.round, W, u: 26 });
  const room = cap.round === table.round && cap.W === W ? cap.u : 26;
  const f = useMemo(() => (table.line.length ? fit(table.line as LineTile[], table.start, W, chainH, room) : null), [table.line, table.start, W, chainH, room]);
  const nextU = f?.u ?? 26;
  if (!card && (cap.round !== table.round || cap.W !== W || nextU < cap.u)) setCap({ round: table.round, W, u: nextU });

  const chosen = picked !== null || ghost !== null;
  const wanted = live ? (picked !== null ? fitsAt(view, picked) : ghost && e && e[0] !== e[1] ? fitsAt(view, ghost.tile) : '') : '';
  const jammed = (fx?.t === 'round' && fx.how !== 'out') || ((view.phase !== 'play' || card) && (table.rounds.at(-1)?.how ?? 'out') !== 'out' && table.phase !== 'play');
  const lastTile = table.last && table.line.length ? table.line[table.last.end === 'L' ? 0 : table.line.length - 1]!.id : null;
  const style: CSSProperties = { height: 'var(--table-view-h, 436px)', maxWidth: MAX_WIDTH + 2 * PAD, paddingInline: PAD };
  const said = ghost ? TEXT.proposedAria(tileWords(ghost.tile)) : null;

  return (
    <div className="flex w-full flex-col items-center" style={style} data-dominoes data-live={interactive && !card ? '' : undefined} data-round={view.round} data-phase={view.phase}>
      <div ref={box} className="flex size-full min-h-0 flex-col" style={{ gap: GAP }}>
        <Opponent s={table} seat={other} names={names} deal={dealing && untouched} fx={fx} still={still} pace={pace} otter={fx ? session.seats[fx.t === 'round' ? me : fx.seat].otter : null} tide={fx !== null && fx.t !== 'round' && session.seats[fx.seat].who === 'tide'} W={W} open={over} />
        <Chain
          key={`line-${table.round}`} s={table} f={f} W={W} H={chainH} ghost={card ? null : ghost} wanted={wanted} chosen={chosen} live={live}
          hintEnd={live && hint?.t === 'play' ? hint.end : null} grey={jammed} ripple={fx?.t === 'round' && fx.how === 'out'} opening={opening} still={still} pace={pace || 0.01}
          originOf={originOf} onEnd={onEnd} onGhost={() => ghost && propose(ghost)} onEmpty={putDown}
        />
        {card ? (
          <RoundCard
            key={`card-${view.rounds.length}`} s={view} me={me} names={names} W={W} tile={kept ? lastTile : null}
            mayDeal={interactive && view.phase === 'between'}
            onDeal={() => {
              setSeenRound(view.rounds.length);
              propose({ t: 'deal' }, { direct: true });
            }}
            onOn={() => {
              touch();
              setSeenRound(view.rounds.length);
            }}
          />
        ) : (
          <>
            <Actions
              s={table} me={me} names={names} live={live} lead={lead} lying={ghost !== null} hints={p.hints} sortBy={sortBy} n={hand.length}
              choice={live && picked !== null && e ? e : null} mayDraw={mayDraw} drawing={session.busy && !ghost && phase !== 'over'}
              onEnd={onEnd} onDraw={() => propose({ t: 'draw' }, { direct: true })} onRounds={() => setSheet(true)}
              onSort={() => {
                const next: SortBy = sortBy === 'id' ? 'fits' : 'id';
                setSortBy(next);
                say(TEXT.sorted(TEXT.sortBy[next]));
                try {
                  localStorage.setItem(SORT_KEY, next);
                } catch {
                  // no storage: it lasts until the screen closes
                }
              }}
            />
            <Rack
              key={`rack-${table.round}`} tiles={rack} W={W} live={live} lead={lead} deal={dealing} still={still} pace={pace || 0.01} shrug={fx?.t === 'pass' && fx.seat === me}
              faceDown={session.busy && playing !== null && drawn !== null} focus={focus} onTile={onTile}
            />
          </>
        )}
      </div>
      <p className="sr-only" aria-live="polite">{said}</p>
      <RoundsSheet s={view} names={names} open={sheet} onClose={() => setSheet(false)} />
    </div>
  );
}

function Opponent({ s, seat, names, deal, fx, still, pace, otter, tide, W, open }: {
  s: DominoState; seat: Seat; names: [string, string]; deal: boolean; fx: Fx | null; still: boolean; pace: number;
  otter: Props['session']['seats'][0]['otter']; tide: boolean; W: number;
  /** The match is over: what is left lies face up. */
  open: boolean;
}): ReactElement {
  const hand = s.hands[seat];
  const voids = numbersIn(s.voids[seat]);
  const up = open && hand.length > 0 && hand.every(isFace);
  const shownTiles = up ? hand : hand.slice(0, BACKS_SHOWN);
  const step = up ? Math.min(16, 110 / Math.max(1, hand.length)) : 6;
  const w = up ? 14 : 12;
  const mine = fx !== null && fx.t !== 'round' && fx.seat !== seat;
  const drew = fx?.t === 'draw' && !mine ? fx : null;
  const passes = fx?.t === 'pass' && !mine;
  const stack = [2, 6, 10, 14].filter((n) => s.bones.length >= n).length + (s.bones.length > 0 && s.bones.length < 2 ? 1 : 0);
  const cannotLook = fx?.t === 'draw' && fx.n >= TOO_MANY && !tide;
  return (
    <div className="relative flex shrink-0 items-center gap-2" style={{ height: STRIP }} data-opponent data-count={hand.length} data-bones={s.bones.length}>
      <p className="sr-only">{TEXT.opponent(names[seat], hand.length, s.bones.length, voids.map(numberWords).join(' or '))}</p>
      <motion.div
        aria-hidden="true" className="relative shrink-0" style={{ width: Math.max(0, shownTiles.length - 1) * step + w, height: 2 * w }}
        animate={passes && !still ? { x: [0, -4, 4, 0] } : { x: 0 }} transition={{ duration: 0.2 * pace }}
      >
        {shownTiles.map((id, i) => (
          <motion.span
            key={i} className="absolute top-0" style={{ left: i * step }} initial={still ? false : deal ? { y: 70, x: W / 2 - 40, opacity: 0 } : { x: 14, opacity: 0 }}
            animate={{ x: 0, y: 0, opacity: 1 }} transition={{ duration: still ? 0 : 0.3 * (pace || 0.01), delay: deal ? (0.02 + i * 0.045) * pace : 0 }}
          >
            {up ? <TileUp id={id} w={w} /> : <TileBack w={w} />}
          </motion.span>
        ))}
      </motion.div>
      <span aria-hidden="true" className="nums shrink-0 text-lg leading-none font-extrabold">{hand.length}</span>
      <div aria-hidden="true" className="flex min-w-0 flex-1 flex-wrap items-center gap-1 overflow-hidden" style={{ maxHeight: STRIP }}>
        {drew ? <span className="rounded-pill bg-shell-soft px-2 py-0.5 text-sm font-bold" data-drew={drew.n}>{TEXT.drew(drew.n)}</span>
          : passes ? <span className="rounded-pill bg-surface-2 px-2 py-0.5 text-sm font-bold">{TEXT.passes}</span>
            : voids.map((n) => <span key={n} data-void={n} className="nums rounded-pill border border-line-strong bg-surface px-1.5 text-xs leading-5 font-bold whitespace-nowrap">{TEXT.no(n)}</span>)}
      </div>
      <AnimatePresence>
        {cannotLook && (
          <motion.span aria-hidden="true" data-cannot-look className="absolute z-10" style={{ right: 118, bottom: 0 }} initial={{ y: still ? 0 : 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: still ? 0 : 30, opacity: 0 }} transition={{ duration: 0.18 }}>
            <Peeker look={otter} />
          </motion.span>
        )}
      </AnimatePresence>
      <div aria-hidden="true" className="flex shrink-0 items-center gap-1.5">
        <span className="nums text-right text-sm leading-4 font-semibold text-ink-2">{TEXT.boneyard(s.bones.length)}</span>
        <span className="relative block" style={{ width: 24, height: 30 }}>
          {Array.from({ length: stack }, (_, i) => <span key={i} className="absolute left-0 rotate-90" style={{ left: 6, bottom: i * 4 - 4 }}><TileBack w={12} /></span>)}
        </span>
      </div>
    </div>
  );
}

/** An otter with both paws over its eyes. */
function Peeker({ look }: { look: Props['session']['seats'][0]['otter'] }): ReactElement {
  const fur = look?.fur ?? DEFAULT_OTTER_LOOK.fur;
  return (
    <span className="relative block size-9">
      <OtterAvatar look={look ?? DEFAULT_OTTER_LOOK} size={36} mood="worried" animated={false} />
      <svg viewBox="0 0 36 36" className="absolute inset-0" fill={fur} stroke="var(--color-ink)" strokeWidth="0.8" strokeOpacity="0.55">
        <ellipse cx="12.6" cy="17" rx="4.6" ry="3.6" transform="rotate(-18 12.6 17)" /><ellipse cx="23.4" cy="17" rx="4.6" ry="3.6" transform="rotate(18 23.4 17)" />
      </svg>
    </span>
  );
}

function Actions({ s, me, names, live, lead, lying, hints, sortBy, n, choice, mayDraw, drawing, onEnd, onDraw, onRounds, onSort }: {
  s: DominoState; me: Seat; names: [string, string]; live: boolean; lead: boolean; lying: boolean; hints: boolean; sortBy: SortBy; n: number;
  /** The two numbers a picked tile may go to. */
  choice: [number, number] | null;
  mayDraw: boolean; drawing: boolean;
  onEnd(end: End): void; onDraw(): void; onRounds(): void; onSort(): void;
}): ReactElement {
  const missing = numbersIn(s.voids[me]);
  if (choice) {
    return (
      <div className="flex shrink-0 gap-2" style={{ height: ACTION }}>
        {(['L', 'R'] as const).map((end, i) => <Button key={end} variant="secondary" className="min-w-0 flex-1" onClick={() => onEnd(end)}>{TEXT.endButton(end, choice[i]!)}</Button>)}
      </div>
    );
  }
  const round = (
    <button type="button" onClick={onRounds} aria-label={TEXT.roundAria(s.round)} className="h-11 shrink-0 rounded-control border border-line-strong bg-surface px-2.5 text-sm leading-4 font-semibold">{TEXT.round(s.round)}</button>
  );
  if (mayDraw || drawing) {
    return (
      <div className="flex shrink-0 items-center gap-2" style={{ height: ACTION }}>
        {round}
        <button
          type="button" disabled={!mayDraw} onClick={onDraw} data-draw
          className="flex h-12 min-w-0 flex-1 touch-manipulation flex-col items-center justify-center rounded-control bg-primary px-2 text-primary-ink shadow-soft transition-transform active:scale-[0.98] disabled:opacity-70"
        >
          <span className="text-base leading-5 font-bold">{mayDraw ? TEXT.draw : TEXT.drawing}</span>
          <span className="nums text-xs leading-4">{TEXT.drawNote(Math.max(0, s.bones.length - FLOOR))}</span>
        </button>
      </div>
    );
  }
  const line = live && lead && !lying ? TEXT.lead : live && hints && !lying ? TEXT.tapRaised : null;
  return (
    <div className="flex shrink-0 items-center gap-2" style={{ height: ACTION }}>
      {round}
      <button type="button" onClick={onSort} aria-label={`${TEXT.yourTiles(n)}. ${TEXT.sortAria(TEXT.sortBy[sortBy])}`} className="flex h-11 min-w-0 flex-1 flex-col items-start justify-center rounded-control px-1.5 text-left">
        <span className="nums flex items-center gap-1 text-sm leading-4 font-semibold">{TEXT.yourTiles(n)}<ArrowDownUp size={13} aria-hidden="true" className="text-ink-2" /></span>
        {line && <span className={cx('max-w-full text-sm leading-4 text-ink-2', !lead && 'truncate')} data-line-hint>{line}</span>}
      </button>
      {missing.length > 0 && (
        <p className="max-w-[45%] shrink-0 text-right text-xs leading-4 text-ink-2" data-my-voids={missing.join(',')} aria-label={TEXT.knowsAria(names[otherSeat(me)], missing.map(numberWords).join(' or '))} role="note">
          <span className="block truncate">{TEXT.knows(names[otherSeat(me)])}</span>
          <span className="nums block font-bold text-ink">{missing.map(TEXT.no).join(' · ')}</span>
        </p>
      )}
    </div>
  );
}
