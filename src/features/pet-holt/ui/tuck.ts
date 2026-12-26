// A piece on its way out of the room: it shrinks along an arc into the drawer tab it is going to (spec section 8).
import { prefersReducedMotion } from '@/core/fx';

/** `el` is whatever shows the piece right now; the picture that flies is a copy, so the den can redraw at once. */
export function tuckAway(el: Element | null, tab: 'mine' | 'chest'): void {
  const drawer = document.querySelector('[data-testid="drawer"]');
  if (!el || !drawer || prefersReducedMotion() || typeof el.animate !== 'function') return;
  const from = el.getBoundingClientRect();
  const to = drawer.getBoundingClientRect();
  if (!from.width || !to.width) return;
  const copy = el.cloneNode(true) as HTMLElement;
  copy.removeAttribute('data-testid');
  copy.removeAttribute('data-piece');
  copy.removeAttribute('data-hidden');
  copy.removeAttribute('data-selected');
  const flight = document.createElement('div');
  flight.className = 'holt';
  flight.setAttribute('aria-hidden', 'true');
  flight.inert = true;
  Object.assign(flight.style, { position: 'fixed', left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px`, zIndex: '60', pointerEvents: 'none' });
  Object.assign(copy.style, { position: 'absolute', left: '0', top: '0', width: '100%', height: '100%', transform: 'none', transition: 'none' });
  flight.append(copy);
  document.body.append(flight);
  const dx = to.left + to.width * (tab === 'mine' ? 0.25 : 0.75) - from.left - from.width / 2;
  const dy = to.top + 50 - from.top - from.height / 2;
  const move = flight.animate([
    { transform: 'none', opacity: 1 },
    { transform: `translate(${dx * 0.45}px, ${dy * 0.3 - 36}px) scale(0.72)`, opacity: 1, offset: 0.4 },
    { transform: `translate(${dx}px, ${dy}px) scale(0.12)`, opacity: 0.35 },
  ], { duration: 380, easing: 'ease-in' });
  const gone = () => flight.remove();
  move.onfinish = gone;
  move.oncancel = gone;
  setTimeout(gone, 800);
}
