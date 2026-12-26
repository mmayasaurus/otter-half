// The clue numbers around the sand. Real text and real buttons, placed by the same layout as the canvas.
import { memo } from 'react';
import { Check } from 'lucide-react';
import { cx } from '@/core/ui';
import { clueOf, clueText, colLetter, lineName, lineOf, type Axis, type Clues } from '../logic/clues';
import { clueWidth, type ShowAxis, type SketchLayout } from '../logic/layout';
import { clueMarks } from '../logic/marks';

interface HeaderProps {
  axis: Axis; index: number; clue: readonly number[]; line: string; layout: SketchLayout; hiddenAxis: boolean; active: boolean; lit: boolean;
  flagLines: boolean; labels: boolean; onTap?: (axis: Axis, index: number) => void;
}

/** `line` is the row or column as a string, so a header re-renders only when its own line changes. */
const Header = memo(function Header({ axis, index, clue, line, layout, hiddenAxis, active, lit, flagLines, labels, onTap }: HeaderProps) {
  const { cell, step, font, gridX, gridY, gutterW, gutterH } = layout;
  const marks = clueMarks(clue, [...line].map(Number));
  const row = axis === 'row';
  const place = row
    ? { left: 0, top: gridY + index * cell, width: gutterW, height: cell }
    : { top: 0, left: gridX + index * cell, height: gutterH, width: cell };
  const name = lineName(axis, index);
  const label = row ? String(index + 1) : colLetter(index);
  const off = marks.lineOff && flagLines && !hiddenAxis;
  return (
    <button
      type="button" tabIndex={-1} onClick={onTap && (() => onTap(axis, index))}
      aria-label={hiddenAxis ? name : `${name}, clue ${clueText(clue)}${marks.lineDone ? ', finished' : ''}`}
      data-done={marks.lineDone && !hiddenAxis ? 'true' : undefined}
      className={cx(
        'absolute flex items-center rounded-md nums', row ? 'justify-end pr-1' : 'flex-col justify-end pb-0.5',
        lit ? 'bg-accent-soft' : active && 'bg-surface-2', active || lit ? 'font-extrabold' : 'font-bold',
      )}
      style={{ ...place, fontSize: font, lineHeight: `${step}px` }}
    >
      {(hiddenAxis || (labels && !marks.lineDone)) && (
        <span className={cx('absolute font-bold text-ink-3', hiddenAxis ? 'inset-0 flex items-center justify-center text-xs' : row ? 'left-0 text-[9px]' : 'top-0 text-[9px] leading-none')}>
          {label}
        </span>
      )}
      {!hiddenAxis && (
        <>
          {marks.lineDone && (
            <Check
              aria-hidden="true" size={11} strokeWidth={3.5}
              className={cx('absolute text-good', row ? (labels ? 'left-[-1px]' : 'left-[-9px]') : labels ? 'top-[-1px]' : 'top-[-9px]')}
            />
          )}
          <span className={cx('flex', row ? 'flex-row' : 'flex-col', off && 'underline decoration-primary decoration-wavy decoration-2 underline-offset-2')}>
            {(clue.length ? clue : [0]).map((n, k) => (
              <span
                key={k} className={cx('text-center', marks.lineDone || marks.done[k] ? 'text-ink-3 opacity-70' : 'text-ink')}
                style={row ? { width: clueWidth(n, step) } : { height: step + 1 }}
              >
                {n}
              </span>
            ))}
          </span>
        </>
      )}
    </button>
  );
});

export function ClueGutter({ layout, clues, cells, showAxis, active, flagLines, labels, hidden, highlight, onTap }: {
  layout: SketchLayout; clues: Clues; cells: Uint8Array; showAxis: ShowAxis; active: number | null; flagLines: boolean; labels: boolean;
  hidden: boolean; highlight: { axis: Axis; index: number } | null; onTap?: (axis: Axis, index: number) => void;
}) {
  const { size } = layout;
  return (
    <div className={cx('transition-opacity duration-300', hidden && 'pointer-events-none opacity-0')} aria-hidden={hidden}>
      {(['row', 'col'] as const).flatMap((axis) => Array.from({ length: size }, (_, index) => (
        <Header
          key={`${axis}${index}`} axis={axis} index={index} clue={clueOf(clues, axis, index)} line={lineOf(cells, size, axis, index).join('')}
          layout={layout} hiddenAxis={showAxis === (axis === 'row' ? 'cols' : 'rows')} flagLines={flagLines} labels={labels} onTap={onTap}
          active={active !== null && (axis === 'row' ? Math.floor(active / size) : active % size) === index}
          lit={highlight?.axis === axis && highlight.index === index}
        />
      )))}
    </div>
  );
}
