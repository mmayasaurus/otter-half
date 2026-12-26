import { useEffect, useRef } from 'react';
import type { Look } from '../content/looks';
import { drawPearl } from './drawPearl';

/** One pearl, drawn by the same hand as the one in play. Decorative: name it in the text beside it. */
export function PearlIcon({ look, size = 36, dim = false }: { look: Look; size?: number; dim?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = Math.round(size * dpr);
    canvas.height = canvas.width;
    ctx.scale(dpr, dpr);
    // The outline grows with nothing, so it is drawn at the size it has in play and scaled with the pearl.
    const k = size / 26;
    ctx.scale(k, k);
    drawPearl(ctx, 13, 13, 10.5, look);
  }, [look, size]);
  return <canvas ref={ref} aria-hidden="true" className={dim ? 'opacity-35' : undefined} style={{ width: size, height: size }} />;
}
