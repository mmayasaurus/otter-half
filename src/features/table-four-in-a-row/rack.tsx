// The rack as a thing: its driftwood face, the winning stroke, the feet, and the discs that go into it. Drawing only.
import { useId, useState, type CSSProperties, type ReactElement } from 'react';
import { cx } from '@/core/ui';
import { Disc, useBoardLook, type Token } from '@/kits/table-board-kit';
import type { Seat } from '@/kits/table-core-kit';
import './rack.css';

/** Holes are a little smaller than the discs, so the wood always covers a disc's rim. */
const HOLE = 40;
// Weathered wood out of the app's own colours, so it follows Day and Night Cove by itself.
const TAN = 'color-mix(in oklab, var(--color-play), var(--color-shell))';
const WOOD = `color-mix(in oklab, var(--color-play-soft) 76%, ${TAN})`;
const WOOD_DEEP = `color-mix(in oklab, var(--color-play-soft) 56%, ${TAN})`;
const GRAIN = `color-mix(in oklab, var(--color-ink) 60%, ${TAN})`;

export const ms = (n: number): CSSProperties => ({ ['--four-ms' as string]: `${n}ms` });

/** Token kind of the Tide's discs. */
export const TIDE = 'tide';

/** A disc; the Tide's carries a small wave in the middle. */
function SeaDisc({ side, tide }: { side: Seat; tide?: boolean }): ReactElement {
  const { style } = useBoardLook();
  const ink = side === 0 ? style.dark : style.light;
  return (
    <>
      <Disc side={side} />
      {tide && (
        <g data-tide-disc="">
          <circle r={17} fill={ink.body} />
          <path d="M-13 -4q6.5 -8 13 0t13 0M-13 6q6.5 -8 13 0t13 0" fill="none" stroke={ink.edge} strokeWidth={4.5} strokeLinecap="round" />
        </g>
      )}
    </>
  );
}

/** One disc of the rack, found by tests through `data-disc="<col>.<row>"`. Stable, so that untouched discs never redraw. */
export const renderDisc = (t: Token): ReactElement => (
  <g data-disc={t.id} data-side={t.side}>
    <SeaDisc side={t.side === 1 ? 1 : 0} tide={t.kind === TIDE} />
  </g>
);

export interface RackLines {
  cells: readonly number[][];
  side: Seat;
}

/** Everything in front of the discs. Pointer-transparent: the board underneath takes the taps. */
export function RackFace({ cols, rows, lines, drawMs = 0, shimmerMs = 0 }: {
  cols: number; rows: number; lines?: RackLines | null;
  /** Draw the stroke over this time when it first appears; 0 shows it at once. */
  drawMs?: number;
  shimmerMs?: number;
}): ReactElement {
  const uid = useId().replace(/\W/g, '');
  const [w, h] = [cols * 100, rows * 100];
  const holes = Array.from({ length: cols * rows }, (_, i) => [Math.floor(i / rows) * 100 + 50, (i % rows) * 100 + 50] as const);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} aria-hidden="true" data-rack-face="" className="pointer-events-none absolute inset-0 block size-full overflow-visible">
      <defs>
        <mask id={`${uid}m`}>
          <rect width={w} height={h} rx={22} fill="white" />
          {holes.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={HOLE} fill="black" />)}
        </mask>
      </defs>
      <g mask={`url(#${uid}m)`}>
        <rect width={w} height={h} fill={WOOD} />
        {/* one plank to a row, each with its own grain */}
        {Array.from({ length: rows }, (_, r) => (
          <g key={r} transform={`translate(0 ${r * 100})`} fill="none" stroke={GRAIN} strokeLinecap="round">
            {r % 2 === 1 && <rect width={w} height={100} fill={WOOD_DEEP} stroke="none" opacity={0.28} />}
            {r > 0 && <path d={`M0 0H${w}`} strokeWidth={3} opacity={0.4} />}
            <path d={plankGrain(r, w)} strokeWidth={2} opacity={0.24} />
          </g>
        ))}
        {/* wooden pegs where four holes leave room */}
        {Array.from({ length: (cols - 1) * (rows - 1) }, (_, i) => (
          <circle key={i} cx={((i % (cols - 1)) + 1) * 100} cy={(Math.floor(i / (cols - 1)) + 1) * 100} r={6} fill={WOOD_DEEP} stroke={GRAIN} strokeWidth={2} strokeOpacity={0.45} />
        ))}
        {shimmerMs > 0 && (
          <rect className="four-shimmer" style={ms(shimmerMs)} width={w * 0.5} height={h} fill="var(--color-shell-soft)" opacity={0.75} />
        )}
      </g>
      <g fill="none">
        {holes.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={HOLE + 1} stroke={GRAIN} strokeWidth={3} strokeOpacity={0.55} />)}
        <rect x={2} y={2} width={w - 4} height={h - 4} rx={21} stroke={GRAIN} strokeWidth={4} strokeOpacity={0.6} />
      </g>
      {lines && <WinStrokes lines={lines} rows={rows} drawMs={drawMs} />}
    </svg>
  );
}

/** Three wavering strokes along a plank, different for every row and always the same. */
function plankGrain(row: number, w: number): string {
  return [7, 50, 94].map((y, i) => {
    const start = ((row * 97 + i * 211) % 160) - 40;
    const bend = ((row + i) % 2 ? 1 : -1) * 4;
    return `M${start} ${y}Q${start + 120} ${y + bend} ${start + 260} ${y}T${Math.min(w + 20, start + 560)} ${y - bend / 2}`;
  }).join('');
}

function WinStrokes({ lines, rows, drawMs }: { lines: RackLines; rows: number; drawMs: number }): ReactElement {
  const { style } = useBoardLook();
  const [draw] = useState(drawMs); // a stroke that was drawn once stays drawn
  const ink = lines.side === 0 ? style.dark : style.light;
  return (
    <g data-win-stroke={lines.cells.length} fill="none" strokeLinecap="round">
      {lines.cells.map((cells) => {
        const at = (id: number): [number, number] => [Math.floor(id / rows) * 100 + 50, (rows - 1 - (id % rows)) * 100 + 50];
        const [a, b] = [at(cells[0]!), at(cells[cells.length - 1]!)];
        const far = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const [dx, dy] = [((b[0] - a[0]) / far) * 22, ((b[1] - a[1]) / far) * 22];
        const d = `M${a[0] - dx} ${a[1] - dy}L${b[0] + dx} ${b[1] + dy}`;
        return [[24, ink.edge], [16, ink.body], [4, ink.edge]].map(([width, colour]) => (
          <path key={`${d}${width}`} d={d} pathLength={1} stroke={colour as string} strokeWidth={width} className={draw ? 'four-draw' : undefined} style={ms(draw)} />
        ));
      })}
    </g>
  );
}

/** Two stubby feet in the sand. */
export function RackFeet(): ReactElement {
  return (
    <svg viewBox="0 0 700 30" preserveAspectRatio="none" aria-hidden="true" className="block h-[14px] w-full">
      {[70, 520].map((x) => (
        <path key={x} d={`M${x + 12} 0H${x + 98}L${x + 110} 20Q${x + 110} 28 ${x + 100} 28H${x + 10}Q${x} 28 ${x} 20Z`} fill={WOOD_DEEP} stroke={GRAIN} strokeOpacity={0.6} strokeWidth={3} />
      ))}
    </svg>
  );
}

/** Discs taken back by an undo: they rise one spot and are gone. */
export function LiftedDiscs({ cols, rows, discs, tideSeat }: { cols: number; rows: number; tideSeat?: Seat; discs: readonly { cell: number; side: Seat }[] }): ReactElement {
  return (
    <svg viewBox={`0 0 ${cols * 100} ${rows * 100}`} aria-hidden="true" className="pointer-events-none absolute inset-0 block size-full">
      {discs.map(({ cell, side }) => (
        <g key={cell} transform={`translate(${Math.floor(cell / rows) * 100 + 50} ${(rows - 1 - (cell % rows)) * 100 + 50})`}>
          <g className="four-lift"><SeaDisc side={side} tide={side === tideSeat} /></g>
        </g>
      ))}
    </svg>
  );
}

export type AimMood = 'mine' | 'hover' | 'ghost';

/** The disc above the rack: mine while I aim, theirs while it hovers, or a dashed one while my partner considers. */
export function AimDisc({ cols, col, from, side, tide, mood, still, hoverMs }: {
  cols: number; col: number; from: number; side: Seat; tide: boolean; mood: AimMood; still: boolean; hoverMs: number;
}): ReactElement {
  const { style } = useBoardLook();
  const ink = side === 0 ? style.dark : style.light;
  return (
    <div
      data-aim={mood} data-aim-col={col} aria-hidden="true"
      className={cx('pointer-events-none absolute inset-y-0 left-0 flex items-center justify-center', !still && mood !== 'hover' && 'four-slide')}
      style={{ width: `${100 / cols}%`, transform: `translateX(${col * 100}%)` }}
    >
      <div className={cx('w-[80%]', !still && (mood === 'mine' ? 'four-bob' : mood === 'hover' && 'four-hover'))} style={ms(hoverMs)}>
        <svg key={still ? 'still' : col} viewBox="-50 -50 100 100" className={cx('block w-full overflow-visible', !still && from !== col && (from < col ? 'four-tilt-r' : 'four-tilt-l'))}>
          <g opacity={mood === 'ghost' ? 0.45 : 1}><SeaDisc side={side} tide={tide} /></g>
          {mood === 'ghost' && <circle r={46} fill="none" stroke={ink.body} strokeWidth={4} strokeDasharray="10 8" strokeLinecap="round" />}
        </svg>
      </div>
    </div>
  );
}
