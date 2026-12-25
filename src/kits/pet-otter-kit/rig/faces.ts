// Faces are data rows too (spec 4.3). The guardrail test walks this table: no mouth can turn down and no
// pair of brows can read as worried or cross.
import type { OtterFace } from '../types';

export type EyeShape =
  | 'open'          // the base eye from the look option
  | 'arc'           // happy upward arcs
  | 'half'          // half-lidded
  | 'lower'         // lower lid raised
  | 'closed-level'  // closed, nearly level curves
  | 'closed-down'   // closed, downward curves
  | 'wink';         // left open, right winking

export interface BrowDef {
  /** units upward from the resting brow line */
  raise: number;
  /** degrees; positive lifts the inner end, negative lowers it. At most 8 either way. */
  tilt: number;
}

export interface MouthDef {
  kind: 'smile' | 'open' | 'o' | 'line';
  width: number;
  /** how far the corners sit above the middle. Never negative: there is no frown in the kit. */
  curve: number;
  /** horizontal offset from the centre line */
  dx?: number;
  /** extra lift of the viewer's-right corner */
  cornerUp?: number;
  tongue?: boolean;
}

export interface FaceDef {
  id: OtterFace;
  eyes: EyeShape;
  eyeScale?: number;
  glint?: 'star';
  pupil?: [dx: number, dy: number];
  brows?: { l?: BrowDef; r?: BrowDef };
  mouth: MouthDef;
  cheekLift?: number;
  headLift?: number;
  headTilt?: number;
  chestOut?: number;
  /** blush shown at this opacity even when the look has no cheeks */
  blush?: number;
  zzz?: boolean;
}

export const FACES: Record<OtterFace, FaceDef> = {
  content: { id: 'content', eyes: 'open', mouth: { kind: 'smile', width: 8, curve: 1.6 } },
  happy: { id: 'happy', eyes: 'arc', mouth: { kind: 'open', width: 10, curve: 2.4 }, cheekLift: 2 },
  delighted: {
    id: 'delighted', eyes: 'open', eyeScale: 1.15, glint: 'star',
    brows: { l: { raise: 3, tilt: 0 }, r: { raise: 3, tilt: 0 } },
    mouth: { kind: 'open', width: 13, curve: 3 }, cheekLift: 3,
  },
  proud: {
    id: 'proud', eyes: 'half', brows: { l: { raise: 0, tilt: 0 }, r: { raise: 0, tilt: 0 } },
    mouth: { kind: 'smile', width: 9, curve: 1.8, cornerUp: 1.6 }, headLift: 3, chestOut: 0.04,
  },
  curious: {
    id: 'curious', eyes: 'open', eyeScale: 1.15, brows: { r: { raise: 3.5, tilt: 0 } },
    mouth: { kind: 'o', width: 4.6, curve: 0 }, headTilt: 10,
  },
  tender: { id: 'tender', eyes: 'lower', mouth: { kind: 'smile', width: 9, curve: 2.2 }, blush: 0.6 },
  calm: { id: 'calm', eyes: 'closed-level', mouth: { kind: 'line', width: 7, curve: 0.5 } },
  sleepy: { id: 'sleepy', eyes: 'closed-down', mouth: { kind: 'o', width: 3.2, curve: 0 }, zzz: true },
  cheeky: {
    id: 'cheeky', eyes: 'wink', brows: { l: { raise: 1.5, tilt: -6 } },
    mouth: { kind: 'smile', width: 10, curve: 2.6, tongue: true },
  },
  thoughtful: {
    id: 'thoughtful', eyes: 'open', pupil: [-2, -2], brows: { l: { raise: 3, tilt: 0 } },
    mouth: { kind: 'line', width: 5, curve: 0, dx: 3 },
  },
};

export const FACE_IDS = Object.keys(FACES) as OtterFace[];

/** Every element kind the face renderer can draw. There is deliberately no tear, sweat, shiver or frown. */
export const FACE_ELEMENTS = ['eye', 'lid', 'brow', 'mouth', 'tongue', 'blush', 'freckle', 'glint', 'zzz'] as const;
