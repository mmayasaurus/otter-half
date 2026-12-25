import { useMemo } from 'react';
import type { ReactElement } from 'react';
import qrcode from 'qrcode-generator';

const QUIET = 4;

/** One path for all dark modules, runs merged; error correction level M (spec 4.4). */
export function qrPath(text: string): { path: string; size: number } {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const size = qr.getModuleCount();
  let path = '';
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let run = 0;
      while (x + run < size && qr.isDark(y, x + run)) run++;
      if (run) path += `M${x} ${y}h${run}v1h${-run}z`;
      x += run;
    }
  }
  return { path, size };
}

/** Dark on a white plate in both themes: that is what cameras can read. */
export function Qr({ value, label }: { value: string; label: string }): ReactElement {
  const { path, size } = useMemo(() => qrPath(value), [value]);
  const span = size + QUIET * 2;
  return (
    <svg viewBox={`${-QUIET} ${-QUIET} ${span} ${span}`} role="img" aria-label={label} className="mx-auto block w-full max-w-56 rounded-2xl" style={{ background: '#fff' }}>
      <path d={path} fill="#10343a" shapeRendering="crispEdges" />
    </svg>
  );
}
