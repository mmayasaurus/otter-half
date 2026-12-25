// Every line Forage picks from a pool. An otter who is clever, brief and never keeps score.
import type { PartOfDay } from '../logic/today';

/** Beside the otter while nothing has been gathered yet today. An invitation, never a count. */
export const INVITATIONS: Record<PartOfDay, readonly string[]> = {
  morning: [
    "Morning. The water's calm. Anything small?",
    'The kelp is awake. No need to be, fully.',
    'First light, flat sea. Pick the easiest one.',
    'A slow start is still a start.',
    'Fresh tide, empty pockets, good odds.',
    'One paw in the water is plenty for now.',
  ],
  afternoon: [
    'Afternoon tide. One dive is a fine dive.',
    'Middle of the day. Good time for something tiny.',
    'The sun is on the water. So are your options.',
    'Halfway through. Float first if you like.',
    'There is a nice small one near the surface.',
    'Snack, sip, stretch? The sea has suggestions.',
  ],
  evening: [
    "Evening. The kelp's still here if you are.",
    'The light is going. Shallow dives only.',
    'One small thing, then the blanket.',
    'Quiet water tonight. Take it or leave it.',
    'The day did what it did. Fancy a pebble?',
    'Late dives count the same as early ones.',
  ],
};

/** Beside the otter for a moment after a tick. */
export const TICK_LINES: readonly string[] = [
  'Up with a find.',
  'Cracked it.',
  'Into the pocket it goes.',
  'Neatly done.',
  'That one was hiding under a rock.',
  'Good dive.',
  'Paws full, face smug.',
  'A keeper.',
  'Straight down, straight up. Lovely.',
  'The sea had one with your name on it.',
  'Found, opened, enjoyed.',
  'That will look good on the chest.',
];

export const TINY_LINES: readonly string[] = [
  'Tiny counts.',
  'Small dive, real find.',
  'Little shell, whole shell.',
  'Shallow water, same sea.',
  'A small one. The best ones are.',
  'Barely a splash, and it still counts.',
];

/** Once a day, when everything on today's tide is done. */
export const BELLY_LINES: readonly string[] = [
  'Belly full. Floating is earned.',
  "That's the lot. Paws up.",
  'Nothing left on the tide but you.',
  'All gathered. Drift wherever.',
  'The kelp bed is quiet. So can you be.',
  'Full chest, clear water, no plans.',
];

export const LOW_TIDE_LINES: readonly string[] = [
  'Your goals are resting with you. Nothing is waiting.',
  'The water went out for a while. That is what tides do.',
  'Everything is tucked in the kelp and perfectly fine there.',
  'No dives today. Just the blanket and the sound of it all.',
];

/** What the otter says when you tap it. */
export const OTTER_GREETINGS: readonly string[] = [
  'Oh, hello. I was only floating.',
  'Careful, there are shells on this belly.',
  'Yes? I have paws free.',
  'That tickles. Again.',
  'I like it here too.',
];

export const TITLE_PLACEHOLDERS: readonly string[] = [
  'Stretch my back',
  'Water the plant',
  'Text someone back',
  'Open the window',
  'Read two pages',
];

/** Everyday moments to hang a goal on; each completes "After I …". */
export const ANCHOR_CUES: readonly string[] = [
  'wake up',
  'put the kettle on',
  'brush my teeth',
  'get dressed',
  'finish lunch',
  'close my laptop',
  'get home',
  'plug my phone in',
  'open the curtains',
  'wash my hands',
  'take my shoes off',
  'get into bed',
];

function hash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** The same seed always gives the same line, so nothing flickers between renders. */
export function pick(pool: readonly string[], seed: string): string {
  return pool[hash(seed) % pool.length];
}
