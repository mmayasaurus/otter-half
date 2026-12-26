// What the shell puts on the table (spec section 3): the other grid and the two piles, the strip, my six, and the card
// between two holes. Taps become moves here; the shell confirms, sends and takes back.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { sfx } from '@/core/fx';
import { cx } from '@/core/ui';
import { HIDDEN, otherSeat } from '@/kits/table-core-kit';
import { Pile, PlayingCard, cardName, cardSfx } from '@/kits/table-cards-kit';
import type { ViewProps } from '@/kits/table-shell-kit';
import { COL_GAP, Grid, ROW_GAP, Spot, heightOf, type CellLook } from './Cards';
import { REFUSED, TABLE, WHY } from './content';
import { HoleCard, useSeenHoles } from './HoleCard';
import { finishedHole, game, hasTurnedUp, isLastTurn, pileTop } from './rules';
import type { GolfEvent, GolfMove, GolfState } from './rules';
import { Strip, stripText } from './Strip';
import { freshHole, usePlayback } from './usePlayback';

type Props = ViewProps<GolfState, GolfMove, GolfEvent>;
type Pick = { k: 'none' } | { k: 'up'; cell: number } | { k: 'lift' } | { k: 'throw' };

const NONE: Pick = { k: 'none' };
const BAND = 118;
const STRIP = 44;
const GAPS = 16;
/** A second tap on the chosen cell plays it, but not one that was meant as the first. */
const AGAIN_MS = 350;
const codeOf = (m: GolfMove | null): string => (m ? game.encode!(m) : '');

export function View(p: Props): ReactElement {
  return <Table key={`${p.session.matchId}/${p.view.root.seed}`} {...p} />;
}

/** Card width and spare room for a given height of the table. The strip grows with large text, and my cards make room. */
export function fitTable(height: number, strip = STRIP): { width: number; lift: number } {
  const h = Math.min(118, Math.max(72, Math.floor((height - BAND - strip - GAPS - ROW_GAP) / 2)));
  const spare = height - (BAND + strip + GAPS + ROW_GAP + 2 * h);
  return { width: Math.round(h / 1.4), lift: Math.min(12, Math.max(3, Math.floor(spare / 2))) };
}

interface Measured {
  height: number;
  strip: number;
  /** Text so large that a word under each pile would run into its neighbour. */
  large: boolean;
}

function useMeasured(): [React.RefObject<HTMLDivElement | null>, Measured] {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Measured>({ height: 436, strip: STRIP, large: false });
  useLayoutEffect(() => {
    const el = ref.current;
    const strip = el?.querySelector<HTMLElement>('[data-strip]');
    if (!el || !strip) return;
    const read = (): void => {
      if (el.clientHeight === 0) return;
      const next = {
        height: el.clientHeight, strip: Math.max(STRIP, strip.offsetHeight), large: parseFloat(getComputedStyle(document.documentElement).fontSize) > 20,
      };
      setSize((old) => (old.height === next.height && old.strip === next.strip && old.large === next.large ? old : next));
    };
    read();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(read);
    observer.observe(el);
    observer.observe(strip);
    return () => observer.disconnect();
  }, []);
  return [ref, size];
}

function Table(p: Props): ReactElement {
  const { session, view, me, interactive, playing, propose, proposed, cancel, why, say, phase, names, comfort, hints, lastEvents } = p;
  const them = otherSeat(me);
  const partner = names[them];
  const [box, { height, strip: stripHeight, large }] = useMeasured();
  const { width, lift } = fitTable(height, stripHeight);

  // ---- what lies on the table ------------------------------------------------------------------------------------------------
  const running = phase !== 'over' && phase !== 'shelved' && !view.over;
  const [seen, markSeen] = useSeenHoles(session.matchId, session.mode === 'solo' || session.mode === 'tabletop', view.holes.length);
  const covered = running && view.holes.length > seen;
  const play = usePlayback({
    view, me, playing, onPlayed: p.onPlayed, speed: comfort.speed, covered, opening: session.commitNo === 0 && !view.over && game.toMove(view) === 'both',
  });
  const { dealing } = play;
  const s = useMemo(() => {
    if (covered) {
      const n = view.holes.length;
      return play.finished && play.finished.holes.length === n ? play.finished : { ...finishedHole(view, n), pile: [] };
    }
    return dealing ? freshHole(view, dealing === 'down') : play.shown;
  }, [covered, view, dealing, play.finished, play.shown]);
  const next = game.toMove(s);
  const still = playing !== null || covered || dealing !== null;

  // ---- choosing ----------------------------------------------------------------------------------------------------------------
  const turnUp = !hasTurnedUp(view, me) && !view.over;
  const [pick, setPick] = useState<Pick>(NONE);
  // whatever was half chosen belongs to one position; the turn-up is mine alone, so the other side's does not disturb it
  const stamp = turnUp ? `up ${view.hole}` : `${session.commitNo} ${String(interactive)} ${String(playing !== null)}`;
  const [since, setSince] = useState(stamp);
  if (since !== stamp) {
    setSince(stamp);
    setPick(NONE);
  }
  // a move that turns something over waits for the server: until then it stays drawn as I offered it
  const sent = useRef<GolfMove | null>(null);
  if (proposed) sent.current = proposed;
  else if (!session.busy) sent.current = null;
  const offer = still ? null : (proposed ?? sent.current);
  const drawing = session.busy && !still && !offer && !turnUp && view.held === null;
  const lifted = !still && view.held === null && (pick.k === 'lift' || offer?.t === 'take');
  const throwing = !still && view.held !== null && view.turn === me && (pick.k === 'throw' || offer?.t === 'toss');
  const last = isLastTurn(view);

  const armed = useRef(false);
  const offered = codeOf(proposed);
  useEffect(() => {
    armed.current = false;
    if (!offered) return;
    const timer = setTimeout(() => (armed.current = true), AGAIN_MS);
    return () => clearTimeout(timer);
  }, [offered]);

  /** Not my go, or nothing to choose: say why, in the shell's words where it has them. */
  const idle = (): boolean => {
    if (interactive && !still) return false;
    if (!running || still || session.busy) return true;
    if (hasTurnedUp(view, me) && game.toMove(view) === them && !hasTurnedUp(view, them)) why(WHY.waitingFor(partner));
    else propose({ t: 'draw' }); // off turn this only makes the shell say whose go it is
    return true;
  };
  const touch = (): void => cardSfx.lift();
  const offerMove = (m: GolfMove): void => {
    const again = codeOf(m) === offered;
    if (again && !armed.current) return;
    if (!again) touch();
    propose(m, again ? { direct: true } : undefined);
  };

  const onCell = (cell: number): void => {
    if (idle()) return;
    if (turnUp) {
      if (offer?.t === 'up') {
        const other = offer.cells.find((c) => c !== cell)!;
        if (!offer.cells.includes(cell)) return why(REFUSED.twoCards);
        touch();
        cancel();
        setPick({ k: 'up', cell: other });
      } else if (pick.k === 'up' && pick.cell !== cell) {
        touch();
        propose({ t: 'up', cells: [Math.min(pick.cell, cell), Math.max(pick.cell, cell)] });
        setPick(NONE);
      } else {
        touch();
        setPick(pick.k === 'up' ? NONE : { k: 'up', cell });
      }
      return;
    }
    if (view.held === null) {
      if (lifted) offerMove({ t: 'take', cell });
      else {
        setNudge((n) => n + 1);
        why(REFUSED.drawFirst);
      }
      return;
    }
    if (!throwing) return offerMove({ t: 'swap', cell });
    if (view.up[me][cell]) return why(WHY.alreadyUpPick);
    offerMove({ t: 'toss', flip: cell });
  };
  const onStock = (): void => {
    if (idle()) return;
    if (turnUp) return why(WHY.turnUpFirst);
    if (view.held !== null) return why(REFUSED.alreadyDrawn);
    propose({ t: 'draw' }, { direct: true });
  };
  const keep = (): void => {
    touch();
    if (proposed) cancel();
    setPick(NONE);
  };
  const onPile = (): void => {
    if (idle()) return;
    if (turnUp) return why(WHY.turnUpFirst);
    if (view.held === null) {
      if (lifted) return keep();
      touch();
      return setPick({ k: 'lift' });
    }
    if (last) return offerMove({ t: 'toss', flip: null });
    if (throwing) return keep();
    touch();
    if (proposed) cancel();
    setPick({ k: 'throw' });
  };

  // ---- a word when it becomes my go, and only when I have watched it become so ------------------------------------------------------
  const watched = useRef(false);
  if (playing) watched.current = true;
  const top = pileTop(view);
  useEffect(() => {
    if (!interactive || covered || !watched.current) return;
    watched.current = false;
    if (turnUp || view.turn !== me || game.toMove(view) !== me) return;
    if (view.held === null) say(TABLE.yourGo(cardName(top!)));
    else if (hints) say((last ? TABLE.placeLast : TABLE.placeIt)(cardName(view.held)));
  }, [interactive, covered, turnUp, view, me, hints, last, top, say]);

  const [nudge, setNudge] = useState(0);
  const piles = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (nudge > 0) piles.current?.animate?.([{ transform: 'none' }, { transform: 'scale(1.06)' }, { transform: 'none' }], { duration: 260, easing: 'ease-in-out' });
  }, [nudge]);

  const closeCard = useCallback(() => {
    markSeen(view.holes.length);
    sfx.play('whoosh', { volume: 0.5 });
    play.deal();
  }, [markSeen, view.holes.length, play.deal]);

  // ---- drawing -------------------------------------------------------------------------------------------------------------------------
  const myGo = interactive && !still && !turnUp;
  const hint = still || offer ? null : p.hint;
  const incoming = offer?.t === 'take' ? top : offer?.t === 'swap' ? view.held! : undefined;
  const target = offer?.t === 'take' || offer?.t === 'swap' ? offer.cell : offer?.t === 'toss' ? offer.flip : null;
  const freshCells = useMemo(() => (seat: number): number[] => {
    if (playing || covered || dealing || !lastEvents) return [];
    return lastEvents.flatMap((e) => (e.t === 'deal' ? [] : (e.t === 'swap' || e.t === 'flip') && e.seat === seat ? [e.cell] : e.t === 'up' && e.seat === seat ? e.cells : []));
  }, [playing, covered, dealing, lastEvents]);
  const newHole = lastEvents?.some((e) => e.t === 'deal') ?? false;
  const news = (seat: 0 | 1): number[] => (newHole || view.over ? [] : freshCells(seat));
  const myNews = news(me);
  const theirNews = news(them);

  const look = (cell: number): CellLook => {
    const chosen = turnUp ? (offer?.t === 'up' ? offer.cells.includes(cell) : pick.k === 'up' && pick.cell === cell) : target === cell;
    const could = interactive && !still && !offer && (turnUp || (view.held === null ? lifted : throwing ? !view.up[me][cell] : true));
    const flips = offer?.t === 'toss';
    const hinted = hint !== null && hint !== undefined && (hint.t === 'up' ? hint.cells.includes(cell) : hint.t === 'toss' ? hint.flip === cell : hint.t !== 'draw' && hint.cell === cell);
    return {
      open: could && !chosen, picked: chosen, hinted, fresh: myNews.includes(cell),
      incoming: chosen && !turnUp && !flips ? incoming : undefined,
      tag: chosen && !turnUp && proposed && interactive && !large ? (flips ? TABLE.turnUp : TABLE.place) : undefined,
      extra: (chosen && !turnUp ? (flips ? TABLE.flipping : incoming === undefined ? '' : TABLE.incoming(cardName(incoming))) : '') + (hinted ? TABLE.suggested : ''),
    };
  };

  const { moment } = play;
  const marks = (seat: 0 | 1): { wave: { col: number; key: number } | null; glint: { cells: number[]; key: number } | null } => ({
    wave: moment?.t === 'pair' && moment.seat === seat ? moment : null, glint: moment?.t === 'glint' && moment.seat === seat ? moment : null,
  });
  const counted = s.over || s.holes.length === s.hole;
  const lastTurn = isLastTurn(s) && !counted && !play.ended;
  const outline = (seat: 0 | 1): 'last' | 'turn' | null =>
    !running || counted || play.ended ? null : lastTurn ? (s.turn === seat ? 'last' : null) : seat === them && next === them && !still ? 'turn' : null;

  const heldCard = dealing ? null : s.held;
  const heldMine = heldCard !== null && heldCard !== HIDDEN;
  const pileCards = lifted ? s.pile.slice(0, -1) : s.pile;
  const liftedTop = lifted ? top : undefined;
  const stockN = s.stock.length;
  const pileTopNow = pileTop(s);
  const pileLabel = large ? '' : heldMine && running ? TABLE.throwBack : TABLE.pile;
  const pileName = pileTopNow === undefined ? TABLE.pileEmpty
    : !myGo ? TABLE.pileName(cardName(pileTopNow))
    : heldMine ? TABLE.pileThrow(cardName(heldCard)) : (lifted ? TABLE.pilePutDown : TABLE.pileTake)(cardName(pileTopNow));
  const side = comfort.leftHanded ? -1 : 1;

  const text = stripText({
    s, me, partner, offer: offer ?? null, throwing, lifted, picked: pick.k === 'up' ? 1 : 0, mayAct: interactive && !still, ended: play.ended, note: play.note,
  });

  return (
    <div
      ref={box} className="relative flex w-full flex-col items-center justify-center" style={{ height: 'min(100%, var(--table-view-h, 100%))' }}
      data-golf={covered ? 'card' : turnUp ? 'turn-up' : view.held === null ? 'choose' : 'place'} data-live={interactive && !still} data-hole={view.hole}
      onPointerDownCapture={dealing ? play.skipDeal : undefined}
    >
      <div inert={covered} className="flex w-full flex-col items-center px-4">
        <div className={cx('flex w-full max-w-[380px] items-start justify-between', comfort.leftHanded && 'flex-row-reverse')} style={{ height: BAND }}>
          <Grid
            zone="grid-them" who={TABLE.theirCards(partner)} cards={s.grids[them]} up={s.up[them]} width={40} colGap={6} blank={dealing === 'flying'} flip={playing === null}
            counted={counted} outline={outline(them)} look={(cell) => ({ fresh: theirNews.includes(cell) })} {...marks(them)}
          />
          <div ref={piles} className={cx('flex items-start gap-1.5', comfort.leftHanded && 'flex-row-reverse')}>
            <Spot
              pile="stock" name={myGo && view.held === null ? TABLE.stockName(stockN) : TABLE.stockIdle(stockN)} onTap={running ? onStock : undefined} hinted={hint?.t === 'draw'}
              badge={heldCard !== null ? stockN : undefined}
              over={
                <div
                  data-tc-zone="held" className={cx('absolute left-1/2 -ml-[31px]', throwing ? 'z-20' : 'pointer-events-none z-10')} style={{ top: 4 - lift, width: 62, height: 87 }}
                >
                  <span data-tc-land="" className="absolute inset-0" />
                  {heldCard !== null && (
                    <span
                      data-tc-top={heldMine ? undefined : ''} data-held={heldMine ? 'mine' : 'theirs'}
                      className="block rounded-lg shadow-pop transition-transform duration-200"
                      style={{ transform: throwing ? `translateX(${side * 58}px) rotate(${side * 4}deg)` : undefined }}
                    >
                      {throwing ? (
                        <button type="button" aria-label={TABLE.heldKeep(cardName(heldCard))} onClick={keep} className="block cursor-pointer rounded-lg"><PlayingCard id={heldCard} size="md" flip={false} /></button>
                      ) : (
                        <PlayingCard id={heldCard} size="md" flip={false} label={heldMine ? TABLE.heldMine(cardName(heldCard)) : TABLE.heldTheirs(partner)} />
                      )}
                    </span>
                  )}
                  {drawing && <span aria-hidden="true" className="absolute inset-0 animate-pulse"><PlayingCard id={HIDDEN} size="md" /></span>}
                </div>
              }
            >
              <Pile zone="stock" label={large ? '' : heldMine ? TABLE.drawn : TABLE.draw} faceDown count={stockN} glow={myGo && view.held === null && !lifted} />
            </Spot>
            <Spot
              pile="pile" name={pileName} onTap={running && pileTopNow !== undefined ? onPile : undefined}
              hinted={hint?.t === 'take' || hint?.t === 'toss'} badge={liftedTop !== undefined ? s.pile.length : undefined}
              over={liftedTop !== undefined && (
                <span aria-hidden="true" data-lifted="" className="pointer-events-none absolute left-1/2 z-10 -ml-[31px] rounded-lg shadow-pop ring-[3px] ring-primary" style={{ top: 4 - lift }}>
                  <PlayingCard id={liftedTop} size="md" flip={false} />
                </span>
              )}
            >
              <Pile zone="pile" label={pileLabel} cards={pileCards} count={pileCards.length} glow={myGo && !offer && !lifted && !throwing} />
            </Spot>
          </div>
        </div>
        <div className="my-2 w-full max-w-[380px]">
          <Strip text={text} mustFlip={view.rules.mustFlip} still={comfort.speed === 'off'} onLeave={() => offerMove({ t: 'toss', flip: null })} onKeep={keep} />
        </div>
        <div style={{ width: width * 3 + COL_GAP * 2, height: heightOf(width) * 2 + ROW_GAP }}>
          <Grid
            zone="grid-me" who={TABLE.myCards} cards={s.grids[me]} up={s.up[me]} width={width} blank={dealing === 'flying'} flip={playing === null} counted={counted}
            outline={outline(me)} look={look} onTap={running ? onCell : undefined} {...marks(me)}
          />
        </div>
      </div>
      {play.layer}
      {covered && <HoleCard key={view.holes.length} view={view} me={me} names={names} still={comfort.speed === 'off'} compact={height < 400 || large} onClose={closeCard} />}
    </div>
  );
}
