// Where pebbles lie in a pit. The same pit always looks the same: positions come from the index and the seed.
export const MAX_DRAWN_PEBBLES = 12;
export const PEBBLE_R = 13;

export function pebblePositions(count: number, seed: number, rx: number, ry: number): { x: number; y: number; tint: number }[] {
  // Whole pebbles stay inside the rim, even in a narrow store.
  const [mx, my] = [Math.max(0, rx - PEBBLE_R - 3), Math.max(0, ry - PEBBLE_R - 3)];
  const place = (v: number, max: number): number => Math.round(Math.min(max, Math.max(-max, v)) * 10) / 10;
  const k = Math.min(MAX_DRAWN_PEBBLES, Math.max(0, Math.floor(count)));
  return Array.from({ length: k }, (_, i) => {
    const d = 0.72 * Math.sqrt((i + 0.5) / k);
    const a = 2.39996 * i + 1.7 * seed;
    return { x: place(Math.cos(a) * d * rx, mx), y: place(Math.sin(a) * d * ry, my), tint: (i + seed) % 4 };
  });
}
