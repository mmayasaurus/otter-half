// Crossings for the rare moment the generator finds none (spec 6.7). Every word is on the common list, every link
// changes one letter; both are tested. Par is worked out when one is used.
import type { Word } from '@/kits/word-kit';

export interface Fallback { start: Word; target: Word; /** Leaves out the start, ends with the target. */ route: Word[] }

const line = (text: string): Fallback => {
  const [start, ...route] = text.split(' ');
  return { start, target: route[route.length - 1], route };
};

export const FALLBACKS: Record<4 | 5, readonly Fallback[]> = {
  4: [
    'wave save sane sand',
    'wool cool coal coat',
    'cake care cart tart',
    'wind wild will wall call calm',
    'corn cork fork form farm',
    'game tame time dime dice',
    'hike like lime limp lamp camp',
    'milk mink mine mane cane cake',
    'book boot boat beat bead read',
    'lake lane land band bond pond',
    'sand land lane line dine dune',
    'pack pick pink pint tint tent',
  ].map(line),
  5: [
    'shark share shale whale',
    'share stare store stone',
    'crane crank prank plank plane',
    'store stare state slate plate',
    'plate place peace peach beach',
    'blank blink brink brine bride pride prime',
  ].map(line),
};
