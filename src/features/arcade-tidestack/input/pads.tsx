// Thumb pads: real buttons that answer on pointer down, slide between left and right, and repeat while held.

import { useRef, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { ArrowDown, ArrowDownToLine, ArrowLeft, ArrowRight, RotateCcw, RotateCw, Shell } from 'lucide-react';
import { cx } from '@/core/ui';
import { COPY } from '../content';
import { IN } from '../rules';

export interface PadsProps {
  mirrored: boolean;
  onPress: (code: number) => void;
  onRelease: (code: number) => void;
}

const codeAt = (x: number, y: number, inside: HTMLElement): number => {
  const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-pad]');
  return el && inside.contains(el) ? Number(el.dataset.pad) : 0;
};
const isSide = (code: number): boolean => code === IN.LEFT || code === IN.RIGHT;

export function Pads({ mirrored, onPress, onRelease }: PadsProps) {
  const bar = useRef<HTMLDivElement>(null);
  const held = useRef(new Map<number, number>());

  const show = (code: number, on: boolean): void => {
    bar.current?.querySelector(`[data-pad="${code}"]`)?.toggleAttribute('data-on', on);
  };
  const press = (pointer: number, code: number): void => {
    held.current.set(pointer, code);
    show(code, true);
    onPress(code);
  };
  const release = (pointer: number): void => {
    const code = held.current.get(pointer);
    if (code === undefined) return;
    held.current.delete(pointer);
    if ([...held.current.values()].includes(code)) return; // another finger still holds it
    show(code, false);
    onRelease(code);
  };

  const down = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const code = codeAt(e.clientX, e.clientY, e.currentTarget);
    if (!code) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    press(e.pointerId, code);
  };
  const move = (e: ReactPointerEvent<HTMLDivElement>): void => {
    const now = held.current.get(e.pointerId);
    if (now === undefined || !isSide(now)) return;
    const next = codeAt(e.clientX, e.clientY, e.currentTarget);
    if (next === now || !isSide(next)) return;
    release(e.pointerId);
    press(e.pointerId, next);
  };
  const up = (e: ReactPointerEvent<HTMLDivElement>): void => release(e.pointerId);

  const pad = (code: number, label: string, icon: ReactNode, look: string): ReactNode => (
    <button
      type="button" aria-label={label} data-pad={code}
      className={cx(
        'flex min-h-[56px] min-w-[56px] touch-none items-center justify-center rounded-control border-2 border-line-strong text-ink shadow-card',
        'data-[on]:translate-y-0.5 data-[on]:border-tone data-[on]:bg-tone data-[on]:text-tone-ink data-[on]:shadow-none', look,
      )}
      // Pointer taps have already been handled; this is Enter, Space or a screen reader.
      onClick={(e) => {
        if (e.detail !== 0) return;
        onPress(code);
        onRelease(code);
      }}
    >
      {icon}
    </button>
  );

  return (
    <div
      ref={bar} data-testid="ts-pads" role="group" aria-label={COPY.controls.pads}
      className={cx('flex w-full flex-none touch-none select-none items-stretch justify-between gap-[8px] px-[12px] pt-[8px] pb-[12px]', mirrored && 'flex-row-reverse')}
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up}
    >
      <div className="grid min-w-0 max-w-[152px] flex-1 grid-cols-2 grid-rows-[64px_56px] gap-[8px]">
        {pad(IN.LEFT, COPY.pads.left, <ArrowLeft size={28} aria-hidden="true" />, 'bg-surface')}
        {pad(IN.RIGHT, COPY.pads.right, <ArrowRight size={28} aria-hidden="true" />, 'bg-surface')}
        {pad(IN.DOWN, COPY.pads.down, <ArrowDown size={26} aria-hidden="true" />, 'col-span-2 bg-surface')}
      </div>
      <div className={cx('grid min-w-0 max-w-[156px] flex-1 grid-cols-[minmax(56px,60fr)_minmax(56px,88fr)] grid-rows-[64px_56px] gap-[8px]', mirrored && '[direction:rtl]')}>
        {pad(IN.CCW, COPY.pads.ccw, <RotateCcw size={24} aria-hidden="true" />, 'bg-surface')}
        {pad(IN.CW, COPY.pads.cw, <RotateCw size={32} aria-hidden="true" />, 'bg-tone-soft')}
        {pad(IN.POCKET, COPY.pads.pocket, <Shell size={24} aria-hidden="true" />, 'bg-surface')}
        {pad(IN.DROP, COPY.pads.drop, <ArrowDownToLine size={28} aria-hidden="true" />, 'bg-surface')}
      </div>
    </div>
  );
}
