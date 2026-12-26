// The outlines of every fish, on a 120 x 72 box, looking right. The page, the book and the shadow in the water share them.
import type { FishArtSpec } from '../model';

export interface BodyShape {
  d: string;
  /** Where the eye sits, where the back is highest, where the tail starts, and the edge of the cheek. */
  eye: [number, number]; back: [number, number]; root: [number, number]; neck: number; mouth: [number, number]; r: number;
}
export const BODY: Record<FishArtSpec['body'], BodyShape> = {
  flat: { d: 'M21 38C31 14 56 6 78 13C95 18 105 29 106 38C105 47 95 57 78 62C56 69 31 61 21 38Z', eye: [88, 29], back: [58, 11], root: [25, 38], neck: 76, mouth: [105, 39], r: 4.6 },
  round: { d: 'M23 38C29 19 47 9 67 10C90 11 104 25 104 39C104 54 89 65 67 65C47 65 30 56 23 38Z', eye: [87, 32], back: [60, 11], root: [27, 38], neck: 75, mouth: [103, 43], r: 5.2 },
  long: { d: 'M17 38C33 25 56 21 80 24C98 26 111 33 113 38C110 45 97 51 80 53C56 55 33 51 17 38Z', eye: [94, 34], back: [54, 23.5], root: [21, 38], neck: 83, mouth: [112, 40], r: 4 },
  slim: { d: 'M18 38C36 29.5 58 27 80 28.5C96 29.5 107 34 108 38C107 43 96 47 80 48C58 49.5 36 47 18 38Z', eye: [94, 36], back: [56, 28], root: [22, 38], neck: 83, mouth: [107, 40], r: 3.8 },
  eel: { d: 'M7 53C16 36 33 29 48 38C60 45 69 45 77 34C85 23 101 20 111 29C116 35 112 43 103 44C95 45 92 44 86 52C76 64 58 64 44 54C31 45 19 47 7 53Z', eye: [101, 31.5], back: [44, 35], root: [11, 51], neck: 90, mouth: [113, 35], r: 3.8 },
  boxy: { d: 'M22 38C22 25 29 18 43 17L83 18C97 19 105 28 105 39C105 50 97 58 83 58L43 58C29 58 22 51 22 38Z', eye: [88, 31], back: [62, 17.5], root: [24, 38], neck: 76, mouth: [104, 43], r: 5 },
};

/** Drawn from the root of the tail, which is at 0,0, toward the left. */
export const TAIL: Record<Exclude<FishArtSpec['tail'], 'none'>, string> = {
  fan: 'M4 0C-6 -5 -12 -13 -17 -16C-22 -8 -22 8 -17 16C-12 13 -6 5 4 0Z',
  fork: 'M4 0C-6 -4 -14 -13 -22 -20C-20 -11 -17 -5 -13 0C-17 5 -20 11 -22 20C-14 13 -6 4 4 0Z',
  ribbon: 'M4 -2C-6 -9 -12 -3 -17 -9C-20 -13 -25 -12 -26 -7C-21 -5 -20 1 -24 5C-26 9 -23 13 -18 11C-12 9 -8 3 4 3Z',
};

/** The fin along the back, from its highest point: a width that suits any body. */
export const FIN: Record<Exclude<FishArtSpec['fin'], 'none'>, string> = {
  low: 'M-20 5C-12 -4 4 -7 16 4L16 9L-20 10Z',
  sail: 'M-22 7C-20 -5 -10 -12 2 -10C10 -9 12 -2 20 6L18 11L-20 12Z',
  spines: 'M-23 7L-19 -4L-13 2L-8 -7L-2 0L4 -7L9 1L15 -3L20 7L18 11L-21 12Z',
};
/** On an eel the back is not a line but a hill. */
export const tiltOf = (body: FishArtSpec['body']): number => (body === 'eel' ? -4 : 0);
