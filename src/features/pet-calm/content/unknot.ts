// The Unknot scripts. Gentle, body-neutral, always from the feet upward; every stop has a no-squeeze version.
import type { OtterPose } from '@/kits/pet-otter-kit';

export interface UnknotScript {
  id: string;
  title: string;
  squeeze: string;
  notice: string;
  pose: OtterPose;
}

export const UNKNOT_INTRO: UnknotScript = {
  id: 'intro',
  title: 'Before the knots',
  squeeze: 'Get comfy, sitting or lying down. Each stop is a gentle squeeze at about half effort, then a long let-go. Skip any stop you like.',
  notice: 'Get comfy, sitting or lying down. At each stop, rest your attention there and let it soften. No squeezing needed.',
  pose: 'sit',
};

const OUTRO = 'One slow breath. Notice anything that feels different, even a little. Float here as long as you like.';
export const UNKNOT_OUTRO: UnknotScript = { id: 'outro', title: 'All unknotted', squeeze: OUTRO, notice: OUTRO, pose: 'sleep-kelp' };

export const SEVEN_STOPS: UnknotScript[] = [
  {
    id: 'feet',
    title: 'Feet',
    squeeze: 'Curl your toes as if gripping a smooth pebble. Then let them go slack.',
    notice: "Find your feet. Notice what they're touching. Let them get heavy.",
    pose: 'float',
  },
  {
    id: 'legs',
    title: 'Legs',
    squeeze: 'Press your heels down and tighten your thighs a little. Then let your legs flop.',
    notice: 'Notice the weight of your legs. Let whatever is under them do the holding.',
    pose: 'float',
  },
  {
    id: 'belly',
    title: 'Belly',
    squeeze: 'Draw your belly in toward your back, softly. Then let it round out like a floating otter.',
    notice: 'Rest a hand, or just your attention, on your belly. Let it rise and fall by itself.',
    pose: 'breathe',
  },
  {
    id: 'shoulders',
    title: 'Chest and shoulders',
    squeeze: 'Lift your shoulders toward your ears. Then let them drop like wet kelp.',
    notice: "Notice your shoulders. See whether they'd like to sit a little lower.",
    pose: 'hug',
  },
  {
    id: 'arms',
    title: 'Hands and arms',
    squeeze: 'Make two soft fists and hug your elbows in. Then open your hands, paws up.',
    notice: 'Let your hands lie open, or picture it. Feel your fingers uncurl.',
    pose: 'paws-up',
  },
  {
    id: 'neck',
    title: 'Neck',
    squeeze: 'Tuck your chin a little and press your head gently back into the pillow, the chair or your own hand. Then rest.',
    notice: 'Let your head be heavy. Something else is holding it now.',
    pose: 'sit',
  },
  {
    id: 'face',
    title: 'Face',
    squeeze: 'Scrunch everything toward your nose: eyes, cheeks, lips. Then let your whole face go smooth.',
    notice: 'Let your jaw hang loose and your tongue drop. Soften the space around your eyes.',
    pose: 'groom',
  },
];

export const FOUR_STOPS: UnknotScript[] = [
  {
    id: 'lower',
    title: 'Feet and legs',
    squeeze: 'Curl your toes and tighten your legs, gently. Then let everything below the waist go heavy.',
    notice: 'Notice your feet and legs. Let them sink into whatever holds them.',
    pose: 'float',
  },
  {
    id: 'middle',
    title: 'Belly and shoulders',
    squeeze: 'Draw your belly in and lift your shoulders a little. Then let both go at once.',
    notice: 'Notice your belly and your shoulders. Let one rise and fall, and the other settle.',
    pose: 'breathe',
  },
  {
    id: 'arms4',
    title: 'Hands and arms',
    squeeze: 'Soft fists, elbows hugged in. Then open your hands, paws up.',
    notice: 'Let your hands lie open, or picture it. Feel your fingers uncurl.',
    pose: 'paws-up',
  },
  {
    id: 'face-neck',
    title: 'Face and neck',
    squeeze: 'Scrunch your face toward your nose and tuck your chin. Then let it all go smooth.',
    notice: 'Loosen your jaw and let your head be heavy.',
    pose: 'groom',
  },
];

export const SEGMENT_LABELS = { squeeze: 'Squeeze gently', release: 'Let go', notice: 'Rest here' } as const;
