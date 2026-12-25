// Suit shapes and small motifs, drawn as paths so they look the same on every phone.
import type { Suit } from '../types';

/** Each path fills a 100 x 100 box. */
export const SUIT_PATHS: Record<Suit, string> = {
  spades:
    'M50 5C53 5 55 8 57 11C64 23 92 38 92 62C92 75 83 83 72 83C65 83 59 80 55.5 75C56 83 58 87 63 91C66 94 65 96 61 96H39C35 96 34 94 37 91C42 87 44 83 44.5 75C41 80 35 83 28 83C17 83 8 75 8 62C8 38 36 23 43 11C45 8 47 5 50 5Z',
  hearts: 'M50 27C53 16 61 9 71 9C84 9 94 19 94 34C94 58 67 76 56 89C52 94 48 94 44 89C33 76 6 58 6 34C6 19 16 9 29 9C39 9 47 16 50 27Z',
  diamonds: 'M50 4C54 4 56 7 58 10C65 22 74 33 85 43C91 48 91 52 85 57C74 67 65 78 58 90C56 93 54 96 50 96C46 96 44 93 42 90C35 78 26 67 15 57C9 52 9 48 15 43C26 33 35 22 42 10C44 7 46 4 50 4Z',
  clubs:
    'M50 4C62 4 71 13 71 25C71 31 69 35 65 39C68 38 70 38 73 38C85 38 95 47 95 60C95 72 85 81 73 81C65 81 59 78 55.5 73C56 82 58 87 63 91C66 94 65 96 61 96H39C35 96 34 94 37 91C42 87 44 82 44.5 73C41 78 35 81 27 81C15 81 5 72 5 60C5 47 15 38 27 38C30 38 32 38 35 39C31 35 29 31 29 25C29 13 38 4 50 4Z',
};

/** A plump five-armed starfish around (50, 53). */
export const STARFISH_PATH = (() => {
  const arms = 5;
  const point = (r: number, turn: number): string => {
    const a = -Math.PI / 2 + turn * 2 * Math.PI;
    return `${(50 + r * Math.cos(a)).toFixed(1)} ${(53 + r * Math.sin(a)).toFixed(1)}`;
  };
  let d = `M${point(24, -0.5 / arms)}`;
  for (let i = 0; i < arms; i++) {
    const t = i / arms;
    // Up one side of the arm, around a soft tip and down the other side to the next notch.
    d += `Q${point(29, t - 0.055)} ${point(43, t - 0.03)}Q${point(52, t)} ${point(43, t + 0.03)}Q${point(29, t + 0.055)} ${point(24, t + 0.5 / arms)}`;
  }
  return `${d}Z`;
})();

/** Inline suit icon that follows the text colour and size. */
export function SuitIcon({ suit, size = '0.85em', color }: { suit: Suit; size?: number | string; color?: string }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" focusable="false" style={{ fill: color ?? 'currentColor', flex: 'none' }}>
      <path d={SUIT_PATHS[suit]} />
    </svg>
  );
}

/** The kit's paw print, used in empty piles. */
export function PawPrint({ size, className }: { size: number; className?: string }) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" focusable="false" className={className} fill="currentColor">
      <path d={PAW_PAD} />
      {PAW_TOES.map(([x, y, rx, ry, turn]) => (
        <ellipse key={x} cx={x} cy={y} rx={rx} ry={ry} transform={`rotate(${turn} ${x} ${y})`} />
      ))}
    </svg>
  );
}

export const PAW_PAD = 'M24 22C31 22 37 28 37 34C37 39 33 41 30 40C26 39 22 39 18 40C15 41 11 39 11 34C11 28 17 22 24 22Z';
export const PAW_TOES: readonly (readonly [number, number, number, number, number])[] = [
  [8.5, 22, 3.6, 4.8, -28],
  [17.5, 13.5, 4, 5.4, -10],
  [30.5, 13.5, 4, 5.4, 10],
  [39.5, 22, 3.6, 4.8, 28],
];
