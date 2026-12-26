// Fair Pick: the small talk (spec 6.8). Lines with {name} take the partner's display name.
import { rng } from '@/core/gamekit';

export const QUESTIONS = [
  'Dinner tonight?', 'Who picks the music?', 'Which photo gets framed?', 'Stay in or go out?', 'Whose side of the sofa?',
  'What do we name the plant?', 'Which errand goes first?', 'Early start or long lie-in?', 'What do we cook for friends?', 'Which show is next?',
] as const;

export const MY_HALF = [
  "Your half's in. It'll keep.", 'Tucked away for when {name} surfaces.', 'Done. Go put the kettle on.',
  'Safely stowed. Nothing more to do here.', "That's you sorted. The rest can take its time.", 'All yours is in. The sea is in no hurry.',
] as const;
export const THEIR_HALF = [
  "{name}'s half is in. Yours whenever you like.", '{name} has been through the pile. Your turn to be picky.',
  "{name}'s answers are under the clam. Add yours to open it.", "Half of this is settled already. The other half's you.",
] as const;
export const BEFORE_TIDE = [
  'One go. It gets written down.', "Notice which one you're hoping for.", 'The tide has no favourites. Allegedly.',
  'Deep breath. Then let the water do it.', 'Whatever it says, you two still get the last laugh.',
] as const;
export const AFTER_TIDE = [
  "Pleased? Good. Not pleased? That's an answer too.", 'The sea does not take questions.', 'Written in the log. In ink. Damp ink.',
  'Blame the moon, if you need to.', 'Nobody chose this, so nobody has to defend it.', 'The otters accept no responsibility.',
] as const;
export const DRUM_ROLL = [
  'And the answer is…', 'The otters have conferred.', 'Paws have been counted.', 'After very little arguing…', 'Hold on to your whiskers…', 'It came up with the tide…',
] as const;
export const NOTHING_CROSSED = [
  'Nothing crossed this time. No harm done.', "Two good lists, no overlap. It happens to the best rafts.",
  'The net came up empty. Cast again?', 'Not a match in the bunch. There are more fish, and also tacos.',
] as const;
export const STRIKE = {
  invite: 'Send up to {k} out to sea.', inviteOne: 'Send up to one out to sea.', keepAll: 'All fine by me.', gone: 'Out at sea', theirs: 'Off to {name} for striking.',
} as const;
export const ERRORS = {
  conflict: 'Choppy water. Try that once more.', late: "Too late, it's decided.",
  held: "You're out of range. Kept here for when you're back.", needsNet: 'That one needs a connection. Try again when you are back in range.',
} as const;

/** One line of a list, the same every time for the same pick. */
export const lineFor = (lines: readonly string[], seed: string, name = ''): string => fill(rng(`${seed}:line`).pick([...lines]), { name });
export const fill = (line: string, values: Record<string, string | number>): string =>
  line.replace(/\{(\w+)\}/g, (all, key: string) => (key in values ? String(values[key]) : all));

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen'];
export const inWords = (n: number): string => NUMBERS[n] ?? String(n);
export const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
