// The board: sizing, layers, buttons and keyboard (spec 4.5 to 4.8). It draws what it is given and knows no rules.
import {
  memo, useCallback, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type MouseEvent, type ReactElement,
} from 'react';
import { cx } from '@/core/ui';
import { useReducedMotion } from '@/core/fx';
import { registerBoard } from './connect';
import { controllerOf, type AnimatorController, type BoardHost, type Scene } from './controller';
import { BOARD_LABEL, cellLabel, describeTokens, withSuffixes } from './copy';
import { DEFAULT_WIDTH_PX, cellAt, cellOf, cellTowards, flipPoint, hitBox, sameGeometry } from './geometry';
import { Ground, isWell } from './Ground';
import { DEFAULT_TONES, LookContext, useBoardLook, type BoardLookContext } from './look-context';
import { FOCUS_INNER, boardTheme, pieceStyle } from './looks';
import { GhostRing, HIDDEN_WHILE_HELD, MARK_ORDER, MarkLayer, StrokeLine, type PlacedMark } from './Marks';
import { fadeIn, start } from './motion';
import { placesOf, type Place } from './places';
import { DRAG_MIN_CELL_PX, GLIDE_HOME_MS, LOUPE_MAX_CELL_PX, usePress, type DragView } from './riders/press';
import { Loupe } from './riders/Loupe';
import { FADE_MS, lookKey, sameTokens } from './scene';
import { markSpot } from './riders/points';
import { ExtraLayer, KitArt, TokenLayer, defaultPiece, isKnownKind } from './Tokens';
import type { BoardProps, Cell, CellId, Geometry, MarkKind, Token, Tone } from './types';
import { warn } from './warn';

const SIMPLE_UNDER_PX = 30;
const COORD_MIN_PX = 9;
const LIFT_PX = 44;
const DRAG_SCALE = 1.35;
const ARROW: Record<string, 'up' | 'down' | 'left' | 'right'> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
const NO_CELLS: readonly CellId[] = [];
const NO_TOKENS: readonly Token[] = [];
const NO_SCENE = (): Scene | null => null;
const NO_SUBSCRIPTION = () => () => {};

/** The previous value for as long as the new one says the same thing. */
function useSteady<T>(value: T, same: (a: T, b: T) => boolean): T {
  const [kept, keep] = useState(value);
  if (kept === value) return kept;
  if (same(kept, value)) return kept;
  keep(value); // adjusting state while rendering: React renders again at once with the new value
  return value;
}

/** Width of an element in CSS px; 328 until it has been measured. */
export function useWidth(ref: { current: HTMLElement | null }): number {
  const [width, setWidth] = useState(DEFAULT_WIDTH_PX);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = (): void => {
      const w = el.clientWidth;
      if (w > 0) setWidth(w);
    };
    measure();
    if (typeof ResizeObserver !== 'function') return;
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, [ref]);
  return width;
}

export const boardBox = (width: number, height: number, reserve: number): CSSProperties => ({
  width: '100%',
  aspectRatio: `${width} / ${height}`,
  maxWidth: `calc((var(--table-view-h, 100dvh) - ${reserve}px) * ${width / height})`,
  marginInline: 'auto',
  WebkitTouchCallout: 'none',
  ['--tb-focus-inner' as string]: FOCUS_INNER,
});
export const BOX_CLASS = 'relative block rounded-[10px] shadow-card select-none [-webkit-tap-highlight-color:transparent]';
export const HIT_CLASS =
  'absolute m-0 min-h-0 min-w-0 cursor-pointer border-0 bg-transparent p-0 focus-visible:z-10 focus-visible:outline-offset-[-3px] focus-visible:shadow-[inset_0_0_0_5px_var(--tb-focus-inner)]';

export function Board(p: BoardProps): ReactElement {
  const g = useSteady(p.geometry, sameGeometry);
  const flip = p.flip ?? false;
  const mine = useBoardLook();
  const theme = p.look?.theme !== undefined ? boardTheme(p.look.theme) : mine.theme;
  const style = p.look?.style !== undefined ? pieceStyle(p.look.style) : mine.style;
  const [tone0, tone1] = p.tones ?? DEFAULT_TONES;
  const reduced = useReducedMotion();
  const fallback = defaultPiece(g, p.piece);

  const root = useRef<HTMLDivElement>(null);
  const pieces = useRef<SVGSVGElement>(null);
  const width = useWidth(root);
  const scale = (100 * width) / g.width;
  const pieceR = g.cells[0]?.r ?? 42;
  const simple = (scale * pieceR) / 42 < SIMPLE_UNDER_PX;
  const look = useMemo((): BoardLookContext => ({ theme, style, tones: [tone0, tone1], simple }), [theme, style, tone0, tone1, simple]);

  const valid = useMemo(() => checkTokens(g, p.tokens), [g, p.tokens]);
  const tokens = useSteady(valid, sameTokens);

  // ---- the animator ----
  const [linked, setLinked] = useState<AnimatorController | null>(null);
  const controller = controllerOf(p.anim) ?? linked;
  const scene = useSyncExternalStore(controller?.subscribe ?? NO_SUBSCRIPTION, controller?.getScene ?? NO_SCENE, NO_SCENE);
  const latest = useRef({ tokens, g, flip, fallback });
  const [host] = useState((): BoardHost => ({
    tokens: () => latest.current.tokens,
    geometry: () => latest.current.g,
    flip: () => latest.current.flip,
    defaultKind: () => latest.current.fallback,
  }));
  useLayoutEffect(() => {
    const before = latest.current;
    latest.current = { tokens, g, flip, fallback };
    if (before.g !== g || before.flip !== flip) controller?.release();
    else if (before.tokens !== tokens) controller?.tokensChanged();
  }, [controller, tokens, g, flip, fallback]);
  useLayoutEffect(() => controller?.connect(host), [controller, host]);
  useLayoutEffect(() => (root.current ? registerBoard(root.current, setLinked) : undefined), []);

  const current = scene?.tokens;
  const flying = scene?.flying;
  const drawn = useMemo(() => current?.filter((t) => cellOf(g, t.cell)) ?? tokens, [current, tokens, g]);
  const places = useMemo(() => placesOf(g, drawn, flip, flying), [g, drawn, flip, flying]);
  useFadeIns(pieces, drawn, g, flip, fallback, scene?.running ?? false);

  // ---- input ----
  const { onCell, onDrag, canDrag } = p;
  const interactive = Boolean(onCell || onDrag);
  const draggable = Boolean(onDrag && canDrag) && scale >= DRAG_MIN_CELL_PX && g.cells.some((c) => canDrag?.(c.id));
  const useLens = Boolean(p.loupe && onCell) && scale < LOUPE_MAX_CELL_PX;
  const locate = useCallback((clientX: number, clientY: number) => {
    const r = root.current?.getBoundingClientRect();
    if (!r || !r.width) return { cell: null, x: 0, y: 0, outside: Infinity };
    const x = clientX - r.left;
    const y = clientY - r.top;
    const outside = Math.max(0, -x, -y, x - r.width, y - r.height);
    return { cell: outside > 0 ? null : cellAt(g, (x / r.width) * g.width, (y / r.height) * g.height, flip), x, y, outside };
  }, [g, flip]);
  const press = usePress({
    locate, dragFrom: (c) => draggable && Boolean(canDrag?.(c)), onDragStart: p.onDragStart, onDrag, loupe: useLens, onCell, ownsTouch: draggable || useLens,
  });
  const { drag, lens } = press;
  const [roving, setRoving] = useState<CellId | null>(null);
  const tabStop = roving !== null && cellOf(g, roving) ? roving : (g.cells[flip ? g.cells.length - 1 : 0]?.id ?? 0);

  const onClick = (e: MouseEvent<HTMLElement>): void => {
    const button = (e.target as Element).closest?.('button[data-tb-cell]');
    const own = button instanceof HTMLElement ? Number(button.dataset.tbCell) : null;
    if (e.detail === 0) {
      if (own !== null) onCell?.(own);
      return;
    }
    if (press.swallowClick()) return;
    const { cell } = locate(e.clientX, e.clientY);
    if (cell !== null) onCell?.(cell);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLElement>): void => {
    const dir = ARROW[e.key];
    const button = (e.target as Element).closest?.('button[data-tb-cell]');
    if (!dir || !(button instanceof HTMLElement)) return;
    e.preventDefault();
    const next = cellTowards(g, Number(button.dataset.tbCell), dir, flip);
    if (next === null) return;
    setRoving(next);
    root.current?.querySelector<HTMLElement>(`button[data-tb-cell="${next}"]`)?.focus();
  };

  // ---- marks ----
  // Only what the marks need of the scene, so that a passing frame does not rebuild them and every button.
  const held = scene !== null;
  const flash = scene?.flash.length ? scene.flash : NO_CELLS;
  const dragOver = drag?.over ?? null;
  const stacked = useMemo(() => g.cells.some((c) => c.shape === 'triangle'), [g]) ? drawn : NO_TOKENS;
  const placed = useMemo((): PlacedMark[] => {
    const seen = new Set<string>();
    const out: PlacedMark[] = [];
    const heights = new Map<CellId, number>();
    for (const t of stacked) if (t.stack !== undefined) heights.set(t.cell, (heights.get(t.cell) ?? 0) + 1);
    const add = (kind: MarkKind, id: CellId, side?: 0 | 1, token?: Partial<Token>): void => {
      const cell = cellOf(g, id);
      if (!cell) return warn(`a "${kind}" mark is on cell ${id}, which this board does not have`);
      if (seen.has(`${id}-${kind}`)) return;
      seen.add(`${id}-${kind}`);
      let ghost;
      if (kind === 'ghost') {
        const owner = token?.side ?? side;
        if (owner === undefined) warn('a ghost mark needs a side; drawing it for seat 0');
        const full: Token = { id: `tb-ghost-${id}`, cell: id, side: owner ?? 0, ...token };
        const custom = full.kind !== undefined && !isKnownKind(full.kind) ? p.renderToken?.(full, (scale * cell.r) / 42) : undefined;
        const tone: Tone = full.side === 'neutral' ? 'dark' : [tone0, tone1][full.side] as Tone;
        ghost = (
          <>
            <g opacity={0.45} transform={`scale(${cell.r / 42})`}>{custom ?? <KitArt token={full} fallback={fallback === 'pebbles' ? 'disc' : fallback} />}</g>
            <GhostRing cell={cell} well={isWell(g, cell)} ink={style[tone]} />
          </>
        );
      }
      out.push({ kind, cell, side, ghost, ...(cell.shape === 'triangle' ? { shift: markSpot(kind, cell, heights.get(id) ?? 0, flipPoint(g, cell.x, cell.y, flip)[1] > g.height / 2) } : {}) });
    };
    for (const m of p.marks ?? []) if (!held || !HIDDEN_WHILE_HELD.includes(m.kind)) add(m.kind, m.cell, m.side, m.token);
    for (const id of flash) add('last-to', id);
    if (dragOver !== null) add('selected', dragOver);
    return out.sort((a, b) => MARK_ORDER.indexOf(a.kind) - MARK_ORDER.indexOf(b.kind));
  }, [g, flip, stacked, p.marks, p.renderToken, held, flash, dragOver, scale, fallback, style, tone0, tone1]);

  const uid = useId().replace(/\W/g, '');
  const layerIds = [`tb${uid}-low`, `tb${uid}-high`] as const;
  const markProps = { g, flip, theme, still: reduced };
  const viewBox = `0 0 ${g.width} ${g.height}`;
  const dragged = drag ? places.findLast((p) => p.token.cell === drag.from) : undefined;

  return (
    <LookContext value={look}>
      <div
        ref={root}
        data-tb-board=""
        role={interactive ? 'group' : 'img'}
        aria-label={p.label ?? BOARD_LABEL}
        className={cx(BOX_CLASS, interactive && (draggable || useLens ? 'touch-none' : 'touch-manipulation'))}
        style={boardBox(g.width, g.height, p.reserve ?? 0)}
        {...(interactive ? { onClick, onKeyDown, ...press.handlers } : {})}
        onContextMenu={draggable || useLens ? (e) => e.preventDefault() : undefined}
      >
        <svg viewBox={viewBox} aria-hidden="true" className="absolute inset-0 block size-full overflow-hidden rounded-[10px]">
          <g id={layerIds[0]}>
            <Ground g={g} flip={flip} theme={theme} coords={Boolean(g.coords) && (25 * scale) / 100 >= COORD_MIN_PX} />
            {g.borders?.map((b, i) => (
              <Border key={i} g={g} flip={flip} points={b.points} ink={style[[tone0, tone1][b.side] as Tone]} />
            ))}
            {p.underlay}
            <MarkLayer {...markProps} layer="low" marks={placed} />
          </g>
        </svg>
        <svg ref={pieces} viewBox={viewBox} aria-hidden="true" className="pointer-events-none absolute inset-0 block size-full overflow-visible">
          <g id={layerIds[1]}>
            <TokenLayer
              g={g} flip={flip} places={places} motions={scene?.motions} pins={scene?.pins} lifted={scene?.lifted} theme={theme} scale={scale} fallback={fallback}
              rotateSide={p.rotateSide ?? null} dimToken={dragged?.token.id ?? null} render={p.renderToken}
            />
            {scene && <ExtraLayer extras={scene.extras} g={g} paws={false} />}
            <MarkLayer {...markProps} layer="high" marks={placed} />
            {p.strokes?.map((s, i) => <StrokeLine key={i} g={g} flip={flip} stroke={s} theme={theme} style={style} tones={look.tones} />)}
            {scene?.strokes.map((s) => <StrokeLine key={s.id} g={g} flip={flip} stroke={s} theme={theme} style={style} tones={look.tones} drawMs={s.drawMs} />)}
            {scene && <ExtraLayer extras={scene.extras} g={g} paws />}
          </g>
        </svg>
        {interactive && (
          <CellButtons
            g={g} flip={flip} tabStop={tabStop} onFocusCell={setRoving} marks={placed}
            tokens={scene && !scene.running ? drawn : tokens} tones={look.tones} fallback={fallback} describe={p.describeCell}
          />
        )}
        {drag && dragged && (
          <svg
            viewBox="-50 -50 100 100" aria-hidden="true" data-tb-dragged="" className="pointer-events-none absolute z-20 block overflow-visible"
            style={dragStyle(drag, dragged, scale, reduced)}
          >
            {p.renderToken?.(dragged.token, scale) ?? <KitArt token={dragged.token} fallback={fallback} />}
          </svg>
        )}
        {p.overlay !== undefined && p.overlay !== null && <div className="pointer-events-none absolute inset-0">{p.overlay}</div>}
        {lens && (
          <Loupe lens={lens} unitsPerPx={g.width / width} layers={layerIds}>
            {lens.over !== null && <MarkLayer {...markProps} layer="low" marks={[{ kind: 'selected', cell: cellOf(g, lens.over) as Cell }]} />}
          </Loupe>
        )}
      </div>
    </LookContext>
  );
}

function dragStyle(drag: DragView, from: Place, scale: number, reduced: boolean): CSSProperties {
  const size = (scale * from.cell.r) / 42;
  const [x, y, s] = drag.home ? [(from.x * scale) / 100, (from.y * scale) / 100, 1] : [drag.x, drag.y - LIFT_PX, DRAG_SCALE];
  return {
    width: size, height: size, left: 0, top: 0, transform: `translate(${x - size / 2}px, ${y - size / 2}px) scale(${s})`,
    ...(drag.home && !reduced ? { transition: `transform ${GLIDE_HOME_MS}ms ease-out` } : {}),
  };
}

function Border({ g, flip, points, ink }: { g: Geometry; flip: boolean; points: [number, number][]; ink: { body: string; edge: string } }): ReactElement {
  const d = `M${points.map(([x, y]) => flipPoint(g, x, y, flip).join(' ')).join('L')}`;
  return (
    <g fill="none" strokeLinejoin="round" strokeLinecap="round">
      <path d={d} stroke={ink.edge} strokeWidth={20} />
      <path d={d} stroke={ink.body} strokeWidth={13} />
    </g>
  );
}

/** Drops pieces the board cannot place: unknown cells and repeated ids. */
function checkTokens(g: Geometry, tokens: readonly Token[]): readonly Token[] {
  const seen = new Set<string>();
  const good = tokens.filter((t) => {
    if (!cellOf(g, t.cell)) {
      warn(`piece "${t.id}" is on cell ${t.cell}, which this board does not have`);
      return false;
    }
    if (seen.has(t.id)) {
      warn(`two pieces share the id "${t.id}"; only the first is drawn`);
      return false;
    }
    seen.add(t.id);
    return true;
  });
  return good.length === tokens.length ? tokens : good;
}

/** Pieces that appear without a run fade in. Nothing fades when the picture already looked like this. */
function useFadeIns(svg: { current: SVGSVGElement | null }, drawn: readonly Token[], g: Geometry, flip: boolean, kind: string, running: boolean): void {
  const before = useRef<{ keys: Set<string>; g: Geometry; flip: boolean } | null>(null);
  useLayoutEffect(() => {
    const old = before.current;
    before.current = { keys: new Set(drawn.map((t) => lookKey(t, kind))), g, flip };
    if (!old || old.g !== g || old.flip !== flip || running) return;
    const fresh = new Set(drawn.filter((t) => !old.keys.has(lookKey(t, kind))).map((t) => t.id));
    if (!fresh.size) return;
    for (const el of svg.current?.querySelectorAll('[data-tb-token]') ?? []) {
      if (fresh.has(el.getAttribute('data-tb-token') ?? '')) start(el.firstElementChild, fadeIn(FADE_MS));
    }
  }, [svg, drawn, g, flip, kind, running]);
}

const CellButtons = memo(function CellButtons({ g, flip, tabStop, onFocusCell, marks, tokens, tones, fallback, describe }: {
  g: Geometry; flip: boolean; tabStop: CellId; onFocusCell(id: CellId): void; marks: readonly PlacedMark[];
  tokens: readonly Token[]; tones: readonly [Tone, Tone]; fallback: string; describe?: (id: CellId) => string;
}): ReactElement {
  const on = new Map<CellId, Token[]>();
  for (const t of tokens) on.set(t.cell, [...(on.get(t.cell) ?? []), t]);
  const marked = new Map<CellId, MarkKind[]>();
  for (const m of marks) marked.set(m.cell.id, [...(marked.get(m.cell.id) ?? []), m.kind]);
  return (
    <>
      {g.cells.map((c) => {
        const [x, y] = flipPoint(g, c.x, c.y, flip);
        const [w, h] = hitBox(c);
        const kinds = marked.get(c.id) ?? [];
        return (
          <button
            key={c.id} type="button" data-tb-cell={c.id} tabIndex={c.id === tabStop ? 0 : -1} onFocus={() => onFocusCell(c.id)}
            aria-label={describe ? withSuffixes(describe(c.id), kinds) : cellLabel(c, describeTokens(on.get(c.id) ?? [], tones, fallback), kinds)}
            aria-pressed={kinds.includes('selected') || undefined}
            className={cx(HIT_CLASS, c.shape === 'square' ? 'rounded-[4px]' : 'rounded-[999px]')}
            style={{ left: `${((x - w / 2) / g.width) * 100}%`, top: `${((y - h / 2) / g.height) * 100}%`, width: `${(w / g.width) * 100}%`, height: `${(h / g.height) * 100}%` }}
          />
        );
      })}
    </>
  );
});
