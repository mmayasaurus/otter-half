// Head, ears, tails, paws and markings per drawn Kin. Heads and faces are head-local (origin at the head centre),
// ears start at their root on the crown, tails start at the tail root and run toward -x.
// Ear outlines are left open at the root (no Z) so they grow out of the head without a seam.
import type { Id } from '@/kits/rpg-engine';
import type { Part } from '../types';

export interface EarDef { near: Part[]; far: Part[]; tip?: string; tipFar?: string; nearRot?: number; farRot?: number }
export interface MarkingDef { head?: Part[]; body?: Part[]; paws?: boolean; eartips?: boolean }
export interface KinArt {
  headScale: [number, number];
  torso?: string; belly?: string;
  head: Part[];
  mouth: 'muzzle' | 'beak';
  ears: Record<Id, EarDef>;
  tails: Record<Id, Part[]>;
  paw: 'round' | 'wing';
  foot: 'paw' | 'toes'; footScale: number;
  markings: Record<Id, MarkingDef>;
  /** Head-local offset of whisker dots; empty for birds. */
  whiskers?: string;
  /** Head-local ear roots, near then far. */
  earAt: [[number, number], [number, number]];
}

const inner = (d: string): Part => ({ d, f: 'blush', s: 0 });
const both = (d: string, deep?: string): { near: Part[]; far: Part[] } => ({
  near: [{ d, f: 'main' }, ...(deep ? [inner(deep)] : [])], far: [{ d, f: 'shade' }],
});

const otter: KinArt = {
  headScale: [1, 1], mouth: 'muzzle', paw: 'round', foot: 'paw', footScale: 1,
  earAt: [[-8.6, -5.4], [8.4, -6]],
  head: [
    { d: 'M-11.9 .8C-12-5.4-7-9.4-.2-9.4S11.8-5.8 11.9-.2C12 5.8 7 9.4 0 9.4S-11.8 6.6-11.9 .8Z', f: 'main' },
    { d: 'M-6.4 5.4C-6 2.2-2.4 1.2 1.6 .2 3.2-1 5.6-1.4 8-1.1 10.6-.8 12.9 .6 12.9 3.2 12.8 6.4 8 8.9 2 9-3 9-6.4 8-6.4 5.4Z', f: 'accent', s: 0 },
    { d: 'M11.8-.2C12.6 .8 12.9 2 12.9 3.2 12.8 5.4 10.6 7.2 7.4 8.2', f: 'none', s: 'ink', w: 0.8 },
  ],
  whiskers: 'M4 3.9-1.8 2.9M4 5.3-1.6 6.1M12 3.7 15 2.9M11.6 5.1 14.6 5.8',
  ears: {
    'otter-round': { ...both('M-2.7 1C-3.4-1.8-1.9-3.1 0-3.1S3.4-1.8 2.7 1', 'M-1.4 .6C-1.7-1.1-1-1.7 0-1.7S1.7-1.1 1.4 .6Z'), nearRot: -40, farRot: 36 },
    'otter-tufted': { nearRot: -30, farRot: 26, ...both('M-3.1 1.1C-3.9-1.4-3.2-2.7-2.2-3.4L-3.2-5.8-.6-4.4 .4-7 1.5-4.2 3.8-5 2.6-2.7C3.4-1.6 3.4-.2 3.1 1.1', 'M-1.6 .7C-2-1.4-1.2-2.1 0-2.1S2-1.4 1.6 .7Z') },
    'otter-notched': { nearRot: -36, farRot: 32, ...both('M-3.1 1.1C-4-2.2-2.4-3.6-.9-3.8L.1-1.8 1.7-3.5C3.5-2.7 3.7-.9 3.1 1.1', 'M-1.8 .7C-2.1-.9-1.7-1.6-1-1.8L.2-.3 1.5-1.4C2-.8 1.9 0 1.7 .7Z') },
  },
  tails: {
    'otter-rudder': [
      { d: 'M1-4.4C-5-5.4-11.4-3.4-15 1.4-16 2.9-14.6 4.2-13 3.7-8.6 2.6-4 4.6 1 4.4', f: 'main' },
      { d: 'M-14.2 3.2C-10-.4-5.6-1.6-1.4-1', f: 'none', s: 'shade', w: 1 },
    ],
    'otter-curl': [
      { d: 'M1-4.2C-4.6-3.2-8.6-3.6-9.6-6.6-10.3-9-8.2-10.6-6.7-9.4-5.7-8.6-6.1-7.2-7.2-7.4M1 4.4C-7 5.4-14.4 1.8-14.6-6.2-14.8-12.6-7.6-15-4.2-11.4-1.6-8.4-3.8-3.8-7.4-4.8', f: 'none', s: 'ink', w: 1.4 },
      { d: 'M1-4.2C-4.6-3.2-8.6-3.6-9.6-6.6-10.3-9-8.2-10.6-6.7-9.4-5.7-8.6-6.1-7.2-7.4-7.2L-7.4-4.8C-3.8-3.8-1.6-8.4-4.2-11.4-7.6-15-14.8-12.6-14.6-6.2-14.4 1.8-7 5.4 1 4.4Z', f: 'main', s: 0 },
    ],
  },
  markings: {
    bib: { head: [{ d: 'M-4.6 8.7C-3.2 5.4 .4 4 4 4.6L8.4 8.2C4 10-1 10-4.6 8.7Z', f: 'accent', s: 0 }],
      body: [{ d: 'M-6-20.6C-2-23 5-23 8.4-19.6 9.4-13.6 6.4-9.4 2.4-9.4S-5-13.8-6-20.6Z', f: 'accent', s: 0 }] },
    mask: { head: [{ d: 'M-10.7-1.6C-7-5.4-1-5.8 3-5.2 6.4-5.4 9-5 10.8-3.1 11.1-1.8 11.2-.8 11-.1 7.6 .5 5-.6 1.6 .8-2 2.2-7.6 2.8-10.8 1.6-11 .6-11-.6-10.7-1.6Z', f: 'shade', s: 0 }] },
    socks: { paws: true },
  },
};

const HARE_TALL = 'M-2.6 1.2C-4-4.6-3-11.4-.2-12 2.6-11.6 4-4.8 2.6 1.2';
const hare: KinArt = {
  earAt: [[-4, -8.5], [5, -8.6]],
  headScale: [1, 1.04], mouth: 'muzzle', paw: 'round', foot: 'paw', footScale: 1.3,
  head: [
    { d: 'M-10.2 1.8C-10.6-5.6-6-9.8 .4-9.8S10.8-6 11 .2C11.2 4.4 9 9.4 1.6 9.4S-9.9 7-10.2 1.8Z', f: 'main' },
    { d: 'M-8 5.6C-6.6 2.8-2 2.6 .4 4.8-.4 7.6-1 8.8-1.8 9.2-5 9-7.2 7.8-8 5.6Z', f: 'accent', s: 0, o: 0.6 },
    { d: 'M3 4.8C2.8 2 5 .8 7.6 1 9.4 .5 12 1.4 12.2 3.8 12.4 6.6 9.8 8 7.4 7.8 5 8 3.2 6.8 3 4.8Z', f: 'accent', s: 0 },
    { d: 'M11 .6C11.8 1.3 12.2 2.4 12.2 3.8 12.3 5.8 10.8 7.2 9 7.7', f: 'none', s: 'ink', w: 0.8 },
  ],
  whiskers: 'M4.6 4.2h.1M4.4 5.8h.1M6 5.4h.1',
  ears: {
    'hare-tall': { ...both(HARE_TALL, 'M-1.2 .2C-2-4.6-1.4-9-.2-9.8 1.2-9 2-4.6 1.2 .2Z'), nearRot: -9, farRot: 6,
      tip: 'M-2.9-7.6C-2.3-10.2-1.4-11.8-.2-12 1-11.8 2-10.4 2.6-7.8 .8-6.6-1.2-6.6-2.9-7.6Z' },
    'hare-lop': {
      near: [{ d: 'M2.8 1.2C3.8-4.2 3-8.6-1-10C-5-11.2-9-8.2-10-3.4-10.4-1-9.2 .6-7.8-.4-6.2-1.6-5.4-4.4-3.6-4.8-2.4-5-2.4-1.4-2.6 1.2', f: 'main' },
        inner('M-8.8-1.6C-8.4-4.8-6.4-7.8-4-8.2-5.6-6.4-6.8-3.4-8.8-1.6Z')],
      far: [{ d: HARE_TALL, f: 'shade' }], farRot: 8,
      tip: 'M-10-3.4C-10.4-1-9.2 .6-7.8-.4-6.8-1.2-6.2-2.6-5.4-3.8-7-4.6-8.6-4.8-9.7-4.4Z',
      tipFar: 'M-2.9-7.6C-2.3-10.2-1.4-11.8-.2-12 1-11.8 2-10.4 2.6-7.8 .8-6.6-1.2-6.6-2.9-7.6Z' },
    'hare-swept': {
      near: [{ d: 'M2.8 1C1-4-4.6-8.6-11.6-10-13.4-10.2-13.6-8.6-12.6-7.4-9.6-3.8-6-1-2.4 1.8', f: 'main' }, inner('M.6 0C-2.4-3.6-6.4-6.6-10.8-8-8.2-4.8-4.6-1.8-.8 .4Z')],
      far: [{ d: 'M2.8 1C1-4-4.6-8.6-11.6-10-13.4-10.2-13.6-8.6-12.6-7.4-9.6-3.8-6-1-2.4 1.8', f: 'shade' }], farRot: 19,
      tip: 'M-7.8-8.8C-9-9.4-10.2-9.8-11.6-10-13.4-10.2-13.6-8.6-12.6-7.4-11.6-6.2-10.6-5.2-9.5-4.2-8.2-5.4-7.6-7-7.8-8.8Z' },
  },
  tails: {
    'hare-scut': [{ d: 'M1-3.8C-1.4-6.2-4.6-5.8-5.4-3.6-7.8-3.2-8.4-.4-6.8 1-7 3.4-4.4 4.8-2.4 3.6-1.2 4.4 0 4.4 1 4', f: 'accent' }],
    'hare-tuft': [{ d: 'M1-3.8C-2.6-6.6-6.6-7.4-10.4-6.4L-8.2-4.2-11.8-2.8-8.6-1.4-11 1.4C-6.8 2.4-2.6 4.8 1 4', f: 'accent' }],
  },
  markings: {
    blaze: { head: [{ d: 'M2.2-9.7C4.4-9.4 6-8.8 7.4-7.8 7-4.4 7.6-1.4 9 1.6 7.6 2.2 6.2 2 5.4 1.2 4.4-2.2 3.4-6 2.2-9.7Z', f: 'accent', s: 0 }] },
    eartips: { eartips: true },
    socks: { paws: true },
  },
};

const heron: KinArt = {
  earAt: [[-3.4, -7.4], [4.4, -7.4]],
  headScale: [0.86, 0.86], mouth: 'beak', paw: 'wing', foot: 'toes', footScale: 1,
  torso: 'M-10.6-11C-10.6-19-6.6-24.4 0-24.4S10.6-19 10.6-11C10.6-6 5.8-3.2 0-3.2S-10.6-6-10.6-11Z',
  belly: 'M-1.6-4C-5.4-6.4-6.2-11.6-5-15.6-3.8-19.4-.4-21 2.6-21 7.4-21 9.4-15.6 9.4-11 9.2-7.6 6.8-5.4 3.4-4.4 1.4-3.9-.2-3.6-1.6-4Z',
  head: [
    { d: 'M-10.6 .8C-10.8-6-6.2-10 0-10S10.4-6.6 10.6-.6C10.8 5.8 6.2 9.6 0 9.6S-10.4 6.8-10.6 .8Z', f: 'main' },
    { d: 'M-9.4 4.8C-7.2 1.6-3.4 .4-.6-1 3-3.6 8-4 10.4-1.6 11 5.4 6.6 9.4 .4 9.5-4.4 9.6-7.8 8-9.4 4.8Z', f: 'accent', s: 0 },
  ],
  ears: {
    'heron-plume': {
      near: [{ d: 'M4.6 1.4C2.4-2.4-3-4.4-8.4-3.4-11.6-2.8-13.6-.8-15.2 2 -11.4 .4-8.2 .2-5.8 1.2-3.6 2-1.4 3-.6 4', f: 'shade' }],
      far: [{ d: 'M-3 1C-6.4-3-11-5.2-17-4.8-13-3.2-10.4-1.4-9 .8', f: 'shade' }],
      tip: 'M-9-3.3C-12-2.6-13.8-.6-15.2 2-12.8 1-10.6 .5-8.6 .5-7.8-.8-7.8-2.4-9-3.3Z', tipFar: 'M-11.4-4.4C-13.2-4.8-15-4.9-17-4.8-14.4-3.8-12.4-2.6-11-1.4Z' },
    'heron-crest': {
      near: [{ d: 'M-3 2.2C-5.4-1-6.4-4-6-7.4-3.8-6-2.4-4.4-1.6-2.8-1.4-5.4-.4-8 1.6-10.2 2.8-7.6 3-5.2 2.6-3 3.8-4.4 5.6-5.4 7.8-5.8 7.4-2.8 6.2-.4 4 1.4', f: 'shade' }], far: [] },
    'heron-sleek': {
      near: [{ d: 'M7 .4C3-2.8-3.6-3-8 .2-9.6 1.4-10.6 3-11 5-8.4 3.8-5.8 3.2-3 3.4', f: 'shade' }], far: [] },
  },
  tails: {
    'heron-fan': [
      { d: 'M1-3.4C-4-4-8.6-3-12.4-.4L-9.8 .8-12.4 3.4-8.4 3.4-8.6 5.8C-5 5.4-1.6 4.4 1 2.6', f: 'shade' },
      { d: 'M-9.4 .8-3.6-.8M-8 3.2-3.2 1', f: 'none', s: 'ink', w: 0.8, o: 0.7 }],
    'heron-train': [
      { d: 'M1-3.4C-5-3.6-11-1-15.6 4.2L-11.8 4-12.6 6.8-8.4 5.2-8 7.2C-4.6 6-1.4 4.4 1 2.6', f: 'shade' },
      { d: 'M-11.4 3.8C-9 1.8-6.4 .2-3.6-.8M-8.2 5C-6.4 3.4-4.8 2.2-3 1.2', f: 'none', s: 'ink', w: 0.8, o: 0.7 }],
  },
  markings: {
    cap: { head: [{ d: 'M-10.5-1C-9.8-7-5.6-10 0-10 5.2-10 9-7.6 10.2-3.6 7.6-5 4.6-5.4 1.6-4.8-2.6-4-5.6-1.4-10.5-1Z', f: 'shade', s: 0 }] },
    eyestripe: { head: [{ d: 'M9.8-3.2C5-4.4 1-3.6-2.6-1.6-5.2-.2-7.6 1.4-10.2 1.4', f: 'none', s: 'ink', w: 1.7 }] },
    streaks: { body: [{ d: 'M.4-13.4V-11M4.6-13V-10.6M2.4-9.2V-6.8M6.4-8.4V-6', f: 'none', s: 'shade', w: 1.5 }] },
  },
};

export const KIN_ART: Record<Id, KinArt> = { otter, hare, heron };

/** Heron beak, head-local. The lower half turns about (7.4, 2.8) to open. */
export const BEAK_UPPER = 'M7.2-1C11.4-1.2 16.4 .6 20.4 3 16 3.7 11 3.8 6.8 3.4 5.8 1.8 5.8 .2 7.2-1Z';
export const BEAK_LOWER = 'M6.8 3.2C10.6 3.7 15 3.7 18.6 3.2 15 5.2 10.6 6.2 7.6 5.8 6.8 5 6.6 4.2 6.8 3.2Z';
export const WING_TIP = 'M-1.8-2.8C.4-4.2 3.6-3.6 5.8-1.8L3.9-1 5.8 .8 3.6 1.2 4.4 3.2C1.8 3.8-.8 3.6-1.8 2.8';
