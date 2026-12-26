// The nine Snarls as data: what they are wound from, and what sits at their heart. Elements are drawn around their own
// middle, about 40 units wide, pointing outward (up). Centre objects live in a 48 box.
import { dot } from './cast';
import { FAMILY_COLORS, INK, PAPER, ROPE, ROPE_SHADE, WOOD, mix, shadeOf } from './palette';
import type { Part } from './rig';
import type { SnarlArtId } from './types';

export interface Colors { body: string; shade: string; detail: string; prop: string }
export interface Element { parts: readonly Part[]; /** Middle of the pair of eyes, for the few that look back. */ eyes: readonly [number, number]; /** Follows the ring instead of standing upright. */ turns: boolean }
export interface SnarlArt {
  colors: Colors;
  /** Elements repeat this list; with `byPhase` the whole Snarl changes shape as it loosens. */
  elements: readonly Element[];
  byPhase?: boolean;
  /** The outer ring rides on top of the inner one. */
  outerOnTop?: boolean;
  /** How much of the wind-up's pull the inner ring follows. Below 1 where its pieces would close over what is in the middle. */
  grip?: number;
  /** Pokes out behind the tangle for as long as there is one. */
  back?: readonly Part[];
  center: { colors: Colors; parts: readonly Part[] };
}

const colors = (body: string, detail: string, prop: string): Colors => ({ body, shade: shadeOf(body), detail, prop });
const coil: Element = {
  turns: true, eyes: [0, -4],
  parts: [
    { d: 'M-24 12C-17 -10 17 -10 24 12', k: 'body', w: 14, o: true },
    { d: 'M-22 2L-15 7M-11 -9L-7 -1M3 -10L4 -2M15 -5L12 2', k: 'shade', w: 2 },
  ],
};
const loop: Element = {
  turns: true, eyes: [-1, -15.5],
  parts: [
    { d: 'M-26 14C-30 -18 20 -26 20 -4C20 12 -12 12 -10 -3C-8 -14 18 -10 27 13', k: 'prop', w: 9, o: true },
    { d: 'M-27 1L-21 3M-15 -14L-11 -8M4 -20L4 -13M14 4L18 9', k: 'shade', w: 2 },
  ],
};

const bubble = (d: string): Element => ({
  turns: false, eyes: [0, -2],
  parts: [{ d, k: 'body' }, { d: `${dot(-6, 8, 1.7)}${dot(0, 8, 1.7)}${dot(6, 8, 1.7)}`, k: 'detail' }],
});
const envelope: Element = {
  turns: false, eyes: [0, 6.5],
  parts: [
    { d: 'M-16 -11H16V11H-16Z', k: 'prop' },
    { d: 'M-16 -11L0 2L16 -11M-16 11L-5 -1M16 11L5 -1', k: 'ink', w: 1.6 },
    { d: 'M8 5H13V9H8Z', k: 'detail' },
  ],
};
const arc: Element = {
  turns: true, eyes: [0, -4],
  parts: [
    { d: 'M-34 10C-22 -20 22 -20 34 10', k: 'body', w: 7, o: true },
    { d: 'M-26 -1C-16 -14 16 -14 26 -1', k: 'detail', w: 1.8 },
  ],
};

const drawer: Element = {
  turns: false, eyes: [0, -1.5],
  parts: [
    { d: 'M-21 -13H21V13H-21Z', k: 'body' },
    { d: 'M-17 -9.500H17V9.500H-17Z', k: 'shade', w: 1.6 },
    { d: 'M-12 -7L12 -8.500L12.500 3L-11.500 4.500Z', k: 'paper', o: true },
    { d: dot(0, 8.6, 2.4), k: 'detail', o: true },
  ],
};
/** Pulled open, and nobody will say by whom. */
const openDrawer: Element = {
  turns: false, eyes: [0, 7],
  parts: [
    { d: 'M-15 -2L-17 -18L-6 -19L-5 -2ZM4 -2L7 -20L18 -18L15 -2Z', k: 'prop' },
    { d: 'M-7 -2V-23H5V-2Z', k: 'paper', o: true },
    { d: 'M-4 -18.500H2M-4 -14.500H1', k: 'ink', w: 1.4 },
    { d: 'M-22 -3H22L19 15H-19Z', k: 'body' },
    { d: 'M-20 0.500H20', k: 'shade', w: 2 },
  ],
};
const boat: Element = {
  turns: false, eyes: [0, 7.5],
  parts: [
    { d: 'M-1 1V-22C10 -18 13 -9 12 -2Z', k: 'detail', o: true },
    { d: 'M-4 1V-17C-11 -13 -13 -7 -12 -1Z', k: 'detail', o: true },
    { d: 'M-19 2H19C17 12 11 15 5 15H-5C-11 15 -17 12 -19 2Z', k: 'prop' },
  ],
};
const ripple: Element = {
  turns: true, eyes: [0, -5],
  parts: [
    { d: 'M-25 5C-16 -9 16 -9 25 5', k: 'body', w: 9, o: true },
    { d: 'M-15 -4C-8 -8 3 -8 10 -5.500', k: 'detail', w: 1.8 },
  ],
};
/** Folded once, meant for somebody, and kept. */
const note: Element = {
  turns: false, eyes: [0, -4],
  parts: [
    { d: 'M-17 -17H10L18 -9V11H-3L-11 20V11H-17Z', k: 'body' },
    { d: 'M10 -17V-9H18Z', k: 'shade', o: true },
    { d: 'M-11 4.500H4', k: 'detail', w: 2 },
  ],
};
const tent: Element = {
  turns: false, eyes: [-7, 2],
  parts: [
    { d: 'M2 -12L19 -8L16 11L-1 9Z', k: 'shade', o: true },
    { d: 'M2 -12L-18 -7L-16 12L-1 9Z', k: 'prop' },
    { d: 'M6 -5L14.500 -3M5.500 1L14 2.500', k: 'detail', w: 1.8 },
  ],
};

/** Stand-in for a Snarl nobody has drawn: rope around a plain coil. */
export const ANY_SNARL: SnarlArt = {
  colors: { body: ROPE, shade: ROPE_SHADE, detail: PAPER, prop: '#C99A5B' },
  elements: [coil, loop],
  center: {
    colors: { body: ROPE, shade: ROPE_SHADE, detail: PAPER, prop: '#C99A5B' },
    parts: [
      { d: 'M6 30C6 40 42 40 42 30C42 20 6 20 6 30Z', k: 'body', w: 8, o: true },
      { d: 'M11 22C11 30 37 30 37 22C37 14 11 14 11 22Z', k: 'body', w: 7, o: true },
      { d: 'M9 34L13 38M24 35V41M38 35L35 39M16 26L19 30M30 30L32 26', k: 'shade', w: 1.8 },
    ],
  },
};

export const SNARLS: Record<SnarlArtId, SnarlArt> = {
  // Every rope in the harbor, and somebody's ferry.
  'harbor-knot': {
    colors: { body: ROPE, shade: ROPE_SHADE, detail: PAPER, prop: '#C99A5B' },
    elements: [coil, loop],
    back: [
      { d: 'M128 44L136 6L158 10L152 50Z', k: 'ink' },
      { d: 'M130 44L138 8L156 11.500L150 48Z', k: 'detail' },
      { d: 'M130 44L133.500 28L153 32L150 48ZM136.500 14.500L138 8L156 11.500L154.800 18Z', k: 'prop' },
    ],
    center: {
      colors: colors('#B98A5E', '#E8D9B5', WOOD),
      parts: [
        { d: 'M14 12H35M13 23H35.500M12 34H36.500', k: 'prop', w: 4.4, o: true },
        { d: 'M11 46L16 3M38 46L33 3', k: 'body', w: 5, o: true },
        { d: 'M35 13L46 17L43.500 28L33.500 23Z', k: 'paper', o: true },
        { d: 'M37 18L42 20M36.500 21.500L40 23', k: 'ink', w: 1.2 },
      ],
    },
  },
  // It started as a hedge.
  'overgrowth': {
    colors: { ...colors('#6F946F', '#E9E2C8', '#4F7459'), detail: '#93B089' },
    grip: 0.25,
    elements: [
      {
        turns: true, eyes: [0, 5],
        parts: [
          { d: 'M-4 14C-22 6 -26 -10 -20 -24C-8 -18 -2 -4 -4 14ZM4 14C22 6 26 -10 20 -24C8 -18 2 -4 4 14Z', k: 'prop' },
          { d: 'M0 18C-12 4 -10 -18 0 -30C10 -18 12 4 0 18Z', k: 'body' },
          { d: 'M0 12V-20M-7 6L-16 -14M7 6L16 -14', k: 'shade', w: 1.8 },
        ],
      },
      {
        turns: true, eyes: [0, 5],
        parts: [
          { d: 'M-8 12C-20 0 -18 -16 -10 -26C0 -16 2 0 -8 12ZM8 12C20 0 18 -16 10 -26C0 -16 -2 0 8 12Z', k: 'body' },
          { d: 'M-18 16C-18 -2 -10 -8 0 -8C10 -8 18 -2 18 16Z', k: 'detail', o: true },
          { d: 'M-9 13C-9 4 -7 0 -4 -2M9 13C9 4 7 0 4 -2', k: 'shade', w: 1.8 },
        ],
      },
    ],
    back: [
      { d: 'M36 128V26L52 12L68 26V128Z', k: 'ink' },
      { d: 'M38 126V28H66V126Z', k: 'shade' },
      { d: 'M45 30H59V43H45Z', k: 'amber' },
      { d: 'M52 30V43M45 36.500H59', k: 'ink', w: 1.8 },
    ],
    center: {
      colors: colors('#B5533C', '#7FAE5E', '#E9D6AE'),
      parts: [
        { d: 'M10 5H36C39 5 41 7 41 10V40C41 43 39 45 36 45H10C8 45 7 44 7 42V8C7 6 8 5 10 5Z', k: 'body' },
        { d: 'M14 9.500H37V40.500H14Z', k: 'paper' },
        { d: 'M25.500 37C16 29 17 19 25.500 12C34 19 35 29 25.500 37ZM25.500 40V16', k: 'detail', w: 1.6 },
        { d: 'M25.500 34C19 28 19.500 20 25.500 15C31.500 20 32 28 25.500 34Z', k: 'detail' },
        { d: 'M4.500 14H10M4.500 25H10M4.500 36H10', k: 'ink', w: 2 },
      ],
    },
  },
  // Nobody said it. Everybody heard it.
  'rumor': {
    colors: { ...colors('#F2B9A0', '#FFF6EC', '#E8937E') },
    byPhase: true, grip: 0.25,
    elements: [
      bubble('M0 -19C13 -19 22 -11 22 0C22 11 13 19 0 19C-13 19 -22 11 -22 0C-22 -11 -13 -19 0 -19Z'),
      bubble('M0 -25L5 -16L15 -20L14 -10L25 -6L17 1L24 11L12 11L9 22L0 15L-9 22L-12 11L-24 11L-17 1L-25 -6L-14 -10L-15 -20L-5 -16Z'),
      bubble('M-13 16C-24 17 -28 6 -20 1C-27 -8 -17 -18 -9 -13C-6 -23 9 -22 11 -13C21 -17 28 -5 20 2C27 9 21 18 12 15C8 22 -7 22 -13 16Z'),
    ],
    back: [
      { d: 'M46 96C44 116 34 128 20 134C44 136 66 126 76 108Z', k: 'body' },
      { d: 'M100 26C142 26 166 46 166 74C166 102 142 122 100 122C58 122 34 102 34 74C34 46 58 26 100 26Z', k: 'body' },
    ],
    center: {
      colors: colors(PAPER, '#E8937E', '#5E9A78'),
      parts: [
        { d: 'M13 5H35C41 5 45 9 45 15V29C45 35 41 39 35 39H21L10 46L12 38C6 37 3 34 3 29V15C3 9 7 5 13 5Z', k: 'body' },
        { d: 'M24 34V22M24 32C20 32 18 30 17.500 27M24 30C28 30 30 28 30.500 25', k: 'prop', w: 2.2, o: false },
        { d: `${dot(24, 11.5, 3.4)}${dot(28.6, 15, 3.4)}${dot(26.8, 20.2, 3.4)}${dot(21.2, 20.2, 3.4)}${dot(19.4, 15, 3.4)}`, k: 'detail' },
        { d: dot(24, 16.4, 2.6), k: 'ink' },
      ],
    },
  },
  // Round and round goes the post.
  'return-to-sender': {
    colors: colors('#72C4BA', '#EAF7F2', '#F4ECD8'),
    elements: [arc, envelope], outerOnTop: true,
    center: {
      colors: colors('#F7EFDC', '#B5533C', mix('#F7EFDC', INK, 14)),
      parts: [
        { d: 'M4 10H39L44 15V39H4Z', k: 'body' },
        { d: 'M39 10V15H44Z', k: 'prop' },
        { d: 'M4 10.500L24 27L40 14M4.500 38.500L18 22.500M43.500 38.500L30 22.500', k: 'ink', w: 1.6 },
        { d: dot(24, 27, 5.4), k: 'detail', o: true },
        { d: 'M21.800 27C21.800 24.800 24 25 24 26.800C24 25 26.200 24.800 26.200 27C26.200 28.500 24 29.500 24 29.500C24 29.500 21.800 28.500 21.800 27Z', k: 'paper' },
      ],
    },
  },
  // Everything is in here somewhere, under the wrong letter.
  'misfile': {
    colors: colors('#8FA3AE', '#C9774B', '#E8C98A'),
    elements: [drawer, openDrawer], grip: 0.25,
    back: [
      { d: 'M34 126V20H166V126Z', k: 'body' },
      { d: 'M34 46H166M34 74H166M34 102H166M78 20V126M122 20V126', k: 'shade', w: 3 },
      { d: 'M46 30L66 27L67 36L47 39ZM134 29L154 32L153 41L133 38ZM91 26H109V36H91Z', k: 'paper', o: true },
    ],
    center: {
      colors: colors('#D9694F', '#F6E3C8', '#4F8F8A'),
      parts: [
        { d: 'M3 21H25V44H3Z', k: 'body' },
        { d: 'M14 21V44M3 32H25', k: 'detail', w: 3 },
        { d: 'M14 20C9 11 2 15 6 19C8 21 12 20.500 14 20C16 20.500 20 21 22 19C26 15 19 11 14 20Z', k: 'detail', o: true },
        { d: 'M24 29H45V44H24Z', k: 'prop' },
        { d: 'M34.500 29V44', k: 'detail', w: 3 },
        { d: 'M34.500 28C30 20 24 23 27.500 27C29.500 28.700 33 28.400 34.500 28C36 28.400 39.500 28.700 41.500 27C45 23 39 20 34.500 28Z', k: 'detail', o: true },
      ],
    },
  },
  // Two of them, back to back, each waiting for the other to turn round.
  'cold-shoulder': {
    colors: colors('#A9C3D6', '#F1F8FB', '#7FB4C9'),
    grip: 0.25,
    elements: [
      {
        turns: false, eyes: [0, 1],
        parts: [
          { d: 'M-14 13C-24 13 -26 1 -17 -2C-18 -12 -5 -17 1 -10C8 -17 20 -11 18 -1C26 2 24 13 15 13Z', k: 'body' },
          { d: 'M-16 7C-14 9 -11 9 -8 9M13 -5C15 -4 15.500 -2 15 0', k: 'shade', w: 2 },
        ],
      },
      {
        turns: true, eyes: [0, 7],
        parts: [
          { d: 'M-17 12L-13 -7L-7 12ZM17 12L14 -9L7 12Z', k: 'prop' },
          { d: 'M-10 14L-1 -22L10 14Z', k: 'body' },
          { d: 'M-1 -13L-4 1M3 -4L4 2', k: 'detail', w: 2 },
        ],
      },
    ],
    back: [
      { d: 'M97 132V20C90 4 66 4 56 20C48 32 40 32 30 40C12 54 10 92 22 132Z', k: 'body' },
      { d: 'M103 132V20C110 4 134 4 144 20C152 32 160 32 170 40C188 54 190 92 178 132Z', k: 'body' },
      { d: 'M36 46C26 54 22 66 22 80M164 46C174 54 178 66 178 80', k: 'detail', w: 3 },
      { d: 'M100 4L96 14L104 24L96 36', k: 'detail', w: 4, o: true },
    ],
    center: {
      colors: colors('#C98BA6', '#F6E9D8', '#4F8F8A'),
      parts: [
        { d: 'M7 33H40C45 33 45 43 40 43H7C2 43 2 33 7 33Z', k: 'body' },
        { d: 'M8 23H41C46 23 46 33 41 33H8C3 33 3 23 8 23Z', k: 'prop' },
        { d: 'M7 12H40C45 12 45 23 40 23H7C2 23 2 12 7 12Z', k: 'body' },
        { d: 'M9 19L13 15.500L17 19L21 15.500L25 19L29 15.500L33 19L37 15.500M10 28H39', k: 'detail', w: 2 },
        { d: 'M9 38H12M16 38H19M23 38H26M30 38H33M37 38H39', k: 'detail', w: 2.4 },
      ],
    },
  },
  // Lovely current. Goes nowhere. Very punctual about it.
  'rut': {
    colors: colors('#4AA59F', '#F6F1E7', '#D98A78'),
    elements: [ripple, boat], outerOnTop: false,
    back: [
      { d: 'M14 74a86 54 0 1 0 172 0a86 54 0 1 0 -172 0Z', k: 'body' },
      { d: 'M24 74a76 46 0 1 0 152 0a76 46 0 1 0 -152 0Z', k: 'detail', w: 2 },
      { d: 'M35 74a65 38 0 1 0 130 0a65 38 0 1 0 -130 0Z', k: 'shade' },
    ],
    center: {
      colors: colors('#C98A5A', '#F6F1E7', '#5E8FA3'),
      parts: [
        { d: 'M15 12C12 9 18 7 15 3M33 12C30 9 36 7 33 3', k: 'ink', w: 1.8 },
        { d: 'M7 22C1 22 1 32 8 32M41 22C47 22 47 32 40 32', k: 'prop', w: 3, o: true },
        { d: 'M7 17H22V33C22 36 20 38 17 38H12C9 38 7 36 7 33Z', k: 'prop' },
        { d: 'M26 17H41V33C41 36 39 38 36 38H31C28 38 26 36 26 33Z', k: 'detail', o: true },
        { d: 'M2 37H46L43 44H5Z', k: 'body' },
      ],
    },
  },
  // Nobody is cross. Nobody has said so, either.
  'long-quiet': {
    colors: { ...colors('#C6D0DE', '#F7FAFC', '#A8E3CF'), shade: '#93A3B8' },
    grip: 0.25,
    elements: [
      {
        turns: false, eyes: [0, 0],
        parts: [
          { d: 'M-20 -9H8M-12 11H21', k: 'detail', w: 9, o: true },
          { d: 'M-15 1H16', k: 'body', w: 12, o: true },
        ],
      },
      {
        turns: false, eyes: [-1, 4],
        parts: [
          { d: 'M-24 6H18C28 6 27 -11 16 -10C9 -9 9 0 15 -1', k: 'body', w: 10, o: true },
          { d: 'M-15 -8H0', k: 'detail', w: 7, o: true },
        ],
      },
    ],
    back: [
      { d: 'M2 112L14 98L52 94L74 104L70 128L20 132L6 126Z', k: 'prop' },
      { d: 'M198 112L186 98L148 94L126 104L130 128L180 132L194 126Z', k: 'prop' },
      { d: 'M2 113L22 119L72 114M198 113L178 119L128 114', k: 'shade', w: 2 },
    ],
    center: {
      colors: colors('#4F6A8A', '#F29AC2', '#C99A5B'),
      parts: [
        { d: 'M7 14C7 3 19 3 19 14M29 14C29 3 41 3 41 14', k: 'ink', w: 2 },
        { d: 'M5 18H21V38H5ZM27 18H43V38H27Z', k: 'paper', o: true },
        { d: 'M14 35C9 33 10 28 15 22C19 28 19 33 14 35ZM34 35C39 33 38 28 33 22C29 28 29 33 34 35Z', k: 'amber' },
        { d: 'M4 19L8 12H18L22 19ZM3 37H23V43H3ZM26 19L30 12H40L44 19ZM25 37H45V43H25Z', k: 'body' },
      ],
    },
  },
  // Mostly beginnings.
  'unsaid': {
    colors: { ...colors('#F3E4EC', '#A34E78', '#E3A9C2'), shade: '#CDB2C6' },
    elements: [tent, note], grip: 0.25,
    back: [
      { d: 'M58 132C48 100 54 56 72 40L78 12L100 1L122 12L128 40C146 56 152 100 142 132Z', k: 'body' },
      { d: 'M100 1V34M78 12L100 34L122 12M72 40L100 34L128 40', k: 'shade', w: 2.4 },
      { d: 'M84 25H92M108 25H116', k: 'ink', w: 2.6 },
    ],
    center: {
      colors: colors(PAPER, '#A34E78', '#E6D6C0'),
      parts: [
        { d: 'M24 6L36 30H12Z', k: 'body' },
        { d: 'M24 6L36 30H24Z', k: 'prop' },
        { d: 'M2 25L24 31L46 25L37 42H11Z', k: 'body' },
        { d: 'M13 35H29M15 38.500H24', k: 'detail', w: 1.6 },
      ],
    },
  },
};
