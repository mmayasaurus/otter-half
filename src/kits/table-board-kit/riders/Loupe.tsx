// R2: a round lens above the finger, for boards whose cells are smaller than a fingertip (spec 4.7).
import type { ReactElement, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { LensView } from './press';

export const LENS_PX = 112;
const ZOOM = 2.2;
const AWAY = 92;
const NEAR_TOP = 156;
const MARGIN = 8;

/** Centre of the lens in the viewport: above the finger, or beside it near the top of the screen. */
export function lensPlace(x: number, y: number, viewW: number, viewH: number): { x: number; y: number } {
  const half = LENS_PX / 2;
  const fit = (v: number, size: number): number => Math.min(size - MARGIN - half, Math.max(MARGIN + half, v));
  if (y < NEAR_TOP) return { x: fit(x < viewW / 2 ? x + AWAY : x - AWAY, viewW), y: fit(y, viewH) };
  return { x: fit(x, viewW), y: fit(y - AWAY, viewH) };
}

export function Loupe({ lens, unitsPerPx, layers, children }: { lens: LensView; unitsPerPx: number; layers: readonly string[]; children?: ReactNode }): ReactElement {
  const at = lensPlace(lens.clientX, lens.clientY, window.innerWidth, window.innerHeight);
  const span = (LENS_PX / ZOOM) * unitsPerPx;
  return createPortal(
    <div
      aria-hidden="true" data-tb-loupe=""
      className="pointer-events-none fixed z-50 overflow-hidden rounded-full border-4 border-surface bg-surface-2 shadow-pop"
      style={{ width: LENS_PX, height: LENS_PX, left: at.x - LENS_PX / 2, top: at.y - LENS_PX / 2 }}
    >
      <svg width="100%" height="100%" viewBox={`${lens.x * unitsPerPx - span / 2} ${lens.y * unitsPerPx - span / 2} ${span} ${span}`} className="block">
        {layers.map((id) => <use key={id} href={`#${id}`} />)}
        {children}
      </svg>
    </div>,
    document.body,
  );
}
