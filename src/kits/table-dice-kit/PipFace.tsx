// Pips only: no die body, transparent background. The die faces and both halves of a domino are drawn from it.
import type { ReactElement } from 'react';

const LOW = 26;
const MID = 50;
const HIGH = 74;
export const PIP_RADIUS = 8.5;

const TL = [LOW, LOW], TC = [MID, LOW], TR = [HIGH, LOW];
const ML = [LOW, MID], C = [MID, MID], MR = [HIGH, MID];
const BL = [LOW, HIGH], BC = [MID, HIGH], BR = [HIGH, HIGH];
const SIX = [TL, ML, BL, TR, MR, BR];

/** Pip centres for 0..9 on a 100 × 100 face. */
export const PIPS: readonly (readonly (readonly number[])[])[] = [
  [],
  [C],
  [TL, BR],
  [TL, C, BR],
  [TL, TR, BL, BR],
  [TL, TR, C, BL, BR],
  SIX,
  [...SIX, C],
  [...SIX, TC, BC],
  [TL, TC, TR, ML, C, MR, BL, BC, BR],
];

/** A big centred numeral, for faces above nine and for tiny dice when numbers are on. */
export function Numeral({ value, color, height = 46 }: { value: number; color: string; height?: number }): ReactElement {
  // Lining figures are about 0.7 em tall, so the font size follows from the height wanted.
  const fontSize = height / 0.7;
  return (
    <text
      x={50}
      y={50 + height / 2}
      textAnchor="middle"
      fontSize={fontSize}
      fontWeight={700}
      fill={color}
      className="font-display"
      style={{ fontVariantNumeric: 'lining-nums' }}
      textLength={value > 9 ? Math.min(66, fontSize * 1.1) : undefined}
      lengthAdjust="spacingAndGlyphs"
    >
      {value}
    </text>
  );
}

/** The marks of one face, for use inside a 100 × 100 SVG. */
export function PipMarks({ value, color }: { value: number; color: string }): ReactElement {
  if (value > 9) return <Numeral value={value} color={color} />;
  return (
    <>
      {(PIPS[value] ?? []).map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={PIP_RADIUS} fill={color} />
      ))}
    </>
  );
}

export interface PipFaceProps {
  value: number;
  /** Width and height in CSS px. */
  size: number;
  /** Default `currentColor`. */
  color?: string;
  /** Hide it from assistive tech (the value is said elsewhere). */
  decorative?: boolean;
}

export function PipFace({ value, size, color = 'currentColor', decorative }: PipFaceProps): ReactElement {
  const label = value === 1 ? '1 pip' : value >= 1 ? `${value} pips` : 'blank';
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className="block shrink-0"
      {...(decorative ? { 'aria-hidden': true } : { role: 'img', 'aria-label': label })}
    >
      <PipMarks value={value} color={color} />
    </svg>
  );
}
