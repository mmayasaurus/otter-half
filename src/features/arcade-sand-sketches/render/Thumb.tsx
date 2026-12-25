import { useEffect, useRef } from 'react';
import { cx } from '@/core/ui';
import type { Picture } from './palette';

/** A finished picture, one canvas pixel per grain and scaled up crisp. Give it a `label` unless its title is next to it. */
export function Thumb({ picture, className, label }: { picture: Picture; className?: string; label?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { size } = picture;
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = picture.paper;
    ctx.fillRect(0, 0, size, size);
    picture.colors.forEach((color, i) => {
      if (!color) return;
      ctx.fillStyle = color;
      ctx.fillRect(i % size, Math.floor(i / size), 1, 1);
    });
  }, [picture, size]);
  return (
    <canvas
      ref={ref} width={size} height={size} className={cx('block aspect-square', className)} style={{ imageRendering: 'pixelated' }}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    />
  );
}
