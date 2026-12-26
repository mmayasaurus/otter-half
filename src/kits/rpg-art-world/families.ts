// The eight Loose End families as data: shapes, anchors, object variants. Drawn in a 64 box, facing left, ground at 58.
import type { FamilyId } from './types';
import type { EyeSpec, Part } from './rig';

export interface FamilyArt {
  float: boolean;
  /** Ink line work under the body: legs and feet. */
  legs?: string;
  eyes: EyeSpec;
  /** Stands on the ground line at the foot of the top-knot. */
  knot: readonly [number, number];
  mark: readonly [number, number];
  hat: readonly [number, number];
  /** Middle of the wind-up key, which turns while winding up. */
  key?: readonly [number, number];
  squint?: boolean;
  brow?: boolean;
  variants: Record<string, readonly Part[]>;
  defaultVariant: string;
}

const only = (parts: readonly Part[]): Pick<FamilyArt, 'variants' | 'defaultVariant'> => ({ variants: { plain: parts }, defaultVariant: 'plain' });
const GEAR = [
  [-0.22, -1], [0.22, -1], [0.32, -0.62], [0.6, -0.55], [0.98, -0.69], [1, -0.3], [0.7, 0], [1, 0.3], [0.98, 0.69], [0.6, 0.55], [0.32, 0.62], [0.22, 1],
  [-0.22, 1], [-0.32, 0.62], [-0.6, 0.55], [-0.98, 0.69], [-1, 0.3], [-0.7, 0], [-1, -0.3], [-0.98, -0.69], [-0.6, -0.55], [-0.32, -0.62],
] as const;
const ring = (cx: number, cy: number, r: number): string => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

/** A small six-toothed wheel. Straight lines only, so it needs no trigonometry at run time. */
const gear = (cx: number, cy: number, r: number): string => `M${GEAR.map(([x, y]) => `${Math.round((cx + x * r) * 100) / 100} ${Math.round((cy + y * r) * 100) / 100}`).join('L')}Z`;

export const FAMILY_ART: Record<FamilyId, FamilyArt> = {
  // A rope that stood up and lost its place.
  'ravels': {
    float: false,
    eyes: { x1: 33.8, x2: 40, y: 35.5, r: 2.1 }, knot: [35, 17], mark: [30, 49], hat: [24, 18],
    ...only([
      { d: 'M42 14C46 12 49 13 51 10M43 15C47 16 50 18 53 17M41 13C42 9 45 8 45 5', k: 'detail', w: 3, o: true },
      { d: 'M46 54C34 57 22 56 22 51C22 44 41 44 37 34C34 26 23 31 25 23C27 16 38 19 42 14', k: 'body', w: 12, o: true },
      { d: 'M37 57.500L42 51M27 56L31 49.500M37 46L30 42.500M23 20L29 26M34 13.500L36 20.500', k: 'shade', w: 1.8 },
      { d: 'M44 51.500C47 52 48.500 53 49.500 55', k: 'detail', w: 2.4 },
    ]),
  },
  // Things that got left on a bench, up on their own two feet.
  'left-behinds': {
    float: false, legs: 'M27 42V57H22.500M36 42V57H31.500',
    eyes: { x1: 27.5, x2: 36.5, y: 28 }, knot: [40, 13], mark: [35, 38], hat: [27.5, 13],
    variants: {
      sock: [
        { d: 'M23 13H42V31C42 41 36 47 25 47H21C13 47 11 38 17 35C21 33 23 31 23 27Z', k: 'body' },
        { d: 'M22 11.500H43V18.500H22Z', k: 'detail', o: true },
        { d: 'M14.500 38.500C16 36 19 37 20 40C20.500 43 19 45.500 16.500 45.500C13.500 44.500 13.500 40.500 14.500 38.500Z', k: 'detail' },
      ],
      mitten: [
        { d: 'M22 42V33C15 33 11 28 13 24C15 20 20 21 22 25C22 16 27 11 33 11C40 11 44 16 44 24V42Z', k: 'body' },
        { d: 'M20.500 38.500H45.500V46.500H20.500Z', k: 'detail', o: true },
        { d: 'M27 40.500V44.500M33 40.500V44.500M39 40.500V44.500', k: 'shade', w: 1.6 },
      ],
      // To what, nobody has said.
      key: [
        { d: 'M27 40H36V52H27ZM36 43H43V48H36Z', k: 'body' },
        { d: 'M32 11C42 11 47 18 47 26C47 35 41 42 32 42C23 42 17 35 17 26C17 18 22 11 32 11Z', k: 'body' },
        { d: 'M32 13.500V18', k: 'detail', w: 4 },
        { d: 'M21 33C22.500 36 25 38 28 39', k: 'detail', w: 2.4 },
      ],
      // Shut, and just about dry.
      umbrella: [
        { d: 'M32 14V5.500', k: 'detail', w: 3, o: true },
        { d: 'M25 13H39C43 21 45.500 32 46 44L39 40.500L32 45L25 40.500L18 44C18.500 32 21 21 25 13Z', k: 'body' },
        { d: 'M28.500 15C26.500 20 25 24 24.500 25M35.500 15C37.500 20 39 24 39.500 25M25 32.500V39M39 32.500V39', k: 'shade', w: 1.8 },
        { d: 'M23.500 34.500Q32 38 41 34.500', k: 'detail', w: 2.6 },
      ],
      // Page 112.
      leaf: [
        { d: 'M18 12L22 13.500L25 11.500H38L46 19.500V47L42 45.500L38 47.500L33 45.500L28 47.500L23 45.500L18 47Z', k: 'detail', o: true },
        { d: 'M38 11.500V19.500H46Z', k: 'body' },
        { d: 'M22.500 36H41M22.500 40.500H36', k: 'body', w: 2.2 },
        { d: 'M23 19.500H33', k: 'body', w: 2.2 },
      ],
      // Has a return address. Is not going to it.
      trunk: [
        { d: 'M26 16C26 9.500 37 9.500 37 16', k: 'detail', w: 3, o: true },
        { d: 'M16 15H47C50 15 52 17 52 20V46C52 48.500 50 50 47 50H16C13 50 11 48.500 11 46V20C11 17 13 15 16 15Z', k: 'body' },
        { d: 'M17 16V49M46.500 16V49', k: 'detail', w: 3.6 },
        { d: 'M12 34H51', k: 'shade', w: 2.4 },
        { d: 'M28 32H36V40H28Z', k: 'detail', o: true },
      ],
    },
    defaultVariant: 'sock',
  },
  // Something somebody said, still going round.
  'murmurs': {
    float: true,
    eyes: { x1: 26, x2: 38, y: 27 }, knot: [45, 14], mark: [47, 38], hat: [25, 13],
    ...only([
      { d: 'M24 13H40C48 13 53 18 53 25V31C53 38 48 43 40 43H28C27 48 23 52 17 54C19 50 19 47 18.500 42C14 40 11 36 11 31V25C11 18 16 13 24 13Z', k: 'body' },
      { d: `${ring(24, 36, 2)}${ring(32, 36, 2)}${ring(40, 36, 2)}`, k: 'detail' },
    ]),
  },
  // Weather with feelings about it.
  'squalls': {
    float: true, brow: true,
    eyes: { x1: 25, x2: 37, y: 33 }, knot: [43, 18], mark: [47, 37], hat: [26, 17],
    ...only([
      { d: 'M23 49L20.500 54M32 49L29.500 56M41 49L38.500 54', k: 'detail', w: 3, o: true },
      { d: 'M18 44C10 44 7 37 11 32C13 28 17 27 19 28C19 19 26 15 32 18C38 12 47 16 47 24C54 23 58 29 56 36C55 41 51 44 46 44Z', k: 'body' },
      { d: 'M15 37C16 40 19 41 23 41M50 29C52 30 52.500 33 51 35', k: 'shade', w: 2 },
    ]),
  },
  // Held on. Still holding on.
  'clingers': {
    float: false, squint: true,
    eyes: { x1: 26, x2: 37, y: 43 }, knot: [38, 25], mark: [44, 49], hat: [28, 24],
    ...only([
      { d: 'M9 57C10 52 13 51 14 48C15 33 23 23 32 23C41 23 49 33 50 48C51 51 54 52 55 57Z', k: 'body' },
      { d: 'M23 30C20 34 18.500 39 18 45M32 27V36M41 30C44 34 45.500 39 46 45', k: 'detail', w: 2.6 },
      { d: 'M14 56C15 53 18 53 20 55C22 52.500 25 52.500 27 55C29 52.500 33 52.500 35 55C37 52.500 41 52.500 43 55C45 53 49 53 50 56', k: 'shade', w: 1.8 },
    ]),
  },
  // Will be along presently.
  'dawdles': {
    float: false,
    eyes: { x1: 11.8, x2: 20.2, y: 35.5, r: 1.8 }, knot: [40, 20], mark: [50, 47], hat: [16, 32],
    ...only([
      { d: 'M13 47L12 38M19 47L20 38', k: 'body', w: 4.4, o: true },
      { d: 'M52 57H16C9 57 7 51 10 47C12 44 18 43 23 47L55 51C59 53 57 57 52 57Z', k: 'body' },
      { d: ring(38, 35, 16), k: 'shade', o: true },
      { d: `${ring(12, 35.5, 3.5)}${ring(20, 35.5, 3.5)}`, k: 'detail', o: true },
      { d: 'M38 36C40 34 37 31 34.500 33C31 36 34 42 39 41.500C46 41 47 31 41 27.500C34 24 26 29 26.500 37', k: 'detail', w: 3.2 },
    ]),
  },
  // The same thing, again, slightly wider each time.
  'reruns': {
    float: false,
    legs: 'M26 49V57H21.500M38 49V57H33.500',
    eyes: { x1: 28, x2: 36, y: 30.5 }, knot: [44, 13], mark: [47, 43], hat: [27.5, 11.5],
    ...only([
      { d: ring(32, 30.5, 20.5), k: 'body' },
      { d: ring(32, 30.5, 16), k: 'shade' },
      { d: ring(32, 30.5, 13.4), k: 'body' },
      { d: ring(32, 30.5, 9.6), k: 'detail' },
      { d: 'M14 27C15.500 20 20 15.500 26 13.500M50 34C48.500 41 44 45.500 38 47.500', k: 'detail', w: 1.8 },
    ]),
  },
  // Still ticking.
  'tin-things': {
    float: false, legs: 'M24 53V57H19.500M40 53V57H35.500', key: [54, 37],
    eyes: { x1: 25, x2: 37, y: 34 }, knot: [24, 23], mark: [42, 48], hat: [36, 21],
    variants: {
      windup: [
        { d: 'M18 22H44C47 22 49 24 49 27V49C49 52 47 54 44 54H18C15 54 13 52 13 49V27C13 24 15 22 18 22Z', k: 'body' },
        { d: 'M21 44H36M21 48H36', k: 'shade', w: 2.2 },
        { d: `${ring(17.5, 26.5, 1.3)}${ring(44.5, 26.5, 1.3)}`, k: 'detail' },
      ],
      // Early, as ever.
      alarm: [
        { d: 'M14 24C10 19 14 13 20 14C23 14.500 24 17 24 19ZM48 24C52 19 48 13 42 14C39 14.500 38 17 38 19Z', k: 'detail', o: true },
        { d: 'M31 18C43 18 49 26 49 36C49 47 42 54 31 54C20 54 13 47 13 36C13 26 19 18 31 18Z', k: 'body' },
        { d: 'M31 22.500V25.500M17.500 36H20.500M41.500 36H44.500', k: 'shade', w: 2.2 },
        { d: 'M31 42V47.500L26 49', k: 'shade', w: 2.2 },
      ],
      // Has been over it all again, from the start.
      thinker: [
        { d: 'M18 22H44C47 22 49 24 49 27V49C49 52 47 54 44 54H18C15 54 13 52 13 49V27C13 24 15 22 18 22Z', k: 'body' },
        { d: gear(21, 45.5, 5.2), k: 'detail' },
        { d: gear(31.5, 48, 4), k: 'detail' },
        { d: gear(17.5, 27, 3), k: 'detail' },
      ],
      // It is fine. It is probably fine.
      kettle: [
        { d: 'M15 33C9 33 10 25 4.500 24L6.500 19.500C13 21 12 27 18 28Z', k: 'body' },
        { d: 'M20 24H42C49 30 51 41 46 50C45 53 43 54 40 54H22C19 54 17 53 16 50C11 41 13 30 20 24Z', k: 'body' },
        { d: 'M18 24.500C20 19 42 19 44 24.500ZM29.500 19C28.500 15 33.500 15 32.500 19Z', k: 'detail', o: true },
        { d: 'M19 44C20 47 21.500 48.500 23 49.500', k: 'shade', w: 2.2 },
      ],
    },
    defaultVariant: 'windup',
  },
};
/** The wind-up key, drawn around its own middle so it can turn. */
export const KEY: readonly Part[] = [
  { d: 'M-5 0H1', k: 'shade', w: 2.6, o: true },
  { d: 'M1 0C1 -6 8 -8 8 -3C8 -1 6 0 4 0C6 0 8 1 8 3C8 8 1 6 1 0Z', k: 'detail', o: true },
];

/** One mark per tier, in a 10-unit box around its middle. The hat sits on its brim. */
export const TIER_MARKS: Record<1 | 2 | 3 | 4, { fill: string; ink?: string; line?: string; at: 'mark' | 'hat' }> = {
  1: { at: 'mark', fill: 'M-4 -3.500L3.500 -4.500L4.500 3L-3 4Z', ink: 'M-1 -5.800V-3M5.500 -1H3.200M1 5.200V2.600M-5.200 0.800H-3' },
  2: { at: 'mark', fill: 'M0 0L-5.200 -3.800V3.800ZM0 0L5.200 -3.800V3.800ZM-1.500 -1.500H1.500V1.500H-1.500Z' },
  3: { at: 'hat', fill: 'M-6.500 0H6.500V1.500H-6.500ZM-4 0V-5C-4 -6.500 4 -6.500 4 -5V0Z', ink: 'M-4 -1.800H4' },
  4: { at: 'mark', fill: '', line: 'M-4 -5L0.500 -1.500L-1.500 1.500L4 5' },
};
