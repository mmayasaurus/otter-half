// The thumb zone: tools, undo, the comfort action, the large-text line reader and the cursor pad.
import type { ReactNode } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, CircleDot, Eye, PawPrint, Pencil, Redo2, Undo2, Waves } from 'lucide-react';
import { Button, IconButton, SegmentedControl, cx } from '@/core/ui';
import type { ComfortLevel } from '@/kits/arcade-kit';
import { clueOf, clueText, lineName, type Axis, type Clues } from '../logic/clues';
import type { ShowAxis } from '../logic/layout';
import type { Tool } from '../logic/play';

export function LineReader({ clues, grain, showAxis, partnerName, message }: {
  clues: Clues; grain: number | null; showAxis: ShowAxis; partnerName: string; message?: ReactNode;
}) {
  const size = clues.rows.length;
  const part = (axis: Axis, index: number): string => {
    const theirs = showAxis === (axis === 'row' ? 'cols' : 'rows');
    return `${lineName(axis, index)} · ${theirs ? `${partnerName}'s` : clueText(clueOf(clues, axis, index))}`;
  };
  return (
    <div className="flex min-h-9 flex-wrap items-center justify-center gap-x-5 px-4 py-1 text-center text-[1.0625rem] font-bold leading-tight nums" data-testid="ss-reader">
      {message ?? (grain === null ? <span className="text-ink-2">Touch a grain to read its line</span> : (
        <>
          <span>{part('row', Math.floor(grain / size))}</span>
          <span>{part('col', grain % size)}</span>
        </>
      ))}
    </div>
  );
}

export function ToolBar({ tool, onTool, canUndo, canRedo, onUndo, onRedo, comfort, onAsk, mirror, pad, disabled }: {
  tool: Tool; onTool: (tool: Tool) => void; canUndo: boolean; canRedo: boolean; onUndo: () => void; onRedo: () => void;
  comfort: ComfortLevel; onAsk: () => void; mirror: boolean; pad: ReactNode; disabled: boolean;
}) {
  return (
    <div className="flex flex-none flex-col gap-2 px-3 pb-3 pt-1" data-testid="ss-tools">
      {pad}
      <div className={cx('flex items-center gap-2', mirror && 'flex-row-reverse')}>
        {!pad && (
          <SegmentedControl<Tool>
            label="Tool" size="lg" className="min-w-0 flex-1" value={tool} onChange={onTool}
            options={[{ value: 'trace', label: 'Trace', icon: Pencil }, { value: 'pebble', label: 'Pebble', icon: CircleDot }]}
          />
        )}
        <div className={cx('flex flex-none gap-1', pad && 'flex-1')}>
          <IconButton label="Undo" icon={Undo2} variant="soft" disabled={!canUndo || disabled} onClick={onUndo} />
          <IconButton label="Redo" icon={Redo2} variant="soft" disabled={!canRedo || disabled} onClick={onRedo} />
        </div>
        {comfort === 'calm' && <Button variant="secondary" icon={PawPrint} disabled={disabled} onClick={onAsk} className="flex-none">Sniff</Button>}
        {comfort === 'rolling' && (
          <Button variant="secondary" icon={pad ? Waves : Eye} disabled={disabled} onClick={onAsk} className="flex-none" aria-label="Tide check">Check</Button>
        )}
      </div>
    </div>
  );
}

export function CursorPad({ onMove, onApply, mirror }: { onMove: (dCol: number, dRow: number) => void; onApply: (tool: Tool) => void; mirror: boolean }) {
  const key = (label: string, icon: typeof ArrowUp, col: number, row: number, place: string): ReactNode => (
    <IconButton label={label} icon={icon} variant="soft" className={cx('size-12', place)} onClick={() => onMove(col, row)} />
  );
  return (
    <div className={cx('flex items-center justify-between gap-4', mirror && 'flex-row-reverse')} data-testid="ss-pad">
      <div className="grid grid-cols-3 grid-rows-2 gap-1">
        {key('Up', ArrowUp, 0, -1, 'col-start-2')}
        {key('Left', ArrowLeft, -1, 0, 'col-start-1 row-start-2')}
        {key('Down', ArrowDown, 0, 1, 'col-start-2 row-start-2')}
        {key('Right', ArrowRight, 1, 0, 'col-start-3 row-start-2')}
      </div>
      <div className="flex flex-1 flex-col gap-1">
        <Button block className="h-12" icon={Pencil} onClick={() => onApply('trace')}>Trace</Button>
        <Button block className="h-12" variant="secondary" icon={CircleDot} onClick={() => onApply('pebble')}>Pebble</Button>
      </div>
    </div>
  );
}
