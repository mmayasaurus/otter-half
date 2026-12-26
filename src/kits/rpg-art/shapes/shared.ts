// Body parts every Kin shares, and the props poses hold. Paths use at most one decimal.
import type { Part } from '../types';

export const TORSO = 'M-11-6C-11-17-7-24 0-24S11-17 11-6C11 0 6 2 0 2S-11 0-11-6Z';
export const BELLY = 'M-2.4 0C-6.6-3-7-9.6-5.4-14.4-4-18.6-.6-20.4 2.6-20.4 7.6-20.4 9.8-13.6 9.8-7.4 9.8-2.2 7.2 .4 3.2 .8 1 1-1 .9-2.4 0Z';
export const CORD = 'M-7.6-18C-2-17.4 5-13.4 9.9-6.8';

/** Origin at the ankle, toes toward +x. */
export const FOOT: Part[] = [
  { d: 'M-4.2 .9C-4.6-1.5-2.6-2.7 0-2.6 3-2.6 5.6-1.2 5.8 .6 5.9 1.6 5 1.7 4 1.7H-3C-3.8 1.7-4.1 1.5-4.2 .9Z', f: 'main' },
  { d: 'M2.9 1.4C2.9 .7 3 .3 3.3-.2M.9 1.4C.9 .8 1 .3 1.2-.2', f: 'none', s: 'ink', w: 0.8, o: 0.7 },
];

/** A round biscuit with pricked holes, whole and with the first bite gone. Origin at the paw. */
export const BISCUIT_WHOLE: Part[] = [
  { d: 'M0-6.6A3.7 3.7 0 1 1 0 .8 3.7 3.7 0 1 1 0-6.6Z', f: '#D9A35C' },
  { d: 'M-1.2-4.1h.1M1.2-4.1h.1M0-2.6h.1M-1.4-1.5h.1M1.3-1.4h.1', f: 'none', s: '#8A5A32', w: 0.9 },
];
export const BISCUIT_BITTEN: Part[] = [
  { d: 'M-.4-6.6C-1-5.4-1.7-5-2.6-5.2-2.7-4.1-3-3.6-3.7-3.3-3.8-1 -2 .8 0 .8 2 .8 3.7-.9 3.7-2.9S2-6.6-.4-6.6Z', f: '#D9A35C' },
  { d: 'M1.2-4.1h.1M0-2.6h.1M-1.4-1.5h.1M1.3-1.4h.1', f: 'none', s: '#8A5A32', w: 0.9 },
];
export const LINE_COIL: Part[] = [
  { d: 'M0-7.4C3.6-7.4 5-5.2 5-2.4S3.4 2.8 0 2.8-5 .4-5-2.4-3.6-7.4 0-7.4ZM0-4.6C-1.6-4.6-2.2-3.6-2.2-2.4S-1.6 0 0 0 2.2-1.2 2.2-2.4 1.6-4.6 0-4.6Z', f: '#C8A46A' },
  { d: 'M-4.6-4C-3.8-2.9-3.2-2.4-2.3-2.2M-3.6 1.4C-3 .4-2.4-.2-1.6-.4M1-7.2C1-6 1-5.4 .9-4.6M4.6-4.4C3.6-4 2.8-3.6 2-3.4M3.4 1.7C2.8 1 2-.1 1.6-.5', f: 'none', s: '#8E6E3E', w: 0.8 },
  { d: 'M3.6 1.6C5.4 3 5.6 4.6 4.6 6.4', f: 'none', s: '#8E6E3E', w: 1.8 },
];
/** The slow spiral over a Frazzled head; origin at its centre. */
export const SCRIBBLE = 'M-.2 .2C.6-.9 1.8 .2 1.1 1.3 .2 2.7-2 2-2-.1-2-2.8 1.2-3.8 3-2 4.8 0 3.8 3.2 1.2 4.2';
/** Four-point sparkle, origin at its centre. */
export const SPARKLE = 'M0-4.6C.4-1.4 1.4-.4 4.6 0 1.4 .4 .4 1.4 0 4.6-.4 1.4-1.4 .4-4.6 0-1.4-.4-.4-1.4 0-4.6Z';
/** A small pretzel knot about 7 by 5, centred on 0,0. */
export const KNOT = 'M-3.4 1.6C-1 3-.2-2.4 1.6-2.4 3.6-2.4 3.4 1 1.6 1-.4 1-.6-2.4-2-2.4-3.8-2.4-3.6 .8-1.8 1 0 1.2 1.6 2.8 3.4 1.6';
/** The two halves of a scallop shell, hinge at 0,0, parted along a crooked crack. */
export const SCALLOP_LEFT = 'M0 0C-4 .8-7 .4-7.4-2.4-14-7-19.6-14-17.4-18.4-16-21.2-13-21-12.2-20.6-12.4-24-9.4-26.4-6.4-25.4-5-28-2-28.6 .4-28.2L-1.8-21 1.6-15-1.4-8Z';
export const SCALLOP_RIGHT = 'M0 0C4 .8 7 .4 7.4-2.4 14-7 19.6-14 17.4-18.4 16-21.2 13-21 12.2-20.6 12.4-24 9.4-26.4 6.4-25.4 5-27.6 2.6-28.4 .4-28.2L-1.8-21 1.6-15-1.4-8Z';
