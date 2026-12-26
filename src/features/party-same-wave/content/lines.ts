// Captions, questions and help (spec 6.4, 6.5). At most 60 characters each; both phones pick the same one.
import { rng } from '@/core/gamekit';
import type { BandId } from '../logic/score';

export const BAND_CAPTIONS: Record<BandId, readonly string[]> = {
  on: [
    'Right on the buoy. Did you rehearse this?', "Clang. That's the bell.",
    'Two heads, one map.', 'The buoy did not even have time to hide.',
  ],
  wake: [
    'In the wake. Close enough to get splashed.', 'You could throw it a rope from there.',
    'Same thought, slightly different accent.', 'Near enough to read the paintwork.',
  ],
  ripple: [
    'Caught the ripple. Same bay, at least.', 'You can hear the bell from here.',
    'Right sort of water, other side of the pier.', 'A short paddle would do it.',
  ],
  open: [
    'Open water. Somebody explain.', 'Different tides on this one. Discuss.',
    'Two maps, two seas. Compare them.', 'There is a story in that gap.',
  ],
};

export const ECHO_CAPTIONS: Record<0 | 1 | 2 | 3, readonly string[]> = {
  3: ['Triple echo. One mind, two otters.', 'All three came back. Eerie.', 'Every word bounced. Take a bow.', 'You could have shared one pencil.'],
  2: ['Two came back.', 'Two out of the same drawer.', 'Two echoes, and one word of your own.', 'A duet, with a solo at the end.'],
  1: ['One echo. It only takes one.', 'One word met itself halfway.', 'There it is, in both your handwriting.', 'A single, clear ping.'],
  0: ['No echo. Different oceans on this one.', 'Six words, six directions.', 'Not a ripple in common. Go on, explain.', 'Two whole worlds behind one word.'],
};

export const BUOY_FOLLOW_UPS: readonly string[] = [
  'Ask them: what were you picturing?',
  'Ask them: where would you have put it?',
  'Ask them: what clue would you have given?',
  'Swap seats: defend the spot your partner chose.',
  'Ask them: what would sit at the very end of this line?',
  'Name one thing you both agree goes dead centre.',
  'Ask them: which word in that clue did the work?',
  'Find a clue together that you would both place the same.',
];

export const ECHO_FOLLOW_UPS: readonly string[] = [
  'Ask them: which of your three came first?',
  'Ask them: where did that one come from?',
  'Ask them: is there a memory behind one of those?',
  'Pick their best word and guess how they got there.',
  'Ask them: which word nearly made it in?',
  'Find a fourth word you would both have written.',
];

export const HOW_IT_WORKS: readonly string[] = [
  'Buoy: a buoy hides somewhere between two ideas. One of you sees it and gives a clue of five words or fewer.',
  'The other drags a marker to where they think it is. Then it bobs up.',
  'Within 4 scores 4. Within 9 scores 3. Within 14 scores 2.',
  'You are one team. Your points add up, and up to three stars wait at the end of a longer run.',
  'Echo: a word appears, and you each write three things it brings to mind.',
  'Every word you both wrote is an echo. Small spelling slips still count.',
];

export const GOOD_CLUES: readonly string[] = [
  'Name a thing, not a direction. Let it find its own place.',
  'Five words at most. One is often plenty.',
  "No numbers, and no 'very'. They do the pointing for you.",
  'The best clues are ones only the two of you would get.',
];

const pick = (seed: string, what: string, from: readonly string[]): string => rng(seed).fork(what).pick([...from]);

export const bandCaption = (seed: string, line: number, band: BandId): string => pick(seed, `cap${line}`, BAND_CAPTIONS[band]);
export const echoCaption = (seed: string, step: number, echoes: number): string =>
  pick(seed, `cap${step}`, ECHO_CAPTIONS[Math.min(3, Math.max(0, echoes)) as 0 | 1 | 2 | 3]);
export const buoyFollowUp = (seed: string, line: number): string => pick(seed, `ask${line}`, BUOY_FOLLOW_UPS);
export const echoFollowUp = (seed: string, step: number): string => pick(seed, `ask${step}`, ECHO_FOLLOW_UPS);
