// "It shoots up into the sky": the typed words shrink to a point of light and arc to where the star will be (spec 8.2).
import { haptics, prefersReducedMotion, sfx } from '@/core/fx';

const FLIGHT_MS = 600;

/** Resolves when it has landed. With reduced motion there is no flight, only the sound. */
export async function flyToSky(text: string, from: Element | null, to: Element | null, delay = 0): Promise<void> {
  const land = (): void => {
    sfx.play('pop');
    haptics.light();
  };
  const a = from?.getBoundingClientRect();
  const b = to?.getBoundingClientRect();
  if (!a || !b || prefersReducedMotion() || typeof document.body.animate !== 'function') return land();
  const el = document.createElement('div');
  el.className = 'usw-flight';
  el.setAttribute('aria-hidden', 'true');
  el.textContent = text;
  document.body.appendChild(el);
  const x0 = a.left + Math.min(a.width / 2, 120);
  const y0 = a.top + a.height / 2;
  const x1 = b.left + b.width / 2;
  const y1 = b.top + b.height / 2;
  const at = (x: number, y: number, scale: number): string => `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${scale})`;
  sfx.play('whoosh', { volume: 0.5, delay: delay / 1000 });
  const flight = el.animate([
    { transform: at(x0, y0, 1), opacity: 1, borderRadius: '12px', easing: 'ease-in' },
    { transform: at(x0 + (x1 - x0) * 0.15, y0 - 34, 0.35), opacity: 1, offset: 0.28, easing: 'ease-out' },
    { transform: at(x0 + (x1 - x0) * 0.62, Math.min(y0, y1) - 26, 0.16), opacity: 1, offset: 0.7, easing: 'ease-in' },
    { transform: at(x1, y1, 0.08), opacity: 0.9 },
  ], { duration: FLIGHT_MS, delay, fill: 'both' });
  try {
    await flight.finished;
    land();
  } finally {
    el.remove();
  }
}
