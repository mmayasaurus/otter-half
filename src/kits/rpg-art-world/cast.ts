// The people of the Gentles as data. A 64 box, bust cropped at 60. Three colours each: body, second, prop.
import type { EyeSpec, Part } from './rig';
import type { CastId } from './types';

export interface Person {
  torso: readonly Part[];
  /** Turns a little with the mood, around its own neck. */
  head: readonly Part[];
  neck: readonly [number, number];
  eyes: EyeSpec;
  /** What they are never seen without. Lowers when they are moved. */
  prop?: readonly Part[];
  /** Blush colour; the prop colour where the second colour would not show. */
  blush: 'second' | 'prop';
  /** For borrowed clothes: middle and half width of the neck, top of the head. */
  wear?: { neck: readonly [number, number, number]; top: readonly [number, number, number] };
}

export const dot = (x: number, y: number, r: number): string => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

const PUFFIN_BODY = 'M14 60C10 60 10 54 12 48C14 40 16 36 16 28C16 17 23 11 32 11C41 11 48 17 48 28C48 36 50 40 52 48C54 54 54 60 50 60Z';
const puffin = (extra: readonly Part[] = []): Pick<Person, 'torso' | 'head' | 'neck' | 'eyes'> => ({
  torso: [
    { d: PUFFIN_BODY, k: 'body' },
    { d: 'M22 59C21 50 25 45 32 45C39 45 43 50 42 59Z', k: 'second' },
    ...extra,
  ],
  head: [
    { d: 'M19 28C19 20 26 16 32 20C38 16 45 20 45 28C45 36 38 40 32 37C26 40 19 36 19 28Z', k: 'second' },
    { d: 'M27 27C28 23.500 36 23.500 37 27L35 36C33.500 38 30.500 38 29 36Z', k: 'prop' },
    { d: 'M28 30.500H36', k: 'ink', w: 1.4 },
  ],
  neck: [32, 40], eyes: { x1: 23.5, x2: 40.5, y: 27.5 },
});

const turtle = (): Pick<Person, 'torso' | 'head' | 'neck' | 'eyes'> => ({
  torso: [
    { d: 'M5 60C3 40 14 25 32 25C50 25 61 40 59 60Z', k: 'second', o: true },
    { d: 'M9 47L18 45L22 32M55 47L46 45L42 32M18 45L15 59M46 45L49 59', k: 'ink', w: 1.4 },
    { d: 'M16 60C16 48 23 43 32 43C41 43 48 48 48 60Z', k: 'body' },
  ],
  head: [
    { d: 'M17 28C17 17 23 11 32 11C41 11 47 17 47 28C47 38 41 46 32 46C23 46 17 38 17 28Z', k: 'body' },
    { d: 'M22 36.500C26 39.500 30 38.500 32 36C34 38.500 38 39.500 42 36.500', k: 'ink', w: 1.5 },
  ],
  neck: [32, 45], eyes: { x1: 24.5, x2: 39.5, y: 28 },
});

/** The old pair: two otters, gone pale round the muzzle. */
const otter = (extra: readonly Part[]): Pick<Person, 'torso' | 'head' | 'neck' | 'eyes'> => ({
  torso: [
    { d: 'M13 60C8 60 8 53 11 49C16 43 22 41 32 41C42 41 48 43 53 49C56 53 56 60 51 60Z', k: 'body' },
    { d: 'M22 60C22 53 26 50 32 50C38 50 42 53 42 60Z', k: 'second' },
  ],
  head: [
    { d: `${dot(13.5, 19.5, 4.6)}${dot(50.5, 19.5, 4.6)}`, k: 'body' },
    { d: 'M32 11C45 11 53 19 53 29.500C53 41 45 47 32 47C19 47 11 41 11 29.500C11 19 19 11 32 11Z', k: 'body' },
    { d: 'M32 27.500C37 27.500 39 31 43.500 32.500C50 35 48 44 41 45C36 46 28 46 23 45C16 44 14 35 20.500 32.500C25 31 27 27.500 32 27.500Z', k: 'second' },
    { d: 'M27.500 31C27.500 28.500 36.500 28.500 36.500 31C36.500 33.500 32 35 32 35C32 35 27.500 33.500 27.500 31Z', k: 'ink' },
    { d: 'M26 38.500C28 41 31 40.500 32 38C33 40.500 36 41 38 38.500M18 37L8 35.500M18 40L9 42M46 37L56 35.500M46 40L55 42', k: 'ink', w: 1.3 },
    ...extra,
  ],
  neck: [32, 47], eyes: { x1: 22.5, x2: 41.5, y: 25 },
});

export const CAST: Record<CastId, Person> = {
  // Runs the galley. Has never once followed a recipe.
  'marigold-bilge': {
    torso: [
      { d: 'M36 50C46 43 38 36 32 32C27 28 27 23 30 18', k: 'body', w: 8, o: true },
      { d: 'M13 60C10 60 8.500 58 9 55C11 46 21 43 32 43C43 43 51 46 53 55C53.500 58 52 60 49 60Z', k: 'second', o: true },
      { d: 'M15 53C22 48 40 48 47 53M20 59L22 54M28 59L29 53.500M36 59L35 53.500M43 59L41 54', k: 'body', w: 1.8 },
    ],
    head: [
      { d: 'M34 12C40 6 46 7 50 12C45 11 41 13 38 17Z', k: 'body' },
      { d: 'M23 15L4 21.500L24 22.500Z', k: 'prop' },
      { d: dot(30, 17, 8.5), k: 'body' },
    ],
    neck: [30, 24], eyes: { x1: 26.5, x2: 33.5, y: 16, r: 1.9 }, blush: 'prop',
    prop: [
      { d: 'M56 58V33', k: 'prop', w: 3, o: true },
      { d: 'M46 23C46 32 50 37 55 37C60 37 64 32 64 23C64 18 46 18 46 23Z', k: 'prop' },
      { d: 'M48.500 23C48.500 20.500 61.500 20.500 61.500 23C61.500 25.500 48.500 25.500 48.500 23Z', k: 'ink' },
      { d: 'M50.500 29.500C51.500 31.500 53.500 32 54.500 30.500', k: 'ink', w: 1.4 },
    ],
  },
  // Junior clerk, senior enthusiast.
  'dabble': {
    torso: [
      { d: 'M14 60C9 60 9 54 12 50C16 45 22 42 32 42C42 42 48 45 52 50C55 54 55 60 50 60Z', k: 'body' },
      { d: 'M17 58C17 53 20 51 23 52M47 58C47 53 44 51 41 52', k: 'second', w: 2 },
    ],
    head: [
      { d: 'M30 16C26 11 30 7 34 9C33 7 38 5 40 9C41 12 38 15 35 17Z', k: 'body' },
      { d: 'M32 14C44 14 50 22 50 31C50 41 42 46 32 46C22 46 14 41 14 31C14 22 20 14 32 14Z', k: 'body' },
      { d: 'M23 35C26 31.500 38 31.500 41 35C42 39 36 42 32 42C28 42 22 39 23 35Z', k: 'second', o: true },
      { d: 'M24.500 36.500C28 38 36 38 39.500 36.500', k: 'ink', w: 1.4 },
      { d: 'M18.500 35.500C20 34 21.500 35 20.800 36.800C22 38.500 19.500 40 18.500 38.500C16.800 38.500 17 36 18.500 35.500Z', k: 'ink' },
    ],
    neck: [32, 46], eyes: { x1: 24, x2: 40, y: 27 }, blush: 'second',
    prop: [
      { d: 'M44 30C45 18 52 7 61 3C64 14 58 25 47 32Z', k: 'prop' },
      { d: 'M43 34C47 26 52 17 58 9M50 22L56 21M53 16L58 15', k: 'ink', w: 1.3 },
    ],
  },
  // The shop is wherever he is. So is the sale.
  'barnaby-crank': {
    torso: [
      { d: 'M24 60C16 46 20 26 36 23C52 20 61 34 60 48C59.500 56 56 60 50 60Z', k: 'second', o: true },
      { d: 'M52 46C52 40 43 40 43 46C43 53 55 53 55 44C55 36 45 34 40 38', k: 'ink', w: 1.6 },
      { d: 'M24 22L30 9H54L62 22Z', k: 'prop' },
      { d: 'M31.500 21.500L35.500 9.500H40.500L39 21.500ZM47 21.500L46 9.500H50.500L54.500 21.500Z', k: 'paper' },
      { d: 'M23.500 22C23.500 28 31.300 28 31.300 22C31.300 28 39 28 39 22C39 28 46.800 28 46.800 22C46.800 28 54.600 28 54.600 22C54.600 28 62.400 28 62.400 22Z', k: 'prop' },
    ],
    head: [
      { d: 'M12 48V38M24 48V38', k: 'body', w: 4.6, o: true },
      { d: 'M8 60C3 60 3 53 6 49C10 44 26 43 33 48C39 52 40 60 34 60Z', k: 'body' },
      { d: `${dot(12, 35.5, 5)}${dot(24, 35.5, 5)}`, k: 'paper', o: true },
    ],
    neck: [22, 58], eyes: { x1: 12, x2: 24, y: 36 }, blush: 'prop',
    prop: [
      { d: 'M36 55C41 54 43 51 42 47', k: 'body', w: 5, o: true },
      { d: 'M35 45C30 38 34 31 40 32L39.500 38L45.500 33.500C51 37 49 47 42.500 48.500C39 49 36.500 47.500 35 45Z', k: 'body' },
    ],
  },
  // Captain of the ferry. The hat is regulation; the angle is hers.
  'oona-tack': {
    torso: [
      { d: 'M13 60C7 60 7 52 10 48C15 41 24 39 34 39C45 39 53 43 56 50C58 55 57 60 52 60Z', k: 'body' },
      { d: 'M17 59C16 54 18 50 22 48M48 59C49 54 47 50 43 48', k: 'second', w: 2 },
    ],
    head: [
      { d: 'M27 44C24 38 22 32 22 26C22 17 28 12 35 12C43 12 48 18 47 26C46 33 45 38 47 44Z', k: 'body' },
      { d: 'M27 28L3 31C3 42 12 49 22 47C29 45 32 38 32 31Z', k: 'second', o: true },
      { d: 'M27 30.500L4 33', k: 'ink', w: 1.5 },
    ],
    neck: [36, 44], eyes: { x1: 28, x2: 40, y: 24.5, r: 2.1 }, blush: 'second',
    prop: [
      { d: 'M21 15C18 6 28 0 38 3C48 5 52 11 48 18Z', k: 'prop' },
      { d: 'M18 15.500C24 12.500 40 14 49 18L48 21C38 17.500 28 16.500 19 18.500Z', k: 'prop' },
      { d: dot(34, 9.3, 2.4), k: 'second' },
    ],
  },
  // Has a leaflet about that.
  'sorrel-quay': {
    torso: [
      { d: 'M14 60C8 60 8 53 11 49C15 43 20 40 32 40C44 40 49 43 53 49C56 53 56 60 50 60Z', k: 'body' },
      { d: 'M24 60C24 54 27 51 32 51C37 51 40 54 40 60Z', k: 'second' },
    ],
    head: [
      { d: 'M20 44C16 38 16 32 17 26C18 17 24 11 32 11C40 11 46 17 47 26C48 32 48 38 44 44Z', k: 'body' },
      { d: 'M22 33C22 27.500 29 27.500 32 31C35 27.500 42 27.500 42 33C42 39 36 41 32 38C28 41 22 39 22 33Z', k: 'second' },
      { d: `M29 29C29 27 35 27 35 29C35 31 32 32.500 32 32.500C32 32.500 29 31 29 29Z${dot(26, 34, 0.8)}${dot(28.5, 36.3, 0.8)}${dot(35.5, 36.3, 0.8)}${dot(38, 34, 0.8)}`, k: 'ink' },
    ],
    neck: [32, 44], eyes: { x1: 24.5, x2: 39.5, y: 24 }, blush: 'second',
    prop: [
      { d: 'M32 47.500L23 43V52ZM32 47.500L41 43V52Z', k: 'prop' },
      { d: 'M49 24L60 21L63 38L52 41Z', k: 'paper', o: true },
      { d: 'M52.500 28L58.500 26.400M53.200 31.500L59.200 29.900M53.900 35L57.500 34', k: 'ink', w: 1.3 },
      { d: 'M53 56C59 53 60 47 57 41', k: 'body', w: 5.500, o: true },
    ],
  },
  // Everything in triplicate, everything on time.
  'postmaster-hawser': {
    ...puffin(), blush: 'prop',
    prop: [
      { d: 'M49 57C56 55 58 50 56 44', k: 'body', w: 5, o: true },
      { d: 'M53 38V33C50 30 52 25.500 56 25.500C60 25.500 62 30 59 33V38Z', k: 'prop' },
      { d: 'M49 37.500H63V44H49Z', k: 'prop' },
    ],
  },
  // Measures twice. Then once more, for the pleasure of it.
  'bosun-thistle': {
    torso: [
      { d: 'M17 60C11 60 11 54 14 50C19 44 25 42 34 42C43 42 48 45 51 50C54 54 54 60 48 60Z', k: 'body' },
      { d: 'M25 60C25 53 28 50 33 50C38 50 42 53 42 60Z', k: 'second' },
    ],
    head: [
      { d: 'M27 46C27 40 24 36 23 30C22 20 27 14 34 14C42 14 46 20 45 28C44 36 41 40 42 46Z', k: 'body' },
      { d: 'M25 29L1 33.500L26 34Z', k: 'second', o: true },
      { d: 'M26 21.500C28 19 31 19 33 20.500M37 20.500C39 19 41.500 19.500 43 21.500', k: 'second', w: 2 },
      { d: 'M34 14.500V17.500M38.500 15.500L38 18M29.500 15.500L30 18', k: 'ink', w: 1.3 },
    ],
    neck: [34, 44], eyes: { x1: 30, x2: 39.5, y: 26 }, blush: 'prop',
    prop: [
      { d: 'M25 43C29 48 40 48 44 43M26 45V58M42 45L45 56', k: 'prop', w: 4.4, o: true },
      { d: 'M25 49H27M25 53H27M42.300 49.500L44.200 49M43.200 53L45.200 52.500M31 47.500V45.500M35 47.800V45.800M39 47V45', k: 'ink', w: 1.2 },
    ],
  },
  // Tied the first line. Would do it the same way, only slower.
  'hale-oarlock': {
    ...otter([{ d: 'M18.500 19C20.500 16.500 24 16 27 17.500M37 17.500C40 16 43.500 16.500 45.500 19', k: 'second', w: 3 }]),
    blush: 'prop',
    prop: [
      { d: 'M50 41C58 40 62 46.500 60 52C58 58 50 58 47 52.500C45 49 45 42 50 41Z', k: 'prop', w: 4, o: true },
      { d: 'M45 43C53 42 57 48.500 55 54C53 60 45 60 42 54.500C40 51 40 44 45 43Z', k: 'prop', w: 4, o: true },
    ],
  },
  // Kept the light. Says it was no trouble.
  'hartley-splice': {
    ...otter([
      { d: 'M27 12.500C28 7 31 9 32 5.500C33.500 9 37 7.500 37 12.500Z', k: 'second', o: true },
      { d: `${dot(22.5, 25, 5.8)}${dot(41.5, 25, 5.8)}M28.300 24Q32 21.500 35.700 24M16.700 24L12 22M47.300 24L52 22`, k: 'ink', w: 1.6 },
    ]),
    blush: 'second',
    prop: [
      { d: 'M46 42C46 35 58 35 58 42', k: 'ink', w: 1.8 },
      { d: 'M45 45H59V57H45Z', k: 'prop' },
      { d: 'M43.500 46.500L47 41.500H57L60.500 46.500ZM43.500 55.500H60.500V60H43.500Z', k: 'body' },
      { d: 'M52 47.500V54.500', k: 'paper', w: 2.6 },
    ],
  },
};

export { puffin, turtle };
