// A QR code drawn as SVG. Always dark ink on a white plate — in both themes — because scanners need it.
import { useMemo } from 'react';
import { finderOrigins, qrDataPath, qrMatrix } from '../logic/qr';

// Fixed colours on purpose (not theme tokens): a QR code must stay dark-on-light to scan in Night Cove too.
const PLATE = '#ffffff';
const INK = '#10343a';
const QUIET = 3;

export function QrCode({ value, size = 208, label }: { value: string; size?: number; label: string }) {
  const { path, n } = useMemo(() => {
    const m = qrMatrix(value);
    return { path: qrDataPath(m), n: m.length };
  }, [value]);
  const span = n + QUIET * 2;
  return (
    <svg
      viewBox={`${-QUIET} ${-QUIET} ${span} ${span}`}
      width={size}
      height={size}
      role="img"
      aria-label={label}
      style={{ display: 'block', borderRadius: 18, background: PLATE }}
    >
      <rect x={-QUIET} y={-QUIET} width={span} height={span} fill={PLATE} />
      <path d={path} fill={INK} shapeRendering="crispEdges" />
      {finderOrigins(n).map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <rect x={x} y={y} width={7} height={7} rx={1.7} fill={INK} />
          <rect x={x + 1} y={y + 1} width={5} height={5} rx={1.1} fill={PLATE} />
          <rect x={x + 2} y={y + 2} width={3} height={3} rx={0.8} fill={INK} />
        </g>
      ))}
    </svg>
  );
}
