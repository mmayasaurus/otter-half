// The chess table: far tray, board, near tray with the one thing there is to decide (spec 3.2 to 3.4). It draws what the
// shell shows it and proposes moves; what is legal, and whose go it is, are decided elsewhere.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactElement, type RefObject } from 'react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { Badge, Button, confirmDialog, cx } from '@/core/ui';
import { Board, PieceRow, useBoardAnimator, useSelectMove } from '@/kits/table-board-kit';
import type { Mark, Tone } from '@/kits/table-board-kit';
import { otherSeat } from '@/kits/table-core-kit';
import type { Seat } from '@/kits/table-core-kit';
import { usePlayEvents } from '@/kits/table-shell-kit';
import type { ViewProps } from '@/kits/table-shell-kit';
import { CALLED_OFF, CLAIM, PIECE_NAMES, reasonLine } from './content';
import { colourOf, kingCell, readFen, seatOf, squareOf } from './engine';
import type { Man, Piece, Promo } from './engine';
import { whyNot } from './explain';
import { FALL_MS, GRID, kindOf, pieceArt, tokensOf, tonesOf } from './pieces';
import type { Fallen } from './pieces';
import { PromotionPicker, PromotionStrip } from './Promotion';
import { stepsOf } from './playback';
import { checkedKing, claimable, materialLead, moveNo, sideToMove } from './rules';
import type { ChessEvent, ChessMove, ChessState, MoveEvent } from './rules';

type Props = ViewProps<ChessState, ChessMove, ChessEvent>;
type BoardMove = Extract<ChessMove, { t: 'move' }>;

const TRAY_ORDER: readonly Piece[] = ['p', 'n', 'b', 'r', 'q'];
/** The shell shows the result card 600 ms after we are done: 700 ms after the king has come to rest. */
const MATE_HOLD_MS = 100;
const MIN_RESERVE = 80;
const GAPS_PX = 8;
const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export function View(p: Props): ReactElement {
  const { view, me } = p;
  const far = otherSeat(me);
  const tones = useMemo(() => tonesOf(view.light), [view.light]);
  const { men } = useMemo(() => readFen(view.fen), [view.fen]);
  const tokens = useMemo(() => tokensOf(men, view.light), [men, view.light]);
  const pieceAt = useMemo(() => new Map(men.map((m) => [m.cell, m])), [men]);
  const checked = useMemo(() => checkedKing(view), [view]);

  const anim = useBoardAnimator(p.comfort.speed, { until: p.playing });
  const fallen = useMate(p, anim, checked);
  const proposed = p.proposed?.t === 'move' ? p.proposed : null;
  // A ghost stands on its target: whatever it would capture there steps back a little.
  const aimed = proposed?.to ?? (p.ghost?.t === 'move' ? p.ghost.to : null);
  const renderToken = useMemo(() => pieceArt(tones, fallen, aimed), [tones, fallen, aimed]);
  const claiming = p.proposed?.t === 'claim';
  const input = useChessInput(p, proposed, pieceAt);
  const claim = p.legal.some((m) => m.t === 'claim') ? claimable(view) : null;
  useClaimOffer(p, claim);

  const topRow = useRef<HTMLDivElement>(null);
  const lowRow = useRef<HTMLDivElement>(null);
  const reserve = useReserve(topRow, lowRow);

  const marks = useMemo((): Mark[] => {
    const ghost = (m: ChessMove | null, side: Seat): Mark[] => {
      const man = m?.t === 'move' ? pieceAt.get(m.from) : undefined;
      return m?.t === 'move' && man ? [{ cell: m.to, side, kind: 'ghost', token: { kind: kindOf(m.promo ?? man.piece), side } }] : [];
    };
    return [
      ...(view.last ? [{ cell: view.last.from, kind: 'last-from' as const }, { cell: view.last.to, kind: 'last-to' as const }] : []),
      ...(checked !== null ? [{ cell: checked, kind: 'threat' as const }] : []),
      ...(p.hint?.t === 'move' ? [{ cell: p.hint.from, kind: 'hint' as const }, { cell: p.hint.to, kind: 'hint' as const }] : []),
      ...input.marks,
      ...ghost(p.proposed, me),
      ...ghost(p.ghost, far),
    ];
  }, [view.last, checked, p.hint, p.proposed, p.ghost, input.marks, pieceAt, me, far]);

  const describeCell = useCallback((cell: number): string => {
    const man = pieceAt.get(cell);
    if (!man) return `${squareOf(cell)}: empty`;
    const seat = seatOf(man.colour, view.light);
    return `${squareOf(cell)}: ${tones[seat]} ${PIECE_NAMES[man.piece]}, ${p.names[seat]}'s`;
  }, [pieceAt, view.light, tones, p.names]);

  const ended = p.phase === 'over' || p.phase === 'shelved';
  const reason = !ended ? null : p.session.calledOff ? CALLED_OFF : p.session.outcome ? reasonLine(p.session.outcome, moveNo(view), p.names) : null;
  const tabletop = p.session.mode === 'tabletop';

  return (
    <div className="flex w-full flex-col items-center gap-1" data-chess="">
      <div ref={topRow} className="flex min-h-7 w-full items-center gap-2 px-4">
        <Tray {...{ view, tones, checked }} seat={far} name={p.names[far]} />
      </div>
      <div className="w-[min(100%-8px,430px)]">
        <Board
          geometry={GRID} tokens={tokens} marks={marks} anim={anim} label="Chess board" tones={tones} flip={!tabletop && tones[me] === 'dark'}
          rotateSide={tabletop ? otherSeat(view.light) : null} renderToken={renderToken} onCell={input.onCell} onDrag={input.onDrag} onDragStart={input.onDragStart}
          canDrag={input.canDrag} describeCell={describeCell} reserve={reserve}
        />
      </div>
      <div ref={lowRow} className="flex min-h-11 w-full items-center gap-2 px-4">
        {proposed?.promo ? (
          <PromotionStrip value={proposed.promo} tone={tones[me]} onChange={(promo) => p.propose({ ...proposed, promo })} />
        ) : (
          <>
            <Tray {...{ view, tones, checked }} seat={me} name={p.names[me]} />
            {reason !== null ? (
              <p className="max-w-[62%] min-w-0 text-right text-sm leading-tight font-semibold text-balance" data-reason="">{reason}</p>
            ) : claim && (
              <Button
                size="sm" variant="secondary" aria-pressed={claiming}
                className={cx('min-h-11 shrink-0', claiming && 'ring-2 ring-primary', p.hint?.t === 'claim' && 'ring-3 ring-accent ring-offset-2 ring-offset-bg')} onClick={() => void callDraw(p)}
              >
                {CLAIM.button}
              </Button>
            )}
          </>
        )}
      </div>
      <PromotionPicker open={input.choosing} tone={tones[me]} onPick={input.pick} onClose={input.notYet} />
    </div>
  );
}

// ---- trays -----------------------------------------------------------------------------------------------------

/** What this player has captured, how far ahead they are, and whether their king is in check. */
function Tray({ view, tones, checked, seat, name }: { view: ChessState; tones: [Tone, Tone]; checked: number | null; seat: Seat; name: string }): ReactElement {
  const row = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  const taken = view.taken[seat];
  const before = useRef(taken.length);
  useEffect(() => {
    const grew = taken.length > before.current;
    before.current = taken.length;
    if (grew && !reduced) {
      row.current?.animate?.([{ transform: 'scale(1)' }, { transform: 'scale(1.2)' }, { transform: 'scale(1)' }], { duration: 160 });
    }
  }, [taken, reduced]);
  const pieces = TRAY_ORDER.map((k) => ({ kind: kindOf(k), side: otherSeat(seat), count: taken.split(k).length - 1 }));
  const lead = materialLead(view);
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2.5" data-tray={seat}>
      <span ref={row} className="inline-flex origin-left">
        <PieceRow pieces={pieces} size={22} label={`Taken by ${name}`} tones={tones} />
      </span>
      {lead?.seat === seat && <span className="nums text-sm font-bold text-ink-2" aria-label={`Ahead by ${lead.by}`} data-lead="">+{lead.by}</span>}
      {checked !== null && sideToMove(view) === seat && <Badge tone="bad" variant="solid">{view.over ? 'Checkmate' : 'Check'}</Badge>}
    </div>
  );
}

/** Height the two rows need, so the board can take the rest. */
function useReserve(a: RefObject<HTMLElement | null>, b: RefObject<HTMLElement | null>): number {
  const [px, setPx] = useState(MIN_RESERVE);
  useLayoutEffect(() => {
    const rows = [a.current, b.current].filter((el) => el !== null);
    const measure = (): void => setPx(Math.max(MIN_RESERVE, Math.ceil(rows.reduce((sum, el) => sum + el.offsetHeight, 0) + GAPS_PX)));
    measure();
    if (typeof ResizeObserver !== 'function') return;
    const watch = new ResizeObserver(measure);
    for (const el of rows) watch.observe(el);
    return () => watch.disconnect();
  }, [a, b]);
  return px;
}

// ---- moving ----------------------------------------------------------------------------------------------------

function useChessInput(p: Props, proposed: BoardMove | null, pieceAt: ReadonlyMap<number, Man>): {
  marks: Mark[]; choosing: boolean; onCell(c: number): void; onDrag(from: number, to: number): void; onDragStart(from: number): void; canDrag(c: number): boolean;
  pick(promo: Promo): void; notYet(): void;
} {
  const { view, me, interactive, legal } = p;
  const [asked, setAsked] = useState<{ from: number; to: number } | null>(null);
  const dragging = useRef(false);

  const targets = useMemo(() => {
    const out = new Map<number, { cell: number; capture?: boolean; promo?: boolean }[]>();
    for (const m of legal) {
      if (m.t !== 'move') continue;
      const list = out.get(m.from) ?? [];
      if (list.some((t) => t.cell === m.to)) continue; // four promotions are one target
      const passing = pieceAt.get(m.from)?.piece === 'p' && (m.from - m.to) % 8 !== 0;
      list.push({ cell: m.to, ...(pieceAt.has(m.to) || passing ? { capture: true } : {}), ...(m.promo ? { promo: true } : {}) });
      out.set(m.from, list);
    }
    return out;
  }, [legal, pieceAt]);

  const go = (from: number, to: number): void => {
    const move: BoardMove = { t: 'move', from, to };
    if (!targets.get(from)?.some((t) => t.cell === to && t.promo)) return p.propose(move);
    // the same target again keeps the piece already chosen, so that it can be confirmed by a second tap
    const promo = proposed?.from === from && proposed.to === to ? (proposed.promo ?? 'q') : 'q';
    const policy = p.policyFor({ ...move, promo });
    if (policy === 'preview' || policy === 'explicit') p.propose({ ...move, promo });
    else setAsked({ from, to });
  };

  const origin = proposed?.from ?? null;
  const sel = useSelectMove({
    canSelect: (c) => targets.has(c),
    targets: (from) => targets.get(from) ?? [],
    onMove: go,
    why: (cell, from) => {
      const man = pieceAt.get(cell);
      if (!interactive) {
        // Not my go: the shell has the words for that, and says them for any move.
        if (man && p.phase === 'waiting') p.propose({ t: 'move', from: cell, to: cell });
        return null;
      }
      // A tap on another piece of mine is a question about that piece; a drag onto it is a move that cannot be.
      const ownTap = man?.colour === colourOf(me, view.light) && !dragging.current;
      return whyNot(view, from === null || ownTap ? { from: cell } : { from, to: cell }, me, p.names);
    },
    say: p.why,
    enabled: interactive,
    locked: interactive ? origin : null,
    hints: p.comfort.learnerHints !== 'off',
  });

  const choosing = asked !== null && interactive && targets.has(asked.from);
  useEffect(() => {
    if (asked && !choosing) setAsked(null); // the table moved on while the picker was open
  }, [asked, choosing]);

  return {
    marks: sel.marks,
    choosing,
    onCell(c) {
      if (interactive && origin !== null && (c === origin || targets.has(c)) && !targets.get(origin)?.some((t) => t.cell === c)) {
        p.cancel();
        if (c === origin) return sel.clear();
        haptics.tap();
        return sel.onDragStart(c); // selects without asking anything
      }
      sel.onCell(c);
    },
    onDrag(from, to) {
      if (interactive && origin !== null && from !== origin) {
        p.cancel();
        if (targets.get(from)?.some((t) => t.cell === to)) return go(from, to);
      }
      dragging.current = true;
      sel.onDrag(from, to);
      dragging.current = false;
    },
    onDragStart: sel.onDragStart,
    canDrag: (c) => p.comfort.drag && interactive && targets.has(c),
    pick(promo) {
      if (!asked) return;
      setAsked(null);
      p.propose({ t: 'move', ...asked, promo });
    },
    notYet() {
      if (!asked) return;
      setAsked(null);
      sel.onDragStart(asked.from);
    },
  };
}

async function callDraw(p: Props): Promise<void> {
  if (p.proposed?.t === 'claim') return; // proposing it twice would play it
  const claim: ChessMove = { t: 'claim' };
  if (p.policyFor(claim) === 'preview') {
    p.propose(claim);
    p.say(CLAIM.proposed);
  } else if (await confirmDialog(CLAIM.dialog)) p.propose(claim);
}

/** Says once per match that a draw can be called. */
function useClaimOffer(p: Props, reason: ReturnType<typeof claimable>): void {
  const told = useRef('');
  const { say } = p;
  const { matchId } = p.session;
  useEffect(() => {
    if (!reason || told.current === matchId) return;
    told.current = matchId;
    say(CLAIM.offer[reason]);
  }, [reason, matchId, say]);
}

// ---- playing a move --------------------------------------------------------------------------------------------

/** Animates each commit and says which king is lying down, if any. */
function useMate(p: Props, anim: ReturnType<typeof useBoardAnimator>, checked: number | null): Fallen | null {
  const { view, me } = p;
  const [falling, setFalling] = useState<{ events: ChessEvent[]; cell: number } | null>(null);
  const latest = useRef(p);
  latest.current = p;

  usePlayEvents(p.playing, p.onPlayed, async (events) => {
    const { session, comfort } = latest.current;
    const still = comfort.speed === 'off';
    const mover = events[0] ? session.seats[events[0].seat] : undefined;
    const otter = mover && !mover.isMe ? mover.otter : null;
    const paw = mover?.who === 'tide' ? ('tide' as const) : otter ? { fur: otter.fur, belly: otter.belly } : null;
    const move = events.find((e): e is MoveEvent => e.t === 'move');
    if (move) {
      await anim.run(stepsOf(move), { paw });
      if (move.promo && move.seat === me) haptics.medium();
    }
    if (move?.mate && move.kingCell !== undefined) {
      setFalling({ events, cell: move.kingCell });
      sfx.play('place', { pitch: 0.7 });
      haptics.medium();
      await wait(still ? 0 : FALL_MS + MATE_HOLD_MS);
    } else if (move?.check && move.kingCell !== undefined) {
      sfx.play('tick', { pitch: 0.8 });
      if (move.seat !== me) haptics.light();
      if (!still) await anim.run([{ t: 'pulse', cell: move.kingCell }], { paw: null });
    }
    if (events.some((e) => e.t !== 'move')) {
      sfx.play('match', { volume: 0.5 });
      haptics.light();
      if (!still) await anim.run(kingsAfter(latest.current.view, move).map((cell, i) => ({ t: 'pulse', cell, with: i > 0 })), { paw: null });
    }
  });

  const mated = view.over?.reason === 'checkmate' ? checked : null;
  // The king that is falling now, else the one that fell: the same art either way, so the tumble is not cut short.
  const cell = falling && falling.events === p.playing ? falling.cell : mated;
  const isFalling = cell !== null && cell === falling?.cell;
  return useMemo(() => (cell === null ? null : { cell, falling: isFalling }), [cell, isFalling]);
}

/** Where both kings stand once `move` has been played on the shown position. */
function kingsAfter(s: ChessState, move: MoveEvent | undefined): number[] {
  const { men } = readFen(s.fen);
  return [kingCell(men, 'w'), kingCell(men, 'b')].map((cell) => (move?.from === cell ? move.to : cell));
}
