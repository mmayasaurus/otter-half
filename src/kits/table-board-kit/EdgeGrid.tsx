// Dots and lines and the boxes they close (spec 4.9). Geometry lives in edges.ts; this file draws and listens.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactElement } from 'react';
import { sfx, useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { useComfort, type Seat } from '@/kits/table-core-kit';
import { BOX_CLASS, boardBox } from './Board';
import { EDGE_LABEL, boxLabel, edgeLabel, toneNames } from './copy';
import { EDGE_PAD, allEdges, edgeAt, edgeEnds, edgeMid, parseEdge, type Edge } from './edges';
import { cellTowards } from './geometry';
import { Ground } from './Ground';
import { DEFAULT_TONES, useBoardLook } from './look-context';
import { FOCUS_INNER, boardTheme, pieceStyle } from './looks';
import { start, type Motion } from './motion';
import { PawStamp } from './Paw';
import type { BoardTheme, EdgeGridProps, EdgeId, Geometry, PieceInk, PieceStyle, Tone } from './types';
import { warn } from './warn';

const LINE_MS = 180;
const BOX_MS = 240;
const BOX_AFTER_MS = 100;
const REDUCED_MS = 150;
const ARROW: Record<string, 'up' | 'down' | 'left' | 'right'> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };

type Owner = Seat | 'neutral';

interface Shown {
  key: string;
  edges: Record<EdgeId, Owner>;
  boxes: readonly (Seat | null)[];
  /** Lines added by the newest change, and whether each is drawn from its far end. */
  freshEdges: ReadonlyMap<EdgeId, boolean>;
  freshBoxes: readonly number[];
  /** Counts changes; the first render is 0. */
  n: number;
  /** The newest line, so the next one can start from its nearer end. */
  tip: EdgeId | null;
}

const contentKey = (edges: Record<EdgeId, Owner>, boxes: readonly (Seat | null)[]): string =>
  `${Object.keys(edges).sort().map((id) => `${id}=${edges[id]}`).join(' ')}|${boxes.map((b) => b ?? '-').join('')}`;

/** What changed between two positions, and from which end each new line grows. */
export function nextShown(old: Shown, rows: number, cols: number, edges: Record<EdgeId, Owner>, boxes: readonly (Seat | null)[], key: string): Shown {
  const added = Object.keys(edges).filter((id) => old.edges[id] === undefined && parseEdge(rows, cols, id));
  const freshEdges = new Map<EdgeId, boolean>();
  let { tip } = old;
  for (const id of added) {
    const e = parseEdge(rows, cols, id) as Edge;
    const before = tip === null ? null : parseEdge(rows, cols, tip);
    const [x1, y1, x2, y2] = edgeEnds(e);
    const [px, py] = before ? edgeMid(before) : [x1, y1];
    freshEdges.set(id, Math.hypot(x2 - px, y2 - py) < Math.hypot(x1 - px, y1 - py));
    tip = id;
  }
  const freshBoxes = boxes.flatMap((b, i) => (b !== null && b !== undefined && (old.boxes[i] ?? null) === null ? [i] : []));
  return { key, edges, boxes, freshEdges, freshBoxes, n: old.n + 1, tip };
}

export function EdgeGrid(p: EdgeGridProps): ReactElement {
  const { rows, cols } = p;
  const mine = useBoardLook();
  const [comfort] = useComfort();
  const theme = p.look?.theme !== undefined ? boardTheme(p.look.theme) : mine.theme;
  const style = p.look?.style !== undefined ? pieceStyle(p.look.style) : mine.style;
  const tones = p.tones ?? DEFAULT_TONES;
  const names = p.names ?? toneNames(tones);
  const speed = p.speed ?? comfort.speed;
  const reduced = useReducedMotion();
  const width = 100 * cols + 2 * EDGE_PAD;
  const height = 100 * rows + 2 * EDGE_PAD;

  const key = contentKey(p.edges, p.boxes);
  const [kept, keep] = useState<Shown>(() => ({
    key, edges: p.edges, boxes: p.boxes, freshEdges: new Map(), freshBoxes: [], n: 0, tip: p.last?.[p.last.length - 1] ?? null,
  }));
  let shown = kept;
  if (kept.key !== key) {
    shown = nextShown(kept, rows, cols, p.edges, p.boxes, key);
    keep(shown);
  }
  useSettling(shown, speed, reduced, p.onSettled);

  const ids = useMemo(() => allEdges(rows, cols), [rows, cols]);
  const ground = useMemo((): Geometry => ({ kind: 'graph', width, height, cells: [], neighbours: () => [] }), [width, height]);
  const ring = useMemo((): Geometry => ({
    ...ground, cells: ids.map((id, i) => { const [x, y] = edgeMid(parseEdge(rows, cols, id) as Edge); return { id: i, x, y, r: 35, shape: 'circle', label: id }; }),
  }), [ground, ids, rows, cols]);

  const root = useRef<HTMLDivElement>(null);
  const [roving, setRoving] = useState<EdgeId | null>(null);
  const [focused, setFocused] = useState<EdgeId | null>(null);
  const tabStop = roving !== null && ids.includes(roving) ? roving : ids[0];

  const onClick = (e: MouseEvent<HTMLElement>): void => {
    const button = (e.target as Element).closest?.('button[data-tb-edge]');
    if (e.detail === 0) {
      if (button instanceof HTMLElement && button.dataset.tbEdge) p.onEdge?.(button.dataset.tbEdge);
      return;
    }
    const r = root.current?.getBoundingClientRect();
    if (!r?.width) return;
    const id = edgeAt(rows, cols, ((e.clientX - r.left) / r.width) * width, ((e.clientY - r.top) / r.height) * height);
    if (id !== null) p.onEdge?.(id);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLElement>): void => {
    const dir = ARROW[e.key];
    const button = (e.target as Element).closest?.('button[data-tb-edge]');
    if (!dir || !(button instanceof HTMLElement)) return;
    e.preventDefault();
    const next = cellTowards(ring, ids.indexOf(button.dataset.tbEdge ?? ''), dir);
    if (next === null) return;
    root.current?.querySelector<HTMLElement>(`button[data-tb-edge="${ids[next]}"]`)?.focus();
  };

  const known = (id: EdgeId): Edge | null => {
    const e = parseEdge(rows, cols, id);
    if (!e) warn(`EdgeGrid: "${id}" is not a line of a ${rows} by ${cols} grid`);
    return e;
  };
  const drawnIds = Object.keys(shown.edges).filter((id) => known(id));
  const last = (p.last ?? []).map(known).filter((e) => e !== null);
  const ghost = p.ghost ? known(p.ghost) : null;
  const focusEdge = focused ? parseEdge(rows, cols, focused) : null;
  const interactive = Boolean(p.onEdge);
  const factor = speed === 'off' ? 0 : 1 / speed;

  return (
    <div
      ref={root} data-tb-edges="" role={interactive ? 'group' : 'img'} aria-label={p.label ?? EDGE_LABEL}
      className={cx(BOX_CLASS, 'touch-manipulation')} style={boardBox(width, height, p.reserve ?? 0)}
      {...(interactive ? { onClick, onKeyDown } : {})}
    >
      <svg viewBox={`0 0 ${width} ${height}`} aria-hidden="true" className="absolute inset-0 block size-full overflow-hidden rounded-[10px]">
        <Ground g={ground} flip={false} theme={theme} coords={false} />
        {shown.boxes.map((owner, i) => (owner === null || owner === undefined ? null : (
          <Pool
            key={i} box={i} cols={cols} tone={tones[owner]} ink={style[tones[owner]]}
            motion={factor && shown.freshBoxes.includes(i) ? (reduced ? fade(REDUCED_MS * factor) : fill(BOX_MS * factor, BOX_AFTER_MS * factor)) : null} n={shown.n}
          />
        )))}
        <g stroke={theme.line} strokeWidth={6} strokeLinecap="round" strokeDasharray="0.1 14.2" opacity={0.42}>
          {ids.filter((id) => shown.edges[id] === undefined).map((id) => {
            const [x1, y1, x2, y2] = edgeEnds(parseEdge(rows, cols, id) as Edge);
            return <line key={id} x1={x1} y1={y1} x2={x2} y2={y2} />;
          })}
        </g>
        {focusEdge && <Bar edge={focusEdge}><path d="M0 0H100" stroke="var(--oh-focus)" strokeWidth={38} /><path d="M0 0H100" stroke={FOCUS_INNER} strokeWidth={30} /></Bar>}
        {last.map((e) => <Bar key={e.id} edge={e}><path d="M0 0H100" stroke={theme.ground} strokeWidth={34} /><path d="M0 0H100" stroke={theme.mark} strokeWidth={27} /></Bar>)}
        {drawnIds.map((id) => {
          const fresh = shown.freshEdges.get(id);
          const motion = factor && fresh !== undefined ? (reduced ? fade(REDUCED_MS * factor) : grow(LINE_MS * factor)) : null;
          return (
            <Bar key={id} edge={parseEdge(rows, cols, id) as Edge} reverse={fresh ?? false} motion={motion} n={shown.n} owner={shown.edges[id]}>
              <Line owner={shown.edges[id] as Owner} theme={theme} style={style} tones={tones} />
            </Bar>
          );
        })}
        {ghost && (
          <g data-tb-ghost-edge={ghost.id}>
            <Bar edge={ghost}><g opacity={0.45}><Line owner={p.ghostSide ?? 0} theme={theme} style={style} tones={tones} /></g></Bar>
            <Bar edge={ghost}>
              <path d="M8 -11H92M8 11H92" stroke={theme.mark} strokeWidth={3.5} strokeDasharray="9 8" />
            </Bar>
          </g>
        )}
        <g fill={theme.line} stroke={theme.ground} strokeWidth={3}>
          {Array.from({ length: (rows + 1) * (cols + 1) }, (_, i) => (
            <circle key={i} cx={EDGE_PAD + 100 * (i % (cols + 1))} cy={EDGE_PAD + 100 * Math.floor(i / (cols + 1))} r={10} />
          ))}
        </g>
      </svg>
      {interactive && shown.boxes.map((owner, i) => (owner === null || owner === undefined ? null : (
        <span
          key={i} role="img" aria-label={boxLabel(cols, i, owner, names)} className="pointer-events-none absolute"
          style={rect(EDGE_PAD + 100 * (i % cols), EDGE_PAD + 100 * Math.floor(i / cols), 100, 100, width, height)}
        />
      )))}
      {interactive && ids.map((id) => {
        const e = parseEdge(rows, cols, id) as Edge;
        const hit = diamond(e, width, height);
        return (
          <button
            key={id} type="button" data-tb-edge={id} tabIndex={id === tabStop ? 0 : -1}
            aria-label={edgeLabel(rows, cols, id, shown.edges[id], names, { last: p.last?.includes(id), ghost: p.ghost === id })}
            className={EDGE_HIT_CLASS} style={{ ...rect(hit.x, hit.y, hit.w, hit.h, width, height), clipPath: hit.clip }}
            onFocus={(ev) => { setRoving(id); setFocused(ev.currentTarget.matches(':focus-visible') ? id : null); }}
            onBlur={() => setFocused(null)}
          />
        );
      })}
    </div>
  );
}

/** No outline of its own: the clip-path would cut it to crumbs, and the ring around the line shows the focus. */
const EDGE_HIT_CLASS = 'absolute m-0 min-h-0 min-w-0 cursor-pointer border-0 bg-transparent p-0 outline-none focus-visible:z-10 focus-visible:outline-none';

const pct = (n: number): string => `${Math.round(n * 10000) / 100}%`;
const rect = (x: number, y: number, w: number, h: number, W: number, H: number): { left: string; top: string; width: string; height: string } => (
  { left: pct(x / W), top: pct(y / H), width: pct(w / W), height: pct(h / H) });

/** The diamond around an edge's middle, cut off where the board ends so nothing sticks out and scrolls the page. */
export function diamond(e: Edge, W: number, H: number): { x: number; y: number; w: number; h: number; clip: string } {
  const [mx, my] = edgeMid(e);
  const up = Math.min(50, my);
  const down = Math.min(50, H - my);
  const left = Math.min(50, mx);
  const right = Math.min(50, W - mx);
  const w = left + right;
  const h = up + down;
  const pts: [number, number][] = [
    [-(50 - up), -up], [50 - up, -up], [right, -(50 - right)], [right, 50 - right],
    [50 - down, down], [-(50 - down), down], [-left, 50 - left], [-left, -(50 - left)],
  ];
  return { x: mx - left, y: my - up, w, h, clip: `polygon(${pts.map(([x, y]) => `${pct((x + left) / w)} ${pct((y + up) / h)}`).join(', ')})` };
}

const grow = (ms: number): Motion => ({ ms, easing: 'ease-out', frames: [{ transform: 'scale(0.02, 1)' }, { transform: 'scale(1, 1)' }] });
const fade = (ms: number): Motion => ({ ms, frames: [{ opacity: 0 }, { opacity: 1 }] });
/** Nothing until the line is on its way, then the pool fills from the middle. */
const fill = (ms: number, after: number): Motion => {
  const hold = after / (after + ms);
  return {
    ms: after + ms,
    frames: [
      { transform: 'scale(0.1)', opacity: 0, offset: 0 }, { transform: 'scale(0.1)', opacity: 0, offset: hold },
      { transform: 'scale(0.5)', opacity: 1, offset: hold + (1 - hold) * 0.4 }, { transform: 'scale(1.04)', opacity: 1, offset: hold + (1 - hold) * 0.8 },
      { transform: 'scale(1)', opacity: 1, offset: 1 },
    ],
  };
};

/** Plays a motion once per change `n`, before paint. */
function useMotion(motion: Motion | null, n: number): { current: SVGGElement | null } {
  const ref = useRef<SVGGElement>(null);
  const latest = useRef(motion);
  latest.current = motion;
  useLayoutEffect(() => start(ref.current, latest.current), [n]);
  return ref;
}

/** Places its children along an edge: x from 0 to 100, y across it. */
function Bar({ edge, reverse = false, motion = null, n = 0, owner, children }: {
  edge: Edge; reverse?: boolean; motion?: Motion | null; n?: number; owner?: Owner; children: ReactElement | ReactElement[];
}): ReactElement {
  const ref = useMotion(motion, n);
  const [x1, y1, x2, y2] = edgeEnds(edge);
  const turn = (edge.dir === 'h' ? 0 : 90) + (reverse ? 180 : 0);
  return (
    <g transform={`translate(${reverse ? x2 : x1} ${reverse ? y2 : y1}) rotate(${turn})`} fill="none" strokeLinecap="round" {...(owner !== undefined ? { 'data-tb-line': edge.id, 'data-tb-side': owner } : {})}>
      <g ref={ref}>{children}</g>
    </g>
  );
}

function Line({ owner, theme, style, tones }: { owner: Owner; theme: BoardTheme; style: PieceStyle; tones: readonly [Tone, Tone] }): ReactElement {
  if (owner === 'neutral') return <path d="M0 0H100" stroke={theme.line} strokeWidth={7} />;
  const ink = style[tones[owner]];
  return (
    <>
      <path d="M0 0H100" stroke={ink.edge} strokeWidth={18} />
      <path d="M0 0H100" stroke={ink.body} strokeWidth={13} />
      {tones[owner] === 'dark'
        ? <path d="M12 0H88" stroke={ink.edge} strokeWidth={3.5} />
        : <path d="M20 0H81" stroke={ink.edge} strokeWidth={7.5} strokeDasharray="0.1 20" />}
    </>
  );
}

function Pool({ box, cols, tone, ink, motion, n }: { box: number; cols: number; tone: Tone; ink: PieceInk; motion: Motion | null; n: number }): ReactElement {
  const ref = useMotion(motion, n);
  return (
    <g transform={`translate(${EDGE_PAD + 100 * (box % cols) + 50} ${EDGE_PAD + 100 * Math.floor(box / cols) + 50})`} data-tb-box={box}>
      <g ref={ref}>
        <path d="M-32 -42C-10 -45 12 -40 32 -42C41 -42 43 -34 42 -24C40 -6 44 10 42 30C42 40 36 43 26 42C8 40 -12 44 -30 42C-40 42 -43 36 -42 26C-40 8 -44 -10 -42 -30C-42 -38 -40 -42 -32 -42Z" fill={ink.body} stroke={ink.edge} strokeWidth={3} />
        {tone === 'dark'
          ? <circle r={31} fill="none" stroke={ink.edge} strokeWidth={4} />
          : <g fill={ink.edge}>{[[-28, -28], [28, -28], [-28, 28], [28, 28], [0, -31], [0, 31], [-31, 0], [31, 0]].map(([x, y]) => <circle key={`${x} ${y}`} cx={x} cy={y} r={4} />)}</g>}
        <g transform="scale(1.15)"><PawStamp colour={ink.edge} /></g>
      </g>
    </g>
  );
}

/** Sounds, and `onSettled` exactly once per change. */
function useSettling(shown: Shown, speed: EdgeGridProps['speed'], reduced: boolean, onSettled?: () => void): void {
  const cb = useRef(onSettled);
  cb.current = onSettled;
  const latest = useRef({ shown, speed, reduced });
  latest.current = { shown, speed, reduced };
  const settled = useRef(0);
  const { n } = shown;
  useEffect(() => {
    if (n <= settled.current) return;
    if (settled.current < n - 1) {
      settled.current = n - 1; // the previous change was still being drawn; it is finished now
      cb.current?.();
    }
    const now = latest.current;
    const lines = now.shown.freshEdges.size > 0;
    const pools = now.shown.freshBoxes.length > 0;
    const pace = now.speed === 'off' || now.speed === undefined ? 0 : 1 / now.speed;
    const boxAfter = now.reduced ? 0 : BOX_AFTER_MS * pace;
    const lineMs = lines ? (now.reduced ? REDUCED_MS : LINE_MS) * pace : 0;
    const poolMs = pools ? boxAfter + (now.reduced ? REDUCED_MS : BOX_MS) * pace : 0;
    if (lines) sfx.play('slide', { volume: 0.4 });
    const timers = [
      ...(pools ? [setTimeout(() => sfx.play('splash', { volume: 0.45 }), boxAfter)] : []),
      setTimeout(() => {
        settled.current = n;
        cb.current?.();
      }, Math.max(16, lineMs, poolMs)),
    ];
    return () => timers.forEach(clearTimeout);
  }, [n]);
}
