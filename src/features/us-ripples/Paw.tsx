import type { ReactElement } from 'react';

/** A paw print, drawn: four toe beans and a pad. `warm` puts a glow around it. */
export function Paw({ color, size = 48, warm, outline, className }: { color: string; size?: number; warm?: boolean; outline?: boolean; className?: string }): ReactElement {
  const paint = outline ? { fill: 'none', stroke: color, strokeWidth: 3, strokeDasharray: '5 5' } : { fill: color };
  return (
    <svg aria-hidden="true" viewBox="0 0 100 100" width={size} height={size} className={className} style={warm ? { filter: `drop-shadow(0 0 ${Math.round(size / 9)}px color-mix(in oklab, ${color} 60%, transparent))` } : undefined}>
      <g {...paint}>
        <ellipse cx="22" cy="46" rx="10" ry="13" transform="rotate(-24 22 46)" />
        <ellipse cx="40" cy="27" rx="10.5" ry="14" transform="rotate(-8 40 27)" />
        <ellipse cx="61" cy="27" rx="10.5" ry="14" transform="rotate(8 61 27)" />
        <ellipse cx="79" cy="46" rx="10" ry="13" transform="rotate(24 79 46)" />
        <path d="M50 48c14 0 27 12 27 25 0 9-7 14-14 13-5-.6-8-2-13-2s-8 1.400-13 2c-7 1-14-4-14-13 0-13 13-25 27-25Z" />
      </g>
    </svg>
  );
}
