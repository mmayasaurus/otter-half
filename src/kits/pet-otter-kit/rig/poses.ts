// Poses are data rows, not code (spec 4.2). Twelve core poses are drawn; the other eight ids are accepted
// and render their fallback until they are built.
import { POSE_TEXT } from '../content';
import type { OtterFace, OtterPose, OtterStage } from '../types';

export type PoseProp = 'kelp-wrap' | 'blanket' | 'pebbles' | 'reed-pen' | 'shuttle' | 'parcel' | 'splash' | 'mud';
export type PoseIdle = 'bob' | 'sway' | 'rub' | 'wave' | 'hop' | 'still' | 'toss';

export interface PoseDef {
  id: OtterPose;
  core: boolean;
  fallback?: OtterPose;
  root?: { x?: number; y?: number; r?: number };
  head?: { x?: number; y?: number; r?: number };
  /** degrees outward from hanging down; the rig mirrors the sign for the right arm */
  armL: number;
  armR: number;
  armScale?: number;
  armsOver?: 'L' | 'R' | 'both';
  /** flipper splay, mirrored like the arms */
  flip: number;
  tail: number;
  /** moves the tail's root, for poses where it would hide behind the body */
  tailAt?: [dx: number, dy: number];
  /** parts tucked out of sight (under the blanket) */
  hide?: ('arms' | 'flippers')[];
  /** ring = floating; under = mostly submerged; none = on land */
  water: 'ring' | 'under' | 'none';
  eyesClosed?: boolean;
  face: OtterFace;
  prop?: PoseProp;
  idle: PoseIdle;
  /** seconds for one idle cycle when it differs from the stage's own bob */
  idleSec?: number;
  /** pronoun template */
  describe: string;
}

const core = (id: OtterPose, row: Omit<PoseDef, 'id' | 'core' | 'describe'>): PoseDef => ({ id, core: true, describe: POSE_TEXT[id], ...row });
/** A later pose: its own design row is kept for when it is built; `fallback` is what v1 draws. */
const later = (id: OtterPose, fallback: OtterPose, row: Omit<PoseDef, 'id' | 'core' | 'describe' | 'fallback'>): PoseDef => (
  { id, core: false, fallback, describe: POSE_TEXT[id], ...row }
);

export const POSES: Record<OtterPose, PoseDef> = {
  float: core('float', { root: { y: 0, r: -4 }, armL: -30, armR: -30, flip: 22, tail: 8, water: 'ring', face: 'content', idle: 'bob' }),
  'paws-up': core('paws-up', { root: { y: 0, r: 0 }, head: { r: -3 }, armL: 150, armR: 150, flip: 35, tail: 0, water: 'ring', face: 'calm', idle: 'sway' }),
  groom: core('groom', { root: { y: 0, r: 3 }, head: { r: 8 }, armL: -55, armR: 160, armScale: 0.85, armsOver: 'R', flip: 18, tail: 14, water: 'ring', eyesClosed: true, face: 'calm', idle: 'rub' }),
  wave: core('wave', { root: { y: 0, r: -3 }, head: { r: -5 }, armL: -30, armR: 160, armsOver: 'R', flip: 22, tail: 10, water: 'ring', face: 'happy', idle: 'wave' }),
  cheer: core('cheer', { root: { y: -8, r: 0 }, armL: 165, armR: 165, armsOver: 'both', flip: 40, tail: 0, water: 'ring', face: 'delighted', prop: 'splash', idle: 'hop' }),
  hug: core('hug', { root: { y: 0, r: 0 }, head: { r: 6 }, armL: -50, armR: -50, armsOver: 'both', flip: 16, tail: 18, water: 'ring', eyesClosed: true, face: 'tender', idle: 'sway' }),
  sit: core('sit', { root: { y: 6, r: 0 }, armL: -15, armR: -15, flip: 50, tail: 97, tailAt: [-17, -4], water: 'none', face: 'content', idle: 'still' }),
  breathe: core('breathe', { root: { y: 0, r: -2 }, armL: -20, armR: -20, flip: 20, tail: 6, water: 'ring', eyesClosed: true, face: 'calm', idle: 'still' }),
  'sleep-kelp': core('sleep-kelp', { root: { y: 0, r: -6 }, head: { r: 10 }, armL: -35, armR: -35, flip: 12, tail: 20, water: 'ring', eyesClosed: true, face: 'sleepy', prop: 'kelp-wrap', idle: 'bob', idleSec: 5 }),
  'nap-blanket': core('nap-blanket', { root: { y: 6, r: 8 }, head: { r: 12 }, armL: 0, armR: 0, flip: 0, tail: 60, hide: ['arms', 'flippers'], water: 'none', eyesClosed: true, face: 'sleepy', prop: 'blanket', idle: 'still' }),
  'hold-left': core('hold-left', { root: { y: 0, r: -5 }, head: { r: -6 }, armL: 90, armR: -30, flip: 16, tail: 12, water: 'ring', eyesClosed: true, face: 'sleepy', idle: 'bob' }),
  'hold-right': core('hold-right', { root: { y: 0, r: 5 }, head: { r: 6 }, armL: -30, armR: 90, flip: 16, tail: -12, water: 'ring', eyesClosed: true, face: 'sleepy', idle: 'bob' }),

  juggle: later('juggle', 'paws-up', { armL: 60, armR: 60, flip: 30, tail: 0, water: 'ring', face: 'cheeky', prop: 'pebbles', idle: 'toss' }),
  dive: later('dive', 'float', { root: { y: 70, r: 180 }, armL: 0, armR: 0, flip: 30, tail: 0, water: 'under', face: 'content', prop: 'splash', idle: 'still' }),
  surface: later('surface', 'wave', { root: { y: 0 }, armL: 120, armR: 120, flip: 26, tail: 0, water: 'ring', face: 'happy', prop: 'splash', idle: 'hop' }),
  write: later('write', 'sit', { root: { y: 6 }, armL: -15, armR: 40, flip: 50, tail: 70, water: 'none', face: 'thoughtful', prop: 'reed-pen', idle: 'still' }),
  weave: later('weave', 'sit', { root: { y: 6 }, armL: 55, armR: 55, flip: 50, tail: 70, water: 'none', face: 'content', prop: 'shuttle', idle: 'still' }),
  slide: later('slide', 'cheer', { root: { r: -35 }, armL: 170, armR: 170, armsOver: 'both', flip: 30, tail: 30, water: 'none', face: 'delighted', prop: 'mud', idle: 'still' }),
  peek: later('peek', 'float', { root: { y: 62 }, armL: -30, armR: -30, flip: 22, tail: 0, water: 'ring', face: 'curious', idle: 'bob' }),
  carry: later('carry', 'float', { root: { r: -4 }, armL: -25, armR: -25, flip: 22, tail: 8, water: 'ring', face: 'proud', prop: 'parcel', idle: 'bob' }),
};

export const POSE_IDS = Object.keys(POSES) as OtterPose[];
export const CORE_POSES: OtterPose[] = POSE_IDS.filter((id) => POSES[id].core);
export const LATER_POSES: OtterPose[] = POSE_IDS.filter((id) => !POSES[id].core);

/** Faces a closed-eyed pose will accept from the `face` prop. */
const CLOSED_OK: readonly OtterFace[] = ['calm', 'sleepy', 'tender'];
const FACES: readonly OtterFace[] = ['content', 'happy', 'delighted', 'proud', 'curious', 'tender', 'calm', 'sleepy', 'cheeky', 'thoughtful'];
const MIRROR: Partial<Record<OtterPose, OtterPose>> = { 'hold-left': 'hold-right', 'hold-right': 'hold-left' };

export interface ResolvedPose {
  /** what the caller asked for (after unknown ids became 'float') */
  asked: OtterPose;
  /** the core row that is drawn */
  def: PoseDef;
  face: OtterFace;
}

/**
 * What is actually drawn for a requested pose and face:
 * unknown pose → float, unknown face → the pose's own; later poses → their fallback; a Fluff cannot dive
 * (dive and peek are always float + curious); closed-eyed poses accept only calm, sleepy or tender;
 * and for an otter facing left the two hold poses swap, so "hold-left" always reaches to the viewer's left.
 */
export function resolvePose(pose: OtterPose | undefined, face: OtterFace | undefined, stage: OtterStage, facing: 'left' | 'right' = 'right'): ResolvedPose {
  const asked: OtterPose = pose && Object.prototype.hasOwnProperty.call(POSES, pose) ? pose : 'float';
  const validFace = face && FACES.includes(face) ? face : undefined;
  if (stage === 'fluff' && (asked === 'dive' || asked === 'peek')) return { asked, def: POSES.float, face: 'curious' };
  let def = POSES[asked];
  let fallbackFace: OtterFace = def.face;
  for (let hops = 0; !def.core && def.fallback && hops < 3; hops++) def = POSES[def.fallback];
  if (!def.core) def = POSES.float;
  if (def.id !== asked) fallbackFace = def.face;
  if (facing === 'left' && MIRROR[def.id]) def = POSES[MIRROR[def.id]!];
  let out: OtterFace = validFace ?? fallbackFace;
  if (def.eyesClosed && !CLOSED_OK.includes(out)) out = def.face;
  return { asked, def, face: out };
}
