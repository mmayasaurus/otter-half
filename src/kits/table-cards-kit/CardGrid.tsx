// Cards laid out in rows and columns (a Golf square, a memory table). HIDDEN cells are backs and flip when known.
import type { JSX } from 'react';
import { cx } from '@/core/ui';
import { CardView } from './PlayingCard';
import { heightOf, widthOf } from './geometry';
import { StyleScope, useCardStyle } from './style';
import { TEXT } from './text';
import { useBoxWidth } from './useBoxWidth';
import type { CardId, CardSize } from './types';

const GAP = 8;

export interface CardGridProps {
  rows: number;
  cols: number;
  /** Row by row; HIDDEN = face down. */
  cards: CardId[];
  onTap?(i: number): void;
  marks?: Record<number, 'pair' | 'new'>;
  /** Cells that pulse as legal choices; others ignore taps. */
  selectable?: number[];
  selected?: number | null;
  /** Default 'fit': as large as the container allows, at most 'lg'. */
  size?: CardSize | 'fit';
  rotated?: boolean;
  /** Default 'grid'. */
  zone?: string;
  label?: string;
}

/** Card width that fits `cols` cards into `width`. */
export function fitCardWidth(width: number, cols: number): number {
  return Math.max(24, Math.min(widthOf('lg'), Math.floor((width - GAP * (cols - 1)) / cols)));
}

export function CardGrid(p: CardGridProps): JSX.Element {
  const style = useCardStyle();
  const [box, width] = useBoxWidth<HTMLDivElement>(336);
  const w = p.size && p.size !== 'fit' ? widthOf(p.size) : fitCardWidth(width, p.cols);
  const h = heightOf(w);
  const cells = Array.from({ length: p.rows * p.cols }, (_, i) => p.cards[i]);

  // Two paired cells in one column get a bracket that joins them.
  const joins: { col: number; from: number; to: number }[] = [];
  for (let col = 0; col < p.cols; col++) {
    const paired = Array.from({ length: p.rows }, (_, row) => row).filter((row) => p.marks?.[row * p.cols + col] === 'pair');
    if (paired.length >= 2) joins.push({ col, from: paired[0]!, to: paired[paired.length - 1]! });
  }

  return (
    <StyleScope style={style}>
      <div ref={box} className={cx('flex w-full justify-center', p.rotated && 'rotate-180')}>
        <div
          role="group"
          aria-label={p.label ?? TEXT.grid}
          data-tc-zone={p.zone ?? 'grid'}
          data-tc-turned={p.rotated ? '' : undefined}
          className="relative grid flex-none"
          style={{ gridTemplateColumns: `repeat(${p.cols}, ${w}px)`, gridAutoRows: h, gap: GAP }}
        >
          {joins.map((j) => (
            <span
              key={j.col}
              aria-hidden="true"
              data-join={j.col}
              className="pointer-events-none absolute rounded-xl border-[3px] border-primary bg-primary-soft"
              style={{ left: j.col * (w + GAP) - 4, top: j.from * (h + GAP) - 4, width: w + 8, height: (j.to - j.from + 1) * (h + GAP) - GAP + 8 }}
            />
          ))}
          {cells.map((c, i) => {
            if (c === undefined) return <span key={i} data-tc-slot={i} />;
            const open = p.selectable?.includes(i) ?? false;
            const tappable = !!p.onTap && (p.selectable === undefined || open);
            const mark = p.marks?.[i];
            const label = TEXT.cell(Math.floor(i / p.cols) + 1, (i % p.cols) + 1, c);
            return (
              <CardView
                key={i}
                id={c}
                size={w}
                anchor={{ slot: i }}
                mark={mark}
                glow={open}
                selected={p.selected === i}
                label={label + (mark === 'new' ? `, ${TEXT.justDrawn}` : mark === 'pair' ? `, ${TEXT.paired}` : '') + (p.selected === i ? TEXT.lifted : '')}
                onTap={tappable ? () => p.onTap!(i) : undefined}
              />
            );
          })}
        </div>
      </div>
    </StyleScope>
  );
}
