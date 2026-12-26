// The match screen between the shell's bars: the board, the two rows of taken pieces, and building a route (spec 3.2 to 3.5).
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { Board, Checker, useBoardAnimator, useSelectMove, type CellId, type Mark, type Stroke, type Tone } from '@/kits/table-board-kit';
import { otherSeat, type Seat } from '@/kits/table-core-kit';
import { usePlayEvents, type ViewProps } from '@/kits/table-shell-kit';
import { BOARD_LABEL, COUNTDOWN_FROM, STATUS, openLabel, pieceLabel, takenLabel, unusedLabel } from './content';
import { GRID, tokensOf, tonesOf } from './pieces';
import { chainGap, stepsOf } from './playback';
import {
  LINES, QUIET_LIMIT, capturesOf, cellOf, crowns, extendPath, game, hasJump, movers, nameOf, nextLandings, pieceAt, squareOf, whyNot,
  type CkEvent, type CkMove, type CkState, type Sq,
} from './rules';

type Props = ViewProps<CkState, CkMove, CkEvent>;

const NO_CHAIN: Sq[] = [];
const ROW_GAP_PX = 4;
/** Two rows of 28 px with their gaps: what the board may not use. More when large text makes a row wrap. */
const ROWS_PX = 2 * (28 + ROW_GAP_PX);
const END_HOLD_MS = 250;

const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const plainName = (c: CellId): string => `${'abcdefgh'[c % 8]}${8 - (c >> 3)}`;
const lastOf = (path: readonly Sq[]): Sq => path[path.length - 1]!;

export function View(p: Props): ReactElement {
  const { view, me, legal, interactive, proposed, playing, names, session, comfort } = p;
  const them = otherSeat(me);
  const tones = useMemo(() => tonesOf(view.first), [view.first]);
  const tokens = useMemo(() => tokensOf(view.cells), [view.cells]);
  const anim = useBoardAnimator(comfort.speed, { until: playing });
  const reduced = useReducedMotion();
  const still = reduced || comfort.speed === 'off';
  usePlayEvents(playing, p.onPlayed, usePlayback(p, anim));
  usePlayedForMe(p);

  // ---- choosing a move ----
  const route = useRoute(p);
  const { chain, go, reset } = route;
  const own = useRef(false); // I dropped the preview myself, to pick another piece
  const from = chain[0] ?? proposed?.path[0] ?? null;

  const why = (cell: CellId, selected: CellId | null): { line: string; pulse?: CellId[] } | null => {
    if (p.phase === 'over') return { line: LINES.over };
    if (!interactive) return p.phase === 'waiting' && !playing ? { line: LINES.notYet } : null;
    const line = whyNot(view, me, squareOf(cell), selected === null ? null : squareOf(selected), chain.length > 0);
    if (line === null) return null;
    const pulse = line === LINES.mustOne || line === LINES.mustSome ? movers(legal).map(cellOf) : undefined;
    if (pulse && selected === null && !proposed) nudge(pulse);
    return { line, pulse };
  };
  /** The rings are already there, so the pieces themselves give a little jump. */
  const latestPlaying = useRef(playing);
  latestPlaying.current = playing;
  const nudge = (cells: CellId[]): void => {
    if (still || anim.busy) return;
    void anim.run(cells.map((cell, i) => ({ t: 'pulse', cell, with: i > 0 }))).then(() => {
      if (!latestPlaying.current) anim.release();
    });
  };

  const select = useSelectMove({
    enabled: interactive, hints: p.hints, say: p.why, locked: chain.length ? cellOf(lastOf(chain)) : null, why,
    canSelect: (c) => legal.some((m) => m.path[0] === squareOf(c)),
    targets: (c) => {
      const prefix = chain.length ? chain : [squareOf(c) ?? 0];
      return nextLandings(legal, prefix).map((s) => ({ cell: cellOf(s), capture: Math.abs(lastOf(prefix) - s) > 5 }));
    },
    onMove: (c, to) => go(chain.length ? chain : [squareOf(c)!], squareOf(to)!),
  });

  const { clear } = select;
  useEffect(() => {
    reset();
    clear();
  }, [view.ply, playing, me, reset, clear]);
  const hadProposal = useRef(false);
  useEffect(() => {
    if (hadProposal.current && !proposed && !own.current) {
      reset();
      clear();
    }
    own.current = false;
    hadProposal.current = proposed !== null;
  }, [proposed, reset, clear]);

  const drop = (): void => {
    own.current = true;
    p.cancel();
  };
  const onCell = (cell: CellId): void => {
    const s = squareOf(cell);
    if (interactive && proposed && s !== null) {
      if (s === lastOf(proposed.path)) return p.propose(proposed); // the ghost is a second Play button
      if (nextLandings(legal, [proposed.path[0]!]).includes(s)) {
        drop();
        return go([proposed.path[0]!], s); // the same piece, aimed somewhere else
      }
      if (legal.some((m) => m.path[0] === s)) drop();
    }
    // the first square of an open route: back to the start, unless the route may end there
    if (chain.length && s === chain[0] && !nextLandings(legal, chain).includes(s)) return startOver();
    select.onCell(cell);
  };
  const startOver = (): void => {
    reset();
    clear();
  };
  const canDrag = (c: CellId): boolean => interactive && comfort.drag && !chain.length && legal.some((m) => m.path[0] === squareOf(c));
  const onDragStart = (c: CellId): void => {
    if (proposed) drop();
    select.onDragStart(c);
  };

  // ---- what lies on the board ----
  const path = proposed?.path ?? (chain.length > 1 ? chain : null);
  const crownsNow = path !== null && crowns(view.cells, { path });
  const over = session.outcome !== null || view.over !== null;
  const must = interactive && !over && view.rules.capture === 'must' && hasJump(view.cells, me);
  const marks: Mark[] = [];
  if (view.last) marks.push({ cell: cellOf(view.last.path[0]!), kind: 'last-from' }, { cell: cellOf(lastOf(view.last.path)), kind: 'last-to' });
  if (!playing) {
    if (must && !path && select.selected === null) marks.push(...movers(legal).map((s) => ({ cell: cellOf(s), kind: 'forced' as const })));
    marks.push(...select.marks);
    if (path) {
      const king = crownsNow || Boolean(pieceAt(view.cells, path[0]!)?.king);
      marks.push({ cell: cellOf(lastOf(path)), kind: 'ghost', side: me, token: { kind: 'checker', crowned: king } });
      marks.push(...capturesOf({ path }).map((s) => ({ cell: cellOf(s), kind: 'threat' as const })));
    }
    if (p.ghost && !proposed) {
      const start = pieceAt(view.cells, p.ghost.path[0]!);
      const king = Boolean(start?.king) || crowns(view.cells, p.ghost);
      marks.push({ cell: cellOf(lastOf(p.ghost.path)), kind: 'ghost', side: them, token: { kind: 'checker', crowned: king } });
    }
    if (p.hint && !proposed) marks.push({ cell: cellOf(p.hint.path[0]!), kind: 'hint' }, { cell: cellOf(lastOf(p.hint.path)), kind: 'hint' });
  }
  const strokes: Stroke[] | undefined = path && !playing ? [{ cells: path.map(cellOf), side: me }] : undefined;

  const describeCell = useCallback((c: CellId): string => {
    const s = squareOf(c);
    if (s === null) return unusedLabel(plainName(c));
    const piece = pieceAt(view.cells, s);
    return piece ? pieceLabel(nameOf(s), names[piece.seat], tones[piece.seat], piece.king) : openLabel(nameOf(s));
  }, [view.cells, names, tones]);

  // ---- the note at the end of my row ----
  const mine = tones[me];
  const takes = proposed ? capturesOf(proposed).length : 0;
  let note: ReactNode;
  if (chain.length && !proposed) {
    note = (
      <>
        <span>{STATUS.fork}</span>
        <button
          type="button" onClick={startOver}
          className="relative rounded-pill bg-surface-2 px-2.5 py-0.5 font-bold text-ink after:absolute after:-inset-x-2 after:-top-2 after:-bottom-3"
        >
          {STATUS.startOver}
        </button>
      </>
    );
  } else if (takes) note = STATUS.takes(takes);
  else if (proposed && crownsNow) note = STATUS.crown;
  else if (view.quiet >= COUNTDOWN_FROM && !over) note = STATUS.levelIn(Math.ceil((QUIET_LIMIT - view.quiet) / 2));
  else if (must) note = STATUS.mustJump;
  else if (session.mode === 'team') note = STATUS.team(mine);
  else if (session.mode === 'tabletop') note = STATUS.named(names[me], mine);
  else note = STATUS.mine(mine);

  const rows = useRowsHeight();
  const row = (seat: Seat): ReactElement => <TakenRow view={view} seat={seat} name={names[seat]} tone={tones[otherSeat(seat)]} />;
  return (
    <div className="mx-auto flex w-full flex-col gap-1 px-4" style={{ maxWidth: `calc(var(--table-view-h, 100dvh) - ${rows.px}px + 2rem)` }}>
      <div ref={rows.top} className="flex min-h-7 items-center" data-ck-taken="other">{row(them)}</div>
      <Board
        geometry={GRID} piece="checker" tokens={tokens} marks={marks} strokes={strokes} flip={me === 1} tones={tones} anim={anim} reserve={rows.px}
        describeCell={describeCell} label={BOARD_LABEL} onCell={onCell} onDrag={select.onDrag} onDragStart={onDragStart} canDrag={canDrag}
      />
      <div ref={rows.bottom} className="flex min-h-7 flex-wrap items-center justify-between gap-x-3" data-ck-taken="me">
        {row(me)}
        <div className="ml-auto flex min-h-7 items-center gap-2 text-right text-[13px] font-semibold text-ink-2" data-ck-note role={chain.length ? 'status' : undefined} aria-live={chain.length ? 'polite' : undefined}>
          {note}
        </div>
      </div>
    </div>
  );
}

/** The route being built: squares so far, and what to do with one more. */
function useRoute(p: Props): { chain: Sq[]; go(prefix: Sq[], to: Sq): void; reset(): void } {
  const [chain, setChain] = useState<Sq[]>(NO_CHAIN);
  const reset = useCallback(() => setChain(NO_CHAIN), []);
  const go = (prefix: Sq[], to: Sq): void => {
    const next = extendPath(p.legal, [...prefix, to]);
    if (next.complete) {
      setChain(NO_CHAIN);
      p.propose({ path: next.path });
    } else {
      setChain(next.path);
      haptics.tap();
    }
  };
  return { chain, go, reset };
}

/** Plays one commit: the slide or the hops, the crown, and a breath before the result. */
function usePlayback(p: Props, anim: ReturnType<typeof useBoardAnimator>): (events: CkEvent[]) => Promise<void> {
  const { session, comfort, names, say } = p;
  return async (events) => {
    const info = events[0] && session.seats[events[0].seat];
    const look = info && !info.isMe ? info.otter : null;
    const paw = info?.who === 'tide' ? 'tide' as const : look ? { fur: look.fur, belly: look.belly } : null;
    for (const e of events) {
      if (e.t === 'end') {
        if (comfort.speed !== 'off') await pause(END_HOLD_MS);
        continue;
      }
      await anim.run(stepsOf(e), { paw: e.t === 'crown' ? null : paw, gapMs: e.t === 'jump' ? chainGap(e.took.length) : undefined });
      if (e.t === 'jump' && e.took.length >= 3) {
        sfx.play('match');
        haptics.success();
        say(game.describe(e, names));
      }
    }
  };
}

/**
 * My only reply travels in my partner's commit, and the shell then shows where things stand without playing either move
 * (docs/requests/table-checkers--auto-reply-caption.md). Something has to say why my piece is somewhere else.
 */
function usePlayedForMe({ session, view, playing, say, me }: Props): void {
  const { ply } = view;
  const latest = useRef({ session, say });
  latest.current = { session, say };
  const before = useRef(ply);
  useEffect(() => {
    if (playing) return;
    const skipped = ply - before.current > 1;
    before.current = ply;
    if (!skipped || latest.current.session.mode !== 'partner') return;
    let here = true;
    latest.current.session.history().then((turns) => {
      const last = turns[turns.length - 1];
      if (here && last?.n === ply && last.auto && last.seat === me) latest.current.say(STATUS.playedForYou);
    }, () => undefined); // only a courtesy: without the history the board still shows the move
    return () => {
      here = false;
    };
  }, [ply, playing, me]);
}

/** What a side has taken so far, men and crowned pieces counted apart. */
function TakenRow({ view, seat, name, tone }: { view: CkState; seat: Seat; name: string; tone: Tone }): ReactElement {
  const kings = view.takenKings[seat];
  const men = view.taken[seat] - kings;
  // the kit's PieceRow has no crowned checker, so the pair is drawn here from the kit's own piece
  const entry = (count: number, crowned: boolean): ReactNode => count > 0 && (
    <span className="inline-flex items-center gap-1 whitespace-nowrap tabular-nums">
      <Checker crowned={crowned} tone={tone} size={24} />
      {count}
    </span>
  );
  return (
    <span role="img" aria-label={takenLabel(name, tone, men, kings)} className="inline-flex min-h-7 min-w-14 items-center gap-2.5 text-sm font-bold text-ink-2" data-ck-row={`${men}+${kings}`}>
      {view.taken[seat] ? <>{entry(men, false)}{entry(kings, true)}</> : <span className="h-px w-14 bg-line" />}
    </span>
  );
}

/** Height the two rows and their gaps really take, so that the board gives way when large text makes them wrap. */
function useRowsHeight(): { top: (el: HTMLElement | null) => void; bottom: (el: HTMLElement | null) => void; px: number } {
  const els = useRef<[HTMLElement | null, HTMLElement | null]>([null, null]);
  const [px, setPx] = useState(ROWS_PX);
  useLayoutEffect(() => {
    const measure = (): void => setPx(Math.max(ROWS_PX, Math.ceil(els.current.reduce((sum, el) => sum + (el?.offsetHeight ?? 0), 0) + 2 * ROW_GAP_PX)));
    measure();
    if (typeof ResizeObserver !== 'function') return;
    const watch = new ResizeObserver(measure);
    for (const el of els.current) if (el) watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const [refs] = useState(() => ({
    top: (el: HTMLElement | null) => void (els.current[0] = el),
    bottom: (el: HTMLElement | null) => void (els.current[1] = el),
  }));
  return { ...refs, px };
}
