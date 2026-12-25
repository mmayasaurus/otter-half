// floatText(): a little number or word that rises from a spot and fades ("+5", "Nice!").
// A throw-away DOM element positioned over the page; it removes itself and never blocks touches.

import { prefersReducedMotion } from './motion';

export interface FloatTextOptions {
  /** CSS colour. Default: the theme's accent colour. */
  color?: string;
  /** Font size in CSS px. Default 22. */
  size?: number;
  /** How far it rises, CSS px. Default 56. */
  rise?: number;
  /** Lifetime in ms. Default 900. */
  duration?: number;
  /** Extra class names for the element (Tailwind utilities work). */
  className?: string;
  /** CSS z-index. Default 2147483001 (just above `celebrate`). */
  zIndex?: number;
}

export type FloatTarget = Element | { x: number; y: number } | null | undefined;

/**
 * Show rising text at an element's centre or at a viewport point (CSS px).
 *
 *     floatText('+5', buttonEl);
 *     floatText('Combo ×3', { x: e.clientX, y: e.clientY }, { color: 'var(--color-shell)' });
 */
export function floatText(text: string | number, target: FloatTarget, options: FloatTextOptions = {}): void {
  try {
    if (typeof document === 'undefined' || !document.body) return;
    let x: number;
    let y: number;
    if (target && typeof (target as Element).getBoundingClientRect === 'function') {
      const r = (target as Element).getBoundingClientRect();
      x = r.left + r.width / 2;
      y = r.top + r.height / 2;
    } else if (target && typeof (target as { x: unknown }).x === 'number' && typeof (target as { y: unknown }).y === 'number') {
      x = (target as { x: number }).x;
      y = (target as { y: number }).y;
    } else {
      x = window.innerWidth / 2;
      y = window.innerHeight / 2;
    }
    // Keep it on screen even when the source sits against an edge.
    x = Math.min(window.innerWidth - 16, Math.max(16, x));
    y = Math.min(window.innerHeight - 8, Math.max(28, y));

    const el = document.createElement('div');
    el.textContent = String(text);
    el.setAttribute('aria-hidden', 'true');
    el.dataset.fx = 'float-text';
    if (options.className) el.className = options.className;
    const s = el.style;
    s.position = 'fixed';
    s.left = `${x}px`;
    s.top = `${y}px`;
    s.zIndex = String(options.zIndex ?? 2147483001);
    s.pointerEvents = 'none';
    s.whiteSpace = 'nowrap';
    s.fontFamily = "var(--font-display, 'Fraunces Variable', Georgia, serif)";
    s.fontWeight = '800';
    s.fontSize = `${options.size ?? 22}px`;
    s.lineHeight = '1';
    s.color = options.color ?? 'var(--color-accent, #f47c6b)';
    // A soft halo in the surface colour keeps it readable on any background, in both themes.
    s.textShadow =
      '0 1px 0 var(--color-surface, #fffaf2), 0 -1px 0 var(--color-surface, #fffaf2), 1px 0 0 var(--color-surface, #fffaf2), -1px 0 0 var(--color-surface, #fffaf2), 0 2px 6px rgba(0,0,0,0.18)';
    s.transform = 'translate(-50%, -50%)';
    s.willChange = 'transform, opacity';
    document.body.appendChild(el);

    const duration = Math.max(200, options.duration ?? 900);
    const rise = options.rise ?? 56;
    const remove = () => el.remove();
    const reduced = prefersReducedMotion();
    const frames: Keyframe[] = reduced
      ? [
          { opacity: 0, transform: 'translate(-50%, -50%)' },
          { opacity: 1, transform: 'translate(-50%, -50%)', offset: 0.15 },
          { opacity: 1, transform: 'translate(-50%, -50%)', offset: 0.7 },
          { opacity: 0, transform: 'translate(-50%, -50%)' },
        ]
      : [
          { opacity: 0, transform: 'translate(-50%, -50%) scale(0.6)' },
          { opacity: 1, transform: `translate(-50%, calc(-50% - ${rise * 0.25}px)) scale(1.15)`, offset: 0.18 },
          { opacity: 1, transform: `translate(-50%, calc(-50% - ${rise * 0.7}px)) scale(1)`, offset: 0.65 },
          { opacity: 0, transform: `translate(-50%, calc(-50% - ${rise}px)) scale(0.96)` },
        ];
    if (typeof el.animate === 'function') {
      const animation = el.animate(frames, { duration, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)', fill: 'forwards' });
      animation.onfinish = remove;
      animation.oncancel = remove;
    }
    // Always remove on a timer as well: animations do not finish in a hidden tab.
    setTimeout(remove, duration + 120);
  } catch {
    /* decoration only */
  }
}
