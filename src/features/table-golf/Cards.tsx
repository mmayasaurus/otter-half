// The table's pieces: a grid of six, the stock, the pile and the drawn card.
import { memo, useRef, type KeyboardEvent, type ReactElement, type ReactNode } from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { HIDDEN } from '@/kits/table-core-kit';
import { PlayingCard, cardName, type CardId } from '@/kits/table-cards-kit';
import { TABLE, strokes } from './content';
import { CELLS, cardStrokes, isPaired, pairedColumns } from './rules';

export const ROW_GAP = 6;
export const COL_GAP = 8;
export const heightOf = (w: number): number => Math.round(w * 1.4);

/** What a cell is, in words: "five of diamonds, 5 strokes". */
export function cellWords(cards: readonly CardId[], up: readonly boolean[], cell: number): string {
  const card = cards[cell]!;
  if (!up[cell] || card === HIDDEN) return TABLE.faceDown;
  return isPaired(cards, up, cell) ? TABLE.matched(cardName(card)) : TABLE.worth(cardName(card), strokes(cardStrokes(card)));
}

export interface CellLook {
  /** Pulses: a choice. */
  open?: boolean;
  /** Ring and a raised place. */
  picked?: boolean;
  /** The card that would go here. */
  incoming?: CardId;
  /** Words on the cell: what another tap does. */
  tag?: string;
  /** The Tide's suggestion. */
  hinted?: boolean;
  /** Changed by the newest commit. */
  fresh?: boolean;
  extra?: string;
}

export interface GridProps {
  zone: string;
  /** "Your cards". */
  who: string;
  cards: readonly CardId[];
  up: readonly boolean[];
  /** Width of one card. */
  width: number;
  colGap?: number;
  /** The cards are still being dealt: their places are empty. */
  blank?: boolean;
  /** Cards may turn over by themselves (nobody is animating them). */
  flip?: boolean;
  /** The hole is counted: matched columns step back. */
  counted?: boolean;
  /** This grid is to play: 'turn' quietly, 'last' for the last turn. */
  outline?: 'turn' | 'last' | null;
  /** Column that has just matched. */
  wave?: { col: number; key: number } | null;
  glint?: { cells: number[]; key: number } | null;
  look?(cell: number): CellLook;
  onTap?(cell: number): void;
}

export const Grid = memo(function Grid(p: GridProps): ReactElement {
  const { cards, up, width: w } = p;
  const h = heightOf(w);
  const gap = p.colGap ?? COL_GAP;
  const reduced = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const pairs = p.blank ? [] : pairedColumns(cards, up);

  const arrows = (e: KeyboardEvent): void => {
    const at = Number((e.target as HTMLElement).closest<HTMLElement>('[data-cell]')?.dataset.cell ?? NaN);
    const by = { ArrowLeft: at % 3 > 0 ? -1 : 0, ArrowRight: at % 3 < 2 ? 1 : 0, ArrowUp: at > 2 ? -3 : 0, ArrowDown: at < 3 ? 3 : 0 }[e.key];
    if (by === undefined || Number.isNaN(at)) return;
    e.preventDefault();
    if (by === 0) return;
    const cells = box.current!.querySelectorAll<HTMLElement>('[data-cell]');
    cells.forEach((el, i) => (el.tabIndex = i === at + by ? 0 : -1));
    cells[at + by]!.focus();
  };

  return (
    <div
      ref={box} role="group" aria-label={p.who} data-tc-zone={p.zone} data-outline={p.outline ?? undefined} onKeyDown={p.onTap ? arrows : undefined}
      className="relative grid flex-none" style={{ gridTemplateColumns: `repeat(3, ${w}px)`, gridAutoRows: h, columnGap: gap, rowGap: ROW_GAP }}
    >
      {p.outline && (
        <span
          aria-hidden="true"
          className={cx('pointer-events-none absolute -inset-2 rounded-card border-2', p.outline === 'last' ? 'border-accent bg-accent-soft/60' : 'border-line-strong/60')}
        />
      )}
      {pairs.map((col) => (
        <motion.span
          key={col} aria-hidden="true" data-pair={col} className="pointer-events-none absolute rounded-xl border-[3px] border-primary bg-primary-soft"
          style={{ left: col * (w + gap) - 4, top: -4, width: w + 8, height: h * 2 + ROW_GAP + 8, originY: 0 }}
          initial={reduced || !p.wave ? false : { scaleY: 0.2, opacity: 0 }} animate={{ scaleY: 1, opacity: 1 }} transition={{ duration: 0.35, ease: 'easeOut' }}
        />
      ))}
      {CELLS.map((cell) => {
        if (p.blank) return <span key={cell} data-tc-slot={cell} className="block rounded-lg border-2 border-dashed border-line" />;
        const look = p.look?.(cell) ?? {};
        const waving = p.wave && p.wave.col === cell % 3 && !reduced ? p.wave : null;
        const paired = pairs.includes(cell % 3);
        const label = TABLE.cell(p.who, Math.floor(cell / 3) + 1, (cell % 3) + 1, cellWords(cards, up, cell) + (look.extra ?? ''));
        const picture = (
          <>
            <motion.span
              key={waving?.key ?? 'still'} className="block" initial={false}
              animate={waving ? { y: cell < 3 ? [0, 7, 0] : [0, -7, 0], rotate: cell < 3 ? [0, 2, 0] : [0, -2, 0] } : { y: 0, rotate: 0 }}
              transition={{ duration: waving ? 0.5 : 0, ease: 'easeInOut' }}
            >
              <PlayingCard id={up[cell] ? cards[cell]! : HIDDEN} size={w} flip={p.flip ?? false} glow={look.open} dimmed={p.counted && paired} />
            </motion.span>
            {look.picked && <span aria-hidden="true" className="pointer-events-none absolute -inset-0.5 rounded-lg ring-[3px] ring-primary" />}
            {look.hinted && <span aria-hidden="true" data-hinted="" className="pointer-events-none absolute -inset-1 rounded-lg border-[3px] border-dashed border-pearl" />}
            {look.fresh && !look.picked && <span aria-hidden="true" data-fresh="" className="absolute top-1 right-1 size-2.5 rounded-pill bg-accent ring-2 ring-surface" />}
            {p.glint?.cells.includes(cell) && !reduced && <Glint key={p.glint.key} />}
            {look.incoming !== undefined && (
              <span aria-hidden="true" data-incoming={look.incoming} className="pointer-events-none absolute -top-2 -right-2 z-10 rounded-md shadow-pop">
                <PlayingCard id={look.incoming} size={Math.round(w * 0.6)} />
              </span>
            )}
            {look.tag && (
              <span aria-hidden="true" className="pointer-events-none absolute inset-x-0.5 bottom-1 z-10 rounded-control bg-primary px-0.5 py-0.5 text-center text-xs leading-tight font-bold text-primary-ink">
                {look.tag}
              </span>
            )}
          </>
        );
        const shared = { 'data-cell': cell, 'data-down': up[cell] ? undefined : '', 'data-tc-slot': cell };
        const frame = cx('relative block transition-transform duration-150', look.picked && 'z-10 -translate-y-1.5', look.incoming !== undefined && 'z-20');
        return p.onTap ? (
          <button
            key={cell} type="button" aria-label={label} aria-pressed={look.picked ?? false} tabIndex={cell === 0 ? 0 : -1} onClick={() => p.onTap!(cell)}
            className={cx(frame, 'cursor-pointer rounded-lg')} {...shared}
          >
            {picture}
          </button>
        ) : (
          <span key={cell} role="img" aria-label={label} className={frame} {...shared}>{picture}</span>
        );
      })}
      {p.wave && !reduced && <Wave key={p.wave.key} left={p.wave.col * (w + gap)} width={w} height={h * 2 + ROW_GAP} />}
    </div>
  );
});

/** A small wave that runs down a column and takes both cards' strokes with it. */
function Wave({ left, width, height }: { left: number; width: number; height: number }): ReactElement {
  return (
    <motion.span
      aria-hidden="true" data-wave="" className="pointer-events-none absolute z-20 block text-primary" style={{ left: left - 4, width: width + 8, top: -10 }}
      initial={{ y: 0, opacity: 0 }} animate={{ y: height, opacity: [0, 0.95, 0.95, 0] }} transition={{ duration: 0.56, ease: 'easeInOut' }}
    >
      <svg viewBox="0 0 60 20" width="100%" preserveAspectRatio="none" height={20} fill="none" stroke="currentColor" strokeWidth={4} strokeLinecap="round">
        <path d="M2 7c5-6 9-6 14 0s9 6 14 0 9-6 14 0 9 6 14 0" />
        <path d="M2 16c5-6 9-6 14 0s9 6 14 0 9-6 14 0 9 6 14 0" opacity={0.45} />
      </svg>
    </motion.span>
  );
}

function Glint(): ReactElement {
  return (
    <motion.svg
      viewBox="0 0 24 24" aria-hidden="true" className="pointer-events-none absolute top-1/4 left-1/2 z-10 size-7 -translate-x-1/2 text-shell"
      initial={{ scale: 0, rotate: -30, opacity: 0 }} animate={{ scale: [0, 1.15, 0.6], rotate: 30, opacity: [0, 1, 0] }} transition={{ duration: 0.6, ease: 'easeOut' }}
    >
      <path fill="currentColor" d="M12 1c1.200 6.500 4.500 9.800 11 11-6.500 1.200-9.800 4.500-11 11-1.200-6.500-4.500-9.800-11-11 6.500-1.200 9.800-4.500 11-11Z" />
    </motion.svg>
  );
}

/** One of the two piles, with room for a card held over it. */
export function Spot({ name, onTap, hinted, children, over, pile, badge }: {
  name: string; onTap?(): void; hinted?: boolean; children: ReactNode; over?: ReactNode; pile: 'stock' | 'pile';
  /** The count again, above a raised card that would cut the pile's own in half. */
  badge?: number;
}): ReactElement {
  const body = (
    <>
      <span className="[&_span]:whitespace-nowrap">{children}</span>
      {hinted && <span aria-hidden="true" data-hinted="" className="pointer-events-none absolute top-0 left-1/2 h-[95px] w-[70px] -translate-x-1/2 rounded-lg border-[3px] border-dashed border-pearl" />}
    </>
  );
  return (
    <div className="relative flex w-[78px] flex-none justify-center">
      {onTap ? (
        <button type="button" aria-label={name} data-spot={pile} onClick={onTap} className="relative flex cursor-pointer justify-center rounded-control">{body}</button>
      ) : (
        <div role="img" aria-label={name} data-spot={pile} className="relative flex justify-center">{body}</div>
      )}
      {over}
      {badge !== undefined && (
        <span aria-hidden="true" className="nums pointer-events-none absolute top-[75px] right-0 z-10 grid h-6 min-w-6 place-items-center rounded-pill bg-surface px-1.5 text-sm font-extrabold ring-1 ring-line">{badge}</span>
      )}
    </div>
  );
}
