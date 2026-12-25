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
  'grid size-11 shrink-0 place-items-center rounded-2xl text-ink transition-transform active:scale-90 disabled:opacity-40';

function Swatch({ index, selected, paper, disabled, onPick }: {
  index: number; selected: boolean; paper: PaperMode; disabled: boolean; onPick: () => void;
}) {
  const ink = inksFor(paper)[index];
  return (
    <button type="button" className={cx(plainButton, 'justify-self-center')} aria-label={PALETTE_NAMES[index]} aria-pressed={selected} disabled={disabled} onClick={onPick}>
      <span
        aria-hidden="true"
        className="grid size-7 place-items-center rounded-full transition-shadow"
        style={{
          backgroundColor: ink,
          boxShadow: selected ? '0 0 0 3px var(--color-surface), 0 0 0 5.5px var(--color-ink)' : 'inset 0 0 0 1.5px rgb(0 0 0 / 0.14)',
        }}
      >
        {selected && <Check size={17} strokeWidth={3.6} color={PAPER[paper]} />}
      </span>
    </button>
  );
}

function Swatches({ colors, tool, paper, locked, onPick, fold }: {
  colors: number[]; tool: DrawTool; paper: PaperMode; locked: boolean; onPick: (i: number) => void; fold?: boolean;
}) {
  return (
    <div
      role="group"
      aria-label={COPY.colors}
      className={colors.length === 8 ? cx('grid w-full grid-cols-4', !fold && '@min-[352px]:grid-cols-8') : 'flex flex-wrap gap-x-1'}
    >
      {colors.map((i) => (
        <Swatch key={i} index={i} paper={paper} disabled={locked} selected={!tool.erase && tool.color === i} onPick={() => onPick(i)} />
      ))}
    </div>
  );
}

const DOT = [6, 12, 20];
function WidthDot({ index }: { index: number }) {
  return <span aria-hidden="true" className="rounded-full bg-current" style={{ width: DOT[index], height: DOT[index] }} />;
}

export function Toolbar(p: ToolbarProps) {
  const pickColor = (color: number): void => p.onTool({ color, erase: false });
  const actions = (
    <div role="group" aria-label={COPY.tools} className={cx('flex items-center gap-1', p.hand === 'left' && 'flex-row-reverse')}>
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
  const row = (left: ReactNode) => (
    <div data-canvas-kit="tools" className={cx('flex w-full items-center justify-between gap-2', p.hand === 'left' && 'flex-row-reverse')}>
      <div className="flex items-center gap-1">{left}</div>
      {actions}
    </div>
  );

  if (p.kind === 'full') {
    return (
      <div className="@container flex w-full flex-col gap-1.5">
        <Swatches colors={p.colors} tool={p.tool} paper={p.paper} locked={p.locked} onPick={pickColor} />
        {row(
          <div role="group" aria-label={COPY.widths} className="flex items-center gap-1">
            {p.widths.map((i) => (
              <button
                key={i} type="button" className={cx(plainButton, pressed)} aria-label={COPY.widthLabel(i)} disabled={p.locked}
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
        type="button" className={cx(plainButton, 'bg-surface-2')} aria-label={COPY.widthLabel(p.tool.width)}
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
        ref={well} type="button" className={cx(plainButton, 'bg-surface-2')} aria-label={COPY.colorWell(p.tool.color)}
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
          style={p.colors.length === 8 ? { width: 204 } : undefined}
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
