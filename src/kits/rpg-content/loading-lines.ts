import { rollInt } from '@/kits/rpg-engine';

const LINES = [
  'Coiling the lines.',
  'Counting biscuits. This will not take long.',
  'Filing Form 1-A: Intent to Open the Adventure.',
  'Asking the tide to wait a moment. It is thinking about it.',
  'Finding the good lantern.',
  'Untangling the tangles from the other tangles.',
  'Dabble is reading the map. It is the right way up now.',
  'Warming the kettle, in case.',
  'Checking the knots. They check back.',
  'Looking for the other glove.',
  'Unrolling the chart. It would rather stay rolled.',
  'Fray is holding the door. Fray has no hands. It is going well.',
] as const;

/** One dry line to read while the core chunk arrives. The same seed gives the same line. */
export function loadingLine(seed: string): string {
  return LINES[rollInt(seed, 'loading-line', LINES.length)]!;
}
