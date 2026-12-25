// Geometry of the drawn beach: how high the water stands for a point total.
export const W = 320;
/** Beach slope, left (low) to right (high), and where each mark sits on it. */
export const LOW = 118;
export const HIGH = 26;
export const sandY = (x: number): number => LOW - ((LOW - HIGH) * x) / W;
export const BUOYS = [100, 184, 280] as const;

/** Water height for a point total: exactly at a buoy's foot when its mark is reached. */
export function waterLevel(points: number, tiers: readonly [number, number, number]): number {
  const stops: [number, number][] = [
    [0, LOW - 8],
    [tiers[0], sandY(BUOYS[0]) - 3],
    [tiers[1], sandY(BUOYS[1]) - 3],
    [tiers[2], sandY(BUOYS[2]) - 3],
    [28, 22],
  ];
  const p = Math.max(0, Math.min(28, points));
  for (let i = 1; i < stops.length; i++) {
    const [b, yb] = stops[i]!;
    const [a, ya] = stops[i - 1]!;
    if (p <= b) return ya + ((yb - ya) * (p - a)) / (b - a);
  }
  return stops[stops.length - 1]![1];
}
