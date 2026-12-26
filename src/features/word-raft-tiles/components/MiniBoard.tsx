// The raft as a picture: a few pixels of planks for a lobby card, or a readable board for the recap.
import { useMemo } from 'react';
import { colOf, rowOf } from '@/kits/word-tiles-kit';
import type { Placement, TileState } from '@/kits/word-tiles-kit';

export interface MiniBoardProps {
  state: TileState;
  /** Px. */
  size: number;
  /** Draws letters; needs about 200 px. */
  letters?: boolean;
  /** A play that never happened, dashed. */
  ghost?: readonly Placement[];
  label?: string;
}

const UNIT = 10;

export function MiniBoard({ state, size, letters = false, ghost = [], label }: MiniBoardProps) {
  const { size: n } = state.rules;
  const tiles = useMemo(() => state.board.flatMap((tile, cell) => (tile ? [{ ...tile, cell }] : [])), [state.board]);
  const last = state.history.length - 1;
  return (
    <svg
      viewBox={`-3 -3 ${n * UNIT + 6} ${n * UNIT + 6}`} width={size} height={size} className="flex-none" role={label ? 'img' : undefined}
      aria-label={label} aria-hidden={label ? undefined : 'true'}
    >
      <rect x="-3" y="-3" width={n * UNIT + 6} height={n * UNIT + 6} rx="7" className="fill-primary-soft" />
      <circle cx={(n * UNIT) / 2} cy={(n * UNIT) / 2} r="3" className="fill-none stroke-line-strong" strokeWidth="1.2" />
      {tiles.map((t) => (
        <g key={t.cell} transform={`translate(${colOf(t.cell) * UNIT} ${rowOf(t.cell) * UNIT})`}>
          <rect
            x=".4" y=".4" width={UNIT - 0.8} height={UNIT - 0.8} rx="2.4"
            className={letters ? 'fill-surface stroke-line-strong' : t.move === last ? 'fill-accent' : 'fill-primary'} strokeWidth={letters ? 0.5 : 0}
          />
          {letters && <Letter ch={t.letter} />}
        </g>
      ))}
      {ghost.map((t) => (
        <g key={t.cell} transform={`translate(${colOf(t.cell) * UNIT} ${rowOf(t.cell) * UNIT})`}>
          <rect x=".7" y=".7" width={UNIT - 1.4} height={UNIT - 1.4} rx="2.4" className="fill-accent-soft stroke-accent" strokeWidth=".9" strokeDasharray="2 1.3" />
          <Letter ch={t.letter} />
        </g>
      ))}
    </svg>
  );
}

function Letter({ ch }: { ch: string }) {
  return (
    <text x={UNIT / 2} y={UNIT / 2 + 2.4} textAnchor="middle" fontSize="6.8" fontWeight="700" className="fill-ink font-display">
      {ch.toUpperCase()}
    </text>
  );
}
