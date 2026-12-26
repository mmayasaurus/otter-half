import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactElement } from 'react';
import { haptics } from '@/core/fx';
import { GameCanvas, type InputOptions } from '@/core/gamekit';
import { useCalmEffects, useScorePops } from '@/kits/arcade-board-kit';
import { bytesOf, hasTile, isHole, isMoonstone } from '../board';
import { hintMove } from '../bot';
import { SG_COLS, SG_ROWS } from '../constants';
import { CURRENT_LINES, describeCell, describeSteps, movesText, RESHUFFLE_LINES } from '../content';
import type { BoardBeat, Move, SgState, Step } from '../types';
import { BoardView, type Look } from './BoardView';
import { followOffset, keyChoice, swipeTarget, tapChoice } from './input';
import { useSgPrefs } from './prefs';

export interface SwapBoardProps {
  /** The logical, already resolved board. */
  state: SgState;
  /** The steps that led to `state`; played once per `stepsKey`. */
  steps?: Step[];
  /** Defaults to `state.movesMade` (plus every new list that reports an invalid move). */
  stepsKey?: string | number;
  /** A committed gesture; the parent calls `applyMove`. */
  onMove: (move: Move) => void;
  /** Not my turn, paused, offline: gestures are ignored. */
  disabled?: boolean;
  /** Idle time before the hint; default 7000; null turns it off. */
  hintAfterMs?: number | null;
  /** Lean this pair instead of the kit's own `hintMove` (null: none). Follows the same timing and preference. */
  hintMove?: Move | null;
  tintFor?: (glass: number) => 'mine' | 'theirs' | null;
  /** Member colours for the rims: any CSS colour, `var(--…)` included. */
  tintColors?: { mine: string; theirs: string };
  /** The queued animation has finished. */
  onStepsDone?: () => void;
  onBeat?: (beat: BoardBeat) => void;
  className?: string;
}

const HINT_AGAIN_MS = 5000;
const DEFAULT_TINT = { mine: '#1F6FEB', theirs: '#D6336C' };

function concrete(color: string): string {
  const name = /^var\(\s*(--[\w-]+)/.exec(color)?.[1];
  if (!name || typeof document === 'undefined') return color;
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#1F6FEB';
}

/** The key a set of steps is remembered by; undefined when there is nothing to play. */
function keyOf(steps: Step[] | undefined, stepsKey: string | number | undefined, state: SgState): unknown {
  if (!steps || steps.length === 0) return undefined;
  if (stepsKey !== undefined) return stepsKey;
  return steps[0].t === 'invalid' ? steps : state.movesMade;
}

export function SwapBoard(props: SwapBoardProps): ReactElement {
  const { state, steps, stepsKey, disabled = false, hintAfterMs = 7000, tintFor, tintColors, className } = props;
  const prefs = useSgPrefs();
  const calm = useCalmEffects();
  const { pop, layer } = useScorePops();
  const [banner, setBanner] = useState<{ text: string; y: number | null; id: number } | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [cursor, setCursor] = useState(24);
  const [focusRing, setFocusRing] = useState(false);
  const [said, setSaid] = useState('');
  const [cellText, setCellText] = useState('');
  /** Bumped whenever the player does something or an animation ends: restarts the idle clock. */
  const [idleFrom, setIdleFrom] = useState(0);
  const helpId = useId();

  const latest = useRef(props);
  useLayoutEffect(() => { latest.current = props; });
  // Swipes are measured on the phone's screen, not on the board: if the page moves the board mid-swipe (a HUD line
  // that wraps when the score lands), the swipe still means what the finger did. Gesture events carry board pixels
  // only, so `toLocal`, which runs right before each of them, keeps the screen point here.
  const finger = useRef({ x: 0, y: 0 });
  const gesture = useRef<{ id: number; cell: number; x: number; y: number; done: boolean } | null>(null);
  const lines = useRef(0);

  const due = state.level.current !== undefined && state.currentIn === 1 && state.status === 'playing';
  const mine = concrete(tintColors?.mine ?? DEFAULT_TINT.mine);
  const theirs = concrete(tintColors?.theirs ?? DEFAULT_TINT.theirs);
  const look = useMemo<Look>(
    () => ({ current: state.level.current, due, status: state.status, big: prefs.bigGlyphs, tintFor, tint: { mine, theirs } }),
    [state.level.current, due, state.status, prefs.bigGlyphs, tintFor, mine, theirs],
  );

  const viewRef = useRef<BoardView | null>(null);
  viewRef.current ??= new BoardView(bytesOf(state), look, {
    onBeat: (beat) => latest.current.onBeat?.(beat),
    onPop: pop,
    onCurrent: (_row, y) => setBanner({ text: CURRENT_LINES[lines.current++ % CURRENT_LINES.length], y, id: lines.current }),
    onReshuffle: () => setBanner({ text: RESHUFFLE_LINES[lines.current++ % RESHUFFLE_LINES.length], y: null, id: lines.current }),
    onDone: () => { setIdleFrom((n) => n + 1); latest.current.onStepsDone?.(); },
  });
  const view = viewRef.current;

  // ---------- new boards and new steps ----------

  const seen = useRef<{ state: SgState; key: unknown } | null>(null);
  useLayoutEffect(() => {
    const key = keyOf(steps, stepsKey, state);
    const before = seen.current;
    seen.current = { state, key };
    if (!before) {
      // Mounted on a board that already has steps behind it: there is nothing to animate from.
      if (key !== undefined) queueMicrotask(() => latest.current.onStepsDone?.());
      return;
    }
    const animate = key !== undefined && key !== before.key;
    // The board is about to change under a finger that has not committed: that gesture is over.
    if ((animate || state !== before.state) && gesture.current && !gesture.current.done) gesture.current = null;
    if (animate && steps) {
      view.play(steps, bytesOf(state));
      setSaid((old) => { const text = describeSteps(steps); return text === old ? `${text}\u00a0` : text; });
      setSelected(null);
    } else if (state !== before.state) {
      view.show(bytesOf(state));
      setSelected(null);
      setBanner(null);
      setIdleFrom((n) => n + 1);
    }
  }, [state, steps, stepsKey, view]);

  useLayoutEffect(() => { view.setLook(look); }, [view, look]);
  useLayoutEffect(() => {
    view.selected = selected;
    view.cursor = focusRing ? cursor : null;
    view.redraw();
  }, [view, selected, cursor, focusRing, calm]);

  useEffect(() => {
    // The art has a day and a night palette: repaint when the app or the phone switches.
    const repaint = (): void => view.redraw();
    const watch = new MutationObserver(repaint);
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    media?.addEventListener?.('change', repaint);
    return () => {
      watch.disconnect();
      media?.removeEventListener?.('change', repaint);
      view.detach();
    };
  }, [view]);

  useEffect(() => {
    if (!banner) return;
    const timer = setTimeout(() => setBanner(null), banner.y === null ? 1600 : 1000);
    return () => clearTimeout(timer);
  }, [banner]);

  // ---------- the idle hint: a timer, never a running frame loop ----------

  const hinted = props.hintMove;
  useEffect(() => {
    if (hintAfterMs === null || !prefs.hints || disabled || state.status !== 'playing') return;
    let timer = 0;
    const nudge = (): void => {
      const move = hinted === undefined ? hintMove(state) : hinted;
      if (move && !view.playing && !gesture.current) view.lean(move);
      timer = window.setTimeout(nudge, HINT_AGAIN_MS);
    };
    timer = window.setTimeout(nudge, hintAfterMs);
    return () => { window.clearTimeout(timer); view.stopLean(); };
  }, [view, state, disabled, hintAfterMs, prefs.hints, hinted, idleFrom]);

  // ---------- gestures ----------

  const commit = useCallback((move: Move) => {
    const { state: now, onMove, disabled: off } = latest.current;
    if (off || now.status !== 'playing' || isHole(bytesOf(now)[move.b])) return view.settleCarry();
    haptics.light();
    onMove(move);
    // The parent usually answers with steps in the same tick; if it does not, the piece goes home.
    setTimeout(() => view.settleCarry(), 60);
  }, [view]);

  const input: InputOptions = {
    keyboard: false,
    toLocal: (clientX, clientY) => {
      finger.current = { x: clientX, y: clientY };
      return view.toBoard(clientX, clientY);
    },
    onDown: (e) => {
      if (gesture.current) return;
      const cell = view.cellAt(e.x, e.y);
      setFocusRing(false);
      if (cell === null) return;
      setIdleFrom((n) => n + 1);
      view.fastForward();
      const { state: now, disabled: off } = latest.current;
      if (off || now.status !== 'playing') return;
      gesture.current = { id: e.id, cell, ...finger.current, done: false };
    },
    onMove: (e) => {
      const g = gesture.current;
      if (!g || g.id !== e.id || g.done || !view.layout) return;
      const b = bytesOf(latest.current.state);
      if (!hasTile(b[g.cell])) return;
      const dx = finger.current.x - g.x;
      const dy = finger.current.y - g.y;
      const target = swipeTarget(g.cell, dx, dy, view.layout.cell);
      const follow = followOffset(dx, dy, view.layout.cell);
      if (!view.playing) view.press(g.cell, follow.dx, follow.dy);
      if (target === null || target === 'edge') return;
      g.done = true;
      setSelected(null);
      view.release(true);
      commit({ a: g.cell, b: target });
    },
    onUp: (e) => {
      const g = gesture.current;
      if (!g || g.id !== e.id) return;
      gesture.current = null;
      if (g.done) return;
      view.release(false);
      if (Math.hypot(finger.current.x - g.x, finger.current.y - g.y) > 12) return; // a half-hearted drag is not a tap
      const b = bytesOf(latest.current.state);
      const choice = tapChoice(selected, g.cell, hasTile(b[g.cell]));
      setSelected(choice.selected);
      setCursor(g.cell);
      if (choice.move) commit(choice.move);
      else if (choice.selected !== null) haptics.tap();
    },
    onCancel: (e) => {
      if (gesture.current?.id !== e.id) return;
      gesture.current = null;
      view.release(false);
    },
  };

  const onKeyDown = (e: KeyboardEvent): void => {
    const b = bytesOf(state);
    const next = keyChoice({ cursor, selected }, e.key, (cell) => !disabled && state.status === 'playing' && hasTile(b[cell]));
    if (!next) return;
    e.preventDefault();
    e.stopPropagation();
    setFocusRing(true);
    setIdleFrom((n) => n + 1);
    view.fastForward();
    setCursor(next.cursor);
    setSelected(next.selected);
    if (next.move) commit(next.move);
    else if (next.selected !== null) setCellText(`Selected. ${describeCell(state, next.selected)}${isMoonstone(b[next.selected]) ? ' Swaps with any glass.' : ''}`);
    else setCellText(describeCell(state, next.cursor));
  };

  const where = state.status === 'won' ? 'Finished.' : state.status === 'lost' ? "Tide's out." : `${movesText(state.movesLeft)[0].toUpperCase()}${movesText(state.movesLeft).slice(1)}${state.movesLeft > 3 ? ' left' : ''}.`;

  return (
    <div
      role="application"
      aria-label={`Sea glass board, ${SG_COLS} by ${SG_ROWS}. ${where}`}
      aria-describedby={helpId}
      aria-disabled={disabled || undefined}
      tabIndex={0}
      data-testid="sg-board"
      className={`relative w-full outline-none ${className ?? ''}`}
      style={{ aspectRatio: `${SG_COLS * 50 + 12} / ${SG_ROWS * 50 + 12}`, maxHeight: '100%' }}
      onKeyDown={onKeyDown}
      onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) { setFocusRing(true); setCellText(describeCell(state, cursor)); } }}
      onBlur={() => { setFocusRing(false); setSelected(null); }}
    >
      <div className="absolute inset-0" aria-hidden="true">
        <GameCanvas fit="none" input={input} onReady={(h) => view.attach(h.surface)} onResize={(s) => view.attach(s)}>
          {layer}
          {banner && (
            <div
              key={banner.id}
              className="absolute left-1/2 z-10 max-w-[88%] -translate-x-1/2 -translate-y-1/2 rounded-pill bg-surface px-4 py-2 text-center font-display text-base font-bold text-ink shadow-card"
              style={{ top: banner.y ?? '50%', width: 'max-content' }}
            >
              {banner.text}
            </div>
          )}
        </GameCanvas>
      </div>
      <span id={helpId} className="sr-only">Arrow keys move the ring. Enter picks up a piece, then an arrow swaps it that way. Escape lets go.</span>
      <span className="sr-only" aria-live="polite" data-testid="sg-live">{said}</span>
      <span className="sr-only" aria-live="assertive" data-testid="sg-cell">{cellText}</span>
    </div>
  );
}
