// Canvas Kit — a small still picture of a drawing, from a Drawing or from an encoded string.
import { useLayoutEffect, useMemo, useRef } from 'react';
import { cx } from '@/core/ui';
import { tryDecodeDrawing } from './codec';
import { LIMITS, PAPER } from './constants';
import { normalizeDrawing } from './drawing';
import { makeFrame, renderStroke } from './render';
import { usePaper } from './theme';
import type { Drawing, DrawingThumbProps } from './types';

function readDrawing(source: Drawing | string): Drawing | null {
  if (typeof source === 'string') return tryDecodeDrawing(source);
  try {
    return normalizeDrawing(source);
  } catch {
    return null;
  }
}

export function DrawingThumb({ drawing: source, size, alt, paper: wanted, className }: DrawingThumbProps) {
  const paper = usePaper(wanted);
  const drawing = useMemo(() => readDrawing(source), [source]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const aspect = drawing?.aspect ?? 1;
  const height = size / aspect;

  useLayoutEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx || !drawing || !(size > 0)) return;
    const dpr = Math.min(window.devicePixelRatio || 1, LIMITS.DPR_CAP);
    el.width = Math.round(size * dpr);
    el.height = Math.round(height * dpr);
    ctx.setTransform(el.width / size, 0, 0, el.height / height, 0, 0);
    const frame = makeFrame({ x: 0, y: 0, width: size }, aspect, paper, 1, size < 96 ? 1.5 : 1);
    for (const s of drawing.strokes) renderStroke(ctx, s, frame);
  }, [drawing, size, height, aspect, paper]);

  return (
    <span
      className={cx('relative inline-block shrink-0 overflow-hidden align-middle ring-1 ring-line ring-inset', className)}
      style={{ width: size, height, backgroundColor: PAPER[paper], borderRadius: Math.min(22, Math.max(6, size * 0.12)) }}
      role={alt ? 'img' : undefined}
      aria-label={alt || undefined}
      aria-hidden={alt ? undefined : true}
      data-canvas-kit="thumb"
    >
      {drawing ? (
        <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 size-full" />
      ) : (
        <svg viewBox="0 0 48 48" aria-hidden="true" data-canvas-kit="squiggle" className="absolute inset-[22%] size-[56%] text-ink-3 opacity-60">
          <path
            d="M5 30c4-14 9-15 10-7s-3 13 3 11 6-19 11-18-1 17 5 16 5-9 9-11"
            fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"
          />
        </svg>
      )}
    </span>
  );
}
