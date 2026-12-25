// Twelve grains of sand, once, where a holdfast took hold. Never drawn with reduced motion.
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { createParticles, themeColors } from '@/core/gamekit';

const W = 140;
const H = 90;
export function SandPuff({ x, y }: { x: number; y: number }): ReactNode {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * ratio;
    canvas.height = H * ratio;
    const colors = themeColors(['shell-soft', 'line-strong']);
    const sand = createParticles({ max: 24 });
    const puff = { x: W / 2, y: H - 14, angle: -Math.PI / 2, spread: 2.6, speed: [30, 90] as [number, number], life: [0.5, 0.95] as [number, number], size: [2, 5] as [number, number], gravity: 120, shape: 'circle' as const };
    sand.emit({ ...puff, count: 8, color: colors['shell-soft'] });
    sand.emit({ ...puff, count: 4, color: colors['line-strong'] });
    let frame = 0;
    let last = performance.now();
    const draw = (t: number): void => {
      sand.update(Math.min(0.05, (t - last) / 1000));
      last = t;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, W, H);
      sand.draw(ctx);
      if (sand.count > 0) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);
  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none absolute" style={{ width: W, height: H, left: x - W / 2, top: y - H + 14 }} />;
}
