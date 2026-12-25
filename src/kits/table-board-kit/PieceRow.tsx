import type { ReactElement } from 'react';
import type { Seat } from '@/kits/table-core-kit';
import { isChessKind } from './chess';
import { rowLabel } from './copy';
import { DEFAULT_TONES } from './look-context';
import { Checker, ChessPiece, Disc, Stone } from './pieces';
import type { Tone } from './types';

/** Captured pieces: one picture per kind and a numeral, so the row stays short and readable at any text size. */
export function PieceRow({ pieces, size = 24, label, tones = DEFAULT_TONES as [Tone, Tone] }: {
  pieces: { kind?: string; side: Seat; count: number }[]; size?: number; label: string; tones?: [Tone, Tone];
}): ReactElement {
  const shown = pieces.filter((p) => p.count > 0);
  return (
    <span role="img" aria-label={rowLabel(label, shown, tones)} className="inline-flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm font-bold text-ink-2" style={{ minHeight: size }}>
      {shown.map(({ kind, side, count }) => {
        const art = { size, tone: tones[side] };
        return (
          <span key={`${kind ?? 'disc'}-${side}`} className="inline-flex items-center gap-0.5 whitespace-nowrap tabular-nums">
            {isChessKind(kind) ? <ChessPiece kind={kind} {...art} /> : kind === 'stone' ? <Stone {...art} /> : kind === 'checker' ? <Checker {...art} /> : <Disc {...art} />}
            {count}
          </span>
        );
      })}
    </span>
  );
}
