// An icon that flies from where it was to where it is worn. Decoration only: nothing waits for it.
import { prefersReducedMotion } from '@/core/fx';

export const FLY_MS = 260;
export const slotTarget = (slot: string): string => `[data-slot-tile="${slot}"]`;

export function flyIcon(from: Element | null, target: string): void {
  const art = from?.querySelector('svg');
  if (!art || prefersReducedMotion() || typeof art.animate !== 'function') return;
  const start = art.getBoundingClientRect();
  const copy = document.createElement('div');
  copy.setAttribute('aria-hidden', 'true');
  copy.className = 'gear-fly';
  Object.assign(copy.style, { left: `${start.left}px`, top: `${start.top}px`, width: `${start.width}px`, height: `${start.height}px` });
  copy.append(art.cloneNode(true));
  document.body.append(copy);
  // the screen below may still be closing a dialog, so the landing place is measured one frame later
  requestAnimationFrame(() => {
    const end = document.querySelector(target)?.getBoundingClientRect();
    if (!end || start.width === 0) { copy.remove(); return; }
    const [dx, dy] = [end.left + end.width / 2 - start.left - start.width / 2, end.top + end.height / 2 - start.top - start.height / 2];
    const move = copy.animate([
      { transform: 'none' },
      { transform: `translate(${dx * 0.55}px, ${dy * 0.55 - 36}px) scale(1.12)`, offset: 0.55 },
      { transform: `translate(${dx}px, ${dy}px) scale(${Math.max(0.3, end.width / start.width) * 0.8})` },
    ], { duration: FLY_MS, easing: 'cubic-bezier(0.4, 0, 0.3, 1)' });
    move.onfinish = move.oncancel = () => copy.remove();
  });
}
