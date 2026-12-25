// A slow strip of water. Two waves that repeat every 120 units, so the drift has no seam.
import { useReducedMotion } from '@/core/fx';

const WIDTH = 960;
function wave(height: number, crest: number, swing: number): string {
  let d = `M0 ${crest}`;
  for (let x = 0; x < WIDTH; x += 120) d += `c30 ${-swing} 30 ${-swing} 60 0s30 ${swing} 60 0`;
  return `${d}V${height}H0Z`;
}

/** Decoration only. `flat` is the sheltered water of the Lee: no swing, no drift. */
export function WaterLine({ height = 34, flat = false, className }: { height?: number; flat?: boolean; className?: string }) {
  const reduced = useReducedMotion();
  const swing = flat ? 1.5 : 9;
  return (
    <svg
      className={`pcl-water ${className ?? ''}`}
      data-still={flat || reduced ? 'true' : undefined}
      height={height}
      viewBox={`0 0 480 ${height}`}
      preserveAspectRatio="xMinYMin slice"
      aria-hidden="true"
    >
      <path data-layer="back" d={wave(height, height * 0.3, swing * 0.8)} />
      <path data-layer="front" d={wave(height, height * 0.5, swing)} />
    </svg>
  );
}
