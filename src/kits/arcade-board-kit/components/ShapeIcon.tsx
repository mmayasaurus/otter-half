// A small SVG of a driftwood shape, for trays, next queues and the visible lumber pile.

import { PLANK_COLORS, lighten, type PlankTone } from '../palette';
import { SHAPE_TONE, shapeSize, type Shape, type ShapeId } from '../shapes';

export interface ShapeIconProps {
  shape: Shape;
  /** Cell edge in CSS px. Default 10. */
  cell?: number;
  /** Default: the library tone of the shape (SHAPE_TONE), or 'honey' for a custom shape. */
  tone?: PlankTone;
  /** Draw at 35%: used up, or not available now. */
  dim?: boolean;
  /** Default the shape's name. Pass "" when decorative. */
  label?: string;
  className?: string;
}

export function ShapeIcon({ shape, cell = 10, tone, dim = false, label, className }: ShapeIconProps) {
  const { w, h } = shapeSize(shape);
  const color = PLANK_COLORS[tone ?? SHAPE_TONE[shape.id as ShapeId] ?? 'honey'];
  // Pulled toward the text colour, so a pearl icon stands out on a cream card and a tar one on a night card.
  const edge = `color-mix(in srgb, ${color.dark} 55%, var(--color-ink))`;
  const text = label ?? shape.name;
  const a11y = text === '' ? ({ 'aria-hidden': true } as const) : ({ role: 'img', 'aria-label': text } as const);
  // Drawn at 10 units per cell; strokes stay in proportion.
  return (
    <svg
      {...a11y}
      className={className}
      width={w * cell}
      height={h * cell}
      viewBox={`0 0 ${w * 10} ${h * 10}`}
      focusable="false"
      style={{ display: 'inline-block', flexShrink: 0, verticalAlign: 'middle', opacity: dim ? 0.35 : 1 }}
    >
      {shape.cells.map(([c, r]) => (
        <g key={`${c},${r}`} transform={`translate(${c * 10} ${r * 10})`}>
          <rect x="0.7" y="0.7" width="8.6" height="8.6" rx="1.8" fill={color.base} stroke={color.dark} strokeWidth="0.9" style={{ stroke: edge }} />
          <path d="M2.4 2.6 H7.4" stroke={lighten(color.base, 0.45)} strokeWidth="0.9" strokeLinecap="round" />
          <path d="M2.6 6 H7.4" stroke={color.dark} strokeOpacity="0.45" strokeWidth="0.8" strokeLinecap="round" />
        </g>
      ))}
    </svg>
  );
}
