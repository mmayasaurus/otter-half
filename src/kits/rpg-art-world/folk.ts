// Locals: one shape per species, four borrowed extras, four tints. Plus the hooded islander nobody has drawn yet.
import { dot, puffin, turtle } from './cast';
import type { Person } from './cast';
import type { Part } from './rig';
import type { FolkSpecies } from './types';

export const FOLK: Record<FolkSpecies, Person> = {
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
  newt: {
    torso: [
      { d: 'M16 60C11 60 11 54 14 51C19 46 25 45 32 45C39 45 45 46 50 51C53 54 53 60 48 60Z', k: 'body' },
      { d: 'M24 60C24 54 27 51 32 51C37 51 40 54 40 60Z', k: 'second' },
    ],
    head: [
      { d: 'M14 27L4 20M12 33L2 32M14 39L5 44M50 27L60 20M52 33L62 32M50 39L59 44', k: 'second', w: 4.6, o: true },
      { d: 'M23 19C23 12 27 14 28 8C31 11 33 11 36 8C37 14 41 12 41 19Z', k: 'second', o: true },
      { d: 'M32 15C46 15 54 23 54 33C54 43 45 49 32 49C19 49 10 43 10 33C10 23 18 15 32 15Z', k: 'body' },
      { d: 'M17 39C24 45 40 45 47 39M30 35V35.500M34 35V35.500', k: 'ink', w: 1.5 },
      { d: `${dot(31, 20.5, 1.7)}${dot(37, 22.5, 1.3)}${dot(26, 22.8, 1.2)}`, k: 'second' },
    ],
    neck: [32, 48], eyes: { x1: 20, x2: 44, y: 30 }, blush: 'second',
    wear: { neck: [32, 48.5, 15], top: [32, 17, 11] },
  },
  seal: {
    torso: [
      { d: 'M12 60C7 60 7 53 10 49C15 42 21 40 32 40C43 40 49 42 54 49C57 53 57 60 52 60Z', k: 'body' },
      { d: 'M22 60C22 53 26 50 32 50C38 50 42 53 42 60Z', k: 'second' },
    ],
    head: [
      { d: 'M12 32C12 18 20 10 32 10C44 10 52 18 52 32C52 43 44 48 32 48C20 48 12 43 12 32Z', k: 'body' },
      { d: 'M21 35C21 29 29 29 32 32.500C35 29 43 29 43 35C43 41 36 43 32 40C28 43 21 41 21 35Z', k: 'second' },
      { d: `M28.500 30.500C28.500 28 35.500 28 35.500 30.500C35.500 33 32 34.500 32 34.500C32 34.500 28.500 33 28.500 30.500Z${dot(25.5, 36, 0.8)}${dot(38.5, 36, 0.8)}`, k: 'ink' },
      { d: 'M18.500 36L9 34.500M18.500 39L10 41M45.500 36L55 34.500M45.500 39L54 41', k: 'ink', w: 1.2 },
      { d: `${dot(27, 15.5, 1.6)}${dot(32.5, 14, 1.3)}${dot(37, 16, 1.8)}`, k: 'second' },
    ],
    neck: [32, 47], eyes: { x1: 22, x2: 42, y: 25.5, r: 2.7 }, blush: 'second',
    wear: { neck: [32, 48, 17], top: [32, 12, 13] },
  },
  // Brings a light. Would rather not say whose.
  angler: {
    torso: [
      { d: 'M9 45C1 40 0 50 4 55C8 57 11 54 13 51ZM55 45C63 40 64 50 60 55C56 57 53 54 51 51Z', k: 'second', o: true },
    ],
    head: [
      { d: 'M33 20C33 8 40 3 49 7', k: 'body', w: 3.2, o: true },
      { d: dot(52, 10, 5), k: 'second', o: true },
      { d: 'M32 17C47 17 56 26 56 39C56 52 46 60 32 60C18 60 8 52 8 39C8 26 17 17 32 17Z', k: 'body' },
      { d: 'M14 45C22 48.500 42 48.500 50 45C47 53 41 57 32 57C23 57 17 53 14 45Z', k: 'second' },
      { d: 'M21 46C20.500 40 25.500 39 27.500 46.800ZM36.500 46.800C38.500 39 43.500 40 43 46Z', k: 'paper', o: true },
      { d: 'M12 42.500C20 48 44 48 52 42.500', k: 'ink', w: 1.8 },
    ],
    neck: [32, 58], eyes: { x1: 22, x2: 42, y: 30 }, blush: 'second',
    wear: { neck: [32, 53, 19], top: [32, 19, 11] },
  },
  turtle: { ...turtle(), blush: 'prop', wear: { neck: [32, 45, 14], top: [32, 13, 11] } },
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
