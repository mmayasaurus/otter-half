// Canvas Kit — the pad's tool rows (full and minimal). The limits strip lives in LimitsStrip.tsx.
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { BrushCleaning, Check, Eraser, Undo2 } from 'lucide-react';
import { cx, IconButton } from '@/core/ui';
import { COPY, PALETTE_NAMES, PAPER } from './constants';
import { inksFor } from './render';
import type { PaperMode } from './render';
import type { DrawTool, Hand } from './types';

export interface ToolbarProps {
  kind: 'full' | 'minimal';
  tool: DrawTool;
  colors: number[];
  widths: number[];
  erasable: boolean;
  /** false hides Undo and Clear page */
  undoable: boolean;
  canUndo: boolean;
  canClear: boolean;
  /** the pad is locked: nothing can be picked */
  locked: boolean;
  hand: Hand;
  paper: PaperMode;
  onTool: (t: Partial<DrawTool>) => void;
  onUndo: () => void;
  onClear: () => void;
}

const pressed = 'aria-pressed:bg-primary-soft aria-pressed:text-primary aria-pressed:ring-2 aria-pressed:ring-primary';
const plainButton =
  'grid h-11 shrink-0 touch-manipulation place-items-center rounded-2xl text-ink transition-transform active:scale-90 disabled:opacity-40';

function Swatch({ index, selected, paper, disabled, onPick, className }: {
  index: number; selected: boolean; paper: PaperMode; disabled: boolean; onPick: () => void; className: string;
}) {
  const ink = inksFor(paper)[index];
  return (
    <button type="button" className={cx(plainButton, className)} aria-label={PALETTE_NAMES[index]} aria-pressed={selected} disabled={disabled} onClick={onPick}>
      <span
        aria-hidden="true"
        className="grid size-7 place-items-center rounded-full transition-shadow"
        style={{
          backgroundColor: ink,
          boxShadow: selected ? '0 0 0 3px var(--color-surface), 0 0 0 5.5px var(--color-ink)' : 'inset 0 0 0 1.5px rgb(0 0 0 / 0.14)',
        }}
      >
        {selected && <Check className="size-[1.06rem]" strokeWidth={3.6} color={PAPER[paper]} />}
      </span>
    </button>
  );
}

function Swatches({ colors, tool, paper, locked, onPick, fold }: {
  colors: number[]; tool: DrawTool; paper: PaperMode; locked: boolean; onPick: (i: number) => void; fold?: boolean;
}) {
  const all = colors.length === 8;
  return (
    <div
      role="group"
      aria-label={COPY.colors}
      className={all ? cx('grid w-full grid-cols-4', !fold && '@min-[22rem]:grid-cols-8') : 'flex flex-wrap gap-x-1'}
    >
      {colors.map((i) => (
        // in the grid a swatch gives way to its column, so four still fit when the text is twice as large
        <Swatch
          key={i} index={i} className={all ? 'w-full max-w-11 justify-self-center' : 'w-11'} paper={paper} disabled={locked} selected={!tool.erase && tool.color === i}
          onPick={() => onPick(i)}
        />
      ))}
    </div>
  );
}

/** rem, so the dots grow with their buttons */
const DOT = ['0.375rem', '0.75rem', '1.25rem'];
function WidthDot({ index }: { index: number }) {
  return <span aria-hidden="true" className="rounded-full bg-current" style={{ width: DOT[index], height: DOT[index] }} />;
}

export function Toolbar(p: ToolbarProps) {
  const pickColor = (color: number): void => p.onTool({ color, erase: false });
  const actions = (
    <div role="group" aria-label={COPY.tools} className={cx('flex flex-wrap items-center gap-1', p.hand === 'left' ? 'mr-auto flex-row-reverse' : 'ml-auto')}>
      {p.erasable && (
        <IconButton
          label={COPY.eraser} icon={Eraser} variant="soft" className={pressed} aria-pressed={p.tool.erase} disabled={p.locked}
          onClick={() => p.onTool({ erase: !p.tool.erase })}
        />
      )}
      {p.undoable && (
        <>
          <IconButton label={COPY.undo} icon={Undo2} variant="soft" disabled={!p.canUndo} onClick={p.onUndo} />
          <IconButton label={COPY.clear} icon={BrushCleaning} variant="soft" disabled={!p.canClear} onClick={p.onClear} />
        </>
      )}
    </div>
  );
  // With large text the row breaks in two; the auto margins keep the trio on the side of the drawing hand.
  const row = (left: ReactNode) => (
    <div data-canvas-kit="tools" className={cx('@container flex w-full flex-wrap items-center gap-x-2 gap-y-1.5', p.hand === 'left' && 'flex-row-reverse')}>
      <div className="flex flex-wrap items-center gap-1">{left}</div>
      {actions}
    </div>
  );

  if (p.kind === 'full') {
    return (
      <div className="@container flex w-full flex-col gap-1.5">
        <Swatches colors={p.colors} tool={p.tool} paper={p.paper} locked={p.locked} onPick={pickColor} />
        {row(
          <div role="group" aria-label={COPY.widths} className="flex flex-wrap items-center gap-1">
            {p.widths.map((i) => (
              <button
                key={i} type="button" className={cx(plainButton, 'w-11', pressed)} aria-label={COPY.widthLabel(i)} disabled={p.locked}
                aria-pressed={p.tool.width === i} onClick={() => p.onTool({ width: i })}
              >
                <WidthDot index={i} />
              </button>
            ))}
          </div>,
        )}
      </div>
    );
  }

  const nextWidth = p.widths[(p.widths.indexOf(p.tool.width) + 1) % p.widths.length] ?? p.tool.width;
  return row(
    <>
      <ColorWell {...p} onPick={pickColor} />
      <button
        type="button" className={cx(plainButton, 'w-11 bg-surface-2')} aria-label={COPY.widthLabel(p.tool.width)}
        disabled={p.locked || p.widths.length < 2} onClick={() => p.onTool({ width: nextWidth })}
      >
        <WidthDot index={p.tool.width} />
      </button>
    </>,
  );
}

function ColorWell(p: ToolbarProps & { onPick: (i: number) => void }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const well = useRef<HTMLButtonElement>(null);
  const shown = open && !p.locked;
  useEffect(() => {
    if (!shown) return;
    const outside = (e: PointerEvent): void => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      setOpen(false);
      well.current?.focus();
    };
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', escape, true);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('keydown', escape, true);
    };
  }, [shown]);
  return (
    <div ref={root} className="relative">
      <button
        ref={well} type="button" className={cx(plainButton, 'w-11 bg-surface-2')} aria-label={COPY.colorWell(p.tool.color)}
        aria-expanded={shown} disabled={p.locked || p.colors.length < 2} onClick={() => setOpen(!open)}
      >
        <span
          aria-hidden="true" className="size-7 rounded-full"
          style={{ backgroundColor: inksFor(p.paper)[p.tool.color], boxShadow: '0 0 0 2.5px var(--color-surface), 0 0 0 4px var(--color-line-strong)' }}
        />
      </button>
      {shown && (
        <div
          className={cx('absolute bottom-full z-20 mb-2 w-max rounded-card border border-line bg-surface p-2 shadow-pop', p.hand === 'left' ? 'right-0' : 'left-0')}
          style={{ width: p.colors.length === 8 ? 'min(12.75rem, 100cqw)' : undefined, maxWidth: '100cqw' }}
        >
          <Swatches
            colors={p.colors} tool={p.tool} paper={p.paper} locked={false} fold
            onPick={(i) => {
              p.onPick(i);
              setOpen(false);
              well.current?.focus();
            }}
          />
        </div>
      )}
    </div>
  );
}
