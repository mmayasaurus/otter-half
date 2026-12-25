// A little pool per size: more cells, more sleepers.
import type { PoolSize } from '../logic/spec';

const GRID: Record<PoolSize, { cols: number; rows: number; nap: number[]; open: number[] }> = {
  s: { cols: 3, rows: 4, nap: [2, 7], open: [3, 6, 9, 10] },
  m: { cols: 4, rows: 5, nap: [2, 7, 13], open: [4, 8, 9, 12, 16, 17] },
  l: { cols: 5, rows: 6, nap: [3, 9, 12, 21, 28], open: [5, 6, 10, 11, 15, 20, 25, 26] },
};

export function SizeArt({ size }: { size: PoolSize }) {
  const { cols, rows, nap, open } = GRID[size];
  const cell = 48 / cols;
  return (
    <svg viewBox={`-3 -3 54 ${rows * cell + 6}`} width={58} height={(rows * cell + 6) * (58 / 54)} aria-hidden="true" className="flex-none">
      <rect x={-2.5} y={-2.5} width={53} height={rows * cell + 5} rx={7} fill="var(--oh-line-strong)" />
      {Array.from({ length: cols * rows }, (_, i) => {
        const x = (i % cols) * cell;
        const y = Math.floor(i / cols) * cell;
        return (
          <g key={i}>
            <rect x={x + 0.7} y={y + 0.7} width={cell - 1.4} height={cell - 1.4} rx={2.4} fill={open.includes(i) ? 'var(--oh-primary-soft)' : 'var(--oh-shell-soft)'} />
            {nap.includes(i) && <circle cx={x + cell / 2} cy={y + cell / 2} r={cell * 0.27} fill="var(--oh-adventure)" stroke="var(--oh-adventure)" strokeWidth={cell * 0.16} strokeDasharray="1.2 1.6" />}
          </g>
        );
      })}
    </svg>
  );
}
