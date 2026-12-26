// The four Snarls as data: what they are wound from, and what sits at their heart. Elements are drawn around their own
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
  turns: true, eyes: [-2, -8],
  parts: [
    { d: 'M-22 14C-24 -14 14 -18 16 -2C17 10 -4 12 -4 1C-4 -8 14 -8 24 10', k: 'prop', w: 11, o: true },
    { d: 'M-23 3L-15 3M-13 -11L-8 -4M5 -14L6 -6', k: 'shade', w: 2 },
  ],
};

const bubble = (d: string): Element => ({
  turns: false, eyes: [0, -2],
  parts: [{ d, k: 'body' }, { d: `${dot(-6, 8, 1.7)}${dot(0, 8, 1.7)}${dot(6, 8, 1.7)}`, k: 'detail' }],
});
const envelope: Element = {
  turns: false, eyes: [0, 4],
  parts: [
    { d: 'M-16 -11H16V11H-16Z', k: 'prop' },
    { d: 'M-16 -11L0 2L16 -11M-16 11L-5 -1M16 11L5 -1', k: 'ink', w: 1.6 },
    { d: 'M8 5H13V9H8Z', k: 'detail' },
  ],
};
const arc: Element = {
  turns: true, eyes: [0, -4],
  parts: [
    { d: 'M-28 14C-20 -12 20 -12 28 14', k: 'body', w: 10, o: true },
    { d: 'M-22 5C-15 -8 15 -8 22 5', k: 'detail', w: 2 },
  ],
};

/** Stand-in for Snarls that are planned, or that nobody has drawn: rope around a plain coil. */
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

export const SNARLS: Partial<Record<SnarlArtId, SnarlArt>> = {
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
      { d: 'M36 60V26L52 12L68 26V60Z', k: 'ink' },
      { d: 'M38 60V28H66V60Z', k: 'shade' },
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
    byPhase: true,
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
    elements: [arc, envelope],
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
};
