// The board everybody plays on: deck, pile strip and tray, dragging and tap-to-place, and the show after a move.
// It owns the pointer and the picture; what a placement means is decided by the screen that renders it.
import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { MouseEvent, PointerEvent as ReactPointerEvent, ReactNode, Ref } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Layers, RotateCw, Undo2 } from 'lucide-react';
import { haptics, sfx } from '@/core/fx';
import { useMySetting } from '@/core/services';
import { Avatar, Button, IconButton, cx } from '@/core/ui';
import type { Member } from '@/core/sdk';
import {
  DRAG_LIFT_PX, ShapeIcon, cellAtPoint, cellCenter, dragLift, fitBoard, playChainPop, useCalmEffects, useScorePops,
  type BoardLayout,
} from '@/kits/arcade-board-kit';
import { useShellOtter } from '@/kits/arcade-kit';
import { copy, emoji, line } from '../content';
import { bundle } from '../logic/bundles';
import { DECK, cellsAt, emptyBoard, filledCount, unpackBoard, wouldComplete } from '../logic/deck';
import { peekNextTray } from '../logic/pile';
import { trayFits } from '../logic/rules';
import { createTapGuard } from '../logic/guard';
import { dragSnap, floatOrigin, nearestSpot, tapSnap, type Spot } from '../logic/snap';
import type { CoreState, EmoteId } from '../logic/types';
import { glideEffect, landingDelay, moveEffects, type MoveFx } from './anim';
import { DeckCanvas, type DeckCanvasHandle, type Scene } from './DeckCanvas';
import type { BadgeView } from './draw';
import { PileSheet } from './PileSheet';
import { EmptySlot, TraySlot, trayCell } from './TraySlot';

const SLOP_PX = 8;
const HIGH_LIFT_PX = 72;
const GROW_MS = 90;
/** Captions stay for as long as they take to read. */
const captionMs = (text: string): number => Math.max(2200, 900 + text.length * 48);

export interface LandedMove extends MoveFx {
  points: number;
  chain: number;
  /** A new tray came with a swapped-in bundle. */
  swapped: boolean;
  /** Said instead of the usual line (the partner's move). */
  caption?: string;
}

export interface PlayfieldHandle {
  /** Show a placement that has already happened. */
  land: (move: LandedMove) => void;
  say: (text: string) => void;
}

export interface DeckMark {
  cell: number;
  e: EmoteId;
  author: Member | null;
}

export interface PlayfieldProps {
  core: CoreState;
  /** The code each slot shows now (a turned bundle on the Shared Deck is turned only here until it is laid). */
  codes: ReadonlyArray<number | null>;
  /** Slots I own, and the partner's (Shared Deck only). */
  mine: readonly number[];
  theirs?: readonly number[];
  partner?: Member | null;
  /** I may lay a bundle now. */
  live: boolean;
  onPlace: (slot: number, col: number, row: number, code: number) => void;
  onTurn: (slot: number) => void;
  /** Said when somebody tries a bundle that cannot be moved. */
  onBlocked: (slot: number) => void;
  /** The first moment a bundle is picked up (closes solo undo). */
  onPick?: () => void;
  onUndo?: () => void;
  undoLabel?: string;
  marks?: readonly DeckMark[];
  /** A tap on an empty cell with nothing selected. */
  onCell?: (cell: number) => void;
  /** Between deck and pile strip (the emote bar). */
  middle?: ReactNode;
  /** Shown in the strip instead of "Next up" (while the partner has the move). */
  strip?: ReactNode;
  /** Slides over the tray. */
  banner?: ReactNode;
  ref: Ref<PlayfieldHandle>;
}

interface Held {
  slot: number;
  pointerId: number;
  startX: number;
  startY: number;
  dragging: boolean;
  lift: number;
}

interface DevHook {
  cellPoint: (col: number, row: number) => { x: number; y: number };
  state: () => CoreState;
}

export function Playfield({
  core, codes, mine, theirs = [], partner, live, onPlace, onTurn, onBlocked, onPick, onUndo, undoLabel = copy.play.undo, marks = [], onCell, middle, strip, banner, ref,
}: PlayfieldProps) {
  const root = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const canvas = useRef<DeckCanvasHandle>(null);
  const scene = useRef<Scene>({ layout: null, water: { x: 0, y: 0, w: 0, h: 0 }, board: emptyBoard(), ghost: null, badges: [], float: null });
  const calm = useCalmEffects();
  const otter = useShellOtter();
  const { pop, layer } = useScorePops();
  const [liftHigh] = useMySetting<boolean>('arcade-raftwright.liftHigh', false);
  const [confirm] = useMySetting<boolean>('arcade-raftwright.confirm', false);
  const [nextUp] = useMySetting<boolean>('arcade-raftwright.nextUp', true);
  const [layout, setLayout] = useState<BoardLayout | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [spot, setSpot] = useState<Spot | null>(null);
  const [lifted, setLifted] = useState<number | null>(null);
  const [pileOpen, setPileOpen] = useState(false);
  const [wobble, setWobble] = useState<{ slot: number; n: number }>({ slot: -1, n: 0 });
  const [caption, setCaption] = useState<{ text: string; n: number } | null>(null);
  const held = useRef<Held | null>(null);
  const justDragged = useRef(false);
  const [guard] = useState(createTapGuard);

  const board = useMemo(() => unpackBoard(core.board), [core.board]);
  const fits = useMemo(() => trayFits(core, board), [core, board]);
  const selectedCode = selected === null ? null : codes[selected] ?? null;

  // ---------------------------------------------------------------- layout

  useLayoutEffect(() => {
    const box = area.current;
    const outer = root.current;
    if (!box || !outer) return undefined;
    const measure = (): void => {
      const a = box.getBoundingClientRect();
      const o = outer.getBoundingClientRect();
      if (a.width === 0 || a.height === 0) return;
      const fit = fitBoard(DECK, { w: a.width, h: a.height }, { pad: 13, maxCell: 60 });
      setLayout({ ...fit, x: fit.x + a.left - o.left, y: fit.y + a.top - o.top });
      scene.current.water = { x: a.left - o.left + 4, y: a.top - o.top, w: a.width - 8, h: a.height };
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    observer.observe(outer);
    return () => observer.disconnect();
  }, []);

  // ---------------------------------------------------------------- selection

  // A finished placement, an undo or a lost turn lets go of whatever was selected.
  const stateKey = `${core.placed}.${core.score}.${core.dealt}.${live ? 1 : 0}`;
  const [seenKey, setSeenKey] = useState(stateKey);
  if (seenKey !== stateKey) {
    setSeenKey(stateKey);
    setSelected(null);
    setSpot(null);
  }

  // What stands in the strip. When it changes right after my own placement, the new controls wait out a double tap.
  const inStrip = selected !== null ? 'mine' : strip ? 'strip' : 'next';
  useLayoutEffect(() => {
    guard.changed(performance.now());
    // Nobody can see it before it has been drawn, so the quiet moment counts from there.
    const frame = requestAnimationFrame(() => guard.changed(performance.now()));
    return () => cancelAnimationFrame(frame);
  }, [guard, inStrip]);
  const holdBack = (event: MouseEvent): void => {
    if (!guard.blocks(event.timeStamp)) return;
    event.preventDefault();
    event.stopPropagation();
  };

  const put = (slot: number, code: number, at: Spot): void => {
    guard.acted(performance.now());
    setSelected(null);
    setSpot(null);
    onPlace(slot, at.col, at.row, code);
  };

  const select = (slot: number): void => {
    onPick?.();
    setSpot(null);
    setSelected(slot);
    sfx.play('tap');
  };

  const refuse = (slot: number): void => {
    setWobble((w) => ({ slot, n: w.n + 1 }));
    haptics.light();
    onBlocked(slot);
  };

  const turn = (slot: number): void => {
    const code = codes[slot];
    if (!code || !core.rotation) return;
    onTurn(slot);
    sfx.play('tap', { pitch: 1.2 });
  };

  // A ghost follows its bundle through a turn: same place if it still fits, else gone.
  const [turnedFrom, setTurnedFrom] = useState(selectedCode);
  if (turnedFrom !== selectedCode) {
    setTurnedFrom(selectedCode);
    if (selectedCode !== null && spot) setSpot(nearestSpot(board, selectedCode, spot.col, spot.row));
  }

  const tapSlot = (slot: number): void => {
    if (justDragged.current) return;
    if (!live || !mine.includes(slot)) refuse(slot);
    else if (selected !== slot) select(slot);
    else if (core.rotation) turn(slot);
    else {
      setSelected(null);
      setSpot(null);
    }
  };

  const tapDeck = (event: MouseEvent<HTMLDivElement>): void => {
    const outer = root.current?.getBoundingClientRect();
    if (!layout || !outer) return;
    const cell = cellAtPoint(layout, event.clientX - outer.left, event.clientY - outer.top);
    if (!cell) return;
    if (selected === null || selectedCode === null) {
      // The tap that laid a bundle may have a twin: it must not leave an emote on the line it has just cleared.
      if (!guard.blocks(event.timeStamp)) onCell?.(cell.row * DECK.cols + cell.col);
      return;
    }
    if (spot && cellsAt(selectedCode, spot.col, spot.row).includes(cell.row * DECK.cols + cell.col)) {
      put(selected, selectedCode, spot);
      return;
    }
    const next = tapSnap(board, selectedCode, cell.col, cell.row);
    setSpot(next);
    if (next) sfx.play('tick');
    else say(copy.play.noSpot);
  };

  // ---------------------------------------------------------------- dragging

  // The newest values, for listeners that outlive a render.
  const latest = useRef({ board, codes, layout, confirm, liftHigh, put, live });
  useLayoutEffect(() => {
    latest.current = { board, codes, layout, confirm, liftHigh, put, live };
  });

  const ghostOf = useCallback((code: number, at: Spot | null): Scene['ghost'] => {
    if (!at) return null;
    return { code, col: at.col, row: at.row, ...wouldComplete(latest.current.board, code, at.col, at.row) };
  }, []);

  const stopDrag = useRef<(() => void) | null>(null);
  useEffect(() => () => stopDrag.current?.(), []);

  const press = (slot: number, event: ReactPointerEvent<HTMLButtonElement>): void => {
    if (held.current || event.button > 0) return;
    justDragged.current = false;
    const button = event.currentTarget;
    const base = dragLift(event.pointerType);
    held.current = {
      slot, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, dragging: false,
      lift: base === 0 ? 0 : liftHigh ? HIGH_LIFT_PX : DRAG_LIFT_PX,
    };
    const allowed = live && mine.includes(slot);
    let at: Spot | null = null;
    let finger = { x: 0, y: 0 };
    let pickedAt = 0;

    const slotBox = (code: number): { x: number; y: number; cell: number } => {
      const o = root.current!.getBoundingClientRect();
      const r = button.getBoundingClientRect();
      const cell = trayCell(code);
      const b = bundle(code);
      return { x: r.left - o.left + (r.width - b.w * cell) / 2, y: r.top - o.top + (r.height - b.h * cell) / 2, cell };
    };
    const float = (code: number, lift: number) => (now: number) => {
      const full = latest.current.layout?.cell ?? 40;
      const p = calm ? 1 : Math.min(1, (now - pickedAt) / GROW_MS);
      const cell = trayCell(code) + (full - trayCell(code)) * p;
      return { view: { code, ...floatOrigin(code, cell, finger.x, finger.y, lift * p), cell, loose: at === null && p >= 1 }, moving: p < 1 };
    };

    const move = (e: PointerEvent): void => {
      const h = held.current;
      if (!h || e.pointerId !== h.pointerId) return;
      const o = root.current?.getBoundingClientRect();
      const { layout: where, codes: now, board: cells } = latest.current;
      const code = now[h.slot];
      if (!o || !where || !code) return;
      if (!h.dragging) {
        if (Math.hypot(e.clientX - h.startX, e.clientY - h.startY) <= SLOP_PX) return;
        justDragged.current = true;
        if (!allowed) {
          finish();
          refuse(slot);
          return;
        }
        h.dragging = true;
        pickedAt = performance.now();
        onPick?.();
        setSelected(null);
        setSpot(null);
        setLifted(h.slot);
        sfx.play('tap');
      }
      finger = { x: e.clientX - o.left, y: e.clientY - o.top };
      const next = dragSnap(cells, code, where, finger.x, finger.y, h.lift);
      if (next && (next.col !== at?.col || next.row !== at.row)) haptics.light();
      at = next;
      scene.current.ghost = ghostOf(code, at);
      scene.current.float = float(code, h.lift);
      canvas.current?.redraw();
    };
    const finish = (): Held | null => {
      const h = held.current;
      held.current = null;
      stopDrag.current = null;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      // The click that follows a drag must not select the bundle again.
      setTimeout(() => {
        justDragged.current = false;
      }, 0);
      return h;
    };
    const release = (drop: boolean): void => {
      const h = finish();
      if (!h?.dragging) return;
      const code = latest.current.codes[h.slot];
      const view = scene.current.float?.(performance.now()).view;
      scene.current.float = null;
      scene.current.ghost = null;
      setLifted(null);
      if (drop && at && code && latest.current.live) {
        if (latest.current.confirm) {
          setSelected(h.slot);
          setSpot(at);
        } else latest.current.put(h.slot, code, at);
      } else if (code && view && !calm) {
        canvas.current?.play([glideEffect(code, view, slotBox(code), performance.now())]);
      }
      canvas.current?.redraw();
    };
    const up = (e: PointerEvent): void => {
      if (e.pointerId === held.current?.pointerId) release(true);
    };
    const cancel = (e: PointerEvent): void => {
      if (e.pointerId === held.current?.pointerId) release(false);
    };
    stopDrag.current = () => release(false);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
  };

  // ---------------------------------------------------------------- the picture

  const badges = useMemo<BadgeView[]>(() => marks.map((m) => ({
    cell: m.cell, emoji: emoji(m.e), color: m.author?.color ?? '#888888', initial: (m.author?.name ?? '?').slice(0, 1).toUpperCase(),
  })), [marks]);

  useLayoutEffect(() => {
    scene.current.layout = layout;
    scene.current.board = board;
    scene.current.badges = badges;
    if (!held.current?.dragging) scene.current.ghost = selectedCode === null ? null : ghostOf(selectedCode, spot);
    canvas.current?.redraw();
  }, [layout, board, badges, spot, selectedCode, ghostOf]);

  const say = useCallback((text: string) => setCaption((c) => ({ text, n: (c?.n ?? 0) + 1 })), []);
  useEffect(() => {
    if (!caption) return undefined;
    const timer = setTimeout(() => setCaption(null), captionMs(caption.text));
    return () => clearTimeout(timer);
  }, [caption]);

  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const all = timers.current;
    return () => all.forEach(clearTimeout);
  }, []);

  const land = (move: LandedMove): void => {
    const where = scene.current.layout;
    canvas.current?.play(moveEffects(move, performance.now(), calm));
    const wait = landingDelay(move, calm);
    const lines = move.rows.length + move.cols.length;
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      sfx.play('place');
      sfx.tone(110, 0.06);
      haptics.light();
      if (lines > 0) {
        playChainPop(move.chain);
        otter.cheer(move.lash ? 1500 : 900);
        if (where) {
          const mid = cellCenter(where, move.col + (bundle(move.code).w - 1) / 2, move.row);
          const x = Math.min(where.x + where.w - 60, Math.max(where.x + 60, mid.x));
          pop(x, mid.y, move.lash ? `+${move.points} Cross-lash!` : move.points, move.chain);
        }
      }
      if (move.lash) {
        sfx.play('splash', { delay: 0.42 });
        sfx.play('success', { delay: 0.8 });
        haptics.success();
      }
      const text = move.caption
        ?? (move.lash ? line('lash', core.seed, core.placed)
          : move.clearSailing ? line('sailing', core.seed, core.placed)
            : move.swapped ? line('swap', core.seed, core.placed)
              : move.cols.length > 0 ? line('mast', core.seed, core.placed)
                : move.rows.length > 0 ? line('plank', core.seed, core.placed) : null);
      if (text) say(text);
    }, wait);
    timers.current.add(timer);
  };
  useImperativeHandle(ref, () => ({ land, say }));

  // Development only: lets the two-phone scenario find cells on the canvas.
  useEffect(() => {
    if (!import.meta.env.DEV) return undefined;
    const host = window as unknown as { __raftwright?: DevHook };
    const hook: DevHook = {
      cellPoint: (col, row) => {
        const o = root.current!.getBoundingClientRect();
        const p = cellCenter(latest.current.layout!, col, row);
        return { x: o.left + p.x, y: o.top + p.y };
      },
      state: () => core,
    };
    host.__raftwright = hook;
    return () => {
      if (host.__raftwright === hook) delete host.__raftwright;
    };
  }, [core]);

  // ---------------------------------------------------------------- chrome

  const next = useMemo(() => peekNextTray(core), [core]);
  const slotOf = (slot: number, small: boolean): ReactNode => {
    const code = codes[slot];
    if (!code) return <EmptySlot key={slot} theirs={small} onClick={core.rotation ? () => setSelected(null) : undefined} />;
    return (
      <TraySlot
        key={slot} slot={slot} code={code} swapped={core.tray[slot]?.swapped === true} selected={selected === slot}
        live={live && !small} theirs={small} owner={small ? partner?.name : undefined} fits={core.rotation ? fits[slot] : undefined}
        lifted={lifted === slot} wobble={wobble.slot === slot ? wobble.n : 0}
        onPointerDown={(e) => press(slot, e)} onClick={() => tapSlot(slot)}
      />
    );
  };

  return (
    <div ref={root} className="absolute inset-0 flex flex-col" data-testid="rw-playfield">
      <div
        ref={area} role="img" aria-label={copy.play.deckLabel(filledCount(board), core.score)} aria-live="polite"
        className="min-h-0 flex-1" onClick={tapDeck} data-testid="rw-deck"
      />
      {middle}
      <div className="flex h-11 flex-none items-center gap-1.5 px-2.5">
        {selected !== null ? (
          <>
            {core.rotation && <Button size="sm" variant="secondary" icon={RotateCw} onClick={() => turn(selected)}>{copy.play.turn}</Button>}
            {spot && selectedCode !== null
              ? <Button size="sm" className="flex-1" onClick={() => put(selected, selectedCode, spot)} data-testid="rw-place">{copy.play.place}</Button>
              : <span className="min-w-0 flex-1 truncate text-sm text-ink-2">{copy.play.pickSpot}</span>}
          </>
        ) : strip ? (
          <motion.span
            key="strip" className="flex min-w-0 flex-1" onClickCapture={holdBack}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25, delay: 0.3 }}
          >
            {strip}
          </motion.span>
        ) : (
          <>
            {core.rotation && live && mine.some((s) => codes[s]) && (
              <IconButton size="sm" variant="soft" icon={RotateCw} label={copy.play.turn} onClick={() => select(mine.find((s) => codes[s])!)} />
            )}
            {nextUp && next.length > 0 ? (
              <span className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden" data-testid="rw-next">
                <span className="flex-none text-xs font-bold leading-tight text-ink-2">{copy.play.nextUp}</span>
                <span className="flex min-w-0 items-center gap-2" role="img" aria-label={next.map((c) => bundle(c).name).join(', ')}>
                  {next.map((code, i) => <ShapeIcon key={i} shape={bundle(code).shape} tone={bundle(code).tone} cell={6} label="" />)}
                </span>
              </span>
            ) : <span className="flex-1" />}
          </>
        )}
        <span className="flex flex-none" onClickCapture={holdBack}>
          <Button size="sm" variant="ghost" icon={Layers} onClick={() => setPileOpen(true)} aria-label={copy.play.pileLabel(core.pile.length)} data-testid="rw-pile">
            <span className="nums">{selected === null && !strip ? `${copy.play.pile} · ${core.pile.length}` : core.pile.length}</span>
          </Button>
        </span>
        {onUndo && <IconButton size="sm" variant="tone" icon={Undo2} label={undoLabel} onClick={onUndo} data-testid="rw-undo" />}
      </div>
      <div className="relative flex-none px-2.5 pb-2">
        {theirs.length > 0 && (
          <div className="mb-1.5 flex items-center gap-2" role="group" aria-label={copy.shared.theirs(partner?.name ?? '')}>
            <span className="flex w-24 flex-none items-center gap-1.5 text-xs font-bold text-ink-2">
              <Avatar member={partner} size={28} decorative /><span className="truncate">{copy.shared.theirs(partner?.name ?? '')}</span>
            </span>
            {theirs.map((slot) => <div key={slot} className="min-w-0 flex-1">{slotOf(slot, true)}</div>)}
          </div>
        )}
        <div className={cx('grid gap-2', mine.length === 2 ? 'grid-cols-2' : 'grid-cols-4')} role="group" aria-label={theirs.length ? copy.shared.yours : copy.play.tray}>
          {mine.map((slot) => slotOf(slot, false))}
        </div>
        <AnimatePresence>
          {banner && (
            <motion.div
              key="banner" className="absolute inset-x-0 bottom-0 z-20" initial={calm ? { opacity: 0 } : { y: '100%' }}
              animate={calm ? { opacity: 1 } : { y: 0 }} exit={{ opacity: 0 }} transition={{ duration: calm ? 0.15 : 0.28, ease: 'easeOut' }}
            >
              {banner}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <DeckCanvas ref={canvas} scene={scene} />
      <div className="pointer-events-none absolute inset-0 z-20">{layer}</div>
      <div className="pointer-events-none absolute inset-x-0 top-1.5 z-20 flex justify-center px-6" role="status">
        <AnimatePresence>
          {caption && (
            <motion.p
              key={caption.n} className="absolute text-balance rounded-card bg-surface px-4 py-1.5 text-center text-sm font-bold shadow-pop"
              initial={{ opacity: 0, y: calm ? 0 : -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }} data-testid="rw-caption"
            >
              {caption.text}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
      <PileSheet open={pileOpen} onClose={() => setPileOpen(false)} core={core} />
    </div>
  );
}
