import { memo, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, PointerEvent } from 'react';
import { db, session, useDoc, useSession } from '@/core/sdk';
import { useReducedMotion } from '@/core/fx';
import { Button } from '@/core/ui';
import { copy } from './copy';
import { wordFx } from './fx';
import { FlagGlyph } from './glyphs';
import { showLetter } from './marks';
import { drawn, useOwnerStyle } from './owner';
import { OwnerBadge } from './OwnerBadge';
import { pebbleRadius, useWidth } from './pebble';
import { useWordPrefs } from './prefs';
import { cellAtPoint, ENTER_RADIUS, extendPath, pathLetters, snapLine, tapStep } from './trace';
import type { TraceHighlight, TraceMode, TraceOutcome } from './types';
import './play.css';

const MAX_WIDTH = 400;
/** Pointer movement is sampled this finely (in pitches), so a fast swipe never jumps a cell. */
const SAMPLE = 0.15;
const MAX_HIGHLIGHTS = 40;
const TIP_ROUNDS = 12;
const META = 'word-play-kit.meta';
const FLASH_MS: Readonly<Record<TraceOutcome | 'none', number>> = { ok: 340, repeat: 200, bad: 260, none: 160 };

export interface TraceGridProps {
  size: 4 | 5 | 8 | 9 | 10;
  /** size*size entries; 'qu' is one cell */
  cells: string[];
  mode: TraceMode;
  /** the return value drives the result flash */
  onCommit: (path: number[]) => TraceOutcome | void;
  highlights?: TraceHighlight[];
  dimmed?: number[];
  disabled?: boolean;
  /** default 3 in 'adjacent', 2 in 'line' */
  minCells?: number;
  /** every change incl. clear (empty array) */
  onPathChange?: (path: number[]) => void;
  /** tint for the path being traced */
  pathTone?: 'neutral' | 'good' | 'repeat';
  /** stones without letters (pre-round) */
  concealed?: boolean;
  /** tap-mode confirm button; default 'Catch it' */
  confirmLabel?: (word: string) => string;
  label?: string;
  /** false hides the strip below the grid (small, read-only grids); default true */
  preview?: boolean;
}

interface Geometry {
  size: number;
  pitch: number;
}

const centre = ({ size, pitch }: Geometry, cell: number) => ({ x: ((cell % size) + 0.5) * pitch, y: (Math.floor(cell / size) + 0.5) * pitch });

function ropePath(geo: Geometry, path: readonly number[]): string {
  const points = path.map((c) => centre(geo, c));
  const start = `M${points[0].x} ${points[0].y}`;
  // A lone stone still gets a dot of rope: a hair-long line with round caps.
  return points.length === 1 ? `${start}h0.01` : start + points.slice(1).map((p) => `L${p.x} ${p.y}`).join('');
}

function Highlight({ item, geo, mode, id }: { item: TraceHighlight; geo: Geometry; mode: TraceMode; id: string }) {
  const style = useOwnerStyle()(item.owner);
  const tone = item.tone ?? 'found';
  const color = tone === 'hint' ? 'var(--oh-ink-3)' : drawn(style.color);
  const dash = tone === 'hint' ? '1 6' : style.pattern === 'dashed' ? '6 5' : undefined;
  const cap = tone === 'hint' ? 'round' : 'butt';
  const under = 'color-mix(in srgb, var(--oh-ink) 20%, transparent)';
  const fill = tone === 'found' ? `color-mix(in srgb, ${color} 28%, transparent)` : 'none';

  if (mode === 'line') {
    const a = centre(geo, item.path[0]);
    const b = centre(geo, item.path[item.path.length - 1]);
    const h = geo.pitch * 0.78;
    const length = Math.hypot(b.x - a.x, b.y - a.y) + h;
    const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    const box = { x: -h / 2, y: -h / 2, width: length, height: h, rx: h / 2 };
    return (
      <g transform={`translate(${a.x} ${a.y}) rotate(${angle})`} data-owner={item.owner} data-pattern={style.pattern}>
        <rect {...box} fill={fill} stroke={under} strokeWidth="3.5" />
        <rect {...box} fill="none" stroke={color} strokeWidth={tone === 'hint' ? 3 : 2.2} strokeDasharray={dash} strokeLinecap={cap} />
      </g>
    );
  }
  // A bent rope's outline: its full width with the middle masked away.
  const d = ropePath(geo, item.path);
  const width = geo.pitch * 0.46;
  const first = centre(geo, item.path[0]);
  const last = centre(geo, item.path[item.path.length - 1]);
  const edge = item.path.length > 200 ? 0 : geo.size * geo.pitch;
  return (
    <g data-owner={item.owner} data-pattern={style.pattern}>
      <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width={edge} height={edge}>
        <rect width={edge} height={edge} fill="white" />
        <path d={d} className="wpk-rope" stroke="black" strokeWidth={width - 4.4} />
      </mask>
      {fill !== 'none' && <path d={d} className="wpk-rope" stroke={fill} strokeWidth={width} />}
      <g mask={`url(#${id})`}>
        <path d={d} className="wpk-rope" stroke={under} strokeWidth={width + 1.5} />
        {dash === undefined ? (
          <path d={d} className="wpk-rope" stroke={color} strokeWidth={width} />
        ) : (
          <>
            <path d={d} fill="none" strokeLinejoin="round" stroke={color} strokeWidth={width} strokeDasharray={tone === 'hint' ? '3 5' : dash} />
            {[first, last].map((p, i) => (
              <circle key={i} cx={p.x} cy={p.y} r={width / 2 - 1.1} fill="none" stroke={color} strokeWidth="2.2" strokeDasharray={tone === 'hint' ? '3 5' : dash} />
            ))}
          </>
        )}
      </g>
    </g>
  );
}

/** Where a highlight's badge sits: the outer corner of its last cell, along the way the word was read. */
function badgeSpot(geo: Geometry, path: readonly number[], nth: number): CSSProperties {
  const end = path[path.length - 1];
  const prev = path[path.length - 2] ?? end;
  const { x, y } = centre(geo, end);
  const dx = Math.sign((end % geo.size) - (prev % geo.size));
  const dy = Math.sign(Math.floor(end / geo.size) - Math.floor(prev / geo.size));
  const reach = geo.pitch * 0.38;
  const edge = geo.size * geo.pitch - 14;
  const clamp = (v: number) => Math.max(-2, Math.min(edge, v - 8));
  return { position: 'absolute', left: clamp(x + (dx || 1) * reach - nth * 10), top: clamp(y + (dy || -1) * reach) };
}

const Highlights = memo(function Highlights({ items, geo, mode }: { items: readonly TraceHighlight[]; geo: Geometry; mode: TraceMode }) {
  const base = useId();
  const edge = geo.size * geo.pitch;
  return (
    <svg className="wpk-ropes" width={edge} height={edge} viewBox={`0 0 ${edge} ${edge}`} aria-hidden="true">
      {items.map((item, i) => <Highlight key={item.id ?? `${item.owner}:${item.path.join('-')}`} item={item} geo={geo} mode={mode} id={`${base}-${i}`} />)}
    </svg>
  );
});

const Stone = memo(function Stone({ index, geo, picked, dim, hop }: { index: number; geo: Geometry; picked: boolean; dim: boolean; hop: number }) {
  const { x, y } = centre(geo, index);
  const d = geo.pitch * 0.84;
  return (
    <span className={hop >= 0 ? 'wpk-hop' : undefined} style={{ position: 'absolute', inset: 0, animationDelay: hop >= 0 ? `${hop}ms` : undefined }}>
      <span
        className="wpk-stone"
        data-picked={picked ? 'true' : undefined}
        data-dim={dim ? 'true' : undefined}
        // Near-circles: the pebble presets, softened until the stone reads as round.
        style={{ left: x - d / 2, top: y - d / 2, width: d, height: d, borderRadius: pebbleRadius(index).replace(/\d+/g, (n) => String(36 + Number(n) / 3 | 0)) }}
      />
    </span>
  );
});

interface CellProps {
  index: number;
  letter: string;
  pitch: number;
  mode: TraceMode;
  name: string;
  picked: boolean;
  dim: boolean;
  hidden: boolean;
  flag: boolean;
  hop: number;
  tabbable: boolean;
  off: boolean;
  register: (index: number, el: HTMLButtonElement | null) => void;
  onActivate: (index: number) => void;
  onFocusCell: (index: number) => void;
}

const Cell = memo(function Cell(p: CellProps) {
  return (
    <button
      ref={(el) => p.register(p.index, el)}
      type="button"
      role="gridcell"
      className="wpk-cell"
      aria-label={p.name}
      aria-selected={p.picked}
      aria-disabled={p.off || undefined}
      tabIndex={p.tabbable ? 0 : -1}
      data-picked={p.picked && p.mode === 'adjacent' ? 'true' : undefined}
      data-dim={p.dim ? 'true' : undefined}
      data-hidden={p.hidden ? 'true' : undefined}
      style={{ width: p.pitch, height: p.pitch, fontSize: p.pitch * (p.mode === 'line' ? 0.56 : 0.42) }}
      onFocus={() => p.onFocusCell(p.index)}
      // Touches and mice are read by the pool itself; this is the way in for keyboards and screen readers.
      onClick={(e) => {
        if (e.detail === 0) p.onActivate(p.index);
      }}
    >
      <span className={p.hop >= 0 ? 'wpk-hop' : undefined} style={p.hop >= 0 ? { animationDelay: `${p.hop}ms`, display: 'block' } : { display: 'block' }} aria-hidden="true">
        {showLetter(p.letter)}
      </span>
      {p.flag && <FlagGlyph size={Math.max(12, p.pitch * 0.34)} className="wpk-flag" />}
    </button>
  );
});

interface Gesture {
  pointer: number;
  rect: { left: number; top: number };
  pitch: number;
  start: number;
  /** the path that was on the grid when the finger landed */
  base: number[];
  /** the swipe has reached a second cell */
  moved: boolean;
  dir: number | undefined;
  x: number;
  y: number;
}

/** A square of letters to swipe through (any neighbour, or straight lines), or to tap one by one. */
export function TraceGrid({
  size, cells, mode, onCommit, highlights, dimmed, disabled, minCells: minCellsProp, onPathChange, pathTone = 'neutral', concealed,
  confirmLabel, label = copy.trace.grid, preview = true,
}: TraceGridProps) {
  const still = useReducedMotion();
  const { confirmTrace } = useWordPrefs();
  const minCells = minCellsProp ?? (mode === 'line' ? 2 : 3);
  const off = Boolean(disabled || concealed);
  const meId = useSession().me?.id ?? null;
  const rounds = useDoc<{ traceRounds?: number }>(META, meId).data?.traceRounds ?? 0;

  const box = useRef<HTMLDivElement>(null);
  const pool = useRef<HTMLDivElement>(null);
  const width = Math.min(MAX_WIDTH, useWidth(box, 328));
  const pitch = Math.floor(width / size);
  const geo = useMemo(() => ({ size, pitch }), [size, pitch]);
  const edge = pitch * size;

  const [path, setPathState] = useState<number[]>([]);
  const [swiping, setSwiping] = useState(false);
  const [flash, setFlash] = useState<{ id: number; path: number[]; outcome: TraceOutcome | 'none' } | null>(null);
  const [focus, setFocus] = useState(0);
  const [heard, setHeard] = useState('');
  const pathRef = useRef(path);
  const gesture = useRef<Gesture | null>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const latest = useRef({ onCommit, onPathChange, cells });
  useEffect(() => {
    latest.current = { onCommit, onPathChange, cells };
  });

  const setPath = useCallback((next: number[]) => {
    const before = pathRef.current;
    if (next === before || (next.length === 0 && before.length === 0)) return;
    pathRef.current = next;
    setPathState(next);
    if (next.length > 0) {
      setHeard(next.map((c) => showLetter(latest.current.cells[c] ?? '')).join(', '));
      if (next.length !== before.length || next[next.length - 1] !== before[before.length - 1]) wordFx.traceStep(next.length - 1);
    }
    latest.current.onPathChange?.(next);
  }, []);

  const commit = useCallback(
    (done: number[]) => {
      gesture.current = null;
      setSwiping(false);
      const word = pathLetters(latest.current.cells, done).toUpperCase();
      const outcome = latest.current.onCommit(done) ?? 'none';
      setPath([]);
      setFlash((f) => ({ id: (f?.id ?? 0) + 1, path: done, outcome }));
      setHeard(outcome === 'none' ? word : `${word}, ${copy.trace.outcome[outcome]}`);
      const me = session.get().me;
      const seen = me ? (db.get<{ traceRounds?: number }>(META, me.id)?.data.traceRounds ?? 0) : TIP_ROUNDS;
      if (me && seen < TIP_ROUNDS) {
        db.inc(META, me.id, 'traceRounds', 1).catch((error: unknown) => console.warn('word-play-kit: trace count not saved', error));
      }
    },
    [setPath],
  );

  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(null), still ? 120 : FLASH_MS[flash.outcome]);
    return () => clearTimeout(timer);
  }, [flash, still]);

  // Switching off mid-trace drops the path; nothing is ever committed for the player.
  useEffect(() => {
    if (!off) return;
    gesture.current = null;
    setSwiping(false);
    setPath([]);
  }, [off, setPath]);

  // A new board (or a changed one) starts clean.
  const board = cells.join('|');
  const boardRef = useRef(board);
  useEffect(() => {
    if (boardRef.current === board) return;
    boardRef.current = board;
    gesture.current = null;
    setSwiping(false);
    setPath([]);
    setFlash(null);
  }, [board, setPath]);

  const tap = useCallback(
    (base: readonly number[], cell: number) => {
      const step = tapStep(size, mode, minCells, base, cell);
      if (step.commit) commit(step.commit);
      else if (step.bump) {
        wordFx.reject('bump');
        // The zero-width space makes a repeated message count as new.
        const line = mode === 'line' ? copy.trace.notStraight : copy.trace.notBeside;
        setHeard((h) => (h === line ? `${line}\u200b` : line));
      } else {
        setPath(step.path);
        if (step.path.length === 0) setHeard(copy.trace.cleared);
        else if (mode === 'line') setHeard(copy.trace.startSet(showLetter(latest.current.cells[cell] ?? '')));
      }
    },
    [size, mode, minCells, commit, setPath],
  );

  const activate = useCallback(
    (cell: number) => {
      if (off || gesture.current) return;
      setFlash(null);
      tap(pathRef.current, cell);
    },
    [off, tap],
  );

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (off || gesture.current || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const scale = rect.width / size;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const start = cellAtPoint(size, scale, x, y);
    if (start === null) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setFlash(null);
    const base = pathRef.current;
    gesture.current = { pointer: e.pointerId, rect: { left: rect.left, top: rect.top }, pitch: scale, start, base, moved: false, dir: undefined, x, y };
    setSwiping(true);
    if (base.length === 0) setPath([start]);
  };

  const sample = (g: Gesture, x: number, y: number) => {
    const current = pathRef.current;
    if (mode === 'line') {
      const dx = x / g.pitch - ((g.start % size) + 0.5);
      const dy = y / g.pitch - (Math.floor(g.start / size) + 0.5);
      const snapped = snapLine(size, g.start, dx, dy, g.dir);
      if (!g.moved && snapped.path.length < 2) return;
      g.moved = true;
      g.dir = snapped.dir ?? undefined;
      if (snapped.path.join() !== current.join()) setPath(snapped.path);
      return;
    }
    const cell = cellAtPoint(size, g.pitch, x, y, ENTER_RADIUS * g.pitch);
    if (cell === null) return;
    // Starting on the last stone of a tapped path carries that path on; anywhere else begins again.
    const from = g.moved || current[current.length - 1] === g.start ? current : [g.start];
    const next = extendPath(size, from, cell);
    if (next === from) return;
    g.moved = true;
    setPath(next);
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (!g || g.pointer !== e.pointerId) return;
    const events = e.nativeEvent.getCoalescedEvents?.() ?? [];
    for (const point of events.length ? events : [e.nativeEvent]) {
      const x = point.clientX - g.rect.left;
      const y = point.clientY - g.rect.top;
      const steps = Math.max(1, Math.ceil(Math.hypot(x - g.x, y - g.y) / (SAMPLE * g.pitch)));
      const from = { x: g.x, y: g.y };
      for (let i = 1; i <= steps; i++) sample(g, from.x + ((x - from.x) * i) / steps, from.y + ((y - from.y) * i) / steps);
      g.x = x;
      g.y = y;
    }
  };

  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (!g || g.pointer !== e.pointerId) return;
    gesture.current = null;
    setSwiping(false);
    if (!g.moved) {
      if (g.base.length === 0) {
        // The first tap: the stone already lit up on touch.
        if (mode === 'line') setHeard(copy.trace.startSet(showLetter(cells[g.start] ?? '')));
      } else tap(g.base, g.start);
      return;
    }
    const done = pathRef.current;
    if (done.length < minCells) setPath([]);
    else if (!confirmTrace) commit(done);
  };

  const cancel = (e: PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (!g || g.pointer !== e.pointerId) return;
    gesture.current = null;
    setSwiping(false);
    setPath(g.moved ? [] : g.base);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const row = Math.floor(focus / size);
    const col = focus % size;
    const to: Record<string, number> = {
      ArrowRight: col < size - 1 ? focus + 1 : focus,
      ArrowLeft: col > 0 ? focus - 1 : focus,
      ArrowDown: row < size - 1 ? focus + size : focus,
      ArrowUp: row > 0 ? focus - size : focus,
      Home: row * size,
      End: row * size + size - 1,
    };
    if (e.key === 'Escape' && pathRef.current.length > 0) {
      e.stopPropagation();
      setPath([]);
      setHeard(copy.trace.cleared);
    } else if (e.key in to) {
      e.preventDefault();
      buttons.current[to[e.key]]?.focus();
    }
  };

  const register = useCallback((i: number, el: HTMLButtonElement | null) => {
    buttons.current[i] = el;
  }, []);

  const shown = useMemo(
    () => (highlights ?? []).filter((h) => h.path.length > 0 && h.path.every((c) => c >= 0 && c < size * size)).slice(-MAX_HIGHLIGHTS),
    [highlights, size],
  );
  const styleOf = useOwnerStyle();
  const finders = useMemo(() => {
    const names = new Map<number, string>();
    for (const h of shown) if ((h.tone ?? 'found') === 'found') for (const c of h.path) names.set(c, styleOf(h.owner).name);
    return names;
  }, [shown, styleOf]);

  const ends = new Map<number, number>();
  const badges = shown
    .filter((h) => (h.tone ?? 'found') === 'found')
    .map((h) => {
      const end = h.path[h.path.length - 1];
      const nth = ends.get(end) ?? 0;
      ends.set(end, nth + 1);
      return { h, nth };
    });

  const hopStep = flash?.outcome === 'ok' && !still ? Math.min(40, 160 / flash.path.length) : null;
  const hopOf = (i: number) => {
    const at = hopStep === null ? -1 : flash!.path.indexOf(i);
    return at < 0 ? -1 : Math.round(at * hopStep!);
  };
  const cellName = (i: number) => {
    const parts: string[] = [copy.trace.cell(Math.floor(i / size) + 1, (i % size) + 1, concealed ? '' : showLetter(cells[i] ?? ''))];
    const at = path.indexOf(i);
    if (at >= 0) parts.push(copy.trace.inPath(at + 1, path.length));
    if (dimmed?.includes(i)) parts.push(copy.trace.spent);
    const finder = finders.get(i);
    if (finder) parts.push(copy.trace.foundBy(finder));
    return parts.join(', ');
  };

  const ropeWidth = pitch * (mode === 'line' ? 0.78 : 0.46);
  const ropeColor =
    pathTone === 'good'
      ? 'color-mix(in srgb, var(--oh-good) 45%, transparent)'
      : pathTone === 'repeat'
        ? 'color-mix(in srgb, var(--oh-ink-3) 45%, transparent)'
        : 'color-mix(in srgb, var(--oh-primary) 35%, transparent)';
  const FLASH_COLOR = {
    ok: 'color-mix(in srgb, var(--oh-good) 60%, transparent)',
    repeat: 'color-mix(in srgb, var(--oh-ink-3) 55%, transparent)',
    bad: 'color-mix(in srgb, var(--oh-bad) 55%, transparent)',
    none: ropeColor,
  } as const;

  const word = pathLetters(cells, path).toUpperCase();
  const choosing = path.length > 0 && !swiping;
  const tip = !off && rounds < TIP_ROUNDS ? (mode === 'line' ? copy.trace.tipLine : copy.trace.tipAdjacent) : '';

  return (
    <div ref={box} className="wpk-trace" data-still={still ? 'true' : undefined}>
      <div
        ref={pool}
        role="grid"
        aria-label={label}
        aria-disabled={off || undefined}
        className="wpk-pool"
        data-off={disabled ? 'true' : undefined}
        data-concealed={concealed ? 'true' : undefined}
        style={{ width: edge, height: edge, touchAction: off ? 'auto' : undefined }}
        onMouseDown={(e) => e.preventDefault()}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={cancel}
        onLostPointerCapture={cancel}
        onKeyDown={onKeyDown}
      >
        {mode === 'line' ? (
          <div className="wpk-sand" />
        ) : (
          cells.map((_, i) => <Stone key={i} index={i} geo={geo} picked={path.includes(i)} dim={Boolean(dimmed?.includes(i))} hop={hopOf(i)} />)
        )}
        {shown.length > 0 && <Highlights items={shown} geo={geo} mode={mode} />}
        <svg className="wpk-ropes" width={edge} height={edge} viewBox={`0 0 ${edge} ${edge}`} aria-hidden="true">
          {flash && (
            <path key={flash.id} d={ropePath(geo, flash.path)} className={`wpk-rope wpk-flash-${flash.outcome}`} stroke={FLASH_COLOR[flash.outcome]} strokeWidth={ropeWidth} data-outcome={flash.outcome} />
          )}
          {path.length > 0 && <path d={ropePath(geo, path)} className="wpk-rope" stroke={ropeColor} strokeWidth={ropeWidth} />}
        </svg>
        <div className="wpk-cells">
          {Array.from({ length: size }, (_, r) => (
            <div key={r} role="row" className="wpk-cellrow">
              {cells.slice(r * size, r * size + size).map((ch, c) => {
                const i = r * size + c;
                return (
                  <Cell
                    key={i}
                    index={i}
                    letter={ch}
                    pitch={pitch}
                    mode={mode}
                    name={cellName(i)}
                    picked={path.includes(i)}
                    dim={Boolean(dimmed?.includes(i))}
                    hidden={Boolean(concealed)}
                    flag={mode === 'line' && choosing && path[0] === i}
                    hop={hopOf(i)}
                    tabbable={focus === i}
                    off={off}
                    register={register}
                    onActivate={activate}
                    onFocusCell={setFocus}
                  />
                );
              })}
            </div>
          ))}
        </div>
        {badges.map(({ h, nth }) => (
          <span key={h.id ?? `${h.owner}:${h.path.join('-')}`} style={{ ...badgeSpot(geo, h.path, nth), pointerEvents: 'none', display: 'flex' }} aria-hidden="true">
            <OwnerBadge owner={h.owner} size="xs" />
          </span>
        ))}
      </div>
      {preview && (
        <div className="wpk-strip">
          {path.length === 0 ? (
            tip && <p className="text-center text-sm text-ink-2">{tip}</p>
          ) : (
            <>
              {choosing && (
                <Button
                  variant="ghost"
                  onClick={() => {
                    setPath([]);
                    setHeard(copy.trace.cleared);
                  }}
                >
                  {copy.trace.clear}
                </Button>
              )}
              <span className="wpk-strip__word" aria-hidden="true" style={{ fontSize: Math.max(14, Math.min(27, (choosing ? 130 : 300) / (word.length * 0.84))) }}>{word}</span>
              {choosing && (mode === 'adjacent' || path.length > 1) && (
                <Button disabled={path.length < minCells} onClick={() => commit(path)}>
                  {confirmLabel?.(word.toLowerCase()) ?? copy.trace.commit}
                </Button>
              )}
              {choosing && mode === 'line' && path.length === 1 && <span aria-hidden="true" style={{ width: 72 }} />}
            </>
          )}
        </div>
      )}
      <p className="sr-only" aria-live="polite">{heard}</p>
    </div>
  );
}
