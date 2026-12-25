// The board itself: ground, markings, textures, stars, coordinates (spec 4.5). Everything here is still.
import { memo, type ReactElement } from 'react';
import { cellOf, flipPoint } from './geometry';
import { SHADOW } from './looks';
import type { BoardTheme, Cell, Geometry } from './types';

const n = (v: number): number => Math.round(v * 10) / 10;

/** Wells are cells that show dark water: holes in a rack, pits, stores. */
export const isWell = (g: Geometry, c: Cell): boolean => c.shape === 'pit' || c.shape === 'store' || (c.shape === 'circle' && g.kind === 'cells');

export const hexPoints = (x: number, y: number, r = 57.735): string =>
  [-90, -30, 30, 90, 150, 210].map((deg) => `${n(x + r * Math.cos((deg * Math.PI) / 180))},${n(y + r * Math.sin((deg * Math.PI) / 180))}`).join(' ');

export const pitRadii = (c: Cell): [rx: number, ry: number] => (c.shape === 'store' ? [c.r, (c.r * 170) / 28] : [c.r, (c.r * 80) / 44]);

/** At most twenty quiet strokes. Positions come from the index, so both phones and every render agree. */
function Texture({ g, theme }: { g: Geometry; theme: BoardTheme }): ReactElement {
  const { width: w, height: h } = g;
  const paths: string[] = [];
  if (theme.texture === 'planks') {
    const planks = Math.max(3, Math.min(8, Math.round(h / 130)));
    for (let i = 0; i < planks; i++) {
      const y = (h * i) / planks;
      const step = h / planks;
      if (i) paths.push(`M0 ${n(y)}H${w}`);
      const a = y + step * (0.3 + 0.12 * (i % 3));
      const x = w * (0.08 + 0.17 * ((i * 3) % 5));
      paths.push(`M${n(x)} ${n(a)}q${n(w * 0.13)} ${n(step * 0.16)} ${n(w * 0.26)} 0t${n(w * 0.24)} ${n(step * 0.05)}`);
    }
    for (let i = 0; i < 3; i++) {
      const x = w * (0.22 + 0.29 * i);
      const y = (h * (((i * 2 + 1) % planks) + 0.5)) / planks;
      paths.push(`M${n(x - 16)} ${n(y)}a16 7 0 1 0 32 0a16 7 0 1 0 -32 0`);
    }
  } else if (theme.texture === 'chart') {
    for (let i = 0; i < 6; i++) {
      const k = 0.16 + i * 0.15;
      paths.push(`M0 ${n(h * k)}C${n(w * 0.22)} ${n(h * (k - 0.13))} ${n(w * 0.38)} ${n(h * (k + 0.15))} ${n(w * 0.58)} ${n(h * (k + 0.01))}S${n(w * 0.86)} ${n(h * (k - 0.12))} ${w} ${n(h * (k + 0.05))}`);
    }
    const [cx, cy, r] = [w * 0.78, h * 0.24, Math.min(w, h) * 0.09];
    paths.push(`M${n(cx)} ${n(cy - r)}L${n(cx + r * 0.2)} ${n(cy)}L${n(cx)} ${n(cy + r)}L${n(cx - r * 0.2)} ${n(cy)}Z`, `M${n(cx - r)} ${n(cy)}H${n(cx + r)}`);
    for (let i = 0; i < 7; i++) {
      const x = w * (0.09 + ((i * 37) % 83) / 100);
      const y = h * (0.12 + ((i * 53) % 79) / 100);
      paths.push(`M${n(x)} ${n(y)}h10m6 0h10`);
    }
  } else {
    for (let i = 0; i < 14; i++) {
      const x = w * (0.02 + ((i * 41) % 71) / 100);
      const y = h * (0.05 + i * 0.068);
      const s = 34 + 9 * (i % 3);
      paths.push(`M${n(x)} ${n(y)}q${s / 2} -13 ${s} 0t${s} 0t${s} 0`);
    }
  }
  return <path d={paths.join('')} fill="none" stroke={theme.line} strokeWidth={4} strokeLinecap="round" opacity={0.12} />;
}

function Pit({ c, x, y, theme }: { c: Cell; x: number; y: number; theme: BoardTheme }): ReactElement {
  const [rx, ry] = pitRadii(c);
  const shape = (grow: number, dy: number, props: object): ReactElement =>
    c.shape === 'store'
      ? <rect x={x - rx - grow} y={y - ry - grow + dy} width={2 * (rx + grow)} height={2 * (ry + grow)} rx={rx + grow} {...props} />
      : <ellipse cx={x} cy={y + dy} rx={rx + grow} ry={ry + grow} {...props} />;
  return (
    <>
      {shape(1, 3, { fill: 'none', stroke: theme.alt, strokeWidth: 5 })}
      {shape(0, 0, { fill: theme.well })}
      {shape(-5, 0, { fill: 'none', stroke: SHADOW, strokeWidth: 10, opacity: 0.22 })}
      {shape(-1, 0, { fill: 'none', stroke: theme.line, strokeWidth: 3, opacity: 0.7 })}
    </>
  );
}

function Coordinates({ g, flip, theme }: { g: Geometry; flip: boolean; theme: BoardTheme }): ReactElement | null {
  const { rows, cols } = g;
  if (rows === undefined || cols === undefined) return null;
  const text = { fontSize: 25, fontWeight: 800, fill: theme.line, className: 'font-body' };
  const drawnRow = (row: number): number => (flip ? rows - 1 - row : row);
  const drawnCol = (col: number): number => (flip ? cols - 1 - col : col);
  const letters = Array.from({ length: cols }, (_, col) => ({ col, name: /^[a-z]+/.exec(g.cells[col]?.label ?? '')?.[0] ?? '' }));
  const numbers = Array.from({ length: rows }, (_, row) => ({ row, name: /\d+$/.exec(g.cells[row * cols]?.label ?? '')?.[0] ?? '' }));
  return (
    <g aria-hidden="true">
      {letters.map(({ col, name }) => <text key={name} {...text} x={drawnCol(col) * 100 + 94} y={g.height - 7} textAnchor="end">{name}</text>)}
      {numbers.map(({ row, name }) => <text key={name} {...text} x={6} y={drawnRow(row) * 100 + 24}>{name}</text>)}
    </g>
  );
}

export const Ground = memo(function Ground({ g, flip, theme, coords }: { g: Geometry; flip: boolean; theme: BoardTheme; coords: boolean }): ReactElement {
  const holes = g.kind === 'cells' && g.cells.some((c) => c.shape === 'circle');
  const at = (c: Cell): [number, number] => flipPoint(g, c.x, c.y, flip);
  return (
    <g>
      <rect width={g.width} height={g.height} fill={holes ? theme.well : theme.ground} />
      <path
        fill={theme.alt}
        d={g.cells.filter((c) => c.alt && c.shape === 'square').map((c) => { const [x, y] = at(c); return `M${x - 50} ${y - 50}h100v100h-100Z`; }).join('')}
      />
      <Texture g={g} theme={theme} />
      {g.kind === 'hex' && (
        <g fill="none" stroke={theme.line} strokeWidth={3} strokeLinejoin="round">
          {g.cells.map((c) => <polygon key={c.id} points={hexPoints(...at(c))} />)}
        </g>
      )}
      {g.cells.filter((c) => c.shape === 'triangle').map((c) => {
        const [x, y] = at(c);
        const up = y > g.height / 2 ? -1 : 1;
        return <path key={c.id} d={`M${x - 46} ${y - 250 * up}H${x + 46}L${x} ${y + 250 * up}Z`} fill={c.alt ? theme.alt : theme.line} opacity={0.55} />;
      })}
      {g.lines && (
        <path
          fill="none" stroke={theme.line} strokeWidth={g.kind === 'track' ? 10 : 3} strokeLinecap="round" opacity={g.kind === 'track' ? 0.5 : 1}
          d={g.lines.map(([x1, y1, x2, y2]) => { const [ax, ay] = flipPoint(g, x1, y1, flip); const [bx, by] = flipPoint(g, x2, y2, flip); return `M${ax} ${ay}L${bx} ${by}`; }).join('')}
        />
      )}
      {g.kind === 'graph' && <g fill={theme.line}>{g.cells.map((c) => { const [cx, cy] = at(c); return <circle key={c.id} cx={cx} cy={cy} r={9} />; })}</g>}
      {g.kind === 'track' && (
        <g fill={theme.ground} stroke={theme.line} strokeWidth={3}>
          {g.cells.map((c) => { const [x, y] = at(c); const s = c.r + 6; return <rect key={c.id} x={x - s} y={y - s} width={2 * s} height={2 * s} rx={14} />; })}
        </g>
      )}
      {g.stars && (
        <g fill={theme.line}>
          {g.stars.map((id) => { const c = cellOf(g, id); if (!c) return null; const [cx, cy] = at(c); return <circle key={id} cx={cx} cy={cy} r={8} />; })}
        </g>
      )}
      {g.cells.filter((c) => c.shape === 'pit' || c.shape === 'store').map((c) => { const [x, y] = at(c); return <Pit key={c.id} c={c} x={x} y={y} theme={theme} />; })}
      {coords && <Coordinates g={g} flip={flip} theme={theme} />}
    </g>
  );
});
