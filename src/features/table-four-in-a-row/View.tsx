// The match as you see and touch it. It draws the position it is given and turns taps into proposals; whose turn it is,
// when a proposal counts and everything around the rack belong to the shell.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent, type ReactElement } from 'react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { Board, useBoardAnimator, type Mark } from '@/kits/table-board-kit';
import { otherSeat, type Seat } from '@/kits/table-core-kit';
import { usePlayEvents, type ViewProps } from '@/kits/table-shell-kit';
import { SPOKEN, WHY, fill } from './content';
import { threatLine, threatsAgainst } from './coach';
import { discsOf } from './demos';
import { AimDisc, LiftedDiscs, RackFace, RackFeet, TIDE, renderDisc, type RackLines } from './rack';
import { cellAt, colOf, heightOf, isColumn, landingCell, rackGeometry, type FourEvent, type FourMove, type FourState } from './rules';

const HOVER_MS = 300;
const BEFORE_LINE_MS = 250;
const LINE_MS = 700;
const SHIMMER_MS = 600;
/** Leaving the rack by more than this while aiming means "never mind". */
const LET_GO_PX = 24;
const SAY_EVERY_MS = 2000;

const sleep = (n: number): Promise<void> => new Promise((done) => setTimeout(done, n));

export function View(p: ViewProps<FourState, FourMove, FourEvent>): ReactElement {
  const { view, me, interactive, playing, proposed, ghost, hint, session } = p;
  const { cols, rows } = view;
  const geometry = useMemo(() => rackGeometry(cols, rows), [cols, rows]);
  const tideSeat: Seat | undefined = session.seats[0].who === 'tide' ? 0 : session.seats[1].who === 'tide' ? 1 : undefined;
  const tokens = useMemo(() => discsOf(view, tideSeat), [view, tideSeat]);
  const still = useReducedMotion() || p.comfort.speed === 'off';
  const pace = p.comfort.speed === 'off' ? 1 : p.comfort.speed;
  const resting = p.phase === 'over' || p.phase === 'shelved' || (session.outcome !== null && !playing) || view.over !== null;

  // ---- playback: one commit at a time, starting from `view` ----
  const anim = useBoardAnimator(p.comfort.speed, { until: playing });
  const [hover, setHover] = useState<{ col: number; seat: Seat } | null>(null);
  const [finale, setFinale] = useState<{ of: FourEvent[]; lines: RackLines | null } | null>(null);
  const now = useRef(playing);
  useLayoutEffect(() => {
    now.current = playing;
  });
  useEffect(() => () => void (now.current = null), []); // leaving the table ends the show, sounds included
  usePlayEvents(playing, p.onPlayed, async (events) => {
    const on = (): boolean => now.current === events; // a tap skips ahead; then nothing more of this batch may show or sound
    anim.skip();
    setFinale(null);
    for (const e of events) {
      if (!on()) return;
      if (e.t === 'drop') {
        if (e.seat !== me && !still) {
          setHover({ col: e.col, seat: e.seat });
          await sleep(HOVER_MS / pace);
          setHover(null);
          if (!on()) return;
        }
        await anim.run([{ t: 'drop', token: `${e.col}.${e.row}`, to: cellAt(view, e.col, e.row), side: e.seat, ...(e.seat === tideSeat ? { kind: TIDE } : {}), sfx: { pitch: 1 + e.row * 0.04 } }]);
      } else if (e.t === 'line') {
        await sleep(still ? 0 : BEFORE_LINE_MS / pace);
        if (!on()) return;
        setFinale({ of: events, lines: { cells: e.lines, side: e.seat } });
        // the fanfare and the buzz come with the result card
        if (e.seat === me) sfx.play('match');
        else sfx.play('pop', { pitch: 0.8 });
        if (!still) void anim.run(e.lines.map((cells, i) => ({ t: 'line' as const, cells, side: e.seat, sfx: false as const, with: i > 0 })));
        await sleep(LINE_MS / pace);
      } else if (e.t === 'draw') {
        setFinale({ of: events, lines: null });
        sfx.play('match');
        haptics.medium();
        await sleep(SHIMMER_MS / pace);
      }
    }
  });
  const ending = finale && finale.of === playing ? finale : null;
  const won: RackLines | null = view.over?.kind === 'win' ? { cells: view.over.lines, side: view.over.winner } : (ending?.lines ?? null);

  // discs that an undo took back rise out of sight
  const [lifted, setLifted] = useState<{ cell: number; side: Seat }[]>([]);
  const before = useRef(view);
  useEffect(() => {
    const old = before.current;
    before.current = view;
    if (still || playing || view.ply >= old.ply || view.cells.length !== old.cells.length || old.over || old.ply - view.ply > 2) return;
    setLifted(old.cells.flatMap((disc, cell) => (disc && !view.cells[cell] ? [{ cell, side: disc === 1 ? (0 as const) : (1 as const) }] : [])));
    const timer = setTimeout(() => setLifted([]), 170);
    return () => clearTimeout(timer);
  }, [view, playing, still]);

  // ---- aiming ----
  const [aim, setAim] = useState<number | null>(null);
  const finger = useRef<{ id: number; col: number | null; slid: boolean } | null>(null);
  const swallow = useRef(0);
  const table = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (interactive) return;
    finger.current = null;
    setAim(null);
  }, [interactive]);

  const saidAt = useRef(0);
  const pick = (col: number): void => {
    if (resting) return;
    if (!interactive) {
      if (p.phase !== 'waiting' || session.myTurn || Date.now() - saidAt.current < SAY_EVERY_MS) return;
      saidAt.current = Date.now();
      p.say(fill(WHY.theirDrop, { N: p.names[otherSeat(me)].replace(/^The /, 'the ') }));
      return;
    }
    if (landingCell(view, col) === null) {
      p.why(fill(WHY.full, { C: col + 1 }));
      void anim.run([{ t: 'pulse', cell: cellAt(view, col, rows - 1) }]);
      return;
    }
    const move: FourMove = { t: 'drop', col };
    if (p.policyFor(move) === 'preview' && proposed?.col !== col) haptics.tap();
    p.propose(move);
  };

  /** The column under a finger, or null once it has clearly left the rack. */
  const columnAt = (e: PointerEvent): number | null => {
    const box = table.current?.getBoundingClientRect();
    if (!box || e.clientY < box.top - LET_GO_PX || e.clientY > box.bottom) return null;
    return Math.min(cols - 1, Math.max(0, Math.floor(((e.clientX - box.left) / box.width) * cols)));
  };
  const down = (e: PointerEvent): void => {
    if (!interactive || !e.isPrimary || e.button !== 0) return;
    const col = columnAt(e);
    finger.current = { id: e.pointerId, col, slid: false };
    setAim(col);
  };
  const move = (e: PointerEvent): void => {
    const f = finger.current;
    if (!f || f.id !== e.pointerId) return;
    const col = columnAt(e);
    if (col === f.col) return;
    f.col = col;
    f.slid = true;
    if (!table.current?.hasPointerCapture(e.pointerId)) table.current?.setPointerCapture(e.pointerId);
    setAim(col);
    if (col !== null) sfx.play('tick', { volume: 0.3 });
  };
  const up = (e: PointerEvent): void => {
    const f = finger.current;
    if (!f || f.id !== e.pointerId) return;
    finger.current = null;
    setAim(null);
    if (!f.slid) return; // a plain tap: the click that follows says the same thing
    swallow.current = Date.now() + 400;
    if (e.type === 'pointerup' && f.col !== null) pick(f.col);
  };
  const click = (e: MouseEvent): void => {
    if (e.detail > 0 && Date.now() < swallow.current) e.stopPropagation();
    swallow.current = 0;
  };

  // the keyboard keeps its column while the other side is thinking
  const held = useRef<number | null>(null);
  const buttons = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!interactive || held.current === null || document.activeElement !== document.body) return;
    buttons.current?.querySelectorAll('button')[held.current]?.focus({ preventScroll: true });
  }, [interactive]);

  // ---- what to draw ----
  const solo = session.mode === 'solo';
  const aimed = aim ?? proposed?.col ?? null;
  const landing = aimed !== null && interactive ? landingCell(view, aimed) : null;
  const threats = useMemo(() => (solo && p.hints && interactive ? threatsAgainst(view, me) : []), [solo, p.hints, interactive, view, me]);
  const hintCol = hint && isColumn(view, hint.col) ? hint.col : null;
  const marks = useMemo((): Mark[] => {
    const out: Mark[] = [];
    const add = (kind: Mark['kind'], cell: number | null, side?: Seat): void => {
      if (cell !== null) out.push({ kind, cell, ...(side !== undefined ? { side } : {}) });
    };
    if (won) for (const cell of new Set(won.cells.flat())) add('win', cell);
    if (resting) return out;
    if (view.last?.t === 'drop' && !won) add('last-to', cellAt(view, view.last.col, view.last.row));
    if (landing !== null) add('ghost', landing, me);
    for (const col of threats) if (landingCell(view, col) !== landing) add('threat', landingCell(view, col));
    if (hintCol !== null && landing === null) add('hint', landingCell(view, hintCol));
    if (p.hints && interactive && landing === null) {
      for (let col = 0; col < cols; col++) if (!threats.includes(col) && col !== hintCol) add('legal', landingCell(view, col));
    }
    return out;
  }, [won, resting, view, landing, me, threats, hintCol, p.hints, interactive, cols]);

  const warned = useRef(-1);
  const { say } = p;
  useEffect(() => {
    const line = threatLine(threats);
    if (!line || warned.current === view.ply) return;
    warned.current = view.ply;
    say(line);
  }, [threats, view.ply, say]);

  const over = hover
    ? { col: hover.col, side: hover.seat, mood: 'hover' as const }
    : aimed !== null && interactive
      ? { col: aimed, side: me, mood: 'mine' as const }
      : ghost && !interactive && !resting && !playing && isColumn(view, ghost.col)
        ? { col: ghost.col, side: otherSeat(me), mood: 'ghost' as const }
        : null;
  const from = useRef(over?.col ?? 0);
  const cameFrom = over ? from.current : 0;
  useEffect(() => {
    if (over) from.current = over.col;
  });

  const describeCell = (id: number): string => {
    const disc = view.cells[id];
    return fill(SPOKEN.cell, { C: colOf(view, id) + 1, R: (id % rows) + 1, what: disc ? fill(SPOKEN.disc, { N: p.names[disc === 1 ? 0 : 1] }) : SPOKEN.empty });
  };
  const columns = Array.from({ length: cols }, (_, c) => c);
  const grid = { gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` };

  return (
    <div className="flex w-full flex-col items-center px-4">
      {/* one width for the aim row, the rack and the numerals, so that they line up by themselves */}
      <div style={{ width: `min(100%, calc((var(--table-view-h, 100dvh) - 62px - 1.25rem) * ${cols / rows}))` }}>
        <div
          ref={table} className={cx('relative select-none', interactive && 'touch-none')}
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClickCapture={click}
        >
          <div className="relative h-12">
            <div ref={buttons} role="group" aria-label={SPOKEN.aimRow} className={cx('grid h-full', !interactive && 'invisible')} style={grid}>
              {columns.map((col) => {
                const n = heightOf(view, col);
                const full = n === rows;
                return (
                  <button
                    key={col} type="button" onClick={() => pick(col)} aria-disabled={full || undefined} aria-pressed={proposed?.col === col}
                    aria-label={fill(full ? SPOKEN.columnFull : SPOKEN.column, { C: col + 1, n, rows })}
                    onFocus={() => (held.current = col)} onBlur={() => interactive && (held.current = null)}
                    className="flex h-12 min-w-0 items-center justify-center rounded-control text-ink-3 active:text-ink"
                  >
                    {/* hidden, never removed: a press whose target disappears under the finger is no click */}
                    <span
                      className={cx(
                        'pointer-events-none flex size-8 items-center justify-center rounded-pill', hintCol === col && 'text-primary ring-2 ring-primary',
                        over?.col === col && over.mood === 'mine' && 'invisible',
                      )}
                    >
                      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
                        <path d={full ? 'M7 12H17' : 'M6 9.5L12 15.5L18 9.5'} />
                      </svg>
                    </span>
                  </button>
                );
              })}
            </div>
            {over && <AimDisc cols={cols} from={cameFrom} still={still} hoverMs={HOVER_MS / pace} tide={over.side === tideSeat} {...over} />}
          </div>
          <div className="relative" data-testid="rack">
            <Board
              geometry={geometry} tokens={tokens} marks={marks} anim={anim} renderToken={renderDisc} describeCell={describeCell}
              label={fill(SPOKEN.rack, { cols, rows, n: view.ply, discs: view.ply === 1 ? 'disc' : 'discs' })}
              onCell={resting ? undefined : (id) => pick(colOf(view, id))}
            />
            {lifted.length > 0 && <LiftedDiscs cols={cols} rows={rows} discs={lifted} tideSeat={tideSeat} />}
            <RackFace
              cols={cols} rows={rows} lines={won} drawMs={ending && !still ? HOVER_MS / pace : 0}
              shimmerMs={ending && !ending.lines && !still ? SHIMMER_MS / pace : 0}
            />
          </div>
        </div>
        <RackFeet />
        <div aria-hidden="true" className="grid h-5 text-center text-xs font-bold leading-5 text-ink-3" style={grid}>
          {columns.map((col) => <span key={col}>{col + 1}</span>)}
        </div>
      </div>
    </div>
  );
}
