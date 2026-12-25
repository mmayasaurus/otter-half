// Photo viewer geometry. Offsets are in px from the centre of the stage.
export interface View { s: number; x: number; y: number }
export const ZOOM_MAX = 4;
export const ZOOM_TAP = 2.5;

/** Scale to `s` while the point under (px, py) stays where it is. */
export function zoomAt(v: View, s: number, px: number, py: number): View {
  const to = Math.min(ZOOM_MAX, Math.max(1, s));
  const k = to / v.s;
  return { s: to, x: px - (px - v.x) * k, y: py - (py - v.y) * k };
}

/** Keep the photo's edges from coming inside the stage; a photo smaller than the stage stays centred. */
export function clampView(v: View, stage: { w: number; h: number }, photo: { w: number; h: number }): View {
  const fit = Math.min(stage.w / photo.w, stage.h / photo.h);
  const spareX = Math.max(0, (photo.w * fit * v.s - stage.w) / 2);
  const spareY = Math.max(0, (photo.h * fit * v.s - stage.h) / 2);
  const within = (n: number, spare: number): number => (spare === 0 ? 0 : Math.min(spare, Math.max(-spare, n)));
  return { s: v.s, x: within(v.x, spareX), y: within(v.y, spareY) };
}
