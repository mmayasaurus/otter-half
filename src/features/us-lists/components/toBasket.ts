// Settling: a tiny item leaves each folding row and arcs into the basket. Drawn on <body>, so nothing clips it; the
// target is looked up again on every frame because the list is folding underneath it at the same time.
import { prefersReducedMotion } from '@/core/fx';

const FLIGHT_MS = 420;
const STAGGER_MS = 45;
const MOST = 5;

export interface Leaving { from: Element; emoji: string }

/** `within` is the scrolling area: a basket below its edge is reached by dropping out of sight there. */
export function flyToBasket(leaving: readonly Leaving[], target: () => Element | null, within: Element): void {
  if (prefersReducedMotion()) return;
  const flyers = leaving.slice(0, MOST).map(({ from, emoji }, i) => {
    const box = from.getBoundingClientRect();
    const el = document.createElement('span');
    el.setAttribute('aria-hidden', 'true');
    el.textContent = emoji;
    el.style.cssText = 'position:fixed;left:0;top:0;z-index:60;font-size:20px;line-height:1;pointer-events:none;opacity:0';
    return { el, x: box.left + 28, y: box.top + 28, wait: i * STAGGER_MS };
  });
  if (!flyers.length) return;
  document.body.append(...flyers.map((f) => f.el));
  let start: number | undefined;
  const step = (time: number): void => {
    start ??= time;
    const area = within.getBoundingClientRect();
    const box = target()?.getBoundingClientRect();
    let flying = false;
    for (const f of flyers) {
      const t = (time - start - f.wait) / FLIGHT_MS;
      if (t < 1) flying = true;
      if (t < 0) continue;
      if (t >= 1 || !box) {
        f.el.style.opacity = '0';
        continue;
      }
      const toX = box.left + box.width / 2;
      const toY = Math.min(box.top + box.height / 2, area.bottom - 8);
      const e = t * t * (3 - 2 * t);
      const x = f.x + (toX - f.x) * e;
      const y = f.y + (toY - f.y) * e - Math.sin(Math.PI * t) * 56;
      f.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${1.15 - 0.55 * t})`;
      f.el.style.opacity = String(Math.min(1, t * 8, (1 - t) * 5));
    }
    if (flying) requestAnimationFrame(step);
    else for (const f of flyers) f.el.remove();
  };
  requestAnimationFrame(step);
}
