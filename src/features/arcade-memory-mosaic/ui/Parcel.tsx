import { useEffect, useRef } from 'react';
import { cx } from '@/core/ui';
import { WRAP_PAPER, drawParcel } from '../render/wraps';
import type { WrapId } from '../types';

/** A wrapped picture (or just its paper), filling its parent. */
export function Parcel({ wrap, plain = false, className }: { wrap: WrapId; plain?: boolean; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    const paint = (): void => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (!w || !h) return;
      const k = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(w * k);
      canvas.height = Math.round(h * k);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.scale(k, k);
      if (plain) WRAP_PAPER[wrap](ctx, w, h);
      else drawParcel(ctx, wrap, w, h);
    };
    const observer = new ResizeObserver(paint);
    observer.observe(canvas);
    return () => {
      observer.disconnect();
      canvas.width = 0;
    };
  }, [wrap, plain]);
  return <canvas ref={ref} aria-hidden="true" className={cx('block size-full', className)} />;
}
