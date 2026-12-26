// Words of the cabinet (spec 6.4). What a family does, and the answer to it, come from rpg-content's behaviorRules,
// so the book and the untangling say the same thing (request R4 is settled).
import type { Id } from '@/kits/rpg-engine';

/** A shelf nobody has met yet says only what the outline looks like. */
export const SHAPE_HINT: Readonly<Record<Id, string>> = {
  ravels: 'loop', 'left-behinds': 'object with legs', murmurs: 'speech bubble', squalls: 'cloud',
  clingers: 'dome', dawdles: 'spiral', reruns: 'set of rings', 'tin-things': 'box',
};
export const SHAPE_FALLBACK = 'small shape';

export const SILHOUETTE_TOASTS: readonly string[] = [
  'Dabble has drawn the outline and is waiting for somebody to fill it in.',
  'Could be anything. Could be a hat.',
  'Dabble saw it once, from the inside of a cupboard.',
  'The label says "label". Dabble was in a hurry.',
  'Not met. Dabble has left a biscuit out, in case.',
  'An outline, a pin, and a lot of confidence.',
];
