// Accessible descriptions of an otter and of a pair scene, built from name, pose, face and sky.
import { FACE_TEXT, PAIR_BOTH_AWAY, PAIR_SOLO_KELP, PAIR_TEXT, POSE_TEXT, RING_READY, SKY_TEXT } from './content';
import { pronounFill, pronounFillMany } from './pronouns';
import type { MemberId, OtterFace, OtterPose, OtterProfile, PairScene, SkyIcon } from './types';

/** "Kombu, floating on her back, smiling. A bit of chop on the water today." */
export function describeOtter(o: Pick<OtterProfile, 'name' | 'pronouns'>, pose: OtterPose, face?: OtterFace, sky?: SkyIcon): string {
  const poseText = pronounFill(POSE_TEXT[pose] ?? POSE_TEXT.float, o);
  const faceText = face ? FACE_TEXT[face] : undefined;
  let out = `${o.name}, ${poseText}`;
  if (faceText) out += `, ${faceText}`;
  if (sky && SKY_TEXT[sky]) out += `. ${SKY_TEXT[sky].line}`;
  return out;
}

/**
 * A pair scene in words. `left` and `right` are in drawing order. Absence is mentioned only for the members
 * the caller listed in `away`. With no right otter (not paired yet) the ring is described as ready.
 */
export function describePair(scene: PairScene, left?: OtterProfile, right?: OtterProfile, away: MemberId[] = []): string {
  const text = PAIR_TEXT[scene] ?? PAIR_TEXT.float;
  if (!left && !right) return RING_READY;
  if (!left || !right) {
    const one = (left ?? right)!;
    const solo = scene === 'kelp-solo' ? pronounFillMany(PAIR_SOLO_KELP, { a: one }) : describeOtter(one, 'float');
    return `${solo}. ${RING_READY}.`;
  }
  const aAway = away.includes(left.memberId);
  const bAway = away.includes(right.memberId);
  const template = aAway && bAway ? PAIR_BOTH_AWAY : aAway ? text.aAway : bAway ? text.bAway : text.both;
  return pronounFillMany(template, { a: left, b: right });
}
