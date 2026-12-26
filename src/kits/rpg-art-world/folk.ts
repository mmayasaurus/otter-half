// Locals: one shape per species, four borrowed extras, four tints. Plus the hooded islander nobody has drawn yet.
import { dot, puffin } from './cast';
import type { Person } from './cast';
import type { Part } from './rig';
import type { FolkSpecies } from './types';

export const FOLK: Partial<Record<FolkSpecies, Person>> = {
  urchin: {
    torso: [],
    head: [
      { d: 'M16 50L7 53M14 42L4 40M17 33L9 26M24 26L20 17M32 24V14M40 26L44 17M47 33L55 26M50 42L60 40M48 50L57 53', k: 'body', w: 5.6, o: true },
      { d: 'M32 22C44 22 51 31 51 41C51 53 44 60 32 60C20 60 13 53 13 41C13 31 20 22 32 22Z', k: 'body' },
      { d: 'M32 60C24 60 19 56 18 51C23 47 41 47 46 51C45 56 40 60 32 60Z', k: 'second' },
    ],
    neck: [32, 58], eyes: { x1: 25, x2: 39, y: 42 }, blush: 'second',
    wear: { neck: [32, 51, 18], top: [32, 23, 12] },
  },
  frog: {
    torso: [
      { d: 'M15 60C9 60 9 54 12 50C17 46 47 46 52 50C55 54 55 60 49 60Z', k: 'body' },
      { d: 'M23 60C23 55 27 53 32 53C37 53 41 55 41 60Z', k: 'second' },
    ],
    head: [
      { d: 'M16 27C14 17 30 16 30 25H34C34 16 50 17 48 27C54 29 57 35 56 41C55 48 46 51 32 51C18 51 9 48 8 41C7 35 10 29 16 27Z', k: 'body' },
      { d: 'M11 42C18 47 46 47 53 42C51 48 44 50.500 32 50.500C20 50.500 13 48 11 42Z', k: 'second' },
      { d: 'M10.500 41.500C18 46.500 46 46.500 53.500 41.500M30 36V36.500M34 36V36.500', k: 'ink', w: 1.500 },
    ],
    neck: [32, 50], eyes: { x1: 23, x2: 41, y: 26 }, blush: 'second',
    wear: { neck: [32, 51, 16], top: [32, 24, 9] },
  },
  puffin: { ...puffin(), blush: 'prop', wear: { neck: [32, 43, 16], top: [32, 13, 12] } },
  gull: {
    torso: [
      { d: 'M14 60C8 60 8 53 11 49C15 43 22 40 32 40C42 40 49 43 53 49C56 53 56 60 50 60Z', k: 'body' },
      { d: 'M14 59.500C9 59 9 53 12 49.500C15 46 19 44 22 44C25 49 25 55 24 59.500ZM50 59.500C55 59 55 53 52 49.500C49 46 45 44 42 44C39 49 39 55 40 59.500Z', k: 'second' },
    ],
    head: [
      { d: 'M22 45C18 38 17 33 18 27C19 18 25 13 32 13C39 13 45 18 46 27C47 33 46 38 42 45Z', k: 'body' },
      { d: 'M26.500 31C29 28.500 35 28.500 37.500 31L33.500 39.500C32.500 41 30.500 40.500 30 39Z', k: 'prop' },
    ],
    neck: [32, 44], eyes: { x1: 24.5, x2: 39.5, y: 26 }, blush: 'prop',
    wear: { neck: [32, 44, 14], top: [32, 15, 11] },
  },
  crab: {
    torso: [
      { d: 'M13 48C8 46 6 42 8 38M51 48C56 46 58 42 56 38', k: 'body', w: 4.6, o: true },
      { d: 'M5 38C-1 30 3 23 9 24L9 31L14.500 26C18 31 15 39 10 40C8 40 6.500 39.500 5 38ZM59 38C65 30 61 23 55 24L55 31L49.500 26C46 31 49 39 54 40C56 40 57.500 39.500 59 38Z', k: 'body' },
    ],
    head: [
      { d: 'M25 38V30M39 38V30', k: 'body', w: 4.6, o: true },
      { d: 'M32 35C46 35 54 41 54 49C54 56 46 60 32 60C18 60 10 56 10 49C10 41 18 35 32 35Z', k: 'body' },
      { d: 'M17 54C22 57.500 42 57.500 47 54M20 41C22 40 24 39.500 26 39.300', k: 'second', w: 2.4 },
      { d: `${dot(25, 28, 5)}${dot(39, 28, 5)}`, k: 'second', o: true },
    ],
    neck: [32, 58], eyes: { x1: 25, x2: 39, y: 28.5 }, blush: 'second',
    wear: { neck: [32, 47, 17], top: [32, 36, 9] },
  },
};

/** Someone this build has not met: a rounded hood and two kind dots. */
export const ISLANDER: Person = {
  torso: [{ d: 'M14 60C8 60 8 53 11 49C15 43 22 41 32 41C42 41 49 43 53 49C56 53 56 60 50 60Z', k: 'body' }],
  head: [
    { d: 'M32 9C44 9 50 20 50 31C50 40 43 47 32 47C21 47 14 40 14 31C14 20 22 13 28 12C27 9 29 7 32 9Z', k: 'body' },
    { d: 'M32 18C40 18 44 24 44 31C44 38 39 42 32 42C25 42 20 38 20 31C20 24 24 18 32 18Z', k: 'second', o: true },
  ],
  neck: [32, 46], eyes: { x1: 26.5, x2: 37.5, y: 30 }, blush: 'prop',
  wear: { neck: [32, 46, 15], top: [32, 13, 12] },
};

/** Borrowed clothes: 1 scarf, 2 flat cap, 3 round spectacles, 4 satchel. */
export function wearing(n: 1 | 2 | 3 | 4, who: Person): Part[] {
  const [nx, ny, nw] = who.wear?.neck ?? [32, 46, 15];
  const [tx, ty, tw] = who.wear?.top ?? [32, 13, 12];
  if (n === 1) {
    return [
      { d: `M${nx + 6} ${ny + 3}L${nx + 9} ${Math.min(ny + 13, 58)}`, k: 'prop', w: 5.4, o: true },
      { d: `M${nx - nw} ${ny - 1}C${nx - nw / 2} ${ny + 5} ${nx + nw / 2} ${ny + 5} ${nx + nw} ${ny - 1}`, k: 'prop', w: 5.4, o: true },
    ];
  }
  if (n === 2) {
    return [
      { d: `M${tx - tw - 1} ${ty + 2}C${tx - tw - 1} ${ty - 8} ${tx + tw - 2} ${ty - 10} ${tx + tw + 1} ${ty + 1}C${tx + tw / 2} ${ty + 4} ${tx - tw / 2} ${ty + 4} ${tx - tw - 1} ${ty + 2}Z`, k: 'prop' },
      { d: `M${tx - tw - 5} ${ty + 4}C${tx - tw} ${ty - 1} ${tx - 3} ${ty - 1} ${tx + 1} ${ty + 3}C${tx - 5} ${ty + 6} ${tx - tw} ${ty + 6} ${tx - tw - 5} ${ty + 4}Z`, k: 'prop' },
    ];
  }
  if (n === 3) {
    const { x1, x2, y } = who.eyes;
    const mid = (x1 + x2) / 2;
    return [{ d: `${dot(x1, y, 5.4)}${dot(x2, y, 5.4)}M${mid - 1.5} ${y - 1}Q${mid} ${y - 2.4} ${mid + 1.5} ${y - 1}`, k: 'prop', w: 2.4, o: true }];
  }
  return [
    { d: `M${nx - nw + 2} ${ny}L${nx + nw - 5} 55`, k: 'prop', w: 3.6, o: true },
    { d: `M${nx + nw - 9} 51H${nx + nw + 4}V57C${nx + nw + 4} 59 ${nx + nw + 3} 60 ${nx + nw + 1} 60H${nx + nw - 6}C${nx + nw - 8} 60 ${nx + nw - 9} 59 ${nx + nw - 9} 57Z`, k: 'prop' },
    { d: `M${nx + nw - 9} 54.500H${nx + nw + 4}`, k: 'ink', w: 1.3 },
  ];
}
