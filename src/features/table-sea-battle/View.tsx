// What the shell puts on the table: anchoring, waiting, aiming, watching, and both charts afterwards (spec section 3).
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { OtterAvatar, SegmentedControl } from '@/core/ui';
import { HIDDEN, otherSeat, type Seat } from '@/kits/table-core-kit';
import { TideMark, type ViewProps } from '@/kits/table-shell-kit';
import { Anchor } from './Anchor';
import { FxLayer, type FxItem } from './art';
import { TEXT, volleyLine } from './content';
import { isSeaView, openCells, pebbles } from './rules';
import type { SeaEvent, SeaMove, SeaState } from './rules';
import { usePlayback } from './usePlayback';
import { Chart, FleetStrip, NameRow, PebbleDots, ROW_STYLE, lineFor } from './Waters';

type Props = ViewProps<SeaState, SeaMove, SeaEvent>;
type Which = 'mine' | 'theirs';

const NONE: readonly number[] = [];
/** After my partner's volley my own chart stays a moment before theirs opens. */
const LOOK_BACK_MS = 500;

export function View(p: Props): ReactElement {
  // the shell's error card is better than half a chart
  if (!isSeaView(p.view)) throw new Error(TEXT.badView);
  return <Table key={`${p.session.matchId}/${p.view.cur.seed}`} {...p} />;
}

function Table(p: Props): ReactElement {
  const { me, playing, comfort, session, phase } = p;
  const play = usePlayback({ view: p.view, me, playing, onPlayed: p.onPlayed, speed: comfort.speed });
  // a match that was called off keeps its view masked; the whole truth is in the Fair Shake
  const opened = phase === 'over' && !playing ? session.fair.finalState : null;
  const shown = opened && isSeaView(opened) ? opened : play.shown;
  if (!shown.sides[me].placed && phase !== 'over') return <Anchor p={p} fx={play.fx} pace={play.pace} />;
  if (!shown.sides[otherSeat(me)].placed) return <Waiting p={p} state={shown} fx={play.fx} pace={play.pace} />;
  return <Charts p={p} shown={shown} fx={play.fx} pace={play.pace} action={play.action} />;
}

function Waiting({ p, state, fx, pace }: { p: Props; state: SeaState; fx: readonly FxItem[]; pace: number }): ReactElement {
  const { me, say } = p;
  const side = state.sides[me];
  const onCell = useCallback((cell: number) => {
    const line = lineFor(side, true, cell);
    if (line) say(line);
  }, [side, say]);
  return (
    <div className="flex w-full flex-col items-center gap-1.5 px-4" data-face="waiting">
      <p className="flex h-11 w-full items-center text-sm leading-4.5 text-ink-2" style={ROW_STYLE} data-top>{side.placed && p.phase !== 'over' ? TEXT.waiting(p.names[otherSeat(me)]) : ''}</p>
      <Chart side={side} owner={me} mine foggy={false} label={TEXT.chartOfMine} onCell={onCell} overlay={<FxLayer items={fx} pace={pace} foggy={false} />} />
      {side.placed ? <NameRow side={side} /> : <div className="h-11" />}
    </div>
  );
}

/** My pebbles: chosen here, thrown by the shell. */
function useAim(p: Props, now: number, count: number): { chosen: readonly number[]; toggle(cell: number): boolean } {
  const { proposed, interactive, propose, cancel, session } = p;
  const [chosen, setChosen] = useState<readonly number[]>(NONE);
  // another volley, or no longer my go: whatever I had lined up is gone
  const [since, setSince] = useState(now);
  if (since !== now) {
    setSince(now);
    setChosen(NONE);
  }

  const own = useRef(false);
  const before = useRef({ interactive: false, offered: false });
  useEffect(() => {
    const was = before.current;
    const offered = proposed?.t === 'fire';
    before.current = { interactive, offered };
    if (offered) {
      const cells = proposed.cells; // after an offline hold the shell hands my volley back
      setChosen((mine) => (cells.length === mine.length && cells.every((c) => mine.includes(c)) ? mine : cells));
      return;
    }
    const undone = was.offered && was.interactive && interactive && !session.busy && !own.current;
    own.current = false;
    if (undone) setChosen(NONE);
  }, [proposed, interactive, session.busy]);

  const toggle = useCallback((cell: number): boolean => {
    let next = chosen.includes(cell) ? chosen.filter((c) => c !== cell) : [...chosen, cell];
    if (next.length > count) {
      if (count !== 1) return false;
      next = [cell]; // a single pebble simply moves
    }
    setChosen(next);
    haptics.tap();
    sfx.play('tap', { pitch: 1 + 0.08 * next.length });
    if (next.length === count) propose({ t: 'fire', cells: [...next].sort((a, b) => a - b) });
    else if (proposed) {
      own.current = true;
      cancel();
    }
    return true;
  }, [chosen, count, propose, proposed, cancel]);
  return { chosen, toggle };
}

function Charts({ p, shown, fx, pace, action }: { p: Props; shown: SeaState; fx: readonly FxItem[]; pace: number; action: Seat | null }): ReactElement {
  const { view, me, names, session, interactive, phase, playing, propose, say, why, hint, lastEvents } = p;
  const other = otherSeat(me);
  const over = phase === 'over' || shown.over !== null;
  const partner = names[other];
  const reduced = useReducedMotion();

  // ---- which chart ---------------------------------------------------------------------------------------------
  const whichOf = (owner: Seat): Which => (owner === me ? 'mine' : 'theirs');
  // `turn` is whoever the last pebbles were thrown at, so after the end that is the chart that decided it
  const [picked, setPicked] = useState<Which>(() => (phase === 'over' ? whichOf(view.turn) : 'theirs'));
  const which = action !== null ? whichOf(action) : picked;
  useEffect(() => {
    if (action !== null) setPicked(action === me ? 'mine' : 'theirs');
  }, [action, me]);
  const go = interactive && !view.over ? view.volleys[me] + 1 : 0;
  const watched = useRef(false);
  if (playing) watched.current = true;
  useEffect(() => {
    if (!go) return;
    const timer = setTimeout(() => setPicked('theirs'), watched.current ? LOOK_BACK_MS : 0);
    watched.current = false;
    return () => clearTimeout(timer);
  }, [go]);

  const incoming = shown.volleys[other];
  const [looked, setLooked] = useState(incoming);
  if (which === 'mine' && looked !== incoming) setLooked(incoming);
  const news = which !== 'mine' && incoming > looked;

  // ---- aiming --------------------------------------------------------------------------------------------------
  const myGo = view.turn === me && view.over === null && phase !== 'over';
  const count = pebbles(view, me);
  const { chosen, toggle } = useAim(p, myGo ? view.volleys[me] : -1, count);
  const theirs = which === 'theirs';
  const owner = theirs ? other : me;
  const side = shown.sides[owner];
  const onCell = useCallback((cell: number) => {
    const boat = lineFor(side, !theirs, cell);
    if (!theirs || over) {
      if (boat) say(boat);
      return;
    }
    const mark = side.marks[cell];
    if (boat) say(boat);
    else if (!interactive) propose({ t: 'fire', cells: [cell] }); // off turn this only makes the shell say whose go it is
    else if (mark === 1) why(TEXT.splashHere);
    else if (mark === 2) why(TEXT.hitHere);
    else if (mark === 3) why(TEXT.clearedHere);
    else if (!toggle(cell)) say(TEXT.pebblesOut);
  }, [side, theirs, over, interactive, propose, say, why, toggle]);

  // ---- a word after my own volley, the same after a reload ---------------------------------------------------------
  const mineLast = useMemo(() => {
    const volley = lastEvents?.find((e) => e.t === 'volley');
    if (!lastEvents || !volley || volley.seat !== me || lastEvents.some((e) => e.t === 'over')) return null;
    if (lastEvents.some((e) => e.t === 'reply')) return TEXT.replyOffered(partner);
    return volleyLine(view.volleys[me], volley.cells, lastEvents.filter((e) => e.t === 'shot' && e.hit).length);
  }, [lastEvents, me, partner, view.volleys]);
  const quiet = playing === null && phase === 'waiting' && !session.busy;
  useEffect(() => {
    if (quiet && mineLast) say(mineLast);
  }, [quiet, mineLast, say]);

  // ---- drawing -------------------------------------------------------------------------------------------------
  const here = useMemo(() => fx.filter((x) => x.owner === owner), [fx, owner]);
  const last = here.at(-1)?.fx;
  const found = last?.t === 'sunk' ? last : null;
  const everything = side.boats.every((b) => b.at !== HIDDEN);
  const lifting = theirs && shown.over !== null && last?.t === 'over';
  const foggy = theirs && !(over && (everything || shown.over !== null)) && !lifting;
  const aiming = myGo && theirs && !playing;
  const hinted = hint?.t === 'fire' && aiming ? hint.cells : NONE;
  const banner = found ? { text: TEXT.banner(found.name, found.len), low: found.at < 24 } : last?.t === 'reply' ? { text: TEXT.replyBanner(partner, last.seat === me), low: false } : null;
  const note = view.reply !== null ? TEXT.lastReplyNote : view.light[me] > 0 ? TEXT.lightLeft(view.light[me]) : undefined;
  const showNames = over && !playing && everything;
  const label = theirs ? TEXT.theirs(partner) : TEXT.mine;
  return (
    <div className="flex w-full flex-col items-center gap-1.5 px-4" data-face={over ? 'over' : aiming ? 'aim' : 'watch'} data-live={interactive}>
      <div className="flex h-11 w-full items-end gap-2" style={ROW_STYLE} data-top>
        <SegmentedControl<Which>
          label={TEXT.switcher} size="sm" className="mb-0.5" value={which} onChange={setPicked}
          options={[
            { value: 'theirs', label: TEXT.theirs(partner), disabled: action !== null },
            {
              value: 'mine', label: TEXT.mine, disabled: action !== null, ariaLabel: news ? `${TEXT.mine}, ${TEXT.news}` : TEXT.mine,
              icon: news ? <span className="size-2 shrink-0 rounded-pill bg-accent" data-news="" /> : undefined,
            },
          ]}
        />
        <Lookout tide={session.seats[owner].who === 'tide'} otter={session.seats[owner].otter} last={playing ? last : undefined} away={over || (theirs && myGo && !playing)} />
      </div>
      <div className="relative z-10 w-full">
        <motion.div
          key={which} initial={reduced ? { opacity: 0.4 } : { opacity: 0.4, x: theirs ? -18 : 18 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: reduced ? 0.15 : 0.2, ease: 'easeOut' }}
        >
          <Chart
            side={side} owner={owner} mine={!theirs} foggy={foggy} lifting={lifting} label={label} chosen={aiming ? chosen : NONE} hinted={hinted}
            settling={found?.boat ?? null} onCell={onCell}
            overlay={
              <>
                <FxLayer items={here} pace={pace} foggy={foggy} />
                <Banner text={banner?.text ?? null} low={banner?.low ?? false} />
              </>
            }
          />
        </motion.div>
      </div>
      {showNames ? <NameRow side={side} /> : (
        <FleetStrip side={side} mine={!theirs} onTell={say}>
          {aiming && openCells(side).length > 0 && (
            <PebbleDots all={count} left={Math.max(0, count - chosen.length)} note={note} />
          )}
        </FleetStrip>
      )}
    </div>
  );
}

/** Whoever these waters belong to, peeking over the edge of the chart. Ducks at a splash, worries at a plonk. */
function Lookout({ tide, otter, last, away }: { tide: boolean; otter: Props['session']['seats'][0]['otter']; last: FxItem['fx'] | undefined; away: boolean }): ReactElement {
  const reduced = useReducedMotion();
  const hit = (last?.t === 'land' && last.hit) || last?.t === 'sunk';
  const down = away || (last?.t === 'land' && !last.hit);
  return (
    <div className="h-11 w-8 shrink-0 overflow-hidden" aria-hidden="true" data-lookout={down ? 'down' : hit ? 'worried' : 'up'}>
      <motion.div initial={false} animate={{ y: down ? 46 : 14 }} transition={{ duration: reduced ? 0 : down ? 0.12 : 0.35, ease: 'easeOut' }} className="flex justify-center">
        {tide ? <TideMark size={30} /> : <OtterAvatar look={otter ?? null} size={32} mood={hit ? 'worried' : 'calm'} />}
      </motion.div>
    </div>
  );
}

/** For the eyes only: the shell reads the same news aloud. */
function Banner({ text, low }: { text: string | null; low: boolean }): ReactElement {
  const reduced = useReducedMotion();
  return (
    <div className={`flex size-full justify-center p-3 ${low ? 'items-end' : 'items-start'}`} aria-hidden="true">
      <AnimatePresence>
        {text !== null && (
          <motion.p
            key={text} data-banner-note initial={{ opacity: 0, y: reduced ? 0 : 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.16, ease: 'easeOut' }}
            className="max-w-full rounded-pill border border-line bg-surface-2 px-4 py-2 text-center text-sm leading-5 font-bold text-balance text-ink shadow-pop"
          >
            {text}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
