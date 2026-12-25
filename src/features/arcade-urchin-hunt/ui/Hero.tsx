// The lobby's tide pool: two urchins asleep under the water, and both of us peering in.
import { useEffect, useRef } from 'react';
import { useMe, usePartner } from '@/core/sdk';
import { onThemeChange, themeColors } from '@/core/gamekit';
import { useReducedMotion } from '@/core/fx';
import { BOT_OTTER_COLORS, boardTheme, drawArcadeOtter, otterColors } from '@/kits/arcade-board-kit';
import { INK_TOKENS, drawKelp, drawSnore, drawUrchin } from './art';

const W = 340;
const H = 132;

export function Hero() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const me = useMe();
  const partner = usePartner();
  const still = useReducedMotion();
  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return undefined;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    el.width = W * dpr;
    el.height = H * dpr;
    let colors = themeColors(INK_TOKENS);
    let extra = themeColors(['primary-soft', 'shell-soft']);
    let raf = 0;
    let last = 0;
    const draw = (t: number): void => {
      const night = boardTheme() === 'night';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      // Rock rim, then the water.
      ctx.fillStyle = colors['line-strong'];
      ctx.beginPath();
      ctx.ellipse(W / 2, 92, 128, 36, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = extra['shell-soft'];
      ctx.beginPath();
      ctx.ellipse(W / 2, 90, 124, 33, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(W / 2, 92, 112, 27, 0, 0, Math.PI * 2);
      ctx.fillStyle = night ? '#1d5a66' : '#8fd0cf';
      ctx.fill();
      ctx.clip();
      ctx.strokeStyle = 'rgba(255,255,255,.4)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const y = 78 + i * 13;
        const shift = still ? 0 : Math.sin(t / 1400 + i) * 8;
        ctx.beginPath();
        ctx.moveTo(70 + i * 22 + shift, y);
        ctx.quadraticCurveTo(95 + i * 22 + shift, y - 5, 120 + i * 22 + shift, y);
        ctx.stroke();
      }
      ctx.restore();
      drawKelp(ctx, 150, 62, 38, colors.good, { sway: still ? 0 : Math.sin(t / 1100) * 0.05 });
      drawUrchin(ctx, 128, 95, 17, 'asleep', colors);
      drawUrchin(ctx, 212, 98, 14, 'asleep', colors);
      if (!still) {
        drawSnore(ctx, 124, 64, 34, colors, 'Georgia, serif', (t % 3600) / 2400);
        drawSnore(ctx, 206, 70, 30, colors, 'Georgia, serif', ((t + 1700) % 3600) / 2400);
      }
      const breath = still ? 0 : (Math.sin(t / 900) + 1) / 2;
      drawArcadeOtter(ctx, 44, 66, 82, 'aim', otterColors(me), { breath });
      drawArcadeOtter(ctx, W - 44, 66, 82, partner ? 'aim' : 'sleep', partner ? otterColors(partner) : BOT_OTTER_COLORS, { flip: true, breath: 1 - breath });
    };
    const loop = (t: number): void => {
      if (t - last > 66) {
        last = t;
        draw(t);
      }
      raf = requestAnimationFrame(loop);
    };
    draw(0);
    if (!still) raf = requestAnimationFrame(loop);
    const off = onThemeChange(() => {
      colors = themeColors(INK_TOKENS);
      extra = themeColors(['primary-soft', 'shell-soft']);
      draw(performance.now());
    });
    return () => {
      cancelAnimationFrame(raf);
      off();
    };
  }, [me, partner, still]);
  return (
    <div className="flex justify-center overflow-hidden">
      <canvas ref={canvas} style={{ width: '100%', maxWidth: W, aspectRatio: `${W} / ${H}` }} role="img" aria-label="Two otters peering into a tide pool where urchins are asleep" />
    </div>
  );
}
