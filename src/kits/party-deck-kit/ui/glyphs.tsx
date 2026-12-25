// The kit's own small drawings, in currentColor so that they follow the theme.
import type { SVGProps } from 'react';

type Glyph = SVGProps<SVGSVGElement>;
const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round',
  'aria-hidden': true } as const;

/** A stretch of picket fence. */
export function FenceGlyph(p: Glyph) {
  return (
    <svg viewBox="0 0 24 24" width="1em" height="1em" {...line} {...p}>
      <path d="M4 20V8l2-3 2 3v12zM10 20V8l2-3 2 3v12zM16 20V8l2-3 2 3v12z" />
      <path d="M2 11.5h2M8 11.5h2M14 11.5h2M20 11.5h2M2 16h2M8 16h2M14 16h2M20 16h2" />
    </svg>
  );
}

/** A folded paper boat. */
export function BoatGlyph(p: Glyph) {
  return (
    <svg viewBox="0 0 24 24" width="1em" height="1em" {...line} {...p}>
      <path d="M2.5 13h19l-3.6 5.5H6.1z" fill="currentColor" fillOpacity=".18" />
      <path d="M12 4.5 7 13h10z" fill="currentColor" fillOpacity=".18" />
      <path d="M12 4.5V13" />
    </svg>
  );
}

/** A corked bottle with a rolled note inside, lying on its side. */
export function BottleGlyph(p: Glyph) {
  return (
    <svg viewBox="0 0 64 40" width="1.6em" height="1em" fill="none" aria-hidden {...p}>
      <path d="M6 13c0-4 3-7 7-7h22c5 0 7 5 12 5h6v18h-6c-5 0-7 5-12 5H13c-4 0-7-3-7-7z" fill="currentColor" fillOpacity=".16"
        stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" />
      <rect x="53" y="13" width="8" height="14" rx="2.4" className="fill-shell" />
      <rect x="14" y="13" width="22" height="14" rx="3" className="fill-surface" stroke="currentColor" strokeWidth="2" />
      <path d="M19 18h12M19 22.5h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M12 10.5h12" className="stroke-surface" strokeWidth="2.4" strokeLinecap="round" opacity=".8" />
    </svg>
  );
}
